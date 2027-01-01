import { expectWaitingPicture } from "@tests/helpers/picture";
import { styleSystem } from "@tests/helpers/theme-styles";
import { fireEvent } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PersonHeader } from "@/components/person/PersonHeader";
import type { PersonDetail } from "@/types/movie";
import { render, screen } from "@tests/helpers/test-renderer";
import { person } from "@tests/mocks/personData";

const photo = { name: `Photo of ${person.name}` };
const tmdb = "https://image.tmdb.org/t/p/h632";

afterEach(() => vi.unstubAllEnvs());

it.each([
  [["writer", "director", "actor"], "Writer, Director, Actor"],
  [
    ["composer", "cinematographer", "editor"],
    "Composer, Cinematographer, Editor",
  ],
] satisfies [PersonDetail["roles"], string][])(
  "shows the person's roles %j in the order supplied",
  (roles, label) => {
    render(<PersonHeader person={{ ...person, roles }} />);
    const name = screen.getByRole("heading", { level: 1, name: person.name });
    const facts = screen.getByText(label);
    expect(name).toAppearBefore(facts);
    expect(facts).toAppearBefore(screen.getByText(/^Born /));
  },
);

it.each([
  [
    person.birthday,
    person.place_of_birth,
    "Born August 4, 1983 in Sacramento, California",
  ],
  [person.birthday, null, "Born August 4, 1983"],
  [null, person.place_of_birth, "Born in Sacramento, California"],
])(
  "shows the birth facts available for %j and %j",
  (birthday, place, label) => {
    render(
      <PersonHeader person={{ ...person, birthday, place_of_birth: place }} />,
    );
    expect(screen.getByText(label)).toBeVisible();
  },
);

it("shows the death date on its own line", () => {
  render(<PersonHeader person={person} />);
  expect(screen.getByText(/^Born /)).toAppearBefore(
    screen.getByText("Died March 1, 2024"),
  );
});

it("omits each fact's line when there is nothing to show", () => {
  render(
    <PersonHeader
      person={{
        ...person,
        birthday: null,
        place_of_birth: null,
        deathday: null,
        roles: [],
      }}
    />,
  );
  expect(
    screen.getByRole("heading", { level: 1, name: person.name }),
  ).toBeVisible();
  expect(screen.queryAllByRole("paragraph")).toHaveLength(0);
});

it("keeps the birth and death calendar days in a time zone behind UTC", () => {
  vi.stubEnv("TZ", "America/Los_Angeles");
  expect(new Date(person.birthday).getDate()).toBe(3);
  render(<PersonHeader person={person} />);
  expect(screen.getByText(/^Born August 4, 1983/)).toBeVisible();
  expect(screen.getByText("Died March 1, 2024")).toBeVisible();
});

it("holds a portrait box for the named photo while it loads", () => {
  render(<PersonHeader person={person} />, { system: styleSystem });
  const box = expectWaitingPicture(screen.getByRole("img", photo));
  expect(box).toHaveStyle({ aspectRatio: "2 / 3" });
  expect(screen.getByRole("img", photo)).toHaveAttribute(
    "src",
    `${tmdb}${person.profile_path}`,
  );
});

it("shows hidden initials using the first and last words when there is no photo", () => {
  render(
    <PersonHeader
      person={{ ...person, name: "Émile Rowan Zola", profile_path: null }}
    />,
  );
  expect(screen.getByText("ÉZ")).toHaveAttribute("aria-hidden", "true");
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
});

it("replaces a failed photo with hidden initials, then tries a changed path", () => {
  const view = render(<PersonHeader person={person} />);
  fireEvent.error(screen.getByRole("img", photo));
  expect(screen.getByText("AM")).toHaveAttribute("aria-hidden", "true");
  expect(screen.queryByRole("img", photo)).not.toBeInTheDocument();

  const profilePath = "/ada-new.jpg";
  view.rerender(
    <PersonHeader person={{ ...person, profile_path: profilePath }} />,
  );
  expect(screen.getByRole("img", photo)).toHaveAttribute(
    "src",
    `${tmdb}${profilePath}`,
  );
  expect(screen.queryByText("AM")).not.toBeInTheDocument();
});
