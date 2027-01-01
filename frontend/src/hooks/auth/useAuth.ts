import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSharedSignOut } from "./useSharedSignOut";
import { sessionQuery } from "@/lib/queries";
import {
    sessionKey,
    beginUserChange,
    resetUserQueries,
    clearSession,
    getChangeCount,
    isSignInShown,
    showStartedDemo,
    RetryableSessionReadError,
} from "@/lib/session";
/**
 * useAuth
 *
 * session state comes from the shared query; authentication commands write it after cancelling reads.
 * it is used by AuthContextProvider to provide state to the context.
 *
 * supports hybrid authentication:
 * - instant auth detection from browser storage (no network call needed)
 * - OAuth callbacks authenticated through their allauth session
 * - shared token refresh on load, idle checks, profile loading and API refusals
 *
 * relationship:
 * - called by AuthContextProvider to get auth state and actions.
 * - state is shared via AuthContext.
 * - components access state using useAuthContext.
 */
import { ROUTES } from "@/constants/routes";
import {
    useState,
    useEffect,
    useLayoutEffect,
    useCallback,
    useRef,
} from "react";
import { matchPath, useNavigate, useLocation } from "react-router";
import type {
    AuthStateProps,
    AuthStatus,
    AuthResult,
    AuthError,
} from "@/types/auth-state";
import {
    isLegalDocumentPath,
    loginPathFor,
    returnPathFrom,
    safeReturnPath,
} from "@/utilities/returnPath";
import {
    getAuthSessionVersion,
    isSessionResolving,
    canHandlePasswordFailure,
    invalidateAuthSession,
    refreshAccessToken,
    isRenewalRefusal,
    openHomeForEndedDemo,
    reloadPage,
    setShownUser,
    setSignInCheck,
} from "@/services/apiClient";
import { isCancel } from "axios";
import logger from "@/services/logger";
import {
    getTokenUser,
    getInitialAuthenticatedValue,
    getAuthTokens,
    isSameUser,
    setAuthTokens,
    clearAuthTokens,
    clearEndedSignIn,
    areTokensExpired,
    type TokenStorage,
} from "@/utilities/tokenUtils";
import { isAxiosError } from "@/utilities/axiosErrorUtils";
import * as authService from "@/services/authService";

const OAUTH_SIGNUP_CLOSED = {
    code: "signup_closed",
    message:
        "GitHub didn't share a verified primary email address, so we couldn't create your account. Verify one in your GitHub email settings and try again, or sign up with email.",
};

function blocksOAuthNavigation(pathname: string, search: string): boolean {
    if (isLegalDocumentPath(pathname)) return true;
    if (!matchPath(ROUTES.LOGIN, pathname)) return false;
    const params = new URLSearchParams(search);
    return params.has("verify") || params.has("reset");
}

/**
 * ask the server to revoke and delete the refresh cookie a failed sign-in received, unless a newer sign-in or sign-out
 * has taken over since. if that fails too, the cookie stays until it expires or the next sign-in replaces it; the app
 * never renews without a stored access token.
 */
async function retireRefreshCookie(attempt: number | undefined): Promise<void> {
    if (attempt !== getAuthSessionVersion()) return;
    try {
        await authService.logout();
    } catch (error) {
        logger.warn(
            "[useAuth] Couldn't retire a failed sign-in's refresh cookie",
            { error },
        );
    }
}

