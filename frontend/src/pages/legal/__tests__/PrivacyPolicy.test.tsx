import { expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import PrivacyPolicy from "../PrivacyPolicy";

function renderPolicy() {
  renderWithRoute("/privacy", <PrivacyPolicy />, { initialRoute: "/privacy" });
}

/** the box that holds the title and all of the text, which has no role */
function legalDocument() {
  // eslint-disable-next-line testing-library/no-node-access -- only its title leads to it
  const box = screen.getByRole("heading", { level: 1 }).parentElement;
  if (!box) throw new Error("Missing legal document");
  return box;
}

function policyItem(label: string) {
  return screen.getByText(label, { selector: "strong" }).closest("li");
}

it("discloses that the server sends TMDB text as a visitor types a film search", () => {
  renderPolicy();
  expect(policyItem("The Movie Database (TMDB)")).toHaveTextContent(
    /Our server sends TMDB the text as you type it into a film search/,
  );
});

it("describes keeping suggested films for an hour under scrambled text without a visitor identity", () => {
  renderPolicy();
  const item = policyItem("Film suggestions:");
  expect(item).toHaveTextContent(
    /keep the films found for a search text for an hour, under a scrambled form of that text/,
  );
  expect(item).toHaveTextContent("We keep nothing about who typed it");
});

it("discloses film request counts by signed-in account or signed-out IP address", () => {
  renderPolicy();
  expect(policyItem("Abuse limits.")).toHaveTextContent(
    "counts requests for film suggestions, film searches, film pages, film lists (browse, now playing and upcoming), the featured film, genres, keyword listings and searches, people listings and searches, and person pages. It counts these by account when you're signed in and by IP address when you're signed out.",
  );
});

it("explains when Home reads the catalogue without credentials", () => {
  renderPolicy();

  expect(policyItem("Abuse limits.")).toHaveTextContent(
    "If Home can't check your sign-in, it loads films in theaters and coming soon without your sign-in token or cookies. The server counts those requests by IP address.",
  );
  expect(legalDocument()).toHaveTextContent(
    "the sign-in token, which the browser sends to make signed-in requests",
  );
});

it("retains the server-log disclosure and its search-text redaction", () => {
  renderPolicy();
  const logs = policyItem("Server logs.");
  expect(logs).toHaveTextContent(
    "We log requests handled by the application server",
  );
  expect(logs).toHaveTextContent(
    "We remove movie and admin search text and credentials in recognized fields from the logged address.",
  );
  expect(logs).toHaveTextContent(
    "It leaves out the query, such as search text, and the address of the page you came from.",
  );
});

it("retains when the abuse-limit counts expire", () => {
  renderPolicy();
  expect(policyItem("Abuse limits.")).toHaveTextContent(
    "Each count ends within a minute to a day of the last request it counted, depending on the limit.",
  );
});

it("keeps every database copy for 30 days, including one left on the server", () => {
  renderPolicy();
  const backups = policyItem("Backups:");
  expect(backups).toHaveTextContent(
    "are kept for 30 days and deleted within about a day after that.",
  );
  expect(backups).toHaveTextContent(
    "That includes a copy left on our server from a backup that failed, or one made or downloaded to repair or restore the site.",
  );
  expect(backups).not.toHaveTextContent("removed by hand");
  expect(document.body).toHaveTextContent(
    "Copies remain in backups for 30 days, then are deleted within about a day, and remain in server logs until they're overwritten.",
  );
});

it("shows one policy title and a calendar date without editorial markers", () => {
  renderPolicy();

  const title = screen.getByRole("heading", {
    level: 1,
    name: "CineXplorer Privacy Policy",
  });
  expect(screen.getAllByRole("heading", { level: 1 })).toEqual([title]);
  expect(screen.getByText(/^[A-Z][a-z]+ \d{1,2}, \d{4}$/)).toBeVisible();
  expect(legalDocument()).not.toHaveTextContent(
    /\[(?:[A-Z]+\d+|publication date)\]|\{\{/,
  );
});

it("explains retention of deployment logs with known and unknown outcomes", () => {
  renderPolicy();

  expect(policyItem("Deployment logs:")).toHaveTextContent(
    "We remove logs during nightly maintenance 30 days after a recorded outcome and keep logs without a recorded outcome for investigation.",
  );
});

it("anchors each section and links to three of them from the policy", () => {
  renderPolicy();

  const headings = [2, 3].flatMap((level) =>
    screen.getAllByRole("heading", { level }),
  );
  expect(headings.map((heading) => heading.id)).toEqual([
    "the-short-version",
    "what-we-collect",
    "cookies-and-browser-storage",
    "who-else-handles-your-data",
    "how-long-we-keep-things",
    "your-choices",
    "security",
    "children",
    "where-your-data-is-processed",
    "changes-to-this-policy",
    "contact",
    "your-account",
    "signing-in-with-google",
    "signing-in-with-github",
    "your-movie-lists",
    "when-you-use-the-site",
    "email",
  ]);
  for (const section of [
    "Who else handles your data",
    "Your choices",
    "Security",
  ]) {
    const heading = screen.getByRole("heading", { name: section });
    expect(screen.getByRole("link", { name: section })).toHaveAttribute(
      "href",
      `/privacy#${heading.id}`,
    );
  }
});

it("links to Google's policy and makes each contact address an email link", () => {
  renderPolicy();

  expect(
    screen.getByRole("link", { name: "Google API Services User Data Policy" }),
  ).toHaveAttribute(
    "href",
    "https://developers.google.com/terms/api-services-user-data-policy",
  );
  const email = "cinexplorer@andrewcreekmore.dev";
  const addresses = screen.getAllByRole("link", { name: email });
  expect(addresses).toHaveLength(7);
  for (const address of addresses) {
    expect(address).toHaveAttribute("href", `mailto:${email}`);
  }
});

it("describes the three public-site cookies in a focusable table region", () => {
  renderPolicy();

  const region = screen.getByRole("region", { name: "Cookie table" });
  expect(region).toHaveAttribute("tabindex", "0");
  const table = within(region).getByRole("table");
  expect(within(table).getAllByRole("columnheader")).toHaveLength(3);
  expect(within(table).getAllByRole("row")).toHaveLength(4);
  for (const cookie of ["sessionid", "csrftoken", "refresh_token"]) {
    expect(within(table).getByRole("cell", { name: cookie })).toBeVisible();
  }
});

function listItems() {
  return screen
    .getAllByRole("listitem")
    .map((item) => item.textContent?.replace(/\s+/g, " ") ?? "");
}

it("lists the way a visitor came through films and people among what the browser keeps", () => {
  renderPolicy();

  expect(listItems()).toContainEqual(
    expect.stringMatching(
      /^the films and people you came through and your place on each, including any search text in those pages' addresses, until you close the tab;$/,
    ),
  );
});

it("says a reopened tab or a restored session can bring back what is kept until the tab closes", () => {
  renderPolicy();

  expect(legalDocument()).toHaveTextContent(
    "Reopening a closed tab, or restoring your browser's last session, can bring back what is kept until you close the tab.",
  );
});

it("lists Next Up and Favorites, their order and a film's last number in each", () => {
  renderPolicy();

  const items = listItems();
  expect(items).toContainEqual(
    expect.stringMatching(
      /Next Up and Favorites lists, in the order you put their films, and the number a film last had in each/,
    ),
  );
});

it("says the admin area shows each film's place in Next Up or Favorites", () => {
  renderPolicy();

  expect(legalDocument()).toHaveTextContent(
    /The site operator can view the films you track, their watchlist, watched and liked marks and associated dates, whether each is in Next Up or Favorites and the place it holds or last held there, and your current ratings in the admin area\./,
  );
});

it("describes History as a page of its own", () => {
  renderPolicy();

  const policy = legalDocument();
  expect(policy).toHaveTextContent(
    /Your Watchlist and Library show your lists, and your History shows your viewings, reviews and additions from the record\. The site limits access to these pages to your account\./,
  );
  expect(policy).not.toHaveTextContent(/its History/);
});

it("says pressing a mark again soon, before anything else is saved, can remove its change, and how long the state before it is kept, in both places", () => {
  renderPolicy();

  const items = listItems();
  expect(items).toContainEqual(
    expect.stringMatching(
      /Undo can remove the film's latest recorded change to the mark or rating you restore, and so can pressing a mark again within two minutes of making it, before anything else about the film is saved, which takes the mark back\. For that, the server keeps the film's marks, list places and their dates from before the mark for two minutes\./,
    ),
  );
  expect(items).toContainEqual(
    expect.stringMatching(
      /Undo can remove the film's latest recorded change to the mark or rating you restore, and so can pressing a mark again within two minutes of making it, before anything else about the film is saved\. The server keeps the film's state from before a mark for up to two minutes for that\./,
    ),
  );
});

it("counts moves within the lists by account among the abuse limits", () => {
  renderPolicy();

  expect(legalDocument()).toHaveTextContent(
    /It counts saves to your lists, and moves within Next Up and Favorites, by account\./,
  );
});

it("lists the film details the site saves from TMDB, the backdrop among them", () => {
  renderPolicy();
  expect(
    screen.getByText(/the site also saves each film's details from TMDB/),
  ).toHaveTextContent(
    "(its TMDB ID, title, poster, backdrop, release date, score, vote count, runtime, overview and genres), which say nothing about you.",
  );
});

it("lists seven uses of browser storage", () => {
  renderPolicy();

  const storage = screen
    .getAllByRole("list")
    .find((list) =>
      within(list).queryByText("your theme and light or dark mode choice;"),
    );
  if (!storage) throw new Error("Missing browser storage list");
  expect(within(storage).getAllByRole("listitem")).toHaveLength(7);
});

it("says what a demo stores, and that it asks for no personal details", () => {
  renderPolicy();

  expect(legalDocument()).toHaveTextContent(
    "If you start a demo, we make an account for you without asking for a name, email address or password. We store a random username, a mark that it's a demo, when it started, and when we last saved its account record.",
  );
  expect(legalDocument()).toHaveTextContent(
    "Your browser sends its time zone, which we use to date the sample films and don't keep.",
  );
});

it("says when a demo is deleted, and what can hasten, delay or undo that", () => {
  renderPolicy();

  const demo = policyItem("A demo, and everything in it:");
  expect(demo).toHaveTextContent(
    "until the first nightly cleanup at least a day after it started, so for one to two days.",
  );
  expect(demo).toHaveTextContent(
    "It goes sooner if we have to take demos off the site.",
  );
  expect(demo).toHaveTextContent(
    "If a cleanup can't delete it, it stays until one that can.",
  );
  expect(demo).toHaveTextContent(
    "If we restore the site from a backup, a demo in it can come back, until the first cleanup after its time is up.",
  );
  expect(demo).toHaveTextContent(
    "Backups keep a copy for 30 days and lose it within about a day after that.",
  );
});

it("says when an account that is never verified is deleted, and which are kept", () => {
  renderPolicy();

  const unverified = policyItem(
    "Accounts whose email address is never verified:",
  );
  expect(unverified).toHaveTextContent(
    /until the first nightly cleanup at least 14 days after you signed up\. If you signed up before [A-Z][a-z]+ \d{1,2}, \d{4}, the 14 days run from then\. Verification emails sent since that date give the day\./,
  );
  expect(unverified).toHaveTextContent(
    "An account you can sign in to with Google or GitHub, or that has a film saved, is kept like any other.",
  );
  expect(unverified).toHaveTextContent(
    "If a cleanup can't delete the account, it stays until one that can.",
  );
  expect(legalDocument()).toHaveTextContent(
    "a verification email when you sign up (and again if you ask), which says when we'd delete the account if you don't verify it",
  );
});

it("covers a demo where it describes logs, error reports and request counts", () => {
  renderPolicy();

  expect(policyItem("Server logs.")).toHaveTextContent(
    /Account events \(signing up, starting a demo, signing in,/,
  );
  expect(policyItem("Error reports.")).toHaveTextContent(
    "your user ID if you signed in with a password or are in a demo",
  );
  expect(policyItem("Abuse limits.")).toHaveTextContent(
    /It counts sign-ups, demo starts, sign-ins, .* by IP address\./,
  );
});

it("says that a demo is remembered in its cookie, its stored token and after signing out", () => {
  renderPolicy();

  const cookie = screen.getByRole("row", { name: /^refresh_token/ });
  expect(cookie).toHaveTextContent(
    "Keeps you signed in after an email-and-password sign-in, or in a demo.",
  );
  expect(cookie).toHaveTextContent(
    '14 days if you chose "Remember me" or are in a demo, otherwise until you close the browser',
  );
  expect(legalDocument()).toHaveTextContent(
    /your sign-in token, .*: with "Remember me" or in a demo, until you sign out/,
  );
  expect(policyItem("Sign-in sessions and tokens:")).toHaveTextContent(
    "the server keeps a random ID for the browser's email-and-password sign-ins, or for its demo, for up to 14 days",
  );
});

it("tells a demo's visitor that signing out ends it and nothing needs asking for", () => {
  renderPolicy();

  const choices = policyItem("If you're in a demo.");
  expect(choices).toHaveTextContent(
    "Signing out ends it: nobody can sign in to it again. We delete it without a request",
  );
  expect(choices).toHaveTextContent(
    "It has no password to reset and no email address to write to us from.",
  );
});
