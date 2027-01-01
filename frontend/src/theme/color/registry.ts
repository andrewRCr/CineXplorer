import type { Theme } from "../types";
import {
    githubTheme,
    gitlabPajamasTheme,
    ibmCarbonTheme,
    marqueeTheme,
    materialDesign3Theme,
} from "./definitions";

export const themeRegistry = {
    marquee: marqueeTheme,
    "ibm-carbon": ibmCarbonTheme,
    "github-primer": githubTheme,
    "gitlab-pajamas": gitlabPajamasTheme,
    "material-design-3": materialDesign3Theme,
} as const satisfies Record<string, Theme>;

export type ThemeName = keyof typeof themeRegistry;

// the keys are taken from the same registry that defines ThemeName
export const themeNames = Object.keys(themeRegistry) as ThemeName[];
