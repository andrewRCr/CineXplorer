import { Fragment, type ReactElement } from "react";
import {
  Box,
  Button,
  CheckboxCard,
  Flex,
  Grid,
  Text,
  defineStyle,
  type SystemStyleObject,
} from "@chakra-ui/react";
import {
  certificationOptions,
  genreOptions,
  languageOptions,
} from "@/constants/browseOptions";
import {
  markOffFill,
  markOffHoverFill,
  markOnFill,
} from "@/theme/color/mark-fills";
import { onTouch, pressArea, pressRoom } from "@/theme/touch-target";
import type { BrowseParams, BrowseParamsChange } from "@/types/browseTypes";
import {
  filterLabels,
  isPicked,
  pressPick,
  quickPicks,
  type FilterName,
} from "@/utilities/filterValues";
import RangeMenu from "./RangeMenu";

interface FilterChoicesProps {
  filter: FilterName;
  browseParams: BrowseParams;
  /** a press that depends on what is on works from the latest asked for, since a slow page draws a press late */
  onChange: (change: BrowseParamsChange) => void;
  layout: "room" | "grid";
}

const gap = "0.375rem";
const touchGap = "0.5rem";
const touchHeight = "2.5rem";
export const filterChoiceInset = "max(4px, 0.25rem)";
const touchRowGap = `max(${touchGap}, 48px - ${touchHeight})`;

// one pitch per column, less the last gap, plus room for the focus outline
const touchWidth = (count: number) =>
  `calc(${count * 48}px - ${touchGap} + 2 * ${filterChoiceInset})`;
const columns = (count: number) => `repeat(${count}, minmax(0, 1fr))`;

const fixedColumns: Record<FilterName, number> = {
  genre: 5,
  year: 8,
  rating: 5,
  certification: 6,
  language: 6,
};

const roomColumns: Record<FilterName, number> = {
  genre: 1,
  year: 2,
  rating: 5,
  certification: 3,
  language: 2,
};

function roomAt(width: string, count: number) {
  const styles: SystemStyleObject = { gridTemplateColumns: columns(count) };
  return {
    [`@container (min-width: ${width})`]: {
      "@media (hover: hover)": { lg: styles },
      ...onTouch({
        [`@container (min-width: ${touchWidth(count)})`]: styles,
      }),
    },
  };
}

const widerRoom: Record<FilterName, SystemStyleObject> = {
  genre: { ...roomAt("15rem", 2), ...roomAt("22.375rem", 3) },
  year: roomAt("14rem", 4),
  rating: {},
  certification: roomAt("20.5rem", 6),
  language: roomAt("17.125rem", 3),
};

// as tall as its column needs, so two words take a second line where a visitor's own text spacing leaves no room
const choiceSize = defineStyle({
  h: "auto",
  minH: "8",
  minW: "0",
  px: "0.0625rem",
  fontSize: "sm",
  textAlign: "center",
  whiteSpace: "normal",
  scrollMargin: "4px",
  ...onTouch({ minH: touchHeight }),
});

// the browser's own word for keyboard focus. the library's `focusVisibleRing` also takes a tap for it in Safari
const checkboxRing = defineStyle({
  "&:has(input:focus-visible)": {
    outlineWidth: "2px",
    outlineOffset: "2px",
    outlineStyle: "solid",
    outlineColor: "ring",
  },
});

// the words From and To take the width they need, and their menus share the rest evenly
const wordsBeside = defineStyle({
  gridAutoFlow: "row",
  gridTemplateRows: "auto",
  gridTemplateColumns: "auto minmax(0, 1fr) auto minmax(0, 1fr)",
});

function Choice({
  label,
  selected,
  onPress,
  checkbox = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  checkbox?: boolean;
}) {
  return checkbox ? (
    <CheckboxCard.Root
      unstyled
      checked={selected}
      display="flex"
      alignItems="center"
      justifyContent="center"
      borderRadius="md"
      borderWidth="1px"
      borderColor={selected ? "imdb-gold" : "transparent"}
      bg={selected ? markOnFill : markOffFill}
      color="foreground"
      fontWeight="medium"
      cursor="pointer"
      userSelect="none"
      _hover={{ bg: selected ? markOnFill : markOffHoverFill }}
      css={[choiceSize, pressArea(), checkboxRing]}
    >
      {/* the library's own change is left out: it compares with what is drawn, so a quick second press is lost */}
      <CheckboxCard.HiddenInput
        onClick={onPress}
        // let keyboard scrolling bring the card and its outline into view with the input
        style={{
          inset: 0,
          width: "100%",
          height: "100%",
          margin: 0,
          scrollMargin: "5px",
        }}
      />
      <CheckboxCard.Label>{label}</CheckboxCard.Label>
    </CheckboxCard.Root>
  ) : (
    <Button
      type="button"
      size="xs"
      variant="subtle"
      selected={selected}
      aria-pressed={selected}
      onClick={onPress}
      transitionProperty="background-color, border-color"
      css={[choiceSize, pressArea()]}
    >
      {label}
    </Button>
  );
}

