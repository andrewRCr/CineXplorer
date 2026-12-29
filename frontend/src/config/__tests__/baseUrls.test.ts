import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
});

describe("browser base URLs", () => {
    it.each([
        [
            true,
            "http://localhost:5173",
            "http://localhost:5173",
            "http://localhost:5173/api",
        ],
        [
            true,
            "https://localhost:8444",
            "https://site.example",
            "https://api.example/v1",
        ],
        [
            false,
            "http://localhost:5173",
            "https://site.example",
            "https://api.example/v1",
        ],
    ] as const)(
        "resolves direct Vite URLs only in development (dev=%s, origin=%s)",
        async (dev, origin, expectedSite, expectedApi) => {
            vi.stubGlobal("window", { location: { origin } });
            vi.stubEnv("DEV", dev);
            vi.stubEnv("VITE_BASE_URL", "https://site.example");
            vi.stubEnv("VITE_BASE_API_URL", "https://api.example/v1");
            vi.resetModules();

            const urls = await import("../baseUrls");
            expect(urls.siteOrigin).toBe(expectedSite);
            expect(urls.apiBaseUrl).toBe(expectedApi);
        },
    );

    it.each([
        ["siteOrigin", "", "", "page"],
        ["apiBaseUrl", "", "", "page/api"],
        ["siteOrigin", "https://site.example", "", "https://site.example"],
        ["apiBaseUrl", "https://site.example", "", "https://site.example/api"],
        ["apiBaseUrl", "", "https://api.example/v1", "https://api.example/v1"],
        [
            "apiBaseUrl",
            "https://site.example",
            "https://api.example/v1",
            "https://api.example/v1",
        ],
    ] as const)(
        "resolves %s with site=%s and API=%s",
        async (key, site, api, expected) => {
            vi.stubEnv("VITE_BASE_URL", site);
            vi.stubEnv("VITE_BASE_API_URL", api);
            vi.resetModules();

            const urls = await import("../baseUrls");
            const address = expected.replace(/^page/, window.location.origin);
            expect(urls[key]).toBe(address);
        },
    );
});
