from django.contrib.auth.views import LoginView, LogoutView
from django.urls import path

from . import views
from .forms import LoginForm

urlpatterns = [
    path("signup/", views.ask_phone, {"flow": "signup"}, name="signup"),
    path("signup/code/", views.ask_code, {"flow": "signup"}, name="signup-code"),
    path("signup/details/", views.signup_details, name="signup-details"),
    path("reset/", views.ask_phone, {"flow": "reset"}, name="reset"),
    path("reset/code/", views.ask_code, {"flow": "reset"}, name="reset-code"),
    path("reset/password/", views.reset_password, name="reset-password"),
    path(
        "login/",
        LoginView.as_view(
            template_name="accounts/login.html", authentication_form=LoginForm, redirect_authenticated_user=True
        ),
        name="login",
    ),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("account/", views.account, name="account"),
    path("api/me/", views.me, name="me"),
]
