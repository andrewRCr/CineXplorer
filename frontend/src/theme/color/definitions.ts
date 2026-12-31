/**
 * theme definitions - registry of all available themes
 *
 * this file consolidates all theme definitions for CineXplorer. each theme is a
 * thin wrapper that references its corresponding adapter implementation.
 *
 * **architecture:**
 * - definitions (this file): theme registry - what themes exist, metadata
 * - adapters (adapters/*.ts): theme implementations - how themes map tokens
 *
 * all themes use the UnifiedTheme interface (72 tokens) providing consistent
 * cross-theme vocabulary for layer system, border hierarchy, shadows, and
 * interaction states.
 */

import type { Theme } from "../types";
import { createUnifiedTheme } from "./index";

/**
 * Marquee theme
 *
 * CineXplorer's antique brass on warm black, with pale cards on a deep-cream
 * light page. uses Carbon's surface mapping and conservative shadows.
 */
export const marqueeTheme: Theme = {
    name: "marquee",
    label: "Marquee",
    shortLabel: "Marquee",
    lightUnified: createUnifiedTheme("marquee", "light"),
    darkUnified: createUnifiedTheme("marquee", "dark"),
} as const;

/**
 * GitHub Primer theme
 *
 * provides neutral, professional aesthetic proven at massive scale.
 * uses GitHub's official design system tokens.
 *
 * **design philosophy:**
 * - neutral grays with subtle blue accents
 * - heavy shadow use for elevation (shadow-first approach)
 * - accessible contrast ratios throughout
 *
 * **source:** https://primer.style
 */
export const githubTheme: Theme = {
    name: "github-primer",
    label: "GitHub Primer",
    shortLabel: "Primer",
    lightUnified: createUnifiedTheme("github-primer", "light"),
    darkUnified: createUnifiedTheme("github-primer", "dark"),
} as const;

/**
 * IBM Carbon theme
 *
 * provides enterprise-grade design system with layer-based elevation.
 * uses IBM's Carbon design system tokens.
 *
 * **design philosophy:**
 * - layer color changes for elevation (minimal shadows)
 * - strict gray palette with blue accents
 * - accessibility-first design
 *
 * **source:** https://carbondesignsystem.com
 * **architecture:** Carbon's layer philosophy guides CineXplorer's unified adapter architecture.
 */
export const ibmCarbonTheme: Theme = {
    name: "ibm-carbon",
    label: "IBM Carbon",
    shortLabel: "Carbon",
    lightUnified: createUnifiedTheme("ibm-carbon", "light"),
    darkUnified: createUnifiedTheme("ibm-carbon", "dark"),
} as const;

/**
 * GitLab Pajamas theme
 *
 * provides clean, modern aesthetic with balanced shadows.
 * uses GitLab's Pajamas design system tokens.
 *
 * **design philosophy:**
 * - warm grays with purple/orange accents
 * - moderate shadow use (balanced approach)
 * - brand-aligned color hierarchy
 *
 * **source:** https://design.gitlab.com
 */
export const gitlabPajamasTheme: Theme = {
    name: "gitlab-pajamas",
    label: "GitLab Pajamas",
    shortLabel: "Pajamas",
    lightUnified: createUnifiedTheme("gitlab-pajamas", "light"),
    darkUnified: createUnifiedTheme("gitlab-pajamas", "dark"),
} as const;

/**
 * Material Design 3 theme
 *
 * provides vibrant, modern aesthetic following Google's M3 baseline.
 * uses Material Design 3 baseline static palette.
 *
 * **design philosophy:**
 * - vibrant purples with maroon accents
 * - 6-tier surface elevation system
 * - dynamic color roles (primary/secondary/tertiary)
 *
 * **architecture:** 3-tier color system
 * - brand: purple (Material's signature primary color)
 * - primary: purple (action buttons, same as brand)
 * - tertiary: maroon (contrasting accent for links/interactive text)
 *
 * **source:** https://m3.material.io/styles/color/static/baseline
 */
export const materialDesign3Theme: Theme = {
    name: "material-design-3",
    label: "Material Design 3",
    shortLabel: "Material",
    lightUnified: createUnifiedTheme("material-design-3", "light"),
    darkUnified: createUnifiedTheme("material-design-3", "dark"),
} as const;
