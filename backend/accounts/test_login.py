import json
from datetime import timedelta
from importlib import import_module
from io import BytesIO
from unittest.mock import patch
from urllib.error import HTTPError

from django.apps import apps
from django.contrib.auth import authenticate
from django.core.exceptions import ValidationError
from django.db import connection
from django.test import Client, SimpleTestCase, TestCase, override_settings
from django.utils import timezone

from .codes import MAX_SENDS, MAX_TRIES, check_code, send_code
from .models import PhoneCode, User
from .phones import normal_phone

PASSWORD = "truck-goes-home-7"
REAL = "01712345678"
DEMO = "01000000007"


class PhoneTests(TestCase):
    def test_every_way_to_write_a_phone_is_one_account(self):
        user = User.objects.create_user("+880 1712-345678", PASSWORD, name="Rahim", role=User.Role.OWNER)
        for text in ("01712345678", "8801712345678", "+8801712345678", "008801712345678", "1712345678", "০১৭১২৩৪৫৬৭৮"):
            with self.subTest(text=text):
                self.assertEqual(authenticate(username=text, password=PASSWORD), user)
        self.assertTrue(User.objects.filter(phone=REAL).exists())

    def test_only_mobile_and_demo_numbers_are_allowed(self):
        field = User._meta.get_field("phone")
        self.assertEqual(field.clean("+8801000000007", None), DEMO)
        for text in ("01212345678", "01000000100", "0171234567", "017123456789", "+14155552671", "017abc45678", "rahim"):
            with self.subTest(text=text), self.assertRaises(ValidationError):
                field.clean(text, None)

    def test_old_rows_get_the_new_form(self):
        user = User.objects.create_user(REAL, PASSWORD, name="Rahim", role=User.Role.OWNER)
        with connection.cursor() as cursor:
            cursor.execute("UPDATE accounts_user SET phone = '+8801712345678'")
        import_module("accounts.migrations.0002_phone_codes").one_form(apps, None)
        self.assertEqual(User.objects.get(phone=REAL), user)


class CodeTests(TestCase):
    """What a real phone gets. WhatsApp itself is replaced, so these tests never send anything."""

    def setUp(self):
        whatsapp = patch("accounts.codes.urlopen")
        self.urlopen = whatsapp.start()
        self.addCleanup(whatsapp.stop)

    def sent_code(self):
        return json.loads(self.urlopen.call_args.args[0].data)["text"]["body"][:6]

    def later(self, **time):
        now = timezone.now() + timedelta(**time)
        return patch("accounts.codes.timezone.now", return_value=now)

    @override_settings(DEMO_MODE=True, WHATSAPP_TOKEN="secret", WHATSAPP_PHONE_ID="42", WHATSAPP_TEMPLATE="")
    def test_a_real_phone_gets_a_random_code_even_in_demo_mode(self):
        with patch("accounts.codes.secrets.randbelow", side_effect=[123456, 77]):  # luck must not give 123456
            self.assertIsNone(send_code(REAL))
        request = self.urlopen.call_args.args[0]
        self.assertEqual(request.full_url, "https://graph.facebook.com/v27.0/42/messages")
        self.assertEqual(request.get_header("Authorization"), "Bearer secret")
        self.assertEqual(json.loads(request.data)["to"], "8801712345678")
        self.assertEqual(self.sent_code(), "000077")
        self.assertNotIn("000077", PhoneCode.objects.get().code_hash)
        self.assertIsNotNone(check_code(REAL, "123456"))
        self.assertIsNone(check_code(REAL, "000077"))
        self.assertIsNotNone(check_code(REAL, "000077"), "a code works once")

    @override_settings(WHATSAPP_TEMPLATE="login_code")
    def test_with_a_template_the_code_is_in_the_text_and_in_the_copy_button(self):
        send_code(REAL)
        template = json.loads(self.urlopen.call_args.args[0].data)["template"]
        body, button = (part["parameters"][0]["text"] for part in template["components"])
        self.assertEqual((template["name"], body), ("login_code", button))

    @override_settings(DEMO_MODE=True)
    def test_a_demo_number_gets_123456_and_nothing_is_sent(self):
        self.assertIsNone(send_code(DEMO))
        self.urlopen.assert_not_called()
        with override_settings(DEMO_MODE=False):
            self.assertIsNotNone(check_code(DEMO, "123456"), "turning demo mode off stops codes already given")
        self.assertIsNone(check_code(DEMO, "123456"))

    @override_settings(DEMO_MODE=False)
    def test_without_demo_mode_a_demo_number_gets_nothing(self):
        self.assertIsNotNone(send_code(DEMO))
        self.assertIsNotNone(check_code(DEMO, "123456"))
        self.urlopen.assert_not_called()

    def test_a_code_dies_after_ten_minutes_or_five_wrong_tries(self):
        send_code(REAL)
        with self.later(minutes=10):
            self.assertIsNotNone(check_code(REAL, self.sent_code()))
        for _ in range(MAX_TRIES):
            self.assertIsNotNone(check_code(REAL, "wrong"))
        self.assertIsNotNone(check_code(REAL, self.sent_code()))

    def test_one_code_a_minute_and_five_an_hour(self):
        send_code(REAL)
        self.assertIsNone(send_code(REAL))
        self.assertEqual(self.urlopen.call_count, 1)
        for minute in range(2, MAX_SENDS + 1):
            with self.later(minutes=minute):
                self.assertIsNone(send_code(REAL))
        with self.later(minutes=30):
            self.assertIsNotNone(send_code(REAL))
        self.assertEqual(self.urlopen.call_count, MAX_SENDS)
        with self.later(minutes=61):
            self.assertIsNone(send_code(REAL))
        self.assertEqual(self.urlopen.call_count, MAX_SENDS + 1)

    def test_a_used_code_can_be_replaced_at_once_but_never_more_than_five_an_hour(self):
        for _ in range(MAX_SENDS):
            self.assertIsNone(send_code(REAL))
            self.assertIsNone(check_code(REAL, self.sent_code()))
        self.assertIsNotNone(send_code(REAL))
        self.assertEqual(self.urlopen.call_count, MAX_SENDS)

    def test_when_whatsapp_refuses_the_person_is_told_and_can_try_again_at_once(self):
        refused = HTTPError("url", 400, "Bad Request", {}, BytesIO(b"not in allowed list"))
        for problem in (refused, TimeoutError()):
            self.urlopen.side_effect = problem
            with self.subTest(problem=problem), self.assertLogs("accounts.codes", "ERROR"):
                self.assertIsNotNone(send_code(REAL))
        self.assertEqual(self.urlopen.call_count, 2)


