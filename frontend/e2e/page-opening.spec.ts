import type { Locator, Page } from "@playwright/test";
import { gate } from "../tests/helpers/web-locks";
import { scanPage } from "./axe";
import { moviePage } from "./catalogue";
import { expect as baseExpect, test } from "./fixtures";
import { target } from "./target";

test.skip(target.name !== "local", "Page opening uses held local responses");

// the first page a run opens can wait several seconds for the development server to build its code
const expect = baseExpect.configure({ timeout: 15_000 });

async function holdRead(
    page: Page,
    path: string,
    response: { json: object; status?: number },
) {
    const answer = gate();
    await page.route(
        (url) => url.pathname === path,
        async (route) => {
            await answer.wait;
            await route.fulfill(response);
        },
    );
    return answer.release;
}

// sample in the browser when a short fade starts, before the runner can miss it
function motionSample(scope: Locator, onChange?: { text: string } | "class") {
    return scope.evaluateHandle((root, change) => {
        const read = (element: Element) => {
            const style = getComputedStyle(element);
            return {
                opacity: Number(style.opacity),
                visibility: style.visibility,
                animations: document
                    .getAnimations()
                    .filter(
                        (animation) =>
                            (animation.pending ||
                                animation.playState === "running") &&
                            animation.effect instanceof KeyframeEffect &&
                            animation.effect.target === element,
                    )
                    .map((animation) =>
                        animation instanceof CSSTransition
                            ? animation.transitionProperty
                            : animation instanceof CSSAnimation
                              ? animation.animationName
                              : "animation",
                    ),
            };
        };

        if (!change) return { sample: Promise.resolve(read(root)) };

        // flush the old style before the mutation that starts the transition
        read(root);
        const sample = new Promise<ReturnType<typeof read>>((resolve) => {
            const capture = (element: Element) => {
                observer.disconnect();
                const first = read(element);
                // a transition can enter the animation timeline on the next frame
                requestAnimationFrame(() =>
                    resolve({
                        ...first,
                        animations: first.animations.length
                            ? first.animations
                            : read(element).animations,
                    }),
                );
            };
            const observer = new MutationObserver(() => {
                if (change === "class") {
                    capture(root);
                    return;
                }
                const texts = document.createTreeWalker(
                    root,
                    NodeFilter.SHOW_TEXT,
                );
                for (
                    let node = texts.nextNode();
                    node;
                    node = texts.nextNode()
                ) {
                    if (
                        node.textContent === change.text &&
                        node.parentElement
                    ) {
                        capture(node.parentElement);
                        return;
                    }
                }
            });
            observer.observe(
                root,
                change === "class"
                    ? { attributes: true, attributeFilter: ["class"] }
                    : { childList: true, characterData: true, subtree: true },
            );
        });
        return { sample };
    }, onChange);
}

for (const reduced of [true, false]) {
    const preference = reduced ? "reduce" : "no-preference";
    test.describe(`with reduced motion set to ${preference}`, () => {
        test.use({ reducedMotion: preference });

        test("Explore's cards respect the motion preference while waiting", async ({
            page,
        }, info) => {
            const release = await holdRead(page, "/api/movies/browse", {
                json: moviePage(1, 1),
            });
            try {
                await page.goto("/browse");
                const placeholder = page
                    .getByRole("article", {
                        name: "Loading film title",
                        includeHidden: true,
                    })
                    .first()
                    .locator("..");
                await expect(placeholder).toBeVisible();
                const motion = await motionSample(placeholder);
                const sample = await motion.evaluate(({ sample }) => sample);
                expect(sample.animations).toEqual(reduced ? [] : ["pulse"]);
                await scanPage(page, info);
            } finally {
                release();
            }
        });

        test("the OAuth overlay respects the motion preference when the bar mounts", async ({
            page,
        }, info) => {
            // the standalone sign-in check gives the theme time to finish before the bar mounts
            const release = await holdRead(
                page,
                "/_allauth/browser/v1/auth/session",
                { status: 401, json: { status: 401 } },
            );
            await page.addInitScript(() => {
                sessionStorage.setItem("oauth_in_progress", "google");
                history.replaceState({ key: "browse", idx: 0 }, "", "/browse");
                history.pushState({ key: "login", idx: 1 }, "", "/testlogin");
            });
            try {
                await page.goto("/testlogin");
                await expect(
                    page
                        .getByRole("paragraph")
                        .filter({ hasText: /^Checking your sign-in\.\.\.$/ }),
                ).toBeVisible();
                await expect(page.getByRole("banner")).toHaveCount(0);
                const overlay = page.getByRole("status", {
                    name: "Loading",
                    exact: true,
                });
                await expect(overlay).toHaveCSS("opacity", "1");
                await expect(overlay).not.toHaveCSS(
                    "transition-property",
                    "none",
                );
                const motion = await motionSample(overlay, "class");
                // the previous entry was created by the document's init script
                await page.evaluate(() => history.back());
                await expect(page).toHaveURL(/\/browse$/);
                await expect(page.getByRole("banner")).toBeVisible();
                const sample = await motion.evaluate(({ sample }) => sample);
                expect(sample).toMatchObject({
                    animations: reduced ? [] : ["opacity"],
                    visibility: reduced ? "hidden" : "visible",
                });
                if (reduced) expect(sample.opacity).toBe(0);
                await expect(overlay).toHaveCount(0);
                await expect(
                    page.getByRole("heading", { name: "Popular films" }),
                ).toBeVisible();
                await scanPage(page, info);
            } finally {
                release();
            }
        });

        test("the next search's loading text respects the motion preference", async ({
            page,
        }, info) => {
            const first = "alein";
            const release = await holdRead(page, "/api/movies/search", {
                json: moviePage(1, 1),
            });
            await page.route(
                (url) =>
                    url.pathname === "/api/movies/search" &&
                    url.searchParams.get("query") === first,
                (route) => route.fulfill({ json: moviePage(1, 0) }),
            );
            try {
                await page.goto(`/search?query=${first}`);
                await expect(
                    page.getByText(`No films match “${first}”.`, {
                        exact: true,
                    }),
                ).toBeVisible();
                await scanPage(page, info);
                const text = "Loading results...";
                const motion = await motionSample(page.getByRole("main"), {
                    text,
                });
                const search = page.getByRole("combobox", {
                    name: "Search films",
                });
                await search.fill("alien");
                await search.press("Enter");
                await expect(
                    page.getByText(text, { exact: true }),
                ).toBeVisible();
                const sample = await motion.evaluate(({ sample }) => sample);
                expect(sample.animations).toEqual(reduced ? [] : ["opacity"]);
                if (reduced) expect(sample.opacity).toBe(1);
                await scanPage(page, info);
            } finally {
                release();
            }
        });
    });
}
