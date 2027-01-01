import { isRecord } from "@/utilities/typeGuards";
import {
    isLegalDocumentPath,
    loginPathFor,
    signInRoute,
} from "@/utilities/returnPath";
import { DEMO_ENDED_PARAM, ROUTES } from "@/constants/routes";
import { apiBaseUrl as BASE_URL } from "@/config/baseUrls";
import axios, {
    AxiosError,
    CanceledError,
    type InternalAxiosRequestConfig,
} from "axios";
import {
    clearEndedSignIn,
    getAuthTokens,
    getTokenExpiration,
    isDemoToken,
    isSameUser,
    setAuthTokens,
} from "@/utilities/tokenUtils";
import {
    ensureCsrfTokenCookie,
    getCsrfToken,
} from "@/utilities/csrfTokenFetcher";
import { getPaginationContextId } from "./paginationContext";
import { toaster } from "@/components/core/chakra/toaster";

declare module "axios" {
    interface AxiosRequestConfig {
        /** the caller renders email-delivery 503s; other failures still use the global toast */
        handlesEmailDeliveryFailure?: boolean;
        /** a caller may retire its feedback while an already-dispatched request settles */
        shouldReportServerError?: () => boolean;
        /** observes a refusal from the endpoint before any sign-in renewal */
        onEndpointRefusal?: () => void;
        /** session-independent operations must not renew a previous session */
        skipAuthRefresh?: boolean;
        /** nobody is waiting for this request, so it must fail silently */
        noOneWaiting?: boolean;
    }
}

/**
 * Axios client configured for two-pattern authentication.
 *
 * pattern 1 - email/password (JWT):
 * - access tokens sent in Authorization header (from localStorage/sessionStorage)
 * - refresh tokens sent as HTTP-only cookie (withCredentials: true)
 * - expired tokens renewed before requests, with 401 recovery as a fallback
 *
 * pattern 2 - OAuth (session):
 * - session cookies sent automatically (withCredentials: true)
 * - no Authorization header (session-based authentication only)
 * - no token refresh needed (session managed by backend)
 *
 * request queuing prevents concurrent refresh calls.
 */
const apiClient = axios.create({
    baseURL: BASE_URL,
    headers: {
        "Content-Type": "application/json",
    },
    // CRITICAL: send cookies with every request
    // - OAuth: session cookie (HTTP-only, manages authentication)
    // - email/password: refresh token cookie (HTTP-only, for token refresh)
    withCredentials: true,
});

const refreshUrl = `${BASE_URL}/auth/refresh`;

let pendingRefresh: Promise<string> | null = null;
let refreshController: AbortController | null = null;
let authSessionVersion = 0;
let sessionResolution: { version: number } | null = null;

/** identify asynchronous work belonging to the current sign-in */
export const getAuthSessionVersion = () => authSessionVersion;

export const isSessionResolving = () =>
    sessionResolution?.version === authSessionVersion;

export const canHandlePasswordFailure = (
    version: number,
    signal?: Pick<AbortSignal, "aborted">,
) =>
    version === authSessionVersion &&
    !isSessionResolving() &&
    !signal?.aborted &&
    Boolean(getAuthTokens().access_token);

/** keep background credential work subordinate to the provider-return session read */
export function beginSessionResolution(signal?: AbortSignal): () => void {
    const resolution = { version: authSessionVersion };
    sessionResolution = resolution;
    const release = () => {
        if (sessionResolution === resolution) sessionResolution = null;
        signal?.removeEventListener("abort", release);
    };
    if (signal?.aborted) release();
    else signal?.addEventListener("abort", release, { once: true });
    return release;
}

/** retire old renewal work before clearing credentials or accepting a new sign-in */
export function invalidateAuthSession(): void {
    authSessionVersion++;
    sessionResolution = null;
    refreshController?.abort();
    refreshController = null;
    pendingRefresh = null;
}

/**
 * the browser holds one refresh cookie for all its tabs, so it renews whoever signed in last. a tab whose own sign-in
 * it no longer renews has been refused, whoever the new token is for
 */
class RenewedForSomeoneElseError extends Error {
    constructor() {
        super("The browser's sign-in now belongs to someone else");
    }
}

export function isRenewalRefusal(error: unknown): boolean {
    if (error instanceof RenewedForSomeoneElseError) return true;
    const status = axios.isAxiosError(error)
        ? error.response?.status
        : undefined;
    return status === 400 || status === 401;
}

