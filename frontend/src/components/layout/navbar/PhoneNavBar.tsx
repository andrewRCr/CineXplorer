import { useEffect, useRef, useState } from "react";
import { Box, HStack, IconButton } from "@chakra-ui/react";
import { FiX } from "react-icons/fi";
import { LuPen } from "react-icons/lu";
import { RiSearchLine } from "react-icons/ri";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { barIconControl } from "./barControl";
import Wordmark from "./Wordmark";
import SearchField from "./SearchField";
import AccountControl from "./AccountControl";
import { logFocusIds, useLogDialog } from "./useLogDialog";

interface PhoneNavBarProps {
  /** told as the search field takes the row's place, and as it gives it back */
  onSearchOpenChange?: (open: boolean) => void;
}

export default function PhoneNavBar({ onSearchOpenChange }: PhoneNavBarProps) {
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
    onSearchOpenChange?.(open);
  };
  return (
    <HStack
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
          <IconButton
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
