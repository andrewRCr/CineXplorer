import { useContext } from "react";
import { ThemeContext } from "@/hooks/useThemeSelect";
import { browseFilterContrastThemes } from "@/theme/color/browse-filter-contrast";

export function useBrowseFilterContrast() {
    const theme = useContext(ThemeContext)?.theme;
    return theme !== undefined && browseFilterContrastThemes.includes(theme);
}
