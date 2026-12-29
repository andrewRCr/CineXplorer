import { test } from "./fixtures";
import { target } from "./target";

const smallest = 12;
const largest = 24;

// Playwright gives Chromium a mouse through the same flag, and a later one replaces it whole, so it is repeated here:
// without it, a machine with no mouse reports a pointer that can't hover
const mouse =
    "primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4";

// a runner that forwards only a check's own settings passes on names that start with VITEST
const extraSize = "VITEST_EXTRA_TEXT_SIZE";

function extraSizes() {
    const setting = process.env[extraSize];
    if (!setting) return [];
    const size = Number(setting);
    if (!Number.isInteger(size) || size < smallest || size > largest)
        throw new Error(
            `${extraSize} must be a whole number from ${smallest} to ${largest}`,
        );
    return [size];
}

const localChromiumTest = test.extend<{ localChromium: void }>({
    localChromium: [
        async ({ browserName }, use, info) => {
            info.skip(
                target.name !== "local",
                "Text sizes are checked locally",
            );
            info.skip(
                browserName !== "chromium",
                "Only Chromium takes a default text size at launch",
            );
            await use();
        },
        { auto: true },
    ],
});

/**
 * gives one `test` for each default text size, in whole pixels, whose browser starts with that size as a visitor's own
 * setting would have it: `rem` lengths and breakpoints both follow it. A font size set on the page's root moves no
 * breakpoint, so it can't stand in.
 *
 * each `test` is the one from `fixtures.ts`, skipped on staging and outside Chromium. Call this at the top level of a
 * spec and write one case per size, with the size in its name:
 *
 *     for (const { size, test } of atTextSizes(16, 24))
 *         test(`the menu fits at ${size}px text`, async ({ page }, info) => {});
 *
 * the size is a launch option, so a spec that sets launch options of its own can't use these.
 * `VITEST_EXTRA_TEXT_SIZE=12` in the environment adds 12px to every call for one run. a case about what happens at its
 * own sizes, such as a row that wraps, can fail at one where it doesn't.
 */
export function atTextSizes(...sizes: number[]) {
    return [...new Set([...sizes, ...extraSizes()])].map((size) => ({
        size,
        test: localChromiumTest.extend({
            launchOptions: {
                args: [`--blink-settings=${mouse},defaultFontSize=${size}`],
            },
        }),
    }));
}
