import { useMemo, useRef, useState } from "react";
import { Box, Button, Separator } from "@chakra-ui/react";
import type { MovieCardListControl } from "@/components/movie/MovieCardActions";
import type { useOrderedMovieList } from "@/hooks/movie/useListMove";
import type { OrderedMovieList } from "@/services/userMovieDataService";
import {
  ArrangeMovieListDialog,
  OrderedMovieListError,
} from "./ArrangeMovieListDialog";
import { MovieListSkipLink } from "./MovieListSkipLink";
import { OrderedMovieRow } from "./OrderedMovieRow";

export function OrderedMovieListSection({
  list,
  title,
  read,
  source,
  skipTargetId,
  skipLabel,
}: {
  list: OrderedMovieList;
  title: string;
  read: ReturnType<typeof useOrderedMovieList>;
  source: string;
  skipTargetId: string;
  skipLabel: string;
}) {
  const films = read.data?.results ?? [];
  const [arranging, setArranging] = useState(false);
  const arrangeButton = useRef<HTMLButtonElement>(null);
  const leaveControl = useMemo<MovieCardListControl>(
    () => ({ kind: "leave", list }),
    [list],
  );
  const feedback = <OrderedMovieListError list={list} read={read} />;

  return (
    <>
      {films.length > 0 ? (
        <>
          <MovieListSkipLink targetId={skipTargetId}>
            {skipLabel}
          </MovieListSkipLink>
          <OrderedMovieRow
            title={title}
            films={films}
            source={source}
            editNextUpPlaces={list === "next_up"}
            listControl={leaveControl}
            feedback={feedback}
            headerAction={
              films.length >= 2 && (
                <Button
                  ref={arrangeButton}
                  variant="outline"
                  size="sm"
                  aria-haspopup="dialog"
                  onClick={() => setArranging(true)}
                >
                  Arrange
                </Button>
              )
            }
          />
        </>
      ) : read.isError ? (
        <Box as="section" aria-label={title}>
          {feedback}
        </Box>
      ) : null}
      {(films.length > 0 || read.isError) && (
        <Separator my={4} borderColor="border-subtle-01" />
      )}
      <ArrangeMovieListDialog
        list={list}
        read={read}
        open={arranging}
        onOpenChange={setArranging}
        finalFocusEl={() => arrangeButton.current}
      />
    </>
  );
}
