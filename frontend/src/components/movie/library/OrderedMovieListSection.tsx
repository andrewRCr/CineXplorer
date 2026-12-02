import { useMemo, useRef, useState, type ReactNode } from "react";
import { Box, Button, Flex, Separator, Text } from "@chakra-ui/react";
import type { MovieCardListControl } from "@/components/movie/MovieCardActions";
import type { useOrderedMovieList } from "@/hooks/movie/useListMove";
import type { OrderedMovieList } from "@/services/userMovieDataService";
import type { MovieListItem } from "@/types/movie";
import {
  ArrangeMovieListDialog,
  OrderedMovieListError,
} from "./ArrangeMovieListDialog";
import { MovieListSkipLink } from "./MovieListSkipLink";
import { OrderedMovieRow } from "./OrderedMovieRow";

const stripCopy = {
  next_up: {
    title: "What do you want to see next?",
    description:
      "Put films here in the order you want to see them. Type a number on any film below, or add one.",
  },
  favorites: {
    title: "Your favorite films, in your own order",
    description:
      "Add any film to keep it here. A favorite is also liked and marked watched.",
  },
} satisfies Record<OrderedMovieList, { title: string; description: string }>;

const noFilms: MovieListItem[] = [];

export function OrderedMovieListSection({
  list,
  title,
  read,
  source,
  skipTargetId,
  skipLabel,
  addAction,
  getAddButton,
  revealFilm,
}: {
  list: OrderedMovieList;
  title: string;
  read: ReturnType<typeof useOrderedMovieList>;
  source: string;
  skipTargetId: string;
  skipLabel: string;
  addAction: ReactNode;
  getAddButton: () => HTMLButtonElement | null;
  revealFilm: { id: number } | null;
}) {
  const films = read.data?.results ?? noFilms;
  const hasFilms = films.length > 0;
  const strip = stripCopy[list];
  const [arranging, setArranging] = useState(false);
  const arrangeButton = useRef<HTMLButtonElement>(null);
  const leaveControl = useMemo<MovieCardListControl>(
    () => ({ kind: "leave", list }),
    [list],
  );

  return (
    <>
      {hasFilms && (
        <MovieListSkipLink targetId={skipTargetId}>
          {skipLabel}
        </MovieListSkipLink>
      )}
      {(hasFilms || read.isFetched) && (
        <OrderedMovieRow
          title={title}
          films={films}
          source={source}
          list={list}
          listControl={leaveControl}
          revealFilm={
            revealFilm && read.isSuccess && read.isCurrent() ? revealFilm : null
          }
          feedback={<OrderedMovieListError list={list} read={read} />}
          headerAction={
            <>
              {films.length >= 2 && (
                <Button
                  ref={arrangeButton}
                  variant="outline"
                  size="sm"
                  aria-haspopup="dialog"
                  onClick={() => setArranging(true)}
                >
                  Arrange
                </Button>
              )}
              {(hasFilms || read.isError) && addAction}
            </>
          }
          empty={
            !hasFilms &&
            !read.isError && (
              <Flex
                bg="layer-01"
                borderRadius="md"
                minH={{ base: "28", sm: "24", md: "20" }}
                px={{ base: "3", sm: "4" }}
                py={{ base: "0.5", sm: "2" }}
                gap="1"
                direction={{ base: "column", sm: "row" }}
                align={{ base: "stretch", sm: "center" }}
                justify={{ base: "center", sm: "space-between" }}
              >
                <Box
                  fontSize="sm"
                  lineHeight={{ base: "shorter", sm: "moderate" }}
                >
                  <Text as="strong">{strip.title}</Text>
                  <Text color="on-muted">{strip.description}</Text>
                </Box>
                <Flex justify="end" flexShrink="0">
                  {addAction}
                </Flex>
              </Flex>
            )
          }
          emptyFocusEl={getAddButton}
        />
      )}
      {read.isFetched && <Separator my={4} borderColor="border-subtle-01" />}
      <ArrangeMovieListDialog
        list={list}
        read={read}
        open={arranging}
        onOpenChange={setArranging}
        finalFocusEl={() => arrangeButton.current ?? getAddButton()}
      />
    </>
  );
}
