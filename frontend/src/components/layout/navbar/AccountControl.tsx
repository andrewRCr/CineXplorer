import { useId, useRef } from "react";
import {
  Avatar,
  Box,
  Button,
  Menu,
  Portal,
  Text,
  Link as ChakraLink,
  useBreakpointValue,
} from "@chakra-ui/react";
import { Link, useLocation } from "react-router";
import { CloseMenuOnScroll } from "@/components/movie/CloseMenuOnScroll";
import { CloseMenuOnTapOutside } from "@/components/movie/CloseMenuOnTapOutside";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { demoEndDay } from "@/utilities/demoEnd";
import { authPathFor, signInPathFor } from "@/utilities/returnPath";
import { barControl, barIconControl, wideBarPress } from "./barControl";

const menuItem = {
  minH: "48px",
  color: "on-popover",
  _highlighted: { bg: "tertiary", color: "on-tertiary" },
};

/** drawn anew each time the menu opens, so a page left open overnight names the right day */
function DemoLine({ id, endsAt }: { id: string; endsAt: string }) {
  return (
    <Text id={id} px="2" py="1.5" textStyle="sm">
      Your demo lasts until {demoEndDay(endsAt)}. Signing out ends it now.
    </Text>
  );
}

export default function AccountControl({
  hidden = false,
}: {
  hidden?: boolean;
}) {
  const layout = useBreakpointValue(
    { base: "phone", lg: "wide" },
    { ssr: false },
  );
  const { status, user, logout } = useAuthContext() ?? {};
  const location = useLocation();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const demoLineId = useId();
  const visibility = hidden ? "hidden" : undefined;
  if (status === "resolving") return <Box h="8" w="16" aria-hidden="true" />;
  if (status !== "authenticated")
    return (
      <ChakraLink
        asChild
        color="foreground"
        minH="24px"
        whiteSpace="nowrap"
        px={{ base: "3", lg: "0" }}
        justifyContent="center"
        css={[barControl, wideBarPress]}
        visibility={visibility}
        _focusVisible={{
          outlineWidth: "2px",
          outlineStyle: "solid",
          outlineColor: "ring",
          outlineOffset: "2px",
        }}
      >
        <Link to={signInPathFor(location.pathname, location.search)}>
          Sign in
        </Link>
      </ChakraLink>
    );
  const demoEndsAt = user?.demo_ends_at;
  const shownName = demoEndsAt ? "Demo" : user?.username;
  return (
    <Menu.Root
      key={layout}
      positioning={{ placement: "bottom-end", gutter: 8 }}
      // the click the menu itself gives a link by keyboard doesn't bubble, so the router misses it and the browser loads
      // the page afresh
      navigate={({ node, modifiers }) =>
        node.dispatchEvent(
          new MouseEvent("click", {
            bubbles: true,
            cancelable: true,
            ...modifiers,
          }),
        )
      }
    >
      <CloseMenuOnScroll trigger={trigger} />
      <CloseMenuOnTapOutside content={menu} />
      <Menu.Trigger asChild>
        <Button
          ref={trigger}
          size="sm"
          bg={{ base: "transparent", lg: "layer-01" }}
          css={[barIconControl, wideBarPress]}
          transitionProperty={{ lgDown: "common" }}
          visibility={visibility}
          color="foreground"
          aria-label={demoEndsAt ? "Demo account" : (shownName ?? "Account")}
          _hover={{ bg: "layer-hover-01" }}
          _active={{ bg: "layer-active-01" }}
          px="2"
          minW="10"
          flexShrink="1"
        >
          <Text
            display={{ base: "none", lg: "block" }}
            fontWeight="bold"
            maxW="12rem"
            whiteSpace="nowrap"
            overflow="hidden"
            textOverflow="ellipsis"
          >
            {shownName}
          </Text>
          <Avatar.Root
            size="xs"
            bg="layer-02"
            color="foreground"
            aria-hidden="true"
          >
            <Avatar.Fallback>
              <Box
                as="span"
                data-initial={shownName?.charAt(0)}
                _before={{ content: "attr(data-initial)" }}
              />
            </Avatar.Fallback>
          </Avatar.Root>
        </Button>
      </Menu.Trigger>
      <Portal>
        <Menu.Positioner>
          <Menu.Content
            ref={menu}
            bg="popover"
            color="on-popover"
            borderWidth="1px"
            borderStyle="solid"
            borderColor="border-subtle-02"
            {...(demoEndsAt && {
              "aria-describedby": demoLineId,
              maxW: "min(var(--chakra-sizes-xs), calc(100vw - 1rem), var(--available-width, 100vw))",
            })}
          >
            {demoEndsAt && (
              <>
                <DemoLine id={demoLineId} endsAt={demoEndsAt} />
                {/* Tab would move focus to the link, while Enter went on acting on the highlighted item */}
                <Menu.Item
                  {...menuItem}
                  asChild
                  value="create-account"
                  tabIndex={-1}
                >
                  <Link
                    to={authPathFor(
                      "REGISTER",
                      `${location.pathname}${location.search}`,
                    )}
                  >
                    Create account
                  </Link>
                </Menu.Item>
              </>
            )}
            <Menu.Item
              {...menuItem}
              value="sign-out"
              onSelect={() => {
                void logout?.();
              }}
            >
              Sign out
            </Menu.Item>
          </Menu.Content>
        </Menu.Positioner>
      </Portal>
    </Menu.Root>
  );
}
