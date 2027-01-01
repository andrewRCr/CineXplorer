import { expectWaitingPicture, pictureBox } from "@tests/helpers/picture";
import { styleSystem } from "@tests/helpers/theme-styles";
import { Theme } from "@chakra-ui/react";
import { expect, it } from "vitest";
import { fireEvent, render, screen } from "@tests/helpers/test-renderer";
import { HeroArtwork } from "@/components/movie/HeroArtwork";

const tmdb = (size: string) => `https://image.tmdb.org/t/p/${size}/still.jpg`;

function renderArtwork(props: {
  contained: boolean;
  sources?: "card" | "wide" | "narrow";
}) {
  render(<HeroArtwork path="/still.jpg" onError={() => {}} {...props} />);
  const image = screen.getByAltText("");
  // a picture's sources have no role, so they are read from the image's parent
  // eslint-disable-next-line testing-library/no-node-access
  const found = image.parentElement?.querySelectorAll("source");
  const sources = [...(found ?? [])];
  return {
    sources: sources.map((source) => ({
      media: source.getAttribute("media"),
      srcSet: source.getAttribute("srcset"),
    })),
    src: image.getAttribute("src"),
    srcSet: image.getAttribute("srcset"),
    sizes: image.getAttribute("sizes"),
  };
}

it("gives Home's cropped hero w1280 on phones and offers the original on wider windows", () => {
  expect(renderArtwork({ contained: false })).toEqual({
    sources: [
      {
        media: "(min-width: 80rem), (min-width: 48rem) and (min-height: 987px)",
        srcSet: tmdb("original"),
      },
    ],
    src: tmdb("w1280"),
    srcSet: `${tmdb("w1280")} 1280w, ${tmdb("original")} 2560w`,
    sizes: "(min-width: 48rem) 1280px, 64px",
  });
});

it("gives Home's whole hero w1280 on phones and offers the original by density elsewhere", () => {
  expect(renderArtwork({ contained: true })).toEqual({
    sources: [],
    src: tmdb("w1280"),
    srcSet: `${tmdb("w1280")} 1280w, ${tmdb("original")} 2560w`,
    sizes: "(min-width: 48rem) 1280px, 64px",
  });
});

it("gives the large card the original only in its wide layout on a 2x screen", () => {
  expect(renderArtwork({ contained: false, sources: "card" })).toEqual({
    sources: [
      {
        media: "(min-width: 64em) and (min-resolution: 2dppx)",
        srcSet: tmdb("original"),
      },
    ],
    src: tmdb("w1280"),
    srcSet: null,
    sizes: null,
  });
});

it("gives the wide layout the original from 80rem wide or at 2x and denser, whatever the window's height", () => {
  expect(renderArtwork({ contained: false, sources: "wide" })).toEqual({
    sources: [
      {
        media: "(min-width: 80rem), (min-resolution: 2dppx)",
        srcSet: tmdb("original"),
      },
    ],
    src: tmdb("w1280"),
    srcSet: null,
    sizes: null,
  });
});

it("gives the narrow layout w1280 alone, at any density", () => {
  expect(renderArtwork({ contained: true, sources: "narrow" })).toEqual({
    sources: [],
    src: tmdb("w1280"),
    srcSet: null,
    sizes: null,
  });
});

it.each([
  ["in a wide frame", 720, 240, 0.5, 0.375],
  ["in a narrow frame", 300, 240, 0.5, 0.5],
  ["at the top edge", 720, 240, 0.5, 0],
  ["at the bottom edge", 720, 240, 0.5, 1],
  ["at the left edge", 300, 240, 0, 0.5],
  ["at the right edge", 300, 240, 1, 0.5],
  ["with no travel on either axis", 480, 240, 0.75, 0.75],
] as const)("places the aim %s", (_, width, height, x, y) => {
  const aspect = 2;
  const artwork = { path: "/still.jpg", aim: { x, y, aspect } };
  render(<HeroArtwork {...artwork} contained={false} onError={() => {}} />);
  const image = screen.getByAltText("");
  const picture = pictureBox(image);
  picture.style.width = `${width}px`;
  picture.style.height = `${height}px`;

  const coverScale = Math.max(width / aspect, height);
  const offset = (
    frame: number,
    scaled: number,
    point: number,
    target: number,
  ) => Math.max(frame - scaled, Math.min(0, target - point * scaled));
  const left = offset(width, aspect * coverScale, x, width / 2);
  const top = offset(height, coverScale, y, height / 3);

  expect(getComputedStyle(image).objectPosition).toBe(`${left}px ${top}px`);
  expect(getComputedStyle(picture).getPropertyValue("container-type")).toBe(
    "size",
  );
});

it.each([undefined, null])("keeps the default crop with aim %s", (aim) => {
  const artwork = { path: "/still.jpg", aim };
  render(<HeroArtwork {...artwork} contained={false} onError={() => {}} />);
  const image = screen.getByAltText("");
  expect(getComputedStyle(image).objectPosition).toBe("50% 28%");
  expect(
    getComputedStyle(pictureBox(image)).getPropertyValue("container-type"),
  ).not.toBe("size");
});

it("keeps the configured focus in the mirrored crop", () => {
  render(
    <HeroArtwork
      path="/still.jpg"
      contained={false}
      focusPoint={{ x: 33, y: 61 }}
      mirrored
      onError={() => {}}
    />,
  );
  const style = getComputedStyle(screen.getByAltText(""));
  expect(style.objectPosition).toBe("67% 61%");
  expect(style.transform).toBe("scaleX(-1)");
});

it("centers the whole still even when it has an aim", () => {
  const artwork = { path: "/still.jpg", aim: { x: 0.5, y: 0.375, aspect: 2 } };
  render(<HeroArtwork {...artwork} contained onError={() => {}} />);
  const image = screen.getByAltText("");
  const picture = pictureBox(image);
  picture.style.width = "720px";
  picture.style.height = "240px";

  const style = getComputedStyle(image);
  expect(style.objectPosition).toBe("50% 50%");
  expect(style.objectFit).toBe("contain");
  expect(getComputedStyle(picture).getPropertyValue("container-type")).not.toBe(
    "size",
  );
});

it("holds a dark box for the hero still and leaves the box if the still fails", () => {
  render(
    <Theme appearance="dark">
      <HeroArtwork
        contained={false}
        path="/hero-still.jpg"
        onError={() => {}}
      />
    </Theme>,
    { system: styleSystem },
  );
  const still = screen.getByAltText("");
  const box = expectWaitingPicture(still, "background");
  fireEvent.error(still);
  expect(screen.queryByAltText("")).not.toBeInTheDocument();
  expect(box).toBeEmptyDOMElement();
});
