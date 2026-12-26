from django import forms
from django.contrib.auth.forms import AuthenticationForm, UsernameField
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.utils.html import format_html

from .models import Paper, User
from .phones import plain_digits
from .photos import clean_photo


def two_languages(bangla, english):
    return format_html('{} <span lang="en">{}</span>', bangla, english)


# Anyone can choose one of these four. An admin is made only by another admin.
PUBLIC_ROLES = [
    (User.Role.SHIPPER, two_languages("মাল পাঠাই", User.Role.SHIPPER.label)),
    (User.Role.OWNER, two_languages("ট্রাকের মালিক", User.Role.OWNER.label)),
    (User.Role.DRIVER, two_languages("ট্রাক চালাই", User.Role.DRIVER.label)),
    (User.Role.HUB, two_languages("হাবে কাজ করি", User.Role.HUB.label)),
]

PAPER_NAMES = {
    Paper.Kind.NID: two_languages("জাতীয় পরিচয়পত্র, সামনের দিক", "NID card, front side"),
    Paper.Kind.LICENCE: two_languages("ড্রাইভিং লাইসেন্স", "Driving licence"),
    Paper.Kind.REGISTRATION: two_languages("ট্রাকের রেজিস্ট্রেশন", "Truck registration"),
}
PAPER_STATUSES = {
    "missing": two_languages("দেওয়া হয়নি", "Not sent"),
    "waiting": two_languages("অপেক্ষায়", "Waiting"),
    "approved": two_languages("অনুমোদিত", "Approved"),
    "rejected": two_languages("ফেরত এসেছে", "Rejected"),
}


class LoginForm(AuthenticationForm):
    username = UsernameField(widget=forms.TextInput(attrs={"type": "tel", "autofocus": True}))
    error_messages = {
        **AuthenticationForm.error_messages,
        "invalid_login": "নম্বর বা পাসওয়ার্ড মেলেনি। The number or the password is wrong.",
    }


class PhoneForm(forms.Form):
    phone = forms.CharField(
        max_length=30, widget=forms.TextInput(attrs={"type": "tel", "autocomplete": "tel", "autofocus": True})
    )

    def clean_phone(self):
        return User._meta.get_field("phone").clean(self.cleaned_data["phone"], None)


class CodeForm(forms.Form):
    code = forms.CharField(
        max_length=30,
        widget=forms.TextInput(attrs={"inputmode": "numeric", "autocomplete": "one-time-code", "autofocus": True}),
    )

    def clean_code(self):
        return plain_digits(self.cleaned_data["code"])


class NewPasswordForm(forms.Form):
    password = forms.CharField(strip=False, widget=forms.PasswordInput(attrs={"autocomplete": "new-password"}))

    def clean_password(self):
        password = self.cleaned_data["password"]
        try:
            validate_password(password)
        except ValidationError as error:
            raise ValidationError(
                "পাসওয়ার্ডটা সহজে আন্দাজ করা যায়। অন্তত ৮ অক্ষর দিন, শুধু সংখ্যা নয়। "
                "Too easy to guess. Use at least 8 characters, and not only numbers."
            ) from error
        return password


class SignupForm(NewPasswordForm):
    name = forms.CharField(max_length=100, widget=forms.TextInput(attrs={"autocomplete": "name", "autofocus": True}))
    role = forms.ChoiceField(choices=PUBLIC_ROLES, widget=forms.RadioSelect)


class PhotoField(forms.FileField):
    widget = forms.FileInput(attrs={"accept": "image/jpeg,image/png,image/webp"})

    def to_python(self, data):
        file = super().to_python(data)
        return file and clean_photo(file)


class PapersForm(forms.Form):
    """One photo for each paper that is missing or was rejected."""

    def __init__(self, kinds, *args):
        super().__init__(*args)
        for kind in kinds:
            self.fields[kind] = PhotoField(label=PAPER_NAMES[kind])
