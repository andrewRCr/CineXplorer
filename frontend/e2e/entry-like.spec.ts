import { expect, test } from "./tracking-fixture";
import { signIn } from "./tracking-input";

test.use({ viewport: { width: 1280, height: 900 }, actionTimeout: 10000 });

test("an entry edited in one tab keeps a Like made in another meanwhile", async ({
    page,
    tracking,
}, info) => {
    test.setTimeout(90000);
    await signIn(page, "mouse", tracking.username, tracking.password, info);
    await page.goto(`/movie/${tracking.id}`);
    const likeIn = (tab: typeof page) =>
        tab
            .getByRole("region", { name: "Your film" })
            .getByRole("button", { name: "Like", exact: true });
    await page
        .getByRole("button", { name: "Review or log", exact: true })
        .click();
    const logDialog = page.getByRole("dialog", { name: "Review or log" });
    const dated = logDialog.getByRole("switch", { name: "Watched on" });
    await expect(dated).toBeEnabled();
    await dated.press("Space");
    await logDialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(logDialog).toBeHidden();
    const rows = page
        .getByRole("region", { name: "Your log", exact: true })
        .getByRole("listitem");
    await expect(rows).toHaveCount(1);
    await expect(likeIn(page)).toHaveAttribute("aria-pressed", "false");

    await rows
        .first()
        .getByRole("button", { name: /^Edit / })
        .click();
    const editDialog = page.getByRole("dialog");
    const review = editDialog.getByRole("textbox", { name: "Review" });
    await expect(review).toBeEnabled();
    await expect(
        editDialog.getByRole("checkbox", { name: "Liked" }),
    ).not.toBeChecked();

    // each tab keeps its own sign-in unless the visitor asks to be remembered
    const other = await page.context().newPage();
    await signIn(other, "mouse", tracking.username, tracking.password, info);
    await other.goto(`/movie/${tracking.id}`);
    const saved = other.waitForResponse(
        (response) =>
            new URL(response.url()).pathname ===
                `/api/user-movie-data/${tracking.id}` &&
            response.request().method() === "PATCH",
    );
    await likeIn(other).click();
    expect((await saved).ok()).toBe(true);
    await expect(likeIn(other)).toHaveAttribute("aria-pressed", "true");
    await other.close();

    const edited = page.waitForRequest(
        (request) =>
            request.method() === "PATCH" &&
            new URL(request.url()).pathname.startsWith(
                `/api/user-movie-data/${tracking.id}/entries/`,
            ),
    );
    await review.fill("Seen again");
    await editDialog.getByRole("button", { name: "Save", exact: true }).click();
    const body: unknown = (await edited).postDataJSON();
    await expect(editDialog).toBeHidden();

    await page.reload();
    await expect(likeIn(page)).toHaveAttribute("aria-pressed", "true");
    expect(body).not.toHaveProperty("liked");
});
