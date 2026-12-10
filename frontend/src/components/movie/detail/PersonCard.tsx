import { useState } from "react";
import { Box, Image, Stack, Text } from "@chakra-ui/react";
import type { FilmCredits, Person } from "./filmCredits";
import { PersonLink } from "./PersonLink";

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

function getInitials(name: string) {
  const [first = "", ...otherWords] = name.trim().split(/\s+/);
  const last = otherWords.at(-1) ?? "";
  return [first, last]
    .map((word) => Array.from(word)[0] ?? "")
    .join("")
    .toUpperCase();
}

export function PersonCard({ person, detail }: PersonCardProps) {
  const [failedProfilePath, setFailedProfilePath] = useState<string | null>(
    null,
  );
  const { name, profilePath } = person;
  const detailText = detail?.trim();

  return (
    <Stack gap="1" textAlign="center">
      <PersonLink
        person={person}
        display="block"
        overflowWrap="anywhere"
        fontSize="sm"
        fontWeight="semibold"
      >
        {profilePath && profilePath !== failedProfilePath ? (
          <Image
            {...portraitStyle}
            display="block"
            src={`https://image.tmdb.org/t/p/w185${profilePath}`}
            objectFit="cover"
            alt=""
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
        {name}
      </PersonLink>
      {detailText && (
        <Text
          color="on-muted"
          fontSize="sm"
          overflowWrap="anywhere"
          lineClamp={"groups" in person ? undefined : 2}
        >
          {detailText}
        </Text>
      )}
    </Stack>
  );
}
