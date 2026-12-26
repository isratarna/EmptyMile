from django import forms
from django.contrib.auth.forms import AuthenticationForm, UsernameField
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.utils.html import format_html

from .models import User
from .phones import plain_digits


def two_languages(bangla, english):
    return format_html('{} <span lang="en">{}</span>', bangla, english)


# Anyone can choose one of these four. An admin is made only by another admin.
PUBLIC_ROLES = [
    (User.Role.SHIPPER, two_languages("মাল পাঠাই", User.Role.SHIPPER.label)),
    (User.Role.OWNER, two_languages("ট্রাকের মালিক", User.Role.OWNER.label)),
    (User.Role.DRIVER, two_languages("ট্রাক চালাই", User.Role.DRIVER.label)),
    (User.Role.HUB, two_languages("হাবে কাজ করি", User.Role.HUB.label)),
]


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
