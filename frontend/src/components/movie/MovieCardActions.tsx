import {
  createContext,
  useContext,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Box,
  HStack,
  IconButton,
  Menu,
  Portal,
  Text,
  useMediaQuery,
} from "@chakra-ui/react";
import { LuEllipsis, LuPenLine, LuPlus, LuX } from "react-icons/lu";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useEntryDialog } from "@/hooks/movie/useEntryDialog";
import type { MoviePress } from "@/hooks/movie/useUserMovieState";
import { Tooltip } from "@/components/core/chakra/tooltip";
import { announce } from "@/lib/announcer";
import { noteCardTooltipShown } from "./cardTitleTiming";
import { CloseMenuOnScroll } from "./CloseMenuOnScroll";
import { CloseMenuOnTapOutside } from "./CloseMenuOnTapOutside";
import { holdUnlessMoved } from "./pointerRest";
import type { MovieListItem } from "@/types/movie";
import type {
  OrderedMovieList,
  UserMovieDataPatchSchema,
  UserMovieDataSchema,
} from "@/services/userMovieDataService";

import {
  ActionCircle,
  CloseMenuAfterMark,
  MarkBadge,
  type PressedMark,
} from "./MarkFeedback";
import { markIcons } from "./markIcons";
import { isWatchedLocked, WATCHED_LOCK_EXPLANATION } from "./watchedLock";

// a control's name showing lets the cards' titles open at once
function noteNameShown({ open }: { open: boolean }) {
  if (open) noteCardTooltipShown();
}

// where a card's menu opens from: under its button, between the poster's edges. the button sits in a box the poster's
// size, and the menu takes the left edge, then the right, before it moves to stay in the window.
function underButton(button: HTMLButtonElement | null) {
  if (!button?.offsetParent) return button;
  const poster = button.offsetParent;
  return {
    contextElement: button,
    getBoundingClientRect: () => {
      const { x, width } = poster.getBoundingClientRect();
      const { y, height } = button.getBoundingClientRect();
      return new DOMRect(x, y, width, height);
    },
  };
}

const touchTarget = { minW: "48px", minH: "48px" };
const touchRowItem = {
  ...touchTarget,
  flex: "1 0 auto",
  flexDirection: "column",
  justifyContent: "center",
  gap: "1",
  width: "auto",
  px: "2",
  textStyle: "xs",
  transition: "transform 120ms",
  _active: { transform: "scale(0.9)" },
  _motionReduce: { transition: "none", _active: { transform: "none" } },
  // a mark just pressed shows its change in place of the highlight
  "&[data-pressed]": { bg: "transparent", color: "on-popover" },
} as const;

export type MovieCardListControl =
  { kind: "join-next-up" } | { kind: "leave"; list: OrderedMovieList };

export type PrepareCardLogReturnFocus = (
  id: number,
  opener: HTMLButtonElement,
) => () => HTMLElement | null;

const CardLogReturnFocus = createContext<PrepareCardLogReturnFocus | undefined>(
  undefined,
);

export function CardLogFocusScope({
  prepare,
  children,
}: {
  prepare: PrepareCardLogReturnFocus | undefined;
  children: ReactNode;
}) {
  return <CardLogReturnFocus value={prepare}>{children}</CardLogReturnFocus>;
}

function getNextUpAction(
  state: UserMovieDataSchema,
  title: string,
  save: MovieCardActionsProps["save"],
) {
  const isListed = state.user_next_up;
  return {
    name: isListed ? "Move out of Next Up" : "Add to Next Up",
    label: isListed
      ? `Move ${title} out of Next Up`
      : `Add ${title} to Next Up`,
    onActivate: () => save({ user_next_up: !isListed }),
    icon: isListed ? LuX : LuPlus,
  };
}

