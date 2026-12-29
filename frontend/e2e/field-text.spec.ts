import type { Locator, Page } from "@playwright/test";
import { scanPage } from "./axe";
import { test, expect } from "./fixtures";
import { submitLogin } from "./login";
import { target } from "./target";
import { atTextSizes } from "./text-size";

const textFields =
    "input:not([type=checkbox], [type=radio], [type=hidden], [type=range], [type=button], [type=submit], [type=file]), textarea";

// every field a person can type into on the surface, by its label, with its text size
function shownFields(scope: Locator) {
    return scope.locator(textFields).evaluateAll((elements) =>
        elements
            .map((element) => element as HTMLInputElement | HTMLTextAreaElement)
            .filter((field) => field.getClientRects().length > 0)
            .map((field) => ({
                name:
                    field.labels?.[0]?.textContent?.trim() ||
                    field.getAttribute("aria-label") ||
                    field.placeholder ||
                    field.type,
                size: getComputedStyle(field).fontSize,
            })),
    );
}

async function expectFieldText(
    scope: Locator,
    size: string,
    surface: string,
    least: number,
) {
    const fields = await shownFields(scope);
    expect(
        fields.length,
        `Text fields shown on ${surface}`,
    ).toBeGreaterThanOrEqual(least);
    expect(fields, `Text size of ${surface}'s fields`).toEqual(
        fields.map(({ name }) => ({ name, size })),
    );
}

async function openSearch(page: Page, phone: boolean) {
    const banner = page.getByRole("banner");
    if (phone)
        await banner
            .getByRole("button", { name: "Search films", exact: true })
            .click();
    await expect(
        banner.getByRole("combobox", { name: "Search films", exact: true }),
    ).toBeVisible();
    return banner;
}

async function openLog(page: Page, phone: boolean) {
    const banner = page.getByRole("banner");
    if (phone) {
        await banner
            .getByRole("button", { name: "Log a film", exact: true })
            .click();
    } else
        await banner.getByRole("button", { name: "Log", exact: true }).click();
    const dialog = page.getByRole("dialog", {
        name: "Review or log",
        exact: true,
    });
    await expect(
        dialog.getByRole("combobox", { name: "Film", exact: true }),
    ).toBeVisible();
    return dialog;
}

// a phone's browser zooms into a focused text field whose text is under 16px, and stays zoomed. where the pointer
// can't hover, every field reads 16px at the usual text size; elsewhere fields keep their smaller text.
for (const phone of [true, false]) {
    const size = phone ? "16px" : "14px";
    test.describe(
        phone ? "on an emulated phone" : "where the pointer can hover",
        () => {
            test.use({
                viewport: phone
                    ? { width: 390, height: 844 }
                    : { width: 1280, height: 800 },
                isMobile: phone,
                hasTouch: phone,
            });
            test.skip(
                ({ browserName }) => phone && browserName === "firefox",
                "Firefox can't emulate a phone",
            );

            const controls = phone
                ? "sign-in, search and Log"
                : "sign-in, the filters, search and Log";
            test(`${controls} use ${size} text`, async ({ page }, info) => {
                await page.goto("/login?next=%2Fbrowse");
                expect(
                    await page.evaluate(
                        () => window.matchMedia("(hover: none)").matches,
                    ),
                    "The pointer can't hover",
                ).toBe(phone);
                const username = page.getByLabel("Username or email address", {
                    exact: true,
                });
                const password = page.getByLabel("Password", { exact: true });
                await expect(username).toBeVisible();
                await expect(password).toBeVisible();
                await expect(username).toHaveCSS("font-size", size);
                await expect(password).toHaveCSS("font-size", size);

                await username.fill(target.username);
                await password.fill(target.password);
                await submitLogin(page, info, () =>
                    page
                        .getByRole("button", { name: "Sign in", exact: true })
                        .click(),
                );
                await expect(page).toHaveURL(
                    new URL("/browse", target.baseURL).href,
                );
                await expect(
                    page.getByText(/^\d[\d,]*\+? results$/),
                ).toBeVisible();

                const filters = page.getByRole("navigation", {
                    name: "Film filters",
                });
                if (phone) {
                    await expect(filters).toBeVisible();
                    await expect.poll(() => shownFields(filters)).toEqual([]);
                } else {
                    await filters
                        .getByRole("button", {
                            name: "Advanced filters",
                            exact: true,
                        })
                        .click();
                    await expect(filters.getByRole("spinbutton")).toHaveCount(
                        4,
                    );
                    await expectFieldText(filters, size, "Explore", 4);
                }

                const banner = await openSearch(page, phone);
                await expectFieldText(banner, size, "the top bar", 1);
                if (phone) {
                    await page.keyboard.press("Escape");
                    await expect(
                        banner.getByRole("combobox", { name: "Search films" }),
                    ).toBeHidden();
                }

                const dialog = await openLog(page, phone);
                await expectFieldText(dialog, size, "Log", 2);
            });
        },
    );
}

for (const { size, test } of atTextSizes(12, 24)) {
    test.describe(`on an emulated phone at ${size}px default text`, () => {
        test.use({
            viewport: { width: 390, height: 844 },
            isMobile: true,
            hasTouch: true,
        });

        test("fields read the browser's text size, and never under 16px", async ({
            page,
        }, info) => {
            const expected = `${Math.max(size, 16)}px`;
            await page.goto("/login");
            for (const name of ["Username or email address", "Password"])
                await expect(page.getByLabel(name, { exact: true })).toHaveCSS(
                    "font-size",
                    expected,
                );
            await scanPage(page, info);

            await page.goto("/browse");
            const filters = page.getByRole("navigation", {
                name: "Film filters",
            });
            await expect(filters).toBeVisible();
            await expect.poll(() => shownFields(filters)).toEqual([]);
            const banner = await openSearch(page, true);
            await expectFieldText(banner, expected, "the top bar", 1);
            await scanPage(page, info);
        });
    });
}
