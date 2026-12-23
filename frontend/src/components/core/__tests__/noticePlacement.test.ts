import { expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import {
    noticeBottom,
    setBackToTopShown,
    setNoticeObstacle,
    useBackToTopShown,
    useNoticeObstacle,
    type WindowSpan as Span,
} from "@/components/core/noticePlacement";

// a 65px bar, the usual foot 80px up, 16px gaps and one 66px notice
const room = { bar: 65, pill: null, foot: 80, gap: 16, notices: 66 };

/** the same in a narrow window, whose floating bar starts 72px up, with the usual foot 12px above it */
const narrowRoom = (window: number) => ({
    ...room,
    pill: window - 72,
    foot: 84,
});

/** a menu and the button that opened it, top to foot in the window */
function menu(
    controls: [number, number],
    button: [number, number],
    window: number,
) {
    return {
        controls: { top: controls[0], bottom: controls[1] },
        opener: { top: button[0], bottom: button[1] },
        window,
        modal: false,
    };
}

/** an open sheet of the given height at the window's foot, all of it controls */
function sheet(tall: number, window: number) {
    const controls = { top: window - tall, bottom: window };
    return { controls, opener: null, window, modal: true };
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

it("sets notices lower than their usual foot, clear of the menu, before giving up their gap", () => {
    // whole above holds 114px over the bar, whole below 77px
    expect(noticeBottom(menu([130, 312], [319, 367], 460), room)).toBe(
        460 - 367 - 16 - 66,
    );
});

it("gives up the notices' gap before the bar, at the window's foot", () => {
    // below the button the window holds 73px: the notice, with 7px to spare
    expect(noticeBottom(menu([130, 312], [319, 367], 440), room)).toBe(0);
    // a menu above its button: 77px below the button
    expect(noticeBottom(menu([75, 257], [265, 313], 390), room)).toBe(0);
});

it("gives up the gap just under the bar when that is where the notices fit", () => {
    // 79px between the bar and the button, 48px below the menu
    expect(noticeBottom(menu([200, 382], [144, 192], 430), room)).toBe(
        430 - 65 - 66,
    );
});

it("keeps as much of the gap as the window allows", () => {
    // 1px below the button at the window's foot, 10px above the menu just under the bar
    expect(noticeBottom(menu([141, 323], [330, 378], 445), room)).toBe(
        445 - 65 - 66,
    );
});

it("keeps notices clear of the bar below a menu scrolled under it", () => {
    // the usual foot would cross the bar's foot; lower, the notice clears it
    expect(noticeBottom(menu([-150, 32], [-206, -158], 205), room)).toBe(
        205 - 65 - 66,
    );
});

it("covers the bar, keeping the gap, before the button", () => {
    // 100px above the menu, 53px below its button
    expect(noticeBottom(menu([100, 282], [289, 337], 390), room)).toBe(
        390 - 100 + 16,
    );
});

it("covers the button, never the menu, from the window's edge when no place clear of both holds the notices", () => {
    // a menu above its button: the notices sit at the window's foot, over the button's lower half
    expect(noticeBottom(menu([60, 290], [297, 345], 390), room)).toBe(0);
    // a menu below its button: the notices sit at the window's top, over the button's upper half
    expect(noticeBottom(menu([100, 330], [44, 92], 390), room)).toBe(390 - 66);
});

it("takes the window's other edge when it holds the notices clear of the menu", () => {
    // the button's edge would cover the menu's top; the window's foot clears it by 6px
    expect(noticeBottom(menu([36, 318], [-20.5, 27.5], 390), room)).toBe(0);
    // the button's edge would cover the menu's foot; the window's top clears it by 12px
    expect(noticeBottom(menu([78, 260], [267.5, 315.5], 300), room)).toBe(
        300 - 66,
    );
});

it("covers as little of the menu as it can where the window holds the notices beside it nowhere", () => {
    // a menu lengthened by its title leaves 54px on each side: either edge covers 12px, the foot nothing else
    expect(noticeBottom(menu([54, 336], [-2, 46], 390), room)).toBe(0);
    const stacked = { ...room, notices: 140 };
    // 7px of the menu at the window's foot, 65px at its top
    expect(noticeBottom(menu([75, 257], [265, 313], 390), stacked)).toBe(0);
    // 9px at the window's top, 63px at its foot
    expect(noticeBottom(menu([131, 313], [75, 123], 390), stacked)).toBe(
        390 - 140,
    );
});

it("keeps notices clear of the button where they end in the gap between it and the menu", () => {
    // the window holds the stack clear of the button only from its top, 4px short of the button
    const stack = { ...room, notices: 253 };
    expect(noticeBottom(menu([67, 249], [257, 305], 319), stack)).toBe(
        319 - 253,
    );
});

it("keeps notices at their usual foot above the floating bar, below a menu high in the window", () => {
    expect(
        noticeBottom(menu([138, 320], [82, 130], 844), narrowRoom(844)),
    ).toBe(84);
});

it("gives up the notices' gap before it covers the floating bar", () => {
    // 65px between the top bar and the menu, 68px between its button and the floating bar
    expect(
        noticeBottom(menu([130, 250], [257, 300], 440), narrowRoom(440)),
    ).toBe(72);
});

it("covers one bar before the button", () => {
    // 35px between the top bar and the menu, 43px between its button and the floating bar
    expect(
        noticeBottom(menu([100, 220], [227, 275], 390), narrowRoom(390)),
    ).toBe(390 - 100 + 16);
    // the menu starts too high for the notice above it, so it covers the floating bar, keeping its gap
    expect(
        noticeBottom(menu([60, 220], [227, 275], 390), narrowRoom(390)),
    ).toBe(390 - 275 - 16 - 66);
});

it("sets notices above an open sheet as it would with no floating bar, which the sheet covers", () => {
    for (const [tall, window] of [
        [182, 844],
        [182, 320],
        [205, 205],
    ] as const)
        expect(noticeBottom(sheet(tall, window), narrowRoom(window))).toBe(
            noticeBottom(sheet(tall, window), { ...room, foot: 84 }),
        );
});

it("tells the notices when back to top shows and goes", () => {
    const { result } = renderHook(() => useBackToTopShown());
    expect(result.current).toBe(false);
    act(() => setBackToTopShown(true));
    expect(result.current).toBe(true);
    act(() => setBackToTopShown(false));
    expect(result.current).toBe(false);
});

it("tells the notices when the button alone moves", () => {
    const { result } = renderHook(() => useNoticeObstacle());
    act(() => setNoticeObstacle(menu([67, 249], [257, 305], 319)));
    act(() => setNoticeObstacle(menu([67, 249], [255, 305], 319)));

    expect(result.current?.opener).toEqual({ top: 255, bottom: 305 });
    act(() => setNoticeObstacle(null));
});

it("keeps clear whatever any place in the window would, giving up the gap, a bar, both bars, the button, then the least of the menu", () => {
    const overlap = (one: Span, other: Span) =>
        Math.max(
            0,
            Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top),
        );
    // what a place gives up, worst first: the menu it covers, the button, the bars, how much of its gap from the two
    const cost = (
        shown: Span,
        controls: Span,
        button: Span,
        pill: number | null,
    ) => {
        const clear = [controls, button].filter(
            (part) => overlap(shown, part) === 0,
        );
        const nearest = Math.min(
            ...clear.map((part) =>
                Math.max(part.top - shown.bottom, shown.top - part.bottom),
            ),
        );
        return [
            overlap(shown, controls),
            overlap(shown, button) > 0 ? 1 : 0,
            Number(shown.top < room.bar) +
                Number(pill !== null && shown.bottom > pill),
            Math.max(0, room.gap - nearest),
        ];
    };
    const worse = (one: number[], other: number[]) => {
        const at = one.findIndex((value, index) => value !== other[index]);
        return at >= 0 && (one[at] ?? 0) > (other[at] ?? 0);
    };
    const missed = [];
    for (const window of [240, 300, 319, 390, 460, 600, 884])
        for (const tall of [182, 282])
            // the tallest stack ends in the gap between a menu and its button where the window is short
            for (const notices of [66, 140, 253].filter((n) => n <= window))
                for (const [flipped, sizes] of [false, true].flatMap((flip) =>
                    [room, narrowRoom(window)].map(
                        (bars) => [flip, { ...bars, notices }] as const,
                    ),
                ))
                    for (let at = -tall - 55; at <= window; at += 7) {
                        const button = flipped
                            ? { top: at + tall + 7, bottom: at + tall + 55 }
                            : { top: at, bottom: at + 48 };
                        const controls = flipped
                            ? { top: at, bottom: at + tall }
                            : { top: at + 55, bottom: at + tall + 55 };
                        const inset = noticeBottom(
                            {
                                controls,
                                opener: button,
                                window,
                                modal: false,
                            },
                            sizes,
                        );
                        const shown = {
                            top: window - inset - notices,
                            bottom: window - inset,
                        };
                        const given = cost(shown, controls, button, sizes.pill);
                        let least = given;
                        for (let top = 0; top + notices <= window; top += 1) {
                            const place = cost(
                                { top, bottom: top + notices },
                                controls,
                                button,
                                sizes.pill,
                            );
                            if (worse(least, place)) least = place;
                        }
                        if (
                            shown.top < 0 ||
                            shown.bottom > window ||
                            worse(given, least)
                        )
                            missed.push({
                                window,
                                controls,
                                button,
                                notices,
                                pill: sizes.pill,
                                shown,
                                given,
                                least,
                            });
                    }
    expect(missed.slice(0, 3)).toEqual([]);
});

it("sets notices just above an open sheet at the window's foot", () => {
    expect(noticeBottom(sheet(182, 844), room)).toBe(844 - 662 + 16);
});

it("keeps the notices' gap above a sheet over the bar, which the sheet's backdrop covers", () => {
    // 138px above the sheet: the notice with its gap reaches 56px down, over the 65px bar
    expect(noticeBottom(sheet(182, 320), room)).toBe(320 - 138 + 16);
});

it("sets notices over the top of a sheet that fills the window, clear of its tiles and stars", () => {
    expect(noticeBottom(sheet(205, 205), room)).toBe(205 - 66);
});

it("sets notices just above a sheet, with as much of their gap as the window allows, and over its top where it leaves too little room", () => {
    const missed = [];
    for (const window of [240, 300, 390, 460, 600, 884])
        for (const tall of [182, 282, window])
            for (const notices of [66, 140]) {
                const top = Math.max(0, window - tall - room.gap - notices);
                const inset = noticeBottom(
                    sheet(Math.min(tall, window), window),
                    {
                        ...room,
                        notices,
                    },
                );
                if (inset !== window - top - notices)
                    missed.push({ window, tall, notices, top, inset });
            }
    expect(missed).toEqual([]);
});
