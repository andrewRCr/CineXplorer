import { useId, useState } from "react";
import { Box, Stack, Text } from "@chakra-ui/react";
import { TmdbPicture } from "@/components/movie/TmdbPicture";
import { getInitials } from "@/lib/getInitials";
import type { FilmCredits, Person } from "./filmCredits";
import { PersonName } from "./PersonName";

interface PersonCardProps {
  person: Person | FilmCredits["cast"][number] | FilmCredits["crew"][number];
  detail?: string | null;
}

const portraitStyle = {
  boxSize: { base: "80px", md: "96px" },
  borderRadius: "full",
  mx: "auto",
  mb: "1",
};

/** where a narrow card breaks the one job too long for it: a soft hyphen shows only at a line's end */
function hyphenated(jobs: string) {
  return jobs.replace("Cinematography", "Cinematog\u00adraphy");
}

export function PersonCard({ person, detail }: PersonCardProps) {
  const [failedProfilePath, setFailedProfilePath] = useState<string | null>(
    null,
  );
  const detailId = useId();
  const { name, profilePath } = person;
  const detailText = detail?.trim();
  const isCrew = "groups" in person;

  return (
    <PersonName
      person={person}
      aria-describedby={detailText ? detailId : undefined}
      display="block"
      h="full"
      borderRadius="md"
      scrollMarginInline="1"
      textDecoration="none"
      _hover={{ color: "inherit", textDecoration: "none" }}
      _focus={{ outline: "none" }}
      _focusVisible={{
        outline: "2px solid",
        outlineColor: "ring",
        outlineOffset: "2px",
      }}
      css={{
        "&:is(:hover, :focus-visible) [data-person-name]": {
          textDecoration: "underline",
        },
      }}
    >
      <Stack gap="1" textAlign="center">
        <Box overflowWrap="anywhere" fontSize="sm" fontWeight="semibold">
          {profilePath && profilePath !== failedProfilePath ? (
            <TmdbPicture
              src={`https://image.tmdb.org/t/p/w185${profilePath}`}
              alt=""
              boxProps={portraitStyle}
              onError={() => setFailedProfilePath(profilePath)}
            />
          ) : (
            <Box
              {...portraitStyle}
              as="span"
              display="flex"
              alignItems="center"
              justifyContent="center"
              bg="badge"
              color="on-badge"
              fontSize="2xl"
              aria-hidden="true"
            >
              {getInitials(name)}
            </Box>
          )}
          <Box as="span" data-person-name display="block">
            {name}
          </Box>
        </Box>
        {detailText && (
          <Text
            id={detailId}
            aria-hidden="true"
            color="on-muted"
            fontSize="sm"
            overflowWrap="anywhere"
            lineClamp={isCrew ? undefined : 2}
          >
            {isCrew ? hyphenated(detailText) : detailText}
          </Text>
        )}
      </Stack>
    </PersonName>
  );
}
