from django.contrib.auth import authenticate
from django.db import IntegrityError, transaction
from django.test import TestCase
from django.urls import reverse

from .models import User

PASSWORD = "truck-goes-home-7"


class UserTests(TestCase):
    def test_login_is_by_phone_and_the_password_is_hashed(self):
        user = User.objects.create_user("01000000001", PASSWORD, name="Rahim", role=User.Role.OWNER)
        self.assertNotIn(PASSWORD, user.password)
        self.assertEqual(authenticate(username="01000000001", password=PASSWORD), user)
        self.assertIsNone(authenticate(username="01000000001", password="wrong"))

    def test_one_account_per_phone(self):
        User.objects.create_user("01000000001", PASSWORD, name="Rahim", role=User.Role.OWNER)
        with self.assertRaises(IntegrityError), transaction.atomic():
            User.objects.create_user("01000000001", PASSWORD, name="Karim", role=User.Role.SHIPPER)

    def test_phone_is_required(self):
        with self.assertRaises(ValueError):
            User.objects.create_user("", PASSWORD, name="Rahim", role=User.Role.OWNER)


class AdminPanelTests(TestCase):
    def setUp(self):
        self.boss = User.objects.create_superuser("01000000000", PASSWORD, name="Boss")

    def test_superuser_has_the_admin_role(self):
        self.assertEqual(self.boss.role, User.Role.ADMIN)

    def test_admin_logs_in_by_phone_and_every_user_page_opens(self):
        login = self.client.post(
            reverse("admin:login"), {"username": "01000000000", "password": PASSWORD, "next": "/admin/"}
        )
        self.assertRedirects(login, "/admin/")
        for url in (
            reverse("admin:accounts_user_changelist") + "?q=Boss",
            reverse("admin:accounts_user_add"),
            reverse("admin:accounts_user_change", args=[self.boss.pk]),
        ):
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url).status_code, 200)

    def test_admin_can_add_a_user_who_cannot_open_the_panel(self):
        self.client.force_login(self.boss)
        self.client.post(
            reverse("admin:accounts_user_add"),
            {
                "phone": "01000000002", "name": "Salma", "role": "shipper",
                "password1": PASSWORD, "password2": PASSWORD,
            },
        )
        self.client.force_login(User.objects.get(phone="01000000002"))
        self.assertEqual(self.client.get("/admin/").status_code, 302)
