import { defineRecipe } from "@chakra-ui/react";

/**
 * badge recipe implementing semantic status and categorization patterns
 *
 * single-part component with semantic color pairs for solid backgrounds.
 *
 * variants:
 * - success: positive status (green) - bg: success, text: on-success
 * - warning: caution status (amber/yellow) - bg: warning, text: on-warning
 * - error: danger/error status (red) - bg: destructive, text: on-destructive
 * - info: informational status (blue) - bg: info, text: on-info
 * - neutral: non-semantic categorization (gray) - bg: badge, text: on-badge
 *
 * pattern: solid fill badges with on-* color pairs for high contrast
 * - status badges use semantic colors (success, warning, destructive, info)
 * - neutral badges use badge token for genre tags, content ratings, etc.
 *
 * film cards show a plain dot and number or a dash. The film page uses an outlined dot chip or,
 * below ten votes, a filled neutral badge with a vote-counted average or a no-votes label.
 */
export const badgeRecipe = defineRecipe({
    className: "badge",

    base: {
        // foundation styles for all badges
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: "medium",
        fontSize: "xs",
        px: "2",
        py: "0.5",
        borderRadius: "sm",
        lineHeight: "1",
        whiteSpace: "nowrap",
    },

    variants: {
        variant: {
            /**
             * success variant: positive outcomes, active status
             * - solid green background
             * - high contrast text (on-success)
             */
            success: {
                bg: "success",
                color: "on-success",
            },

            /**
             * warning variant: caution states, pending status
             * - solid amber/yellow background
             * - high contrast text (on-warning)
             */
            warning: {
                bg: "warning",
                color: "on-warning",
            },

            /**
             * error variant: danger, deleted, error states
             * - solid red background (destructive token)
             * - high contrast text (on-destructive)
             *
             * note: uses "destructive" semantic token (matches our color system)
             * while exposing "error" variant name (matches Chakra conventions)
             */
            error: {
                bg: "destructive",
                color: "on-destructive",
            },

            /**
             * info variant: informational, new, neutral status
             * - solid blue background
             * - high contrast text (on-info)
             */
            info: {
                bg: "info",
                color: "on-info",
            },

            /**
             * neutral variant: non-semantic categorization
             * - neutral gray background (badge token)
             * - high contrast text (on-badge - ADR-011 canonical naming)
             *
             * use cases: genre tags, content ratings (PG-13), years, film page scores below ten votes,
             * and non-semantic labels
             * distinct from status colors which convey semantic meaning
             */
            neutral: {
                bg: "badge",
                color: "on-badge",
            },
        },
    },

    defaultVariants: {
        variant: "neutral",
    },
});