function getListAction(
  control: MovieCardListControl | undefined,
  state: UserMovieDataSchema | null | undefined,
  title: string,
  save: MovieCardActionsProps["save"],
  press: MoviePress,
) {
  if (!control || !state) return;
  if (control.kind === "join-next-up") {
    if (!state.user_on_watchlist || state.user_next_up) return;
    return getNextUpAction(state, title, save);
  }
  if (control.list === "next_up") {
    if (!state.user_next_up) return;
    return getNextUpAction(state, title, save);
  }
  if (!state.user_favorite) return;
  return {
    name: "Remove from Favorites",
    label: `Remove ${title} from Favorites`,
    onActivate: () => press("user_favorite", false),
    icon: LuX,
  };
}

interface MovieCardActionsProps {
  movie: MovieListItem;
  state: UserMovieDataSchema;
  press: MoviePress;
  save: (changes: UserMovieDataPatchSchema) => void;
  listControl?: MovieCardListControl;
  actionsRequireVisibleFocus?: boolean;
}
export function MovieCardActions({
  movie,
  state,
  press,
  save,
  listControl,
  actionsRequireVisibleFocus,
}: MovieCardActionsProps) {
  const [hover] = useMediaQuery(["(hover: hover)"], { ssr: false });
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const descriptionId = useId();
  const [showWatchedLock, setShowWatchedLock] = useState(false);
  const presses = useRef(0);
  const byKeyboard = useRef(false);
  const [pressed, setPressed] = useState<PressedMark | null>(null);
  const [badge, setBadge] = useState<PressedMark | null>(null);
  // the film's state takes a press on a moment later. one it then drops, as when its save fails, is forgotten, so the
  // menu stays open and the poster says nothing of it
  const isInEffect = !!pressed && state[pressed.field] === pressed.on;
  if (pressed && pressed.isInEffect !== isInEffect)
    setPressed(isInEffect ? { ...pressed, isInEffect } : null);
  const locked = isWatchedLocked(state);
  const auth = useAuthContext();
  const { open } = useEntryDialog();
  const prepareReturnFocus = useContext(CardLogReturnFocus);
  if (auth?.status !== "authenticated") return null;
  // the list read owns card membership and the controls that leave with it
  const listAction = getListAction(
    listControl,
    movie.user_movie_data,
    movie.title,
    save,
    press,
  );
  // on every other card, Favorites included, the film's own state says whether it's in Next Up
  const isNextUpFromList =
    listControl?.kind === "join-next-up" || listControl?.list === "next_up";
  const listActions = [
    isNextUpFromList ? undefined : getNextUpAction(state, movie.title, save),
    listAction,
  ].filter((action) => action !== undefined);
  // the corner has room for one, and a Favorites card's is its own
  const cornerAction = listActions.at(-1);
  const actions = [
    {
      name: "Watched",
      field: "user_watched",
      icons: markIcons.watched,
    },
    {
      name: "Like",
      field: "user_liked",
      icons: markIcons.liked,
    },
    {
      name: "Watchlist",
      field: "user_on_watchlist",
      icons: markIcons.watchlist,
    },
  ] as const;
  const year = movie.release_date?.slice(0, 4) || null;
  const review = (opener: HTMLButtonElement | null) => {
    const returnFocus = opener && prepareReturnFocus?.(movie.tmdb_id, opener);
    open({
      film: {
        tmdbId: movie.tmdb_id,
        title: movie.title,
        year,
        posterPath: movie.poster_path ?? null,
      },
      dateOn: true,
      filmChangeable: false,
      returnFocus: returnFocus || (() => trigger.current),
      preferReturnFocus: !!returnFocus,
    });
  };
  if (!hover)
    return (
      <Menu.Root
        unmountOnExit
        positioning={{ getAnchorElement: () => underButton(trigger.current) }}
        onOpenChange={({ open }) => {
          if (open) return;
          setShowWatchedLock(false);
          if (!pressed) return;
          setPressed(null);
          setBadge(pressed);
        }}
      >
        {badge && (
          <MarkBadge
            key={badge.press}
            mark={badge}
            isUndone={state[badge.field] !== badge.on}
            onDone={() => setBadge(null)}
          />
        )}
        <CloseMenuAfterMark
          // a lock's explanation stays until the visitor has read it
          press={showWatchedLock ? undefined : pressed?.press}
          content={menu}
        />
        <CloseMenuOnScroll trigger={trigger} />
        <CloseMenuOnTapOutside content={menu} />
        <Menu.Trigger asChild>
          <IconButton
            ref={trigger}
            aria-label={`Actions for ${movie.title}`}
            variant="ghost"
            position="absolute"
            top="0"
            right="0"
            boxSize="48px"
            minW="48px"
            bg="transparent"
            _hover={{ bg: "transparent" }}
            _active={{ bg: "transparent" }}
          >
            <Box
              as="span"
              aria-hidden="true"
              position="absolute"
              top="6px"
              right="6px"
              boxSize="28px"
              borderRadius="full"
              display="grid"
              placeItems="center"
              bg="backdrop"
              color="on-backdrop"
            >
              <LuEllipsis />
            </Box>
          </IconButton>
        </Menu.Trigger>
        <Portal>
          <Menu.Positioner>
            <Menu.Content
              ref={menu}
              _motionReduce={{ animation: "none" }}
              onKeyDownCapture={() => (byKeyboard.current = true)}
              onPointerDownCapture={() => (byKeyboard.current = false)}
              maxW="min(var(--chakra-sizes-xs), calc(100vw - 1rem), var(--available-width, 100vw))"
            >
              <Box px="2" py="1" overflowWrap="anywhere">
                <Text fontWeight="semibold">{movie.title}</Text>
                {year && (
                  <Text color="on-muted" textStyle="xs">
                    {year}
                  </Text>
                )}
              </Box>
              <HStack role="group" gap="0" flexWrap="wrap">
                {actions.map(({ name, field, icons }) => {
                  const isLocked = field === "user_watched" && locked;
                  // a rating still being saved turns Watched on before the film's state says so
                  const isOn = state[field] || isLocked;
                  const Icon = icons[isOn ? "on" : "off"];
                  return (
                    <Menu.CheckboxItem
                      {...touchRowItem}
                      key={field}
                      value={field}
                      valueText={name}
                      checked={state[field]}
                      aria-disabled={isLocked || undefined}
                      aria-describedby={
                        isLocked && showWatchedLock ? descriptionId : undefined
                      }
                      data-pressed={
                        pressed?.field === field && !pressed.byKeyboard
                          ? ""
                          : undefined
                      }
                      closeOnSelect={false}
                      css={{ "&[data-type]": { ps: "2" } }}
                      _disabled={{ opacity: 1 }}
                      onCheckedChange={(checked) => {
                        if (isLocked) {
                          setShowWatchedLock(true);
                          announce(WATCHED_LOCK_EXPLANATION);
                        } else {
                          press(field, checked);
                          setShowWatchedLock(false);
                          presses.current += 1;
                          setPressed({
                            field,
                            on: checked,
                            press: presses.current,
                            isInEffect: false,
                            byKeyboard: byKeyboard.current,
                          });
                        }
                      }}
                    >
                      <ActionCircle
                        key={pressed?.field === field ? pressed.press : 0}
                        isOn={isOn}
                        isPressed={pressed?.field === field}
                      >
                        <Icon />
                      </ActionCircle>
                      <Text>{name}</Text>
                    </Menu.CheckboxItem>
                  );
                })}
                <Menu.Item
                  {...touchRowItem}
                  value="review"
                  valueText="Log"
                  aria-label="Review or log"
                  onSelect={() => review(trigger.current)}
                >
                  <ActionCircle>
                    <LuPenLine />
                  </ActionCircle>
                  <Text>Log</Text>
                </Menu.Item>
              </HStack>
              <Box id={descriptionId}>
                {locked && showWatchedLock && (
                  <Text px="2" py="1" color="on-muted" textStyle="xs">
                    {WATCHED_LOCK_EXPLANATION}
                  </Text>
                )}
              </Box>
              {listActions.map(({ name, icon: Icon, onActivate }) => (
                <Menu.Item
                  {...touchTarget}
                  key={name}
                  value={name}
                  valueText={name}
                  onSelect={onActivate}
                >
                  <Icon />
                  {name}
                </Menu.Item>
              ))}
            </Menu.Content>
          </Menu.Positioner>
        </Portal>
      </Menu.Root>
    );
  const focusSelector = !actionsRequireVisibleFocus
    ? "&:focus-within"
    : listControl?.kind === "join-next-up"
      ? ".group:has(:focus-visible) &"
      : "&:has(:focus-visible)";
  return (
    <Box
      display="contents"
      css={{
        "& > *": { opacity: 0 },
        _groupHover: { "& > *": { opacity: 1 } },
        [focusSelector]: { "& > *": { opacity: 1 } },
        // a control's name is drawn outside the card, so the pointer resting on it is off the card
        '&:has([data-scope="tooltip"][data-state="open"])': {
          "& > *": { opacity: 1 },
        },
      }}
    >
      {cornerAction && (
        <Tooltip
          content={cornerAction.name}
          positioning={{ placement: "top" }}
          onOpenChange={noteNameShown}
        >
          <IconButton
            aria-label={cornerAction.label}
            data-list-membership=""
            position="absolute"
            top="6px"
            right="6px"
            variant="ghost"
            boxSize="28px"
            minW="28px"
            bg="popover"
            color="foreground"
            _hover={{ bg: "popover", color: "tertiary" }}
            onPointerOver={holdUnlessMoved}
            onPointerMove={holdUnlessMoved}
            onClick={cornerAction.onActivate}
          >
            <cornerAction.icon />
          </IconButton>
        </Tooltip>
      )}
      <HStack
        role="group"
        aria-label={`Your actions for ${movie.title}`}
        position="absolute"
        bottom="2"
        left="50%"
        transform="translateX(-50%)"
        gap="1.5"
        bg="popover"
        borderRadius="md"
      >
        {actions.map(({ name, field, icons }) => {
          const isLocked = field === "user_watched" && locked;
          // a rating still being saved turns Watched on before the film's state says so
          const isOn = state[field] || isLocked;
          const Icon = icons[isOn ? "on" : "off"];
          return (
            <Tooltip
              key={name}
              positioning={{ placement: "top" }}
              onOpenChange={noteNameShown}
              content={isLocked ? WATCHED_LOCK_EXPLANATION : name}
            >
              <IconButton
                aria-label={name}
                aria-pressed={state[field]}
                aria-disabled={isLocked || undefined}
                _disabled={{ opacity: 1 }}
                aria-describedby={isLocked ? descriptionId : undefined}
                variant="ghost"
                boxSize="28px"
                minW="28px"
                bg="transparent"
                color={isOn ? "imdb-gold" : "foreground"}
                _hover={{
                  bg: "transparent",
                  color: isOn ? "imdb-gold" : "tertiary",
                }}
                onPointerOver={holdUnlessMoved}
                onPointerMove={holdUnlessMoved}
                onClick={() => {
                  if (!isLocked) press(field, !state[field]);
                }}
              >
                <Icon />
              </IconButton>
            </Tooltip>
          );
        })}
        <Tooltip
          content="Review or log"
          positioning={{ placement: "top" }}
          onOpenChange={noteNameShown}
        >
          <IconButton
            aria-label="Review or log"
            variant="ghost"
            boxSize="28px"
            minW="28px"
            bg="transparent"
            color="foreground"
            _hover={{ bg: "transparent", color: "tertiary" }}
            onPointerOver={holdUnlessMoved}
            onPointerMove={holdUnlessMoved}
            onClick={(event) => review(event.currentTarget)}
          >
            <LuPenLine />
          </IconButton>
        </Tooltip>
        {locked && (
          <Box id={descriptionId} srOnly>
            {WATCHED_LOCK_EXPLANATION}
          </Box>
        )}
      </HStack>
    </Box>
  );
}
