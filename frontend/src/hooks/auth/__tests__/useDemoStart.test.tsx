import { useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, onTestFinished } from "vitest";
import { http, HttpResponse } from "msw/http";
import { MemoryRouter } from "react-router";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import { Toaster, toaster } from "@/components/core/chakra/toaster";
import { apiBaseUrl, siteOrigin } from "@/config/baseUrls";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useDemoStart } from "@/hooks/auth/useDemoStart";
import { signOutChannel } from "@/hooks/auth/useSharedSignOut";
import { connectAnnouncer } from "@/lib/announcer";
import { clearSession, sessionKey } from "@/lib/session";
import apiClient, { invalidateAuthSession } from "@/services/apiClient";
import { setAuthTokens } from "@/utilities/tokenUtils";
import {
  authHandlers,
  clearBrowserAuth,
  demoProfile as demo,
  demoToken,
  profile,
  startedDemo,
  token,
} from "@tests/helpers/auth";
import { TestProviders } from "@tests/helpers/test-providers";
import { settleToastSubscriptions } from "@tests/helpers/toast";
import { gate } from "@tests/helpers/web-locks";
import { server } from "@tests/mocks/server";

const busy = "The demo is busy. Try again later.";
const failed = "The demo couldn't start. Try again later.";
const origin = "http://localhost:3000";
const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

/** what the server was asked, in order */
let asked: string[];
let started: string;

beforeEach(() => {
  invalidateAuthSession();
  clearBrowserAuth();
  authHandlers();
  act(() => toaster.remove());
  document.cookie = "csrftoken=csrf-test-token; path=/";
  window.location.href = `${origin}/movie/1`;
  window.location.pathname = "/movie/1";
  asked = [];
  started = demoToken();
  server.use(
    http.post(`${apiBaseUrl}/demo/`, async ({ request }) => {
      asked.push(`start ${JSON.stringify(await request.json())}`);
      return HttpResponse.json(startedDemo(started));
    }),
    http.get(`${apiBaseUrl}/profile/`, () => {
      asked.push("profile");
      return HttpResponse.json(demo);
    }),
    http.get(`${apiBaseUrl}/personal-films`, ({ request }) =>
      HttpResponse.json(
        request.headers.get("Authorization") ? "the demo's" : "anyone's",
      ),
    ),
    http.post(`${apiBaseUrl}/logout/`, () => {
      asked.push("sign out");
      return HttpResponse.json({ message: "Logged out" });
    }),
    http.post(`${apiBaseUrl}/auth/refresh`, () => {
      asked.push("renew");
      return HttpResponse.json({}, { status: 401 });
    }),
  );
});

let client: ReturnType<typeof useQueryClient>;
function Client() {
  const current = useQueryClient();
  useEffect(() => {
    client = current;
  }, [current]);
  return null;
}

function Page() {
  const auth = useAuthContext();
  const [messages, setMessages] = useState<string[]>([]);
  const { startDemo, isStarting } = useDemoStart((message) =>
    setMessages((earlier) => [...earlier, message]),
  );
  const films = useQuery({
    queryKey: ["library", "shown"],
    queryFn: ({ signal }) =>
      apiClient
        .get<string>("/personal-films", { signal })
        .then((answer) => answer.data),
  });
  return (
    <>
      <p>Shows {auth?.user?.username ?? auth?.status}</p>
      <p>Films are {films.data}</p>
      <button onClick={() => void startDemo()}>
        {isStarting ? "Starting" : "Try the demo"}
      </button>
      <button onClick={() => void auth?.login("newcomer", "password", true)}>
        Sign in
      </button>
      <ul>
        {messages.map((message, i) => (
          <li key={i}>{message}</li>
        ))}
      </ul>
    </>
  );
}

function draw(more?: ReactNode) {
  render(
    <TestProviders>
      <MemoryRouter>
        <AuthContextProvider>
          <Page />
          {more}
          <Client />
        </AuthContextProvider>
      </MemoryRouter>
      <Toaster />
    </TestProviders>,
  );
}

/** open a page that shows nobody, with its films drawn */
async function open(more?: ReactNode) {
  draw(more);
  await settleToastSubscriptions();
  await screen.findByText("Shows anonymous");
  await screen.findByText("Films are anyone's");
}
const button = (name: string) => screen.getByRole("button", { name });
const press = () => userEvent.click(button("Try the demo"));
const showsDemo = () => screen.findByText(`Shows ${demo.username}`);
const messages = () =>
  screen.queryAllByRole("listitem").map((item) => item.textContent);

