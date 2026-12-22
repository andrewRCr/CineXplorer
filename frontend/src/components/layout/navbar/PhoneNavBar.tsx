import { useEffect, useRef, useState } from "react";
import { Box, HStack, IconButton } from "@chakra-ui/react";
import { FiX } from "react-icons/fi";
import { LuPen } from "react-icons/lu";
import { RiSearchLine } from "react-icons/ri";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useShell } from "@/components/layout/shell/useShell";
import { barIconControl } from "./barControl";
import Wordmark from "./Wordmark";
import SearchField from "./SearchField";
import AccountControl from "./AccountControl";
import { logFocusIds, useLogDialog } from "./useLogDialog";

export default function PhoneNavBar() {
  const { setNarrowRow, setSearchOpen: tellShell } = useShell();
  const auth = useAuthContext();
  const openLog = useLogDialog("phone");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchButton = useRef<HTMLButtonElement>(null);
  const wasSearching = useRef(false);
  useEffect(() => {
    if (wasSearching.current && !searchOpen) searchButton.current?.focus();
    wasSearching.current = searchOpen;
  }, [searchOpen]);
  const changeSearch = (open: boolean) => {
    setSearchOpen(open);
    tellShell(open);
  };
  return (
    <HStack
      ref={setNarrowRow}
      w="100%"
      h="100%"
      gap="1"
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
      {searchOpen ? (
        <>
          {/* the field takes what room its neighbour leaves, never the neighbour's own */}
          <Box flex="1 1 0" minW="0">
            <SearchField
              id={logFocusIds.phoneSearch}
              autoFocus
              onSubmit={() => changeSearch(false)}
            />
          </Box>
          {/* keyed, as Search below: sharing one element, each would show for a moment with the other's pressed tint */}
          <IconButton
            key="close"
            aria-label="Close search"
            variant="ghost"
            color="foreground"
            css={barIconControl}
            ms="auto"
            onClick={() => changeSearch(false)}
          >
            <FiX />
          </IconButton>
        </>
      ) : (
        <>
          <Wordmark />
          <IconButton
            key="search"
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
          {auth?.status === "authenticated" && (
            <IconButton
              id={logFocusIds.phone}
              aria-label="Log a film"
              variant="ghost"
              color="foreground"
              css={barIconControl}
              onClick={openLog}
            >
              <LuPen size="22px" />
            </IconButton>
          )}
          <AccountControl />
        </>
      )}
    </HStack>
  );
}
