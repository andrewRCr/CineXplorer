import { expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import PrivacyPolicy from "../PrivacyPolicy";

function renderPolicy() {
  renderWithRoute("/privacy", <PrivacyPolicy />, { initialRoute: "/privacy" });
}

it("shows one policy title and a calendar date without editorial markers", () => {
  renderPolicy();

  const title = screen.getByRole("heading", {
    level: 1,
    name: "CineXplorer Privacy Policy",
  });
  expect(screen.getAllByRole("heading", { level: 1 })).toEqual([title]);
  expect(screen.getByText(/^[A-Z][a-z]+ \d{1,2}, \d{4}$/)).toBeVisible();
  expect(screen.getByRole("main")).not.toHaveTextContent(
    /\[(?:[A-Z]+\d+|publication date)\]|\{\{/,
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

  expect(screen.getByRole("main")).toHaveTextContent(
    /The site operator can view the films you track, their watchlist, watched and liked marks and associated dates, whether each is in Next Up or Favorites and the place it holds or last held there, and your current ratings in the admin area\./,
  );
});

it("describes History as a page of its own", () => {
  renderPolicy();

  const main = screen.getByRole("main");
  expect(main).toHaveTextContent(
    /Your Watchlist and Library show your lists, and your History shows your viewings, reviews and additions from the record\. The site limits access to these pages to your account\./,
  );
  expect(main).not.toHaveTextContent(/its History/);
});

it("says pressing a mark again soon removes its change, and how long the state before it is kept, in both places", () => {
  renderPolicy();

  const items = listItems();
  expect(items).toContainEqual(
    expect.stringMatching(
      /Undo can remove the film's latest recorded change to the mark or rating you restore, and so can pressing a mark again within two minutes of making it, which takes the mark back\. For that, the server keeps the film's marks, list places and their dates from before the mark for two minutes\./,
    ),
  );
  expect(items).toContainEqual(
    expect.stringMatching(
      /Undo can remove the film's latest recorded change to the mark or rating you restore, and pressing a mark again within two minutes of making it removes the change that mark recorded\. The server keeps the film's state from before a mark for up to two minutes for that\./,
    ),
  );
});

it("counts moves within the lists by account among the abuse limits", () => {
  renderPolicy();

  expect(screen.getByRole("main")).toHaveTextContent(
    /It counts saves to your lists, and moves within Next Up and Favorites, by account\./,
  );
});
