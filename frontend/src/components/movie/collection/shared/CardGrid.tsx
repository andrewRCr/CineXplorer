import {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { Box } from "@chakra-ui/react";
import {
  observeWindowOffset,
  useWindowVirtualizer,
} from "@tanstack/react-virtual";
import MovieCard from "@/components/movie/MovieCard";
import { cardLayout } from "@/components/movie/cardLayout";
import { onPinnedPageMoved, pageScrollY } from "@/hooks/pageHold";
import type { MovieListItem } from "@/types/movie";
import { CARD_TEXT_HEIGHT, GAP, ROW_GAP } from "./gridConstants";
import { useMeasuredWidth } from "./useMeasuredWidth";

/** the grid's rows once its width is known, and the last one drawn */
export interface CardGridRows {
  rowCount: number;
  lastRowIndex: number | undefined;
}

export interface CardGridHandle {
  /** move a film's row, then call afterDraw once the row is drawn or the film leaves the grid */
  scrollToFilm(id: number, top: number, afterDraw?: () => void): boolean;
}

interface CardGridProps {
  ref?: Ref<CardGridHandle>;
  movies: readonly MovieListItem[];
  source?: string;
  query?: string;
  /** what to draw under each card, and its height in pixels, which every row makes room for */
  underCard?: { height: number; render: (movie: MovieListItem) => ReactNode };
  /** shown in the grid's place while its films load */
  loading?: ReactNode;
  /** how far down the page the rows start being drawn, for a return to a saved position */
  initialOffset?: number;
  /** called before paint, so a return can scroll to its place first; keep its identity stable */
  onRowsChange?: (rows: CardGridRows) => void;
}

/**
 * a grid of film cards on the page's own scroll that draws only the rows near the window. its container stays mounted
 * whatever it shows, so its width stays known.
 */
export function CardGrid({
  ref: handle,
  movies,
  source,
  query,
  underCard,
  loading,
  initialOffset,
  onRowsChange,
}: CardGridProps) {
  const { ref, width } = useMeasuredWidth<HTMLDivElement>();
  const [gridTop, setGridTop] = useState<number | null>(null);
  const scrollMargin = gridTop ?? 0;
  useLayoutEffect(() => {
    const grid = ref.current;
    if (!grid) return;
    const measure = () =>
      setGridTop(grid.getBoundingClientRect().top + pageScrollY());
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    // content above the grid can move it without resizing it
    observer.observe(document.body);
    return () => observer.disconnect();
  }, [ref]);

  const { count: columns, cardWidth } = cardLayout(width ?? 0, "grid");
  const rowCount = width === null ? 0 : Math.ceil(movies.length / columns);
  const rowHeight =
    cardWidth * 1.5 + CARD_TEXT_HEIGHT + (underCard?.height ?? 0);
  const virtualizer = useWindowVirtualizer({
    count: rowCount,
    estimateSize: () => rowHeight,
    gap: ROW_GAP,
    initialOffset: initialOffset ?? pageScrollY,
    observeElementOffset: (instance, changed) => {
      const stopScroll = observeWindowOffset(
        instance,
        (offset, isScrolling) => {
          const y = pageScrollY();
          // pinning the page scrolls the window to 0, which moves no film
          changed(y, isScrolling && y === offset);
        },
      );
      const stopPinnedMove = onPinnedPageMoved(() =>
        changed(pageScrollY(), false),
      );
      return () => {
        stopPinnedMove();
        stopScroll?.();
      };
    },
    scrollMargin,
  });

  // the virtualizer keeps the row heights it had until it is told to measure again
  useLayoutEffect(() => {
    virtualizer.measure();
  }, [rowHeight, virtualizer]);

  const rows = virtualizer.getVirtualItems();
  const drawRequest = useRef<{ id: number; afterDraw: () => void } | null>(
    null,
  );
  useImperativeHandle(
    handle,
    () => ({
      scrollToFilm(id, top, afterDraw) {
        drawRequest.current = null;
        if (width === null || gridTop === null || loading != null) return false;
        const index = movies.findIndex((film) => film.tmdb_id === id);
        if (index < 0) return false;

        const row = Math.floor(index / columns);
        window.scrollTo({
          top: gridTop + row * (rowHeight + ROW_GAP) - top,
          behavior: "instant",
        });
        if (afterDraw) {
          if (rows.some(({ index }) => index === row)) afterDraw();
          else drawRequest.current = { id, afterDraw };
        }
        return true;
      },
    }),
    [columns, gridTop, loading, movies, rowHeight, rows, width],
  );

  useLayoutEffect(() => {
    const request = drawRequest.current;
    if (!request) return;
    const index = movies.findIndex((film) => film.tmdb_id === request.id);
    if (
      index >= 0 &&
      !rows.some((row) => row.index === Math.floor(index / columns))
    )
      return;
    drawRequest.current = null;
    request.afterDraw();
  }, [columns, movies, rows]);

  const lastRowIndex = rows.at(-1)?.index;
  const measured = width !== null;
  useLayoutEffect(() => {
    if (measured) onRowsChange?.({ rowCount, lastRowIndex });
  }, [measured, rowCount, lastRowIndex, onRowsChange]);

  return (
    <Box ref={ref}>
      {loading ??
        (movies.length > 0 && (
          <Box
            position="relative"
            width="100%"
            height={`${virtualizer.getTotalSize()}px`}
          >
            {rows.map((row) => (
              <Box
                key={row.index}
                position="absolute"
                top={0}
                left={0}
                width="100%"
                transform={`translateY(${row.start - scrollMargin}px)`}
                display="grid"
                gridTemplateColumns={`repeat(${columns}, ${cardWidth}px)`}
                columnGap={`${GAP}px`}
                justifyContent="start"
              >
                {movies
                  .slice(row.index * columns, (row.index + 1) * columns)
                  .map((movie) => {
                    const card = (
                      <MovieCard
                        key={movie.tmdb_id}
                        movie={movie}
                        source={source}
                        query={query}
                      />
                    );
                    return underCard ? (
                      <Box key={movie.tmdb_id} minW="0">
                        {card}
                        <Box height={`${underCard.height}px`}>
                          {underCard.render(movie)}
                        </Box>
                      </Box>
                    ) : (
                      card
                    );
                  })}
              </Box>
            ))}
          </Box>
        ))}
    </Box>
  );
}
