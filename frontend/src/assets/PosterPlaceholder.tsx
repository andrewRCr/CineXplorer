import { useLayoutEffect, useRef } from "react";
import { chakra, type HTMLChakraProps } from "@chakra-ui/react";

type PosterPlaceholderProps = HTMLChakraProps<"svg"> & { title?: string };

// the title takes the largest of these sizes at which it fits the poster
const TITLE_SIZES = ["5xl", "4xl", "3xl", "2xl", "xl"];

function PlaceholderTitle({ title }: { title: string }) {
  const label = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = label.current;
    if (!element) return;
    const fits = () => element.scrollHeight <= element.clientHeight;
    const fit = () => {
      for (const size of TITLE_SIZES) {
        element.style.fontSize = `var(--chakra-font-sizes-${size})`;
        if (fits()) return;
      }
      // text set larger in the browser can leave a long title too big at every size, so it shrinks on until it fits
      let pixels = parseFloat(getComputedStyle(element).fontSize);
      while (!fits() && pixels > 1) {
        pixels *= 0.9;
        element.style.fontSize = `${pixels}px`;
      }
    };
    fit();
    document.fonts?.addEventListener("loadingdone", fit);
    return () => document.fonts?.removeEventListener("loadingdone", fit);
  }, [title]);
  return (
    <chakra.div
      ref={label}
      height="100%"
      display="grid"
      placeItems="center"
      paddingInline="8"
      // the band above the title clears the controls in a card's top corners, 34px deep, on the narrowest card; the
      // same band below keeps the title centered
      paddingBlock="32"
      textAlign="center"
      whiteSpace="normal"
      overflowWrap="anywhere"
    >
      {title}
    </chakra.div>
  );
}

const PosterPlaceholder = ({ title, ...props }: PosterPlaceholderProps) => (
  <chakra.svg
    xmlns="http://www.w3.org/2000/svg"
    width="500"
    height="750"
    viewBox="0 0 500 750"
    role="img"
    aria-label={title}
    bg="badge"
    color="on-badge"
    fontFamily="body"
    fontSize="5xl"
    {...props}
  >
    {title ? (
      <foreignObject width="100%" height="100%">
        <PlaceholderTitle title={title} />
      </foreignObject>
    ) : (
      <text fill="currentColor" textAnchor="middle">
        <tspan x="250" y="360">
          No
        </tspan>
        <tspan x="250" y="420">
          Image
        </tspan>
      </text>
    )}
  </chakra.svg>
);

export default PosterPlaceholder;
