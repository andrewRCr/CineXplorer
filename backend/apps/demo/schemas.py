"""request schema for starting a demo account"""

from __future__ import annotations

from ninja import Schema
from pydantic import Field

from apps.user_movie_data.schemas import TimeZoneName


class DemoStartSchema(Schema):
    """What a new demo needs to know about its visitor."""

    time_zone: TimeZoneName = Field(
        ..., description="The visitor's IANA time zone, from whose today the demo's days count"
    )
