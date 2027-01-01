"""Django admin for the project's user model"""

from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import User


@admin.register(User)
class AccountAdmin(UserAdmin):
    """Django's own user admin, with demos told apart from people's accounts"""

    list_display = (*UserAdmin.list_display, "is_demo", "date_joined")
    list_filter = ("is_demo", *UserAdmin.list_filter)
