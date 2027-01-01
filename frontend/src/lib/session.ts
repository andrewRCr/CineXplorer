import { clearLibraryScrollMemory } from "@/components/movie/library/libraryScrollMemory";
import { isAxiosError, isCancel, CanceledError } from "axios";
import { siteOrigin } from "@/config/baseUrls";
import { isRecord } from "@/utilities/typeGuards";
import {
    getAuthTokens,
    areTokensExpired,
    clearAuthTokens,
    clearEndedSignIn,
    isTokenFor,
} from "@/utilities/tokenUtils";
import {
    getAuthSessionVersion,
    getShownUser,
    beginSessionResolution,
    invalidateAuthSession,
    openHomeForEndedDemo,
    refreshAccessToken,
    reloadPage,
    isRenewalRefusal,
    isRenewalResponse,
} from "@/services/apiClient";
import * as authService from "@/services/authService";
import {
    privateHomeAccessKey,
    publicHomeWindowKey,
} from "@/services/homeRequests";
import type { components } from "@/types/api";
import type { Query, QueryClient } from "@tanstack/react-query";
import { toaster } from "@/components/core/chakra/toaster";

/** a tab's save ownership changes whenever its signed-in user changes */
let changeCount = 0;
let saveController: AbortController | null = null;
let toastSequence = 0;
const saveToastPrefix = "movie-save:";
const saveToastIds = new Set<string>();

export const getChangeCount = () => changeCount;
/** bind a save to its invocation's user before asynchronous request preparation */
export function getSaveSignal(change: number): AbortSignal {
    if (change !== changeCount)
        throw new CanceledError("Save belongs to an earlier user");
    saveController ??= new AbortController();
    return saveController.signal;
}
export const createSaveToastId = () => {
    const id = `${saveToastPrefix}${changeCount}:${++toastSequence}`;
    saveToastIds.add(id);
    return id;
};
export const sessionKey = ["session"] as const;

export function beginUserChange(client: QueryClient) {
    changeCount++;
    clearLibraryScrollMemory();
    const previousController = saveController;
    saveController = null;
    previousController?.abort();
    client.getMutationCache().clear();
    for (const id of saveToastIds) toaster.remove(id);
    saveToastIds.clear();
}
const belongsToUser = ({ queryKey }: Query) =>
    queryKey[0] !== sessionKey[0] &&
    !publicHomeWindowKey.every((part, index) => part === queryKey[index]);
const isCurrentHomeRefusal = ({ queryKey, state }: Query) =>
    state.data === changeCount &&
    privateHomeAccessKey.every((part, index) => part === queryKey[index]);
export const resetUserQueries = (client: QueryClient) =>
    client.resetQueries({
        predicate: (query) =>
            belongsToUser(query) && !isCurrentHomeRefusal(query),
    });
export function changeOfUser(client: QueryClient) {
    beginUserChange(client);
    return resetUserQueries(client);
}
/** show this tab signed out at once, with no renewal, session read or save outliving it; the caller clears its tokens */
export function clearSession(client: QueryClient) {
    invalidateAuthSession();
    // cancellation retires the read synchronously before this write
    void client.cancelQueries({ queryKey: sessionKey });
    client.setQueryData(sessionKey, null);
    void changeOfUser(client);
}

type UserProfile = components["schemas"]["UserProfileSchema"];
const ALLAUTH_SESSION_URL = `${siteOrigin}/_allauth/browser/v1/auth/session`;

const isUserProfile = (value: unknown): value is UserProfile => {
    if (!isRecord(value) || typeof value.username !== "string") return false;

    const nullableStrings = ["email", "first_name", "last_name", "full_name"];
    return (
        nullableStrings.every(
            (key) =>
                value[key] === undefined ||
                value[key] === null ||
                typeof value[key] === "string",
        ) &&
        (value.id === undefined ||
            value.id === null ||
            typeof value.id === "number") &&
        (value.email_verified === undefined ||
            value.email_verified === null ||
            typeof value.email_verified === "boolean")
    );
};

/**
 * a 401 confirms an anonymous provider session. an unavailable read has no result.
 */
async function checkOAuthSession(
    signal?: AbortSignal,
): Promise<UserProfile | null | undefined> {
    try {
        const response = await fetch(ALLAUTH_SESSION_URL, {
            method: "GET",
            credentials: "include",
            signal,
        });

        if (response.status === 401) return null;
        if (response.ok) {
            const data: unknown = await response.json();
            if (
                isRecord(data) &&
                isRecord(data.meta) &&
                data.meta.is_authenticated === true &&
                isRecord(data.data) &&
                isUserProfile(data.data.user)
            ) {
                return data.data.user;
            }
        }
    } catch {
        return undefined;
    }
    return undefined;
}

export interface FirstReadContext {
    providerReturn: boolean;
    requireConfirmedProviderSignOut?: boolean;
}

export class RetryableSessionReadError extends Error {
    constructor(cause: unknown) {
        super("Could not read the password session", { cause });
    }
}

