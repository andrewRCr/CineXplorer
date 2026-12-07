import { readFileSync } from "node:fs";
import { test, expect } from "./fixtures";
import { target } from "./target";

// the policy the production server sends, as committed
function committedPolicy(): string {
    const caddyfile = readFileSync(
        new URL("../../infrastructure/Caddyfile.prod", import.meta.url),
        "utf8",
    );
    const line = caddyfile
        .split("\n")
        .find((text) => /^\s*header\s+Content-Security-Policy\s+"/.test(text));
    const policy = line?.match(/"([^"]+)"/)?.[1];
    if (!policy) throw new Error("the production server sends no policy");
    return policy;
}

test("an app page opened directly carries the enforced policy", async ({
    page,
}) => {
    test.skip(
        target.name === "local",
        "the local stack serves the development server, which sends no policy",
    );
    const response = await page.goto("/privacy");

    expect(response?.headers()["content-security-policy"]).toBe(
        committedPolicy(),
    );
});
