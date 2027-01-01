import { expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithRoute } from "@tests/helpers/test-renderer-with-routes";
import TermsOfService from "../TermsOfService";

function renderTerms() {
  renderWithRoute("/terms", <TermsOfService />, { initialRoute: "/terms" });
}

/** the box that holds the title and all of the text, which has no role */
function legalDocument() {
  // eslint-disable-next-line testing-library/no-node-access -- only its title leads to it
  const box = screen.getByRole("heading", { level: 1 }).parentElement;
  if (!box) throw new Error("Missing legal document");
  return box;
}

it("shows one terms title and a calendar date without editorial markers", () => {
  renderTerms();

  const title = screen.getByRole("heading", {
    level: 1,
    name: "CineXplorer Terms of Service",
  });
  expect(screen.getAllByRole("heading", { level: 1 })).toEqual([title]);
  expect(screen.getByText(/^[A-Z][a-z]+ \d{1,2}, \d{4}$/)).toBeVisible();
  expect(legalDocument()).not.toHaveTextContent(
    /\[(?:[A-Z]+\d+|publication date)\]|\{\{/,
  );
});

it("gives numbered sections stable fragments", () => {
  renderTerms();

  expect(
    screen.getAllByRole("heading", { level: 2 }).map(({ id }) => id),
  ).toEqual([
    "1-the-service",
    "2-who-can-use-it",
    "3-your-account",
    "4-using-the-site-fairly",
    "5-what-you-add",
    "6-film-information-and-images",
    "7-availability",
    "8-no-warranties",
    "9-limitation-of-liability",
    "10-ending-your-use",
    "11-changes-to-these-terms",
    "12-governing-law",
    "13-contact",
  ]);
});

it("links to the privacy policy and the contact email", () => {
  renderTerms();

  expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
    "href",
    "/privacy",
  );
  const email = "cinexplorer@andrewcreekmore.dev";
  const addresses = screen.getAllByRole("link", { name: email });
  expect(addresses).toHaveLength(2);
  for (const address of addresses) {
    expect(address).toHaveAttribute("href", `mailto:${email}`);
  }
});

it("puts a biography from Wikipedia under the license named beside it", () => {
  renderTerms();

  expect(legalDocument()).toHaveTextContent(
    "TMDB's terms govern their content, and posters and other images belong to their owners. Some biographies come from Wikipedia. Those are marked, and the license named beside them applies instead.",
  );
});

it("asks for a new account's address to be verified within 14 days", () => {
  renderTerms();

  expect(legalDocument()).toHaveTextContent(
    "verify the address within 14 days. We delete an account whose address is still unverified after that, without a request, and someone else can then use its username.",
  );
});

it("covers a demo as a temporary account that is deleted without a request", () => {
  renderTerms();

  const terms = legalDocument();
  expect(terms).toHaveTextContent(
    "You can also try it in a demo: a temporary account that is already filled with sample films. We delete a demo and everything in it one to two days after it starts, without a request",
  );
  expect(terms).toHaveTextContent(
    "The Privacy Policy says when that can be sooner or take longer.",
  );
  expect(terms).toHaveTextContent(
    "You must be at least 13 years old, or older where your country's law requires it, to create an account or start a demo.",
  );
  expect(terms).toHaveTextContent(
    "A demo is an account, and these terms apply to it, except what they say about a password, notice by email and asking us to delete it.",
  );
});
