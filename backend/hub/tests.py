import re
from datetime import datetime
from unittest.mock import patch
from zoneinfo import ZoneInfo

from django.test import SimpleTestCase, TestCase
from django.urls import reverse

from accounts.models import Paper, User

from .plans import clock, loading_steps, todays_trips, totals

DHAKA = ZoneInfo("Asia/Dhaka")
NEAR = 0.001


def at(hour, minute=0):
    return datetime(2026, 12, 26, hour, minute, tzinfo=DHAKA)


def overlap(a, b, side):
    """How many metres two items share, along (0), across (1) or up (2)."""
    return min(a["at"][side] + a["size"][side], b["at"][side] + b["size"][side]) - max(a["at"][side], b["at"][side])


class PlanTests(SimpleTestCase):
    def test_every_sample_can_really_be_loaded_and_unloaded(self):
        for trip in todays_trips(at(12)):
            items, inside = trip["items"], trip["truck"]["inside"]
            for n, item in enumerate(items):
                with self.subTest(trip=trip["id"], item=n):
                    for side in range(3):  # inside the truck
                        self.assertGreaterEqual(item["at"][side], 0)
                        self.assertLessEqual(item["at"][side] + item["size"][side], inside[side] + NEAR)
                    held = 0
                    for older in items[:n]:
                        along, across, up = (overlap(item, older, side) for side in range(3))
                        self.assertFalse(min(along, across, up) > NEAR, "two items in one place")
                        # nothing already in stands between this item's place and the door, or above it
                        nearer_door = older["at"][0] > item["at"][0] + NEAR
                        self.assertFalse(nearer_door and across > NEAR and up > NEAR, "the way in is blocked")
                        higher = older["at"][2] > item["at"][2] + NEAR
                        self.assertFalse(higher and along > NEAR and across > NEAR, "goes under something")
                        self.assertGreaterEqual(older["stop"], item["stop"], "the last stop goes in first")
                        if abs(older["at"][2] + older["size"][2] - item["at"][2]) < NEAR:
                            held += max(along, 0) * max(across, 0)
                    if item["at"][2] > NEAR:
                        self.assertGreater(held, 0.7 * item["size"][0] * item["size"][1], "floating")

    def test_samples_keep_the_limits_of_the_quick_check(self):
        for trip in todays_trips(at(12)):
            numbers = totals(trip)
            self.assertLessEqual(numbers["kg_percent"], 100)
            self.assertLessEqual(numbers["space_percent"], 85)

    def test_steps_group_the_items_and_say_where_they_go(self):
        trip = todays_trips(at(12))[1]
        steps = loading_steps(trip)
        self.assertEqual(sum(step["count"] for step in steps), len(trip["items"]))
        self.assertEqual([step["first"] for step in steps][:3], [0, 21, 42])
        first, spice, yarn, last = steps[0], steps[5], steps[6], steps[-1]
        self.assertEqual((first["to"]["name"]["en"], first["count"], first["kg"]), ("Rajshahi", 21, 1050))
        self.assertEqual(first["where"]["en"], "against the front wall, wall to wall")
        self.assertEqual(first["how"]["bn"], "পাশাপাশি ৩টা, ৭ থাক উঁচু")
        self.assertEqual(spice["where"]["en"], "against the goods already in, on the left")
        self.assertEqual(yarn["where"]["en"], "against the goods already in, on the right")
        self.assertEqual(last["how"]["en"], "3 side by side, up to 2 high")

    def test_the_step_text_never_says_against_when_there_is_a_gap(self):
        item = {"stop": 1, "shipment": "A", "kind": "carton", "name": {"bn": "ক", "en": "Box"}, "kg": 10, "size": [0.5, 0.5, 0.5]}
        trip = {
            "truck": {"inside": [4, 2, 2]},
            "stops": [{"name": {"bn": "নাটোর", "en": "Natore"}}],
            "items": [{**item, "at": [0, 0, 0]}, {**item, "at": [1.5, 0.75, 0]}, {**item, "at": [1.5, 0.75, 0.5], "name": {"bn": "খ", "en": "Top"}}],
        }
        where = [step["where"]["en"] for step in loading_steps(trip)]
        self.assertEqual(where[1], "1.5 m from the front wall, in the middle")
        self.assertEqual(where[2], "1.5 m from the front wall, in the middle, on top of the goods already in")

    def test_weight_shares(self):
        box = {"kg": 100, "size": [1, 1, 1]}
        truck = {"inside": [4, 2, 2], "max_kg": 1000}
        numbers = totals({"truck": truck, "items": [{**box, "at": [0, 0, 0]}, {**box, "at": [2, 0, 0]}]})
        self.assertEqual((numbers["kg"], numbers["kg_percent"], numbers["space_percent"]), (200, 20, 12))
        self.assertEqual((numbers["front"], numbers["back"], numbers["left"], numbers["right"]), (62, 38, 75, 25))
        empty = totals({"truck": truck, "items": []})
        self.assertEqual((empty["kg"], empty["front"], empty["left"]), (0, 50, 50))

    def test_the_clock_uses_the_words_people_say(self):
        words = {0: "রাত ১২:০৫", 5: "ভোর ৫:০৫", 6: "সকাল ৬:০৫", 13: "দুপুর ১:০৫", 16: "বিকাল ৪:০৫", 19: "সন্ধ্যা ৭:০৫", 21: "রাত ৯:০৫"}
        self.assertEqual({hour: clock(at(hour, 5))["bn"] for hour in words}, words)
        self.assertEqual([clock(at(hour, 5))["en"] for hour in (0, 12, 21)], ["12:05 am", "12:05 pm", "9:05 pm"])