export function useAuth(): AuthStateProps {
    const navigate = useNavigate();
    const location = useLocation();
    const [firstRead] = useState(() => {
        const onLogin = location.pathname === ROUTES.LOGIN;
        const provider = sessionStorage.getItem("oauth_in_progress");
        const fromGoogle = document.referrer.includes("google.com");
        const params = new URLSearchParams(location.search);
        return {
            providerReturn:
                onLogin &&
                (fromGoogle ||
                    document.referrer.includes("github.com") ||
                    provider !== null),
            hasEmailLink:
                onLogin && Boolean(params.get("verify") || params.get("reset")),
            requireConfirmedProviderSignOut:
                onLogin &&
                provider === "google" &&
                !params.has("error") &&
                !blocksOAuthNavigation(location.pathname, location.search),
            returnPath: returnPathFrom(location.search),
            locationKey: location.key,
        };
    });
    const [initialStatus] = useState<AuthStatus>(() => {
        const { access_token } = getAuthTokens();
        const isExpired = areTokensExpired();
        const hasAuthFlag = getInitialAuthenticatedValue();
        const signedIn = access_token !== null && !isExpired && hasAuthFlag;

        logger.debug("[useAuth] Initial state calculation", {
            has_access_token: access_token !== null,
            is_expired: isExpired,
            has_auth_flag: hasAuthFlag,
            result: signedIn,
        });

        // preserve immediate sign-in for a current stored token and flag until the
        // session query lands. other visitors stay resolving during its first read.
        return signedIn ? "authenticated" : "resolving";
    });
    const client = useQueryClient();
    const session = useQuery(sessionQuery(firstRead));
    const user = session.data ?? null;
    const status: AuthStatus =
        session.data === undefined && !session.isError
            ? initialStatus
            : session.data
              ? "authenticated"
              : "anonymous";
    const isAuthenticated = status === "authenticated";

    // renew idle password sessions before considering them signed out.
    // provider sessions have no access token and are managed by allauth.
    useEffect(() => {
        const checkTokenExpiration = async () => {
            if (isSessionResolving()) return;
            const sessionVersion = getAuthSessionVersion();
            const change = getChangeCount();
            const { access_token } = getAuthTokens();
            if (isAuthenticated && access_token && areTokensExpired()) {
                if (!isSignInShown(client)) {
                    reloadPage();
                    return;
                }
                try {
                    await refreshAccessToken();
                } catch (error) {
                    if (
                        isCancel(error) ||
                        !isRenewalRefusal(error) ||
                        !canHandlePasswordFailure(sessionVersion) ||
                        change !== getChangeCount()
                    )
                        return;
                    await client.cancelQueries({ queryKey: sessionKey });
                    if (
                        !canHandlePasswordFailure(sessionVersion) ||
                        change !== getChangeCount()
                    )
                        return;
                    if (openHomeForEndedDemo(access_token)) return;
                    clearEndedSignIn(access_token);
                    reloadPage();
                }
            }
        };
        const interval = setInterval(() => {
            void checkTokenExpiration();
        }, 60000);
        return () => clearInterval(interval);
    }, [client, isAuthenticated]);

    const hasHandledOAuthRef = useRef(false);
    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const errorCode = params.get("error");
        // browser history can change before React Router commits the location
        const canNavigate =
            !blocksOAuthNavigation(location.pathname, location.search) &&
            !blocksOAuthNavigation(
                window.location.pathname,
                window.location.search,
            );
        if (errorCode && canNavigate) {
            // use the fixed failure code in reports because the URL is user-controlled
            logger.error("OAuth authentication failed", { error: "oauth" });
            void navigate(loginPathFor(safeReturnPath(params.get("next"))), {
                state: {
                    oauthError: true,
                    message:
                        errorCode === OAUTH_SIGNUP_CLOSED.code
                            ? OAUTH_SIGNUP_CLOSED.message
                            : "Sign-in failed. Try again in a few minutes or choose Forgot password.",
                },
            });
            return;
        }
        const clearProviderFlags = () => {
            sessionStorage.removeItem("oauth_in_progress");
            sessionStorage.removeItem("oauth_start_time");
        };
        if (firstRead.providerReturn && !hasHandledOAuthRef.current) {
            if (session.data === undefined && !session.isError) return;
            hasHandledOAuthRef.current = true;
            clearProviderFlags();
            if (!canNavigate || firstRead.hasEmailLink) return;
            if (session.data && !getAuthTokens().access_token) {
                void navigate(firstRead.returnPath);
            } else if (
                session.data === null &&
                !session.isError &&
                firstRead.requireConfirmedProviderSignOut &&
                location.key === firstRead.locationKey &&
                location.pathname === ROUTES.LOGIN &&
                window.location.pathname === ROUTES.LOGIN
            ) {
                void navigate(loginPathFor(firstRead.returnPath), {
                    replace: true,
                    state: {
                        oauthError: true,
                        message:
                            "You're still signed out. Try again in a few minutes or choose Forgot password.",
                    },
                });
            }
        } else if (
            location.pathname === ROUTES.LOGIN &&
            location.key !== firstRead.locationKey
        ) {
            clearProviderFlags();
        }
    }, [
        firstRead,
        location.key,
        location.pathname,
        location.search,
        navigate,
        session.data,
        session.isError,
    ]);

    // until the first session read lands, the page is that of the person whose token it loaded with
    const [loadedFor] = useState(() => {
        const { access_token } = getAuthTokens();
        return {
            user: access_token ? getTokenUser(access_token) : undefined,
            change: getChangeCount(),
        };
    });
    // set before any effect sends a request
    useLayoutEffect(() => {
        const { queryKey } = sessionQuery();
        setShownUser(() => {
            const user = client.getQueryData(queryKey);
            if (user !== undefined) return user?.id?.toString();
            return loadedFor.change === getChangeCount()
                ? loadedFor.user
                : undefined;
        });
    }, [client, loadedFor]);
    useLayoutEffect(() => {
        setSignInCheck(() => isSignInShown(client));
        return () => setSignInCheck(() => true);
    }, [client]);
    const tellOtherTabs = useSharedSignOut();
    const logout = useCallback(
        async ({ repeated = false } = {}) => {
            const user = client.getQueryData(sessionQuery().queryKey);

            // a sign-out ends whatever sign-in the browser holds. a demo's visitor may have moved on to an account of
            // their own in another tab, so a demo that is no longer signed in here signs nobody out.
            if (user?.demo_ends_at && !isSignInShown(client)) {
                reloadPage();
                return false;
            }

            clearAuthTokens();
            clearSession(client);
            tellOtherTabs({ type: "signed-out", user: user?.id ?? null });
            if (!repeated) void navigate(ROUTES.LOGIN);

            let confirmed = false;
            try {
                await authService.logout();
                confirmed = true;
            } catch (error) {
                logger.error("Logout failed", { error });
                // the local session is already anonymous; the first attempt always finishes with a fresh read
            } finally {
                tellOtherTabs({ type: "settled" });
                if (confirmed || !repeated) {
                    if (isLegalDocumentPath(window.location.pathname)) {
                        window.location.reload();
                    } else {
                        window.location.href = `${ROUTES.LOGIN}?signed_out=${confirmed}`;
                    }
                }
            }
            return confirmed;
        },
        [client, navigate, tellOtherTabs],
    );

    const login = async (
        username: string,
        password: string,
        rememberMe: boolean = false,
    ): Promise<AuthResult<void>> => {
        let attempt: number | undefined;
        try {
            logger.debug(
                "[useAuth] login() called, attempting authentication...",
            );
            const response = await authService.login(
                username,
                password,
                rememberMe,
            );

            const user_id = response.user_id;
            const accessToken = response.access_token;

            if (user_id && accessToken) {
                // choose storage based on remember me setting
                const storage: TokenStorage = rememberMe
                    ? "localStorage"
                    : "sessionStorage";

                // a new sign-in owns storage and supersedes any previous renewal
                invalidateAuthSession();
                attempt = getAuthSessionVersion();
                clearAuthTokens();
                setAuthTokens(accessToken, storage);
                beginUserChange(client);
                await client.cancelQueries({ queryKey: sessionKey });
                const user = await client.fetchQuery({
                    ...sessionQuery(),
                    staleTime: 0,
                    // the form answers at once, online or not; the visitor can sign in again
                    networkMode: "always",
                    retry: false,
                });
                // other queries read again for whoever the session read found
                void resetUserQueries(client);
                // a refused read has already cleared the new token
                if (user) return { success: true, data: undefined };
                // a read that a newer sign-in cancelled also ends here, with the session's earlier empty value
                await retireRefreshCookie(attempt);
                return {
                    success: false,
                    error: { status: 500, message: "Sign-in failed" },
                };
            }

            // login response missing required credentials
            logger.error("[useAuth] login() response missing tokens", {
                hasUserId: !!user_id,
                hasAccessToken: !!accessToken,
            });

            return {
                success: false,
                error: {
                    status: 500,
                    message: "Sign-in failed: invalid server response",
                },
            };
        } catch (error: unknown) {
            logger.error("[useAuth] login() error", { error });
            const authError: AuthError = {
                status: 500,
                message: "Sign-in failed",
            };

            if (error instanceof RetryableSessionReadError) {
                // a sign-in whose session can't be read leaves nothing stored or cached
                clearAuthTokens();
                // a failed read keeps any profile an earlier read cached
                client.setQueryData(sessionQuery().queryKey, null);
                void resetUserQueries(client);
                await retireRefreshCookie(attempt);
            } else if (isAxiosError(error) && error.response) {
                const { status, data } = error.response;
                const responseData = data;
                authError.status = status || 500;
                authError.message =
                    responseData?.detail ||
                    responseData?.error ||
                    "Sign-in failed";
                if (responseData?.code) authError.code = responseData.code;
                if (responseData?.email) authError.email = responseData.email;
                if (responseData?.resend_token)
                    authError.resend_token = responseData.resend_token;
            } else if (error instanceof Error) {
                authError.message = error.message;
            }

            return { success: false, error: authError };
        }
    };

    const makeDemo = async (): Promise<AuthResult<void>> => {
        let started: string | undefined;
        let attempt: number | undefined;
        try {
            const { access_token } = await authService.startDemo();
            if (!access_token) throw new Error("The demo came without a token");
            started = access_token;
            invalidateAuthSession();
            attempt = getAuthSessionVersion();
            clearAuthTokens();
            setAuthTokens(started, "localStorage");
            beginUserChange(client);
            await showStartedDemo(client);
            return { success: true, data: undefined };
        } catch (error: unknown) {
            const status = isAxiosError(error)
                ? error.response?.status
                : undefined;
            logger.warn("[useAuth] Couldn't start a demo", { status });
            // a demo that can't be shown is signed out again, unless someone else has signed in by now
            const { access_token } = getAuthTokens();
            if (started && access_token && isSameUser(access_token, started)) {
                clearEndedSignIn(started);
                await retireRefreshCookie(attempt);
            }
            return {
                success: false,
                error: {
                    status: started ? 500 : (status ?? 500),
                    message: "The demo couldn't start",
                },
            };
        }
    };

    const [isDemoStarting, setDemoStarting] = useState(false);
    const startDemo = async (): Promise<AuthResult<void>> => {
        setDemoStarting(true);
        const result = await makeDemo();
        setDemoStarting(false);
        return result;
    };

    const register = async (
        username: string,
        email: string,
        password: string,
    ): Promise<AuthResult<void>> => {
        try {
            await authService.register(username, email, password);
            return { success: true, data: undefined };
        } catch (error: unknown) {
            const authError: AuthError = {
                status: 500,
                message: "Account creation failed",
            };

            if (isAxiosError(error) && error.response) {
                const { status, data } = error.response;
                const responseData = data;
                authError.status = status || 500;
                authError.message =
                    status === 429
                        ? "Too many tries to sign up. Wait up to an hour, then try again."
                        : responseData?.detail ||
                          responseData?.error ||
                          "Account creation failed";
                if (responseData?.code) authError.code = responseData.code;
            } else if (error instanceof Error) {
                authError.message = error.message;
            }

            return { success: false, error: authError };
        }
    };

    const retryUnresolvedSession =
        session.data === undefined &&
        session.failureCount >= 2 &&
        session.failureReason instanceof RetryableSessionReadError
            ? () => {
                  const current = client.getQueryState(sessionKey);
                  if (
                      current &&
                      current.data === undefined &&
                      current.fetchFailureCount >= 2
                  ) {
                      void client.resetQueries({
                          queryKey: sessionKey,
                          exact: true,
                      });
                  }
              }
            : undefined;

    return {
        login,
        startDemo,
        isDemoStarting,
        status,
        isAuthenticated,
        logout,
        register,
        user,
        retryUnresolvedSession,
    };
}
