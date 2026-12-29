import type { Page } from "@playwright/test";
import { gate } from "../tests/helpers/web-locks";
import { scanPage } from "./axe";
import { waitForFilmReady } from "./film-ready";
import { expect, test } from "./fixtures";
import { target } from "./target";

test.skip(target.name !== "local", "the spec intercepts development modules");

async function holdRequest(page: Page, path: string) {
    const requested = gate();
    const response = gate();
    await page.route(
        (url) => url.pathname === path,
        async (route) => {
            requested.release();
            await response.wait;
            await route.fallback();
        },
    );
    return { requested: requested.wait, release: response.release };
}

test("keeps the film's title until the person page is visible", async ({
    page,
}, info) => {
    const module = await holdRequest(
        page,
        "/src/pages/person/PersonDetail.tsx",
    );
    const details = await holdRequest(page, "/api/people/1");
    const film = page.getByRole("heading", { name: "Movie 1", level: 1 });
    try {
        await page.goto("/movie/1");
        await expect(film).toBeVisible();
        await expect(page).toHaveTitle("Movie 1 | CineXplorer");
        await scanPage(page, info);
        await page
            .getByRole("region", { name: "Cast", exact: true })
            .getByRole("link", { name: "Imani Cole", exact: true })
            .click();
        await module.requested;
        await expect(film).toBeVisible();
        await expect(page).toHaveTitle("Movie 1 | CineXplorer");
        module.release();
        await details.requested;
        await expect(page).toHaveTitle("Person | CineXplorer");
    } finally {
        module.release();
        details.release();
    }
    await expect(page).toHaveTitle("Imani Cole | CineXplorer");
    await expect(
        page.getByRole("heading", { name: "Imani Cole", level: 1 }),
    ).toBeVisible();
    await scanPage(page, info);
    await page.goBack();
    await expect(page).toHaveTitle("Movie 1 | CineXplorer");
});

test("names the film page while its details load, with its code already there", async ({
    page,
}, info) => {
    const details = await holdRequest(page, "/api/movies/1");
    const film = page.getByRole("article", { name: "Movie 1", exact: true });
    const code: string[] = [];
    try {
        await page.goto("/browse");
        await expect(page).toHaveTitle("Explore | CineXplorer");
        await expect(film).toBeVisible();
        await scanPage(page, info);
        page.on("request", (request) => {
            if (request.resourceType() === "script") code.push(request.url());
        });
        await film.getByRole("link", { name: "Movie 1", exact: true }).click();
        await details.requested;
        await expect(page).toHaveTitle("Movie 1 | CineXplorer");
        await expect(
            page.getByRole("heading", { name: "Movie 1", level: 1 }),
        ).toBeVisible();
    } finally {
        details.release();
    }
    await expect(page).toHaveTitle("Movie 1 | CineXplorer");
    await expect(
        page.getByRole("heading", { name: "Movie 1", level: 1 }),
    ).toBeVisible();
    await waitForFilmReady(page);
    expect(code).toEqual([]);
    await scanPage(page, info);
    await page.goBack();
    await expect(page).toHaveTitle("Explore | CineXplorer");
});

test("names the person page when its module fails to load", async ({
    page,
}, info) => {
    await page.route(
        (url) => url.pathname === "/src/pages/person/PersonDetail.tsx",
        (route) => route.abort("failed"),
    );
    await page.goto("/movie/1");
    await expect(page).toHaveTitle("Movie 1 | CineXplorer");
    await expect(
        page.getByRole("heading", { name: "Movie 1", level: 1 }),
    ).toBeVisible();
    await scanPage(page, info);
    await page
        .getByRole("region", { name: "Cast", exact: true })
        .getByRole("link", { name: "Imani Cole", exact: true })
        .click();
    await expect(
        page.getByRole("heading", { name: "Oops! Something went wrong" }),
    ).toBeVisible();
    await expect(page).toHaveTitle("Couldn’t load person | CineXplorer");
    await scanPage(page, info);
    await page.goBack();
    await expect(page).toHaveTitle("Movie 1 | CineXplorer");
});

test("names sign-in while its page module is loading", async ({
    page,
}, info) => {
    const module = await holdRequest(page, "/src/pages/user/Login.tsx");
    try {
        await page.goto("/person/1");
        await expect(page).toHaveTitle("Imani Cole | CineXplorer");
        await expect(
            page.getByRole("heading", { name: "Imani Cole", level: 1 }),
        ).toBeVisible();
        await scanPage(page, info);
        await page
            .getByRole("banner")
            .getByRole("link", { name: "Sign in" })
            .click();
        await module.requested;
        await expect(
            page.getByRole("main").getByText("Loading...", { exact: true }),
        ).toBeVisible();
        await expect(page).toHaveTitle("Sign in | CineXplorer");
        await scanPage(page, info, { waiting: true });
    } finally {
        module.release();
    }
    await expect(page.getByLabel("Username or email address")).toBeVisible();
    await scanPage(page, info);
});
