import { fireEvent } from "@testing-library/react";
import { expect, it } from "vitest";
import { render, screen } from "@tests/helpers/test-renderer";
import { PersonCard } from "@/components/movie/detail/PersonCard";

const castMember = {
  id: 62,
  name: "Bruce Willis",
  profilePath: "/bruce.jpg",
  character: "John McClane",
};

function getPersonName(name: string) {
  return screen.getByText(name, { exact: true });
}

it("shows the decorative profile photo and the full name without a link", () => {
  render(<PersonCard person={castMember} detail={castMember.character} />);

  const name = getPersonName(castMember.name);
  expect(name).toBeVisible();

  const image = screen.getByAltText("");
  expect(image).toBeVisible();
  expect(image).toAppearBefore(name);
  expect(image).toHaveAttribute(
    "src",
    "https://image.tmdb.org/t/p/w185/bruce.jpg",
  );
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

it("shows the character below the name", () => {
  render(<PersonCard person={castMember} detail={castMember.character} />);

  const name = getPersonName(castMember.name);
  const detail = screen.getByRole("paragraph");
  expect(detail).toHaveTextContent(castMember.character);
  expect(name).toAppearBefore(detail);
});

it("shows all crew groups below the name", () => {
  const crewMember = {
    id: 138,
    name: "Quentin Tarantino",
    profilePath: null,
    groups: ["Director", "Writer", "Editing"],
  };
  render(
    <PersonCard person={crewMember} detail={crewMember.groups.join(", ")} />,
  );

  const name = getPersonName(crewMember.name);
  const detail = screen.getByRole("paragraph");
  expect(detail).toHaveTextContent("Director, Writer, Editing");
  expect(name).toAppearBefore(detail);
});

it.each([" \t", null, undefined])("omits the detail line for %j", (detail) => {
  render(
    <PersonCard person={{ ...castMember, character: null }} detail={detail} />,
  );

  expect(getPersonName(castMember.name)).toBeVisible();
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
  "shows hidden initials and a plain-text name for %s when the photo is missing",
  (name, initials) => {
    render(
      <PersonCard
        person={{ ...castMember, name, profilePath: null }}
        detail={null}
      />,
    );

    const fallback = screen.getByText(initials, { exact: true });
    expect(fallback).toBeVisible();
    expect(fallback).toHaveAttribute("aria-hidden", "true");
    expect(fallback).toAppearBefore(getPersonName(name));
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  },
);

it("replaces a failed photo with hidden initials and keeps the name visible", () => {
  render(<PersonCard person={castMember} detail={castMember.character} />);

  const image = screen.getByAltText("");
  fireEvent.error(image);

  expect(getPersonName(castMember.name)).toBeVisible();
  expect(image).not.toBeInTheDocument();
  const fallback = screen.getByText("BW", { exact: true });
  expect(fallback).toBeVisible();
  expect(fallback).toHaveAttribute("aria-hidden", "true");
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});
