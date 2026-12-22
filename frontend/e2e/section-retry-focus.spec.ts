import { moviePage } from "./catalogue";
import { test, expect } from "./fixtures";

test("keeps focus during a section retry and hands it to the heading on success", async ({
    page,
}) => {
    let release = () => {};
    const pending = new Promise<void>((resolve) => {
        release = resolve;
    });
    let reads = 0;
    await page.route(/\/api\/movies\/now-playing(?:\?|$)/, async (route) => {
        if (++reads === 1) {
            await route.fulfill({
                status: 400,
                json: { detail: "Unavailable" },
            });
            return;
        }
        await pending;
        await route.fulfill({ json: moviePage(1, 6, null) });
    });

    try {
        await page.goto("/");
        const section = page.getByRole("region", {
            name: "Popular in theaters",
        });
        const retry = section.getByRole("button", { name: "Retry" });
        await expect(retry).toBeVisible();
        await section.getByRole("link", { name: "See all" }).focus();
        await page.keyboard.press("Tab");
        await expect(retry).toBeFocused();
        const retryPaint = () =>
            retry.evaluate(async (button) => {
                await Promise.all(
                    button
                        .getAnimations()
                        .map((animation) => animation.finished),
                );
                const style = getComputedStyle(button);
                const paint = new OffscreenCanvas(1, 1).getContext("2d");
                if (!paint) throw new Error("The browser must paint");
                const alpha = (color: string) => {
                    paint.clearRect(0, 0, 1, 1);
                    paint.fillStyle = color;
                    paint.fillRect(0, 0, 1, 1);
                    return paint.getImageData(0, 0, 1, 1).data[3] ?? 0;
                };
                return {
                    label: alpha(style.color),
                    border: alpha(style.borderTopColor),
                    ring: style.outline,
                };
            });
        const idlePaint = await retryPaint();
        await page.keyboard.press("Enter");
        await expect(retry).toHaveAttribute("aria-disabled", "true");
        await expect(retry).toBeFocused();
        const busyPaint = await retryPaint();
        await expect(retry).toHaveCSS("opacity", "1");
        expect(busyPaint.label).toBeLessThan(idlePaint.label);
        expect(busyPaint.border).toBeLessThan(idlePaint.border);
        expect(busyPaint.ring).toBe(idlePaint.ring);
        await expect(
            section.getByText("Couldn't load these films."),
        ).toBeVisible();
        const scroll = await page.evaluate(() => window.scrollY);

        release();
        await expect(
            section.getByRole("heading", { name: "Popular in theaters" }),
        ).toBeFocused();
        expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
        expect(reads).toBe(2);
    } finally {
        release();
    }
});
