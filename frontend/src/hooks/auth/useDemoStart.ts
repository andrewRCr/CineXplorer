import useAuthContext from "@/hooks/auth/useAuthContext";
import { announce } from "@/lib/announcer";

/** what a visitor is told while their demo is made */
export const MAKING_DEMO = "Making your demo…";
const BUSY = "The demo is busy. Try again later.";
const FAILED = "The demo couldn't start. Try again later.";

/**
 * useDemoStart
 *
 * starts a demo account for a button that offers one. a press while a start runs does nothing, whichever page the start
 * was made on: the visitor can follow a link before it is answered. screen readers are told that it has begun.
 *
 * @param onRefused - given the message to show when the demo can't start; no other message is shown
 * @returns the start, which answers whether the visitor is now in a demo, and whether one is running
 */
export function useDemoStart(onRefused: (message: string) => void) {
    const auth = useAuthContext();
    const isStarting = auth?.isDemoStarting ?? false;

    const startDemo = async (): Promise<boolean> => {
        if (!auth || isStarting) return false;
        announce(MAKING_DEMO);
        const result = await auth.startDemo();
        // the region waits before it speaks, so word of a short start could follow word of how it ended
        announce("");
        if (!result.success)
            onRefused(result.error.status === 429 ? BUSY : FAILED);
        return result.success;
    };

    return { startDemo, isStarting };
}
