from django.urls import path

from . import views

urlpatterns = [
    path("hub/", views.home, name="hub"),
    path("hub/trips/<int:number>/", views.trip, name="hub-trip"),
]
