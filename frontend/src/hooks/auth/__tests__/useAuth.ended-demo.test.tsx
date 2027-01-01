import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw/http";
import { MemoryRouter } from "react-router";
import { apiBaseUrl } from "@/config/baseUrls";
import { useAuth } from "@/hooks/auth/useAuth";
import apiClient, { invalidateAuthSession } from "@/services/apiClient";
import { setAuthTokens } from "@/utilities/tokenUtils";
import {
  authHandlers,
  clearBrowserAuth,
  demoProfile,
  demoToken,
  profile,
  token,
} from "@tests/helpers/auth";
import { TestProviders } from "@tests/helpers/test-providers";
import { gate } from "@tests/helpers/web-locks";
import { server } from "@tests/mocks/server";

const origin = "http://localhost:3000";
const ended = "/?demo_ended=true";
const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

/** the film requests that reached the server */
let sent: number;

beforeEach(() => {
  invalidateAuthSession();
  clearBrowserAuth();
  authHandlers();
  document.cookie = "csrftoken=csrf-test-token; path=/";
  sent = 0;
  server.use(
    http.get(`${apiBaseUrl}/personal-films`, () => {
      sent++;
      return HttpResponse.json({}, { status: 401 });
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  open("/");
});

/** stand the browser on a page of the site */
function open(path: string) {
  const url = new URL(path, origin);
  window.location.href = url.href;
  window.location.pathname = url.pathname;
  window.location.search = url.search;
  window.location.hash = url.hash;
}

function Page() {
  const { user, status, logout } = useAuth();
  return (
    <>
      <output>{user?.username ?? status}</output>
      <button onClick={() => void logout()}>Sign out</button>
    </>
  );
}

function mount(path: string) {
  open(path);
  render(
    <TestProviders>
      <MemoryRouter initialEntries={[path]}>
        <Page />
      </MemoryRouter>
    </TestProviders>,
  );
}

type Token = (exp?: number) => string;

/** open a page that shows someone, whose token then runs out */
async function showThenExpire(path: string, issue: Token) {
  setAuthTokens(issue());
  mount(path);
  await screen.findByText(
    (issue === demoToken ? demoProfile : profile).username,
  );
  setAuthTokens(issue(1));
}

/** a request, and whether it has had an answer */
function ask() {
  const request = { answered: false };
  const answer = () => {
    request.answered = true;
  };
  void apiClient.get("/personal-films").then(answer, answer);
  return request;
}

/** the places a page can meet a refused sign-in; every renewal here is refused */
const places = {
  "a request": async (path: string, issue: Token) => {
    await showThenExpire(path, issue);
    ask();
    await act(settle);
  },
  "its session read": async (path: string, issue: Token) => {
    setAuthTokens(issue(1));
    mount(path);
    await act(settle);
  },
  "its idle check": async (path: string, issue: Token) => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    await showThenExpire(path, issue);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
      await settle();
    });
  },
};
type Place = keyof typeof places;
const everyPlace = Object.keys(places) as Place[]; // the keys of an object written out above

describe("a refused sign-in", () => {
  it.each(everyPlace)(
    "of a demo opens Home, which is told so, when met by %s",
    async (place) => {
      await places[place]("/browse?page=2", demoToken);

      expect(window.location.href).toBe(ended);
      expect(window.location.reload).not.toHaveBeenCalled();
      expect(localStorage.getItem("access_token")).toBeNull();

      // the page is leaving, so nothing more goes out as no one
      const late = ask();
      await act(settle);
      expect(sent).toBe(0);
      expect(late.answered).toBe(false);
      expect(window.location.reload).not.toHaveBeenCalled();
    },
  );

  it.each([
    {
      place: "a request",
      href: "/login?next=%2Fbrowse&session_expired=true",
      reloads: 0,
    },
    { place: "its session read", href: `${origin}/browse`, reloads: 0 },
    { place: "its idle check", href: `${origin}/browse`, reloads: 1 },
  ] as const)(
    "of any other account is dealt with as before when met by $place",
    async ({ place, href, reloads }) => {
      await places[place]("/browse", token);

      expect(window.location.href).toBe(href);
      expect(window.location.reload).toHaveBeenCalledTimes(reloads);
      expect(localStorage.getItem("access_token")).toBeNull();
    },
  );
});

