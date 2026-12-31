"use client";

import { useCallback, useRef, useState } from "react";
import {
  menuPlace,
  usePlaceForNotices,
} from "@/components/core/noticePlacement";
import { useThemeSelect } from "@/hooks/useThemeSelect";
import { Button, Menu, Portal, ClientOnly, Skeleton } from "@chakra-ui/react";
import { defaultThemeName, themeRegistry, type ThemeName } from "@/theme";
import { onTouch, pressArea, touchTarget } from "@/theme/touch-target";

/**
 * theme metadata for display in selector
 */
interface ThemeOption {
  value: ThemeName;
  label: string;
  shortLabel: string;
}

/**
 * theme options auto-discovered from theme registry.
 * displays user-friendly labels while using technical theme names as values.
 */
const THEME_OPTIONS: ThemeOption[] = Object.entries(themeRegistry).map(
  ([value, theme]) => ({
    value: value as ThemeName,
    label: theme.label,
    shortLabel: theme.shortLabel,
  }),
);

/**
 * ThemeSelector component
 *
 * dropdown menu for selecting between available themes.
 * auto-discovers themes from registry - adding new themes requires no component changes.
 *
 * features:
 * - next-themes integration for state management and persistence
 * - SSR-safe rendering (prevents hydration mismatch)
 * - auto-populated from theme registry
 * - displays current theme's short name in a quiet button, named in full
 * - keeps notices clear of its open menu, in the corner that they share
 *
 * usage:
 * ```tsx
 * <ThemeSelector />
 * ```
 */
export function ThemeSelector() {
  const { theme, setTheme } = useThemeSelect();
  // find current theme option for display
  const currentTheme = THEME_OPTIONS.find((option) => option.value === theme);
  const { label, shortLabel } = currentTheme ?? themeRegistry[defaultThemeName];
  const button = useRef<HTMLButtonElement>(null);
  const [menu, setMenu] = useState<HTMLDivElement | null>(null);
  const place = useCallback(
    (shown: HTMLElement) => menuPlace(shown, button.current),
    [],
  );
  usePlaceForNotices(menu, place);

  return (
    <ClientOnly fallback={<Skeleton height="36px" width="16" />}>
      <Menu.Root
        positioning={{ placement: "top-start", gutter: 8 }}
        // drawn only while it is open, so that a closed menu moves no notice
        lazyMount
        unmountOnExit
      >
        <Menu.Trigger asChild>
          <Button
            ref={button}
            variant="ghost"
            color="on-muted"
            fontSize="inherit"
            fontWeight="normal"
            h="36px"
            minW="0"
            px={{ base: "4px", lg: "8px" }}
            // its size changes at `lg`, and the row around it has to fit from the first frame
            transitionProperty="colors"
            aria-label={label}
            css={[pressArea(), onTouch({ minW: "48px" })]}
          >
            {shortLabel}
          </Button>
        </Menu.Trigger>
        <Portal>
          {/* its place on the button is set on the positioner, and follows the button there */}
          <Menu.Positioner ref={setMenu}>
            <Menu.Content
              bg="popover"
              borderColor="border-subtle-02"
              color="on-popover"
            >
              <Menu.RadioItemGroup
                value={theme}
                onValueChange={({ value }) => {
                  const selected = THEME_OPTIONS.find(
                    (option) => option.value === value,
                  );
                  if (selected) setTheme(selected.value);
                }}
              >
                {THEME_OPTIONS.map((option) => (
                  <Menu.RadioItem
                    key={option.value}
                    value={option.value}
                    css={touchTarget}
                  >
                    {option.label}
                    <Menu.ItemIndicator />
                  </Menu.RadioItem>
                ))}
              </Menu.RadioItemGroup>
            </Menu.Content>
          </Menu.Positioner>
        </Portal>
      </Menu.Root>
    </ClientOnly>
  );
}
