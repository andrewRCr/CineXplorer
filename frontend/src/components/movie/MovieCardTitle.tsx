import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { Link } from "react-router";
import { Tooltip } from "@/components/core/chakra/tooltip";
import {
  enterCardZone,
  leaveCardZone,
  noteCardTooltipShown,
  useCardTitleOpenDelay,
} from "./cardTitleTiming";

// the space between the poster and its title, the gutter and half the arrow the library adds to it
const TITLE_GAP_PX = 8;
const TOOLTIP_TRIGGER = '[data-scope="tooltip"][data-part="trigger"]';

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

/**
 * opens a film's full title over its poster: after a shared wait under the pointer, at once on keyboard focus,
 * never on a touch. the card keeps the title's open state itself, since the library says only that a tooltip opens
 * or closes, never why: a title the pointer opened closes on a scroll, and one opened by focus stays with its poster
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
    onPoster: false,
    onTitle: false,
    // a scroll cancels a title still waiting to open: the library's next request is refused
    refuse: false,
  });
  const titleZone = useRef({});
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
        state.refuse = true;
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
    return () => leaveCardZone(zone);
  }, []);

  const onOpenChange = ({ open: next }: { open: boolean }) => {
    const state = record.current;
    if (!next) {
      state.openedBy = null;
      state.refuse = false;
      setWanted(false);
      return;
    }
    if (state.refuse && state.cause === "pointer") {
      state.refuse = false;
      return;
    }
    state.openedBy = state.cause;
    setWanted(true);
  };

  const onFocus = () => {
    record.current.cause = "focus";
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
      // tooltip for a moment, which the newer one, opening just after, would take as a reason to close
      event.preventDefault();
      setTimeout(() => {
        if (state.openedBy && !state.focused && !state.onTitle) {
          state.openedBy = null;
          setWanted(false);
        }
      }, 0);
    } else if (!open && state.openedBy === "focus") {
      // an open focus asked for while the card drew only its poster lapses with the focus
      state.openedBy = null;
      setWanted(false);
    }
  };
  // the library would open a title over another tooltip at once, even under control
  const onPointerSeen = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "touch") return;
    record.current.cause = "pointer";
    if (posterOnly) event.preventDefault();
  };

  return (
    <Tooltip
      content={title}
      open={open}
      onOpenChange={onOpenChange}
      openDelay={openDelay}
      interactive
      closeOnScroll={false}
      positioning={{ placement: "top", flip: true, gutter: TITLE_GAP_PX }}
      contentProps={{
        fontSize: "xs",
        maxW: "min(18rem, calc(100vw - 1rem))",
        position: "relative",
        // the shared tooltip style also scales; the title fades by opacity alone
        _open: { animationName: "fade-in", animationDuration: "200ms" },
        _closed: { animationName: "fade-out", animationDuration: "200ms" },
        // the gap toward the poster counts as the title, so a pointer crossing it slowly keeps it open
        _after: {
          content: '""',
          position: "absolute",
          insetInline: "0",
          height: `calc(${TITLE_GAP_PX}px + var(--arrow-size, 0px) / 2)`,
        },
        css: {
          '&[data-side="top"]::after': { top: "100%" },
          '&[data-side="bottom"]::after': { bottom: "100%" },
        },
        onPointerEnter(event: PointerEvent<HTMLDivElement>) {
          if (event.pointerType === "touch") return;
          record.current.onTitle = true;
          enterCardZone(titleZone.current);
        },
        onPointerLeave() {
          record.current.onTitle = false;
          leaveCardZone(titleZone.current);
        },
      }}
    >
      <Link
        to={to}
        draggable={draggable}
        style={{ display: "block", textDecoration: "none" }}
        onFocus={() => {
          record.current.focused = true;
          onFocus();
        }}
        onBlur={(event) => {
          record.current.focused = false;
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
          state.refuse = false;
          setEngaged(false);
        }}
      >
        {children}
      </Link>
    </Tooltip>
  );
}
