import { useState, type Ref } from "react";
import { Box, Grid, Heading, Stack, Text } from "@chakra-ui/react";
import { TmdbPicture } from "@/components/movie/TmdbPicture";
import type { CollapsibleTextHandle } from "@/components/core/CollapsibleText";
import { calendarDate } from "@/components/movie/library/calendarDate";
import { getInitials } from "@/lib/getInitials";
import type { PersonDetail } from "@/types/movie";
import { Biography } from "./Biography";
import { personRoleNames } from "./personRoleNames";

const dateOptions = {
  month: "long",
  day: "numeric",
  year: "numeric",
} satisfies Intl.DateTimeFormatOptions;

export function PersonHeader({
  person,
  biographyRef,
}: {
  person: PersonDetail;
  biographyRef?: Ref<CollapsibleTextHandle>;
}) {
  const [failedProfilePath, setFailedProfilePath] = useState<string | null>(
    null,
  );
  const {
    name,
    profile_path: path,
    roles,
    birthday,
    place_of_birth: place,
    deathday,
  } = person;
  const portrait = path && path !== failedProfilePath;
  const hasBiography = Boolean(person.biography.trim());
  const biography = (
    <Biography key={person.id} person={person} textRef={biographyRef} />
  );
  const born = [
    birthday && calendarDate(birthday, dateOptions),
    place?.trim() && `in ${place}`,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <Grid
      templateColumns="auto minmax(0, 1fr)"
      columnGap={{ base: "4", md: portrait ? "8" : "6" }}
      alignItems={portrait ? "start" : "center"}
      templateRows={portrait && hasBiography ? { md: "auto 1fr" } : undefined}
      rowGap={hasBiography ? "4" : undefined}
    >
      {portrait ? (
        <TmdbPicture
          src={`https://image.tmdb.org/t/p/h632${path}`}
          alt={`Photo of ${name}`}
          boxProps={{
            w: { base: "124px", md: "200px" },
            gridRow: hasBiography ? { md: "span 2" } : undefined,
            aspectRatio: "2 / 3",
            borderRadius: "md",
          }}
          imageProps={{ objectPosition: "50% 20%" }}
          onError={() => setFailedProfilePath(path)}
        />
      ) : (
        <Box
          aria-hidden="true"
          boxSize={{ base: "88px", md: "112px" }}
          borderRadius="full"
          display="grid"
          placeItems="center"
          bg="badge"
          color="on-badge"
          fontSize={{ base: "2xl", md: "3xl" }}
          fontWeight="semibold"
        >
          {getInitials(name)}
        </Box>
      )}
      <Stack gap="1" fontSize="sm" overflowWrap="anywhere">
        <Heading as="h1" size={{ base: "2xl", md: "4xl" }}>
          {name}
        </Heading>
        {roles.length > 0 && (
          <Text>{roles.map((role) => personRoleNames[role]).join(", ")}</Text>
        )}
        {born && <Text color="on-muted">Born {born}</Text>}
        {deathday && (
          <Text color="on-muted">
            Died {calendarDate(deathday, dateOptions)}
          </Text>
        )}
        {!hasBiography && biography}
      </Stack>
      {hasBiography && (
        <Box
          gridColumn={{ base: "1 / -1", md: portrait ? "2" : "1 / -1" }}
          gridRow="2"
          maxW={portrait ? "860px" : "980px"}
        >
          {biography}
        </Box>
      )}
    </Grid>
  );
}
