import type { SystemStyleObject } from "@chakra-ui/react";
import { useIsPageAtTop } from "@/hooks/useIsPageAtTop";
import { barSurface } from "@/theme/bar-surface";
import { useShell } from "./useShell";

/**
 * the surface of the bars along a narrow window's top edge. solid at the page's top, with nothing behind them to blur,
 * so Safari can match the status area above to it. solid too while search is open, since the field's border reads only
 * against the solid bar.
 */
export function useNarrowBarSurface(): SystemStyleObject {
    const { isSearchOpen } = useShell();
    const isAtTop = useIsPageAtTop();
    return isAtTop || isSearchOpen ? {} : { lgDown: barSurface };
}
