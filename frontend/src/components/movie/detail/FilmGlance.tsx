import { Fragment } from "react";
import { Box, Text } from "@chakra-ui/react";
import type { FilmCredits } from "./filmCredits";
import { PersonLink } from "./PersonLink";

// part of a name and its mark: the least a shortened name keeps in view
const NAME_MIN_WIDTH = "calc(3ch + {sizes.3.5} + {spacing.1.5})";

interface FilmGlanceProps {
  credits: FilmCredits;
  wide: boolean;
}

export function FilmGlance({ credits, wide }: FilmGlanceProps) {
  const { directors, writers, stars } = credits;

  if (!wide) {
    if (!directors.people.length) return null;
    return (
      <Text overflowWrap="anywhere">
        Directed by{" "}
        {directors.people.map((person, index) => (
          <Fragment key={person.id}>
            {index > 0 && ", "}
            <PersonLink person={person} display="inline" />
          </Fragment>
        ))}
        {directors.more > 0 && ` +${directors.more}`}
      </Text>
    );
  }

  const groups = [
    { label: "Director", ...directors },
    { label: "Writer", ...writers },
    { label: "Star", people: stars, more: 0 },
  ].filter(({ people }) => people.length > 0);
  if (!groups.length) return null;

  // each group's column starts at what its label and the least of each name need, and grows to its whole names in
  // equal steps, so only a group too long for its share is shortened and the row never outgrows its column
  const columns = groups
    .map(({ people, more }) => {
      const names = `${people.length} * ${NAME_MIN_WIDTH} + ${people.length - 1} * 1ch`;
      const count = more > 0 ? " + 3ch" : "";
      return `minmax(max(9ch, calc(${names}${count})), max-content)`;
    })
    .join(" ");

  return (
    <Box as="dl" display="grid" gridTemplateColumns={columns} columnGap="10">
      {groups.map(({ label, people, more }) => (
        <Box key={label} minW={0}>
          <Text as="dt" color="on-muted" textStyle="sm">
            {people.length + more === 1 ? label : `${label}s`}
          </Text>
          <Box as="dd" display="flex" minW={0} whiteSpace="nowrap">
            {people.map((person, index) => (
              <Fragment key={person.id}>
                {index > 0 && (
                  <Box as="span" flexShrink={0} whiteSpace="pre">
                    {", "}
                  </Box>
                )}
                <PersonLink
                  person={person}
                  minW={NAME_MIN_WIDTH}
                  css={{
                    "& > span": {
                      display: "flex",
                      minWidth: 0,
                      alignItems: "baseline",
                      "& > svg": { flexShrink: 0 },
                      "& > span:last-child": { flexBasis: 0 },
                    },
                  }}
                >
                  <Box as="span" truncate>
                    {person.name}
                  </Box>
                </PersonLink>
              </Fragment>
            ))}
            {more > 0 && (
              <Box as="span" flexShrink={0} whiteSpace="pre">
                {` +${more}`}
              </Box>
            )}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
