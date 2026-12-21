import { useCallback } from "react";
import { useBreakpointValue } from "@chakra-ui/react";
import { cardLayout } from "./cardLayout";

/** a row's card layout, narrow below md, where the row shows a quarter of the next card */
export function useRowCardLayout() {
    const desktop =
        useBreakpointValue({ base: false, md: true }, { ssr: false }) ?? false;
    const layout = useCallback(
        (width: number) => cardLayout(width, "row", { narrow: !desktop }),
        [desktop],
    );
    return { desktop, layout };
}
