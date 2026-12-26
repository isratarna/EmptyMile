from django.contrib import admin
from django.templatetags.static import static
from django.urls import include, path
from django.views.generic import RedirectView

from .views import health

admin.site.site_title = "EmptyMile admin"
admin.site.site_header = "EmptyMile"
admin.site.index_title = "Control room"

urlpatterns = [
    path("", RedirectView.as_view(url=static("landing/index.html"))),
    path("admin/", admin.site.urls),
    path("api/health/", health),
    path("", include("accounts.urls")),
    path("", include("hub.urls")),
]