export function isRenewalResponse(error: unknown): boolean {
    if (error instanceof RenewedForSomeoneElseError) return true;
    // the interceptor rebinds error.config to its caller; response.config still names the renewal
    return (
        axios.isAxiosError(error) && error.response?.config.url === refreshUrl
    );
}

/**
 * renew a password session once per tab, serializing rotating cookies across tabs. a token for anyone but the person
 * being renewed is neither stored nor reused
 */
export function refreshAccessToken(): Promise<string> {
    if (pendingRefresh) return pendingRefresh;

    const { access_token: startingToken, storage } = getAuthTokens();
    if (!startingToken)
        return Promise.reject(new Error("No password session to refresh"));
    const sessionVersion = getAuthSessionVersion();
    const controller = new AbortController();
    refreshController = controller;
    const assertCurrentSession = () => {
        if (
            sessionVersion !== getAuthSessionVersion() ||
            !getAuthTokens().access_token
        )
            throw new CanceledError("Authentication session changed");
    };
    const startingExpiry = getTokenExpiration(startingToken);

    const renew = async (): Promise<string> => {
        assertCurrentSession();
        const { access_token: currentToken } = getAuthTokens();
        if (currentToken && !isSameUser(currentToken, startingToken))
            throw new RenewedForSomeoneElseError();
        const currentExpiry = currentToken
            ? getTokenExpiration(currentToken)
            : null;
        if (
            currentToken &&
            currentExpiry &&
            startingExpiry &&
            currentExpiry.getTime() > Date.now() &&
            currentExpiry.getTime() > startingExpiry.getTime()
        ) {
            return currentToken;
        }

        await ensureCsrfTokenCookie(BASE_URL);
        assertCurrentSession();
        const response = await axios.post<unknown>(
            refreshUrl,
            {},
            {
                withCredentials: true,
                signal: controller.signal,
                headers: { "X-CSRFToken": getCsrfToken() || "" },
            },
        );
        assertCurrentSession();
        if (getAuthTokens().access_token !== currentToken)
            throw new CanceledError("Authentication credentials changed");
        const data = response.data;
        if (
            response.status !== 200 ||
            !isRecord(data) ||
            typeof data.access_token !== "string" ||
            !data.access_token
        ) {
            throw new Error(
                "Token refresh did not return a valid access token",
            );
        }
        if (!isSameUser(data.access_token, startingToken))
            throw new RenewedForSomeoneElseError();
        setAuthTokens(data.access_token, storage);
        return data.access_token;
    };

    const renewal = navigator.locks
        ? navigator.locks.request("cinexplorer-auth-refresh", renew)
        : renew();
    const pending = renewal.finally(() => {
        // an obsolete completion must not erase a newer session's shared promise
        if (pendingRefresh === pending) {
            pendingRefresh = null;
            refreshController = null;
        }
    });
    pendingRefresh = pending;
    return pending;
}

type AuthRequestConfig = InternalAxiosRequestConfig & {
    _retry?: boolean;
    _authSessionVersion?: number;
};

function assertAuthSessionVersion(
    sessionVersion: number,
    signal?: Pick<AbortSignal, "aborted">,
): void {
    if (signal?.aborted) throw new CanceledError("Request canceled");
    if (sessionVersion !== getAuthSessionVersion())
        throw new CanceledError("Authentication session changed");
}

// errors a request fails with because its sign-in couldn't be renewed, so the request itself was never applied
const renewalFailures = new WeakSet<object>();

/** whether a request failed only because its sign-in couldn't be renewed */
export function isRenewalFailure(error: unknown): boolean {
    return (
        typeof error === "object" &&
        error !== null &&
        renewalFailures.has(error)
    );
}

