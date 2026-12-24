import { useEffect, useRef, useState, type CSSProperties } from "react";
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

/** the search button's place in the row (px) */
interface ButtonPlace {
  start: number;
  width: number;
}

export default function PhoneNavBar() {
  const { setNarrowRow, setSearchOpen: tellShell } = useShell();
  const auth = useAuthContext();
  const openLog = useLogDialog("phone");
  const [searchOpen, setSearchOpen] = useState(false);
  const [growsFrom, setGrowsFrom] = useState<ButtonPlace>();
  const row = useRef<HTMLDivElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const wasSearching = useRef(false);
  useEffect(() => {
    if (wasSearching.current && !searchOpen) searchButton.current?.focus();
    wasSearching.current = searchOpen;
  }, [searchOpen]);
  const changeSearch = (open: boolean) => {
    if (open && row.current && searchButton.current) {
      const button = searchButton.current.getBoundingClientRect();
      setGrowsFrom({
        start: button.left - row.current.getBoundingClientRect().left,
        width: button.width,
      });
    }
    setSearchOpen(open);
    tellShell(open);
  };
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
          changeSearch(false);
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
            onClick={() => changeSearch(true)}
          >
            <RiSearchLine />
          </IconButton>
        )}
        {auth?.status === "authenticated" && (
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
        <AccountControl />
      </HStack>
      {searchOpen && (
        <HStack position="absolute" inset="0" gap="1">
          {/* the field takes what room its neighbour leaves, never the neighbour's own */}
          <Box flex="1 1 0" minW="0" maxW="600px">
            <Box
              w="100%"
              style={
                growsFrom &&
                ({
                  "--button-start": `${growsFrom.start}px`,
                  "--button-width": `${growsFrom.width}px`,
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
              <SearchField
                id={logFocusIds.phoneSearch}
                autoFocus
                onSubmit={() => changeSearch(false)}
              />
            </Box>
          </Box>
          <IconButton
            aria-label="Close search"
            variant="ghost"
            color="foreground"
            css={{ ...barIconControl, ...shellFadeIn }}
            ms="auto"
            onClick={() => changeSearch(false)}
          >
            <FiX />
          </IconButton>
        </HStack>
      )}
    </Box>
  );
}
