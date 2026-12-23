import type { Page } from "@playwright/test";
import { expect, test } from "./tracking-fixture";
import { signIn } from "./tracking-input";

test.use({ viewport: { width: 1280, height: 900 }, actionTimeout: 10000 });

const rowsIn = (tab: Page) =>
    tab
        .getByRole("region", { name: "Your log", exact: true })
        .getByRole("listitem");

async function openEdit(tab: Page) {
    await rowsIn(tab)
        .first()
        .getByRole("button", { name: /^Edit / })
        .click();
    const dialog = tab.getByRole("dialog", { name: "Edit entry" });
    const review = dialog.getByRole("textbox", { name: "Review" });
    await expect(review).toBeEnabled();
    return {
        dialog,
        review,
        save: dialog.getByRole("button", { name: "Save", exact: true }),
    };
}

for (const change of ["rating", "review"] as const) {
    test(`a tab opened before a review was rewritten in another changes the ${change}`, async ({
        page,
        tracking,
    }, info) => {
        test.setTimeout(120000);
        await signIn(page, "mouse", tracking.username, tracking.password, info);
        await page.goto(`/movie/${tracking.id}`);
        await page
            .getByRole("button", { name: "Review or log", exact: true })
            .click();
        const logDialog = page.getByRole("dialog", { name: "Review or log" });
        const firstReview = logDialog.getByRole("textbox", { name: "Review" });
        await expect(firstReview).toBeEnabled();
        await firstReview.fill("First thoughts");
        await logDialog
            .getByRole("button", { name: "Save", exact: true })
            .click();
        await expect(logDialog).toBeHidden();
        await expect(rowsIn(page)).toHaveCount(1);
        const old = await openEdit(page);

        // each tab keeps its own sign-in unless the visitor asks to be remembered
        const other = await page.context().newPage();
        await signIn(
            other,
            "mouse",
            tracking.username,
            tracking.password,
            info,
        );
        await other.goto(`/movie/${tracking.id}`);
        const newer = await openEdit(other);
        await newer.review.fill("Rewritten elsewhere");
        await newer.save.click();
        await expect(newer.dialog).toBeHidden();
        await expect(rowsIn(other)).toContainText(["Rewritten elsewhere"]);
        await other.close();

        await page.bringToFront();
        if (change === "rating") {
            const stars = old.dialog.getByRole("radiogroup", {
                name: "Rating",
            });
            await stars.getByRole("radio").first().focus();
            for (let step = 0; step < 4; step++)
                await page.keyboard.press("ArrowRight");
            await expect(
                stars.getByRole("radio", { checked: true }),
            ).toHaveAccessibleName("2 stars");
            await old.save.click();
        } else {
            await old.review.fill("Rewritten here");
            await old.save.click();
            const notice = page.getByRole("status", {
                name: "This review was changed elsewhere.",
            });
            await expect(notice).toHaveAccessibleDescription(
                "Save again to replace it.",
            );
            await expect(old.review).toHaveValue("Rewritten here");
            // the page behind the dialog has read the log again
            await expect(page.getByText("Rewritten elsewhere")).toBeVisible();
            await old.save.click();
        }
        await expect(old.dialog).toBeHidden();

        await page.reload();
        await expect(rowsIn(page)).toHaveCount(1);
        await expect(rowsIn(page)).toContainText([
            change === "rating" ? "Rewritten elsewhere" : "Rewritten here",
        ]);
        if (change === "rating")
            await expect(
                rowsIn(page).getByRole("img", {
                    name: "Rated 2 out of 5 stars",
                }),
            ).toBeVisible();
    });
}
