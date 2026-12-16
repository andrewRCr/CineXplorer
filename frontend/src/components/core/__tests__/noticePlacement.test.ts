import { expect, it } from "vitest";
import { noticeBottom } from "@/components/core/noticePlacement";

// a 65px bar, the usual foot 80px up, 16px gaps and one 66px notice
const room = { bar: 65, foot: 80, gap: 16, notices: 66 };

/** a menu and the button that opened it, top to foot in the window */
function menu(
    controls: [number, number],
    button: [number, number],
    window: number,
) {
    return {
        top: Math.min(controls[0], button[0]),
        bottom: Math.max(controls[1], button[1]),
        controls: { top: controls[0], bottom: controls[1] },
        window,
    };
}

it("sets notices just above a menu and its button low in the window", () => {
    expect(noticeBottom(menu([629, 811], [573, 621], 884), room)).toBe(
        884 - 573 + 16,
    );
});

it("keeps notices at their usual foot below a menu and its button high in the window", () => {
    expect(noticeBottom(menu([138, 320], [82, 130], 884), room)).toBe(80);
});

it("takes the roomier side when the notices fit clear of the bar and the foot on both", () => {
    // above holds 419px, below 88px
    expect(noticeBottom(menu([556, 700], [500, 548], 884), room)).toBe(
        884 - 500 + 16,
    );
    // above holds 219px, below 288px
    expect(noticeBottom(menu([356, 500], [300, 348], 884), room)).toBe(80);
});

it("takes the one side the notices fit clear of the bar and the foot in a short window", () => {
    // above holds 29px, below 112px
    expect(noticeBottom(menu([166, 252], [110, 158], 460), room)).toBe(80);
});

it("sets notices lower than their usual foot, clear of the menu, before it covers the bar", () => {
    // whole above holds 114px over the bar, whole below 77px
    expect(noticeBottom(menu([130, 312], [319, 367], 460), room)).toBe(
        460 - 367 - 16 - 66,
    );
});

it("lets notices cover the bar, whole and clear of the menu, where nothing lower fits them", () => {
    // whole above holds 114px over the bar, whole below 57px
    expect(noticeBottom(menu([130, 312], [319, 367], 440), room)).toBe(
        440 - 130 + 16,
    );
});

it("covers the button, never the menu, when nothing else fits", () => {
    // a menu above its button: the notices sit just below the menu
    expect(noticeBottom(menu([75, 257], [265, 313], 390), room)).toBe(
        390 - 257 - 16 - 66,
    );
    // a menu below its button: the notices sit just above the menu
    expect(noticeBottom(menu([131, 313], [75, 123], 390), room)).toBe(
        390 - 131 + 16,
    );
});

it("keeps stacked notices whole in the window on the button's side when even that fails", () => {
    const stacked = { ...room, notices: 140 };
    expect(noticeBottom(menu([75, 257], [265, 313], 390), stacked)).toBe(0);
    expect(noticeBottom(menu([131, 313], [75, 123], 390), stacked)).toBe(
        390 - 140,
    );
});

it("sets notices just above an open sheet at the window's foot", () => {
    const sheet = { top: 662, bottom: 844 };
    expect(noticeBottom({ ...sheet, controls: sheet, window: 844 }, room)).toBe(
        844 - 662 + 16,
    );
});
