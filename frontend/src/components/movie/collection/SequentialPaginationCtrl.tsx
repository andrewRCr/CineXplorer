/**
 * SequentialPaginationCtrl - simple prev/next pagination without page numbers
 *
 * a minimal pagination control for sequential navigation through results.
 * used as alternative to infinite scroll for A/B comparison testing.
 *
 * features:
 * - simple prev/next buttons only (no random access)
 * - loading state support
 * - accessible with aria-labels and keyboard navigation.
 */

import { Box, ButtonGroup, IconButton } from "@chakra-ui/react";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import { memo, useCallback } from "react";

export interface SequentialPaginationCtrlProps {
  /** whether there are previous results available */
  hasPrev: boolean;
  /** whether there are more results available */
  hasNext: boolean;
  /** callback when prev button is clicked */
  onPrev: () => void;
  /** callback when next button is clicked */
  onNext: () => void;
  /** whether data is currently loading (disables both buttons) */
  isLoading?: boolean;
}

/**
 * sequential pagination control with prev/next buttons
 *
 * @example
 * ```tsx
 * <SequentialPaginationCtrl
 *   hasPrev={currentPage > 1}
 *   hasNext={hasNextPage}
 *   onPrev={() => setPage(p => p - 1)}
 *   onNext={() => setPage(p => p + 1)}
 *   isLoading={isFetching}
 * />
 * ```
 */
export const SequentialPaginationCtrl = memo(function SequentialPaginationCtrl({
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  isLoading = false,
}: SequentialPaginationCtrlProps) {
  const handlePrev = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (hasPrev && !isLoading) {
        onPrev();
      }
    },
    [hasPrev, isLoading, onPrev],
  );

  const handleNext = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (hasNext && !isLoading) {
        onNext();
      }
    },
    [hasNext, isLoading, onNext],
  );

  const isPrevDisabled = !hasPrev || isLoading;
  const isNextDisabled = !hasNext || isLoading;

  return (
    <Box
      as="nav"
      aria-label="Pagination"
      data-testid="sequential-pagination-ctrl"
    >
      <ButtonGroup variant="ghost" size="sm">
        <IconButton
          aria-label="Previous page"
          color="foreground"
          borderColor="button-outline"
          disabled={isPrevDisabled}
          onClick={handlePrev}
        >
          <LuChevronLeft data-testid="previous-page-icon" />
        </IconButton>

        <IconButton
          aria-label="Next page"
          color="foreground"
          borderColor="button-outline"
          disabled={isNextDisabled}
          onClick={handleNext}
        >
          <LuChevronRight data-testid="next-page-icon" />
        </IconButton>
      </ButtonGroup>
    </Box>
  );
});
