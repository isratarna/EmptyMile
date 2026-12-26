from io import BytesIO

from django.contrib.admin.models import LogEntry
from django.contrib.auth.models import Permission
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase, TestCase
from django.urls import reverse
from PIL import Image
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.test import APIRequestFactory, force_authenticate

from .models import Paper, User
from .photos import MAX_BYTES, MAX_SIDE, clean_photo

Kind, Status, Role = Paper.Kind, Paper.Status, User.Role


def photo(size=(60, 40), format="JPEG", color="red", **options):
    out = BytesIO()
    Image.new("RGB", size, color).save(out, format, **options)
    return SimpleUploadedFile("card.jpg", out.getvalue())


class PhotoTests(SimpleTestCase):
    def test_the_photo_is_turned_upright_made_small_and_loses_where_it_was_taken(self):
        exif = Image.Exif()
        exif[0x0112] = 6  # the phone was held on its side
        exif.get_ifd(0x8825)[1] = "N"  # GPS
        sent = photo((4000, 1000), exif=exif, comment=b"hidden")
        self.assertTrue(Image.open(sent).getexif().get_ifd(0x8825))
        sent.seek(0)
        clean = clean_photo(sent)
        result = Image.open(BytesIO(clean))
        self.assertEqual((result.format, result.size), ("JPEG", (MAX_SIDE // 4, MAX_SIDE)))
        self.assertFalse(result.getexif())
        self.assertNotIn(b"hidden", clean)

    def test_png_and_webp_are_fine(self):
        for format in ("PNG", "WEBP"):
            with self.subTest(format=format):
                self.assertEqual(Image.open(BytesIO(clean_photo(photo(format=format)))).format, "JPEG")

    def test_anything_else_is_refused(self):
        whole = photo((300, 300)).read()
        for name, content in {
            "text": b"<script>alert(1)</script>",
            "cut in half": whole[: len(whole) // 2],
            "gif": photo(format="GIF").read(),
            "too many bytes": whole + b"0" * MAX_BYTES,
            "too many pixels": photo((8000, 7000), "PNG").read(),
            "a picture bomb": photo((20000, 10000), "PNG").read(),
        }.items():
            with self.subTest(name), self.assertRaises(ValidationError):
                clean_photo(SimpleUploadedFile("card.jpg", content))


class PaperTests(TestCase):
    def setUp(self):
        self.boss = User.objects.create_superuser("01000000000", None, name="Boss")
        self.driver = User.objects.create_user("01000000001", None, name="Rahim", role=Role.DRIVER)
        self.client.force_login(self.driver)

    def send(self, **photos):
        return self.client.post("/account/", photos)

    def paper(self, kind):
        return self.driver.papers.get(kind=kind)

    def decide(self, paper, **button):
        self.client.force_login(self.boss)
        response = self.client.post(reverse("admin:accounts_paper_change", args=[paper.pk]), {"reason": "", **button})
        self.client.force_login(self.driver)
        return response

    def test_each_role_needs_its_own_papers(self):
        needed = {
            Role.SHIPPER: [Kind.NID],
            Role.HUB: [Kind.NID],
            Role.DRIVER: [Kind.NID, Kind.LICENCE],
            Role.OWNER: [Kind.NID, Kind.REGISTRATION],
            Role.ADMIN: [],
        }
        self.assertEqual({role: User(role=role).needed_papers for role in Role}, needed)
        self.assertEqual((self.driver.approval, self.boss.approval), ("missing", "approved"))

    def test_from_sending_to_rejected_to_sent_again_to_approved(self):
        self.assertContains(self.send(nid=photo()), "required")  # the licence is missing, so nothing is saved
        self.assertFalse(self.driver.papers.exists())
        self.assertRedirects(self.send(nid=photo(), licence=photo()), "/account/")
        self.assertEqual(self.driver.approval, "waiting")

        self.decide(self.paper(Kind.NID), _approve="Approve")
        self.assertEqual(self.driver.approval, "waiting")
        old = self.paper(Kind.LICENCE)
        self.decide(old, _reject="Reject", reason="The photo is blurry.")
        self.assertEqual(self.driver.approval, "rejected")
        self.assertContains(self.client.get("/account/"), "The photo is blurry.")

        nid = self.paper(Kind.NID)
        self.send(licence=photo(color="blue"), nid=photo(color="blue"))
        self.assertEqual(self.paper(Kind.NID).photo, nid.photo, "an approved paper cannot be swapped")
        self.assertEqual(self.driver.approval, "waiting")
        self.decide(old, _approve="Approve")  # the admin still had the old photo open
        self.assertEqual(self.driver.approval, "waiting")
        self.decide(self.paper(Kind.LICENCE), _approve="Approve")
        self.assertEqual(self.driver.approval, "approved")
        self.assertEqual(self.client.get("/api/me/").json()["approval"], "approved")
        decisions = LogEntry.objects.filter(user=self.boss).order_by("pk").values_list("change_message", flat=True)
        self.assertEqual(list(decisions), ["Approved.", "Rejected. The photo is blurry.", "Approved."])

    def test_reject_needs_a_reason_and_is_what_enter_does(self):
        self.send(nid=photo(), licence=photo())
        for button in ({"_reject": "Reject"}, {"_reject": "Reject", "reason": "  "}, {}):
            with self.subTest(button=button):
                self.assertContains(self.decide(self.paper(Kind.NID), **button), "Write a reason")
        self.decide(self.paper(Kind.NID), reason="Blurry")  # no button at all
        self.assertEqual(self.paper(Kind.NID).status, Status.REJECTED)
        self.client.force_login(self.boss)
        page = self.client.get(reverse("admin:accounts_paper_change", args=[self.paper(Kind.NID).pk])).content
        self.assertLess(page.index(b"_reject"), page.index(b"_approve"))

    def test_only_an_admin_sees_the_photos(self):
        self.send(nid=photo(), licence=photo())
        url = reverse("admin:accounts_paper_change", args=[self.paper(Kind.NID).pk])
        clerk = User.objects.create_user("01000000002", None, name="Clerk", role=Role.HUB, is_staff=True)
        for user in (None, self.driver, clerk):
            with self.subTest(user=user):
                self.client.logout()
                if user:
                    self.client.force_login(user)
                answer = self.client.get(url, follow=True)
                self.assertNotContains(answer, "data:image", status_code=403 if user is clerk else 200)
        self.client.force_login(self.driver)
        self.assertNotContains(self.client.get("/account/"), "data:image")
        clerk.user_permissions.add(Permission.objects.get(codename="view_paper"))
        self.client.force_login(clerk)
        self.assertNotContains(self.client.get(url), "_approve")  # may look, may not decide
        self.client.force_login(self.boss)
        self.assertContains(self.client.get(url), "data:image/jpeg;base64,")
        self.assertContains(self.client.get(reverse("admin:accounts_paper_changelist")), "Rahim")

    def test_the_photos_go_away_with_the_user(self):
        self.send(nid=photo(), licence=photo())
        self.client.force_login(self.boss)
        self.client.post(reverse("admin:accounts_user_delete", args=[self.driver.pk]), {"post": "yes"})
        self.assertFalse(Paper.objects.exists())


@api_view(["GET", "POST"])
def post_a_trip(request):
    """Like a teammate's new address that says nothing about who may use it."""
    return Response("done")


class LockTests(TestCase):
    def ask(self, method, user=None):
        request = getattr(APIRequestFactory(), method)("/")
        if user:
            force_authenticate(request, user)
        return post_a_trip(request).status_code

    def test_an_unapproved_user_can_read_but_cannot_post_a_trip_or_book(self):
        shipper = User.objects.create_user("01000000001", None, name="Salma", role=Role.SHIPPER)
        self.assertEqual((self.ask("get"), self.ask("post")), (403, 403))
        self.assertEqual((self.ask("get", shipper), self.ask("post", shipper)), (200, 403))
        paper = shipper.papers.create(kind=Kind.NID, photo=b"")
        for status, answer in ((Status.WAITING, 403), (Status.REJECTED, 403), (Status.APPROVED, 200)):
            with self.subTest(status=status):
                paper.status = status
                paper.save()
                self.assertEqual(self.ask("post", shipper), answer)
