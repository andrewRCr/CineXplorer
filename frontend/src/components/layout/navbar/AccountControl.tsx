import { useRef } from "react";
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
import { signInPathFor } from "@/utilities/returnPath";
import { barControl, barIconControl, wideBarPress } from "./barControl";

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
  return (
    <Menu.Root
      key={layout}
      positioning={{ placement: "bottom-end", gutter: 8 }}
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
          aria-label={user?.username ?? "Account"}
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
            {user?.username}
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
                data-initial={user?.username?.charAt(0)}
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
          >
            <Menu.Item
              value="sign-out"
              minH="48px"
              color="on-popover"
              _highlighted={{ bg: "tertiary", color: "on-tertiary" }}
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
