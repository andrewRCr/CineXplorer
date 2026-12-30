import { StrictMode, useState } from "react";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from "@tests/helpers/test-renderer";
import { expectResolvedColor, styleSystem } from "@tests/helpers/theme-styles";
import { loadPicture } from "@tests/helpers/picture";
import { TmdbPicture } from "@/components/movie/TmdbPicture";

const address = (size: string, file: string) =>
  `https://image.tmdb.org/t/p/${size}/${file}.jpg`;

const boxLabel = { role: "group", "aria-label": "Poster box" };

function poster() {
  return screen.getByRole("img", { name: "A poster" });
}

function posterBox() {
  return screen.getByRole("group", { name: "Poster box" });
}

/** the pictures that fade in, by address, with a way to end the fades that run. jsdom animates nothing itself. */
function watchFades() {
  const faded: string[] = [];
  const running = new Set<EventTarget>();
  Object.defineProperty(HTMLImageElement.prototype, "animate", {
    configurable: true,
    value(this: HTMLImageElement) {
      faded.push(this.currentSrc || this.src);
      const fade = new EventTarget();
      running.add(fade);
      return Object.assign(fade, { cancel: () => running.delete(fade) });
    },
  });
  onTestFinished(() => {
    Reflect.deleteProperty(HTMLImageElement.prototype, "animate");
  });
  return {
    faded,
    finish: () =>
      act(() => {
        for (const fade of running) fade.dispatchEvent(new Event("finish"));
        running.clear();
      }),
  };
}

