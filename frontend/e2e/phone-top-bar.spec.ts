import type { Locator, Page } from "@playwright/test";
import { scanPage } from "./axe";
import { test, expect } from "./fixtures";
import { pressSignOut, submitLogin, submitSignIn, signInToHome } from "./login";
import { boxOf, dialogBackdrop, focused, setTextSize } from "./page-geometry";
import {
    bottomBar,
    expectInsideViewport,
    openShell,
    readScroll,
    scrollPageBy,
} from "./phone-shell";
import { target } from "./target";

test.use({ viewport: { width: 360, height: 800 } });

// staging runs only the tests tagged for it: the rest check layout and focus, which a deploy doesn't change
test.beforeEach(() => {
    test.skip(
        target.name !== "local" && !test.info().tags.includes("@staging"),
        "The bars are checked before a merge, in the local stack",
    );
});

async function expectBarFits(page: Page, signedIn: boolean) {
    const banner = page.getByRole("banner");
    const dimensions = await banner.evaluate((element) => ({
        height: element.getBoundingClientRect().height,
        token: parseFloat(
            getComputedStyle(element).getPropertyValue(
                "--chakra-sizes-layout-navbar",
            ),
        ),
    }));
    expect(dimensions.height).toBe(dimensions.token);
    const log = banner.getByRole("button", { name: "Log a film", exact: true });
    if (!signedIn) await expect(log).toHaveCount(0);
    for (const control of [
        banner.getByRole("link", { name: "CineXplorer", exact: true }),
        banner.getByRole("button", { name: "Search films", exact: true }),
        ...(signedIn
            ? [
                  log,
                  banner.getByRole("button", {
                      name: target.username,
                      exact: true,
                  }),
              ]
            : [banner.getByRole("link", { name: "Sign in", exact: true })]),
    ])
        await expectInsideViewport(control);
}

async function expectWideBarFits(page: Page) {
    const banner = page.getByRole("banner");
    const controls = [
        banner.getByRole("link", { name: "CineXplorer", exact: true }),
        ...["Explore", "Watchlist", "Library", "History"].map((name) =>
            banner.getByRole("link", { name, exact: true }),
        ),
        banner.getByRole("search"),
        banner.getByRole("button", { name: "Log", exact: true }),
        banner.getByRole("button", { name: target.username, exact: true }),
    ];
    const viewport = page.viewportSize();
    if (!viewport) throw new Error("Missing viewport");
    const boxes = [];
    for (const control of controls) {
        await expect(control).toBeVisible();
        const box = await control.boundingBox();
        if (!box) throw new Error("Missing bar control bounds");
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
        boxes.push(box);
    }
    for (let index = 1; index < boxes.length; index++) {
        expect(boxes[index - 1].x + boxes[index - 1].width).toBeLessThanOrEqual(
            boxes[index].x,
        );
    }
    expect(
        await page.evaluate(
            () =>
                document.documentElement.scrollWidth <=
                document.body.clientWidth,
        ),
    ).toBe(true);
}

