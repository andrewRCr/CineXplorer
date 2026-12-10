import { fireEvent } from "@testing-library/react";
import { expect, it } from "vitest";
import { render, screen, within } from "@tests/helpers/test-renderer";
import { PersonCard } from "@/components/movie/detail/PersonCard";

const castMember = {
  id: 62,
  name: "Bruce Willis",
  profilePath: "/bruce.jpg",
  character: "John McClane",
};

function getPersonLink(name: string) {
  return screen.getByRole("link", { name: `${name}, opens TMDB in a new tab` });
}

function getProfilePhoto(link: HTMLElement) {
  // eslint-disable-next-line testing-library/no-node-access
  const image = link.querySelector("img");
  if (!image) throw new Error("Expected a profile photo inside the link");
  return image;
}

it("puts the decorative profile photo and the full name inside one link", () => {
  render(<PersonCard person={castMember} detail={castMember.character} />);

  const link = getPersonLink(castMember.name);
  expect(screen.getAllByRole("link")).toEqual([link]);
  expect(within(link).getByText(castMember.name)).toBeVisible();

  const image = getProfilePhoto(link);
  expect(image).toHaveAttribute("alt", "");
  expect(image).toHaveAttribute(
    "src",
    "https://image.tmdb.org/t/p/w185/bruce.jpg",
  );
});

it("shows the character below and outside the link", () => {
  render(<PersonCard person={castMember} detail={castMember.character} />);

  const link = getPersonLink(castMember.name);
  const detail = screen.getByRole("paragraph");
  expect(detail).toHaveTextContent(castMember.character);
  expect(link).toAppearBefore(detail);
  expect(link).not.toContainElement(detail);
});

it("shows all crew groups below and outside the link", () => {
  const crewMember = {
    id: 138,
    name: "Quentin Tarantino",
    profilePath: null,
    groups: ["Director", "Writer", "Editing"],
  };
  render(
    <PersonCard person={crewMember} detail={crewMember.groups.join(", ")} />,
  );

  const link = getPersonLink(crewMember.name);
  const detail = screen.getByRole("paragraph");
  expect(detail).toHaveTextContent("Director, Writer, Editing");
  expect(link).toAppearBefore(detail);
  expect(link).not.toContainElement(detail);
});

it.each([" \t", null, undefined])("omits the detail line for %j", (detail) => {
  render(
    <PersonCard person={{ ...castMember, character: null }} detail={detail} />,
  );

  expect(getPersonLink(castMember.name)).toBeVisible();
  expect(screen.queryByRole("paragraph")).not.toBeInTheDocument();
});

it.each([
  ["Bruce Willis", "BW"],
  ["Cher", "C"],
  ["Helena Bonham Carter", "HC"],
  ["Émile Zola", "ÉZ"],
  ["Łukasz", "Ł"],
  ["𐐨𐐯𐑌", "𐐀"],
])(
  "shows hidden initials for %s when the photo is missing",
  (name, initials) => {
    render(
      <PersonCard
        person={{ ...castMember, name, profilePath: null }}
        detail={null}
      />,
    );

    const link = getPersonLink(name);
    const fallback = within(link).getByText(initials);
    expect(fallback).toBeVisible();
    expect(fallback).toHaveAttribute("aria-hidden", "true");
  },
);

it("replaces a failed photo with hidden initials inside the same link", () => {
  render(<PersonCard person={castMember} detail={castMember.character} />);

  const link = getPersonLink(castMember.name);
  const image = getProfilePhoto(link);
  fireEvent.error(image);

  expect(getPersonLink(castMember.name)).toBe(link);
  expect(image).not.toBeInTheDocument();
  const fallback = within(link).getByText("BW");
  expect(fallback).toBeVisible();
  expect(fallback).toHaveAttribute("aria-hidden", "true");
});
