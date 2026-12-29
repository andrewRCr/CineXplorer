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
    const [isStarting, setIsStarting] = useState(false);
    const running = useRef(false);

    const startDemo = async (): Promise<boolean> => {
        if (running.current || !auth) return false;
        running.current = true;
        setIsStarting(true);
        const result = await auth.startDemo();
        running.current = false;
        setIsStarting(false);
        if (!result.success)
            onRefused(result.error.status === 429 ? BUSY : FAILED);
        return result.success;
    };

    return { startDemo, isStarting };
}
