import type { Theme } from "../types";
import {
    githubTheme,
    gitlabPajamasTheme,
    ibmCarbonTheme,
    marqueeTheme,
    materialDesign3Theme,
} from "./definitions";

export const themeRegistry = {
    marquee: { ...marqueeTheme, adjustsBrowseFilterContrast: false },
    "ibm-carbon": { ...ibmCarbonTheme, adjustsBrowseFilterContrast: true },
    "github-primer": { ...githubTheme, adjustsBrowseFilterContrast: true },
    "gitlab-pajamas": {
        ...gitlabPajamasTheme,
        adjustsBrowseFilterContrast: true,
    },
    "material-design-3": {
        ...materialDesign3Theme,
        adjustsBrowseFilterContrast: false,
    },
} as const satisfies Record<
    string,
    Theme & { adjustsBrowseFilterContrast: boolean }
>;

export type ThemeName = keyof typeof themeRegistry;

// the keys are taken from the same registry that defines ThemeName
export const themeNames = Object.keys(themeRegistry) as ThemeName[];
