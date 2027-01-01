import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Box, HStack, IconButton } from "@chakra-ui/react";
import { FiX } from "react-icons/fi";
import { LuPen } from "react-icons/lu";
import { RiSearchLine } from "react-icons/ri";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useShell } from "@/components/layout/shell/useShell";
import { shellFadeIn, shellMotion } from "@/theme/shell-motion";
import { barIconControl } from "./barControl";
import Wordmark from "./Wordmark";
import SearchField from "./SearchField";
import AccountControl from "./AccountControl";
import { logFocusIds, useLogDialog } from "./useLogDialog";

interface PhoneSearch {
  /** how many times words have been handed to it since it opened */
  handed: number;
  words: string;
  /** the search button's place in the row, where the field grows from (px) */
  button?: { start: number; width: number };
}

export default function PhoneNavBar() {
  const {
    isTopBarWaiting,
    setNarrowRow,
    setSearchOpen: tellShell,
    setBarSearch,
  } = useShell();
  const auth = useAuthContext();
  const openLog = useLogDialog("phone");
  const [search, setSearch] = useState<PhoneSearch | null>(null);
  const searchOpen = search !== null;
  const row = useRef<HTMLDivElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const wasSearching = useRef(false);
  useEffect(() => {
    if (wasSearching.current && !searchOpen) searchButton.current?.focus();
    wasSearching.current = searchOpen;
  }, [searchOpen]);
  const openSearch = useCallback(
    (words: string) => {
      const from = searchButton.current?.getBoundingClientRect();
      const start = row.current?.getBoundingClientRect().left ?? 0;
      setSearch((open) =>
        open
          ? { ...open, handed: open.handed + 1, words }
          : {
              handed: 0,
              words,
              button: from && { start: from.left - start, width: from.width },
            },
      );
      tellShell(true);
    },
    [tellShell],
  );
  const closeSearch = () => {
    setSearch(null);
    tellShell(false);
  };
  useEffect(() => {
    setBarSearch("narrow", openSearch);
    return () => setBarSearch("narrow", null);
  }, [setBarSearch, openSearch]);
  return (
    <Box
      ref={setNarrowRow}
      position="relative"
      w="100%"
      h="100%"
      onKeyDown={(event) => {
        const { isComposing, keyCode } = event.nativeEvent;
        // Safari can send the IME confirmation after composition ends
        if (
          searchOpen &&
          event.key === "Escape" &&
          !event.defaultPrevented &&
          !(isComposing || keyCode === 229)
        ) {
          event.preventDefault();
          closeSearch();
        }
      }}
    >
      {/* it stays while search is open, so it can fade as the field grows over it, and is there at once on the way back */}
      <HStack
        ref={row}
        h="100%"
        gap="1"
        inert={searchOpen}
        css={
          searchOpen
            ? {
                opacity: 0,
                visibility: "hidden",
                transitionProperty: "opacity, visibility",
                ...shellMotion,
              }
            : undefined
        }
      >
        <Wordmark />
        {searchOpen ? (
          // the button's room, so nothing beside it moves
          <Box css={barIconControl} ms="auto" />
        ) : (
          // not the element that closes search: sharing one, each would show for a moment with the other's pressed tint
          <IconButton
            ref={searchButton}
            aria-label="Search films"
            variant="ghost"
            color="foreground"
            css={barIconControl}
            ms="auto"
            transitionProperty="common"
            visibility={isTopBarWaiting ? "hidden" : undefined}
            onClick={() => openSearch("")}
          >
            <RiSearchLine />
          </IconButton>
        )}
        {!isTopBarWaiting && auth?.status === "authenticated" && (
          <IconButton
            id={logFocusIds.phone}
            aria-label="Log a film"
            variant="ghost"
            color="foreground"
            css={barIconControl}
            onClick={openLog}
          >
            <LuPen />
          </IconButton>
        )}
        <AccountControl hidden={isTopBarWaiting} />
      </HStack>
      {search && (
        <HStack position="absolute" inset="0" gap="1">
          {/* the field takes what room its neighbour leaves, never the neighbour's own */}
          <Box flex="1 1 0" minW="0" maxW="600px">
            <Box
              w="100%"
              style={
                search.button &&
                ({
                  "--button-start": `${search.button.start}px`,
                  "--button-width": `${search.button.width}px`,
                } as CSSProperties)
              }
              css={{
                transitionProperty: "margin, width",
                ...shellMotion,
                "@starting-style": {
                  marginInlineStart: "var(--button-start, 0px)",
                  width: "var(--button-width, 100%)",
                },
              }}
            >
              {/* a new field each time words are handed to it, over what was typed in the last */}
              <SearchField
                key={search.handed}
                startingWords={search.words}
                id={logFocusIds.phoneSearch}
                autoFocus
                onSubmit={closeSearch}
              />
            </Box>
          </Box>
          <IconButton
            aria-label="Close search"
            variant="ghost"
            color="foreground"
            css={{ ...barIconControl, ...shellFadeIn }}
            ms="auto"
            onClick={closeSearch}
          >
            <FiX />
          </IconButton>
        </HStack>
      )}
    </Box>
  );
}