test("phone navigation fits and opens search and the account menu @staging", async ({
    page,
}, info) => {
    await page.goto("/login");
    await expect(
        page.getByLabel("Username or email address", { exact: true }),
    ).toBeVisible();
    await expectBarFits(page, false);
    await scanPage(page, info);
    await page
        .getByLabel("Username or email address", { exact: true })
        .fill(target.username);
    await page.getByLabel("Password", { exact: true }).fill(target.password);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Sign in", exact: true }).click(),
    );
    await expect(
        page.getByRole("heading", {
            name: "Popular in theaters",
            exact: true,
        }),
    ).toBeVisible();
    await expectBarFits(page, true);
    const banner = page.getByRole("banner");
    const account = banner.getByRole("button", {
        name: target.username,
        exact: true,
    });
    await expect(account).toHaveText("", { useInnerText: true });
    await scanPage(page, info);

    await page.setViewportSize({ width: 1024, height: 800 });
    await expectWideBarFits(page);
    await expect(bottomBar(page)).toHaveCount(1);
    await banner.getByRole("link", { name: "Explore", exact: true }).click();
    await page.setViewportSize({ width: 360, height: 800 });
    await expect(page).toHaveURL(new URL("/browse", target.baseURL).href);
    await expect(page.getByText(/^\d[\d,]*\+? results$/)).toBeVisible();
    await scanPage(page, info);

    await banner
        .getByRole("button", { name: "Search films", exact: true })
        .click();
    const input = banner.getByRole("combobox", {
        name: "Search films",
        exact: true,
    });
    await expect(input).toBeFocused();
    await input.fill("Alien");
    if (target.name === "local")
        await expect(banner.getByRole("listbox")).toBeVisible();
    for (const control of ["Search", "Close search"]) {
        await input.press("Tab");
        if (control === "Close search") await page.keyboard.press("Tab");
        await expect(
            banner.getByRole("button", { name: control, exact: true }),
        ).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(input).toBeHidden();
        const opener = banner.getByRole("button", {
            name: "Search films",
            exact: true,
        });
        await expect(opener).toBeFocused();
        await opener.click();
        await input.fill("Alien");
    }
    await input.press("Enter");
    await expect(page).toHaveURL(
        new URL("/search?query=Alien", target.baseURL).href,
    );
    await expect(
        page.getByRole("heading", { name: /^Search results/ }),
    ).toBeVisible();
    await expect(page.getByText(/^\d[\d,]*\+? results$/)).toHaveCSS(
        "opacity",
        "1",
    );
    await scanPage(page, info);
    await banner
        .getByRole("button", { name: target.username, exact: true })
        .click();
    const accountMenu = page.getByRole("menu");
    await expect(accountMenu.getByRole("menuitem")).toHaveText(["Sign out"]);
    for (const width of [1024, 1023]) {
        await page.setViewportSize({ width, height: 800 });
        await expect(accountMenu).toBeHidden();
        await page.keyboard.press("Tab");
        await expect(focused(page)).toBeVisible();
        await banner
            .getByRole("button", { name: target.username, exact: true })
            .click();
        await expect(accountMenu.getByRole("menuitem")).toHaveText([
            "Sign out",
        ]);
    }
    await pressSignOut(page);
    await expect(banner.getByRole("link", { name: "Sign in" })).toBeVisible();
    await expect(accountMenu).toBeHidden();
});

test("phone bar keeps the sign-in link's text clear of its right edge", async ({
    page,
}) => {
    await page.goto("/login");
    const banner = page.getByRole("banner");
    const signIn = banner.getByRole("link", { name: "Sign in", exact: true });
    await expect(signIn).toBeVisible();
    const bounds = await banner.boundingBox();
    if (!bounds) throw new Error("The sign-in bar must have a box");
    const textRight = await signIn.evaluate((link) => {
        const text = document.createRange();
        text.selectNodeContents(link);
        return text.getBoundingClientRect().right;
    });
    const room = bounds.x + bounds.width - textRight;
    expect(room).toBeGreaterThanOrEqual(16);
});

test("Log opens from the top bar and gives focus back to what shows as it closes", async ({
    page,
}, info) => {
    await signInToHome(page, info);
    const banner = page.getByRole("banner");
    const phoneLog = banner.getByRole("button", {
        name: "Log a film",
        exact: true,
    });
    const wideLog = banner.getByRole("button", { name: "Log", exact: true });
    const dialog = page.getByRole("dialog", {
        name: "Review or log",
        exact: true,
    });
    const openAndClose = async (
        opener: Locator,
        closed: Locator,
        width?: number,
    ) => {
        await opener.click();
        await expect(
            dialog.getByRole("combobox", { name: "Film", exact: true }),
        ).toBeVisible();
        if (width) await page.setViewportSize({ width, height: 800 });
        await dialog.getByRole("button", { name: "Cancel" }).click();
        await expect(dialog).toBeHidden();
        // it fades after the dialog, and a click it blocks is tried again after scrolling the page to its top
        await expect(dialogBackdrop(page)).toBeHidden();
        await expect(closed).toBeFocused();
    };

    await openAndClose(phoneLog, phoneLog);
    await scrollPageBy(page, 150);
    await openShell(page);
    const place = await readScroll(page);
    expect(place).toBeGreaterThan(0);
    await openAndClose(phoneLog, phoneLog);
    expect(await readScroll(page)).toBe(place);

    await openAndClose(phoneLog, wideLog, 1280);
    await openAndClose(wideLog, phoneLog, 360);

    // phone search stays open through a wide window
    await banner
        .getByRole("button", { name: "Search films", exact: true })
        .click();
    await page.setViewportSize({ width: 1280, height: 800 });
    const search = banner.getByRole("combobox", {
        name: "Search films",
        exact: true,
    });
    await openAndClose(wideLog, search, 360);
    await expect(phoneLog).toHaveCount(0);
});

