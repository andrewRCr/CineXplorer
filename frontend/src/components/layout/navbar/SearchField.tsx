import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  Box,
  Input,
  IconButton,
  VisuallyHidden,
  chakra,
  defineStyle,
} from "@chakra-ui/react";
import { FiSearch } from "react-icons/fi";
import { generatePath, useNavigate } from "react-router";
import { MovieSuggestionRow } from "@/components/movie/MovieSuggestionRow";
import { movieSuggestionName } from "@/components/movie/movieSuggestionName";
import { recordFilmOpening } from "@/components/navigation/filmOpeningNote";
import { PAGINATED_SOURCES, ROUTES } from "@/constants/routes";
import { useMovieSuggestions } from "@/hooks/movie/useMovieSuggestions";
import { announce } from "@/lib/announcer";
import { listItemHighlight } from "@/theme/list-item-highlight";
import { pressRoom, touchTarget } from "@/theme/touch-target";
import { wideBarPress } from "./barControl";

type Suggestion = number | "search";

const optionStyle = defineStyle({
  px: "2",
  py: "1",
  borderRadius: "sm",
  cursor: "pointer",
  overflowWrap: "anywhere",
  _selected: listItemHighlight,
});

const searchRowStyle = [
  optionStyle,
  touchTarget,
  defineStyle({ display: "flex", alignItems: "center" }),
];

/** in the wide bar the button is as wide as its press area, which would otherwise lie over the words in the field */
const searchButtonStyle = [
  wideBarPress,
  defineStyle({ lg: { "@media (hover: none)": { minW: "48px" } } }),
];

interface SearchFieldProps {
  onSubmit?: () => void;
  autoFocus?: boolean;
  /** the text field's own id */
  id?: string;
  /** what the field holds at first, with the caret after it */
  startingWords?: string;
}

/** never so tall that the field's border leaves the 65px bar */
const fieldHeight = "min(2.25rem, 54px)";

