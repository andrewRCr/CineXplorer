import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ComponentPropsWithRef,
} from "react";
import {
  Box,
  Button,
  Drawer,
  Heading,
  Popover,
  Portal,
  Text,
  VisuallyHidden,
  useBreakpointValue,
} from "@chakra-ui/react";
import { StyledInput } from "@/components/common/StyledInput";
import { useListMove, useOrderedMovieList } from "@/hooks/movie/useListMove";
import { useOrderedListPickerItems } from "@/hooks/movie/useOrderedListPickerItems";
import { useConfirmedMovieRecords } from "@/hooks/movie/useUserMovieState";
import type { OrderedMovieList } from "@/services/userMovieDataService";
import type { MovieListItem } from "@/types/movie";
import { keepOverlayOpenForPlaceDraft } from "./movieListFocus";
import { OrderedListPickerRow } from "./OrderedListPickerRow";

const pickerTitle = "Add a film";

export function AddFilmButton({
  open,
  ...props
}: Omit<ComponentPropsWithRef<typeof Button>, "children"> & { open: boolean }) {
  return (
    <Button
      type="button"
      variant="outline"
      {...props}
      aria-haspopup="dialog"
      aria-expanded={open}
    >
      {pickerTitle}
    </Button>
  );
}

type OnAdd = ComponentProps<typeof OrderedListPickerRow>["onAdd"];

interface OrderedListPickerProps {
  list: OrderedMovieList;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  anchor: HTMLButtonElement | null;
  onAdd?: OnAdd;
}

// The page owns the current button so the overlay outlives a change of trigger.
export function OrderedListPicker({
  list,
  open,
  onOpenChange,
  anchor,
  onAdd,
}: OrderedListPickerProps) {
  const returnFocus = useRef(false);
  useLayoutEffect(() => {
    if (open) returnFocus.current = true;
    else if (returnFocus.current && anchor?.isConnected) {
      anchor.focus({ preventScroll: true });
      returnFocus.current = false;
    }
  }, [anchor, open]);

  if (!open) return null;
  return (
    <OpenPicker
      list={list}
      anchor={anchor}
      onAdd={onAdd}
      onClose={() => onOpenChange(false)}
    />
  );
}

function toastGroup() {
  return document.querySelector(
    '[data-scope="toast"][data-part="group"][data-placement="bottom-end"]',
  );
}

const toastTargets = [toastGroup];

