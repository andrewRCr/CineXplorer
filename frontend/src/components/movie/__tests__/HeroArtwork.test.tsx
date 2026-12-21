import { expect, it } from "vitest";
import { render, screen } from "@tests/helpers/test-renderer";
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
  };
}

it("gives Home's cropped hero the original from 80rem wide, 987px tall or at 2x", () => {
  expect(renderArtwork({ contained: false })).toEqual({
    sources: [
      {
        media: "(min-width: 80rem), (min-height: 987px)",
        srcSet: tmdb("original"),
      },
    ],
    src: tmdb("w1280"),
    srcSet: `${tmdb("w1280")} 1x, ${tmdb("original")} 2x`,
  });
});

it("gives Home's whole hero the original at 2x only", () => {
  expect(renderArtwork({ contained: true })).toEqual({
    sources: [],
    src: tmdb("w1280"),
    srcSet: `${tmdb("w1280")} 1x, ${tmdb("original")} 2x`,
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
  });
});

it("gives the narrow layout w1280 alone, at any density", () => {
  expect(renderArtwork({ contained: true, sources: "narrow" })).toEqual({
    sources: [],
    src: tmdb("w1280"),
    srcSet: null,
  });
});
