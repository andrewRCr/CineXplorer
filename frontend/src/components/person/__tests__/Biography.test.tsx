import userEvent from "@testing-library/user-event";
import { render, screen } from "@tests/helpers/test-renderer";
import { person } from "@tests/mocks/personData";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PersonHeader } from "@/components/person/PersonHeader";

const biography =
  "Ada Marlow made films about lighthouses.\n\nHer first film was shot on an island.";
const wikipedia = {
  article: "Ada Marlow (cinéaste)",
  license_version: "4.0",
} as const;
const profile = { ...person, biography, wikipedia };
const lineHeight = 24;
let scrollHeight: number;

beforeEach(() => {
  scrollHeight = 5 * lineHeight;
  vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(
    () => scrollHeight,
  );
  const getComputedStyle = window.getComputedStyle;
  vi.stubGlobal("getComputedStyle", (element: Element) => {
    const style = getComputedStyle(element);
    Object.defineProperty(style, "lineHeight", { value: `${lineHeight}px` });
    return style;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function readMore() {
  return screen.getByRole("button", { name: "Read more" });
}

function showLess() {
  return screen.getByRole("button", { name: "Show less" });
}

function externalLink(name: RegExp, href: string) {
  const link = screen.getByRole("link", { name });
  expect(link).toHaveAttribute("href", href);
  expect(link).toHaveAttribute("target", "_blank");
  expect(link).toHaveAttribute("rel", "noopener noreferrer");
  return link;
}

function tmdbLink() {
  return externalLink(
    /^More on TMDB, opens TMDB in a new tab$/,
    `https://www.themoviedb.org/person/${person.id}`,
  );
}

it("cuts the biography at four lines, then opens and cuts it with the same button", async () => {
  render(<PersonHeader person={profile} />);
  const user = userEvent.setup();
  const button = readMore();

  expect(button).toHaveAttribute("aria-expanded", "false");
  expect(button).toHaveAttribute(
    "aria-controls",
    screen.getByText(/^Ada Marlow made/).id,
  );
  await user.click(button);
  expect(showLess()).toBe(button);
  expect(showLess()).toHaveAttribute("aria-expanded", "true");
  await user.click(showLess());
  expect(readMore()).toHaveAttribute("aria-expanded", "false");
});

it("leaves out the button when the biography fits in four lines", () => {
  scrollHeight = 4 * lineHeight;
  render(<PersonHeader person={profile} />);

  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(screen.getByText(/^Ada Marlow made/)).toBeVisible();
});

it("keeps line breaks in the biography", () => {
  render(<PersonHeader person={profile} />);

  const paragraph = screen.getByText(/^Ada Marlow made/);
  expect(paragraph.textContent).toBe(biography);
  expect(getComputedStyle(paragraph).whiteSpace).toBe("pre-wrap");
});

it("cuts the biography again when a different person's page opens", async () => {
  const { rerender } = render(<PersonHeader person={profile} />);
  await userEvent.setup().click(readMore());
  expect(showLess()).toHaveAttribute("aria-expanded", "true");

  rerender(
    <PersonHeader
      person={{
        ...profile,
        id: 711,
        name: "Leon Reed",
        biography: `Leon worked with Ada. ${biography}`,
      }}
    />,
  );

  expect(readMore()).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByText(/^Leon worked with Ada/)).toBeVisible();
});

it("credits the named Wikipedia article and its license whether cut or whole", async () => {
  render(<PersonHeader person={profile} />);

  function expectCredit() {
    const article = externalLink(
      /^Wikipedia, opens the Wikipedia article in a new tab$/,
      "https://en.wikipedia.org/wiki/Ada%20Marlow%20(cin%C3%A9aste)",
    );
    const license = externalLink(
      /^CC BY-SA, opens the CC BY-SA 4\.0 license in a new tab$/,
      "https://creativecommons.org/licenses/by-sa/4.0/",
    );
    expect(screen.getByText(/^From /)).toHaveTextContent(
      "From Wikipedia, CC BY-SA",
    );
    const separator = screen.getByText("·");
    expect(article).toAppearBefore(license);
    expect(license).toAppearBefore(separator);
    expect(separator).toAppearBefore(tmdbLink());
  }

  expect(readMore()).toHaveAttribute("aria-expanded", "false");
  expectCredit();
  await userEvent.setup().click(readMore());
  expect(showLess()).toHaveAttribute("aria-expanded", "true");
  expectCredit();
});

it("links to the encoded Wikipedia search and version 3.0 license", () => {
  render(
    <PersonHeader
      person={{
        ...profile,
        name: "Ada & Loïc Marlow",
        wikipedia: { article: null, license_version: "3.0" },
      }}
    />,
  );

  externalLink(
    /^Wikipedia, opens Wikipedia search in a new tab$/,
    "https://en.wikipedia.org/w/index.php?search=Ada%20%26%20Lo%C3%AFc%20Marlow",
  );
  externalLink(
    /^CC BY-SA, opens the CC BY-SA 3\.0 license in a new tab$/,
    "https://creativecommons.org/licenses/by-sa/3.0/",
  );
});

it("leaves out the Wikipedia credit and separator when there is no credit", () => {
  render(<PersonHeader person={{ ...profile, wikipedia: null }} />);

  expect(
    screen.queryByRole("link", { name: /Wikipedia|CC BY-SA/ }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("·")).not.toBeInTheDocument();
  expect(tmdbLink()).toBeVisible();
});

it("shows only the TMDB link below the facts when the credited biography is empty", () => {
  render(<PersonHeader person={{ ...profile, biography: "" }} />);

  expect(
    screen.queryByRole("link", { name: /Wikipedia|CC BY-SA/ }),
  ).not.toBeInTheDocument();
  expect(screen.getAllByRole("link")).toEqual([tmdbLink()]);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(screen.queryByText("·")).not.toBeInTheDocument();
  expect(screen.getByText(/^Died /)).toAppearBefore(tmdbLink());
});
