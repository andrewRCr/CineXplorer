import {
  useCallback,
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
import {
  CardLogFocusScope,
  type PrepareCardLogReturnFocus,
} from "@/components/movie/MovieCardActions";
import { EmptyFilmSectionFocus } from "@/contexts/EmptyFilmSectionFocus";
import { isRenewalFailure } from "@/services/apiClient";
import { getErrorStatus } from "@/utilities/axiosErrorUtils";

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
  privateRead?: boolean;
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
  privateRead = false,
  retryRef,
  children,
}: FilmSectionProps<TData>) {
  const heading = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const getEmptyFocus = useContext(EmptyFilmSectionFocus);
  const focused = useRef<HTMLElement | null>(null);
  const [lastReadFailed, setLastReadFailed] = useState(result.isError);
  // a query with no cached films becomes pending during a retry, so keep its last settled error on screen
  if (!result.isPending && lastReadFailed !== result.isError) {
    setLastReadFailed(result.isError);
  }
  const showError = result.isError || (result.isPending && lastReadFailed);
  const retryBusy = result.fetchStatus !== "idle" || result.isPending;
  const status = isRenewalFailure(result.error)
    ? undefined
    : getErrorStatus(result.error);
  const refused = privateRead && (status === 401 || status === 403);
  const [lastAccessRefused, setLastAccessRefused] = useState(refused);
  const accessRestored = !showError && !retryBusy;
  if (refused && !lastAccessRefused) setLastAccessRefused(true);
  else if (accessRestored && lastAccessRefused) setLastAccessRefused(false);
  const hidePrivateFilms = refused || (lastAccessRefused && !accessRestored);
  const showFilms = films.length > 0 && status !== 404 && !hidePrivateFilms;
  const shown = useRef({ films, showError, showFilms });

  const replacementFocus = useCallback(
    () => headingRef.current ?? getEmptyFocus?.() ?? null,
    [getEmptyFocus],
  );
  const prepareLogFocus = useCallback<PrepareCardLogReturnFocus>(
    (_id, opener) => () => {
      if (opener.isConnected) return opener;
      const target = replacementFocus();
      if (target)
        requestAnimationFrame(() => {
          if (document.activeElement === target)
            target.scrollIntoView({ block: "nearest" });
        });
      return target;
    },
    [replacementFocus],
  );

  useLayoutEffect(() => {
    const previous = shown.current;
    shown.current = { films, showError, showFilms };
    if (!focused.current || focused.current.isConnected) return;
    focused.current = null;
    if (
      previous.films === films &&
      previous.showError === showError &&
      previous.showFilms === showFilms
    )
      return;
    // the watchlist can provide a neighboring card or its Retry from its own layout effect
    queueMicrotask(() => {
      if (document.activeElement !== document.body) return;
      const target = replacementFocus();
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "nearest" });
    });
  });

  if (!result.isPending && !showError && !showFilms) return null;
  return (
    <Box
      as="section"
      aria-labelledby={heading}
      py={{ base: 5, lg: 8 }}
      minW="0"
      onFocus={({ target }) => {
        focused.current = target;
      }}
      onBlur={({ currentTarget, relatedTarget, target }) => {
        if (currentTarget.contains(relatedTarget)) return;
        if (relatedTarget && relatedTarget !== document.body) {
          focused.current = null;
        } else {
          queueMicrotask(() => {
            if (focused.current === target && target.isConnected)
              focused.current = null;
          });
        }
      }}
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
        {seeAll && !hidePrivateFilms && (
          <Link asChild color="tertiary" minH="24px" css={pressArea()}>
            <RouterLink to={seeAll}>See all</RouterLink>
          </Link>
        )}
      </Flex>
      {showFilms && (
        <CardLogFocusScope prepare={prepareLogFocus}>
          {children}
        </CardLogFocusScope>
      )}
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
