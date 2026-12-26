from functools import wraps

from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.http import Http404
from django.shortcuts import redirect, render

from accounts.models import User

from .plans import for_page, todays_trips


def for_hub(view):
    """Only hub operators and admins, and only after their papers are approved: anyone can sign up as an operator."""

    @login_required
    @wraps(view)
    def checked(request, *args, **kwargs):
        user, bn = request.user, language(request)["bn"]
        if user.role not in (User.Role.HUB, User.Role.ADMIN):
            messages.info(request, "ওই পাতাটা হাব অপারেটরের জন্য।" if bn else "That page is for hub operators.")
            return redirect("account")
        if user.approval != "approved":
            messages.info(request, "কাগজ অনুমোদনের পরে হাবের পাতা খুলবে।" if bn else "The hub pages open after your papers are approved.")
            return redirect("account")
        return view(request, *args, **kwargs)

    return checked


def language(request):
    """A page shows one language: Bangla, unless the visitor chose English. The switch (issue #7) only has to set
    this cookie. ?lang=en shows one page in English, the same way as on the landing page."""
    chosen = request.GET.get("lang") or request.COOKIES.get("lang")
    lang = "en" if chosen == "en" else "bn"
    return {"lang": lang, "bn": lang == "bn"}


@for_hub
def home(request):
    words = language(request)
    trips = [for_page(trip, words["lang"]) for trip in todays_trips()]
    waiting = [trip for trip in trips if not trip["left"]]
    gone = [trip for trip in trips if trip["left"]]
    return render(request, "hub/home.html", {**words, "next": waiting[0] if waiting else None, "later": waiting[1:], "gone": gone})


@for_hub
def trip(request, number):
    found = next((trip for trip in todays_trips() if trip["id"] == number), None)
    if found is None:
        raise Http404
    words = language(request)
    found = for_page(found, words["lang"])
    plan = {key: found[key] for key in ("truck", "stops", "items", "steps")}
    return render(request, "hub/trip.html", {**words, "trip": found, "plan": plan})
