import { useEffect, useId, useRef, useState } from "react";
import {
  Box,
  Input,
  IconButton,
  VisuallyHidden,
  chakra,
} from "@chakra-ui/react";
import { FiSearch } from "react-icons/fi";
import { useNavigate } from "react-router";
import { MovieSuggestionRow } from "@/components/movie/MovieSuggestionRow";
import { ROUTES } from "@/constants/routes";
import { useMovieSuggestions } from "@/hooks/movie/useMovieSuggestions";

interface SearchFieldProps {
  onSubmit?: () => void;
  autoFocus?: boolean;
}

export default function SearchField({ onSubmit, autoFocus }: SearchFieldProps) {
  const [query, setQuery] = useState("");
  const [wantsSuggestions, setWantsSuggestions] = useState(false);
  const { items } = useMovieSuggestions(query);
  const open = wantsSuggestions && items.length > 0;
  const inputId = useId();
  const listId = `${inputId}-suggestions`;
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const form = formRef.current;
    if (!wantsSuggestions || !form) return;
    const { ownerDocument } = form;
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (event.target instanceof Node && !form.contains(event.target)) {
        setWantsSuggestions(false);
      }
    };
    // After a blur without a target, the input won't see the next focus change.
    const closeOnOtherFocus = (event: FocusEvent) => {
      if (event.target !== inputRef.current) setWantsSuggestions(false);
    };
    ownerDocument.addEventListener("pointerdown", closeOnOutsidePress, true);
    if (open)
      ownerDocument.addEventListener("focusin", closeOnOtherFocus, true);
    return () => {
      ownerDocument.removeEventListener(
        "pointerdown",
        closeOnOutsidePress,
        true,
      );
      ownerDocument.removeEventListener("focusin", closeOnOtherFocus, true);
    };
  }, [open, wantsSuggestions]);

  return (
    <chakra.form
      ref={formRef}
      role="search"
      display="flex"
      alignItems="center"
      maxW="300px"
      minW="0"
      w="100%"
      borderRadius="md"
      borderWidth="1px"
      borderStyle="solid"
      borderColor="border-strong-01"
      bg="transparent"
      onSubmit={(event) => {
        event.preventDefault();
        const trimmed = query.trim();
        if (!trimmed) return;
        setWantsSuggestions(false);
        void navigate(
          `${ROUTES.SEARCH_RESULTS}?query=${encodeURIComponent(trimmed)}`,
        );
        onSubmit?.();
      }}
      css={{
        "&:hover:not(:has(input:focus-visible))": {
          borderColor: "border-strong-02",
          bg: "tertiary/8",
        },
        "&:has(input:focus-visible)": {
          borderColor: "tertiary",
          bg: "transparent",
        },
      }}
    >
      <VisuallyHidden asChild>
        <label htmlFor={inputId}>Search films</label>
      </VisuallyHidden>
      <Input
        ref={inputRef}
        id={inputId}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        autoComplete="off"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setWantsSuggestions(true);
        }}
        onBlur={(event) => {
          if (event.relatedTarget || !open) setWantsSuggestions(false);
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Escape") {
            if (open) event.preventDefault();
            setWantsSuggestions(false);
          }
          if (
            items.length > 0 &&
            (event.key === "ArrowDown" || event.key === "ArrowUp")
          ) {
            event.preventDefault();
            setWantsSuggestions(true);
          }
        }}
        placeholder="Search films"
        autoFocus={autoFocus}
        size="sm"
        minW="0"
        border="none"
        outline="none"
        bg="transparent"
        color="foreground"
        _focus={{ border: "none", outline: "none", boxShadow: "none" }}
      />
      <IconButton
        type="submit"
        size="sm"
        variant="ghost"
        aria-label="Search"
        disabled={!query.trim()}
        bg="transparent"
        border="none"
        color={query.trim() ? "foreground" : "on-muted"}
      >
        <FiSearch />
      </IconButton>
      {open && (
        <Box
          id={listId}
          role="listbox"
          onPointerDown={(event) => event.preventDefault()}
        >
          {items.map((film) => (
            <Box key={film.tmdbId} role="option" aria-selected={false}>
              <MovieSuggestionRow film={film} />
            </Box>
          ))}
        </Box>
      )}
    </chakra.form>
  );
}
