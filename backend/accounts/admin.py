from base64 import b64encode

from django import forms
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin
from django.utils.html import format_html

from .models import Paper, User


@admin.register(User)
class UserAdmin(DjangoUserAdmin):
    list_display = ["phone", "name", "role", "is_active"]
    list_filter = ["role", "is_active"]
    search_fields = ["phone", "name"]
    ordering = ["-date_joined"]
    readonly_fields = ["last_login", "date_joined"]
    fieldsets = [
        (None, {"fields": ["phone", "password"]}),
        ("Person", {"fields": ["name", "role"]}),
        ("Access", {"fields": ["is_active", "is_staff", "is_superuser", "groups", "user_permissions"]}),
        ("Dates", {"fields": ["last_login", "date_joined"]}),
    ]
    add_fieldsets = [
        (None, {"fields": ["phone", "name", "role", "password1", "password2"]}),
    ]


class PaperDecisionForm(forms.ModelForm):
    reason = forms.CharField(
        max_length=200,
        required=False,
        help_text="Only to reject. The user reads this, so say what to fix.",
        widget=forms.TextInput(attrs={"list": "reasons", "class": "vTextField"}),
    )

    def clean(self):
        if "_approve" not in self.data and not self.cleaned_data.get("reason"):
            self.add_error("reason", "Write a reason, so the user knows what to fix.")


@admin.register(Paper)
class PaperAdmin(admin.ModelAdmin):
    """The admin opens a paper, looks at the photo, and approves or rejects it. Buttons: templates/admin/accounts/paper."""

    form = PaperDecisionForm
    list_display = ["user", "role", "kind", "status", "sent_at"]
    list_filter = ["status", "kind"]
    list_select_related = ["user"]
    search_fields = ["user__phone", "user__name"]
    ordering = ["-status", "sent_at"]  # by letter: waiting, rejected, approved. The oldest first
    fields = ["user", "role", "kind", "status", "sent_at", "picture", "reason"]
    readonly_fields = ["user", "role", "kind", "status", "sent_at", "picture"]

    def get_queryset(self, request):
        return super().get_queryset(request).defer("photo")

    def has_add_permission(self, request):
        return False

    @admin.display(ordering="user__role")
    def role(self, paper):
        return paper.user.get_role_display()

    @admin.display(description="Photo")
    def picture(self, paper):
        # Inside the page itself, so the photo has no address that could be shared or guessed.
        photo = b64encode(paper.photo).decode()
        return format_html('<img class="paper-photo" src="data:image/jpeg;base64,{}" alt="{}">', photo, paper)

    def save_model(self, request, paper, form, change):
        approved = "_approve" in request.POST
        paper.status = Paper.Status.APPROVED if approved else Paper.Status.REJECTED
        if approved:
            paper.reason = ""
        paper.save(update_fields=["status", "reason"])

    def construct_change_message(self, request, form, formsets, add=False):
        paper = form.instance
        return f"{paper.get_status_display()}. {paper.reason}".strip()
