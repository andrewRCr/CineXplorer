import {
  useEffect,
  useEffectEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { Box, Text, useMenuContext } from "@chakra-ui/react";
import { announce } from "@/lib/announcer";
import {
  markOffFill,
  markOffHoverFill,
  markOnFill,
} from "@/theme/color/mark-fills";
import { markIcons } from "./markIcons";

/** long enough to see the mark fill in, and to press another */
const SHOWN_IN_MENU_MS = 500;
const SHOWN_ON_POSTER_MS = 1100;

const marks = {
  user_watched: { icons: markIcons.watched, on: "Watched", off: "Not watched" },
  user_liked: { icons: markIcons.liked, on: "Liked", off: "Like removed" },
  user_on_watchlist: {
    icons: markIcons.watchlist,
    on: "On watchlist",
    off: "Off watchlist",
  },
} as const;

export interface PressedMark {
  field: keyof typeof marks;
  on: boolean;
  /** tells one press from the next */
  press: number;
  /** whether the film's state has it yet */
  isInEffect: boolean;
  /** pressed from a keyboard, whose highlight stays on the mark to show its place */
  byKeyboard: boolean;
}

/**
 * placed inside a menu, closes it once a pressed mark has shown there. another press starts the wait again, and so does
 * the last finger on the menu as it lifts: its own press comes only after that
 */
export function CloseMenuAfterMark({
  press,
  content,
}: {
  press: number | undefined;
  content: RefObject<HTMLElement | null>;
}) {
  const { setOpen } = useMenuContext();
  const close = useEffectEvent(() => setOpen(false));
  useEffect(() => {
    if (press === undefined) return;
    let timer = setTimeout(close, SHOWN_IN_MENU_MS);
    const fingers = new Set<number>();
    const onPointerDown = ({ target, pointerId }: PointerEvent) => {
      if (!(target instanceof Node) || !content.current?.contains(target))
        return;
      fingers.add(pointerId);
      clearTimeout(timer);
    };
    const onRelease = ({ pointerId }: PointerEvent) => {
      if (!fingers.delete(pointerId) || fingers.size) return;
      timer = setTimeout(close, SHOWN_IN_MENU_MS);
    };
    const listening = new AbortController();
    const { signal } = listening;
    window.addEventListener("pointerdown", onPointerDown, { signal });
    window.addEventListener("pointerup", onRelease, { signal });
    window.addEventListener("pointercancel", onRelease, { signal });
    return () => {
      clearTimeout(timer);
      listening.abort();
    };
  }, [press, content]);
  return null;
}

/** how large an icon is drawn in a circle of each size */
const iconSizes = { "32px": "18px", "36px": "20px", "44px": "22px" } as const;

/** the round place an action's icon has over its label, gold behind a mark that is on */
export function ActionCircle({
  size = "32px",
  isOn = false,
  isPressed = false,
  children,
}: {
  size?: keyof typeof iconSizes;
  isOn?: boolean;
  /** just pressed: the icon grows into place */
  isPressed?: boolean;
  children: ReactNode;
}) {
  return (
    <Box
      display="grid"
      placeItems="center"
      boxSize={size}
      borderRadius="full"
      _icon={{ boxSize: iconSizes[size] }}
      bg={isOn ? markOnFill : markOffFill}
      color={isOn ? "imdb-gold" : "inherit"}
      animation={isPressed ? "mark-pop 280ms ease-out" : undefined}
      _motionReduce={{ animation: "none" }}
      css={{
        // gold is lost on the highlight, whose own text color the icon takes
        "[data-highlighted]:not([data-pressed]) > &": {
          bg: "transparent",
          color: "inherit",
        },
        // under a mouse, a button's circle deepens while its mark is off
        ...(!isOn && {
          "@media (hover: hover)": {
            "button:hover:not([aria-disabled=true]) > &": {
              bg: markOffHoverFill,
            },
          },
        }),
      }}
    >
      {children}
    </Box>
  );
}

/**
 * says on a film's poster what a press in its menu did, for a moment, and tells screen readers the same. it goes
 * at once if the mark didn't stay, as when its save fails, and leaves the error notice to say so
 */
export function MarkBadge({
  mark,
  isUndone,
  onDone,
}: {
  mark: PressedMark;
  isUndone: boolean;
  onDone: () => void;
}) {
  const words = marks[mark.field][mark.on ? "on" : "off"];
  const done = useEffectEvent(onDone);
  useEffect(() => {
    if (isUndone) done();
    else announce(words);
  }, [isUndone, words]);
  useEffect(() => {
    const timer = setTimeout(done, SHOWN_ON_POSTER_MS);
    return () => clearTimeout(timer);
  }, []);
  if (isUndone) return null;
  const Icon = marks[mark.field].icons[mark.on ? "on" : "off"];
  return (
    <Box
      // the bright gold on a dark badge, whatever the page's mode
      className="dark"
      aria-hidden="true"
      position="absolute"
      left="50%"
      top="50%"
      transform="translate(-50%, -50%)"
      // over what the card gives its controls, which take presses
      css={{ "&&": { pointerEvents: "none" } }}
      display="grid"
      justifyItems="center"
      gap="1"
      maxW="calc(100% - 1rem)"
      px="3"
      py="2.5"
      borderRadius="xl"
      textAlign="center"
      bg="backdrop"
      color="on-backdrop"
      animation={`mark-badge ${SHOWN_ON_POSTER_MS}ms ease-out both`}
      _motionReduce={{ animation: "none" }}
    >
      <Box color={mark.on ? "imdb-gold" : "inherit"} fontSize="32px">
        <Icon />
      </Box>
      <Text textStyle="xs" fontWeight="semibold">
        {words}
      </Text>
    </Box>
  );
}
