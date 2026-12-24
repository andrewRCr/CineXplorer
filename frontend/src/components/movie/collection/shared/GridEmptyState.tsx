/**
 * empty state display for movie grid components.
 *
 * says that no films match, and what to try next.
 */

import { Box, Button, Text } from "@chakra-ui/react";
import { useShell } from "@/components/layout/shell/useShell";
import { pressArea } from "@/theme/touch-target";

interface GridEmptyStateProps {
  /** the words of a search, on a page that shows one's results */
  searchedFor?: string;
}

/**
 * GridEmptyState
 *
 * a search names its words, with a button that puts them back in the top bar's search. any other grid speaks of its
 * filters. used by all movie grid components for consistent empty state UX.
 */
export const GridEmptyState = ({ searchedFor }: GridEmptyStateProps) => {
  const { searchFor } = useShell();
  const words = searchedFor?.trim();
  return (
    <Box textAlign="center" py={12}>
      <Text fontSize="lg" color="on-muted" mb={0} overflowWrap="anywhere">
        {words ? `No films match “${words}”.` : "No films match your filters."}
      </Text>
      <Text fontSize="sm" color="on-muted">
        {words
          ? "Check the spelling, or try fewer words."
          : "Try fewer or different filters."}
      </Text>
      {words && (
        <Button
          size="sm"
          mt={4}
          css={pressArea()}
          onClick={() => searchFor(words)}
        >
          Search again
        </Button>
      )}
    </Box>
  );
};
