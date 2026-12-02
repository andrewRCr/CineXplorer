/**
 * error utilities
 *
 * shared helpers for handling Axios errors consistently across the application.
 * provides type-safe error inspection without requiring direct Axios type imports.
 */

/**
 * shape of Axios-like errors with response data.
 * used for type narrowing without importing Axios types directly.
 */
export interface AxiosErrorLike {
    response?: {
        status?: number;
        data?: {
            detail?: string;
            error?: string;
            message?: string;
            code?: string;
            email?: string;
            resend_token?: string;
        };
    };
    message?: string;
}

/**
 * type guard for Axios-like errors.
 * returns true if the error has a response property (characteristic of Axios errors).
 */
export function isAxiosError(error: unknown): error is AxiosErrorLike {
    return typeof error === "object" && error !== null && "response" in error;
}

/**
 * extract HTTP status code from an error.
 * returns undefined if the error is not an Axios error or has no status.
 */
export function getErrorStatus(error: unknown): number | undefined {
    if (isAxiosError(error)) {
        return error.response?.status;
    }
    return undefined;
}

/**
 * check if an error has a specific HTTP status code.
 * convenience wrapper for common status checks (e.g., 401, 429, 500).
 *
 * @example
 * if (hasErrorStatus(error, 429)) {
 *     showRateLimitMessage();
 * }
 */
export function hasErrorStatus(error: unknown, status: number): boolean {
    return getErrorStatus(error) === status;
}

/**
 * extract a human-readable error message from an error.
 * checks various backend error message formats (detail, error, message).
 */
export function getErrorMessage(error: unknown): string {
    if (isAxiosError(error)) {
        // check various backend error message formats
        const data = error.response?.data;
        return (
            data?.detail ?? data?.error ?? data?.message ?? error.message ?? ""
        );
    }
    if (error instanceof Error) {
        return error.message;
    }
    return "";
}