/** as wide as the place it is in, which limits it */
export default function SearchField({
  onSubmit,
  autoFocus,
  id,
  startingWords = "",
}: SearchFieldProps) {
  const [query, setQuery] = useState(startingWords);
  const [wantsSuggestions, setWantsSuggestions] = useState(false);
  const [highlight, setHighlight] = useState<Suggestion | null>(null);
  const { items } = useMovieSuggestions(query);
  const open = wantsSuggestions && items.length > 0;
  const trimmed = query.trim();
  const suggestions: Suggestion[] = [
    ...items.map((film) => film.tmdbId),
    "search",
  ];
  const highlightedIndex =
    highlight === null ? -1 : suggestions.indexOf(highlight);
  if (highlight !== null && (!open || highlightedIndex === -1)) {
    setHighlight(null);
  }
  const ownId = useId();
  const inputId = id ?? ownId;
  const listId = `${inputId}-suggestions`;
  const optionId = (suggestion: Suggestion) => `${listId}-${suggestion}`;
  const activeOptionId =
    open && highlight !== null && highlightedIndex >= 0
      ? optionId(highlight)
      : undefined;
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const keyboardHighlight = useRef(false);
  const navigate = useNavigate();

  useEffect(() => {
    const list = listRef.current;
    if (!open || !list) return;
    for (
      let element: HTMLElement | null = list;
      element;
      element = element.parentElement
    ) {
      if (element.hidden || getComputedStyle(element).display === "none")
        return;
    }
    announce(items.length === 1 ? "1 film" : `${items.length} films`);
  }, [open, items]);

  const keepKeyboardHighlightInView = useCallback((list: HTMLDivElement) => {
    if (!keyboardHighlight.current) return;
    const option = list.querySelector('[aria-selected="true"]');
    if (!option) return;
    const row = option.getBoundingClientRect();
    const top = list.getBoundingClientRect().top + list.clientTop;
    const bottom = top + list.clientHeight;
    // scroll the list alone, keeping both the page and the input caret in place
    if (row.top < top) list.scrollTop += row.top - top;
    else if (row.bottom > bottom) list.scrollTop += row.bottom - bottom;
  }, []);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!open || !list) return;
    const viewport = window.visualViewport;
    // the visual viewport can shrink or pan when the phone keyboard opens
    const fitList = () => {
      const bottom = viewport
        ? viewport.height + viewport.offsetTop
        : document.documentElement.clientHeight;
      list.style.maxHeight = `${Math.max(0, bottom - list.getBoundingClientRect().top)}px`;
      keepKeyboardHighlightInView(list);
    };
    fitList();
    window.addEventListener("resize", fitList);
    viewport?.addEventListener("resize", fitList);
    viewport?.addEventListener("scroll", fitList);
    return () => {
      window.removeEventListener("resize", fitList);
      viewport?.removeEventListener("resize", fitList);
      viewport?.removeEventListener("scroll", fitList);
    };
  }, [open, keepKeyboardHighlightInView]);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (list) keepKeyboardHighlightInView(list);
  }, [activeOptionId, items, keepKeyboardHighlightInView]);

  useEffect(() => {
    const form = formRef.current;
    if (!wantsSuggestions || !form) return;
    const { ownerDocument } = form;
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (event.target instanceof Node && !form.contains(event.target)) {
        setWantsSuggestions(false);
      }
    };
    // after a blur without a target, the input won't see the next focus change
    const closeOnOtherFocus = (event: FocusEvent) => {
      if (event.target !== inputRef.current) setWantsSuggestions(false);
    };
    ownerDocument.addEventListener("pointerdown", closeOnOutsidePress, true);
    ownerDocument.addEventListener("focusin", closeOnOtherFocus, true);
    return () => {
      ownerDocument.removeEventListener(
        "pointerdown",
        closeOnOutsidePress,
        true,
      );
      ownerDocument.removeEventListener("focusin", closeOnOtherFocus, true);
    };
  }, [wantsSuggestions]);

  function choose(suggestion: Suggestion) {
    if (!trimmed) return;
    setWantsSuggestions(false);
    const encodedQuery = encodeURIComponent(trimmed);
    if (suggestion === "search") {
      void navigate(`${ROUTES.SEARCH_RESULTS}?query=${encodedQuery}`);
    } else {
      setQuery("");
      const path = generatePath(ROUTES.MOVIE_DETAIL, {
        id: String(suggestion),
      });
      const film = items.find((item) => item.tmdbId === suggestion);
      if (film)
        recordFilmOpening({
          tmdb_id: film.tmdbId,
          title: film.title,
          poster_path: film.posterPath,
        });
      void navigate(
        `${path}?from=${PAGINATED_SOURCES.SEARCH}&query=${encodedQuery}`,
      );
    }
    onSubmit?.();
  }

  function highlightOnMouseMove(suggestion: Suggestion) {
    return (event: ReactPointerEvent) => {
      if (event.pointerType === "mouse") {
        keyboardHighlight.current = false;
        setHighlight(suggestion);
      }
    };
  }

  return (
    <chakra.form
      ref={formRef}
      role="search"
      position="relative"
      display="grid"
      gridTemplateColumns="minmax(0, 1fr) auto"
      alignItems="center"
      minW="0"
      w="100%"
      borderRadius="md"
      borderWidth="1px"
      borderStyle="solid"
      borderColor="border-strong-01"
      bg="field-02"
      onSubmit={(event) => {
        event.preventDefault();
        choose("search");
      }}
      css={{
        "&:hover:not(:has(input:focus-visible))": {
          borderColor: "border-strong-02",
          bg: "tertiary/8",
        },
        "&:has(input:focus-visible)": {
          borderColor: "tertiary",
          bg: "field-02",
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
        aria-activedescendant={activeOptionId}
        autoComplete="off"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setHighlight(null);
          setWantsSuggestions(true);
        }}
        onBlur={(event) => {
          if (event.relatedTarget || !open) setWantsSuggestions(false);
        }}
        onKeyDown={(event) => {
          const { isComposing, keyCode } = event.nativeEvent;
          // Safari can send the IME confirmation after composition ends
          if (isComposing || keyCode === 229) return;
          if (event.key === "Enter") {
            event.preventDefault();
            choose(highlight ?? "search");
          } else if (event.key === "Escape") {
            if (open) event.preventDefault();
            setWantsSuggestions(false);
          } else if (
            items.length > 0 &&
            (event.key === "ArrowDown" || event.key === "ArrowUp")
          ) {
            event.preventDefault();
            setWantsSuggestions(true);
            const down = event.key === "ArrowDown";
            const next =
              highlightedIndex < 0
                ? down
                  ? 0
                  : suggestions.length - 1
                : (highlightedIndex + (down ? 1 : -1) + suggestions.length) %
                  suggestions.length;
            keyboardHighlight.current = true;
            setHighlight(suggestions[next] ?? null);
          }
        }}
        placeholder="Search films"
        autoFocus={autoFocus}
        size="sm"
        h={fieldHeight}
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
        h={fieldHeight}
        variant="ghost"
        css={searchButtonStyle}
        aria-label="Search"
        disabled={!trimmed}
        bg="transparent"
        border="none"
        color={trimmed ? "foreground" : "on-muted"}
      >
        <FiSearch />
      </IconButton>
      {open && (
        <Box
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label="Suggestions"
          position="absolute"
          gridColumn="1 / -1"
          top="100%"
          insetInline="0"
          // clear of the press area of the button above
          mt={`max({spacing.1}, ${pressRoom(fieldHeight)})`}
          overflowY="auto"
          overscrollBehaviorY="contain"
          bg="popover"
          color="on-popover"
          borderWidth="1px"
          borderColor="border-subtle-02"
          borderRadius="md"
          boxShadow="shadow-md"
          p="1"
          onMouseDown={(event) => event.preventDefault()}
          onPointerLeave={() => setHighlight(null)}
        >
          {items.map((film) => (
            <Box
              key={film.tmdbId}
              id={optionId(film.tmdbId)}
              role="option"
              aria-label={movieSuggestionName(film)}
              aria-selected={highlight === film.tmdbId}
              css={optionStyle}
              onPointerMove={highlightOnMouseMove(film.tmdbId)}
              onClick={() => choose(film.tmdbId)}
            >
              <MovieSuggestionRow film={film} />
            </Box>
          ))}
          <Box
            id={optionId("search")}
            role="option"
            aria-selected={highlight === "search"}
            css={searchRowStyle}
            onPointerMove={highlightOnMouseMove("search")}
            onClick={() => choose("search")}
          >
            {`Search for “${trimmed}”`}
          </Box>
        </Box>
      )}
    </chakra.form>
  );
}
