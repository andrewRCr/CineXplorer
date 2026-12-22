import { useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { sessionQuery } from "@/lib/queries";
import {
    changeOfUser,
    clearSession,
    getChangeCount,
    sessionKey,
} from "@/lib/session";
import logger from "@/services/logger";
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
 * a tab showing the user who signed out clears at once. when the server has answered, each tab that may hold a user's
 * data reads its session again: a provider's cookie works until then, so a list read in between can still carry the
 * user's marks, and someone else's sign-in may have ended with this one.
 *
 * returns the function a sign-out tells the other tabs with. the sending tab doesn't hear its own messages.
 */
export function useSharedSignOut(): (message: SignOutMessage) => void {
    const client = useQueryClient();
    const channel = useRef<BroadcastChannel | null>(null);

    useEffect(() => {
        if (typeof BroadcastChannel === "undefined") return;
        // the change of user this tab last made for another tab's sign-out
        let clearedAt: number | null = null;

        const readSessionAgain = async () => {
            const { queryKey } = sessionQuery();
            const before = client.getQueryData(queryKey);
            // a tab signed out on its own has nothing to clear, and this read would cancel a sign-in under way
            if (before === null && clearedAt !== getChangeCount()) return;
            const change = getChangeCount();
            try {
                await client.cancelQueries({ queryKey: sessionKey });
                const after = await client.fetchQuery({
                    ...sessionQuery(),
                    staleTime: 0,
                });
                // a sign-in or sign-out made here meanwhile has done its own clearing
                if (change !== getChangeCount()) return;
                if (before === null || after?.id !== before?.id)
                    void changeOfUser(client);
            } catch (error) {
                logger.debug("[useSharedSignOut] Session read replaced", {
                    error,
                });
            }
        };

        const opened = new BroadcastChannel(signOutChannel);
        opened.onmessage = ({ data }: MessageEvent<unknown>) => {
            if (!isRecord(data)) return;
            if (data.type === "settled") {
                void readSessionAgain();
            } else if (data.type === "signed-out") {
                const user = client.getQueryData(sessionQuery().queryKey);
                if (!user || (user.id ?? null) !== data.user) return;
                clearSession(client);
                clearedAt = getChangeCount();
            }
        };
        channel.current = opened;
        // a page the browser holds in memory misses these messages, so one that Back restores reads its session again
        const restored = (event: PageTransitionEvent) => {
            if (event.persisted) void readSessionAgain();
        };
        window.addEventListener("pageshow", restored);
        return () => {
            window.removeEventListener("pageshow", restored);
            channel.current = null;
            opened.close();
        };
    }, [client]);

    return useCallback((message) => channel.current?.postMessage(message), []);
}
