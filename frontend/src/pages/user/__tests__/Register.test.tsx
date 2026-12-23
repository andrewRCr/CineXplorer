import { afterEach, beforeEach, expect, it } from "vitest";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw/http";
import { act, render, screen, waitFor } from "@tests/helpers/test-renderer";
import { authHandlers, clearBrowserAuth } from "@tests/helpers/auth";
import { server } from "@tests/mocks/server";
import { gate } from "@tests/helpers/web-locks";
import { apiBaseUrl } from "@/config/baseUrls";
import AuthContextProvider from "@/components/auth/AuthContextProvider";
import {
  PriorityToaster,
  priorityToaster,
} from "@/components/core/chakra/toaster";
import Register from "../Register";

beforeEach(() => {
  clearBrowserAuth();
  authHandlers();
});
afterEach(() => {
  act(() => {
    priorityToaster.remove();
  });
  clearBrowserAuth();
});

it("shows one page heading at the top of the registration form", () => {
  render(<Register />);
  const heading = screen.getByRole("heading", {
    name: "Create an account",
    level: 1,
  });
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(getComputedStyle(heading).position).not.toBe("absolute");
  const email = screen.getByLabelText<HTMLInputElement>("Email Address", {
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
    ["Email Address", "email"],
    ["CineXplorer Username", "username"],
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
        { error: "That username is taken." },
        { status: 400 },
      );
    }),
  );
  const user = userEvent.setup();
  render(
    <>
      <AuthContextProvider>
        <Register />
      </AuthContextProvider>
      <PriorityToaster />
    </>,
  );
  await user.type(
    screen.getByLabelText("Email Address", { exact: true }),
    "viewer@example.com",
  );
  await user.type(
    screen.getByLabelText("CineXplorer Username", { exact: true }),
    "viewer",
  );
  await user.type(
    screen.getByLabelText("Password", { exact: true }),
    "Fresh-pass-42",
  );
  await user.click(screen.getByRole("button", { name: "Register" }));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Registering..." }),
    ).toBeVisible(),
  );
  expect(screen.queryByText("Creating account...")).not.toBeInTheDocument();
  expect(priorityToaster.getVisibleToasts()).toHaveLength(0);
  held.release();
  expect(await screen.findByRole("alert")).toBeVisible();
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
  const button = screen.getByRole("button", { name: "Register" });
  expect(
    button.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).not.toBe(0);
});
