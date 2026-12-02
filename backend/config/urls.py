"""URL configuration for app project.

the `urlpatterns` list routes URLs to views. for more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/

Examples:
function views
    1. add an import:  from my_app import views
    2. add a URL to urlpatterns:  path('', views.home, name='home')
class-based views
    1. add an import:  from other_app.views import Home
    2. add a URL to urlpatterns:  path('', Home.as_view(), name='home')
including another URLconf
    1. import the include() function: from django.urls import include, path
    2. add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""

from django.conf import settings
from django.contrib import admin
from django.urls import include, path

from .api import api

urlpatterns = [
    path("admin/", admin.site.urls),  # pyright: ignore[reportArgumentType, reportCallIssue]  # django-types limitation: admin.site.urls type inference incomplete
    # django-allauth headless mode (SPA/API-only)
    # provides JSON API endpoints for OAuth, email verification, password reset
    # browser API: /_allauth/browser/v1/...
    path("_allauth/", include("allauth.headless.urls")),
    # django-allauth traditional URLs (needed for OAuth callbacks)
    # OAuth providers redirect to /accounts/<provider>/login/callback/
    # these are still needed even in headless mode for OAuth flow completion
    path("accounts/", include("allauth.urls")),
    # Django Ninja API (modern, type-safe endpoints)
    # all authentication, movie, core, and user data endpoints provided by Django Ninja
    path("api/", api.urls),
]

if settings.ENVIRONMENT == "development":
    urlpatterns += [path("__debug__/", include("debug_toolbar.urls"))]
