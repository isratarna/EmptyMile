"""One-time codes that prove a phone belongs to the person using it. They go out on WhatsApp."""

import json
import logging
import secrets
from datetime import timedelta
from http.client import HTTPException
from math import ceil
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac

from .models import PhoneCode
from .phones import is_demo

logger = logging.getLogger(__name__)

DEMO_CODE = "123456"
LIFE = timedelta(minutes=10)
WAIT = timedelta(seconds=60)
HOUR = timedelta(hours=1)
MAX_TRIES = 5
MAX_SENDS = 5  # in one hour

DEMO_OFF = "এটা ডেমো নম্বর, আর ডেমো এখন বন্ধ। This is a demo number, and demo mode is off."
TOO_MANY = "এই নম্বরে অনেক কোড গেছে। এক ঘণ্টা পরে চেষ্টা করুন। Too many codes for this number. Try again in an hour."
NOT_SENT = "হোয়াটসঅ্যাপে কোড পাঠানো যায়নি। নম্বরটা দেখে আবার চেষ্টা করুন। We could not send the code on WhatsApp. Check the number and try again."
DEAD = "এই কোড আর চলবে না। নতুন কোড নিন। This code no longer works. Get a new one."
WRONG = "কোড মেলেনি। আবার দেখুন। That is not the code. Check it and try again."


def hash_code(phone, code):
    # Six digits are quick to guess from a plain hash. This one also needs the server's SECRET_KEY.
    return salted_hmac("accounts.PhoneCode", f"{phone}:{code}", algorithm="sha256").hexdigest()


# shortcut: limits are per phone, so one computer can still ask for codes for many phones.
# Add a limit per computer when a real WhatsApp number replaces the test one.
def send_code(phone):
    """Sends a new code. Returns nothing, or the reason why not."""
    demo = is_demo(phone)
    if demo and not settings.DEMO_MODE:
        return DEMO_OFF
    code = DEMO_CODE
    while code == DEMO_CODE and not demo:  # a real phone never gets 123456, not even by luck
        code = f"{secrets.randbelow(10**6):06}"

    now = timezone.now()
    with transaction.atomic():
        row, new = PhoneCode.objects.select_for_update().get_or_create(
            phone=phone, defaults={"sent_at": now, "hour_started": now}
        )
        if not new and wait_left(row, now):
            return None  # a double click: the first code is already on its way
        if now - row.hour_started > HOUR:
            row.hour_started, row.sends = now, 0
        if row.sends >= MAX_SENDS:
            return TOO_MANY
        row.code_hash, row.sent_at, row.tries = hash_code(phone, code), now, 0
        row.sends += 1
        row.save()

    if not demo and not send_whatsapp(phone, code):
        PhoneCode.objects.filter(phone=phone).update(sent_at=now - LIFE)  # nobody has it, so no need to wait
        return NOT_SENT
    return None


def check_code(phone, code):
    """Returns nothing when the code is right, or the reason why not. A right code works once."""
    with transaction.atomic():
        row = PhoneCode.objects.select_for_update().filter(phone=phone).first()
        if (
            row is None
            or row.tries >= MAX_TRIES
            or timezone.now() - row.sent_at >= LIFE
            or (is_demo(phone) and not settings.DEMO_MODE)
        ):
            return DEAD
        right = constant_time_compare(row.code_hash, hash_code(phone, code))
        row.tries = MAX_TRIES if right else row.tries + 1
        row.save()
    return None if right else WRONG


def wait_left(row, now):
    """Seconds until a new code can go out. None to wait for when the last code is used up."""
    return 0 if row.tries >= MAX_TRIES else max(0, ceil((row.sent_at + WAIT - now).total_seconds()))


def send_whatsapp(phone, code):
    """True when WhatsApp accepts the message. It can still fail later, on its way to the phone."""
    message = {"messaging_product": "whatsapp", "to": f"88{phone}"}
    if settings.WHATSAPP_TEMPLATE:
        text = [{"type": "text", "text": code}]
        message |= {
            "type": "template",
            "template": {
                "name": settings.WHATSAPP_TEMPLATE,
                "language": {"code": "en_US"},
                "components": [
                    {"type": "body", "parameters": text},
                    {"type": "button", "sub_type": "url", "index": "0", "parameters": text},
                ],
            },
        }
    else:
        # shortcut: plain text reaches only phones that wrote to our number in the last 24 hours.
        # Set WHATSAPP_TEMPLATE when Meta has approved an authentication template.
        body = f"{code} আপনার EmptyMile কোড। ১০ মিনিট চলবে। কাউকে দেবেন না।\n{code} is your EmptyMile code. It works for 10 minutes. Never share it."
        message |= {"type": "text", "text": {"body": body}}

    request = Request(
        f"https://graph.facebook.com/v27.0/{settings.WHATSAPP_PHONE_ID}/messages",
        json.dumps(message).encode(),
        {"Authorization": f"Bearer {settings.WHATSAPP_TOKEN}", "Content-Type": "application/json"},
    )
    try:
        with urlopen(request, timeout=10):
            return True
    except HTTPError as error:
        logger.error("WhatsApp refused the message: %s %s", error.code, error.read().decode(errors="replace"))
    except (OSError, HTTPException) as error:
        logger.error("Could not reach WhatsApp: %s", error)
    return False
