/** a row's round arrow, which fades at its edge but stays mounted, out of reach while hidden */
export function rowArrowProps(hidden: boolean) {
    return {
        variant: "solid",
        size: "xl",
        rounded: "full",
        position: "absolute",
        top: "50%",
        transform: "translateY(-50%)",
        zIndex: "docked",
        inert: hidden,
        "aria-hidden": hidden || undefined,
        tabIndex: hidden ? -1 : undefined,
        opacity: hidden ? 0 : 1,
        pointerEvents: hidden ? "none" : "auto",
        transition: "opacity 0.25s ease",
        _motionReduce: { transition: "none" },
    } as const;
}
