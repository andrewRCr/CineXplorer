import { useMemo, useState } from "react";
import { Combobox, Text, createListCollection } from "@chakra-ui/react";
import { LuCheck } from "react-icons/lu";
import {
  normalizeMovieSuggestionText,
  useMovieSuggestions,
} from "@/hooks/movie/useMovieSuggestions";
import type { MoviePickerItem } from "@/types/movie";
import { MovieSuggestionRow } from "./MovieSuggestionRow";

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
  const message = isSearching
    ? "Searching…"
    : isLimited
      ? "Too many searches. Wait a moment, then keep typing."
      : isError
        ? "Search failed. Keep typing to try again."
        : items.length === 0
          ? `No films match "${text.trim()}".`
          : undefined;
  return (
    <Combobox.Root
      collection={collection}
      disabled={disabled}
      loading={isSearching}
      inputValue={text}
      value={value}
      open={open && normalizeMovieSuggestionText(text).length >= 2}
      openOnClick
      onOpenChange={({ open }) => setOpen(open)}
      onInputValueChange={({ inputValue }) => setText(inputValue)}
      onValueChange={({ value, items }) => {
        setValue(value);
        if (items[0]) onSelect(items[0]);
      }}
    >
      <Combobox.Label>Film</Combobox.Label>
      <Combobox.Control>
        <Combobox.Input />
      </Combobox.Control>
      <Combobox.Positioner>
        <Combobox.Content>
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
              aria-label={`${item.title} ${item.year}`}
            >
              <Combobox.ItemText>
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
