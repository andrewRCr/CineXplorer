import { expect, it } from "vitest";
import { render, screen } from "@tests/helpers/test-renderer";
import { HeroArtwork } from "@/components/movie/HeroArtwork";

const w1280 = "https://image.tmdb.org/t/p/w1280/frame.jpg";
const original = "https://image.tmdb.org/t/p/original/frame.jpg";

function sourcesOf(image: HTMLElement) {
  // eslint-disable-next-line testing-library/no-node-access -- a picture's sources have no role
  const sources = image.closest("picture")?.querySelectorAll("source") ?? [];
  return Array.from(sources, (source) => ({
    media: source.getAttribute("media"),
    srcSet: source.getAttribute("srcset"),
  }));
}

it("gives the large card w1280, and the original only in its wide layout on a 2x screen", () => {
  render(
    <HeroArtwork
      path="/frame.jpg"
      contained={false}
      sources="card"
      onError={() => {}}
    />,
  );
  const image = screen.getByAltText("");
  expect(image).toHaveAttribute("src", w1280);
  expect(image).not.toHaveAttribute("srcset");
  expect(sourcesOf(image)).toEqual([
    {
      media: "(min-width: 64em) and (min-resolution: 2dppx)",
      srcSet: original,
    },
  ]);
});

it("keeps Home's hero sources when left out: the original for a large window, and on any 2x screen", () => {
  render(
    <HeroArtwork path="/frame.jpg" contained={false} onError={() => {}} />,
  );
  const image = screen.getByAltText("");
  expect(image).toHaveAttribute("src", w1280);
  expect(image).toHaveAttribute("srcset", `${w1280} 1x, ${original} 2x`);
  expect(sourcesOf(image)).toEqual([
    { media: "(min-width: 80rem), (min-height: 987px)", srcSet: original },
  ]);
});

it("keeps a contained hero's sources when left out: no large-window rule", () => {
  render(<HeroArtwork path="/frame.jpg" contained onError={() => {}} />);
  const image = screen.getByAltText("");
  expect(image).toHaveAttribute("srcset", `${w1280} 1x, ${original} 2x`);
  expect(sourcesOf(image)).toEqual([]);
});
