import logger from "@/services/logger";
/**
 * utility functions for CSRF token management.
 *
 * helpers to retrieve the CSRF token from cookies and ensure the token is set before making unsafe API requests.
 * intended for use in services and interceptors that require CSRF protection.
 */

import { getTokenFromCookie } from "./tokenUtils";

/**
 * gets the CSRF token from the browser cookie
 */
export function getCsrfToken(): string | null {
    return getTokenFromCookie("csrftoken");
}

/**
 * ensures the CSRF token cookie is present.
 * if not, fetches it from the backend and waits briefly for the cookie to be set.
 * @param baseUrl - the base API URL to use for fetching the CSRF token
 * @throws Error if CSRF token fetch fails or returns non-2xx status
 */
export async function ensureCsrfTokenCookie(baseUrl: string): Promise<void> {
    if (!getCsrfToken()) {
        try {
            const response = await fetch(`${baseUrl}/csrf/`, {
                credentials: "include",
            });

            if (!response.ok) {
                throw new Error(
                    `CSRF token fetch failed: ${response.status} ${response.statusText}`,
                );
            }

            // wait briefly for cookie to be set by browser
            await new Promise((resolve) => setTimeout(resolve, 100));
        } catch (error) {
            // log error and rethrow so callers can handle appropriately
            logger.error("Failed to initialize CSRF token:", {
                errorType: error instanceof Error ? error.name : "unknown",
            });
            throw error;
        }
    }
}
