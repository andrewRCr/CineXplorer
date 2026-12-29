import {
  startTransition,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { Link } from "react-router";
import { Tooltip } from "@/components/core/chakra/tooltip";
import {
  filmOpeningClick,
  type FilmOpeningNote,
} from "@/components/navigation/filmOpeningNote";
import { useBackStepLink } from "@/components/navigation/useBackStepLink";
import { earlyMovieDetail } from "@/lib/earlyMovieDetail";
import {
  cardTitleOpenDelay,
  enterCardZone,
  leaveCardZone,
  noteCardTooltipShown,
  trackCardTitleWait,
} from "./cardTitleTiming";
import { pointerMoved } from "./pointerRest";

// how long the pointer may take to cross from the poster to its title, or back
const LEAVE_MS = 150;
const EARLY_REST_MS = 80;
const TITLE_FADE_IN = "fade-in";
// what opens a tooltip of its own on focus: the library's triggers, and the cards' posters
const TOOLTIP_OWNER =
  '[data-scope="tooltip"][data-part="trigger"], [data-card-title]';

type Timer = { current: ReturnType<typeof setTimeout> | undefined };

function stop(timer: Timer) {
  clearTimeout(timer.current);
  timer.current = undefined;
}

function keepExitFade(node: HTMLDivElement | null) {
  if (!node) return;
  const onAnimationCancel = (event: AnimationEvent) => {
    // the tooltip treats a cancellation on its content as the end of the exit
    if (
      event.target === node &&
      event.animationName === TITLE_FADE_IN &&
      node.dataset.state === "closed"
    )
      event.stopImmediatePropagation();
  };
  node.addEventListener("animationcancel", onAnimationCancel, true);
  return () =>
    node.removeEventListener("animationcancel", onAnimationCancel, true);
}

interface MovieCardTitleProps {
  film: FilmOpeningNote;
  readPosterPlace: () => DOMRectReadOnly | undefined;
  /** the film's page */
  to: string;
  draggable?: boolean;
  /** a card drawing only its poster keeps its title shut until it is whole */
  posterOnly: boolean;
  /** the poster */
  children: ReactNode;
}

/**
 * opens a film's full title over its poster: after a shared wait once the pointer moves on it, at once on keyboard
 * focus, never on a touch. the card alone decides when the title opens and closes; the tooltip library only places
 * and draws it, and closes it when another of its tooltips opens or on Escape.
 */
export function MovieCardTitle({
  film,
  readPosterPlace,
  to,
  draggable,
  posterOnly,
  children,
}: MovieCardTitleProps) {
  const { title, tmdb_id } = film;
  const stepLink = useBackStepLink(to, tmdb_id);
  const noteOpening = filmOpeningClick(film, readPosterPlace);
  const [wanted, setWanted] = useState(false);
  const [engaged, setEngaged] = useState(false);
  const linkId = useId();
  const contentId = `${linkId}-title`;
  // what holds the title, read live at each event: keyboard focus on the poster, or the pointer on it or its title
  const facts = useRef({
    onPoster: false,
    onTitle: false,
    focused: false,
    // the poster's focus came from the keyboard
    keyboard: false,
    // a press is under way, so any focus now comes from the pointer
    pressing: false,
    wanted: false,
  });
  const wait: Timer = useRef(undefined);
  const leaving: Timer = useRef(undefined);
  const cancelEarlyWait = useRef<(() => void) | undefined>(undefined);
  const rested = useRef(false);
  const titleZone = useRef({});
  const open = wanted && !posterOnly;

  const leaveEarlyRest = useCallback(() => {
    cancelEarlyWait.current?.();
    if (!rested.current) return;
    rested.current = false;
    earlyMovieDetail.leave(tmdb_id);
  }, [tmdb_id]);
  useLayoutEffect(() => leaveEarlyRest, [leaveEarlyRest]);

  const keyboardHolds = () => facts.current.focused && facts.current.keyboard;
  const pointerHolds = () => facts.current.onPoster || facts.current.onTitle;
  const show = () => {
    stop(wait);
    stop(leaving);
    facts.current.wanted = true;
    setWanted(true);
  };
  const hide = () => {
    stop(wait);
    stop(leaving);
    facts.current.wanted = false;
    setWanted(false);
  };
  // the pointer is off the poster and its title: the title closes once it has had time to cross, unless something
  // still holds it
  const settle = () => {
    if (!facts.current.wanted || keyboardHolds() || pointerHolds()) return;
    stop(leaving);
    leaving.current = setTimeout(() => {
      leaving.current = undefined;
      if (!keyboardHolds() && !pointerHolds()) hide();
    }, LEAVE_MS);
  };

  useEffect(() => {
    if (open) noteCardTooltipShown();
  }, [open]);

  // a title or a wait under the pointer listens for a scroll of the page or of a row
  const listening = engaged || wanted;
  useEffect(() => {
    if (!listening) return;
    const onScroll = () => {
      // a title keyboard focus holds moves with its poster; any other closes, and a wait is cancelled until the
      // pointer moves again
      if (facts.current.wanted) {
        if (!keyboardHolds()) hide();
      } else stop(wait);
    };
    window.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
    });
    return () =>
      window.removeEventListener("scroll", onScroll, { capture: true });
  }, [listening]);

  useEffect(() => trackCardTitleWait(wait), []);

  // a title removed with the pointer on it counts as the pointer leaving it
  useEffect(() => {
    const zone = titleZone.current;
    return () => {
      leaveCardZone(zone);
      stop(wait);
      stop(leaving);
    };
  }, []);

  // a title that closes under the pointer, as on Escape, is taken from under it with no pointer leaving it
  useEffect(() => {
    if (open || !facts.current.onTitle) return;
    facts.current.onTitle = false;
    leaveCardZone(titleZone.current);
  }, [open]);

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "touch" || !pointerMoved(event)) return;
    facts.current.onPoster = true;
    if (
      (event.pointerType === "mouse" || event.pointerType === "pen") &&
      event.buttons === 0 &&
      !rested.current &&
      cancelEarlyWait.current === undefined
    ) {
      const timer = setTimeout(() => {
        cancel();
        rested.current = true;
        earlyMovieDetail.rest(tmdb_id);
      }, EARLY_REST_MS);
      const cancel = () => {
        clearTimeout(timer);
        window.removeEventListener("scroll", cancel, true);
        cancelEarlyWait.current = undefined;
      };
      cancelEarlyWait.current = cancel;
      window.addEventListener("scroll", cancel, {
        capture: true,
        passive: true,
      });
    }
    if (facts.current.wanted) {
      stop(leaving);
      return;
    }
    // no title opens while a mouse button is held, so none can come between a press and its click
    if (posterOnly || event.buttons !== 0 || wait.current !== undefined) return;
    const delay = cardTitleOpenDelay();
    if (delay === 0) {
      show();
      return;
    }
    wait.current = setTimeout(() => {
      wait.current = undefined;
      if (facts.current.onPoster) show();
    }, delay);
  };
  const onPointerLeave = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "touch") return;
    facts.current.onPoster = false;
    leaveEarlyRest();
    stop(wait);
    setEngaged(false);
    settle();
  };
  const onBlur = (event: FocusEvent<HTMLElement>) => {
    facts.current.focused = false;
    facts.current.keyboard = false;
    // focus leaving closes the title, unless the pointer is on the title itself
    if (!facts.current.wanted || facts.current.onTitle) return;
    const next = event.relatedTarget;
    if (next instanceof Element && next.closest(TOOLTIP_OWNER) !== null) {
      // the tooltip opening there closes this one; closing it first would leave the library with no tooltip open
      // for a moment, so this one waits for that render
      setTimeout(() => {
        if (facts.current.wanted && !keyboardHolds() && !facts.current.onTitle)
          startTransition(hide);
      }, 0);
      return;
    }
    hide();
  };

  return (
    <Tooltip
      ref={keepExitFade}
      detached
      ids={{ trigger: linkId, content: contentId }}
      content={title}
      open={open}
      // the card opens its title itself; the library asks only to close it, as another tooltip opens or on Escape
      onOpenChange={({ open: next }) => {
        if (!next) hide();
      }}
      interactive={false}
      closeOnScroll={false}
      // a title too tall for the room on either side slides over its poster rather than past the window's edge
      positioning={{
        placement: "top",
        flip: true,
        overlap: true,
      }}
      contentProps={{
        fontSize: "xs",
        maxW: "min(18rem, calc(100vw - 1rem))",
        // the library leaves pointer events off a tooltip it doesn't track; the card tracks the pointer on its title
        style: { pointerEvents: "auto" },
        // the shared tooltip style also scales; the title fades by opacity alone
        _open: { animationName: TITLE_FADE_IN, animationDuration: "200ms" },
        _closed: { animationName: "fade-out", animationDuration: "200ms" },
        onPointerEnter(event: PointerEvent<HTMLDivElement>) {
          // a title fading out holds no pointer
          if (event.pointerType === "touch" || !open) return;
          facts.current.onTitle = true;
          stop(leaving);
          enterCardZone(titleZone.current);
        },
        onPointerLeave(event: PointerEvent<HTMLDivElement>) {
          if (event.pointerType === "touch") return;
          facts.current.onTitle = false;
          leaveCardZone(titleZone.current);
          settle();
        },
      }}
    >
      <Link
        id={linkId}
        data-card-title=""
        aria-describedby={open ? contentId : undefined}
        to={to}
        {...stepLink}
        draggable={draggable}
        style={{ display: "block", textDecoration: "none" }}
        onFocus={(event) => {
          facts.current.focused = true;
          facts.current.keyboard =
            !facts.current.pressing &&
            event.currentTarget.matches(":focus-visible");
          if (facts.current.keyboard) show();
        }}
        onBlur={onBlur}
        onPointerEnter={(event) => {
          if (event.pointerType === "touch") return;
          facts.current.onPoster = true;
          stop(leaving);
          setEngaged(true);
        }}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        // a drag taking the pointer ends its visit with no leave
        onPointerCancel={onPointerLeave}
        onPointerDown={(event) => {
          cancelEarlyWait.current?.();
          facts.current.pressing = true;
          setTimeout(() => {
            facts.current.pressing = false;
          }, 0);
          if (event.button === 0) hide();
          else stop(wait);
        }}
        // Enter opens the film with no press
        onClick={(event) => {
          hide();
          noteOpening(event);
          stepLink?.onClick(event);
        }}
      >
        {children}
      </Link>
    </Tooltip>
  );
}
