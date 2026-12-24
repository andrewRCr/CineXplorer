/** finds the floating bar from outside the page frame, where the shell's context doesn't reach */
export const bottomBarId = "bottom-bar";

/** finds the button the bars fold to, which is there only while they are folded */
export const foldedButtonId = "show-navigation";

/** the top edge of the floating bar in the window (px), the same folded or open, or null where there is none */
export function bottomBarTop() {
    const bar = document.getElementById(bottomBarId);
    return bar?.getClientRects().length
        ? bar.getBoundingClientRect().top
        : null;
}
