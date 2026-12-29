import { expectWaitingPicture, loadPicture } from "@tests/helpers/picture";
import { resolveTokenStyle, styleSystem } from "@tests/helpers/theme-styles";
import { fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { render, screen, within } from "@tests/helpers/test-renderer";
import { renderWithRoutes } from "@tests/helpers/test-renderer-with-routes";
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

it("links the decorative profile photo and the full name together", () => {
  render(<PersonCard person={castMember} detail={castMember.character} />, {
    system: styleSystem,
  });

  const name = getPersonName(castMember.name);
  expect(name).toBeVisible();

  const link = screen.getByRole("link", { name: castMember.name });
  expect(screen.getAllByRole("link")).toEqual([link]);
  expect(link).toHaveAttribute("href", "/person/62");
  const image = within(link).getByAltText("");
  const box = expectWaitingPicture(image);
  expect(getComputedStyle(box).borderRadius).toBe(
    resolveTokenStyle(box, "border-radius", "var(--chakra-radii-full)"),
  );
  loadPicture(image);
  expect(image).toBeVisible();
  expect(image).toAppearBefore(name);
  expect(image).toHaveAttribute(
    "src",
    "https://image.tmdb.org/t/p/w185/bruce.jpg",
  );
});

it("opens the person's page when the character under the name is pressed", async () => {
  const user = userEvent.setup();
  renderWithRoutes([
    {
      path: "/",
      element: <PersonCard person={castMember} detail={castMember.character} />,
    },
    { path: "/person/62", element: <h1>Profile for Bruce Willis</h1> },
  ]);

  const link = screen.getByRole("link", { name: castMember.name });
  expect(link).toHaveAccessibleDescription(castMember.character);
  const detail = within(link).getByText(castMember.character, { exact: true });
  expect(detail).toBeVisible();
  expect(getPersonName(castMember.name)).toAppearBefore(detail);
  await user.click(detail);
  expect(
    screen.getByRole("heading", { name: "Profile for Bruce Willis" }),
  ).toBeVisible();
});

it("includes all crew groups under the name inside one link", () => {
  const crewMember = {
    id: 138,
    name: "Quentin Tarantino",
    profilePath: null,
    groups: ["Director", "Writer", "Editing"],
  };
  render(
    <PersonCard person={crewMember} detail={crewMember.groups.join(", ")} />,
  );

  const link = screen.getByRole("link", { name: crewMember.name });
  expect(screen.getAllByRole("link")).toEqual([link]);
  expect(link).toHaveAttribute("href", "/person/138");
  expect(link).toHaveAccessibleDescription("Director, Writer, Editing");
  const detail = within(link).getByText("Director, Writer, Editing", {
    exact: true,
  });
  expect(detail).toBeVisible();
  expect(within(link).getByRole("paragraph", { hidden: true })).toBe(detail);
  expect(getPersonName(crewMember.name)).toAppearBefore(detail);
});

it.each([" \t", null, undefined])("omits the detail line for %j", (detail) => {
  render(
    <PersonCard person={{ ...castMember, character: null }} detail={detail} />,
  );

  expect(getPersonName(castMember.name)).toBeVisible();
  expect(
    screen.queryByRole("paragraph", { hidden: true }),
  ).not.toBeInTheDocument();
});

it.each([
  ["Bruce Willis", "BW"],
  ["Cher", "C"],
  ["Helena Bonham Carter", "HC"],
  ["Émile Zola", "ÉZ"],
  ["Łukasz", "Ł"],
  ["𐐨𐐯𐑌", "𐐀"],
])(
  "links hidden initials and the full name for %s when the photo is missing",
  (name, initials) => {
    render(
      <PersonCard
        person={{ ...castMember, name, profilePath: null }}
        detail={null}
      />,
    );

    const link = screen.getByRole("link", { name });
    expect(screen.getAllByRole("link")).toEqual([link]);
    const fallback = within(link).getByText(initials, { exact: true });
    expect(fallback).toBeVisible();
    expect(fallback).toHaveAttribute("aria-hidden", "true");
    expect(fallback).toAppearBefore(getPersonName(name));
  },
);

it("replaces a failed photo with hidden initials inside the name link", () => {
  render(<PersonCard person={castMember} detail={castMember.character} />);

  const image = screen.getByAltText("");
  fireEvent.error(image);

  expect(getPersonName(castMember.name)).toBeVisible();
  expect(image).not.toBeInTheDocument();
  const link = screen.getByRole("link", { name: castMember.name });
  const fallback = within(link).getByText("BW", { exact: true });
  expect(fallback).toBeVisible();
  expect(fallback).toHaveAttribute("aria-hidden", "true");
});