// each query fetch reuses its signal across attempts
const retryVersions = new WeakMap<AbortSignal, number>();

function isPasswordSessionRefusal(error: unknown): boolean {
    if (isRenewalResponse(error)) return isRenewalRefusal(error);
    const status = isAxiosError(error) ? error.response?.status : undefined;
    return status === 401 || status === 403;
}

/** a provider's session leaves no token to compare, so the page keeps how the person it shows signed in */
let signedInByPassword = false;

/** whether the browser's sign-in is still that of the person this page shows, if it shows one */
export function isSignInShown(client: QueryClient): boolean {
    const shown = client.getQueryData<UserProfile | null>(sessionKey);
    if (!shown) return true;
    const { access_token } = getAuthTokens();
    return access_token
        ? isTokenFor(access_token, shown.id)
        : !signedInByPassword;
}

/**
 * read and show the demo this tab has just started, whose token is already stored. its refusal comes back to the start,
 * and no other request ends the sign-in meanwhile. the page showed nobody before, so what is on screen stays drawn while
 * it is read again, and the rest is dropped.
 */
export async function showStartedDemo(client: QueryClient): Promise<void> {
    const version = getAuthSessionVersion();
    const release = beginSessionResolution();
    try {
        await client.cancelQueries({ queryKey: sessionKey });
        await client.fetchQuery({
            queryKey: sessionKey,
            queryFn: async ({ signal }) => {
                const user = await authService.getUserProfile(signal, {
                    skipAuthRefresh: true,
                    shouldReportServerError: () => false,
                });
                if (version !== getAuthSessionVersion())
                    throw new CanceledError(
                        "Authentication session read changed",
                    );
                signedInByPassword = true;
                return user;
            },
            staleTime: 0,
            // as after a password sign-in, the visitor is answered at once and can try again
            networkMode: "always",
            retry: false,
        });
    } finally {
        release();
    }
    client.removeQueries({ type: "inactive", predicate: belongsToUser });
    // a first read still under way was asked before the demo, and invalidation alone would keep its answer
    void client.cancelQueries({
        predicate: (query) =>
            belongsToUser(query) && query.state.data === undefined,
    });
    void client.invalidateQueries({ predicate: belongsToUser });
}

export async function readSession(
    client: QueryClient,
    firstRead?: FirstReadContext,
    signal?: AbortSignal,
): Promise<UserProfile | null> {
    const version =
        (signal && retryVersions.get(signal)) ?? getAuthSessionVersion();
    const assertCurrent = () => {
        if (signal?.aborted || version !== getAuthSessionVersion())
            throw new CanceledError("Authentication session read changed");
    };
    assertCurrent();
    const release = firstRead?.providerReturn
        ? beginSessionResolution(signal)
        : undefined;
    try {
        const provider = firstRead?.providerReturn
            ? await checkOAuthSession(signal)
            : undefined;
        if (firstRead?.providerReturn) {
            assertCurrent();
            if (provider) {
                invalidateAuthSession();
                clearAuthTokens();
                void changeOfUser(client);
                signedInByPassword = false;
                return provider;
            }
        }
        const { access_token } = getAuthTokens();
        if (access_token) {
            try {
                if (areTokensExpired()) await refreshAccessToken();
                assertCurrent();
                const user = await authService.getUserProfile(signal);
                assertCurrent();
                signedInByPassword = true;
                return user;
            } catch (error) {
                assertCurrent();
                if (isCancel(error)) throw error;
                if (
                    !firstRead?.providerReturn &&
                    !isPasswordSessionRefusal(error)
                ) {
                    if (signal) retryVersions.set(signal, version);
                    throw new RetryableSessionReadError(error);
                }
                if (openHomeForEndedDemo(access_token))
                    throw new CanceledError("The page is leaving for Home");
                clearEndedSignIn(access_token);
                if (client.getQueryData(sessionKey)) {
                    reloadPage();
                    throw new CanceledError("The page is reloading");
                }
                if (firstRead) void changeOfUser(client);
                // a sign-in someone else left for every tab is then this tab's, as it is a new tab's
                if (getAuthTokens().access_token)
                    return await readSession(client, firstRead, signal);
            }
        } else if (!firstRead?.providerReturn) {
            const user = await checkOAuthSession(signal);
            assertCurrent();
            const shown = getShownUser();
            if (user && shown !== undefined && shown !== String(user.id)) {
                reloadPage();
                throw new CanceledError("The page is reloading");
            }
            // a tab already showing a user keeps them until the provider answers
            if (user === undefined && client.getQueryData(sessionKey))
                throw new RetryableSessionReadError(
                    new Error("The provider session is unavailable"),
                );
            signedInByPassword = false;
            return user ?? null;
        }
        if (firstRead?.requireConfirmedProviderSignOut && provider !== null) {
            throw new Error("Could not confirm the provider session");
        }
        return null;
    } finally {
        release?.();
    }
}
