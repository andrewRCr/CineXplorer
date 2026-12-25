/**
 * error state display for movie grid components.
 *
 * says the films couldn't load, with a button that tries again.
 */

import { Text, Button, Box } from "@chakra-ui/react";
import { pressArea, pressRoom } from "@/theme/touch-target";

interface GridErrorStateProps {
  /** callback to retry the failed request (optional for display-only errors) */
  onRetry?: () => void;
}

/**
 * GridErrorState
 *
 * displays an error message with a retry button.
 * used by all movie grid components for consistent error UX.
 */
export const GridErrorState = ({ onRetry }: GridErrorStateProps) => {
  return (
    <Box textAlign="center" mb={4} p={4} bg="layer-01" borderRadius="md">
      <Text
        color="destructive"
        mb={`max({spacing.2}, ${pressRoom("{sizes.9}")})`}
      >
        Couldn't load these films.
      </Text>
      {onRetry && (
        <Button size="sm" css={pressArea()} onClick={onRetry}>
          Try again
        </Button>
      )}
    </Box>
  );
};
