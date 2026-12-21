/**
 * skeleton loading state for movie grid components.
 *
 * renders a grid of skeleton placeholders during initial data loading.
 */

import { Box, Skeleton } from "@chakra-ui/react";
import MovieCard from "@/components/movie/MovieCard";
import { cardLayout } from "@/components/movie/cardLayout";
import { useMeasuredWidth } from "./useMeasuredWidth";
import {
  GAP,
  ROW_GAP,
  SKELETON_COUNT,
  placeholderMovie,
} from "./gridConstants";

interface GridSkeletonLoaderProps {
  /** number of skeleton items to display. defaults to SKELETON_COUNT (20). */
  count?: number;
  /** whether to wrap in a grid container. set false if parent provides grid. */
  withContainer?: boolean;
}

/**
 * GridSkeletonLoader
 *
 * displays skeleton loading placeholders in a responsive grid.
 * used during initial data fetch to show expected content layout.
 */
export const GridSkeletonLoader = ({
  count = SKELETON_COUNT,
  withContainer = true,
}: GridSkeletonLoaderProps) => {
  const { ref: containerRef, width: containerWidth } =
    useMeasuredWidth<HTMLDivElement>(withContainer);
  const { count: columns, cardWidth } = cardLayout(containerWidth ?? 0, "grid");

  const skeletons = Array.from({ length: count }, (_, i) => (
    <Skeleton
      key={`skeleton-${i}`}
      borderRadius="md"
      overflow="hidden"
      bg="layer-02"
      data-testid={`skeleton-loader-${i}`}
    >
      <MovieCard movie={placeholderMovie} showControls={false} />
    </Skeleton>
  ));

  if (!withContainer) {
    return <>{skeletons}</>;
  }

  return (
    <Box
      ref={containerRef}
      display="grid"
      gridTemplateColumns={`repeat(${columns}, ${cardWidth}px)`}
      columnGap={`${GAP}px`}
      rowGap={`${ROW_GAP}px`}
      mb={6}
      justifyContent="start"
    >
      {skeletons}
    </Box>
  );
};
