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
 * a `--reporter` option on the command line replaces this reporter, and the shards are then Playwright's own. to get
 * another output from one of these shards, use `--add-reporter`.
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
        for (const project of suite.suites)
            for (const file of project.suites) {
                const start = [...basename(file.title)].reduce(
                    (sum, letter) => sum + letter.charCodeAt(0),
                    0,
                );
                for (const [index, test] of file.allTests().entries())
                    if ((start + index) % total !== current - 1)
                        testRun.exclude(test);
            }
    }

    printsToStdio() {
        return false;
    }
}
