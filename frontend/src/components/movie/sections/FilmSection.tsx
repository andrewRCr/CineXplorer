import { useId, type ReactNode, type Ref } from "react";
import {
  Box,
  Button,
  Flex,
  Heading,
  Link,
  Skeleton,
  Text,
} from "@chakra-ui/react";
import { Link as RouterLink } from "react-router";
import type {
  QueryKey,
  UseQueryOptions,
  UseQueryResult,
} from "@tanstack/react-query";
import type { MovieListResponse } from "@/types/movie";
import { clearOfTheBar, ringRoom } from "@/theme/scroll-margin";

export type FilmQuery<Key extends QueryKey> = UseQueryOptions<
  MovieListResponse,
  Error,
  MovieListResponse,
  Key
>;
interface FilmSectionProps<TData> {
  title: string;
  seeAll?: string;
  controls?: ReactNode;
  placeholder?: ReactNode;
  result: Pick<
    UseQueryResult<TData>,
    "isPending" | "isError" | "isFetching" | "refetch"
  >;
  films: readonly unknown[];
  /** the Retry shown when the films can't load */
  retryRef?: Ref<HTMLButtonElement>;
  children: ReactNode;
}

export function FilmSection<TData>({
  title,
  seeAll,
  controls,
  placeholder,
  result,
  films,
  retryRef,
  children,
}: FilmSectionProps<TData>) {
  const heading = useId();
  if (!result.isPending && !result.isError && films.length === 0) return null;
  return (
    <Box
      as="section"
      aria-labelledby={heading}
      py={{ base: 5, lg: 8 }}
      minW="0"
    >
      <Flex
        align="center"
        justify="space-between"
        gap={3}
        mb={4}
        flexWrap="wrap"
      >
        <Heading as="h2" id={heading} size="xl">
          {title}
        </Heading>
        <Flex align="center" gap={3}>
          {seeAll && (
            <Link asChild color="tertiary">
              <RouterLink to={seeAll}>See all</RouterLink>
            </Link>
          )}
          {!result.isPending && !result.isError && films.length > 0 && controls}
        </Flex>
      </Flex>
      {result.isPending || (result.isError && result.isFetching) ? (
        <Box role="status" aria-label={`Loading ${title}`}>
          {placeholder ?? (
            <Flex gap={4} overflow="hidden">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton
                  key={i}
                  bg="layer-02"
                  minW="138px"
                  h="360px"
                  flex="1"
                  borderRadius="md"
                />
              ))}
            </Flex>
          )}
        </Box>
      ) : result.isError ? (
        <Box>
          <Text mb={3}>Couldn't load these films.</Text>
          <Button
            ref={retryRef}
            variant="outline"
            // a section that sends focus here scrolls it into view clear of the page's sticky header, its ring whole
            scrollMarginTop={clearOfTheBar}
            scrollMarginBottom={ringRoom}
            onClick={() => void result.refetch()}
          >
            Retry
          </Button>
        </Box>
      ) : (
        children
      )}
    </Box>
  );
}
