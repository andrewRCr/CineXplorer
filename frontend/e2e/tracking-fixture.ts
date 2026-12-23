import { execFileSync } from "node:child_process";
import { randomInt, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import type { components } from "@/types/api";
import {
    createMockCatalogueFilm,
    createMockMoviePage,
} from "../tests/mocks/movieData";
import { movieDetail } from "./catalogue";
import { test as base, expect } from "./fixtures";
import { target } from "./target";

const browsePath = "/api/movies/browse";

type TrackingFilm = {
    id: number;
    title: string;
    username: string;
    password: string;
    /** how many other films the account has in Next Up */
    rankedFilms: number;
};

const root = fileURLToPath(new URL("../../", import.meta.url));

function databaseFixture(film: TrackingFilm, remove = false) {
    // use the same Compose project as the browser target, including CI's overrides
    execFileSync(
        "docker",
        [
            "compose",
            ...(process.env.COMPOSE_FILE
                ? []
                : ["-f", "infrastructure/docker-compose.yml"]),
            "exec",
            "-T",
            "backend",
            "nice",
            "-n",
            "15",
            "python",
            "manage.py",
            "shell",
            "-c",
            `
import json, sys
from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from allauth.account.models import EmailAddress
from apps.core.models import Movie
from apps.user_movie_data.models import UserMovieData
assert settings.ENVIRONMENT == "development", "Browser fixtures require development settings"
data = json.load(sys.stdin)
User = get_user_model()
ranked = range(data["id"] + 1, data["id"] + 1 + data["rankedFilms"])
with transaction.atomic():
    if data["remove"]:
        User.objects.filter(username=data["username"], email=data["username"] + "@example.com").delete()
        Movie.objects.filter(tmdb_id=data["id"], title=data["title"]).delete()
        Movie.objects.filter(tmdb_id__in=ranked, title__startswith="Ranked film ").delete()
        assert not User.objects.filter(username=data["username"]).exists()
        assert not Movie.objects.filter(tmdb_id=data["id"]).exists()
    else:
        user = User.objects.create_user(username=data["username"], email=data["username"] + "@example.com", password=data["password"])
        EmailAddress.objects.create(user=user, email=user.email, verified=True, primary=True)
        Movie.objects.create(tmdb_id=data["id"], title=data["title"], release_date="1981-01-01", vote_average=8, vote_count=20, runtime=100, genre_ids=[])
        for rank, tmdb_id in enumerate(ranked, start=1):
            movie = Movie.objects.create(tmdb_id=tmdb_id, title=f"Ranked film {rank}")
            UserMovieData.objects.create(user=user, movie=movie, user_on_watchlist=True, watchlist_added_at=timezone.now(), user_next_up=True, next_up_rank=rank)
`,
        ],
        {
            cwd: root,
            input: JSON.stringify({ ...film, remove }),
            stdio: ["pipe", "pipe", "pipe"],
            timeout: 30000,
        },
    );
}

export const test = base.extend<{
    rankedFilms: number;
    tracking: TrackingFilm;
}>({
    rankedFilms: [0, { option: true }],
    tracking: async ({ page, rankedFilms }, use) => {
        test.skip(
            target.name !== "local",
            "Temporary database fixtures run only on the local target",
        );
        const identity = randomUUID();
        const film = {
            id: randomInt(1700000000, 2000000000),
            title: "A browser viewing",
            username: `browser-${identity}`,
            password: randomUUID(),
            rankedFilms,
        };
        databaseFixture(film);
        try {
            // catalogue content is synthetic; tracking fields are read from persisted records.
            // backend integration tests separately cover enrichment on the live catalogue endpoints.
            await page.route("**/api/movies/**", async (route) => {
                const request = route.request();
                const path = new URL(request.url()).pathname;
                if (
                    request.method() !== "GET" ||
                    (path !== browsePath && path !== `/api/movies/${film.id}`)
                ) {
                    await route.fallback();
                    return;
                }
                let record:
                    components["schemas"]["UserMovieDataSchema"] | null = null;
                const authorization = request.headers().authorization;
                if (authorization) {
                    const response = await page.request.get(
                        new URL(
                            `/api/user-movie-data/${film.id}`,
                            target.baseURL,
                        ).href,
                        { headers: { authorization } },
                    );
                    expect([200, 404]).toContain(response.status());
                    if (response.ok()) record = await response.json();
                }
                const fields = {
                    title: film.title,
                    user_movie_data: record,
                };
                await route.fulfill({
                    json:
                        path === browsePath
                            ? createMockMoviePage([
                                  createMockCatalogueFilm({
                                      tmdb_id: film.id,
                                      ...fields,
                                  }),
                              ])
                            : { ...movieDetail(film.id), ...fields },
                });
            });
            await use(film);
        } finally {
            databaseFixture(film, true);
        }
    },
});

export { expect };
