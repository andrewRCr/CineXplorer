import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const read = (path: string) =>
    readFileSync(new URL(path, import.meta.url), "utf8");

function inlineScriptHashes(html: string): string[] {
    const scripts = html.matchAll(
        /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g,
    );
    return [...scripts].map(
        ([, body = ""]) =>
            `'sha256-${createHash("sha256").update(body).digest("base64")}'`,
    );
}

function allowedScriptHashes(caddyfile: string): string[] {
    const [, policy] =
        caddyfile.match(/header Content-Security-Policy "([^"]+)"/) ?? [];
    if (!policy) throw new Error("the production server sets no policy");
    const scripts = policy
        .split(";")
        .map((directive) => directive.trim().split(/\s+/))
        .find(([name]) => name === "script-src");
    return (scripts ?? []).filter((source) => source.startsWith("'sha256-"));
}

describe("content security policy", () => {
    // the production server serves index.html as built, and the build keeps its inline scripts as written
    it("allows exactly index.html's inline scripts", () => {
        const expected = inlineScriptHashes(read("../../index.html"));

        expect(expected).toHaveLength(2);
        expect(
            allowedScriptHashes(
                read("../../../infrastructure/Caddyfile.prod"),
            ).sort(),
        ).toEqual(expected.sort());
    });
});
