import { afterEach, beforeEach, describe, expect, it } from "vitest";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw/http";
import type { ReactElement } from "react";
import { Link, useLocation } from "react-router";
import { act, render, screen, waitFor } from "@tests/helpers/test-renderer";
import {
  authHandlers,
  clearBrowserAuth,
  demoProfile,
  demoToken,
  profile,
  token,
} from "@tests/helpers/auth";
import { renderWithRoutes } from "@tests/helpers/test-renderer-with-routes";
import { server } from "@tests/mocks/server";
import { gate } from "@tests/helpers/web-locks";
import { apiBaseUrl } from "@/config/baseUrls";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { setAuthTokens } from "@/utilities/tokenUtils";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import {
  PriorityToaster,
  Toaster,
  priorityToaster,
  toaster,
} from "@/components/core/chakra/toaster";
import { LiveAnnouncer } from "@/components/core/LiveAnnouncer";
import Register from "../Register";

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
});
afterEach(() => {
  act(() => {
    toaster.remove();
    priorityToaster.remove();
  });
  clearBrowserAuth();
});

async function submitRegistration(password = "Fresh-pass-42") {
  const user = userEvent.setup();
  await user.type(
    screen.getByLabelText("Email address", { exact: true }),
    "newcomer@example.com",
  );
  await user.type(
    screen.getByLabelText("CineXplorer username", { exact: true }),
    "newcomer",
  );
  await user.type(screen.getByLabelText("Password", { exact: true }), password);
  await user.click(screen.getByRole("button", { name: "Create account" }));
}

it("shows one page heading at the top of the registration form", () => {
  render(<Register />);
  const heading = screen.getByRole("heading", {
    name: "Create an account",
    level: 1,
  });
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(getComputedStyle(heading).position).not.toBe("absolute");
  const email = screen.getByLabelText<HTMLInputElement>("Email address", {
    exact: true,
  });
  expect(email.form).toContainElement(heading);
  expect(heading.compareDocumentPosition(email)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
});

it("tells a password manager what each registration field holds", () => {
  render(<Register />);
  for (const [label, holds] of [
    ["Email address", "email"],
    ["CineXplorer username", "username"],
    ["Password", "new-password"],
  ] as const)
    expect(screen.getByLabelText(label, { exact: true })).toHaveAttribute(
      "autocomplete",
      holds,
    );
});

it("shows registration's progress on the button alone", async () => {
  const held = gate();
  server.use(
    http.post(`${apiBaseUrl}/register/`, async () => {
      await held.wait;
      return HttpResponse.json(
        { detail: "That username is taken." },
        { status: 409 },
      );
    }),
  );
  render(
    <>
      <AuthContextProvider>
        <Register />
      </AuthContextProvider>
      <PriorityToaster />
    </>,
  );
  await submitRegistration();
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Creating account..." }),
    ).toBeVisible(),
  );
  expect(screen.getAllByText("Creating account...")).toHaveLength(1);
  expect(priorityToaster.getVisibleToasts()).toHaveLength(0);
  held.release();
  expect(await screen.findByRole("alert")).toBeVisible();
});

it("shows a refused registration in the card, before the form", async () => {
  const refusal =
    "This password is too common. This password is entirely numeric.";
  server.use(
    http.post(`${apiBaseUrl}/register/`, () =>
      HttpResponse.json({ detail: refusal }, { status: 400 }),
    ),
  );
  render(
    <AuthContextProvider>
      <Register />
    </AuthContextProvider>,
  );
  await submitRegistration();
  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent(refusal);
  const email = screen.getByLabelText<HTMLInputElement>("Email address", {
    exact: true,
  });
  // eslint-disable-next-line testing-library/no-node-access -- the card has no role or name of its own
  expect(email.form?.parentElement).toContainElement(alert);
  expect(email.form).not.toContainElement(alert);
  expect(alert.compareDocumentPosition(email)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
});

it("clears a refusal while the form is sent again, so the same one arrives afresh", async () => {
  let held = gate();
  server.use(
    http.post(`${apiBaseUrl}/register/`, async () => {
      await held.wait;
      return HttpResponse.json(
        { detail: "Try again in a few minutes." },
        { status: 503 },
      );
    }),
  );
  render(
    <AuthContextProvider>
      <Register />
    </AuthContextProvider>,
  );
  held.release();
  await submitRegistration();
  expect(await screen.findByRole("alert")).toBeVisible();

  held = gate();
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "Create account" }));
  await waitFor(() =>
    expect(screen.queryByRole("alert")).not.toBeInTheDocument(),
  );
  held.release();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Try again in a few minutes.",
  );
});

