import { useId, useLayoutEffect, useRef, useState } from "react";
import { Button, Stack, Text } from "@chakra-ui/react";
import { touchTarget } from "@/theme/touch-target";
import type { MovieDetail } from "@/types/movie";

const COLLAPSED_LINES = 4;

interface FilmOverviewProps {
  tagline: MovieDetail["tagline"];
  overview: MovieDetail["overview"];
}

export function FilmOverview({ tagline, overview }: FilmOverviewProps) {
  const textId = useId();
  const textRef = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const text = textRef.current;
    if (!text) return;

    const measure = () => {
      const lineHeight = parseFloat(getComputedStyle(text).lineHeight);
      // scrollHeight rounds to whole pixels, even when line height is fractional.
      setOverflows(
        text.scrollHeight > Math.round(COLLAPSED_LINES * lineHeight),
      );
    };
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(text);
    const fonts = document.fonts;
    fonts?.addEventListener("loadingdone", measure);
    return () => {
      observer.disconnect();
      fonts?.removeEventListener("loadingdone", measure);
    };
  }, [overview]);

  if (!tagline && !overview) return null;

  return (
    <Stack gap="2" align="start">
      {tagline && (
        <Text color="on-muted" fontStyle="italic" overflowWrap="anywhere">
          {tagline}
        </Text>
      )}
      {overview && (
        <>
          <Text
            id={textId}
            ref={textRef}
            w="full"
            lineHeight="moderate"
            lineClamp={expanded ? undefined : COLLAPSED_LINES}
          >
            {overview}
          </Text>
          {overflows && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              css={touchTarget}
              aria-expanded={expanded}
              aria-controls={textId}
              onClick={() => setExpanded((open) => !open)}
            >
              {expanded ? "Show less" : "Read more"}
            </Button>
          )}
        </>
      )}
    </Stack>
  );
}
