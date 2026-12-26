import os
from unittest.mock import patch

from django.contrib.staticfiles import finders
from django.db import OperationalError, connection
from django.test import RequestFactory, SimpleTestCase, TestCase
from django.views.defaults import server_error


class HealthTests(TestCase):
    def test_ok_without_login_and_on_postgresql(self):
        response = self.client.get("/api/health/", headers={"accept": "text/html,*/*;q=0.8"})  # as a browser asks
        self.assertEqual((response.status_code, response.json()), (200, {"status": "ok", "database": "ok"}))
        self.assertEqual(connection.vendor, "postgresql")

    def test_503_without_leaking_the_reason_when_the_database_is_down(self):
        with (
            patch("config.views.connection.cursor", side_effect=OperationalError("secret host")),
            self.assertLogs("config.views", "ERROR"),
        ):
            response = self.client.get("/api/health/")
        self.assertEqual(response.status_code, 503)
        self.assertNotIn("secret", response.content.decode())


class PageTests(SimpleTestCase):
    def test_home_opens_the_landing_page(self):
        response = self.client.get("/")
        self.assertRedirects(response, "/static/landing/index.html", fetch_redirect_response=False)
        self.assertTrue(finders.find(os.path.join("landing", "index.html")))

    def test_error_pages_use_our_design(self):
        missing = self.client.get("/no-such-road/")
        self.assertContains(missing, "No road goes here", status_code=404)
        self.assertContains(server_error(RequestFactory().get("/")), "The truck has stopped", status_code=500)
