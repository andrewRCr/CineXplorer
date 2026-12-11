import { useId, useRef } from "react";
import {
  Box,
  HStack,
  IconButton,
  Menu,
  Portal,
  Text,
  useMediaQuery,
} from "@chakra-ui/react";
import {
  LuCheck,
  LuEllipsis,
  LuEye,
  LuHeart,
  LuLockKeyhole,
  LuPenLine,
  LuPlus,
  LuX,
} from "react-icons/lu";
import { RiPlayListAddLine, RiPlayListFill } from "react-icons/ri";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useEntryDialog } from "@/hooks/movie/useEntryDialog";
import type { MoviePress } from "@/hooks/movie/useUserMovieState";
import { Tooltip } from "@/components/core/chakra/tooltip";
import { noteCardTooltipShown } from "./cardTitleTiming";
import type { MovieListItem } from "@/types/movie";
import type {
  OrderedMovieList,
  UserMovieDataPatchSchema,
  UserMovieDataSchema,
} from "@/services/userMovieDataService";

import { markIcons } from "./markIcons";
import { isWatchedLocked, WATCHED_LOCK_EXPLANATION } from "./watchedLock";

// a control's name showing lets the cards' titles open at once
function noteNameShown({ open }: { open: boolean }) {
  if (open) noteCardTooltipShown();
}

export type MovieCardListControl =
  { kind: "join-next-up" } | { kind: "leave"; list: OrderedMovieList };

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
    return {
      name: "Add to Next Up",
      label: `Add ${title} to Next Up`,
      onActivate: () => save({ user_next_up: true }),
      icon: LuPlus,
    };
  }
  if (control.list === "next_up") {
    if (!state.user_next_up) return;
    return {
      name: "Move out of Next Up",
      label: `Move ${title} out of Next Up`,
      onActivate: () => save({ user_next_up: false }),
      icon: LuX,
    };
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
  const descriptionId = useId();
  const locked = isWatchedLocked(state);
  const auth = useAuthContext();
  const { open } = useEntryDialog();
  if (auth?.status !== "authenticated") return null;
  // the list read owns card membership and the controls that leave with it
  const listAction = getListAction(
    listControl,
    movie.user_movie_data,
    movie.title,
    save,
    press,
  );
  const actions = [
    {
      name: "Watched",
      field: "user_watched",
      icon: <LuEye />,
      icons: markIcons.watched,
    },
    {
      name: "Like",
      field: "user_liked",
      icon: <LuHeart />,
      icons: markIcons.liked,
    },
    {
      name: "Watchlist",
      field: "user_on_watchlist",
      icons: markIcons.watchlist,
      icon: state.user_on_watchlist ? (
        <RiPlayListFill />
      ) : (
        <RiPlayListAddLine />
      ),
    },
  ] as const;
  const review = () =>
    open({
      film: {
        tmdbId: movie.tmdb_id,
        title: movie.title,
        year: movie.release_date?.slice(0, 4) || null,
        posterPath: movie.poster_path ?? null,
      },
      dateOn: true,
      filmChangeable: false,
      returnFocus: () => trigger.current,
    });
  if (!hover)
    return (
      <Box position="absolute" top="6px" right="6px">
        <Menu.Root unmountOnExit>
          <Menu.Trigger asChild>
            <IconButton
              ref={trigger}
              aria-label={`Actions for ${movie.title}`}
              variant="ghost"
              boxSize="32px"
              minW="32px"
              bg="popover"
              color="foreground"
              _hover={{ bg: "popover" }}
            >
              <LuEllipsis />
            </IconButton>
          </Menu.Trigger>
          <Portal>
            <Menu.Positioner>
              <Menu.Content>
                {listAction && (
                  <Menu.Item
                    value="list-membership"
                    minH="8"
                    minW="8"
                    onSelect={listAction.onActivate}
                  >
                    <listAction.icon />
                    {listAction.name}
                  </Menu.Item>
                )}
                {actions.map(({ name, field, icon }) => {
                  const isLocked = field === "user_watched" && locked;
                  return (
                    <Menu.CheckboxItem
                      key={field}
                      value={field}
                      checked={state[field]}
                      aria-disabled={isLocked || undefined}
                      closeOnSelect={!isLocked}
                      _disabled={{ opacity: 1 }}
                      onCheckedChange={() => {
                        if (!isLocked) press(field, !state[field]);
                      }}
                    >
                      {isLocked ? <LuLockKeyhole /> : icon}
                      <Box>
                        <Text>{name}</Text>
                        {isLocked && (
                          <Text fontSize="xs">{WATCHED_LOCK_EXPLANATION}</Text>
                        )}
                      </Box>
                      <Menu.ItemIndicator ms="auto">
                        <LuCheck />
                      </Menu.ItemIndicator>
                    </Menu.CheckboxItem>
                  );
                })}
                <Menu.Item value="review" onSelect={review}>
                  <LuPenLine />
                  Review or log
                </Menu.Item>
              </Menu.Content>
            </Menu.Positioner>
          </Portal>
        </Menu.Root>
      </Box>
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
      }}
    >
      {listAction && (
        <Tooltip
          content={listAction.name}
          positioning={{ placement: "top" }}
          onOpenChange={noteNameShown}
        >
          <IconButton
            aria-label={listAction.label}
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
            onClick={listAction.onActivate}
          >
            <listAction.icon />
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
          const Icon = isLocked
            ? LuLockKeyhole
            : icons[state[field] ? "on" : "off"];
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
                color={state[field] ? "tertiary" : "foreground"}
                _hover={{ bg: "transparent", color: "tertiary" }}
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
            onClick={review}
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
