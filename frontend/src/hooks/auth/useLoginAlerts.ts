import logger from "@/services/logger";
import { useState, useCallback, useEffect } from "react";
import * as authService from "@/services/authService";
import { announce } from "@/lib/announcer";
import { getErrorMessage, hasErrorStatus } from "@/utilities/axiosErrorUtils";

export const SIGNED_OUT = "You've been logged out.";
const SIGN_OUT_FAILED =
    "We couldn't confirm you're signed out. Check your connection, then try again.";

// ============================================================================
// types
// ============================================================================

/**
 * discriminated union for the login page's alert, shown in the sign-in card above the form.
 * only one alert can be active at a time.
 */
export type LoginAlert =
    | { type: "general"; message: string }
    | {
          type: "emailVerification";
          message: string;
          resendToken: string;
          /** the last resend failed; the alert keeps its resend action so the visitor can retry */
          failed?: boolean;
      }
    | { type: "signOutFailed"; message: string }
    | { type: "notice"; status: "success" | "info"; message: string };

// ============================================================================
// hook
// ============================================================================

/**
 * manages alert state for the Login page.
 *
 * consolidates the page's messages into a single discriminated union:
 * - general: auth errors (wrong password, etc.)
 * - emailVerification: email not verified, with a resend action that reports its result in place
 * - signOutFailed: a sign-out the server didn't confirm, with an action that sends it again
 * - notice: a confirmation or state the visitor arrives with (account created, email verified, signed out, session
 *   expired, password reset).
 */
export function useLoginAlerts() {
    const [alert, setAlert] = useState<LoginAlert | null>(null);

    // screen readers hear each notice and verification message as it shows, through the app's live region; errors
    // announce themselves (role="alert")
    useEffect(() => {
        if (alert?.type === "emailVerification" || alert?.type === "notice")
            announce(alert.message);
    }, [alert]);

    // ---------------------------------------------------------------------------
    // alert setters
    // ---------------------------------------------------------------------------

    const showGeneralError = useCallback((message: string) => {
        setAlert({ type: "general", message });
    }, []);

    const showEmailVerificationError = useCallback(
        (message: string, resendToken: string) => {
            setAlert({ type: "emailVerification", message, resendToken });
        },
        [],
    );

    const showNotice = useCallback(
        (message: string, status: "success" | "info" = "success") => {
            setAlert({ type: "notice", status, message });
        },
        [],
    );

    const showSignOutFailed = useCallback((message = SIGN_OUT_FAILED) => {
        setAlert({ type: "signOutFailed", message });
    }, []);

    /** report a repeated sign-out where its alert still shows: the visitor may have typed or dismissed it meanwhile */
    const settleSignOut = useCallback((confirmed: boolean) => {
        setAlert((current) => {
            if (current?.type !== "signOutFailed") return current;
            // a confirmed one loads the page afresh, but that can take a while, and Back may restore this page
            return confirmed
                ? { type: "notice", status: "success", message: SIGNED_OUT }
                : { type: "signOutFailed", message: SIGN_OUT_FAILED };
        });
    }, []);

    const clearAlert = useCallback(() => {
        setAlert(null);
    }, []);

    /**
     * clears an error, keeping a notice, which clears only when the visitor types or dismisses it. a failed sign-out
     * stays too: pressing its button leaves the empty form, whose errors would clear the alert before the press lands.
     */
    const clearErrorAlert = useCallback(() => {
        setAlert((current) =>
            current?.type === "notice" || current?.type === "signOutFailed"
                ? current
                : null,
        );
    }, []);

    // ---------------------------------------------------------------------------
    // actions
    // ---------------------------------------------------------------------------

    const handleResendVerification = useCallback(
        async (resendToken: string) => {
            // a result lands only while its verification alert still shows: the visitor may have dismissed it, typed or
            // signed in again while the request ran
            const replace = (next: LoginAlert) =>
                setAlert((current) =>
                    current?.type === "emailVerification" &&
                    current.resendToken === resendToken
                        ? next
                        : current,
                );
            const report = (message: string, failed = false) =>
                replace({
                    type: "emailVerification",
                    message,
                    resendToken,
                    failed,
                });
            // each attempt changes the alert twice, so a repeated result is still seen and heard
            report("Sending a new verification email...");
            try {
                await authService.resendVerificationEmail(resendToken);
                report(
                    "Verification email sent. Check your inbox for the link.",
                );
            } catch (error: unknown) {
                // the resend link has expired or was already used, and only signing in again
                // issues a new one, so the alert gives up its resend action
                if (hasErrorStatus(error, 400)) {
                    replace({
                        type: "general",
                        message:
                            getErrorMessage(error) ||
                            "This resend link has expired. Sign in again to get a new one.",
                    });
                    return;
                }

                logger.error("Resend verification error:", {
                    errorType: error instanceof Error ? error.name : "unknown",
                });

                if (hasErrorStatus(error, 429)) {
                    report(
                        "Too many requests. Please wait a moment before trying again.",
                        true,
                    );
                } else if (hasErrorStatus(error, 503)) {
                    report(
                        getErrorMessage(error) ||
                            "Failed to send the email. Please try again later.",
                        true,
                    );
                } else {
                    report(
                        "Failed to send the email. Please try again later.",
                        true,
                    );
                }
            }
        },
        [],
    );

    return {
        alert,
        showGeneralError,
        showEmailVerificationError,
        showNotice,
        showSignOutFailed,
        settleSignOut,
        clearAlert,
        clearErrorAlert,
        handleResendVerification,
    };
}
