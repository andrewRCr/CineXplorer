import { Stack, Text } from "@chakra-ui/react";
import { CollapsibleText } from "@/components/core/CollapsibleText";
import type { MovieDetail } from "@/types/movie";

interface FilmOverviewProps {
  tagline: MovieDetail["tagline"];
  overview: MovieDetail["overview"];
}

export function FilmOverview({ tagline, overview }: FilmOverviewProps) {
  if (!tagline && !overview) return null;

  return (
    <Stack gap="2" align="start">
      {tagline && (
        <Text color="on-muted" fontStyle="italic" overflowWrap="anywhere">
          {tagline}
        </Text>
      )}
      {overview && <CollapsibleText text={overview} />}
    </Stack>
  );
}
