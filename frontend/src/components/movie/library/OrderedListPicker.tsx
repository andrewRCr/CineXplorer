import {
  Fragment,
  useCallback,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
  type Ref,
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
import type { MovieListItem } from "@/types/movie";
import { OrderedListPickerRow } from "./OrderedListPickerRow";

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

export type OrderedListPickerHandle = {
  getControl: () => HTMLElement | null;
  openAndFocus: () => void;
};

type PickerProps = {
  list: OrderedMovieList;
  read: ReturnType<typeof useOrderedMovieList>;
  onAdd?: (added: Promise<number | undefined>) => void;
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
  const [display, setDisplay] = useState<"button" | "field" | "choices">(
    "button",
  );
  const expanded = display !== "button";
  const desktop = useBreakpointValue({ base: false, md: true }, { ssr: false });
  const button = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const focusOnMount = useRef(false);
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
      getControl: () => field.current ?? button.current,
      openAndFocus: () => {
        if (field.current) field.current.focus({ preventScroll: true });
        else {
          focusOnMount.current = true;
          setDisplay("field");
        }
      },
    }),
    [],
  );

  if (alwaysOpen)
    return (
      <Box w={{ base: "full", md: "80" }}>
        <PickerField list={list} read={read} onAdd={onAdd} ref={attachField} />
      </Box>
    );

  const label =
    list === "next_up" ? "Add a film to Next Up" : "Add a film to Favorites";
  return (
    <HStack flex="1" minW="0">
      {(!expanded || desktop) && arrange}
      <Box
        minW="0"
        w={expanded ? { base: "full", md: "64" } : "8"}
        transition="width 0.2s ease"
        _motionReduce={{ transition: "none" }}
      >
        {expanded ? (
          <PickerField
            list={list}
            read={read}
            onAdd={onAdd}
            ref={attachField}
            showChoices={display === "choices"}
            onClose={(restoreFocus) => {
              if (restoreFocus) {
                flushSync(() => setDisplay("button"));
                button.current?.focus({ preventScroll: true });
              } else setDisplay("button");
            }}
          />
        ) : (
          <Tooltip content={label}>
            <IconButton
              ref={button}
              aria-label={label}
              variant="outline"
              size="sm"
              type="button"
              onClick={() => {
                // Mount and focus inside the tap so iOS can open its keyboard.
                flushSync(() => setDisplay("choices"));
                field.current?.focus({ preventScroll: true });
              }}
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
  showChoices = false,
  onClose,
}: PickerProps & {
  ref: Ref<HTMLInputElement>;
  showChoices?: boolean;
  onClose?: (restoreFocus: boolean) => void;
}) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(showChoices);
  const films = useOrderedListPickerItems(list, text, open);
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
  if (open) {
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
      ? `No films match "${text.trim()}".`
      : null;

  return (
    <Combobox.Root
      w="full"
      size="sm"
      collection={collection}
      value={noSelection}
      inputValue={text}
      open={open}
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
          id,
          { [mark]: true },
          nextUp ? undefined : true,
        );
        onAdd?.(
          saved.then((record) =>
            record?.[mark] && !record.before[mark] ? id : undefined,
          ),
        );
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
              placeholder="Search for a film"
              size="sm"
              borderColor="border-strong-01"
              focusRingColor="ring"
              // A phone's browser zooms the page into a text field under 16px when it takes focus.
              css={{ "@media (hover: none)": { fontSize: "md" } }}
              onChange={(event) => setText(event.currentTarget.value)}
              onBlur={() => {
                if (!text) onClose?.(false);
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
                  onClose(true);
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
