import { Fragment, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Box, Stack, Text } from "@chakra-ui/react";
import { BackStepPlace } from "@/components/navigation/useBackStepLink";
import type { FilmCredits, Person } from "./filmCredits";
import { PersonName } from "./PersonName";

interface CreditLineProps {
  label: string;
  people: Person[];
  more?: number;
  fitNames: boolean;
}

function CreditLine({ label, people, more, fitNames }: CreditLineProps) {
  const lineRef = useRef<HTMLParagraphElement>(null);
  const credits = useMemo(
    () => ({ label, people, more }),
    [label, people, more],
  );
  const [fit, setFit] = useState<{
    credits: typeof credits;
    shown: number;
    wrap: boolean;
  }>();
  const currentFit = fitNames && fit?.credits === credits ? fit : undefined;
  const shown = currentFit?.shown ?? people.length;
  const wrap = currentFit?.wrap ?? false;

  useLayoutEffect(() => {
    const line = lineRef.current;
    if (!fitNames || !line || typeof ResizeObserver === "undefined") return;

    const restart = () =>
      setFit({ credits, shown: credits.people.length, wrap: false });
    let width = line.getBoundingClientRect().width;
    const observer = new ResizeObserver(() => {
      const nextWidth = line.getBoundingClientRect().width;
      // dropping a name can change the height without changing the space available
      if (nextWidth === width) return;
      width = nextWidth;
      restart();
    });
    observer.observe(line);
    const fonts = document.fonts;
    fonts?.addEventListener("loadingdone", restart);
    return () => {
      observer.disconnect();
      fonts?.removeEventListener("loadingdone", restart);
    };
  }, [credits, fitNames]);

  useLayoutEffect(() => {
    const line = lineRef.current;
    if (!fitNames || wrap || !line || line.scrollWidth <= line.clientWidth)
      return;

    // remeasure after removing a name because the count can also change width
    const fitNext = () =>
      setFit({ credits, shown: Math.max(1, shown - 1), wrap: shown === 1 });
    fitNext();
  }, [credits, fitNames, fit, shown, wrap]);

  const count = more === undefined ? 0 : more + people.length - shown;
  return (
    <Text
      ref={lineRef}
      minW={0}
      whiteSpace={fitNames && !wrap ? "nowrap" : "normal"}
      overflowWrap="anywhere"
    >
      <Box as="span" color="on-muted">
        {label}
      </Box>{" "}
      {people.slice(0, shown).map((person, index) => (
        <Fragment key={person.id}>
          {index > 0 && " "}
          <Box
            as="span"
            display={fitNames ? "inline" : "inline-block"}
            maxW="full"
          >
            <PersonName person={person} display="inline" fontWeight="medium" />
            {index < shown - 1 && ","}
          </Box>
        </Fragment>
      ))}
      {count > 0 && <Box as="span" color="on-muted">{` +${count}`}</Box>}
    </Text>
  );
}

interface FilmCreditLineProps {
  directors: FilmCredits["directors"];
  merged: boolean;
  fitNames: boolean;
}

export function FilmCreditLine({
  directors,
  merged,
  fitNames,
}: FilmCreditLineProps) {
  if (!directors.people.length) return null;
  return (
    <BackStepPlace value="directors">
      <CreditLine
        label={merged ? "Written and directed by" : "Directed by"}
        {...directors}
        fitNames={fitNames}
      />
    </BackStepPlace>
  );
}

interface FilmCreditsBandProps {
  writers: FilmCredits["writers"];
  stars: FilmCredits["stars"];
  merged: boolean;
}

export function FilmCreditsBand({
  writers,
  stars,
  merged,
}: FilmCreditsBandProps) {
  const showWriters = !merged && writers.people.length > 0;
  if (!showWriters && !stars.length) return null;
  return (
    <Stack
      as="section"
      aria-label="Film credits"
      borderBlockWidth="1px"
      borderColor="border-subtle-01"
      py="3.5"
      gap="1.5"
    >
      {showWriters && (
        <BackStepPlace value="writers">
          <CreditLine label="Written by" {...writers} fitNames />
        </BackStepPlace>
      )}
      {stars.length > 0 && (
        <BackStepPlace value="stars">
          <CreditLine label="Starring" people={stars} fitNames />
        </BackStepPlace>
      )}
    </Stack>
  );
}
