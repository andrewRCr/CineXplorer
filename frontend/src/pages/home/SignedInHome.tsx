import type { ActivityPage } from "@/services/userMovieDataService";
import { RecentlyWatched } from "./RecentlyWatched";
import type { MovieListResponse } from "@/types/movie";
import { useEffect, useRef, useState } from "react";
import { Container, Heading, Text, VisuallyHidden } from "@chakra-ui/react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { homeWatchlistQuery, homeActivityQuery } from "@/lib/queries";
import LoadingContent from "@/components/layout/LoadingContent";
import { pageContainerProps } from "@/components/layout/pageContainer";
import type { AuthStateProps } from "@/types/auth-state";
import { WatchlistSection } from "./WatchlistSection";
import { WhatsOn } from "./WhatsOn";
import { SaveOrigin } from "@/hooks/movie/saveOrigin";
import { clearOfTheBar, ringRoom } from "@/theme/scroll-margin";

type HomeSet = "visitor" | "nothing-saved";
let greetedAt: number | undefined;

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
    outlineWidth: "2px",
    outlineStyle: "solid",
    outlineColor: "ring",
    outlineOffset: "-2px",
  },
};

function SettledHome({
  user,
  set,
  generation,
  watchlist,
  activity,
}: {
  user: NonNullable<AuthStateProps["user"]>;
  set: HomeSet;
  generation: number;
  watchlist: UseQueryResult<MovieListResponse>;
  activity: UseQueryResult<ActivityPage>;
}) {
  const [greet] = useState(() => greetedAt !== generation);
  const [belowWatchlist] = useState(() => Symbol("below Home's watchlist"));
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    greetedAt = generation;
  }, [generation]);
  const name = user.first_name || user.username;
  return (
    <Container {...pageContainerProps}>
      {greet ? (
        <Heading
          as="h1"
          ref={heading}
          tabIndex={-1}
          size="2xl"
          pt={8}
          mb={4}
          scrollMarginTop={clearOfTheBar}
          scrollMarginBottom={ringRoom}
        >
          {set === "nothing-saved" ? "Welcome" : "Welcome back"}, {name}
        </Heading>
      ) : (
        <VisuallyHidden
          as="h1"
          ref={heading}
          tabIndex={-1}
          scrollMarginTop={clearOfTheBar}
          scrollMarginBottom={ringRoom}
          css={shownOnKeyboardFocus}
        >
          Home
        </VisuallyHidden>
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

/** choose the page once its first reads settle; later retries belong to their section */
export function SignedInHome({ generation }: { generation: number }) {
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
    return <LoadingContent mode="content" />;
  }
  if (!user) return <LoadingContent mode="content" />;
  return (
    <SettledHome
      user={user}
      set={set}
      generation={generation}
      activity={activity}
      watchlist={watchlist}
    />
  );
}