describe("a visitor whose demo has ended, on a page they came to for something else", () => {
  const pages = [
    "/login",
    "/login?verify=verify-key",
    "/login?reset=reset-key",
    "/register",
    "/forgot-password",
    "/privacy",
    "/terms",
  ];

  it.each(pages)(
    "stays on %s, signed out, when it first opens",
    async (path) => {
      setAuthTokens(demoToken(1));
      mount(path);

      expect(await screen.findByText("anonymous")).toBeInTheDocument();
      expect(localStorage.getItem("access_token")).toBeNull();
      expect(window.location.href).toBe(`${origin}${path}`);
      expect(window.location.reload).not.toHaveBeenCalled();
    },
  );

  it.each(
    pages.flatMap((path) =>
      (["a request", "its idle check"] as const).map((place) => ({
        path,
        place,
      })),
    ),
  )(
    "stays on $path, which loads again signed out, when met by $place",
    async ({ path, place }) => {
      await places[place](path, demoToken);

      expect(localStorage.getItem("access_token")).toBeNull();
      expect(window.location.href).toBe(`${origin}${path}`);
      expect(window.location.reload).toHaveBeenCalledOnce();
    },
  );

  it("isn't given a failure by the form they are leaving", async () => {
    await showThenExpire("/login?verify=verify-key", demoToken);
    const request = ask();
    await act(settle);

    expect(window.location.reload).toHaveBeenCalledOnce();
    expect(request.answered).toBe(false);
  });
});

describe("a demo's refusal that arrives after another tab has cleared its sign-in", () => {
  /** hold the renewal until the other tab has acted, then refuse it */
  function holdRenewal() {
    const asked = gate();
    const refuse = gate();
    server.use(
      http.post(`${apiBaseUrl}/auth/refresh`, async () => {
        asked.release();
        await refuse.wait;
        return HttpResponse.json({}, { status: 401 });
      }),
    );
    return { asked: asked.wait, refuse: refuse.release };
  }

  it("leaves a page on its first session read signed out, with no message", async () => {
    const renewal = holdRenewal();
    setAuthTokens(demoToken(1));
    mount("/browse");
    await renewal.asked;
    localStorage.clear();
    renewal.refuse();

    expect(await screen.findByText("anonymous")).toBeInTheDocument();
    expect(window.location.href).toBe(`${origin}/browse`);
    expect(window.location.reload).not.toHaveBeenCalled();
  });

  it("loads a page that shows the demo afresh at its next request, with no message", async () => {
    const renewal = holdRenewal();
    await showThenExpire("/browse", demoToken);
    ask();
    await renewal.asked;
    localStorage.clear();
    renewal.refuse();
    await act(settle);
    expect(window.location.href).toBe(`${origin}/browse`);
    expect(window.location.reload).not.toHaveBeenCalled();

    ask();
    await act(settle);
    expect(window.location.reload).toHaveBeenCalledOnce();
    expect(window.location.href).toBe(`${origin}/browse`);
  });

  it("leaves someone else's sign-in alone, with no message", async () => {
    const renewal = holdRenewal();
    const newcomer = token(undefined, profile.id + 1);
    setAuthTokens(demoToken(1));
    mount("/browse");
    await renewal.asked;
    setAuthTokens(newcomer);
    renewal.refuse();
    await act(settle);

    expect(localStorage.getItem("access_token")).toBe(newcomer);
    expect(window.location.href).toBe(`${origin}/browse`);
  });
});

it("gives no message after a sign-out, even to a request the demo had waiting", async () => {
  const asked = gate();
  const refuse = gate();
  server.use(
    http.post(`${apiBaseUrl}/auth/refresh`, async () => {
      asked.release();
      await refuse.wait;
      return HttpResponse.json({}, { status: 401 });
    }),
  );
  await showThenExpire("/browse", demoToken);
  ask();
  await asked.wait;
  await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
  await act(settle);
  refuse.release();
  await act(settle);

  expect(window.location.href).toBe("/login?signed_out=true");
});