async function expectTopBarHolds(page: Page, names: string[]) {
    const banner = page.getByRole("banner");
    const width = page.viewportSize()?.width ?? 0;
    const { height } = await boxOf(banner);
    let end = 0;
    for (const name of names) {
        const control = banner
            .getByRole("button", { name, exact: true })
            .or(banner.getByRole("link", { name, exact: true }))
            .or(banner.getByRole("combobox", { name, exact: true }));
        await expect(control).toBeVisible();
        const box = await boxOf(control);
        expect(
            box.x,
            `${name} starts after the control before it`,
        ).toBeGreaterThanOrEqual(end);
        end = box.x + box.width;
        expect(end, `${name} ends on the screen`).toBeLessThanOrEqual(width);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(height);
        expect(box.width, `${name} is wide enough`).toBeGreaterThanOrEqual(24);
        expect(box.height, `${name} is tall enough`).toBeGreaterThanOrEqual(24);
    }
}

test("the top bar's controls are full touch targets that stay on small and enlarged screens", async ({
    page,
}, info) => {
    await page.goto("/login");
    const banner = page.getByRole("banner");
    const sizes = [
        { width: 320, height: 640, text: 16 },
        { width: 320, height: 640, text: 20 },
        { width: 320, height: 640, text: 24 },
        { width: 640, height: 400, text: 16 },
    ];
    const expectSizes = async (names: string[], shared: string[]) => {
        for (const { width, height, text } of sizes) {
            await page.setViewportSize({ width, height });
            await setTextSize(page, text);
            // the buttons take a moment to reach their new size
            await expect(() => expectTopBarHolds(page, names)).toPass({
                timeout: 5000,
            });
            const bar = await boxOf(banner);
            for (const name of shared) {
                const box = await boxOf(
                    banner
                        .getByRole("button", { name, exact: true })
                        .or(banner.getByRole("link", { name, exact: true })),
                );
                // its focus ring, 2px wide and 2px clear of it, stays in the bar
                expect(box.y - 4, name).toBeGreaterThanOrEqual(bar.y);
                expect(box.y + box.height + 4, name).toBeLessThanOrEqual(
                    bar.y + bar.height,
                );
                if (text > 16) continue;
                expect(box.width, name).toBeGreaterThanOrEqual(48);
                expect(box.height, name).toBeGreaterThanOrEqual(48);
            }
            await scanPage(page, info);
        }
        await page.evaluate(() => {
            document.documentElement.style.fontSize = "";
        });
    };

    await expect(banner.getByRole("link", { name: "Sign in" })).toBeVisible();
    await expectSizes(
        ["CineXplorer", "Search films", "Sign in"],
        ["Search films", "Sign in"],
    );
    await banner.getByRole("button", { name: "Search films" }).click();
    await expectSizes(
        ["Search films", "Search", "Close search"],
        ["Close search"],
    );
    await banner.getByRole("button", { name: "Close search" }).click();

    await submitSignIn(page, info);
    await expect(
        banner.getByRole("button", { name: target.username, exact: true }),
    ).toBeVisible();
    const signedIn = ["Search films", "Log a film", target.username];
    await expectSizes(["CineXplorer", ...signedIn], signedIn);

    // the site's drawn name gives way to its mark before any control narrows, and stays the link's name
    const home = banner.getByRole("link", { name: "CineXplorer", exact: true });
    const drawing = home.locator("svg").filter({ visible: true });
    const shape = async () => {
        await expect(drawing).toHaveCount(1);
        const { width, height } = await boxOf(drawing);
        return width / height;
    };
    await page.setViewportSize({ width: 360, height: 800 });
    expect(await shape()).toBeCloseTo(539 / 98, 1);
    await page.setViewportSize({ width: 320, height: 640 });
    await setTextSize(page, 24);
    expect(await shape()).toBeCloseTo(64 / 49, 1);
    expect(
        (await boxOf(banner.getByRole("button", { name: "Log a film" }))).width,
    ).toBeGreaterThanOrEqual(48);
});

test("the search field stays whole in the top bar with its text doubled", async ({
    page,
}) => {
    await page.goto("/login");
    const banner = page.getByRole("banner");
    await banner.getByRole("button", { name: "Search films" }).click();
    await setTextSize(page, 32);
    await expect(async () => {
        const bar = await boxOf(banner);
        const field = await boxOf(banner.getByRole("search"));
        expect(field.y).toBeGreaterThanOrEqual(bar.y);
        expect(field.y + field.height).toBeLessThanOrEqual(bar.y + bar.height);
    }).toPass({ timeout: 5000 });
});
