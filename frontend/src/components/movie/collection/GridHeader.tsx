/**
 * GridHeader - Header section for movie grids
 *
 * displays a consistent header above movie grids with configurable content:
 * - optional title (left-aligned, PageHeader styling without underline)
 * - results count text
 * - optional pagination controls
 * - bottom border separator
 *
 * layout behavior:
 * - title + results (no controls): title left, results right
 * - results + controls (no title): results left, controls right
 * - results only: results right-aligned
 *
 * used by VirtualizedMovieGrid (with title) and SequentialMovieGrid
 * (with pagination controls)
 */

import { Box, Heading, Text, type SystemStyleObject } from "@chakra-ui/react";
import type { ReactNode } from "react";
import { pageMotion } from "@/theme/page-motion";

/** shared text styles for result count display */
const resultTextStyles = {
  fontSize: "sm",
  fontFamily: "body",
  color: "on-muted",
  fontWeight: "medium",
  lineHeight: "1",
  mb: -1, // nudge toward border separator
  transition: `opacity ${pageMotion.pageFade.duration}ms ${pageMotion.pageFade.easing}`,
  _motionReduce: { transition: "none" },
} satisfies SystemStyleObject;

export interface GridHeaderProps {
  children?: ReactNode;
  /** optional page title to display on the left */
  title?: string;
  /** results count text to display (e.g., "Showing 40 of 500 results") */
  resultText: string;
  /** optional pagination controls to render on the right side */
  paginationControls?: ReactNode;
  /** whether result count and pagination are visible; the title stays present */
  visible?: boolean;
}

/**
 * grid header with optional title, results count, and pagination controls
 *
 * @example
 * ```tsx
 * // Virtualized infinite scroll (with title)
 * <GridHeader
 *   title="Browse"
 *   resultText="Showing 40 results"
 *   visible={hasResults}
 * />
 *
 *
 * // Sequential pagination (with controls)
 * <GridHeader
 *   resultText="Showing 1-20 of 500 results"
 *   paginationControls={<SequentialPaginationCtrl {...props} />}
 *   visible={hasResults}
 * />
 * ```
 */
export function GridHeader({
  title,
  children,
  resultText,
  paginationControls,
  visible = true,
}: GridHeaderProps) {
  const hasTitle = !!title;
  const hasControls = !!paginationControls;

  // layout logic:
  // - title present: title left, results right (space-between)
  // - controls present (no title): results left, controls right (space-between)
  // - neither: results right-aligned (flex-end)
  const useSpaceBetween = hasTitle || hasControls;

  return (
    <Box
      display="flex"
      justifyContent={useSpaceBetween ? "space-between" : "flex-end"}
      alignItems="flex-end"
      mt={hasTitle ? 6 : 0}
      mb={6}
      flexWrap="wrap"
      gap={2}
      minHeight="40px"
      paddingBottom={4}
      borderBottom="1px solid"
      borderBottomColor="border-subtle-00"
    >
      {/* left side: title (when present) or Results (when controls present) */}
      {hasTitle ? (
        <Heading
          as="h1"
          fontSize="3xl"
          fontWeight="normal"
          fontStyle="italic"
          fontFamily="heading"
          color="foreground"
          lineHeight="1"
          // a search's own words can hold one too long for a phone
          maxW="full"
          overflowWrap="break-word"
          mb={-2} // nudge toward border separator
        >
          {title}
        </Heading>
      ) : hasControls ? (
        <Text
          {...resultTextStyles}
          minWidth="150px"
          opacity={visible ? 1 : 0}
          pointerEvents={visible ? "auto" : "none"}
        >
          {resultText}
        </Text>
      ) : null}

      {/* right side: results (when title present) or Controls (when present) or Results (alone) */}
      {hasTitle ? (
        <Text
          {...resultTextStyles}
          opacity={visible ? 1 : 0}
          pointerEvents={visible ? "auto" : "none"}
        >
          {resultText}
        </Text>
      ) : hasControls ? (
        <Box
          minWidth="200px"
          display="flex"
          justifyContent="flex-end"
          opacity={visible ? 1 : 0}
          pointerEvents={visible ? "auto" : "none"}
        >
          {paginationControls}
        </Box>
      ) : (
        <Text
          {...resultTextStyles}
          minWidth="150px"
          textAlign="right"
          opacity={visible ? 1 : 0}
          pointerEvents={visible ? "auto" : "none"}
        >
          {resultText}
        </Text>
      )}
      {children}
    </Box>
  );
}
