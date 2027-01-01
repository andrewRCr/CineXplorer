import type { ActivityPage } from "@/services/userMovieDataService";
import { RecentlyWatched } from "./RecentlyWatched";
import type { MovieListResponse } from "@/types/movie";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Ref,
} from "react";
import {
  Container,
  Heading,
  mergeRefs,
  Text,
  VisuallyHidden,
} from "@chakra-ui/react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { homeWatchlistQuery, homeActivityQuery } from "@/lib/queries";
import LoadingContent from "@/components/layout/LoadingContent";
import { pageContainerProps } from "@/components/layout/pageContainer";
import type { AuthStateProps } from "@/types/auth-state";
import { demoEndDay } from "@/utilities/demoEnd";
import { WatchlistSection } from "./WatchlistSection";
import { WhatsOn } from "./WhatsOn";
import { SaveOrigin } from "@/hooks/movie/saveOrigin";

type HomeSet = "visitor" | "nothing-saved";
let greetedAt: number | undefined;

const headingFocusRing = {
  outlineWidth: "2px",
  outlineStyle: "solid",
  outlineColor: "ring",
  outlineOffset: "-2px",
};

// keyboard focus that lands on the hidden heading, as when the watchlist's last film leaves, shows it over the
// page's top without pushing the content down, its ring drawn inside it so the header can't cover it
const shownOnKeyboardFocus = {
  "&:focus-visible": {
    clip: "auto",
    width: "auto",
    height: "auto",
    margin: "0",
    paddingInline: "3",
    paddingBlock: "1",
    bg: "layer-01",
    color: "foreground",
    fontWeight: "semibold",
    zIndex: "1",
    ...headingFocusRing,
  },
};

function SettledHome({
  user,
  set,
  generation,
  watchlist,
  activity,
  headingRef,
  startedHere,
}: {
  user: NonNullable<AuthStateProps["user"]>;
  set: HomeSet;
  generation: number;
  watchlist: UseQueryResult<MovieListResponse>;
  activity: UseQueryResult<ActivityPage>;
  headingRef?: Ref<HTMLHeadingElement>;
  startedHere: boolean;
}) {
  const [greet] = useState(() => greetedAt !== generation);
  const [belowWatchlist] = useState(() => Symbol("below Home's watchlist"));
  const heading = useRef<HTMLHeadingElement>(null);
  const attachHeading = useMemo(
    () => mergeRefs(heading, headingRef),
    [headingRef],
  );
  useEffect(() => {
    greetedAt = generation;
  }, [generation]);
  // a demo started on Home took the pressed button with it, so focus goes on to the greeting unless the visitor has
  // moved it since
  useLayoutEffect(() => {
    if (startedHere && document.activeElement === document.body)
      heading.current?.focus({ preventScroll: true });
  }, [startedHere]);
  const name = user.first_name || user.username;
  const [demoLasts] = useState(
    () => user.demo_ends_at && demoEndDay(user.demo_ends_at),
  );
  const room = { base: 4, lg: set === "nothing-saved" ? 4 : 0 };
  return (
    <Container {...pageContainerProps}>
      {greet ? (
        <Heading
          as="h1"
          ref={attachHeading}
          tabIndex={-1}
          _focusVisible={headingFocusRing}
          size="2xl"
          pt={8}
          // a section under the greeting brings its own room, which is enough in a wide window
          mb={demoLasts ? 1.5 : room}
        >
          {demoLasts
            ? "Welcome to the demo"
            : `${set === "nothing-saved" ? "Welcome" : "Welcome back"}, ${name}`}
        </Heading>
      ) : (
        <VisuallyHidden
          as="h1"
          ref={attachHeading}
          tabIndex={-1}
          css={shownOnKeyboardFocus}
        >
          Home
        </VisuallyHidden>
      )}
      {greet && demoLasts && (
        <Text mb={room}>
          Rate, log and rearrange anything you like. It's all yours until{" "}
          {demoLasts}.
        </Text>
      )}
      {set === "nothing-saved" ? (
        <Text mt={greet ? 0 : 8} mb={4}>
          Films you add to your watchlist will show up here.
        </Text>
      ) : (
        <WatchlistSection
          result={watchlist}
          below={belowWatchlist}
          headingRef={heading}
        />
      )}
      <SaveOrigin value={belowWatchlist}>
        <RecentlyWatched result={activity} />
        <WhatsOn />
      </SaveOrigin>
    </Container>
  );
}

function WaitingHome({
  handoff,
}: {
  handoff?: (heading: HTMLHeadingElement) => () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    return heading.current ? handoff?.(heading.current) : undefined;
  }, [handoff]);
  return (
    <>
      {handoff && (
        <VisuallyHidden
          as="h1"
          ref={heading}
          tabIndex={-1}
          css={shownOnKeyboardFocus}
        >
          Home
        </VisuallyHidden>
      )}
      <LoadingContent />
    </>
  );
}

/** choose the page once its first reads settle; later retries belong to their section */
export function SignedInHome({
  generation,
  headingRef,
  waitingHeadingRef,
  startedHere,
}: {
  generation: number;
  headingRef?: Ref<HTMLHeadingElement>;
  waitingHeadingRef?: (heading: HTMLHeadingElement) => () => void;
  /** whether a demo was started on Home, whose greeting then takes focus */
  startedHere: boolean;
}) {
  const user = useAuthContext()?.user;
  const watchlist = useQuery(homeWatchlistQuery());
  const activity = useQuery(homeActivityQuery());
  const [set, chooseSet] = useState<HomeSet | null>(null);
  if (set === null) {
    if (
      user &&
      !watchlist.isPending &&
      !watchlist.isFetching &&
      !activity.isPending &&
      !activity.isFetching
    )
      chooseSet(
        watchlist.isError ||
          activity.isError ||
          (watchlist.data?.results?.length ?? 0) > 0 ||
          (activity.data?.results.length ?? 0) > 0
          ? "visitor"
          : "nothing-saved",
      );
    return <WaitingHome handoff={waitingHeadingRef} />;
  }
  if (!user) return <WaitingHome handoff={waitingHeadingRef} />;
  return (
    <SettledHome
      user={user}
      set={set}
      generation={generation}
      activity={activity}
      watchlist={watchlist}
      headingRef={headingRef}
      startedHere={startedHere}
    />
  );
}
