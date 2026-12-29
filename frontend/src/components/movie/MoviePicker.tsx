import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Combobox, Text, createListCollection } from "@chakra-ui/react";
import { LuCheck } from "react-icons/lu";
import {
  normalizeMovieSuggestionText,
  useMovieSuggestions,
} from "@/hooks/movie/useMovieSuggestions";
import type { MoviePickerItem } from "@/types/movie";
import { MovieSuggestionRow } from "./MovieSuggestionRow";
import { movieSuggestionName } from "./movieSuggestionName";

export function MoviePicker({
  onSelect,
  disabled,
}: {
  onSelect: (film: MoviePickerItem) => void;
  disabled?: boolean;
}) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState<string[]>([]);
  const { items, isSearching, isError, isLimited } = useMovieSuggestions(text);
  const collection = useMemo(
    () =>
      createListCollection({
        items,
        itemToString: (item) => item.title,
        itemToValue: (item) => String(item.tmdbId),
      }),
    [items],
  );
  const isOpen = open && normalizeMovieSuggestionText(text).length >= 2;
  const inputRef = useRef<HTMLInputElement>(null);
  const caret = useRef<[number, number] | null>(null);
  const keepCaret = (input: HTMLInputElement) => {
    caret.current = [
      input.selectionStart ?? input.value.length,
      input.selectionEnd ?? input.value.length,
    ];
  };
  useEffect(() => {
    if (!isOpen) return;
    // opening the list moves the caret to the end of the field in an animation frame it requests after this effect
    // runs. a frame requested from a microtask runs after that one, in the same frame, so the caret goes back to
    // where it was before anything is drawn or typed.
    let frame = 0;
    let live = true;
    queueMicrotask(() => {
      if (!live) return;
      frame = requestAnimationFrame(() => {
        const kept = caret.current;
        caret.current = null;
        if (kept) inputRef.current?.setSelectionRange(...kept);
      });
    });
    return () => {
      live = false;
      cancelAnimationFrame(frame);
    };
  }, [isOpen]);
  const message = isSearching
    ? "Searching…"
    : isLimited
      ? "Too many searches. Wait a moment, then keep typing."
      : isError
        ? "Search failed. Keep typing to try again."
        : items.length === 0
          ? `No films match “${text.trim()}”.`
          : undefined;
  return (
    <Combobox.Root
      collection={collection}
      disabled={disabled}
      loading={isSearching}
      inputValue={text}
      value={value}
      open={isOpen}
      openOnClick
      onOpenChange={({ open }) => setOpen(open)}
      onInputValueChange={({ inputValue }) =>
        // the list writes its text back into the field after each draw. drawing at once keeps that from replacing a
        // newer key, which Firefox could otherwise take first.
        flushSync(() => setText(inputValue))
      }
      onValueChange={({ value, items }) => {
        setValue(value);
        if (items[0]) onSelect(items[0]);
      }}
    >
      <Combobox.Label>Film</Combobox.Label>
      <Combobox.Control>
        <Combobox.Input
          ref={inputRef}
          onChange={(event) => keepCaret(event.currentTarget)}
          onClick={(event) => keepCaret(event.currentTarget)}
          onKeyDown={(event) => {
            const input = event.currentTarget;
            keepCaret(input);
            // with the list open, Home and End still move the caret, as in the search bar, rather than highlighting
            // the first or last film. preventing the default here keeps the list from handling them.
            const modified =
              event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
            if (!isOpen || modified) return;
            if (event.key !== "Home" && event.key !== "End") return;
            event.preventDefault();
            const at = event.key === "Home" ? 0 : input.value.length;
            input.setSelectionRange(at, at);
          }}
        />
      </Combobox.Control>
      <Combobox.Positioner>
        {/* no taller than its room in the window, since the dialog around it can't scroll to a film past that */}
        <Combobox.Content maxH="min({sizes.96}, var(--available-height))">
          {message &&
            (items.length === 0 ? (
              <Combobox.Empty>
                <Text role="status">{message}</Text>
              </Combobox.Empty>
            ) : (
              <Text role="status" px="3" py="2">
                {message}
              </Text>
            ))}
          {collection.items.map((item) => (
            <Combobox.Item
              key={item.tmdbId}
              item={item}
              aria-label={movieSuggestionName(item)}
            >
              {/* an item lays out its text as a flex item, which otherwise keeps a long credit's width */}
              <Combobox.ItemText minW="0">
                <MovieSuggestionRow film={item} />
              </Combobox.ItemText>
              <Combobox.ItemIndicator>
                <LuCheck role="img" aria-label="Selected" />
              </Combobox.ItemIndicator>
            </Combobox.Item>
          ))}
        </Combobox.Content>
      </Combobox.Positioner>
    </Combobox.Root>
  );
}