function OpenPicker({
  list,
  anchor,
  onAdd,
  onClose,
}: {
  list: OrderedMovieList;
  anchor: HTMLButtonElement | null;
  onAdd?: OnAdd;
  onClose: () => void;
}) {
  const desktop = useBreakpointValue({ base: false, md: true }, { ssr: false });
  const fieldId = useId();
  const anchorRef = useRef(anchor);
  const updatePosition = useRef<() => Promise<void>>(null);
  useLayoutEffect(() => {
    anchorRef.current = anchor;
    // Reposition and observe the new button without remounting the results.
    void updatePosition.current?.();
  }, [anchor]);

  const body = <PickerBody list={list} fieldId={fieldId} onAdd={onAdd} />;
  const options = {
    open: true,
    restoreFocus: false,
    initialFocusEl: () => document.getElementById(fieldId),
    persistentElements: toastTargets,
    onEscapeKeyDown: keepOverlayOpenForPlaceDraft,
    onOpenChange: ({ open }: { open: boolean }) => {
      if (!open) onClose();
    },
  };

  if (desktop) {
    return (
      <Popover.Root
        {...options}
        positioning={{
          placement: "bottom-start",
          flip: false,
          fitViewport: true,
          getAnchorElement: () => anchorRef.current,
          updatePosition: ({ updatePosition: update }) => {
            updatePosition.current = update;
            return update();
          },
        }}
        onFocusOutside={(event) => event.preventDefault()}
        onPointerDownOutside={(event) => {
          if (
            anchorRef.current &&
            event.detail.originalEvent
              .composedPath()
              .includes(anchorRef.current)
          )
            event.preventDefault();
        }}
      >
        <Portal>
          <Popover.Positioner>
            <Popover.Content
              bg="layer-02"
              color="foreground"
              borderColor="border-subtle-02"
              w="lg"
              maxW="var(--available-width)"
              maxH="min(var(--available-height), 70dvh)"
              display="flex"
              flexDirection="column"
              overflow="hidden"
              p="4"
            >
              <VisuallyHidden asChild>
                <Popover.Title>{pickerTitle}</Popover.Title>
              </VisuallyHidden>
              {body}
            </Popover.Content>
          </Popover.Positioner>
        </Portal>
      </Popover.Root>
    );
  }

  return (
    <Drawer.Root
      {...options}
      placement="bottom"
      size="full"
      closeOnInteractOutside={false}
    >
      <Portal>
        <Drawer.Backdrop />
        <Drawer.Positioner>
          <Drawer.Content bg="layer-02" color="foreground">
            <Drawer.Header alignItems="center" justifyContent="space-between">
              <Drawer.Title>{pickerTitle}</Drawer.Title>
              <Button type="button" size="sm" onClick={onClose}>
                Done
              </Button>
            </Drawer.Header>
            <Drawer.Body
              display="flex"
              flexDirection="column"
              minH="0"
              overflow="hidden"
              pb="4"
            >
              {body}
            </Drawer.Body>
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}

function PickerBody({
  list,
  fieldId,
  onAdd,
}: {
  list: OrderedMovieList;
  fieldId: string;
  onAdd?: OnAdd;
}) {
  const [text, setText] = useState("");
  const films = useOrderedListPickerItems(list, text);
  const read = useOrderedMovieList(list);
  const move = useListMove();
  const [kept, setKept] = useState<{ film: MovieListItem; index: number }[]>(
    [],
  );
  const fresh = films.isSearching || films.error ? [] : films.items;
  const displayed = fresh.filter(
    (film) => !kept.some((row) => row.film.tmdb_id === film.tmdb_id),
  );
  for (const { film, index } of kept) {
    const latest = fresh.find(
      (candidate) => candidate.tmdb_id === film.tmdb_id,
    );
    displayed.splice(index, 0, latest ?? film);
  }

  const search = text.trim().length >= 2;
  const heading = search
    ? "Films"
    : list === "next_up"
      ? "Recently added to your watchlist"
      : "Your highest rated";
  const ordered = read.data?.results ?? [];

  return (
    <>
      <VisuallyHidden asChild>
        <label htmlFor={fieldId}>Film</label>
      </VisuallyHidden>
      <StyledInput
        id={fieldId}
        layer="02"
        autoComplete="off"
        autoFocus
        placeholder="Search any film"
        value={text}
        flexShrink="0"
        onChange={(event) => {
          setText(event.target.value);
          setKept([]);
        }}
      />
      <Box overflowY="auto" overscrollBehaviorY="contain" minH="0" mt="3">
        {films.error ? (
          <Box display="flex" alignItems="center" gap="2">
            <Text role="status">Couldn't load these films.</Text>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void films.retry()}
            >
              Retry
            </Button>
          </Box>
        ) : films.isSearching ? (
          <Text role="status">Searching…</Text>
        ) : displayed.length ? (
          <Heading as="h2" size="sm" mb="2">
            {heading}
          </Heading>
        ) : search ? (
          <Text role="status">No films match "{text.trim()}".</Text>
        ) : null}

        {list === "favorites" && displayed.length > 0 && (
          <FavoritesWatchNotice films={displayed} />
        )}
        {displayed.length > 0 && (
          <Box
            as="ul"
            role="list"
            listStyleType="none"
            display="flex"
            flexDirection="column"
            gap="1"
            m="0"
          >
            {displayed.map((film) => (
              <OrderedListPickerRow
                key={film.tmdb_id}
                film={film}
                list={list}
                search={search}
                onAdd={onAdd}
                read={read}
                position={
                  ordered.findIndex(({ tmdb_id }) => tmdb_id === film.tmdb_id) +
                    1 || null
                }
                onPlace={(place) => move(film.tmdb_id, list, place)}
                onKeep={() =>
                  setKept(
                    displayed.flatMap((item, index) =>
                      item.tmdb_id === film.tmdb_id ||
                      kept.some(({ film }) => film.tmdb_id === item.tmdb_id)
                        ? [{ film: item, index }]
                        : [],
                    ),
                  )
                }
              />
            ))}
          </Box>
        )}
      </Box>
    </>
  );
}

function FavoritesWatchNotice({ films }: { films: MovieListItem[] }) {
  const records = useConfirmedMovieRecords();
  const watched = new Map<number, boolean>();
  for (const record of records) {
    if (record) watched.set(record.tmdb_id, record.user_watched);
  }
  const hasUnwatched = films.some(
    (film) =>
      !(watched.get(film.tmdb_id) ?? film.user_movie_data?.user_watched),
  );
  if (!hasUnwatched) return null;

  return (
    <Text fontSize="sm" color="on-muted" mb="2">
      Adding a film you haven't watched marks it watched and takes it off your
      watchlist.
    </Text>
  );
}
