import {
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
    "isPending" | "isError" | "fetchStatus" | "refetch"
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
  const headingRef = useRef<HTMLHeadingElement>(null);
  const retryHadFocus = useRef(false);
  const [lastReadFailed, setLastReadFailed] = useState(result.isError);
  // a query with no cached films becomes pending during a retry, so keep its last settled error on screen
  if (!result.isPending && lastReadFailed !== result.isError) {
    setLastReadFailed(result.isError);
  }
  const showError = result.isError || (result.isPending && lastReadFailed);
  const retryBusy = result.fetchStatus !== "idle" || result.isPending;

  useLayoutEffect(() => {
    if (showError || !retryHadFocus.current) return;
    retryHadFocus.current = false;
    if (document.activeElement === document.body)
      headingRef.current?.focus({ preventScroll: true });
  }, [showError]);

  if (!result.isPending && !showError && films.length === 0) return null;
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
        <Flex align="center" gap={3}>
          {seeAll && (
            <Link asChild color="tertiary">
              <RouterLink to={seeAll}>See all</RouterLink>
            </Link>
          )}
          {!result.isPending && !showError && films.length > 0 && controls}
        </Flex>
      </Flex>
      {result.isPending && !showError ? (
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
      ) : showError ? (
        <Box>
          <Text mb={3}>Couldn't load these films.</Text>
          <Button
            ref={retryRef}
            variant="outline"
            // a section that sends focus here scrolls it into view clear of the page's sticky header, its ring whole
            scrollMarginTop={clearOfTheBar}
            scrollMarginBottom={ringRoom}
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
      ) : (
        children
      )}
    </Box>
  );
}
