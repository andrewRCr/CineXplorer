import { useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { sessionQuery } from "@/lib/queries";
import {
    changeOfUser,
    clearSession,
    getChangeCount,
    isSignInShown,
    reloadPage,
    resetUserQueries,
} from "@/lib/session";
import { holdRequests } from "@/services/apiClient";
import logger from "@/services/logger";
import { clearTabTokens } from "@/utilities/tokenUtils";
import { isRecord } from "@/utilities/typeGuards";

export const signOutChannel = "cinexplorer-sign-out";

/** who signed out, by user ID, and then that the server has answered, whatever its answer */
export type SignOutMessage =
    { type: "signed-out"; user: number | null } | { type: "settled" };

/**
 * useSharedSignOut
 *
 * carries a sign-out to the site's other open tabs in the same browser, and acts on theirs. nothing is stored.
 *
 * a tab showing the user who signed out clears at once, and its new requests wait until the server has answered: a
 * provider's cookie works until then, so an earlier read would bring the user's marks back. every tab then reads its
 * lists and session again, since one with no sign-in of its own may have read its lists with the sign-in that just
 * ended.
 *
 * returns the function a sign-out tells the other tabs with. the sending tab doesn't hear its own messages.
 */
export function useSharedSignOut(): (message: SignOutMessage) => void {
    const client = useQueryClient();
    const channel = useRef<BroadcastChannel | null>(null);

    useEffect(() => {
        const { queryKey } = sessionQuery();
        let releaseRequests = () => {};
        let unsettled: ReturnType<typeof setTimeout> | undefined;

        const readListsAgain = () => {
            clearTimeout(unsettled);
            releaseRequests();
            void resetUserQueries(client);
        };

        const readSessionAgain = async () => {
            const fresh = { ...sessionQuery(), staleTime: 0 };
            try {
                // a read under way may be a sign-in's own, so it finishes; its answer may predate the sign-out, so
                // another follows
                if (client.isFetching({ queryKey }))
                    await client.fetchQuery(fresh);
                const change = getChangeCount();
                const before = client.getQueryData(queryKey);
                const after = await client.fetchQuery(fresh);
                // a sign-in or sign-out made here meanwhile has done its own clearing
                if (change !== getChangeCount()) return;
                if (after?.id === before?.id) return;
                if (before && after) reloadPage();
                else void changeOfUser(client);
            } catch (error) {
                logger.debug("[useSharedSignOut] Session read replaced", {
                    error,
                });
            }
        };

        const receive = ({ data }: MessageEvent<unknown>) => {
            if (!isRecord(data)) return;
            if (data.type === "settled") {
                readListsAgain();
                void readSessionAgain();
            } else if (data.type === "signed-out") {
                // if the tab that signed out closes first, it never says the server has answered
                clearTimeout(unsettled);
                unsettled = setTimeout(readListsAgain, 5000);
                const user = client.getQueryData(queryKey);
                if (!user || (user.id ?? null) !== data.user) return;
                releaseRequests();
                releaseRequests = holdRequests();
                // the tab that signed out has cleared the shared tokens, and a newer sign-in may have stored its own
                clearTabTokens();
                clearSession(client);
            }
        };

        // a page the browser holds in memory misses these messages and other tabs' sign-ins, so one that Back restores
        // reads its session again, and loads afresh when the person it shows is no longer signed in here
        const restored = (event: PageTransitionEvent) => {
            if (!event.persisted) return;
            if (isSignInShown(client)) void readSessionAgain();
            else reloadPage();
        };
        window.addEventListener("pageshow", restored);

        if (typeof BroadcastChannel !== "undefined") {
            channel.current = new BroadcastChannel(signOutChannel);
            channel.current.onmessage = receive;
        }
        return () => {
            window.removeEventListener("pageshow", restored);
            channel.current?.close();
            channel.current = null;
            clearTimeout(unsettled);
            releaseRequests();
        };
    }, [client]);

    return useCallback((message) => channel.current?.postMessage(message), []);
}
