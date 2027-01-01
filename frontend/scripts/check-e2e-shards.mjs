/**
 * checks that the end-to-end shards together run the whole suite, each test exactly once.
 * run from frontend/: node scripts/check-e2e-shards.mjs <shard total>
 * it only lists the tests, so it needs no stack or browser.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const total = Number(process.argv[2]);
if (!Number.isInteger(total) || total < 1) {
  console.error("usage: node scripts/check-e2e-shards.mjs <shard total>");
  process.exit(2);
}
// the config needs an address to load; listing never opens it
const env = {
  ...process.env,
  E2E_TARGET: "local",
  E2E_BASE_URL: "https://localhost",
};

function list(args) {
  const folder = mkdtempSync(join(tmpdir(), "e2e-shards-"));
  const file = join(folder, "list.json");
  let output;
  try {
    execFileSync(
      resolve(root, "node_modules/.bin/playwright"),
      ["test", "--list", ...args],
      {
        cwd: root,
        env: {
          ...env,
          PLAYWRIGHT_JSON_OUTPUT_FILE: file,
          PLAYWRIGHT_HTML_OUTPUT_DIR: join(folder, "html"),
        },
        stdio: ["ignore", "ignore", "inherit"],
      },
    );
    output = readFileSync(file, "utf8");
  } finally {
    rmSync(folder, { recursive: true });
  }
  const tests = [];
  const walk = (suite, titles) => {
    for (const spec of suite.specs ?? []) {
      const title = `${spec.file}:${spec.line} › ${[...titles, spec.title].join(" › ")}`;
      // a spec lists one test for each project it runs in
      tests.push(...spec.tests.map(() => title));
    }
    for (const child of suite.suites ?? []) {
      walk(child, [...titles, child.title]);
    }
  };
  for (const suite of JSON.parse(output).suites) walk(suite, []);
  return tests;
}

function count(tests) {
  const counts = new Map();
  for (const test of tests) counts.set(test, (counts.get(test) ?? 0) + 1);
  return counts;
}

// without the config's reporters, so that a fault in the one that divides the suite can't hide a test here too
const suite = list(["--reporter=json"]);
const shards = Array.from({ length: total }, (_, index) =>
  list(["--add-reporter=json", `--shard=${index + 1}/${total}`]),
);
const inSuite = count(suite);
const inShards = count(shards.flat());
const problems = [];
for (const [test, times] of inSuite) {
  const ran = inShards.get(test) ?? 0;
  if (ran !== times) {
    problems.push(`${test}: ${ran} in the shards, ${times} in the suite`);
  }
}
for (const [test, ran] of inShards) {
  if (!inSuite.has(test))
    problems.push(`${test}: ${ran} in the shards, 0 in the suite`);
}
console.log(
  `${suite.length} tests; shards of ${shards.map((tests) => tests.length).join(" + ")}`,
);
if (problems.length) {
  console.error(
    `the shards don't run the suite exactly once:\n${problems.join("\n")}`,
  );
  process.exit(1);
}
