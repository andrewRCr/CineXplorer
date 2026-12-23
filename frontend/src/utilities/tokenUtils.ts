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

/**
 * decodes JWT payload and extracts expiration timestamp
 * @param token - JWT token string
 * @returns expiration Date or null if token is invalid
 */
export function getTokenExpiration(token: string): Date | null {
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

        // JWT exp claim is in seconds, Date expects milliseconds
        if (
            isRecord(decoded) &&
            decoded.exp &&
            typeof decoded.exp === "number"
        ) {
            return new Date(decoded.exp * 1000);
        }

        return null;
    } catch {
        // invalid JWT format
        return null;
    }
}

/**
 * returns whether the user is initially authenticated based on storage
 */
export function getInitialAuthenticatedValue(): boolean {
    const authenticated =
        localStorage.getItem("isAuthenticated") ||
        sessionStorage.getItem("isAuthenticated");
    return authenticated !== null && authenticated === "true";
}

/**
 * returns the storage type currently being used for authentication
 */
export function getCurrentStorageType(): TokenStorage {
    if (localStorage.getItem("isAuthenticated") === "true") {
        return "localStorage";
    }

    if (sessionStorage.getItem("isAuthenticated") === "true") {
        return "sessionStorage";
    }

    return "localStorage"; // default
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
 * 1. localStorage (remember-me=true)
 * 2. sessionStorage (remember-me=false)
 *
 * note: refresh token is always in HTTP-only cookie (not accessible here)
 *
 * @returns object with access_token and storage source
 */
export const getAuthTokens = () => {
    clearLegacyRefreshTokens();
    // prefer local storage, then the remember-me=false session storage
    let accessToken = localStorage.getItem("access_token");

    if (accessToken) {
        return {
            access_token: accessToken,
            storage: "localStorage" as TokenStorage,
        };
    }

    // check sessionStorage (fallback for remember-me=false)
    accessToken = sessionStorage.getItem("access_token");

    return {
        access_token: accessToken,
        storage: "sessionStorage" as TokenStorage,
    };
};

/**
 * checks if stored tokens are expired
 *
 * for hybrid authentication:
 * - decodes JWT and checks actual expiration timestamp
 * - fallback to localStorage timestamp if JWT parsing fails
 * - returns true if expired or unparseable (defensive approach)
 *
 * @returns true if tokens are expired or invalid
 */
export const areTokensExpired = (): boolean => {
    const { access_token } = getAuthTokens();

    // no token = considered expired
    if (!access_token) return true;

    // try to get actual JWT expiration
    const jwtExpiration = getTokenExpiration(access_token);
    if (jwtExpiration) {
        return Date.now() > jwtExpiration.getTime();
    }

    // fallback to localStorage expiration timestamp
    const expirationTime = localStorage.getItem("token_expiration");
    if (expirationTime) {
        return Date.now() > parseInt(expirationTime);
    }

    // can't determine expiration - treat as not expired (allow backend to validate)
    return false;
};

/** removes the authentication tokens kept for this tab alone, leaving any that every tab shares */
export const clearTabTokens = () => {
    sessionStorage.removeItem("access_token");
    sessionStorage.removeItem("refresh_token");
    sessionStorage.removeItem("token_expiration");
    sessionStorage.removeItem("isAuthenticated");
};

/**
 * removes authentication tokens from both storages.
 * note: HTTP-only refresh token cookie must be cleared by backend.
 */
export const clearAuthTokens = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("token_expiration");
    localStorage.removeItem("isAuthenticated");

    clearTabTokens();
};
