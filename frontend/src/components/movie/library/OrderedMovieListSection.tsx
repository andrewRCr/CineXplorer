import { useId, useMemo, useRef, useState } from "react";
import {
  Box,
  Button,
  Heading,
  HStack,
  Separator,
  Text,
} from "@chakra-ui/react";
import type { MovieCardListControl } from "@/components/movie/MovieCardActions";
import type { useOrderedMovieList } from "@/hooks/movie/useListMove";
import type { OrderedMovieList } from "@/services/userMovieDataService";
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

export function OrderedMovieListSection({
  list,
  title,
  read,
  source,
  skipTargetId,
  skipLabel,
  returnFocus,
}: {
  list: OrderedMovieList;
  title: string;
  read: ReturnType<typeof useOrderedMovieList>;
  source: string;
  skipTargetId: string;
  skipLabel: string;
  returnFocus: () => HTMLElement | null;
}) {
  const films = read.data?.results ?? [];
  const headingId = useId();
  const strip = stripCopy[list];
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
      ) : read.isFetched ? (
        <Box as="section" aria-labelledby={headingId}>
          <HStack mb={3} minH="8">
            <Heading as="h2" size={{ base: "lg", lg: "xl" }} id={headingId}>
              {title}
            </Heading>
          </HStack>
          {read.isError ? (
            feedback
          ) : (
            <HStack
              bg="layer-01"
              borderRadius="md"
              minH={{ base: "28", sm: "24", md: "20" }}
              px={4}
              py={3}
              wrap="wrap"
              justify="space-between"
            >
              <Box fontSize="sm">
                <Text as="strong">{strip.title}</Text>
                <Text color="on-muted">{strip.description}</Text>
              </Box>
            </HStack>
          )}
        </Box>
      ) : null}
      {read.isFetched && <Separator my={4} borderColor="border-subtle-01" />}
      <ArrangeMovieListDialog
        list={list}
        read={read}
        open={arranging}
        onOpenChange={setArranging}
        finalFocusEl={() => arrangeButton.current ?? returnFocus()}
      />
    </>
  );
}
