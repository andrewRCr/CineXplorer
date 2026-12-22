import { useState } from "react";
import { Box, Grid, Heading, Image, Stack, Text } from "@chakra-ui/react";
import { calendarDate } from "@/components/movie/library/calendarDate";
import { getInitials } from "@/lib/getInitials";
import type { PersonDetail } from "@/types/movie";
import { personRoleNames } from "./personRoleNames";

const dateOptions = {
  month: "long",
  day: "numeric",
  year: "numeric",
} satisfies Intl.DateTimeFormatOptions;

export function PersonHeader({ person }: { person: PersonDetail }) {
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
    >
      {portrait ? (
        <Image
          w={{ base: "124px", md: "200px" }}
          aspectRatio="2 / 3"
          borderRadius="md"
          objectFit="cover"
          objectPosition="50% 20%"
          src={`https://image.tmdb.org/t/p/h632${path}`}
          alt={`Photo of ${name}`}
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
      </Stack>
    </Grid>
  );
}
