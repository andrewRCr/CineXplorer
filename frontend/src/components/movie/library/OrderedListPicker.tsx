import {
  Fragment,
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import {
  Box,
  Combobox,
  HStack,
  IconButton,
  Input,
  InputGroup,
  Portal,
  Text,
  createListCollection,
  useBreakpointValue,
} from "@chakra-ui/react";
import { LuPlus, LuSearch } from "react-icons/lu";
import { Tooltip } from "@/components/core/chakra/tooltip";
import { useQueryClient } from "@tanstack/react-query";
import type { useOrderedMovieList } from "@/hooks/movie/useListMove";
import { useOrderedListPickerItems } from "@/hooks/movie/useOrderedListPickerItems";
import {
  saveWithResult,
  useConfirmedMovieRecords,
  usePendingListAdds,
} from "@/hooks/movie/useUserMovieState";
import type { OrderedMovieList } from "@/services/userMovieDataService";
import { pressArea, pressRoom, touchTarget } from "@/theme/touch-target";
import type { MovieListItem } from "@/types/movie";
import { hideableFocusRing, hideFocusRing } from "./hideableFocusRing";
import { OrderedListPickerRow } from "./OrderedListPickerRow";
import type { FieldFill } from "@/theme/field-fill";

type FilmChoice = {
  value: string;
  label: string;
  disabled: boolean;
  film: MovieListItem;
  status: string;
};

type RetryChoice = {
  value: string;
  label: string;
  disabled?: boolean;
  message: string;
  retry: () => unknown;
};

const noSelection: string[] = [];
const pointerCannotHover = () => window.matchMedia("(hover: none)").matches;

type PickerDraft = { text: string; open: boolean };
type PickerCloseReason = "blur" | "escape" | "choice";
export type PickerHandoff = PickerDraft & { chosenFilms: ReadonlySet<number> };

export type OrderedListPickerHandle = {
  getFocusTarget: () => HTMLElement | null;
  getHandoff: () => PickerHandoff;
  openAndFocus: (draft: PickerDraft, chosenFilmArrived: boolean) => void;
};

type PickerProps = {
  list: OrderedMovieList;
  read: ReturnType<typeof useOrderedMovieList>;
  onAdd?: (added: Promise<number | undefined>, chosenId: number) => void;
};

export function OrderedListPicker({
  list,
  read,
  onAdd,
  ref,
  alwaysOpen = false,
  arrange,
}: PickerProps & {
  ref?: Ref<OrderedListPickerHandle>;
  alwaysOpen?: boolean;
  arrange?: ReactNode;
}) {
  const [display, setDisplay] = useState<
    "button" | "field" | "revealing" | "choices"
  >("button");
  const expanded = display !== "button";
  const draftRef = useRef<PickerDraft>({ text: "", open: false });
  const chosenFilms = useRef(new Set<number>());
  const [initialDraft, setInitialDraft] = useState<PickerDraft>();
  const desktop = useBreakpointValue({ base: false, md: true }, { ssr: false });
  const button = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const reveal = useRef<Animation | null>(null);
  const quietFocus = useRef<{ hideFocusRing: boolean } | null>(null);
  const focusOnMount = useRef(false);
  const getFocusTarget = useCallback((hideFocusRing = false) => {
    if (field.current) return field.current;
    if (button.current) {
      quietFocus.current = { hideFocusRing };
      queueMicrotask(() => {
        quietFocus.current = null;
      });
    }
    return button.current;
  }, []);
  const attachField = useCallback((input: HTMLInputElement | null) => {
    field.current = input;
    if (input && focusOnMount.current) {
      focusOnMount.current = false;
      input.focus({ preventScroll: true });
    }
  }, []);
  useImperativeHandle(
    ref,
    () => ({
      getFocusTarget,
      getHandoff: () => ({
        ...draftRef.current,
        chosenFilms: chosenFilms.current,
      }),
      openAndFocus: ({ text, open }, chosenFilmArrived) => {
        const touchChoice = chosenFilmArrived && pointerCannotHover();
        if (field.current || touchChoice) {
          getFocusTarget(touchChoice)?.focus({ preventScroll: true });
        } else {
          focusOnMount.current = true;
          setInitialDraft({ text, open });
          setDisplay("field");
        }
      },
    }),
    [getFocusTarget],
  );

  function openFromButton(trigger: HTMLButtonElement) {
    const box = frame.current;
    const origin =
      box?.animate &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? trigger.getBoundingClientRect()
        : null;

    // Mount and focus inside the tap so iOS can open its keyboard.
    flushSync(() => setDisplay(origin ? "revealing" : "choices"));
    field.current?.focus({ preventScroll: true });
    if (!box || !origin) return;

    const bounds = box.getBoundingClientRect();
    const left = Math.max(0, origin.left - bounds.left);
    const right = Math.max(0, bounds.right - origin.right);
    const animation = box.animate(
      [
        { clipPath: `inset(0 ${right}px 0 ${left}px)` },
        { clipPath: "inset(0)" },
      ],
      { duration: 200, easing: "ease" },
    );
    reveal.current = animation;
    animation.onfinish = () => {
      if (reveal.current !== animation) return;
      reveal.current = null;
      setDisplay("choices");
    };
  }

  function closeField(reason: PickerCloseReason) {
    reveal.current?.cancel();
    reveal.current = null;
    setInitialDraft(undefined);
    if (reason !== "blur") {
      flushSync(() => setDisplay("button"));
      getFocusTarget(reason === "choice")?.focus({ preventScroll: true });
    } else setDisplay("button");
  }

  if (alwaysOpen)
    return (
      <Box w={{ base: "full", md: "80" }}>
        <PickerField
          list={list}
          read={read}
          draftRef={draftRef}
          onAdd={(result, chosenId) => {
            // A read can show the choice before the save responds.
            const chosen = chosenFilms.current;
            chosen.add(chosenId);
            const settled = result.then((id) => {
              if (id === undefined) chosen.delete(chosenId);
              return id;
            });
            onAdd?.(settled, chosenId);
          }}
          ref={attachField}
        />
      </Box>
    );

  const label =
    list === "next_up" ? "Add a film to Next Up" : "Add a film to Favorites";
  return (
    <HStack
      flex="1"
      // open, the field keeps room for its hint, and takes a line of its own where the heading leaves less
      minW={expanded ? "8.25rem" : "0"}
      flexWrap="wrap"
      gap={`max({spacing.2}, ${pressRoom("{sizes.9}")})`}
    >
      {(!expanded || desktop) && arrange}
      <Box ref={frame} minW="0" w={expanded ? { base: "full", md: "64" } : "8"}>
        {expanded ? (
          <PickerField
            list={list}
            read={read}
            onAdd={onAdd}
            ref={attachField}
            // the section header's field sits on the page
            fill="field-01"
            initialDraft={initialDraft}
            showChoices={display === "choices" || display === "revealing"}
            revealing={display === "revealing"}
            onClose={closeField}
          />
        ) : (
          <Tooltip content={label}>
            <IconButton
              ref={button}
              aria-label={label}
              variant="outline"
              size="sm"
              type="button"
              {...hideableFocusRing}
              css={[hideableFocusRing.css, pressArea()]}
              onFocus={(event) => {
                if (!quietFocus.current) return;
                // The tooltip respects defaultPrevented for returned focus.
                event.preventDefault();
                // The button can inherit focus visibility from the typed search.
                if (quietFocus.current.hideFocusRing)
                  hideFocusRing(event.currentTarget);
              }}
              onClick={(event) => openFromButton(event.currentTarget)}
            >
              <LuPlus aria-hidden="true" />
            </IconButton>
          </Tooltip>
        )}
      </Box>
    </HStack>
  );
}

function PickerField({
  list,
  read,
  ref,
  onAdd,
  draftRef,
  initialDraft,
  showChoices = false,
  revealing = false,
  onClose,
  fill = "field-02",
}: PickerProps & {
  ref: Ref<HTMLInputElement>;
  /** the field's fill for the surface it sits on */
  fill?: FieldFill;
  draftRef?: RefObject<PickerDraft>;
  initialDraft?: PickerDraft;
  showChoices?: boolean;
  revealing?: boolean;
  onClose?: (reason: PickerCloseReason) => void;
}) {
  const [text, setText] = useState(initialDraft?.text ?? "");
  const [open, setOpen] = useState(initialDraft?.open ?? showChoices);
  useLayoutEffect(() => {
    if (draftRef) draftRef.current = { text, open };
  }, [draftRef, text, open]);
  const films = useOrderedListPickerItems(list, text, open);
  const showList = open && !revealing;
  const client = useQueryClient();
  const records = useConfirmedMovieRecords();
  const nextUp = list === "next_up";
  const name = nextUp ? "Next Up" : "Favorites";
  const mark = nextUp ? "user_next_up" : "user_favorite";
  const pending = usePendingListAdds(mark);
  const searching = text.trim().length >= 2;
  const heading = searching
    ? "Films"
    : nextUp
      ? "Recently added to your watchlist"
      : "Your highest rated";

  const retries: RetryChoice[] = [];
  const results: FilmChoice[] = [];
  let showWatchedNotice = false;
  if (showList) {
    if (read.isError)
      retries.push({
        value: "retry-order",
        label: `Retry loading ${name}`,
        message: `Couldn't load ${name}.`,
        disabled: read.isFetching,
        retry: read.retry,
      });
    if (films.error)
      retries.push({
        value: "retry-films",
        label: "Retry loading films",
        message: "Couldn't load these films.",
        retry: films.retry,
      });
    if (!films.error && !films.isSearching) {
      const confirmed = new Map(
        records.flatMap((record) =>
          record ? [[record.tmdb_id, record] as const] : [],
        ),
      );
      const positions = new Map(
        read.data?.results?.map(({ tmdb_id }, index) => [tmdb_id, index + 1]),
      );
      const current = read.isSuccess && read.isCurrent();
      for (const film of films.items) {
        const state = confirmed.get(film.tmdb_id) ?? film.user_movie_data;
        const position = positions.get(film.tmdb_id);
        const saving = pending.includes(film.tmdb_id);
        const member = position !== undefined || (!current && state?.[mark]);
        const status = member
          ? `In ${name}${position && !read.isError ? ` at #${position}` : ""}`
          : saving
            ? `Adding to ${name}…`
            : nextUp && searching && state?.user_on_watchlist
              ? "On your watchlist"
              : (searching || nextUp) && state?.user_watched
                ? "Watched"
                : "";
        const year = film.release_date?.slice(0, 4);
        results.push({
          value: String(film.tmdb_id),
          label: [film.title, year, status].filter(Boolean).join(", "),
          disabled: saving || !!member,
          film,
          status,
        });
        if (!nextUp && !state?.user_watched) showWatchedNotice = true;
      }
    }
  }

  const collection = createListCollection<FilmChoice | RetryChoice>({
    items: [...retries, ...results],
    itemToValue: (item) => item.value,
    itemToString: (item) => item.label,
    isItemDisabled: (item) => !!item.disabled,
  });
  const message = films.isSearching
    ? "Searching…"
    : searching && !films.error && results.length === 0
      ? `No films match “${text.trim()}”.`
      : null;

  return (
    <Combobox.Root
      w="full"
      size="sm"
      collection={collection}
      value={noSelection}
      inputValue={text}
      open={showList}
      openOnClick
      allowCustomValue
      closeOnSelect={false}
      selectionBehavior="preserve"
      positioning={{
        strategy: "fixed",
        placement: "bottom-start",
        flip: false,
        sameWidth: true,
      }}
      onOpenChange={({ open }) => setOpen(open)}
      onSelect={({ itemValue }) => {
        const choice = collection.find(itemValue);
        if (!choice || choice.disabled) return;
        if ("retry" in choice) {
          void choice.retry();
          return;
        }
        const id = choice.film.tmdb_id;
        const saved = saveWithResult(
          client,
          choice.film,
          { [mark]: true },
          nextUp ? undefined : true,
        );
        onAdd?.(
          saved.then((record) =>
            record?.[mark] && !record.before[mark] ? id : undefined,
          ),
          id,
        );
        if (onClose && pointerCannotHover()) {
          onClose("choice");
          return;
        }
        setText("");
        setOpen(false);
      }}
      lazyMount
      unmountOnExit
    >
      <Combobox.Label srOnly>Add a film to {name}</Combobox.Label>
      <Combobox.Control>
        <InputGroup
          startElement={<LuSearch aria-hidden="true" />}
          startElementProps={{ color: "on-muted" }}
        >
          <Combobox.Input asChild>
            <Input
              ref={ref}
              placeholder="Find a film"
              size="sm"
              bg={fill}
              borderColor="border-strong-01"
              focusRingColor="ring"
              onChange={(event) => setText(event.currentTarget.value)}
              onBlur={() => {
                if (!text) onClose?.("blur");
                else if (revealing) setOpen(false);
              }}
              onKeyDown={(event) => {
                if (event.key !== "Escape" || event.nativeEvent.isComposing)
                  return;
                if (open) {
                  event.preventDefault();
                  setOpen(false);
                } else if (text) {
                  event.preventDefault();
                  setText("");
                } else if (onClose) {
                  event.preventDefault();
                  onClose("escape");
                }
              }}
            />
          </Combobox.Input>
        </InputGroup>
      </Combobox.Control>
      <Portal>
        <Combobox.Positioner>
          <Combobox.Content
            borderWidth="1px"
            maxH="min(var(--available-height), 70dvh)"
            overscrollBehaviorY="contain"
            onPointerDownCapture={(event) => {
              // Canceling the touch pointer press can suppress WebKit's click.
              if (event.pointerType === "touch") event.stopPropagation();
            }}
            onMouseDown={(event) => event.preventDefault()}
          >
            {retries.map((choice) => (
              <Fragment key={choice.value}>
                <Text role="status" px="2">
                  {choice.message}
                </Text>
                <Combobox.Item
                  item={choice}
                  aria-label={choice.label}
                  cursor="pointer"
                  css={touchTarget}
                >
                  <Combobox.ItemText textDecoration="underline">
                    Retry
                  </Combobox.ItemText>
                </Combobox.Item>
              </Fragment>
            ))}
            {message && (
              <Combobox.Empty role="status">{message}</Combobox.Empty>
            )}
            {results.length > 0 && (
              <Combobox.ItemGroup>
                <Combobox.ItemGroupLabel>{heading}</Combobox.ItemGroupLabel>
                {showWatchedNotice && (
                  <Text px="2" pb="2" color="on-muted">
                    Adding a film you haven't watched marks it watched and takes
                    it off your watchlist.
                  </Text>
                )}
                {results.map((choice) => (
                  <Combobox.Item
                    key={choice.value}
                    item={choice}
                    cursor="pointer"
                  >
                    <OrderedListPickerRow
                      film={choice.film}
                      status={choice.status}
                    />
                  </Combobox.Item>
                ))}
              </Combobox.ItemGroup>
            )}
          </Combobox.Content>
        </Combobox.Positioner>
      </Portal>
    </Combobox.Root>
  );
}
