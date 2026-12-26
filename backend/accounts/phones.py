import re

from django.core.validators import RegexValidator
from django.db import models


def plain_digits(text):
    """Without spaces and signs, and with ০১২ as 012."""
    return re.sub(r"\d", lambda digit: str(int(digit[0])), re.sub(r"\W", "", text))


def normal_phone(text):
    """017…, +88017…, 88017… and ০১৭… are one phone: 017…. Any other text stays wrong, so it can be refused."""
    return re.sub(r"^(00)?(88)?0?(?=1[0-9]{9}$)", "0", plain_digits(text))


def is_demo(phone):
    """No operator in Bangladesh uses 010, so these 100 numbers belong to nobody."""
    return re.fullmatch(r"010000000[0-9]{2}", phone) is not None


class PhoneField(models.CharField):
    """Django calls to_python on every save and every search, so one phone can never become two accounts."""

    default_validators = [
        RegexValidator(
            r"^(01[3-9][0-9]{8}|010000000[0-9]{2})\Z",
            "১১ সংখ্যার মোবাইল নম্বর দিন, যেমন 01712345678। Enter an 11-digit mobile number, like 01712345678.",
        )
    ]

    def to_python(self, value):
        return value if value is None else normal_phone(super().to_python(value))
