import { test as base, expect, type Page } from "@playwright/test";
import { createCatalogueResponse } from "./catalogue";
import { target } from "./target";

const cataloguePrefixes = [
    "/api/movies",
    "/api/genres",
    "/api/keywords",
    "/api/people",
];

export const test = base.extend({
    page: async ({ page }, use) => {
        const missing: string[] = [];
        // a page the content security policy blocks anything on fails, wherever the target sets one
        const blocked: string[] = [];
        await page.exposeFunction("__reportBlocked", (line: string) =>
            blocked.push(line),
        );
        await page.addInitScript(() => {
            // an address's query can carry search text, so only its origin and path are kept
            const where = (blocked: string) => {
                try {
                    const url = new URL(blocked);
                    return `${url.origin}${url.pathname}`;
                } catch {
                    return blocked || "inline";
                }
            };
            document.addEventListener("securitypolicyviolation", (event) => {
                const report = (
                    window as unknown as {
                        __reportBlocked: (line: string) => void;
                    }
                ).__reportBlocked;
                report(
                    `${event.effectiveDirective} blocked ${where(event.blockedURI)} on ${location.pathname}`,
                );
            });
        });
        if (target.name === "local") {
            const catalogueResponse = createCatalogueResponse();
            await page.context().route("**/*", async (route) => {
                const request = route.request();
                const url = new URL(request.url());
                if (url.origin !== new URL(target.baseURL).origin) {
                    await route.abort();
                } else if (
                    cataloguePrefixes.some((prefix) =>
                        url.pathname.startsWith(prefix),
                    )
                ) {
                    const response =
                        request.method() === "GET"
                            ? catalogueResponse(url)
                            : undefined;
                    if (response) {
                        await route.fulfill({ json: response });
                    } else {
                        missing.push(`${request.method()} ${url.pathname}`);
                        await route.abort();
                    }
                } else {
                    await route.continue();
                }
            });
        }
        await use(page);
        // a page can still be loading as its test ends. a route handler's own request under way then would fail the
        // test as the browser closes. the page's call leaves the context's handler above in place, so clear both.
        await page.context().unrouteAll({ behavior: "ignoreErrors" });
        await page.unrouteAll({ behavior: "ignoreErrors" });
        expect(
            blocked,
            `Content Security Policy violations: ${blocked.join(", ")}`,
        ).toEqual([]);
        expect(
            missing,
            `Missing catalogue fixtures: ${missing.join(", ")}`,
        ).toEqual([]);
    },
});

export { expect };

/** keep React from loading, and note the colors of the first frame drawn without it */
export async function captureStartupFrame(page: Page): Promise<void> {
    await page.addInitScript(() => {
        const capture = () => {
            if (!document.getElementById("root")) return;
            observer.disconnect();
            requestAnimationFrame(() => {
                document.documentElement.dataset.startupFrame = JSON.stringify(
                    ["html", "body", "#root", "#preload-overlay"].map(
                        (selector) => {
                            const element = document.querySelector(selector);
                            return element
                                ? getComputedStyle(element).backgroundColor
                                : null;
                        },
                    ),
                );
            });
        };
        const observer = new MutationObserver(capture);
        observer.observe(document, { childList: true, subtree: true });
        capture();
    });
    await page.route("**/*", (route) =>
        route.request().resourceType() === "script"
            ? route.abort()
            : route.fallback(),
    );
}

/** open with only what an earlier visit saved: the palette's colors, and the mode if one was picked by hand */
export async function prepareStartupBackground(
    page: Page,
    saved: { colors?: string; mode?: "light" | "dark" },
): Promise<void> {
    await page.addInitScript(({ colors, mode }) => {
        localStorage.clear();
        if (colors) localStorage.setItem("cinexplorer-bg", colors);
        if (mode) localStorage.setItem("theme", mode);
    }, saved);
    await captureStartupFrame(page);
}

export async function expectStartupBackground(
    page: Page,
    color: string,
): Promise<void> {
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-startup-frame");
    const colors: unknown = JSON.parse(
        (await html.getAttribute("data-startup-frame")) ?? "null",
    );
    expect(colors).toEqual(Array(4).fill(color));
    await expect(page.locator("#root")).toBeEmpty();
}

export async function expectPageBackground(
    page: Page,
    color: string,
): Promise<void> {
    for (const selector of ["html", "body", "#root", "#preload-overlay"]) {
        await expect(page.locator(selector)).toHaveCSS(
            "background-color",
            color,
        );
    }
}
