import { defineConfig } from "@playwright/test";
import { target } from "./e2e/target";

const staging = target.name === "staging";

export default defineConfig({
    testDir: "./e2e",
    // one focused test would leave every other test unrun, and every part would pass
    forbidOnly: Boolean(process.env.CI),
    retries: 0,
    workers: 1,
    reporter: staging
        ? [["list"], ["./e2e/axe-reporter.ts"], ["./e2e/shard-reporter.ts"]]
        : [
              ["list"],
              ["html", { open: "never" }],
              ["./e2e/axe-reporter.ts"],
              ["./e2e/shard-reporter.ts"],
          ],
    use: {
        browserName: "chromium",
        viewport: { width: 1280, height: 800 },
        baseURL: target.baseURL,
        ignoreHTTPSErrors: !staging,
        trace: staging ? "off" : "retain-on-failure",
        screenshot: staging ? "off" : "only-on-failure",
    },
});
