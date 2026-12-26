import { scanPage } from "./axe";
import { expect, test } from "./fixtures";
import {
    id,
    signIn,
    supplyWatchlist,
    watchlistFilm,
} from "./home-watchlist-fixture";
import { ancestor, boxOf } from "./page-geometry";
import { target } from "./target";

test.skip(target.name !== "local", "Uses a controlled watchlist");

const cases = [
    { films: 8, start: "pending end", first: 7 },
    { films: 8, start: "one stop before the end", first: 6 },
    { films: 8, start: "pending departure from the end", first: 1 },
    { films: 3, start: "pending end", first: 2 },
    { films: 3, start: "untouched start", first: 1 },
] as const;

for (const { films, start, first } of cases) {
    test(`keeps the right films in view when the ${films}-film row widens from ${start}`, async ({
        page,
    }, info) => {
        const watchlistFilms = Array.from({ length: films }, (_, index) => ({
            ...watchlistFilm(`Card ${index + 1}`, false, id + index),
            backdrop_path: null,
        }));
        await supplyWatchlist(page, () => watchlistFilms);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width: 376, height: 800 });
        await signIn(page, info);

        const watchlist = page.getByRole("region", {
            name: "Your watchlist",
            exact: true,
        });
        const row = watchlist.getByRole("list");
        const container = ancestor(row);
        const firstCard = row.getByRole("article", {
            name: "Card 1",
            exact: true,
        });
        const secondCard = row.getByRole("article", {
            name: "Card 2",
            exact: true,
        });
        const wholeFilms = async () => {
            const [port, cards] = await Promise.all([
                boxOf(row),
                row.getByRole("article").all(),
            ]);
            const boxes = await Promise.all(cards.map(boxOf));
            return boxes.flatMap((box, index) =>
                box.x >= port.x - 1 &&
                box.x + box.width <= port.x + port.width + 1
                    ? [index + 1]
                    : [],
            );
        };

        await expect.poll(wholeFilms).toEqual([1, 2]);
        const [oldFirst, oldSecond] = await Promise.all([
            boxOf(firstCard),
            boxOf(secondCard),
        ]);
        if (start === "one stop before the end") {
            await row.evaluate(
                (list, left) => {
                    list.scrollLeft = left;
                },
                5 * (oldSecond.x - oldFirst.x),
            );
            await expect.poll(wholeFilms).toEqual([6, 7]);
        }

        if (start === "pending departure from the end") {
            await row.evaluate(
                (list) =>
                    new Promise<void>((resolve) => {
                        list.addEventListener("scroll", () => resolve(), {
                            once: true,
                        });
                        list.scrollLeft = list.scrollWidth;
                    }),
            );
            await expect.poll(wholeFilms).toEqual([7, 8]);
        }

        const rowHandle = await row.elementHandle();
        const pending = await container.evaluate(
            (wrapper, { list, start }) => {
                const width = wrapper.getBoundingClientRect().width;
                let delivered = false;
                list.addEventListener(
                    "scroll",
                    () => {
                        delivered = true;
                    },
                    { once: true },
                );
                if (start === "pending end") list.scrollLeft = list.scrollWidth;
                if (start === "pending departure from the end") {
                    // let the resize observer read the new offset before the scroll handler does
                    list.addEventListener(
                        "scroll",
                        (event) => event.stopImmediatePropagation(),
                        { capture: true, once: true },
                    );
                    list.scrollLeft = 0;
                }
                const atEnd =
                    list.scrollLeft >= list.scrollWidth - list.clientWidth - 1;
                // widen the container in the same task as the final scroll
                wrapper.style.width = `${width + 114}px`;
                return { atEnd, delivered };
            },
            { list: rowHandle, start },
        );
        expect(pending).toEqual({
            atEnd: start === "pending end",
            delivered: false,
        });

        await expect
            .poll(async () =>
                Math.abs((await boxOf(firstCard)).width - oldFirst.width),
            )
            .toBeGreaterThan(1);
        await expect.poll(wholeFilms).toEqual([first, first + 1]);
        await scanPage(page, info);
    });
}
