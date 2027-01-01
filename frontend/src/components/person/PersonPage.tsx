import {
  useCallback,
  useLayoutEffect,
  useRef,
  type Ref,
  type RefCallback,
} from "react";
import { Box, Button, Text } from "@chakra-ui/react";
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
import { KnownFor } from "./KnownFor";
import { PersonHeader } from "./PersonHeader";
import { PersonFilms } from "./PersonFilms";

function cardPath(element: HTMLElement) {
  return element
    .closest("article")
    ?.querySelector<HTMLAnchorElement>("a[data-card-title]")?.pathname;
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
  const focused = useRef<{
    element: HTMLElement;
    path: string | undefined;
  } | null>(null);
  const replacementFocus = useCallback((path: string | undefined) => {
    const links =
      films.current?.querySelectorAll<HTMLAnchorElement>("a[data-card-title]");
    return (
      (path && links && [...links].find((link) => link.pathname === path)) ||
      backLink.current
    );
  }, []);
  const prepareLogFocus = useCallback<PrepareCardLogReturnFocus>(
    (_id, opener) => {
      const path = cardPath(opener);
      return () => {
        if (opener.isConnected) return opener;
        const target = replacementFocus(path);
        if (target)
          requestAnimationFrame(() => {
            if (document.activeElement === target)
              target.scrollIntoView({ block: "nearest" });
          });
        return target;
      };
    },
    [replacementFocus],
  );

  useLayoutEffect(() => {
    const previous = focused.current;
    if (!previous || previous.element.isConnected) return;
    focused.current = null;
    if (document.activeElement !== document.body) return;
    replacementFocus(previous.path)?.focus();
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
              focused.current = { element: target, path: cardPath(target) };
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
                <PersonFilms films={person.films} gridRef={filmGridRef} />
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
