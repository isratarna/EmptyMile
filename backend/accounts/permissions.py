from rest_framework.permissions import SAFE_METHODS, BasePermission


class IsApproved(BasePermission):
    """The rule for every API address that does not choose its own: reading needs a login, and changing
    anything also needs approved papers. So nobody can post a trip or book before an admin says yes.

    A view with its own rule replaces this one, so name both: @permission_classes([IsApproved, YourRule])."""

    message = "Your papers are not approved yet."

    def has_permission(self, request, view):
        user = request.user
        return user.is_authenticated and (request.method in SAFE_METHODS or user.approval == "approved")
