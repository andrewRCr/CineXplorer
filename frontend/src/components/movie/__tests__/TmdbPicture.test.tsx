import { StrictMode, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@tests/helpers/test-renderer";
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
});
