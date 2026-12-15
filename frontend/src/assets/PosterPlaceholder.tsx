import { chakra, type HTMLChakraProps } from "@chakra-ui/react";

type PosterPlaceholderProps = HTMLChakraProps<"svg"> & { title?: string };

// a title past this many characters takes the smaller size, at which a mixed-case title as long as one can be stored,
// 255 characters, still fits
const LONG_TITLE = 130;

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
    fontSize={title && title.length > LONG_TITLE ? "4xl" : "5xl"}
    {...props}
  >
    {title ? (
      <foreignObject width="100%" height="100%">
        <chakra.div
          height="100%"
          display="grid"
          placeItems="center"
          paddingInline="8"
          textAlign="center"
          whiteSpace="normal"
          overflowWrap="anywhere"
        >
          {title}
        </chakra.div>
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
