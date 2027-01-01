import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  Box,
  Button,
  Flex,
  Grid,
  Text,
  useBreakpointValue,
} from "@chakra-ui/react";
import { useLocation } from "react-router";
import { LuChevronDown, LuPenLine, LuPlus, LuX } from "react-icons/lu";
import { DemoTextButton } from "@/components/auth/DemoTextButton";
import { TextLink } from "@/components/common";
import { ActionCircle } from "@/components/movie/MarkFeedback";
import { markIcons } from "@/components/movie/markIcons";
import { RatingStars } from "@/components/movie/RatingStars";
import type { MovieDetail } from "@/types/movie";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useDemoStart } from "@/hooks/auth/useDemoStart";
import { useUserMovieState } from "@/hooks/movie/useUserMovieState";
import { useEntryDialog } from "@/hooks/movie/useEntryDialog";
import { announce } from "@/lib/announcer";
import { ringRoom } from "@/theme/scroll-margin";
import { touchTarget } from "@/theme/touch-target";
import { signInPathFor } from "@/utilities/returnPath";
import {
  isWatchedLocked,
  WATCHED_LOCK_EXPLANATION,
} from "@/components/movie/watchedLock";

import { FilmControlsPopup } from "./FilmControlsPopup";
import { toaster } from "@/components/core/chakra/toaster";
import { keepFocusInView } from "@/components/core/keepFocusInView";
import { noticeOrigin } from "@/components/core/useNoticeFocus";
import { FilmRating } from "./FilmRating";

const marks = [
  {
    name: "Watched",
    summary: "watched",
    field: "user_watched",
    icons: markIcons.watched,
  },
  {
    name: "Like",
    summary: "liked",
    field: "user_liked",
    icons: markIcons.liked,
  },
  {
    name: "Watchlist",
    summary: "on watchlist",
    field: "user_on_watchlist",
    icons: markIcons.watchlist,
  },
] as const;

const SIGN_IN_REASON =
  "Sign in to mark films watched, rate and log them, and keep a watchlist.";

/** the notice of a demo that couldn't start */
const DEMO_REFUSED = "demo-refused";

interface FilmPanelProps {
  movie: MovieDetail;
  controlsRef?: RefObject<HTMLButtonElement | null>;
  returnFocus?: () => HTMLElement | null;
}

