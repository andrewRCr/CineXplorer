import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from "react";
import {
  Box,
  defineStyle,
  IconButton,
  RatingGroup,
  useMediaQuery,
} from "@chakra-ui/react";
import { LuX } from "react-icons/lu";
import { HalfStarRatingItem } from "@/components/movie/HalfStarRatingItem";
import { ratingTranslations } from "@/components/movie/ratingTranslations";
import { touchSize, touchTarget } from "@/theme/touch-target";
import type { AuthStatus } from "@/types/auth-state";
import { getChangeCount } from "@/lib/session";

interface FilmRatingProps {
  tmdbId: number;
  rating: number | null;
  status: AuthStatus | undefined;
  /**
   * in the pop-up, where the stars are larger, each in a larger place to press, and the empty ones take the stronger
   * border to keep their contrast on its raised surface
   */
  inPopup?: boolean;
  flushRef: Ref<() => void>;
  allowAction: () => boolean;
  onSave: (rating: number | null) => void;
}
interface PendingRating {
  value: number;
  tmdbId: number;
  change: number;
}
const RATING_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
  " ",
]);

// the places the stars are pressed in, one against the next. the panel's grow for a finger as far as the panel allows;
// a mouse leaves them no wider than the stars, with Clear beside them.
const popupPlace = defineStyle({ boxSize: "48px" });
const panelPlace = defineStyle({
  boxSize: "32px",
  "@media (hover: none)": { w: "40px", h: "48px" },
});
// Clear is as wide as any touch target, or as the room between the five stars and the pop-up's edge, where that is less
const clearInPopup = defineStyle({
  ...touchTarget,
  lgDown: {
    ...touchSize,
    minW: "min(48px, calc((100cqw - 5 * 48px) / 2 + {spacing.4} - {spacing.1}))",
  },
});

// the panel leaves less room beside its stars as its padding grows with the text, so Clear keeps one size there
const clearInPanel = defineStyle({ boxSize: "24px", minW: "24px" });

export function FilmRating(props: FilmRatingProps) {
  // identity changes discard local input and its timer before another film or user can reuse it
  return (
    <RatingControl
      key={`${props.tmdbId}:${props.status}:${getChangeCount()}`}
      {...props}
    />
  );
}

function RatingControl(props: FilmRatingProps) {
  const { tmdbId, rating, status, inPopup, allowAction } = props;
  const [hover] = useMediaQuery(["(hover: hover)"], { ssr: false });
  const authenticated = status === "authenticated";
  const [preview, setPreview] = useState<number | null>(null);
  const pending = useRef<PendingRating | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mode = useRef<"pointer" | "keyboard">("pointer");
  const stars = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  }, [props]);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      pending.current = null;
    },
    [],
  );

  const discard = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    pending.current = null;
    setPreview(null);
  };
  const flush = () => {
    const next = pending.current;
    discard();
    if (
      !next ||
      next.change !== getChangeCount() ||
      next.tmdbId !== latest.current.tmdbId ||
      latest.current.status !== "authenticated"
    )
      return;
    latest.current.onSave(next.value > 0 ? next.value * 2 : null);
  };
  useImperativeHandle(props.flushRef, () => flush);
  const value = authenticated ? (preview ?? (rating ?? 0) / 2) : 0;
  return (
    <Box
      position="relative"
      css={{ "&:is(:hover, :focus-within) > button": { opacity: 1 } }}
      onBlur={(event) => {
        if (
          !(event.relatedTarget instanceof Node) ||
          !event.currentTarget.contains(event.relatedTarget)
        )
          flush();
      }}
    >
      <RatingGroup.Root
        allowHalf
        count={5}
        translations={ratingTranslations}
        value={value}
        readOnly={!authenticated}
        aria-disabled={!authenticated || undefined}
        onValueChange={({ value: next }) => {
          if (!allowAction()) return;
          clearTimeout(timer.current);
          pending.current = { value: next, tmdbId, change: getChangeCount() };
          setPreview(next);
          if (mode.current === "keyboard")
            timer.current = setTimeout(flush, 500);
        }}
      >
        {/* the value change settles after the click handlers; consume it once afterward */}
        <RatingGroup.Control
          ref={stars}
          // clear the generated reference to the omitted label
          aria-labelledby=""
          aria-label="Your rating"
          aria-disabled={!authenticated || undefined}
          onClick={() => queueMicrotask(flush)}
        >
          {[1, 2, 3, 4, 5].map((index) => (
            <HalfStarRatingItem
              key={index}
              index={index}
              disabled={!authenticated}
              aria-disabled={!authenticated || undefined}
              css={inPopup ? popupPlace : panelPlace}
              focusVisibleRing="outside"
              focusRingColor="ring"
              onPointerMoveCapture={(event) => {
                // the rating group ignores touch leave, so a touch hover would stick
                if (event.pointerType === "touch") event.stopPropagation();
              }}
              onKeyDownCapture={(event) => {
                if (!RATING_KEYS.has(event.key)) return;
                if (!allowAction()) {
                  event.preventDefault();
                  return;
                }
                mode.current = "keyboard";
              }}
              onClickCapture={(event) => {
                if (!allowAction()) {
                  event.preventDefault();
                  event.stopPropagation();
                  return;
                }
                mode.current = "pointer";
                if (hover) return;

                const bounds = event.currentTarget.getBoundingClientRect();
                const positioned = event.detail !== 0 && bounds.width !== 0;
                const next =
                  index -
                  (positioned && event.clientX < bounds.left + bounds.width / 2
                    ? 0.5
                    : 0);
                if (positioned && next !== value) return;

                // handle a repeated value or a positionless press before the group can save it
                discard();
                props.onSave(next === value ? null : next * 2);
                event.preventDefault();
                event.stopPropagation();
              }}
              onPointerValue={(value) => {
                discard();
                props.onSave(value * 2);
              }}
            >
              <RatingGroup.ItemIndicator
                boxSize={inPopup ? "40px" : "32px"}
                css={
                  inPopup
                    ? { "& [data-bg]": { color: "border-strong-02" } }
                    : undefined
                }
              />
            </HalfStarRatingItem>
          ))}
        </RatingGroup.Control>
        <RatingGroup.HiddenInput />
      </RatingGroup.Root>
      {hover && value > 0 && (
        <IconButton
          aria-label="Clear rating"
          size="2xs"
          variant="ghost"
          css={inPopup ? clearInPopup : clearInPanel}
          position="absolute"
          insetInlineStart="full"
          ms="1"
          top="50%"
          transform="translateY(-50%)"
          opacity={0}
          onClick={(event) => {
            if (!allowAction()) return;
            discard();
            // Clear goes with the rating; focus it held moves to the first star, where Tab finds a cleared rating
            if (event.currentTarget === document.activeElement)
              stars.current
                ?.querySelector<HTMLElement>('[role="radio"]')
                ?.focus();
            props.onSave(null);
          }}
        >
          <LuX />
        </IconButton>
      )}
    </Box>
  );
}