/** apply the same current-session failure handling to both interceptor renewal paths */
async function refreshRequestToken(
    sessionVersion: number,
    request: AuthRequestConfig,
    expiredToken: string,
): Promise<string> {
    assertAuthSessionVersion(sessionVersion, request.signal);
    try {
        const renewedToken = await refreshAccessToken();
        assertAuthSessionVersion(sessionVersion, request.signal);
        return renewedToken;
    } catch (error) {
        if (axios.isCancel(error)) throw error;
        assertAuthSessionVersion(sessionVersion, request.signal);
        // each waiting operation keeps its own retry budget and feedback policy
        const failure = axios.isAxiosError<unknown>(error)
            ? AxiosError.from(
                  error,
                  error.code,
                  request,
                  error.request,
                  error.response,
              )
            : error;
        if (typeof failure === "object" && failure !== null)
            renewalFailures.add(failure);
        if (
            !isRenewalRefusal(error) ||
            !canHandlePasswordFailure(sessionVersion, request.signal)
        )
            throw failure;
        if (openHomeForEndedDemo(expiredToken)) return new Promise(() => {});
        clearEndedSignIn(expiredToken);
        retirePage();
        const { pathname } = window.location;
        if (isDemoToken(expiredToken) && signInRoute(pathname)) {
            // left unanswered, so the form the visitor came for doesn't take this for its own failure
            window.location.reload();
            return new Promise(() => {});
        }
        if (isLegalDocumentPath(pathname)) {
            // re-read the session and discard the old account's in-memory data
            window.location.reload();
            throw failure;
        }
        const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`;
        const loginUrl = new URL(
            loginPathFor(returnTo),
            window.location.origin,
        );
        loginUrl.searchParams.set("session_expired", "true");
        window.location.href = `${loginUrl.pathname}${loginUrl.search}`;
        throw failure;
    }
}

let readShownUser: () => string | undefined = () => undefined;

/** the ID of the person the page shows; the server refuses a request that would act as anyone else */
export const getShownUser = () => readShownUser();
export function setShownUser(read: typeof readShownUser): void {
    readShownUser = read;
}

let readSignInShown: () => boolean = () => true;

/** hand in how a page tells whether the browser's sign-in is still that of the person it shows */
export function setSignInCheck(read: typeof readSignInShown): void {
    readSignInShown = read;
}

let requestHold: Promise<void> | null = null;

/** keep new requests waiting until the returned function runs */
export function holdRequests(): () => void {
    let release = () => {};
    requestHold = new Promise((resolve) => {
        release = resolve;
    });
    return release;
}

/**
 * send nothing more from a page that shows someone whose sign-in has ended, since any the browser has left is someone
 * else's. the caller loads another page, and this one loads afresh if Back restores it
 */
export function retirePage(): void {
    holdRequests();
    window.addEventListener("pageshow", ({ persisted }) => {
        if (persisted) window.location.reload();
    });
}

/**
 * end a demo whose sign-in the server has refused, and open Home, which says so. false for any other sign-in, for one
 * another tab has cleared or replaced, for a demo still starting, and on a sign-in form or a legal page, whose visitor
 * stays for what they came for.
 */
export function openHomeForEndedDemo(endedToken: string): boolean {
    const { access_token } = getAuthTokens();
    const { pathname } = window.location;
    if (
        !isDemoToken(endedToken) ||
        isSessionResolving() ||
        !access_token ||
        !isSameUser(access_token, endedToken) ||
        signInRoute(pathname) ||
        isLegalDocumentPath(pathname)
    )
        return false;
    retirePage();
    clearEndedSignIn(endedToken);
    window.location.href = `${ROUTES.HOME}?${DEMO_ENDED_PARAM}=true`;
    return true;
}

/** load the page afresh when it shows someone who is no longer signed in here */
export function reloadPage(): void {
    retirePage();
    window.location.reload();
}

// request interceptor: attach JWT access token (email/password), CSRF token, and pagination context
apiClient.interceptors.request.use(async (config: AuthRequestConfig) => {
    const sessionVersion =
        config._authSessionVersion ?? getAuthSessionVersion();
    config._authSessionVersion = sessionVersion;
    // the page can be retired while this waits, so whatever hold is then in place counts too
    let hold: typeof requestHold = null;
    while (hold !== requestHold) {
        hold = requestHold;
        await hold;
    }
    assertAuthSessionVersion(sessionVersion, config.signal);
    if (!readSignInShown()) {
        if (config.noOneWaiting)
            throw new CanceledError("The page's sign-in is gone");
        reloadPage();
        // left unanswered, so the page reports no failure as it goes
        return new Promise(() => {});
    }
    // attach JWT access token from storage (email/password authentication only).
    // OAuth users authenticate via session cookie automatically (no Authorization header needed).
    let { access_token } = getAuthTokens();
    const expiration = access_token ? getTokenExpiration(access_token) : null;
    if (access_token && expiration && expiration.getTime() <= Date.now()) {
        if (config.noOneWaiting)
            throw new CanceledError("Password sign-in needs renewing");
        if (!config._retry && !config.skipAuthRefresh) {
            // this request has used its one renewal, even if the server later refuses it
            config._retry = true;
            access_token = await refreshRequestToken(
                sessionVersion,
                config,
                access_token,
            );
        }
    }
    if (access_token) {
        config.headers.Authorization = `Bearer ${access_token}`;
    }

    const url = config.url ?? "";
    const method = config.method?.toLowerCase();
    const unsafeMethods = ["post", "put", "patch", "delete"];
    // the server accepts log posts without a CSRF cookie, including reports of a failed cookie read
    const isLogPost = method === "post" && url === "/logs/";
    if (method && unsafeMethods.includes(method)) {
        if (!isLogPost) await ensureCsrfTokenCookie(BASE_URL);
        const csrfToken = getCsrfToken();
        if (csrfToken) {
            config.headers["X-CSRFToken"] = csrfToken;
        }
    }

    // attach pagination context ID for movie endpoints (multi-tab isolation).
    // this ID is unique per page load and helps the backend track which movies
    // have been returned in this tab's pagination session.
    const movieEndpoints = [
        "/movies/browse",
        "/movies/now-playing",
        "/movies/upcoming",
        "/movies/search",
    ];
    if (
        movieEndpoints.some((endpoint) => url.includes(endpoint)) &&
        !config.headers.has("X-Pagination-Context")
    ) {
        config.headers["X-Pagination-Context"] = getPaginationContextId();
    }

    // CSRF initialization also yields; do not dispatch work from an older sign-in
    assertAuthSessionVersion(sessionVersion, config.signal);
    const shown = getShownUser();
    if (shown !== undefined) config.headers["X-Shown-User"] = shown;
    return config;
});

// response interceptor: handle token refresh (JWT only) and authentication errors
apiClient.interceptors.response.use(
    (response) => response,
    async (error: unknown) => {
        // if the error is a cancellation, we don't need to do anything
        if (axios.isCancel(error)) {
            throw error;
        }

        if (!axios.isAxiosError<unknown>(error)) throw error;
        if (error.config?.noOneWaiting) throw error;

        // check for server errors (5xx) and show toast notification.
        // this provides consistent user feedback for infrastructure/backend failures.
        const handledEmailFailure =
            error.response?.status === 503 &&
            error.config?.handlesEmailDeliveryFailure;
        if (
            error.response &&
            error.response.status >= 500 &&
            !handledEmailFailure &&
            (error.config?.shouldReportServerError?.() ?? true)
        ) {
            toaster.error({
                id: "server-error",
                title: "Something went wrong.",
                description: "Try again later.",
                closable: true,
            });
            // continue to reject the error so callers can still handle it
        }

        // someone else is signed in now, so the page loads afresh as them
        if (
            error.response?.status === 412 &&
            error.config?.headers.has("X-Shown-User")
        ) {
            reloadPage();
            // left unanswered, so the page reports no failure as it goes
            return new Promise(() => {});
        }

        if (!error.config) throw error;
        const originalRequest: AuthRequestConfig = error.config;
        if (
            !isRenewalFailure(error) &&
            (error.response?.status === 401 || error.response?.status === 403)
        )
            originalRequest.onEndpointRefusal?.();

        // check for authentication error (401 only - 403 is authorization, not authentication).
        // note: this refresh flow only applies to email/password (JWT) authentication.
        // OAuth users have session cookies managed by backend (no client-side refresh needed).
        if (
            error.response &&
            error.response.status === 401 &&
            !originalRequest._retry &&
            !originalRequest.skipAuthRefresh
        ) {
            const sessionVersion =
                originalRequest._authSessionVersion ?? getAuthSessionVersion();
            assertAuthSessionVersion(sessionVersion, originalRequest.signal);
            // check if user has JWT tokens (email/password authentication)
            const { access_token } = getAuthTokens();

            // OAuth users won't have JWT tokens - let them handle 401 via session endpoint
            if (!access_token) {
                throw error;
            }

            // a request is only ever repeated as the person who sent it
            const sent = originalRequest.headers.Authorization;
            if (typeof sent === "string" && !isSameUser(sent, access_token)) {
                throw error;
            }

            originalRequest._retry = true;
            const renewedToken = await refreshRequestToken(
                sessionVersion,
                originalRequest,
                access_token,
            );
            // retry failures must not clear a successfully renewed session
            originalRequest.headers.Authorization = `Bearer ${renewedToken}`;
            return apiClient(originalRequest);
        }

        // for all other errors, just pass them along
        throw error;
    },
);

export default apiClient;
export { CanceledError };