export function FilmPanel({ movie, controlsRef, returnFocus }: FilmPanelProps) {
  const lockId = useId();
  const triggerId = useId();
  const { status } = useAuthContext() ?? {};
  const { state, press, save } = useUserMovieState(
    movie.tmdb_id,
    movie.user_movie_data,
    movie.title,
  );
  const { open: openEntry } = useEntryDialog();
  const { startDemo, isStarting } = useDemoStart((message) =>
    toaster.error({ id: DEMO_REFUSED, title: message }),
  );
  const tryDemo = () => {
    // a second refusal reads like the first, so screen readers hear it only in a new notice
    toaster.remove(DEMO_REFUSED);
    void startDemo();
  };
  const location = useLocation();
  const nextForm =
    useBreakpointValue({ base: "sheet", md: "menu", lg: "panel" } as const, {
      ssr: false,
    }) ?? "sheet";
  const [form, setForm] = useState(nextForm);
  const [isOpen, setOpen] = useState(false);
  const [note, setNote] = useState<"sign-in" | "lock" | null>(null);
  const localControlsRef = useRef<HTMLButtonElement>(null);
  const placeRef = controlsRef ?? localControlsRef;
  const firstMark = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const signInNote = useRef<HTMLParagraphElement>(null);
  const flushRating = useRef<() => void>(null);
  const restoreFocus = useRef(false);
  const desktop = form === "panel";
  const authenticated = status === "authenticated";

  useLayoutEffect(() => {
    if (form === nextForm) return;
    flushRating.current?.();
    // focus in a notice counts as on the pop-up's control it came from
    const focused = noticeOrigin.current ?? document.activeElement;
    restoreFocus.current =
      focused === placeRef.current ||
      !!panel.current?.contains(focused) ||
      !!content.current?.contains(focused);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- close the old form before the new one paints
    setNote(null);
    setOpen(false);
    setForm(nextForm);
  }, [placeRef, form, nextForm]);

  useLayoutEffect(() => {
    if (form !== nextForm) return undefined;
    if (restoreFocus.current) {
      restoreFocus.current = false;
      const place = desktop ? firstMark.current : placeRef.current;
      if (place) {
        place.focus({ preventScroll: true });
        // the page settles around the new form over the next frames, which can carry it out of the window
        return keepFocusInView(place);
      }
    } else if (isOpen) {
      // move focus to Watched even when the mark is locked or signed out
      const first = firstMark.current;
      if (first) {
        first.focus({ preventScroll: true });
        // the pop-up sizes itself to the window over the next frames, and may scroll Watched out of its view
        return keepFocusInView(first);
      }
    }
    return undefined;
  }, [placeRef, desktop, form, isOpen, nextForm]);

  useLayoutEffect(() => {
    if (!authenticated || note !== "sign-in") return;
    // the note stays for the render that signs the visitor in, so its button or link still has any focus it held
    const first = firstMark.current;
    if (first && signInNote.current?.contains(document.activeElement)) {
      first.focus({ preventScroll: true });
      keepFocusInView(first);
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- take the note away before that render paints
    setNote(null);
  }, [authenticated, note]);

  const locked = isWatchedLocked(state);
  const year = movie.release_date?.slice(0, 4) || null;
  const allowAction = () => {
    if (authenticated) return true;
    if (status === "anonymous") {
      setNote("sign-in");
      announce(`${SIGN_IN_REASON} Sign in or try the demo.`);
    }
    return false;
  };

  const closePopup = (restore = true) => {
    flushRating.current?.();
    restoreFocus.current = restore;
    setNote(null);
    setOpen(false);
  };

  // each mark is one button, its icon on a circle over a small label; in the pop-up Log is one too, drawn as the marks
  // are. the pop-up sits over the page and scrolls inside itself, so focus brought into view there needs room for its
  // ring.
  const circle = desktop ? "36px" : "44px";
  const plain = { bg: "transparent", color: "foreground" };
  const markButton = {
    ...plain,
    scrollMarginBlock: desktop ? undefined : ringRoom,
    h: "auto",
    px: "1",
    py: "1",
    gap: "1",
    flexDirection: "column",
    lineHeight: "shorter",
    fontSize: "xs",
    _hover: plain,
    _active: plain,
  } as const;

  const log = (
    <Button
      ref={desktop ? placeRef : undefined}
      variant={desktop ? "outline" : "ghost"}
      css={touchTarget}
      w={desktop ? "full" : undefined}
      {...(desktop ? undefined : markButton)}
      aria-label={desktop ? undefined : "Review or log"}
      aria-disabled={!authenticated || undefined}
      _disabled={{ opacity: 1 }}
      onClick={() => {
        if (!allowAction()) return;
        // close without returning pop-up focus so the entry dialog takes focus on open
        if (!desktop) closePopup(false);
        openEntry({
          film: {
            tmdbId: movie.tmdb_id,
            title: movie.title,
            year,
            posterPath: movie.poster_path ?? null,
          },
          dateOn: false,
          filmChangeable: false,
          returnFocus: returnFocus ?? (() => placeRef.current),
        });
      }}
    >
      {desktop ? (
        <>
          <LuPenLine />
          Review or log
        </>
      ) : (
        <>
          <ActionCircle size={circle}>
            <LuPenLine />
          </ActionCircle>
          <span>Log</span>
        </>
      )}
    </Button>
  );

  const nextUp = (
    <Button
      variant="outline"
      css={touchTarget}
      scrollMarginBlock={desktop ? undefined : ringRoom}
      w="full"
      // larger text wraps, with room for two lines so the stars below stay put as the words change
      h="auto"
      minH="10"
      px="1"
      lineHeight="1.2"
      whiteSpace="normal"
      aria-disabled={!authenticated || undefined}
      _disabled={{ opacity: 1 }}
      onClick={() => {
        if (allowAction()) save({ user_next_up: !state.user_next_up });
      }}
    >
      {state.user_next_up ? <LuX /> : <LuPlus />}
      {state.user_next_up ? "Move out of Next Up" : "Add to Next Up"}
    </Button>
  );

  const controls = (
    <>
      <Flex
        direction="column"
        gap="2"
        justify="center"
        align="center"
        // what it holds is sized by the room inside the panel or the pop-up
        containerType="inline-size"
      >
        <Grid
          // the marks share the row equally: three in the panel, and four with Log in the pop-up. the longest label
          // is about 3.5rem wide, so in less than 13.75rem four in a row would meet, and they take two rows.
          templateColumns={`repeat(${desktop ? 3 : 4}, minmax(0, 1fr))`}
          css={
            desktop
              ? undefined
              : {
                  "@container (max-width: 13.75rem)": {
                    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  },
                }
          }
          gap={{ base: "2", md: "1" }}
          alignItems="center"
          w="full"
        >
          {marks.map(({ name, field, icons }) => {
            const watched = field === "user_watched";
            const isLocked = watched && locked;
            const pressed = state[field];
            const Icon = pressed ? icons.on : icons.off;
            return (
              <Button
                key={field}
                ref={watched ? firstMark : undefined}
                variant="ghost"
                css={touchTarget}
                {...markButton}
                aria-pressed={pressed}
                aria-disabled={!authenticated || isLocked || undefined}
                aria-describedby={isLocked ? lockId : undefined}
                _disabled={{ opacity: 1 }}
                onClick={() => {
                  if (!allowAction()) return;
                  if (isLocked) {
                    setNote("lock");
                    announce(WATCHED_LOCK_EXPLANATION);
                    return;
                  }
                  press(field, !pressed);
                }}
              >
                <ActionCircle size={circle} isOn={pressed}>
                  <Icon />
                </ActionCircle>
                <span>{name}</span>
              </Button>
            );
          })}
          {!desktop && log}
        </Grid>
        {nextUp}
        <Flex direction="column" gap="2" align="center" maxW="full" w="full">
          <FilmRating
            tmdbId={movie.tmdb_id}
            rating={state.user_rating}
            status={status}
            inPopup={!desktop}
            flushRef={flushRating}
            allowAction={allowAction}
            onSave={(rating) => press("user_rating", rating)}
          />
          {desktop && log}
        </Flex>
      </Flex>
      {locked && (
        <Box srOnly id={lockId}>
          {WATCHED_LOCK_EXPLANATION}
        </Box>
      )}
      {authenticated && locked && note === "lock" && (
        <Text mt="2">{WATCHED_LOCK_EXPLANATION}</Text>
      )}
      {note === "sign-in" && (
        <Text ref={signInNote} mt="2">
          {SIGN_IN_REASON}{" "}
          <TextLink to={signInPathFor(location.pathname, location.search)}>
            Sign in
          </TextLink>{" "}
          or{" "}
          <DemoTextButton
            isStarting={isStarting}
            onPress={tryDemo}
            startingWords="making your demo…"
          >
            try the demo
          </DemoTextButton>
          {!isStarting && "."}
        </Text>
      )}
    </>
  );

  if (desktop) {
    return (
      <Box
        as="section"
        ref={panel}
        aria-label="Your film"
        bg="layer-01"
        borderRadius="md"
        p="2"
        mb="6"
      >
        {controls}
      </Box>
    );
  }

  const marked = authenticated ? marks.filter(({ field }) => state[field]) : [];
  const rating = authenticated ? state.user_rating : null;
  const summary = marked.map<string>(({ summary: word }) => word);
  if (rating !== null) {
    const whole = Math.floor(rating / 2);
    const stars = rating % 2 === 0 ? String(whole) : `${whole || ""}½`;
    summary.push(`rated ${stars} ${rating <= 2 ? "star" : "stars"}`);
  }
  const invitation = "Mark, rate or log";

  return (
    <>
      <Button
        id={triggerId}
        ref={placeRef}
        variant="outline"
        css={touchTarget}
        aria-label={
          summary.length ? `Your film: ${summary.join(", ")}` : invitation
        }
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => {
          if (isOpen) closePopup();
          else setOpen(true);
        }}
      >
        {summary.length === 0 && invitation}
        <Box as="span" display="contents" color="imdb-gold">
          {marked.map(({ field, icons: { on: Icon } }) => (
            <Icon key={field} aria-hidden="true" />
          ))}
        </Box>
        <RatingStars rating={rating} />
        <LuChevronDown aria-hidden="true" />
      </Button>
      <FilmControlsPopup
        form={form}
        open={isOpen}
        triggerId={triggerId}
        contentRef={content}
        onClose={() => closePopup()}
      >
        <Text
          fontWeight="semibold"
          mb="3"
          pe={form === "sheet" ? "12" : undefined}
        >
          <Box as="span">{movie.title}</Box>{" "}
          {year && (
            <Box as="span" color="on-muted" fontWeight="normal">
              {year}
            </Box>
          )}
        </Text>
        {controls}
      </FilmControlsPopup>
    </>
  );
}