it("has a password's error read out when the form is sent from the password itself", async () => {
  render(
    <>
      <AuthContextProvider>
        <Register />
      </AuthContextProvider>
      <LiveAnnouncer />
    </>,
  );
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Email address"), "viewer@example.com");
  await user.type(screen.getByLabelText("CineXplorer username"), "viewer");
  const password = screen.getByLabelText("Password", { exact: true });
  await user.type(password, "short{Enter}");
  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent(
      "Password must be at least 8 characters",
    ),
  );
  expect(password).toHaveFocus();
});

it.each(["Email address", "CineXplorer username"])(
  "keeps a short password's error as focus moves to it from %s",
  async (sentFrom) => {
    render(
      <AuthContextProvider>
        <Register />
      </AuthContextProvider>,
    );
    const user = userEvent.setup();
    const password = screen.getByLabelText("Password", { exact: true });
    await user.type(
      screen.getByLabelText("Email address"),
      "viewer@example.com",
    );
    await user.type(screen.getByLabelText("CineXplorer username"), "viewer");
    await user.type(password, "short");
    await user.click(screen.getByLabelText(sentFrom));
    await user.keyboard("{Enter}");
    await waitFor(() => expect(password).toHaveFocus());
    // formik checks the fields in the background as focus leaves one, so give it time to take the error away
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(password).toHaveAccessibleDescription(
      "Password must be at least 8 characters",
    );

    await user.type(password, "e");
    expect(password).toBeValid();
  },
);

