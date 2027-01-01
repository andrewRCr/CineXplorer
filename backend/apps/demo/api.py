"""the public route that starts a demo account"""

from __future__ import annotations

from zoneinfo import ZoneInfo

from django.http import HttpRequest, HttpResponse
from ninja import Router

from apps.authentication.schemas import TokenResponseSchema
from apps.authentication.throttles import DemoThrottle
from apps.core.schemas import ErrorResponseSchema
from apps.demo.schemas import DemoStartSchema
from apps.demo.services.demo_service import DemoService

demo_router = Router(tags=["Demo"])


@demo_router.post(
    "/",
    auth=None,
    response={
        200: TokenResponseSchema,
        422: ErrorResponseSchema,
        429: ErrorResponseSchema,
        503: ErrorResponseSchema,
    },
    throttle=[DemoThrottle("20/d")],
)
def start_demo(
    request: HttpRequest, response: HttpResponse, payload: DemoStartSchema
) -> dict[str, object]:
    """Make a demo account filled with sample films, and sign the visitor in to it.

    The answer is a password sign-in's: the access token in the body and the refresh token in
    its HttpOnly cookie, kept between browser sessions. Any other sign-in the browser holds ends
    once the demo is made. A start that fails makes nothing and leaves that sign-in as it was.
    An address can start 20 a day, and none while starts can't be counted. The site holds a
    limited number of demos.
    The account and everything in it are deleted one to two days later.
    """
    return DemoService().start(request, response, ZoneInfo(payload.time_zone))