describe("starting a demo", () => {
  it("sends the time zone, signs every tab in and shows the demo", async () => {
    const answer = gate();
    server.use(
      http.post(`${apiBaseUrl}/demo/`, async ({ request }) => {
        asked.push(`start ${JSON.stringify(await request.json())}`);
        await answer.wait;
        return HttpResponse.json(startedDemo(started));
      }),
    );
    await open();
    const announced: string[] = [];
    onTestFinished(connectAnnouncer((message) => announced.push(message)));
    await press();
    expect(button("Starting")).toBeInTheDocument();
    expect(announced).toEqual(["Making your demo…"]);
    answer.release();

    await showsDemo();
    const time_zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(asked).toEqual([
      `start ${JSON.stringify({ time_zone })}`,
      "profile",
    ]);
    expect(localStorage.getItem("access_token")).toBe(started);
    expect(sessionStorage.getItem("access_token")).toBeNull();
    await screen.findByText("Try the demo");
    expect(messages()).toEqual([]);
    // taken back, in case the start ended before it was read out
    expect(announced).toEqual(["Making your demo…", ""]);
    expect(window.location.href).toBe(`${origin}/movie/1`);
  });

  it("keeps what is on screen while it is read again, and drops what isn't", async () => {
    await open();
    client.setQueryData(["library", "elsewhere"], "anyone's");
    const again = gate();
    server.use(
      http.get(`${apiBaseUrl}/personal-films`, async () => {
        asked.push("films");
        await again.wait;
        return HttpResponse.json("the demo's");
      }),
    );
    await press();

    await showsDemo();
    await waitFor(() => expect(asked).toContain("films"));
    expect(screen.getByText("Films are anyone's")).toBeInTheDocument();
    expect(client.getQueryData(["library", "elsewhere"])).toBeUndefined();

    again.release();
    await screen.findByText("Films are the demo's");
    expect(asked.filter((what) => what === "films")).toHaveLength(1);
  });

  it("reads as the demo what was first asked for as nobody and is still unanswered", async () => {
    const answers = { nobody: gate(), demo: gate() };
    onTestFinished(answers.nobody.release);
    const readBy: string[] = [];
    server.use(
      http.get(`${apiBaseUrl}/other-films`, async ({ request }) => {
        const who = request.headers.get("Authorization") ? "demo" : "nobody";
        readBy.push(who);
        await answers[who].wait;
        return HttpResponse.json(`the ${who}'s`);
      }),
    );
    function OtherFilms() {
      const films = useQuery({
        queryKey: ["library", "opened"],
        queryFn: ({ signal }) =>
          apiClient
            .get<string>("/other-films", { signal })
            .then((answer) => answer.data),
      });
      return <p>Opened {films.data ?? "nothing yet"}</p>;
    }
    await open(<OtherFilms />);
    await waitFor(() => expect(readBy).toEqual(["nobody"]));
    await press();
    await showsDemo();
    answers.nobody.release();
    await act(settle);
    expect(screen.getByText("Opened nothing yet")).toBeInTheDocument();

    answers.demo.release();
    expect(await screen.findByText("Opened the demo's")).toBeInTheDocument();
    expect(readBy).toEqual(["nobody", "demo"]);
  });

  it("ignores a second press while it runs", async () => {
    const answer = gate();
    server.use(
      http.post(`${apiBaseUrl}/demo/`, async () => {
        asked.push("start");
        await answer.wait;
        return HttpResponse.json(startedDemo(started));
      }),
    );
    await open();
    await press();
    await userEvent.click(button("Starting"));
    answer.release();
    await showsDemo();
    await act(settle);
    expect(asked.filter((what) => what.startsWith("start"))).toHaveLength(1);
  });

  it("is offered again when a sign-out reaches the page before it draws the demo", async () => {
    await open();
    const made = new Promise<void>((resolve) => {
      const stop = client.getQueryCache().subscribe(() => {
        if (!client.getQueryData(sessionKey)) return;
        stop();
        resolve();
      });
    });
    await press();
    await act(async () => {
      await made;
      // what the page does on hearing another tab's sign-out, whose message can't be timed to come between the two
      clearBrowserAuth();
      clearSession(client);
    });

    expect(await screen.findByText("Try the demo")).toBeInTheDocument();
    expect(screen.getByText("Shows anonymous")).toBeInTheDocument();
  });
});

