import { Fragment, useState, type Ref } from "react";
import {
  Combobox,
  Input,
  Portal,
  Text,
  createListCollection,
} from "@chakra-ui/react";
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

export function OrderedListPicker({
  list,
  read,
  ref,
  onAdd,
}: {
  list: OrderedMovieList;
  read: ReturnType<typeof useOrderedMovieList>;
  ref?: Ref<HTMLInputElement>;
  onAdd?: (added: Promise<number | undefined>) => void;
}) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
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
      w={{ base: "full", md: "80" }}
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
            onKeyDown={(event) => {
              if (
                event.key === "Escape" &&
                !open &&
                text &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                setText("");
              }
            }}
          />
        </Combobox.Input>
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
