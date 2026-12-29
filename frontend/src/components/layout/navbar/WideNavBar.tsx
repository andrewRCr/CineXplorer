import { useEffect, useState } from "react";
import { LuPlus } from "react-icons/lu";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useShell } from "@/components/layout/shell/useShell";
import { logFocusIds, useLogDialog } from "./useLogDialog";
import { Box, Button, HStack } from "@chakra-ui/react";
import { onTouch, pressArea } from "@/theme/touch-target";
import Wordmark from "./Wordmark";
import MainNavLinks from "./MainNavLinks";
import SearchField from "./SearchField";
import AccountControl from "./AccountControl";

export default function WideNavBar() {
  const auth = useAuthContext();
  const openLog = useLogDialog("wide");
  const { isTopBarWaiting, setBarSearch } = useShell();
  const [asked, setAsked] = useState({ times: 0, words: "" });
  useEffect(() => {
    setBarSearch("wide", (words) =>
      setAsked(({ times }) => ({ times: times + 1, words })),
    );
    return () => setBarSearch("wide", null);
  }, [setBarSearch]);
  return (
    <HStack w="100%" h="100%" gap="4">
      <Wordmark />
      <MainNavLinks />
      {!isTopBarWaiting && (
        <>
          {/* room for the field's hint at the widest letter spacing, more of it with a touch screen's larger text and
              button: a long name beside it gives way first */}
          <Box
            flex="1"
            minW="10.5rem"
            maxW="300px"
            ms="auto"
            css={onTouch({ minW: "max(12.25rem, 164px)" })}
          >
            {/* a new field each time words are handed to it, over what was typed in the last */}
            <SearchField
              key={asked.times}
              startingWords={asked.words}
              autoFocus={asked.times > 0}
            />
          </Box>
          {auth?.status === "authenticated" && (
            <Button
              id={logFocusIds.wide}
              size="sm"
              css={pressArea()}
              flexShrink="0"
              onClick={openLog}
            >
              <LuPlus />
              Log
            </Button>
          )}
          <AccountControl />
        </>
      )}
    </HStack>
  );
}
