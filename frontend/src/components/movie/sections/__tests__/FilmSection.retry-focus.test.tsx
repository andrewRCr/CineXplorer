import { expect, it, onTestFinished } from "vitest";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { apiBaseUrl } from "@/config/baseUrls";
import { homeWindowQuery } from "@/lib/queries";
import { PosterRowSection } from "@/components/movie/sections/PosterRowSection";
import { render, screen, waitFor } from "@tests/helpers/test-renderer";
import { gate } from "@tests/helpers/web-locks";
import {
  createMockMovieListItem,
  createMockMoviePage,
} from "@tests/mocks/movieData";
import { server } from "@tests/mocks/server";

it.each([
  { outcome: "loads", succeeds: true, leave: false },
  { outcome: "fails again", succeeds: false, leave: false },
  { outcome: "loads after the visitor tabs away", succeeds: true, leave: true },
])(
  "keeps a place for keyboard focus when a retry $outcome",
  async ({ succeeds, leave }) => {
    const pending = gate();
    onTestFinished(pending.release);
    let reads = 0;
    server.use(
      http.get(`${apiBaseUrl}/movies/now-playing`, async () => {
        if (++reads === 1)
          return HttpResponse.json({ detail: "Unavailable" }, { status: 503 });
        await pending.wait;
        return succeeds
          ? HttpResponse.json(
              createMockMoviePage([
                createMockMovieListItem({ title: "A film" }),
              ]),
            )
          : HttpResponse.json({ detail: "Still unavailable" }, { status: 503 });
      }),
    );
    const user = userEvent.setup();
    render(
      <>
        <PosterRowSection
          title="In theaters"
          query={homeWindowQuery("now-playing")}
        />
        <button type="button">Continue</button>
      </>,
    );
    const retry = await screen.findByRole("button", { name: "Retry" });
    await user.tab();
    expect(retry).toHaveFocus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(reads).toBe(2));
    expect(retry).toHaveFocus();
    expect(retry).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("Couldn't load these films.")).toBeVisible();
    await user.keyboard("{Enter} ");
    if (leave) {
      await user.tab();
      expect(screen.getByRole("button", { name: "Continue" })).toHaveFocus();
    }

    pending.release();
    if (!succeeds) {
      await waitFor(() =>
        expect(retry).not.toHaveAttribute("aria-disabled", "true"),
      );
      expect(retry).toHaveFocus();
    } else {
      await waitFor(() => {
        expect(retry).not.toBeInTheDocument();
        expect(
          leave
            ? screen.getByRole("button", { name: "Continue" })
            : screen.getByRole("heading", { name: "In theaters" }),
        ).toHaveFocus();
      });
    }
    expect(reads).toBe(2);
  },
);