class PageTests(TestCase):
    def setUp(self):
        self.operator = self.person("01000000021", User.Role.HUB)
        self.client.force_login(self.operator)

    def person(self, phone, role, paper=Paper.Status.APPROVED):
        user = User.objects.create_user(phone, None, name="Salma", role=role)
        for kind in user.needed_papers if paper else []:
            Paper.objects.create(user=user, kind=kind, photo=b"x", status=paper)
        return user

    def home(self, now, **query):
        with patch("hub.views.todays_trips", lambda: todays_trips(now)):
            return self.client.get(reverse("hub"), query)

    def test_only_approved_hub_operators_and_admins_get_in(self):
        pages = [reverse("hub"), reverse("hub-trip", args=[2])]
        admin = User.objects.create_superuser("01000000022", None, name="Boss")
        outside = [
            self.person("01000000023", User.Role.HUB, paper=None),
            self.person("01000000024", User.Role.HUB, paper=Paper.Status.WAITING),
            self.person("01000000025", User.Role.HUB, paper=Paper.Status.REJECTED),
            self.person("01000000026", User.Role.SHIPPER),
            self.person("01000000027", User.Role.OWNER),
            self.person("01000000028", User.Role.DRIVER),
        ]
        for page in pages:
            for user in (self.operator, admin):
                self.client.force_login(user)
                self.assertEqual(self.client.get(page).status_code, 200)
            for user in outside:
                with self.subTest(page=page, user=user):
                    self.client.force_login(user)
                    self.assertRedirects(self.client.get(page), reverse("account"))
            self.client.logout()
            self.assertRedirects(self.client.get(page), f"{reverse('login')}?next={page}")

    def test_the_account_page_leads_to_the_trips_only_when_they_will_open(self):
        waiting = self.person("01000000024", User.Role.HUB, paper=Paper.Status.WAITING)
        for user, shown in ((self.operator, True), (waiting, False), (self.person("01000000027", User.Role.OWNER), False)):
            self.client.force_login(user)
            self.assertEqual(reverse("hub") in self.client.get(reverse("account")).content.decode(), shown)

    def test_the_next_trip_is_the_first_one_that_has_not_left(self):
        for now, following, later, gone in ((at(5), 1, 3, 0), (at(6, 30), 2, 2, 1), (at(21, 30), 3, 1, 2), (at(23, 29), 4, 0, 3)):
            with self.subTest(now=now):
                page = self.home(now).context
                self.assertEqual((page["next"]["id"], len(page["later"]), len(page["gone"])), (following, later, gone))

    def test_after_the_last_truck_and_on_a_day_without_trips(self):
        page = self.home(at(23, 45))
        self.assertContains(page, "আজকের সব ট্রাক চলে গেছে।")
        self.assertContains(page, "painted-truckempty.webp")
        self.assertEqual((page.context["next"], len(page.context["gone"])), (None, 4))
        with patch("hub.views.todays_trips", list):
            page = self.client.get(reverse("hub"))
        self.assertContains(page, "আজ কোনো ট্রিপ নেই।")
        self.assertContains(page, "painted-truckempty.webp")
        self.assertNotContains(page, "<h2>")

    def test_the_home_page_opens_every_trip_and_does_not_load_the_3d(self):
        page = self.home(at(5))
        self.assertNotContains(page, "three")
        for number in (1, 2, 3, 4):
            self.assertContains(page, reverse("hub-trip", args=[number]))
            self.assertEqual(self.client.get(reverse("hub-trip", args=[number])).status_code, 200)
        self.assertEqual(self.client.get(reverse("hub-trip", args=[99])).status_code, 404)

    def test_the_trip_page_gives_the_steps_as_words_and_the_boxes_to_the_3d(self):
        page = self.client.get(reverse("hub-trip", args=[2]))
        self.assertContains(page, "data-step=", count=10)
        self.assertContains(page, "২১টা চিনির বস্তা")
        self.assertContains(page, "সামনের দেয়াল ঘেঁষে, পুরো চওড়া জুড়ে")
        self.assertContains(page, "নমুনা")
        plan = page.context["plan"]
        self.assertEqual(len(plan["items"]), 117)
        self.assertEqual(plan["stops"][2]["name"], "রাজশাহী")

    def test_a_page_never_mixes_the_languages(self):
        def words(page):
            """What a person reads or hears: the text and the labels, without the code."""
            html = re.sub(r"<(script|style).*?</\1>", " ", page.content.decode(), flags=re.S)
            return " ".join([*re.findall(r'aria-label="([^"]*)"', html), re.sub(r"<[^>]*>", " ", html)])

        for language in ("bn", "en"):
            self.client.cookies["lang"] = language
            pages = [self.home(at(6, 45)), self.home(at(23, 45)), *(self.client.get(reverse("hub-trip", args=[n])) for n in (1, 2, 3, 4))]
            with patch("hub.views.todays_trips", list):
                pages.append(self.client.get(reverse("hub")))
            for page in pages:
                self.assertContains(page, f'<html lang="{language}">')
                text = re.sub(r"EmptyMile|EM-\d+|&\w+;|&#\w+;", " ", words(page))
                self.assertEqual(re.findall(r"[A-Za-z0-9]+" if language == "bn" else r"[\u0980-\u09ff]+", text), [])

    def test_bangla_first_and_english_only_when_chosen(self):
        self.assertContains(self.home(at(5)), "আজকের ট্রিপ")
        self.assertContains(self.home(at(5), lang="en"), "Today's trips")
        self.client.cookies["lang"] = "something else"
        self.assertContains(self.home(at(5)), "আজকের ট্রিপ")
