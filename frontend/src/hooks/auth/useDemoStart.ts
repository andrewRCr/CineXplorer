import { useRef, useState } from "react";
import useAuthContext from "@/hooks/auth/useAuthContext";

const BUSY = "The demo is busy. Try again later.";
const FAILED = "The demo couldn't start. Try again later.";

/**
 * useDemoStart
 *
 * starts a demo account for a button that offers one. a press while a start runs does nothing.
 *
 * @param onRefused - given the message to show when the demo can't start; no other message is shown
 * @returns the start, which answers whether the visitor is now in a demo, and whether one is running
 */
export function useDemoStart(onRefused: (message: string) => void) {
    const auth = useAuthContext();
    const [phase, setPhase] = useState<"idle" | "starting" | "started">("idle");
    const running = useRef(false);

    // the page draws who is signed in a moment after the start ends, and the button mustn't offer the demo again meanwhile
    if (phase === "started" && auth?.status === "authenticated")
        setPhase("idle");

    const startDemo = async (): Promise<boolean> => {
        if (running.current || !auth) return false;
        running.current = true;
        setPhase("starting");
        const result = await auth.startDemo();
        running.current = false;
        setPhase(result.success ? "started" : "idle");
        if (!result.success)
            onRefused(result.error.status === 429 ? BUSY : FAILED);
        return result.success;
    };

    return { startDemo, isStarting: phase !== "idle" };
}
