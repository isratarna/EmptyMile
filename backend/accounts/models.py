from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models

from .phones import PhoneField


class UserManager(BaseUserManager):
    def create_user(self, phone, password=None, **fields):
        if not phone:
            raise ValueError("A user needs a phone number")
        user = self.model(phone=phone, **fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, phone, password=None, **fields):
        return self.create_user(
            phone, password, **fields, role=User.Role.ADMIN, is_staff=True, is_superuser=True
        )


class User(AbstractBaseUser, PermissionsMixin):
    """One account per phone number. Django cannot swap this table easily after the first migration."""

    class Role(models.TextChoices):
        OWNER = "owner", "Truck owner"
        DRIVER = "driver", "Driver"
        SHIPPER = "shipper", "Shipper"
        HUB = "hub", "Hub operator"
        ADMIN = "admin", "Admin"

    phone = PhoneField(max_length=20, unique=True)
    name = models.CharField(max_length=100)
    role = models.CharField(max_length=10, choices=Role)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField("can open the admin panel", default=False)
    date_joined = models.DateTimeField(auto_now_add=True)

    objects = UserManager()

    USERNAME_FIELD = "phone"
    REQUIRED_FIELDS = ["name"]

    def __str__(self):
        return f"{self.name} ({self.phone})"

    def get_short_name(self):
        return self.name

    @property
    def needed_papers(self):
        if self.role == self.Role.ADMIN:
            return []
        extra = {self.Role.DRIVER: [Paper.Kind.LICENCE], self.Role.OWNER: [Paper.Kind.REGISTRATION]}
        return [Paper.Kind.NID, *extra.get(self.role, [])]

    @property
    def approval(self):
        """missing, rejected, waiting or approved. Worked out from the papers, so it can never disagree with them."""
        sent = dict(self.papers.values_list("kind", "status"))
        found = {sent.get(kind, "missing") for kind in self.needed_papers}
        return next((status for status in ("missing", "rejected", "waiting") if status in found), "approved")


class PhoneCode(models.Model):
    """The last one-time code sent to a phone. One row per phone, so locking it stops two requests at once."""

    phone = PhoneField(max_length=20, unique=True)
    code_hash = models.CharField(max_length=64)
    sent_at = models.DateTimeField()
    tries = models.PositiveSmallIntegerField(default=0)
    hour_started = models.DateTimeField()
    sends = models.PositiveSmallIntegerField("codes sent in that hour", default=0)


# shortcut: photos are kept in the database, so they have no web address and go away with their user.
# Move them to private file storage if the database gets too big to back up every day.
class Paper(models.Model):
    """A photo of one paper. A new photo is a new row, so an admin can never approve a photo they have not seen."""

    class Kind(models.TextChoices):
        NID = "nid", "NID card"
        LICENCE = "licence", "Driving licence"
        REGISTRATION = "registration", "Truck registration"

    class Status(models.TextChoices):
        WAITING = "waiting", "Waiting"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    user = models.ForeignKey(User, models.CASCADE, related_name="papers")
    kind = models.CharField("paper", max_length=20, choices=Kind)
    photo = models.BinaryField()
    status = models.CharField(max_length=10, choices=Status, default=Status.WAITING)
    reason = models.CharField(max_length=200, blank=True)
    sent_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "kind"], name="one_paper_of_each_kind")]

    def __str__(self):
        return f"{self.get_kind_display()} of {self.user}"