@override_settings(DEMO_MODE=True)
class PageTests(TestCase):
    def prove(self, flow, phone=DEMO):
        self.client.post(f"/{flow}/", {"phone": phone})
        return self.client.post(f"/{flow}/code/", {"code": "123 456"})

    def test_all_four_public_roles_sign_up_log_out_and_log_in(self):
        for number, role in enumerate(["shipper", "owner", "driver", "hub"]):
            with self.subTest(role=role):
                phone = f"0100000001{number}"
                self.assertRedirects(self.prove("signup", phone), "/signup/details/")
                done = self.client.post("/signup/details/", {"name": "Salma", "role": role, "password": PASSWORD})
                self.assertRedirects(done, "/account/")
                self.assertEqual(self.client.get("/api/me/").json(), {"name": "Salma", "phone": phone, "role": role, "approval": "missing"})
                self.assertRedirects(self.client.post("/logout/"), "/login/")
                self.assertEqual(self.client.get("/api/me/").status_code, 403)
                back = self.client.post("/login/", {"username": f"+88{phone}", "password": PASSWORD})
                self.assertRedirects(back, "/account/")
                self.client.post("/logout/")

    def test_nobody_signs_up_as_admin_or_without_a_good_password(self):
        self.prove("signup")
        for wrong in ({"role": "admin"}, {"password": "12345678"}, {"name": " "}):
            with self.subTest(wrong=wrong):
                form = {"name": "Salma", "role": "driver", "password": PASSWORD, **wrong}
                self.assertEqual(self.client.post("/signup/details/", form).status_code, 200)
        self.assertFalse(User.objects.exists())

    def test_the_last_step_needs_a_right_code(self):
        self.client.post("/signup/", {"phone": DEMO})
        self.assertContains(self.client.post("/signup/code/", {"code": "000000"}), "not the code")
        for url, start in (("/signup/details/", "/signup/"), ("/reset/password/", "/reset/")):
            self.assertRedirects(self.client.post(url, {"password": PASSWORD}), start)
        self.assertRedirects(Client().get("/signup/code/"), "/signup/")
        self.prove("signup")
        with patch("accounts.views.time.time", return_value=timezone.now().timestamp() + 601):
            self.assertRedirects(self.client.get("/signup/details/"), "/signup/")

    def test_reset_changes_the_password_and_logs_out_other_devices(self):
        User.objects.create_user(DEMO, PASSWORD, name="Rahim", role=User.Role.OWNER)
        other = Client()
        other.login(username=DEMO, password=PASSWORD)
        self.prove("reset")
        self.assertRedirects(self.client.post("/reset/password/", {"password": "new-road-home-9"}), "/login/")
        self.assertEqual(other.get("/api/me/").status_code, 403)
        self.assertIsNone(authenticate(username=DEMO, password=PASSWORD))
        self.assertIsNotNone(authenticate(username=DEMO, password="new-road-home-9"))
        self.assertRedirects(self.client.post("/reset/password/", {"password": "again-again-1"}), "/reset/")

    def test_only_the_holder_of_a_phone_learns_whether_it_has_an_account(self):
        User.objects.create_user(DEMO, PASSWORD, name="Rahim", role=User.Role.OWNER)
        for flow in ("signup", "reset"):
            for phone in (DEMO, "01000000008"):
                PhoneCode.objects.all().delete()
                with self.subTest(flow=flow, phone=phone):
                    self.assertRedirects(self.client.post(f"/{flow}/", {"phone": phone}), f"/{flow}/code/")
        self.prove("signup")
        self.assertRedirects(self.client.get("/signup/details/"), "/login/")
        self.prove("reset", "01000000009")
        self.assertRedirects(self.client.get("/reset/password/"), "/signup/details/")

    def test_a_code_never_opens_an_admin_account(self):
        User.objects.create_superuser(DEMO, PASSWORD, name="Boss")
        self.prove("reset")
        self.assertRedirects(self.client.post("/reset/password/", {"password": "new-road-home-9"}), "/login/")
        self.assertIsNotNone(authenticate(username=DEMO, password=PASSWORD))

    def test_forms_refuse_a_post_from_another_website(self):
        strict = Client(enforce_csrf_checks=True)
        for url in ("/login/", "/logout/", "/signup/", "/signup/code/", "/signup/details/", "/reset/password/"):
            with self.subTest(url=url):
                self.assertEqual(strict.post(url).status_code, 403)


class SettingsTests(SimpleTestCase):
    def test_the_api_takes_only_the_session_cookie(self):
        from rest_framework.settings import api_settings

        names = [login.__name__ for login in api_settings.DEFAULT_AUTHENTICATION_CLASSES]
        self.assertEqual(names, ["SessionAuthentication"])

    def test_a_wrong_phone_is_never_turned_into_another_one(self):
        self.assertEqual(normal_phone("017x12345678"), "017x12345678")
