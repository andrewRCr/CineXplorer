"""movie app models.

this module contains models specific to movie data management,
including blacklists for filtering problematic TMDB results and where
each film's still is aimed.
"""

from django.db import models


class BlacklistedMovie(models.Model):
    """movies to exclude from all TMDB results.

    used to filter out specific TMDB IDs that slip through automated
    filters (e.g., mislabeled content, non-movie entries).

    loaded from the tracked file `apps/movie/data/blacklist.csv` by the
    `sync_blacklist` command; the admin shows it read-only.
    """

    tmdb_id = models.IntegerField(
        unique=True,
        db_index=True,
        help_text="TMDB movie ID to exclude from results",
    )
    reason = models.CharField(
        max_length=255,
        help_text="Why this movie is blacklisted (for documentation)",
    )
    added_at = models.DateTimeField(
        auto_now_add=True,
        help_text="When this entry was added",
    )

    class Meta:
        verbose_name = "Blacklisted Movie"
        verbose_name_plural = "Blacklisted Movies"
        ordering = ["-added_at"]

    def __str__(self) -> str:
        return f"TMDB {self.tmdb_id}: {self.reason}"


class StillAim(models.Model):
    """where the subject of a film's still is, found by the server.

    keyed by the still's TMDB path rather than its film, since a film page can be read for a
    film that isn't stored. a record with no aim says that nothing was found, so the still
    isn't searched again.
    """

    backdrop_path = models.CharField(
        max_length=255, unique=True, help_text="TMDB path of the still"
    )
    aim_x = models.FloatField(
        blank=True, null=True, help_text="Subject's place across, as a fraction of the width"
    )
    aim_y = models.FloatField(
        blank=True, null=True, help_text="Subject's place down, as a fraction of the height"
    )
    aspect_ratio = models.FloatField(help_text="Still's width over its height")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(aim_x__isnull=True, aim_y__isnull=True)
                | models.Q(aim_x__isnull=False, aim_y__isnull=False),
                name="still_aim_whole",
            ),
            models.CheckConstraint(
                condition=models.Q(aim_x__isnull=True) | models.Q(aim_x__range=(0, 1)),
                name="still_aim_x_range",
            ),
            models.CheckConstraint(
                condition=models.Q(aim_y__isnull=True) | models.Q(aim_y__range=(0, 1)),
                name="still_aim_y_range",
            ),
            models.CheckConstraint(
                condition=models.Q(aspect_ratio__gt=0), name="still_aim_aspect_ratio_positive"
            ),
        ]

    def __str__(self) -> str:
        return self.backdrop_path
