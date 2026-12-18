const visitorInput = ["keydown", "pointerdown", "touchstart", "wheel"] as const;
const scrolling = new Set(["auto", "scroll"]);
// the page refits what it measures within a few frames of a resize; frames, not time, so a busy page gets as many
const settleFrames = 60;

/**
 * brings a control wholly into view: first inside each box around it that scrolls what it holds, such as a pop-up's
 * content, then inside the window, unless it is in a layer that the window can't move or that places itself: one
 * fixed in the window, or a dialog, which a pop-up holds out of view until it is placed beside what opened it. Its
 * scroll margins count as part of it: a sticky bar covers the window's top, and a focus ring reaches past the control.
 */
function reveal(control: HTMLElement) {
    const style = getComputedStyle(control);
    const above = parseFloat(style.scrollMarginTop) || 0;
    const below = parseFloat(style.scrollMarginBottom) || 0;
    // how far the control must move up to show between two edges, its top first where it is the taller; less than a
    // pixel is as near as whole-pixel scrolling brings it
    const shortfall = (top: number, bottom: number) => {
        const place = control.getBoundingClientRect();
        const move =
            place.top - above < top
                ? place.top - above - top
                : place.bottom + below > bottom
                  ? Math.min(
                        place.bottom + below - bottom,
                        place.top - above - top,
                    )
                  : 0;
        return Math.abs(move) < 1 ? 0 : move;
    };
    let layered = false;
    for (
        let box = control.parentElement;
        box && box !== document.body;
        box = box.parentElement
    ) {
        const { overflowY, position } = getComputedStyle(box);
        if (position === "fixed" || box.getAttribute("role") === "dialog")
            layered = true;
        if (!scrolling.has(overflowY)) continue;
        const top = box.getBoundingClientRect().top + box.clientTop;
        const move = shortfall(top, top + box.clientHeight);
        if (move) box.scrollTop += move;
    }
    if (!layered && shortfall(0, window.innerHeight))
        control.scrollIntoView({ block: "nearest" });
}

/**
 * checks what holds focus each frame and brings it into view, until the visitor acts or the page has had its frames
 * to settle; returns the function that stops, which calls `done`
 */
function whileSettling(focused: () => HTMLElement | null, done = () => {}) {
    let frames = 0;
    let frame = 0;
    const listening = { capture: true, passive: true };
    const stop = () => {
        cancelAnimationFrame(frame);
        for (const type of visitorInput)
            window.removeEventListener(type, stop, listening);
        done();
    };
    const check = () => {
        const control = focused();
        if (control) reveal(control);
        frames += 1;
        if (frames < settleFrames) frame = requestAnimationFrame(check);
        else stop();
    };
    frame = requestAnimationFrame(check);
    for (const type of visitorInput)
        window.addEventListener(type, stop, listening);
    return stop;
}

/**
 * keeps a control that just took focus wholly in view while the page settles around it, until the visitor acts,
 * focus moves on or the page has had its frames to settle; returns the function that stops
 */
export function keepFocusInView(control: HTMLElement) {
    const stop = whileSettling(
        () => control,
        () => control.removeEventListener("blur", stop),
    );
    control.addEventListener("blur", stop);
    return stop;
}

/**
 * keeps whatever holds focus in the page wholly in view while the page settles after a change of layout, following
 * focus handed on inside it, until the visitor acts or the page has had its frames to settle; returns the function
 * that stops
 */
export function keepPageFocusInView(page: HTMLElement) {
    return whileSettling(() => {
        const focused = document.activeElement;
        return focused instanceof HTMLElement && page.contains(focused)
            ? focused
            : null;
    });
}
