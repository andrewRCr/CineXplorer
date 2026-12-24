import { isRecord } from "@/utilities/typeGuards";
/**
 * utility functions for authentication token management.
 *
 * supports hybrid authentication architecture:
 * - access tokens: localStorage (5-min lifetime, readable by JavaScript)
 * - refresh tokens: HTTP-only cookies (14-day lifetime, unavailable to JavaScript)
 *
 * this balances security with UX - access tokens allow instant auth checks
 * and session warnings, while refresh tokens stay outside browser storage.
 */

/**
 * storage type for authentication tokens
 */
export type TokenStorage = "localStorage" | "sessionStorage";

/**
 * gets a specific cookie value by name
 * @param name - cookie name to retrieve
 * @returns cookie value or null if not found
 */
export function getTokenFromCookie(name: string): string | null {
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);

    if (parts.length === 2) {
        const cookieValue = parts.pop()?.split(";").shift();
        return cookieValue ? decodeURIComponent(cookieValue) : null;
    }

    return null;
}

/** decode a JWT's payload without verifying it, or return null for a token that can't be read */
function readClaims(token: string): Record<string, unknown> | null {
    try {
        // JWT structure: header.payload.signature
        const parts = token.split(".");
        if (parts.length !== 3) return null;

        // decode base64url payload (middle part)
        const payload = parts[1];
        if (payload === undefined) return null;
        const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
        const jsonPayload = decodeURIComponent(
            atob(base64)
                .split("")
                .map(
                    (c) =>
                        "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2),
                )
                .join(""),
        );

        const decoded: unknown = JSON.parse(jsonPayload);
        return isRecord(decoded) ? decoded : null;
    } catch {
        // invalid JWT format
        return null;
    }
}

/** the ID of the person a token signs in */
export function getTokenUser(token: string): string | undefined {
    const id = readClaims(token)?.user_id;
    return typeof id === "number" || typeof id === "string"
        ? String(id)
        : undefined;
}

/** whether a token was issued to this user, whose ID the token may carry as text; one with no ID matches no token */
export const isTokenFor = (
    token: string,
    user: number | null | undefined,
): boolean => typeof user === "number" && getTokenUser(token) === String(user);

/**
 * decodes JWT payload and extracts expiration timestamp
 * @param token - JWT token string
 * @returns expiration Date or null if token is invalid
 */
export function getTokenExpiration(token: string): Date | null {
    const expiration = readClaims(token)?.exp;
    // JWT exp claim is in seconds, Date expects milliseconds
    return expiration && typeof expiration === "number"
        ? new Date(expiration * 1000)
        : null;
}

/** whether two access tokens are for the same person */
export const isSameUser = (token: string, other: string): boolean =>
    readClaims(token)?.user_id === readClaims(other)?.user_id;

/**
 * returns whether the user is initially authenticated based on storage
 */
export function getInitialAuthenticatedValue(): boolean {
    const { storage } = getAuthTokens();
    return window[storage].getItem("isAuthenticated") === "true";
}

/** remove refresh-token copies left in browser storage by earlier clients */
const clearLegacyRefreshTokens = () => {
    localStorage.removeItem("refresh_token");
    sessionStorage.removeItem("refresh_token");
};

/**
 * sets authentication tokens in the specified storage
 *
 * for hybrid authentication (default):
 * - access token stored in localStorage for instant auth checks
 * - refresh token managed by backend in HTTP-only cookie (not set here)
 * - isAuthenticated flag for quick boolean checks
 *
 * @param accessToken - JWT access token
 * @param storage - storage type (default: localStorage for hybrid auth)
 */
export const setAuthTokens = (
    accessToken: string,
    storage: TokenStorage = "localStorage",
) => {
    clearLegacyRefreshTokens();
    const storageObj =
        storage === "localStorage" ? localStorage : sessionStorage;

    // store the access token under the shared browser-storage key
    storageObj.setItem("access_token", accessToken);
    storageObj.setItem("isAuthenticated", "true");

    // store actual JWT expiration time for quick checks
    const expiration = getTokenExpiration(accessToken);
    if (expiration) {
        storageObj.setItem("token_expiration", expiration.getTime().toString());
    }
};

/**
 * gets the access token and removes obsolete refresh-token storage copies
 *
 * priority order (hybrid authentication):
 * 1. sessionStorage (remember-me=false), this tab's own sign-in
 * 2. localStorage (remember-me=true), which every tab shares and another tab can replace with someone else's
 *
 * note: refresh token is always in HTTP-only cookie (not accessible here)
 *
 * @returns object with access_token and storage source
 */
export const getAuthTokens = () => {
    clearLegacyRefreshTokens();
    const own = sessionStorage.getItem("access_token");
    const shared = localStorage.getItem("access_token");
    const storage: TokenStorage =
        !own && shared ? "localStorage" : "sessionStorage";
    return { access_token: own || shared, storage };
};

/**
 * checks if stored tokens are expired
 *
 * for hybrid authentication:
 * - decodes JWT and checks actual expiration timestamp
 * - fallback to the timestamp stored with the token if JWT parsing fails
 * - returns true if expired or unparseable (defensive approach)
 *
 * @returns true if tokens are expired or invalid
 */
export const areTokensExpired = (): boolean => {
    const { access_token, storage } = getAuthTokens();

    // no token = considered expired
    if (!access_token) return true;

    // try to get actual JWT expiration
    const jwtExpiration = getTokenExpiration(access_token);
    if (jwtExpiration) {
        return Date.now() > jwtExpiration.getTime();
    }

    // fallback to the stored expiration timestamp
    const expirationTime = window[storage].getItem("token_expiration");
    if (expirationTime) {
        return Date.now() > parseInt(expirationTime);
    }

    // can't determine expiration - treat as not expired (allow backend to validate)
    return false;
};

const clearStoredTokens = (storage: TokenStorage) => {
    window[storage].removeItem("access_token");
    window[storage].removeItem("refresh_token");
    window[storage].removeItem("token_expiration");
    window[storage].removeItem("isAuthenticated");
};

/** removes the authentication tokens kept for this tab alone, leaving any that every tab shares */
export const clearTabTokens = () => clearStoredTokens("sessionStorage");

/** removes a sign-in the server has ended from both storages, leaving someone else's */
export const clearEndedSignIn = (endedToken: string) => {
    for (const storage of ["sessionStorage", "localStorage"] as const) {
        const stored = window[storage].getItem("access_token");
        if (!stored || isSameUser(stored, endedToken))
            clearStoredTokens(storage);
    }
};

/**
 * removes authentication tokens from both storages.
 * note: HTTP-only refresh token cookie must be cleared by backend.
 */
export const clearAuthTokens = () => {
    clearStoredTokens("localStorage");
    clearStoredTokens("sessionStorage");
};
