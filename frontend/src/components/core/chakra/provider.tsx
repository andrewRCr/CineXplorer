"use client";

import { useEffect } from "react";
import {
  ColorModeProvider,
  type ColorModeProviderProps,
  useColorMode,
} from "./color-mode";
import { ThemeSelectProvider } from "./theme-provider";
import { useThemeSelect } from "@/hooks/useThemeSelect";
import { getTheme } from "@/theme";

const BG_STORAGE_KEY = "cinexplorer-bg";

/**
 * keeps the page's background with the current theme and color mode, and saves the theme's light and dark backgrounds.
 * the index.html script reads them before React loads, so the first frame has the right one even when the system's
 * color mode has changed since.
 */
function BackgroundSync() {
  const { theme } = useThemeSelect();
  const { colorMode } = useColorMode();

  useEffect(() => {
    const themeConfig = getTheme(theme);
    const light = themeConfig.lightUnified.background;
    const dark = themeConfig.darkUnified.background;
    const bg = colorMode === "dark" ? dark : light;

    localStorage.setItem(BG_STORAGE_KEY, `${light} ${dark}`);

    // apply immediately to prevent any flash during this session
    document.documentElement.style.setProperty("--app-bg", bg);
    document.documentElement.style.backgroundColor = bg;
    document.body.style.backgroundColor = bg;
  }, [theme, colorMode]);

  return null;
}

export function Provider(props: ColorModeProviderProps) {
  return (
    <ThemeSelectProvider>
      <ColorModeProvider {...props}>
        <BackgroundSync />
        {props.children}
      </ColorModeProvider>
    </ThemeSelectProvider>
  );
}
