import { basename } from "node:path";
import type {
    FullConfig,
    Reporter,
    Suite,
    TestRun,
} from "@playwright/test/reporter";

/**
 * deals each file's tests out to the shards in turn, starting at a shard set by the file's name.
 * Playwright's own shards are runs of neighboring files with equal counts, so a run of slow files made one shard
 * take far longer than the rest, and a file with more tests than a shard holds left another shard empty.
 * a new test moves only the later tests of its own file.
 */
export default class ShardReporter implements Reporter {
    async preprocess({
        config,
        suite,
        testRun,
    }: {
        config: FullConfig;
        suite: Suite;
        testRun: TestRun;
    }) {
        if (!config.shard) return;
        const { current, total } = config.shard;
        testRun.skipSharding();
        const next = new Map<string, number>();
        for (const test of suite.allTests()) {
            const file = basename(test.location.file);
            const turn =
                next.get(file) ??
                [...file].reduce(
                    (sum, letter) => sum + letter.charCodeAt(0),
                    0,
                );
            next.set(file, turn + 1);
            if (turn % total !== current - 1) testRun.exclude(test);
        }
    }

    printsToStdio() {
        return false;
    }
}
