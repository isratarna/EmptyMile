import time

from django.contrib import messages
from django.contrib.auth import login
from django.contrib.auth.decorators import login_required
from django.db import IntegrityError, transaction
from django.shortcuts import redirect, render
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .codes import check_code, send_code, wait_left
from .forms import (
    PAPER_NAMES,
    PAPER_STATUSES,
    PUBLIC_ROLES,
    CodeForm,
    NewPasswordForm,
    PapersForm,
    PhoneForm,
    SignupForm,
)
from .models import Paper, PhoneCode, User

LAST_STEP = {"signup": "signup-details", "reset": "reset-password"}
PROOF_SECONDS = 10 * 60


def ask_phone(request, flow):
    """Step 1 of sign up and of reset. It never says whether the phone has an account."""
    form = PhoneForm(request.POST or None)
    if form.is_valid():
        phone = form.cleaned_data["phone"]
        problem = send_code(phone)
        if not problem:
            request.session["phone"] = phone
            return redirect(f"{flow}-code")
        form.add_error("phone", problem)
    return render(request, "accounts/phone.html", {"form": form, "flow": flow})


def ask_code(request, flow):
    """Step 2: the right code proves that this visitor holds the phone."""
    phone = request.session.get("phone")
    if not phone:
        return redirect(flow)
    form = CodeForm(request.POST or None)
    if form.is_valid():
        problem = check_code(phone, form.cleaned_data["code"])
        if not problem:
            request.session.cycle_key()  # a session cookie someone saw before this step is worth nothing now
            del request.session["phone"]
            request.session["proved"] = [phone, time.time()]
            return redirect(LAST_STEP[flow])
        form.add_error("code", problem)
    wait = wait_left(PhoneCode.objects.get(phone=phone), timezone.now())
    return render(request, "accounts/code.html", {"form": form, "flow": flow, "phone": phone, "wait": wait})


def proved_phone(request):
    phone, when = request.session.get("proved", (None, 0))
    return phone if time.time() - when < PROOF_SECONDS else None


def signup_details(request):
    """Step 3 of sign up."""
    phone = proved_phone(request)
    if not phone:
        return redirect("signup")
    if not User.objects.filter(phone=phone).exists():
        form = SignupForm(request.POST or None)
        if not form.is_valid():
            return render(request, "accounts/details.html", {"form": form})
        try:
            with transaction.atomic():
                user = User.objects.create_user(phone, **form.cleaned_data)
        except IntegrityError:
            pass  # a double click: the first one already made the account
        else:
            del request.session["proved"]
            login(request, user)
            return redirect("account")
    del request.session["proved"]
    messages.info(request, "এই নম্বরে অ্যাকাউন্ট আছে। লগ ইন করুন। This number already has an account. Log in.")
    return redirect("login")


def reset_password(request):
    """Step 3 of reset. Saving a new password also logs the user out on every other device."""
    phone = proved_phone(request)
    if not phone:
        return redirect("reset")
    user = User.objects.filter(phone=phone).first()
    if user is None:
        messages.info(request, "এই নম্বরে অ্যাকাউন্ট নেই। এখনই খুলুন। This number has no account yet. Make one now.")
        return redirect("signup-details")
    if user.role == User.Role.ADMIN or user.is_staff or user.is_superuser:
        # In demo mode anyone knows the code 123456, so a code must never open an admin account.
        del request.session["proved"]
        messages.info(request, "অ্যাডমিনের পাসওয়ার্ড এখানে বদলানো যায় না। Admin passwords cannot be changed here.")
        return redirect("login")
    form = NewPasswordForm(request.POST or None)
    if not form.is_valid():
        return render(request, "accounts/password.html", {"form": form})
    user.set_password(form.cleaned_data["password"])
    user.save(update_fields=["password"])
    del request.session["proved"]
    messages.success(request, "পাসওয়ার্ড বদলেছে। নতুনটা দিয়ে লগ ইন করুন। Password changed. Log in with the new one.")
    return redirect("login")


@login_required
def account(request):
    """Who you are, the state of your papers, and a form for the ones that are missing or were rejected."""
    user = request.user
    sent = {paper.kind: paper for paper in user.papers.defer("photo")}
    to_send = [kind for kind in user.needed_papers if kind not in sent or sent[kind].status == Paper.Status.REJECTED]
    form = PapersForm(to_send, request.POST or None, request.FILES or None)
    if form.is_valid():
        with transaction.atomic():
            for kind, photo in form.cleaned_data.items():
                user.papers.filter(kind=kind, status=Paper.Status.REJECTED).delete()
                user.papers.get_or_create(kind=kind, defaults={"photo": photo})  # never replaces an approved one
        return redirect("account")
    papers = [
        {
            "name": PAPER_NAMES[kind],
            "status": PAPER_STATUSES[sent[kind].status if kind in sent else "missing"],
            "reason": sent[kind].reason if kind in sent else "",
            "field": form[kind] if kind in to_send else None,
        }
        for kind in user.needed_papers
    ]
    role = dict(PUBLIC_ROLES).get(user.role, user.get_role_display())
    return render(
        request,
        "accounts/account.html",
        {"role": role, "approval": user.approval, "papers": papers, "can_send": bool(to_send)},
    )


@api_view()
@permission_classes([IsAuthenticated])
def me(request):
    """Who is logged in? The app asks this first, to choose the menu. 403 means nobody."""
    user = request.user
    return Response({"name": user.name, "phone": user.phone, "role": user.role, "approval": user.approval})
