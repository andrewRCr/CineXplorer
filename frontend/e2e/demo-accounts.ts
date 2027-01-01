import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));

/** delete every demo, as the nightly job does with those whose time is up */
export function deleteDemos(): void {
    execFileSync(
        "docker",
        [
            "compose",
            ...(process.env.COMPOSE_FILE
                ? []
                : ["-f", "infrastructure/docker-compose.yml"]),
            "exec",
            "-T",
            "backend",
            "python",
            "manage.py",
            "delete_demos",
            "--all",
        ],
        { cwd: root, stdio: "pipe", timeout: 30000 },
    );
}
