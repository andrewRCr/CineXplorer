/**
 * empty state display for movie grid components.
 *
 * shows message when no movies match the current filters.
 */

import { Text, Box } from "@chakra-ui/react";

/**
 * GridEmptyState
 *
 * displays a message indicating no results were found.
 * used by all movie grid components for consistent empty state UX.
 */
export const GridEmptyState = () => {
  return (
    <Box textAlign="center" py={12}>
      <Text fontSize="lg" color="on-muted" mb={0}>
        No films match your filters.
      </Text>
      <Text fontSize="sm" color="on-muted">
        Try fewer or different filters.
      </Text>
    </Box>
  );
};
