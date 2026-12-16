const visitorInput = ["keydown", "pointerdown", "touchstart", "wheel"] as const;
// the page refits what it measures within a few frames of a resize; frames, not time, so a busy page gets as many
const settleFrames = 60;

/**
 * keeps a control that just took focus wholly in the window while the page settles around it, checking each frame
 * until the visitor acts, focus moves on or the page has had its frames to settle; returns the function that stops
 */
export function keepFocusInView(control: HTMLElement) {
    let frames = 0;
    let frame = 0;
    const listening = { capture: true, passive: true };
    const stop = () => {
        cancelAnimationFrame(frame);
        control.removeEventListener("blur", stop);
        for (const type of visitorInput)
            window.removeEventListener(type, stop, listening);
    };
    const check = () => {
        const { top, bottom } = control.getBoundingClientRect();
        // a sticky bar covers the window's top; the control's scroll margin says how much
        const covered =
            parseFloat(getComputedStyle(control).scrollMarginTop) || 0;
        if (top < covered || bottom > window.innerHeight)
            control.scrollIntoView({ block: "nearest" });
        frames += 1;
        if (frames < settleFrames) frame = requestAnimationFrame(check);
        else stop();
    };
    frame = requestAnimationFrame(check);
    control.addEventListener("blur", stop);
    for (const type of visitorInput)
        window.addEventListener(type, stop, listening);
    return stop;
}
