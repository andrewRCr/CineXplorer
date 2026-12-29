import {
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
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
import { pressArea } from "@/theme/touch-target";
import type { MovieListResponse } from "@/types/movie";
import { EmptyFilmSectionFocus } from "@/contexts/EmptyFilmSectionFocus";
import { isRenewalFailure } from "@/services/apiClient";
import { hasErrorStatus } from "@/utilities/axiosErrorUtils";

export type FilmQuery<Key extends QueryKey> = UseQueryOptions<
  MovieListResponse,
  Error,
  MovieListResponse,
  Key
>;
interface FilmSectionProps<TData> {
  title: string;
  seeAll?: string;
  placeholder?: ReactNode;
  result: Pick<
    UseQueryResult<TData>,
    "isPending" | "isError" | "error" | "fetchStatus" | "refetch"
  >;
  films: readonly unknown[];
  /** the Retry shown when the films can't load */
  retryRef?: Ref<HTMLButtonElement>;
  children: ReactNode;
}

export function FilmSection<TData>({
  title,
  seeAll,
  placeholder,
  result,
  films,
  retryRef,
  children,
}: FilmSectionProps<TData>) {
  const heading = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const getEmptyFocus = useContext(EmptyFilmSectionFocus);
  const retryHadFocus = useRef(false);
  const [lastReadFailed, setLastReadFailed] = useState(result.isError);
  // a query with no cached films becomes pending during a retry, so keep its last settled error on screen
  if (!result.isPending && lastReadFailed !== result.isError) {
    setLastReadFailed(result.isError);
  }
  const showError = result.isError || (result.isPending && lastReadFailed);
  const retryBusy = result.fetchStatus !== "idle" || result.isPending;
  const missing =
    !isRenewalFailure(result.error) && hasErrorStatus(result.error, 404);
  const showFilms = films.length > 0 && !missing;

  useLayoutEffect(() => {
    if (showError || !retryHadFocus.current) return;
    retryHadFocus.current = false;
    if (document.activeElement !== document.body) return;
    const target = headingRef.current ?? getEmptyFocus?.();
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest" });
  }, [showError, getEmptyFocus]);

  if (!result.isPending && !showError && !showFilms) return null;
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
        columnGap={3}
        // room for the press area of "See all" under the title it wraps below, and over the row of films
        rowGap="max({spacing.3}, 12px)"
        mb="max({spacing.4}, 16px)"
        flexWrap="wrap"
      >
        <Heading
          as="h2"
          id={heading}
          ref={headingRef}
          tabIndex={-1}
          size="xl"
          focusVisibleRing="outside"
        >
          {title}
        </Heading>
        {seeAll && (
          <Link asChild color="tertiary" minH="24px" css={pressArea()}>
            <RouterLink to={seeAll}>See all</RouterLink>
          </Link>
        )}
      </Flex>
      {showFilms && children}
      {result.isPending && !showError && !showFilms && (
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
      )}
      {showError && (
        <Box mt={showFilms ? 4 : undefined}>
          <Text mb={3}>Couldn't load these films.</Text>
          <Button
            ref={retryRef}
            variant="outline"
            css={pressArea()}
            aria-disabled={retryBusy || undefined}
            _disabled={{
              _focusVisible: {
                opacity: 1,
                color: "on-button-outline/40",
                borderColor: "button-outline/40",
              },
            }}
            onFocus={() => {
              retryHadFocus.current = true;
            }}
            onBlur={() => {
              retryHadFocus.current = false;
            }}
            onClick={() => {
              if (!retryBusy) void result.refetch();
            }}
          >
            Retry
          </Button>
        </Box>
      )}
    </Box>
  );
}