describe("TmdbPicture", () => {
  it("keeps a plain box and accessible alternative text while loading, then shows the image", () => {
    render(
      <a href="/movie/1">
        <TmdbPicture
          src={address("w342", "waiting")}
          alt="A poster"
          boxProps={{
            ...boxLabel,
            w: "12",
            aspectRatio: "2 / 3",
            borderRadius: "md",
          }}
        />
      </a>,
      { system: styleSystem },
    );

    const image = poster();
    const box = posterBox();
    expect(box).toContainElement(image);
    expect(box.tagName).toBe("SPAN");
    expectResolvedColor(
      box,
      "background-color",
      "var(--chakra-colors-layer-02)",
    );
    expect(box).toHaveStyle({ aspectRatio: "2 / 3" });
    expect(image).toHaveAttribute("alt", "A poster");
    expect(image).toHaveStyle({ opacity: "0" });

    loadPicture(image);

    expect(image).toBeVisible();
  });

  it("shows a single source at once when the tab has already shown it", () => {
    const src = address("w342", "seen");
    const view = render(<TmdbPicture src={src} alt="A poster" />);
    loadPicture(poster());
    expect(poster()).toBeVisible();

    view.rerender(<></>);
    view.rerender(<TmdbPicture src={src} alt="A poster" />);

    expect(poster()).toBeVisible();
  });

  it.each(["srcSet", "picture"] as const)(
    "remembers only the selected address for %s",
    async (kind) => {
      const small = address("w342", kind);
      const large = address("w500", kind);
      const media = "(min-resolution: 2dppx)";
      const [picked, other] =
        kind === "srcSet" ? [small, large] : [large, small];
      const srcSet = `${small} 1x, ${large} 2x`;
      const picture =
        kind === "srcSet" ? (
          <TmdbPicture src={small} srcSet={srcSet} alt="A poster" />
        ) : (
          <TmdbPicture
            src={small}
            sources={[{ media, srcSet: large }, { srcSet: small }]}
            alt="A poster"
            boxProps={boxLabel}
          />
        );
      const { rerender } = render(picture);
      const image = poster();
      expect(image).toHaveAttribute("src", small);
      if (kind === "srcSet") {
        expect(image).toHaveAttribute("srcset", srcSet);
      } else {
        expect(posterBox()).toContainHTML(
          `<source media="${media}" srcset="${large}"><source srcset="${small}">`,
        );
        expect(image.matches("picture > img")).toBe(true);
      }

      loadPicture(image, picked);
      rerender(<></>);
      rerender(picture);
      Object.defineProperty(poster(), "currentSrc", { value: picked });
      await Promise.resolve();

      expect(poster()).toBeVisible();
      rerender(<TmdbPicture src={other} alt="A poster" />);
      expect(poster()).toHaveStyle({ opacity: "0" });
      rerender(<TmdbPicture src={picked} alt="A poster" />);
      expect(poster()).toBeVisible();
    },
  );

  it("does not remember the fallback address when the browser pick is empty", () => {
    const src = address("w342", "no-pick");
    const { rerender } = render(
      <TmdbPicture src={src} srcSet={`${src} 1x`} alt="A poster" />,
    );
    loadPicture(poster(), "");
    expect(poster()).toBeVisible();

    rerender(<TmdbPicture src={src} alt="A poster" />);

    expect(poster()).toHaveStyle({ opacity: "0" });
  });

  it("shows an already downloaded image even without a load event", async () => {
    const complete = vi
      .spyOn(HTMLImageElement.prototype, "complete", "get")
      .mockReturnValue(true);
    const width = vi
      .spyOn(HTMLImageElement.prototype, "naturalWidth", "get")
      .mockReturnValue(342);
    function Owner() {
      const [shown, setShown] = useState(false);
      return (
        <>
          <TmdbPicture
            src={address("w342", "downloaded")}
            alt="A poster"
            onShow={() => setShown(true)}
          />
          <output>{shown ? "Shown" : "Waiting"}</output>
        </>
      );
    }

    try {
      render(<Owner />);
      expect(poster()).toHaveStyle({ opacity: "0" });
      expect(await screen.findByText("Shown")).toBeVisible();
      expect(poster()).toBeVisible();
    } finally {
      complete.mockRestore();
      width.mockRestore();
    }
  });

  it("starts each changed address in the same box and tells its owner once when it shows", async () => {
    function Owner({ src }: { src: string }) {
      const [shown, setShown] = useState(0);
      return (
        <StrictMode>
          <TmdbPicture
            src={src}
            alt="A poster"
            onShow={() => setShown((count) => count + 1)}
            boxProps={boxLabel}
          />
          <output>{shown} pictures shown</output>
        </StrictMode>
      );
    }
    const { rerender } = render(<Owner src={address("w342", "first")} />);
    const box = posterBox();
    loadPicture(poster());
    loadPicture(poster());
    await Promise.resolve();
    expect(screen.getByRole("status")).toHaveTextContent("1 pictures shown");

    rerender(<Owner src={address("w342", "second")} />);
    expect(posterBox()).toBe(box);
    expect(box).toContainElement(poster());
    expect(poster()).toHaveStyle({ opacity: "0" });
    loadPicture(poster());
    expect(poster()).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("2 pictures shown");
  });

  it("keeps a shown picture through a failed replacement, then removes it when another loads", () => {
    const waiting = address("w342", "retained-waiting");
    const first = address("w342", "retained-first");
    const broken = address("w342", "retained-broken");
    const last = address("w342", "retained-last");
    const view = render(
      <TmdbPicture src={waiting} alt="A poster" keepPrevious />,
    );
    const unloaded = poster();
    view.rerender(<TmdbPicture src={first} alt="A poster" keepPrevious />);
    expect(unloaded).not.toBeInTheDocument();
    expect(poster()).toHaveStyle({ opacity: "0" });
    const shown = poster();
    loadPicture(shown);

    view.rerender(<TmdbPicture src={broken} alt="A poster" keepPrevious />);
    expect(poster()).toBe(shown);
    expect(shown).toBeVisible();
    const replacement = screen
      .getAllByAltText("A poster")
      .find((image) => image !== shown);
    if (!replacement) throw new Error("Expected a replacement picture");
    fireEvent.error(replacement);
    expect(poster()).toBe(shown);
    expect(shown).toBeVisible();
    expect(replacement).not.toBeInTheDocument();

    view.rerender(<TmdbPicture src={last} alt="A poster" keepPrevious />);
    expect(poster()).toBe(shown);
    const loaded = screen
      .getAllByAltText("A poster")
      .find((image) => image !== shown);
    if (!loaded) throw new Error("Expected another replacement picture");
    loadPicture(loaded);
    expect(poster()).toBe(loaded);
    expect(loaded).toBeVisible();
    expect(shown).not.toBeInTheDocument();
  });

  it("names the larger copy while it loads and the smaller copy if it fails", () => {
    const small = address("w342", "larger-copy");
    const large = address("w500", "larger-copy");
    const { rerender } = render(<TmdbPicture src={small} alt="A poster" />);
    loadPicture(poster());
    rerender(<></>);
    rerender(
      <TmdbPicture
        src={small}
        sources={[{ media: "(min-resolution: 2dppx)", srcSet: large }]}
        alt="A poster"
        keepPrevious
        initialPreviousSrc={small}
        boxProps={boxLabel}
      />,
    );

    const replacement = poster();
    expect(replacement).toHaveStyle({ opacity: "0" });
    const underneath = within(posterBox()).getByAltText("");
    expect(underneath).toHaveAttribute("src", small);
    expect(underneath).toBeVisible();
    expect(screen.getAllByRole("img")).toEqual([replacement]);
    fireEvent.error(replacement);

    expect(screen.getAllByRole("img")).toEqual([underneath]);
    expect(poster()).toBe(underneath);
    expect(underneath).toBeVisible();
  });

  it.each([true, false])(
    "tells its owner about failure and keeps its box (fallback: %s)",
    (fallback) => {
      function Owner() {
        const [failed, setFailed] = useState(false);
        return (
          <>
            <TmdbPicture
              src={address("w342", "broken")}
              alt="A poster"
              fallback={fallback ? <span>Poster unavailable</span> : undefined}
              onError={() => setFailed(true)}
              boxProps={boxLabel}
            />
            <output>{failed ? "Failed" : "Waiting"}</output>
          </>
        );
      }

      render(<Owner />);
      const image = poster();
      const box = posterBox();
      fireEvent.error(image);

      expect(screen.getByRole("status")).toHaveTextContent("Failed");
      expect(screen.queryByRole("img", { name: "A poster" })).toBeNull();
      expect(box).toBeInTheDocument();
      if (fallback)
        expect(screen.getByText("Poster unavailable")).toBeVisible();
      else expect(box).toBeEmptyDOMElement();
    },
  );

  it("fades every copy that loads while the first still fades in, and shows a later one at once", () => {
    const src = address("w185", "several");
    const { faded, finish } = watchFades();
    const copies = (...names: string[]) => (
      <>
        {names.map((name) => (
          <TmdbPicture key={name} src={src} alt={name} />
        ))}
      </>
    );
    const { rerender } = render(copies("Cast", "Crew", "Below"));
    const copy = (name: string) => screen.getByRole("img", { name });
    loadPicture(copy("Cast"));
    loadPicture(copy("Crew"));
    expect(faded).toEqual([src, src]);
    finish();
    // one that was put off until it came into view finds the picture already shown
    loadPicture(copy("Below"));
    expect(copy("Below")).toBeVisible();
    expect(faded).toHaveLength(2);

    rerender(<></>);
    rerender(copies("Cast", "Crew"));
    for (const image of screen.getAllByRole("img")) {
      expect(image).toBeVisible();
      loadPicture(image);
    }
    expect(faded).toHaveLength(2);
  });

  it("shows a picture at once again when its page left in the middle of its fade", () => {
    const src = address("w185", "left-early");
    const { faded } = watchFades();
    const { rerender } = render(<TmdbPicture src={src} alt="A poster" />);
    loadPicture(poster());
    rerender(<></>);
    rerender(<TmdbPicture src={src} alt="A poster" />);
    expect(poster()).toBeVisible();
    loadPicture(poster());
    expect(faded).toEqual([src]);
  });

  it("remembers each size a window that changes has the browser pick", async () => {
    const small = address("w1280", "resized");
    const large = address("original", "resized");
    const { faded } = watchFades();
    const still = (
      <TmdbPicture
        src={small}
        sources={[{ media: "(min-width: 80rem)", srcSet: large }]}
        alt="A poster"
      />
    );
    const { rerender } = render(still);
    loadPicture(poster(), small);
    loadPicture(poster(), large);
    expect(faded).toEqual([small]);

    rerender(<></>);
    rerender(still);
    loadPicture(poster(), large);
    await Promise.resolve();
    expect(poster()).toBeVisible();
    expect(faded).toEqual([small]);
  });

  it("keeps the smaller copy until a larger one shown before has loaded again", async () => {
    const small = address("w342", "dropped");
    const large = address("w500", "dropped");
    const film = (
      <TmdbPicture
        src={small}
        sources={[{ media: "(min-resolution: 2dppx)", srcSet: large }]}
        alt="A poster"
        keepPrevious
        initialPreviousSrc={small}
        fallback={<span>Poster unavailable</span>}
        boxProps={boxLabel}
      />
    );
    const { rerender } = render(<TmdbPicture src={small} alt="A poster" />);
    loadPicture(poster());
    rerender(film);
    loadPicture(poster(), large);
    rerender(<></>);

    rerender(film);
    const larger = poster();
    const smaller = within(posterBox()).getByAltText("");
    // the browser has picked the larger copy, and let go of what it had downloaded
    Object.defineProperty(larger, "currentSrc", { value: large });
    await act(() => Promise.resolve());
    expect(smaller).toBeVisible();
    fireEvent.error(larger);
    expect(poster()).toBe(smaller);
    expect(smaller).toBeVisible();
    expect(screen.queryByText("Poster unavailable")).not.toBeInTheDocument();
  });
});
