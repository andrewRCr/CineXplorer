import { themeNames, themeRegistry } from "./registry";

export const browseFilterContrastThemes = themeNames.filter(
    (name) => themeRegistry[name].adjustsBrowseFilterContrast,
);
export const standardBrowseFilterThemes = themeNames.filter(
    (name) => !themeRegistry[name].adjustsBrowseFilterContrast,
);

export const darkGenreCheckboxBorder = "border-strong-02";
export const lightActiveFilterHoverText = "foreground";
