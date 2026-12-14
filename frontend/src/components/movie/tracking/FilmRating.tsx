import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from "react";
import { Box, HStack, IconButton, RatingGroup } from "@chakra-ui/react";
import { LuX } from "react-icons/lu";
import { HalfStarRatingItem } from "@/components/movie/HalfStarRatingItem";
import { touchTarget } from "@/theme/touch-target";
import type { AuthStatus } from "@/types/auth-state";
import { getChangeCount } from "@/lib/session";

interface FilmRatingProps {
  tmdbId: number;
  rating: number | null;
  status: AuthStatus | undefined;
  starSize: RatingGroup.ItemProps["boxSize"];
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
  const { tmdbId, rating, status, starSize, allowAction } = props;
  const authenticated = status === "authenticated";
  const [preview, setPreview] = useState<number | null>(null);
  const pending = useRef<PendingRating | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mode = useRef<"pointer" | "keyboard">("pointer");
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
      maxW="full"
      onBlur={(event) => {
        if (
          !(event.relatedTarget instanceof Node) ||
          !event.currentTarget.contains(event.relatedTarget)
        )
          flush();
      }}
    >
      <HStack align="end" wrap="wrap">
        <RatingGroup.Root
          allowHalf
          count={5}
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
            // clear the generated reference to the omitted label
            aria-labelledby=""
            aria-label="Your rating"
            aria-disabled={!authenticated || undefined}
            opacity={authenticated ? undefined : 0.5}
            onClick={() => queueMicrotask(flush)}
          >
            {[1, 2, 3, 4, 5].map((index) => (
              <HalfStarRatingItem
                key={index}
                index={index}
                disabled={!authenticated}
                aria-disabled={!authenticated || undefined}
                boxSize={starSize}
                fontSize={starSize}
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
                }}
                onPointerValue={(value) => {
                  discard();
                  props.onSave(value * 2);
                }}
              >
                <RatingGroup.ItemIndicator />
              </HalfStarRatingItem>
            ))}
          </RatingGroup.Control>
          <RatingGroup.HiddenInput />
        </RatingGroup.Root>
        {value > 0 && (
          <IconButton
            aria-label="Clear rating"
            size="sm"
            variant="ghost"
            css={touchTarget}
            onClick={() => {
              if (!allowAction()) return;
              discard();
              props.onSave(null);
            }}
          >
            <LuX />
          </IconButton>
        )}
      </HStack>
    </Box>
  );
}