function toggle<T>(values: T[], value: T): T[] {
  return values.includes(value)
    ? values.filter((entry) => entry !== value)
    : [...values, value];
}

export default function FilterChoices({
  filter,
  browseParams,
  onChange,
  layout,
}: FilterChoicesProps) {
  const { genres, certifications, language } = browseParams;
  const count = layout === "grid" ? fixedColumns[filter] : roomColumns[filter];
  const fromKey = filter === "year" ? "minYear" : "minRating";
  const toKey = filter === "year" ? "maxYear" : "maxRating";
  const from = browseParams[fromKey];
  const to = browseParams[toKey];

  let choices: ReactElement[];
  switch (filter) {
    case "genre":
      choices = genreOptions.map(({ label, value }) => (
        <Choice
          key={value}
          label={label}
          checkbox={value !== ""}
          selected={value ? genres.includes(Number(value)) : !genres.length}
          onPress={() =>
            onChange((latest) => ({
              ...latest,
              genres: value ? toggle(latest.genres, Number(value)) : [],
            }))
          }
        />
      ));
      break;
    case "certification":
      choices = certificationOptions.map(({ label, value }) => (
        <Choice
          key={value}
          label={label}
          checkbox
          selected={certifications.includes(value)}
          onPress={() =>
            onChange((latest) => ({
              ...latest,
              certifications: toggle(latest.certifications, value),
            }))
          }
        />
      ));
      break;
    case "language":
      choices = languageOptions.map(({ label, value }) => (
        <Choice
          key={value}
          label={label}
          selected={language === value}
          onPress={() => onChange({ language: value })}
        />
      ));
      break;
    case "year":
    case "rating":
      choices = quickPicks(filter).map((pick) => (
        <Choice
          key={pick.label}
          label={pick.label}
          selected={isPicked(pick, browseParams)}
          onPress={() =>
            onChange((latest) => ({ ...latest, ...pressPick(pick, latest) }))
          }
        />
      ));
      break;
  }

  return (
    <Box
      role="group"
      aria-label={filterLabels[filter]}
      containerType="inline-size"
      css={onTouch({ minW: touchWidth(count) })}
    >
      <Flex
        direction="column"
        gap={gap}
        px={filterChoiceInset}
        py="4px"
        css={onTouch({
          gap: touchRowGap,
          py: `max(4px, ${pressRoom(touchHeight)})`,
        })}
      >
        <Grid
          gap={gap}
          templateColumns={
            layout === "grid"
              ? `repeat(${count}, minmax(min-content, 1fr))`
              : columns(count)
          }
          css={[
            layout === "room" ? widerRoom[filter] : undefined,
            onTouch({ columnGap: touchGap, rowGap: touchRowGap }),
          ]}
        >
          {choices}
        </Grid>
        {(filter === "year" || filter === "rating") && (
          <Grid
            autoFlow="column"
            templateRows="auto auto"
            templateColumns={columns(2)}
            alignItems="center"
            gap={gap}
            css={[
              layout === "grid"
                ? wordsBeside
                : { "@container (min-width: 16rem)": wordsBeside },
              onTouch({ gap: touchGap }),
            ]}
          >
            {(["from", "to"] as const).map((end) => (
              <Fragment key={end}>
                <Text aria-hidden="true" color="on-muted" fontSize="sm">
                  {end === "from" ? "From" : "To"}
                </Text>
                <RangeMenu
                  filter={filter}
                  end={end}
                  value={end === "from" ? from : to}
                  other={end === "from" ? to : from}
                  onChange={(next) =>
                    onChange({ [end === "from" ? fromKey : toKey]: next })
                  }
                />
              </Fragment>
            ))}
          </Grid>
        )}
        {filter === "certification" && certifications.includes("NC-17") && (
          <Text
            color="on-muted"
            fontSize="xs"
            fontStyle="italic"
            textAlign="center"
          >
            May include uncut/alternate re-releases
          </Text>
        )}
      </Flex>
    </Box>
  );
}