describe("a demo that can't start", () => {
  it.each([
    { answer: "a 429", respond: () => status(429), says: busy },
    { answer: "a 503", respond: () => status(503), says: failed },
    { answer: "a 422", respond: () => status(422), says: failed },
    { answer: "no answer", respond: () => HttpResponse.error(), says: failed },
    {
      answer: "no token",
      respond: () => HttpResponse.json(startedDemo("")),
      says: failed,
    },
  ])("says so once after $answer, with nobody signed in", async (refusal) => {
    server.use(http.post(`${apiBaseUrl}/demo/`, refusal.respond));
    await open();
    await press();

    await screen.findByText(refusal.says);
    await act(settle);
    expect(messages()).toEqual([refusal.says]);
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(asked).toEqual([]);
    expect(screen.getByText("Shows anonymous")).toBeInTheDocument();
    expect(screen.queryByText("Something went wrong.")).not.toBeInTheDocument();
    expect(button("Try the demo")).toBeInTheDocument();
  });

  const unreadable = [
    { answer: "a 401", respond: () => status(401) },
    { answer: "a 500", respond: () => status(500) },
    { answer: "no answer", respond: () => HttpResponse.error() },
  ];

  it.each(unreadable)(
    "signs the demo out again when its profile gets $answer",
    async ({ respond }) => {
      server.use(
        http.get(`${apiBaseUrl}/profile/`, () => {
          asked.push("profile");
          return respond();
        }),
      );
      await open();
      await press();

      await screen.findByText(failed);
      await act(settle);
      expect(messages()).toEqual([failed]);
      expect(asked.slice(1)).toEqual(["profile", "sign out"]);
      expect(localStorage.getItem("access_token")).toBeNull();
      expect(screen.getByText("Shows anonymous")).toBeInTheDocument();
      expect(screen.getByText("Films are anyone's")).toBeInTheDocument();
      expect(
        screen.queryByText("Something went wrong."),
      ).not.toBeInTheDocument();
      // it never began, so it hasn't ended
      expect(window.location.href).toBe(`${origin}/movie/1`);
      expect(window.location.reload).not.toHaveBeenCalled();
    },
  );

  it("leaves a page that hadn't found out who is here showing nobody", async () => {
    const session = gate();
    onTestFinished(session.release);
    server.use(
      http.get(`${siteOrigin}/_allauth/browser/v1/auth/session`, async () => {
        await session.wait;
        return HttpResponse.json({ status: 401 }, { status: 401 });
      }),
      http.get(`${apiBaseUrl}/profile/`, () => status(500)),
    );
    draw();
    await screen.findByText("Shows resolving");
    await press();

    await screen.findByText(failed);
    expect(await screen.findByText("Shows anonymous")).toBeInTheDocument();
  });

  it("leaves someone who has signed in meanwhile alone", async () => {
    const newcomer = token(undefined, demo.id + 1);
    server.use(
      http.get(`${apiBaseUrl}/profile/`, () => {
        // another tab's sign-in, remembered for every tab
        setAuthTokens(newcomer);
        return status(401);
      }),
    );
    await open();
    await press();

    await screen.findByText(failed);
    await act(settle);
    expect(localStorage.getItem("access_token")).toBe(newcomer);
    expect(asked).not.toContain("sign out");
  });

  it("doesn't take the place of someone who signs in here before it shows", async () => {
    const newcomer = { ...profile, id: demo.id + 1, username: "newcomer" };
    const theirs = token(undefined, newcomer.id);
    const reading = gate();
    const answer = gate();
    server.use(
      http.post(`${apiBaseUrl}/token/`, () =>
        HttpResponse.json({ access_token: theirs, user_id: newcomer.id }),
      ),
      http.get(`${apiBaseUrl}/profile/`, async ({ request }) => {
        if (request.headers.get("Authorization") === `Bearer ${theirs}`)
          return HttpResponse.json(newcomer);
        reading.release();
        await answer.wait;
        return HttpResponse.json(demo);
      }),
    );
    await open();
    await press();
    await reading.wait;
    await userEvent.click(button("Sign in"));
    await screen.findByText("Shows newcomer");
    answer.release();

    await screen.findByText("Try the demo");
    await act(settle);
    expect(screen.getByText("Shows newcomer")).toBeInTheDocument();
    expect(localStorage.getItem("access_token")).toBe(theirs);
    expect(asked).not.toContain("sign out");
  });

  it("isn't an ended demo to the page's other reads either", async () => {
    const reading = gate();
    const refuse = gate();
    let profiles = 0;
    server.use(
      http.get(`${apiBaseUrl}/profile/`, async () => {
        if (++profiles === 1) {
          reading.release();
          await refuse.wait;
        }
        return status(401);
      }),
      http.get(`${apiBaseUrl}/personal-films`, ({ request }) =>
        request.headers.get("Authorization")
          ? status(401)
          : HttpResponse.json("anyone's"),
      ),
    );
    await open();
    await press();
    await reading.wait;
    // a list read again, and a sign-out in another tab, which has every tab read its session again
    const otherTab = new BroadcastChannel(signOutChannel);
    await act(async () => {
      await apiClient.get("/personal-films").catch(() => {});
      otherTab.postMessage({ type: "settled" });
      await settle();
    });
    otherTab.close();
    refuse.release();

    await screen.findByText(failed);
    await act(settle);
    expect(window.location.href).toBe(`${origin}/movie/1`);
    expect(localStorage.getItem("access_token")).toBeNull();
  });
});

const status = (code: number) =>
  HttpResponse.json({ detail: "Refused" }, { status: code });
