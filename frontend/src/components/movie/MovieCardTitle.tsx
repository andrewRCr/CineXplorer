import {
  startTransition,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type FocusEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { useTooltipContext } from "@chakra-ui/react";
import { Link } from "react-router";
import { Tooltip } from "@/components/core/chakra/tooltip";
import {
  cardTitleOpenDelay,
  enterCardZone,
  leaveCardZone,
  noteCardTooltipShown,
  useCardTitleOpenDelay,
} from "./cardTitleTiming";
import { pointerAtRest } from "./pointerRest";

// the library adds half the arrow's height to this gutter
const TITLE_GUTTER_PX = 8;
const TOOLTIP_TRIGGER = '[data-scope="tooltip"][data-part="trigger"]';

type Wait = { current: ReturnType<typeof setTimeout> | undefined };

function stopWaiting(wait: Wait) {
  clearTimeout(wait.current);
  wait.current = undefined;
}

interface MovieCardTitleProps {
  title: string;
  /** the film's page */
  to: string;
  draggable?: boolean;
  /** a card drawing only its poster keeps its title shut until it is whole */
  posterOnly: boolean;
  /** the poster */
  children: ReactNode;
}

function TitleTrigger({
  cancelCloseRef,
  ...props
}: ComponentProps<typeof Link> & { cancelCloseRef: RefObject<() => void> }) {
  const { getContentProps } = useTooltipContext();
  useLayoutEffect(() => {
    cancelCloseRef.current = () => {
      // the library's content entry handler cancels the pointer close and accepts no event, even though
      // its React props type expects one
      const resume = getContentProps().onPointerEnter as
        (() => void) | undefined;
      resume?.();
    };
  });
  return <Link {...props} />;
}

/**
 * opens a film's full title over its poster: after a shared wait under the pointer, at once on keyboard focus,
 * never on a touch. the card keeps the title's open state itself, since the library says only that a tooltip opens
 * or closes, never why: a title the pointer opened closes on a scroll, and one opened by focus stays with its poster.
 */
export function MovieCardTitle({
  title,
  to,
  draggable,
  posterOnly,
  children,
}: MovieCardTitleProps) {
  const openDelay = useCardTitleOpenDelay();
  const [wanted, setWanted] = useState(false);
  const [engaged, setEngaged] = useState(false);
  const record = useRef({
    // what last reached the poster, and so what any open the library asks for now came from
    cause: null as "pointer" | "focus" | null,
    openedBy: null as "pointer" | "focus" | null,
    focused: false,
    // the poster's focus came from the keyboard
    keyboard: false,
    onPoster: false,
    onTitle: false,
    // a scroll cancelled the title's wait under the pointer. the library would wait again from the pointer's next
    // move, but once its request is refused it waits for the pointer to leave, so the card refuses its requests and
    // runs the new wait itself.
    cancelled: false,
  });
  const ownWait: Wait = useRef(undefined);
  const titleZone = useRef({});
  const cancelCloseRef = useRef(() => {});
  const open = wanted && !posterOnly;

  useEffect(() => {
    if (open) noteCardTooltipShown();
  }, [open]);

  // a title or a wait under the pointer listens for a scroll of the page or of a row
  const listening = engaged || open;
  useEffect(() => {
    if (!listening) return;
    const onScroll = () => {
      const state = record.current;
      if (state.openedBy === "pointer") {
        state.openedBy = null;
        setWanted(false);
      } else if (!state.openedBy && state.onPoster && !posterOnly) {
        state.cancelled = true;
        stopWaiting(ownWait);
      }
    };
    window.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
    });
    return () =>
      window.removeEventListener("scroll", onScroll, { capture: true });
  }, [listening, posterOnly]);

  // a title removed with the pointer on it counts as the pointer leaving it
  useEffect(() => {
    const zone = titleZone.current;
    const wait = ownWait;
    return () => {
      leaveCardZone(zone);
      stopWaiting(wait);
    };
  }, []);

  // a title that closes under the pointer, as on Escape, is taken from under it with no pointer leaving it
  useEffect(() => {
    if (open || !record.current.onTitle) return;
    record.current.onTitle = false;
    leaveCardZone(titleZone.current);
  }, [open]);

  const onOpenChange = ({ open: next }: { open: boolean }) => {
    const state = record.current;
    if (!next) {
      // a close while the wait is cancelled, as another tooltip opens, ends the card's wait but not the cancel: the
      // pointer's next move waits again until the pointer leaves
      state.openedBy = null;
      stopWaiting(ownWait);
      setWanted(false);
      return;
    }
    if (state.cancelled && state.cause === "pointer") return;
    state.cancelled = false;
    stopWaiting(ownWait);
    // the pointer coming back to a title keyboard focus holds cancels the library's close; the title stays the
    // keyboard's, so a scroll leaves it open
    if (!(open && state.openedBy === "focus" && state.keyboard))
      state.openedBy = state.cause;
    setWanted(true);
  };

  // keyboard focus on the poster keeps its title once the pointer is off both poster and title, whichever came first.
  // the library's own leave handlers run after the card's and start the close, so a leave hands over once they have.
  const keepForKeyboard = () => {
    const state = record.current;
    if (!open || !state.keyboard || state.onPoster || state.onTitle) return;
    state.openedBy = "focus";
    cancelCloseRef.current();
  };
  const onBlur = (event: FocusEvent<HTMLElement>) => {
    const state = record.current;
    const next = event.relatedTarget;
    const toTooltip =
      next instanceof Element && next.closest(TOOLTIP_TRIGGER) !== null;
    if (open && !toTooltip && state.onTitle) {
      // a visitor reading the title keeps it as focus moves to something that shows no name of its own
      event.preventDefault();
    } else if (open && toTooltip) {
      // the tooltip opening there closes this one. closing it here first would leave the library with no open
      // tooltip for a moment, which the newer one, opening just after, would take as a reason to close.
      event.preventDefault();
      setTimeout(() => {
        if (state.openedBy && !state.focused && !state.onTitle) {
          state.openedBy = null;
          // by now the newer tooltip has asked to open, if it will. a close in the same render as its opening
          // would close it too, so this one waits for that render.
          startTransition(() => setWanted(false));
        }
      }, 0);
    } else if (!open && state.openedBy === "focus") {
      // an open focus asked for while the card drew only its poster lapses with the focus
      state.openedBy = null;
      setWanted(false);
    }
  };
  const openAfterWait = () => {
    ownWait.current = undefined;
    const state = record.current;
    if (!state.cancelled || !state.onPoster) return;
    state.cancelled = false;
    state.openedBy = "pointer";
    setWanted(true);
  };
  // the library would open a title over another tooltip at once, even under control. after a cancelled wait, the
  // pointer's next move starts the card's own.
  const onPointerSeen = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "touch") return;
    // a poster that comes under a resting pointer opens nothing until the pointer moves. one whose title keyboard
    // focus holds open passes it on, so the library cancels the close it started as the pointer left the title.
    if (pointerAtRest(event) && !(open && record.current.keyboard)) {
      event.preventDefault();
      return;
    }
    const state = record.current;
    state.cause = "pointer";
    if (posterOnly) event.preventDefault();
    if (state.cancelled && ownWait.current === undefined)
      ownWait.current = setTimeout(openAfterWait, cardTitleOpenDelay());
  };

  return (
    <Tooltip
      content={title}
      open={open}
      onOpenChange={onOpenChange}
      openDelay={openDelay}
      interactive
      closeOnScroll={false}
      // a title too tall for the room on either side slides over its poster rather than past the window's edge
      positioning={{
        placement: "top",
        flip: true,
        overlap: true,
        gutter: TITLE_GUTTER_PX,
      }}
      contentProps={{
        fontSize: "xs",
        maxW: "min(18rem, calc(100vw - 1rem))",
        position: "relative",
        // the shared tooltip style also scales; the title fades by opacity alone
        _open: { animationName: "fade-in", animationDuration: "200ms" },
        _closed: { animationName: "fade-out", animationDuration: "200ms" },
        // the bridge covers the gutter and half the shared arrow size, with a pixel for placement rounding
        _after: {
          content: '""',
          position: "absolute",
          insetInline: "0",
          height: `calc(${TITLE_GUTTER_PX}px + var(--arrow-size) / 2 + 1px)`,
        },
        css: {
          "--arrow-size": "sizes.2",
          '& > [data-part="arrow"]': { "--arrow-size": "inherit" },
          '&[data-side="top"]::after': { top: "100%" },
          '&[data-side="bottom"]::after': { bottom: "100%" },
        },
        onPointerEnter(event: PointerEvent<HTMLDivElement>) {
          // a title fading out holds no pointer
          if (event.pointerType === "touch" || !open) return;
          record.current.onTitle = true;
          enterCardZone(titleZone.current);
        },
        onPointerLeave() {
          record.current.onTitle = false;
          leaveCardZone(titleZone.current);
          queueMicrotask(keepForKeyboard);
        },
      }}
    >
      <TitleTrigger
        to={to}
        draggable={draggable}
        cancelCloseRef={cancelCloseRef}
        style={{ display: "block", textDecoration: "none" }}
        onFocus={(event) => {
          record.current.focused = true;
          record.current.keyboard =
            event.currentTarget.matches(":focus-visible");
          record.current.cause = "focus";
          keepForKeyboard();
        }}
        onBlur={(event) => {
          record.current.focused = false;
          record.current.keyboard = false;
          onBlur(event);
        }}
        onPointerMove={onPointerSeen}
        onPointerOver={onPointerSeen}
        onPointerEnter={(event) => {
          if (event.pointerType === "touch") return;
          record.current.onPoster = true;
          setEngaged(true);
        }}
        onPointerLeave={() => {
          const state = record.current;
          state.onPoster = false;
          state.cancelled = false;
          stopWaiting(ownWait);
          setEngaged(false);
          queueMicrotask(keepForKeyboard);
        }}
      >
        {children}
      </TitleTrigger>
    </Tooltip>
  );
}