it("says a password is too short only once the form is sent, and keeps it from the server", async () => {
  const tooShort = "Password must be at least 8 characters";
  let requests = 0;
  server.use(
    http.post(`${apiBaseUrl}/register/`, () => {
      requests++;
      return HttpResponse.json({ detail: "Refused." }, { status: 400 });
    }),
  );
  render(
    <AuthContextProvider>
      <Register />
    </AuthContextProvider>,
  );
  const user = userEvent.setup();
  const password = screen.getByLabelText("Password", { exact: true });
  await user.type(password, "short");
  await user.tab();
  // formik checks the fields in the background as focus leaves one, so give it time to say something
  await user.click(screen.getByLabelText("Email address", { exact: true }));
  await user.tab();
  expect(await screen.findByText("Required")).toBeVisible();
  expect(screen.queryByText(tooShort)).not.toBeInTheDocument();

  await user.clear(password);
  // seven characters, though the emoji counts twice in the string's `length`
  await submitRegistration("abcd12🎬");
  expect(await screen.findByText(tooShort)).toBeVisible();
  expect(password).toBeInvalid();
  await waitFor(() => expect(password).toHaveFocus());
  expect(password).toHaveAccessibleDescription(tooShort);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(requests).toBe(0);

  await user.type(password, " and more");
  await user.click(screen.getByRole("button", { name: "Create account" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Refused.");
  expect(screen.queryByText(tooShort)).not.toBeInTheDocument();
  expect(requests).toBe(1);
});

it.each([
  {
    reason: "too many tries",
    status: 429,
    detail: "Too many requests.",
    shown: "Too many tries to sign up. Wait up to an hour, then try again.",
  },
  {
    reason: "an email that couldn't be sent",
    status: 503,
    detail:
      "We couldn't send your verification email, so no account was created. Try again in a few minutes.",
    shown:
      "We couldn't send your verification email, so no account was created. Try again in a few minutes.",
  },
])("explains $reason in the card alone", async ({ status, detail, shown }) => {
  server.use(
    http.post(`${apiBaseUrl}/register/`, () =>
      HttpResponse.json({ detail }, { status }),
    ),
  );
  render(
    <>
      <AuthContextProvider>
        <Register />
      </AuthContextProvider>
      <Toaster />
      <PriorityToaster />
    </>,
  );
  await submitRegistration();
  expect(await screen.findByRole("alert")).toHaveTextContent(shown);
  expect(toaster.getVisibleToasts()).toHaveLength(0);
  expect(priorityToaster.getVisibleToasts()).toHaveLength(0);
});

it("shows the account creation notice after the registration button", () => {
  render(<Register />);

  const notice = screen.getByText(/^By creating an account, you agree to/);
  expect(notice).toHaveTextContent(
    /^By creating an account, you agree to the Terms of Service and acknowledge the Privacy Policy\.$/,
  );
  expect(
    screen.getByRole("link", { name: "Terms of Service" }),
  ).toHaveAttribute("href", "/terms");
  expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
    "href",
    "/privacy",
  );
  const button = screen.getByRole("button", { name: "Create account" });
  expect(
    button.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).not.toBe(0);
});

describe("with someone signed in", () => {
  const message =
    "Account created! Check your email to verify your account before signing in. We delete accounts that aren't verified within 14 days.";

  function PageAt({ pages }: { pages: Record<string, ReactElement> }) {
    return pages[useLocation().pathname];
  }

  function WhoIsHere() {
    return <p>Signed in as {useAuthContext()?.user?.username}</p>;
  }

  /** open the form as this account, and count the sign-outs it sends */
  async function openForm(
    account: typeof profile | typeof demoProfile,
    accessToken: string,
  ) {
    const sent = { signOuts: 0 };
    server.use(
      http.post(`${apiBaseUrl}/logout/`, () => {
        sent.signOuts++;
        return HttpResponse.json({ message: "Logged out" });
      }),
    );
    setAuthTokens(accessToken);
    const page = (name: string) => <h1>{name}</h1>;
    renderWithRoutes(
      [
        {
          path: "*",
          element: (
            <AuthContextProvider>
              <WhoIsHere />
              <Link to="/browse">Explore</Link>
              <PageAt
                pages={{
                  "/register": <Register />,
                  "/": page("Home"),
                  "/login": page("Sign in page"),
                  "/browse": page("Explore page"),
                }}
              />
              <PriorityToaster />
            </AuthContextProvider>
          ),
        },
      ],
      { initialRoute: "/register?next=%2Flibrary" },
    );
    expect(
      await screen.findByText(`Signed in as ${account.username}`),
    ).toBeVisible();
    return sent;
  }

  const created = () =>
    HttpResponse.json(
      {
        message: "Registered",
        user_id: 23,
        email: "newcomer@example.com",
        email_sent: true,
      },
      { status: 201 },
    );
  const signInLink = () => screen.getByRole("link", { name: "Sign in" });

  it("opens Home, still in the demo, once an account is made there", async () => {
    server.use(http.post(`${apiBaseUrl}/register/`, created));
    const sent = await openForm(demoProfile, demoToken());
    await submitRegistration();

    expect(await screen.findByRole("heading", { name: "Home" })).toBeVisible();
    await waitFor(() => expect(screen.getByText(message)).toBeVisible());
    expect(
      screen.getByText(`Signed in as ${demoProfile.username}`),
    ).toBeVisible();
    expect(localStorage.getItem("access_token")).not.toBeNull();
    expect(sent.signOuts).toBe(0);
  });

  it("tells a demo's visitor who has moved on where they are", async () => {
    const held = gate();
    server.use(
      http.post(`${apiBaseUrl}/register/`, async () => {
        await held.wait;
        return created();
      }),
    );
    await openForm(demoProfile, demoToken());
    await submitRegistration();
    await userEvent.click(screen.getByRole("link", { name: "Explore" }));
    held.release();

    await waitFor(() => expect(screen.getByText(message)).toBeVisible());
    expect(screen.getByRole("heading", { name: "Explore page" })).toBeVisible();
  });

  it("ends the demo from the form's Sign in link", async () => {
    const sent = await openForm(demoProfile, demoToken());
    await userEvent.click(signInLink());

    await waitFor(() =>
      expect(window.location.href).toBe("/login?signed_out=true"),
    );
    expect(sent.signOuts).toBe(1);
    expect(localStorage.getItem("access_token")).toBeNull();
  });

  it("leaves someone who has signed in from another tab since", async () => {
    const sent = await openForm(demoProfile, demoToken());
    const newcomer = token(undefined, profile.id + 1);
    setAuthTokens(newcomer);
    await userEvent.click(signInLink());

    await waitFor(() => expect(window.location.reload).toHaveBeenCalledOnce());
    expect(sent.signOuts).toBe(0);
    expect(localStorage.getItem("access_token")).toBe(newcomer);
    expect(signInLink()).toBeVisible();
  });

  it("follows the form's Sign in link from any other account, signing nobody out", async () => {
    const sent = await openForm(profile, token());
    await userEvent.click(signInLink());

    expect(
      await screen.findByRole("heading", { name: "Sign in page" }),
    ).toBeVisible();
    expect(sent.signOuts).toBe(0);
    expect(localStorage.getItem("access_token")).not.toBeNull();
    expect(screen.getByText(`Signed in as ${profile.username}`)).toBeVisible();
  });

  it("signs nobody out from any other account's form", async () => {
    server.use(http.post(`${apiBaseUrl}/register/`, created));
    const sent = await openForm(profile, token());
    expect(signInLink()).toHaveAttribute("href", "/login?next=%2Flibrary");
    await submitRegistration();

    expect(
      await screen.findByRole("heading", { name: "Sign in page" }),
    ).toBeVisible();
    await userEvent.click(screen.getByRole("link", { name: "Explore" }));
    expect(sent.signOuts).toBe(0);
    expect(localStorage.getItem("access_token")).not.toBeNull();
  });
});
