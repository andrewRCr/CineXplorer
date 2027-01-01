import {
  useCallback,
  useLayoutEffect,
  useRef,
  type Ref,
  type RefCallback,
} from "react";
import { Box, Button, mergeRefs, Text } from "@chakra-ui/react";
import type { CollapsibleTextHandle } from "@/components/core/CollapsibleText";
import {
  DetailLoadError,
  DetailNotFound,
  DetailPageFrame,
  DetailPageNotice,
} from "@/components/layout/DetailPageState";
import LoadingContent from "@/components/layout/LoadingContent";
import { HeldPageContent } from "@/components/layout/PageFade";
import {
  CardLogFocusScope,
  type PrepareCardLogReturnFocus,
} from "@/components/movie/MovieCardActions";
import type { CardGridHandle } from "@/components/movie/collection/shared/CardGrid";
import { BackStepPageName } from "@/components/navigation/useBackStepLink";
import { pressArea } from "@/theme/touch-target";
import type { PersonDetail } from "@/types/movie";
import { tmdbIdFrom } from "@/utilities/tmdbId";
import { KnownFor } from "./KnownFor";
import { PersonHeader } from "./PersonHeader";
import { PersonFilms } from "./PersonFilms";

function cardTarget(element: HTMLElement) {
  const link = element
    .closest("article")
    ?.querySelector<HTMLAnchorElement>("a[data-card-title]");
  return { path: link?.pathname, id: tmdbIdFrom(link?.dataset.stepId) };
}

interface PersonPageProps {
  person: PersonDetail | undefined;
  error: Error | null;
  isPending: boolean;
  isNotFound: boolean;
  onRetry: () => void;
  retryRef: Ref<HTMLButtonElement>;
  backLinkRef: RefCallback<HTMLAnchorElement> | null;
  filmGridRef?: Ref<CardGridHandle>;
  biographyRef?: Ref<CollapsibleTextHandle>;
}

export function PersonPage(props: PersonPageProps) {
  return (
    <Box w="full" flex="1">
      <BackStepPageName value={props.person?.name}>
        <PersonPageContent {...props} />
      </BackStepPageName>
    </Box>
  );
}

function PersonPageContent({
  person,
  error,
  isPending,
  isNotFound,
  onRetry,
  retryRef,
  backLinkRef,
  filmGridRef,
  biographyRef,
}: PersonPageProps) {
  const backLink = useRef<HTMLAnchorElement>(null);
  const attachBackLink = useCallback(
    (link: HTMLAnchorElement | null) => {
      backLink.current = link;
      return backLinkRef?.(link);
    },
    [backLinkRef],
  );
  const films = useRef<HTMLDivElement>(null);
  const grid = useRef<CardGridHandle>(null);
  const attachGrid = useCallback(
    (handle: CardGridHandle | null) => mergeRefs(grid, filmGridRef)(handle),
    [filmGridRef],
  );
  const focused = useRef<{
    element: HTMLElement;
    card: ReturnType<typeof cardTarget>;
  } | null>(null);
  const replacementFocus = useCallback(
    ({ id, path }: ReturnType<typeof cardTarget>) => {
      const findFilm = () => {
        const links =
          films.current?.querySelectorAll<HTMLAnchorElement>(
            "a[data-card-title]",
          );
        return path && links
          ? [...links].find((link) => link.pathname === path)
          : undefined;
      };
      const rendered = findFilm();
      const target = rendered ?? backLink.current;
      if (target) {
        requestAnimationFrame(() => {
          if (document.activeElement !== target) return;
          if (
            !rendered &&
            Number.isSafeInteger(id) &&
            grid.current?.scrollToFilm(id, window.innerHeight / 4)
          ) {
            // the virtual grid draws the newly visible row in response to the scroll
            requestAnimationFrame(() => {
              if (document.activeElement !== target) return;
              const link = findFilm();
              if (link) link.focus();
              else target.scrollIntoView({ block: "nearest" });
            });
          } else {
            target.scrollIntoView({ block: "nearest" });
          }
        });
      }
      return target;
    },
    [],
  );
  const prepareLogFocus = useCallback<PrepareCardLogReturnFocus>(
    (id, opener) => {
      const { path } = cardTarget(opener);
      return () =>
        opener.isConnected ? opener : replacementFocus({ id, path });
    },
    [replacementFocus],
  );

  useLayoutEffect(() => {
    const previous = focused.current;
    if (!previous || previous.element.isConnected) return;
    focused.current = null;
    if (document.activeElement !== document.body) return;
    replacementFocus(previous.card)?.focus({ preventScroll: true });
  });

  return (
    <DetailPageFrame backLinkRef={attachBackLink}>
      <HeldPageContent>
        {isPending ? (
          <LoadingContent message="Loading person" showMessage={false} />
        ) : isNotFound || !person ? (
          <DetailPageNotice>
            {error && !isNotFound ? (
              <DetailLoadError
                kind="person"
                onRetry={onRetry}
                retryRef={retryRef}
              />
            ) : (
              <DetailNotFound kind="person" />
            )}
          </DetailPageNotice>
        ) : (
          <Box
            onFocus={({ target }) => {
              focused.current = { element: target, card: cardTarget(target) };
            }}
            onBlur={({ currentTarget, relatedTarget, target }) => {
              if (currentTarget.contains(relatedTarget)) return;
              if (relatedTarget && relatedTarget !== document.body) {
                focused.current = null;
              } else {
                queueMicrotask(() => {
                  if (focused.current?.element === target && target.isConnected)
                    focused.current = null;
                });
              }
            }}
          >
            <PersonHeader person={person} biographyRef={biographyRef} />
            <CardLogFocusScope prepare={prepareLogFocus}>
              <KnownFor person={person} />
              <Box ref={films}>
                <PersonFilms films={person.films} gridRef={attachGrid} />
              </Box>
            </CardLogFocusScope>
            {error && (
              <Box mt={4}>
                <Text role="status" mb={3}>
                  Couldn't load this person.
                </Text>
                <Button
                  ref={retryRef}
                  size="sm"
                  css={pressArea()}
                  onClick={onRetry}
                >
                  Try again
                </Button>
              </Box>
            )}
          </Box>
        )}
      </HeldPageContent>
    </DetailPageFrame>
  );
}
