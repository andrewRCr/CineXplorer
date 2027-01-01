"""nightly jobs preserve failure status and report the failed command's output"""

from __future__ import annotations

import unittest
from dataclasses import dataclass

from bootstrap_fixture import UbuntuFixture

ENVIRONMENT = [
    "RCLONE_CONFIG_R2_TYPE=s3",
    "RCLONE_CONFIG_R2_PROVIDER=Cloudflare",
    "RCLONE_CONFIG_R2_ACCESS_KEY_ID=fixture-key",
    "RCLONE_CONFIG_R2_SECRET_ACCESS_KEY=fixture-secret",
    "RCLONE_CONFIG_R2_ENDPOINT=https://fixture.r2.cloudflarestorage.com",
    "RCLONE_CONFIG_R2_REGION=auto",
    "RCLONE_CONFIG_R2_NO_CHECK_BUCKET=true",
    "R2_BUCKET=fixture-bucket",
    "R2_PREFIX=fixture-prefix",
    "BACKUP_PING_URL=https://heartbeat.fixture/backup",
    "MAINTENANCE_PING_URL=https://heartbeat.fixture/maintenance",
]
DOCKER = r"""#!/usr/bin/env bash
set -euo pipefail
if [[ $1 == compose ]]; then
    [[ $2 == -f && $3 == docker-compose.prod.yml && $4 == --env-file &&
       $5 == /opt/cinexplorer/prod.env ]] || exit 90
    shift 5
    case "$*" in
        *pg_dump*)
            printf 'dump\n' >> /opt/cinexplorer/job-events
            if [[ $* == *--format=custom* ]]; then printf 'PGDMPfixture'
            else printf 'CREATE DATABASE fixture;'; fi
            if [[ ${FAIL_STEP:-} == dump ]]; then printf 'dump step failed\n' >&2; exit 11; fi ;;
        *'pg_restore --list'*)
            archive=$(cat)
            if [[ ${FAIL_STEP:-} == list || $archive != PGDMP* ]]; then
                printf 'archive validation failed\n' >&2; exit 12
            fi
            printf 'archive accepted\n' ;;
        *flushexpiredtokens*)
            if [[ ${FAIL_STEP:-} == tokens ]]; then
                printf 'token cleanup failed\n' >&2; exit 17
            fi
            touch /opt/cinexplorer/tokens-cleaned
            printf 'tokens\n' >> /opt/cinexplorer/job-events ;;
        *clearsessions*)
            if [[ ${FAIL_STEP:-} == sessions ]]; then
                printf 'session cleanup failed\n' >&2; exit 18
            fi
            touch /opt/cinexplorer/sessions-cleaned
            printf 'sessions\n' >> /opt/cinexplorer/job-events ;;
        *delete_demos*)
            printf 'demos\n' >> /opt/cinexplorer/job-events
            if [[ $* == *--all* ]]; then
                printf 'the nightly job may delete ended demos only\n' >&2; exit 2
            fi
            if [[ ! -f /opt/cinexplorer/repo/backend/apps/demo/management/commands/delete_demos.py ]]; then
                printf "Unknown command: 'delete_demos'\n" >&2; exit 1
            fi
            if [[ ${FAIL_STEP:-} == demos ]]; then
                printf 'demo deletion failed\n' >&2; exit 20
            fi
            touch /opt/cinexplorer/demos-deleted
            printf 'Demos deleted: 2\n' ;;
        *delete_unverified_accounts*)
            printf 'unverified\n' >> /opt/cinexplorer/job-events
            if [[ ! -f /opt/cinexplorer/repo/backend/apps/users/management/commands/delete_unverified_accounts.py ]]; then
                printf "Unknown command: 'delete_unverified_accounts'\n" >&2; exit 1
            fi
            if [[ ${FAIL_STEP:-} == unverified ]]; then
                printf 'unverified account deletion failed\n' >&2; exit 21
            fi
            touch /opt/cinexplorer/unverified-deleted
            printf 'Never-verified accounts deleted: 3\n' ;;
        *refresh_movie_cards*)
            printf 'refresh\n' >> /opt/cinexplorer/job-events
            if [[ ! -f /opt/cinexplorer/repo/backend/apps/movie/management/commands/refresh_movie_cards.py ]]; then
                printf "Unknown command: 'refresh_movie_cards'\n" >&2; exit 1
            fi
            if [[ ${FAIL_STEP:-} == refresh ]]; then
                for ((line=1; line<=25; line++)); do printf 'refresh output %s\n' "$line"; done
                printf 'Refreshed: 1; failed: 1\nStale TMDB IDs: 550\n' >&2
                exit 19
            fi
            touch /opt/cinexplorer/cards-refreshed
            printf 'Refreshed: 2; failed: 0\n' ;;
        *) exit 92 ;;
    esac
elif [[ $1 == run ]]; then
    [[ $* == *rclone/rclone:1.75.2* && $* == *copyto* ]] || exit 93
    [[ $RCLONE_CONFIG_R2_TYPE == s3 && $RCLONE_CONFIG_R2_PROVIDER == Cloudflare &&
       $RCLONE_CONFIG_R2_NO_CHECK_BUCKET == true ]] || exit 94
    if [[ ${FAIL_STEP:-} == upload ]]; then printf 'object upload failed\n' >&2; exit 13; fi
    printf '%s\n' "${!#}" > /opt/cinexplorer/uploaded
elif [[ $* == 'container ls --all --quiet --no-trunc' ]]; then
    if [[ -f /opt/cinexplorer/fixture-images ]]; then printf 'stopped-fixture\n'; fi
elif [[ $* == 'container inspect --format {{.Image}} stopped-fixture' ]]; then
    if [[ ${FAIL_STEP:-} != inspect ]]; then printf 'sha256:%064x\n' 1; fi
elif [[ $* == 'image ls --no-trunc --format {{.Repository}} {{.Tag}} {{.ID}}' ]]; then
    if [[ -f /opt/cinexplorer/fixture-images ]]; then
        while read -r repository tag id; do
            printf '%s %s sha256:%064x\n' "$repository" "$tag" "$id"
        done < /opt/cinexplorer/fixture-images
    fi
elif [[ $# == 4 && $1 == image && $2 == rm && $3 == --no-prune ]]; then
    if [[ ${FAIL_STEP:-} == image && $4 == ghcr.io/andrewrcr/cinexplorer-backend:sha-aaaaaaa ]]; then
        printf 'image removal failed\n' >&2
        exit 23
    fi
    printf 'removed-image:%s\n' "$4" >> /opt/cinexplorer/job-events
else
    exit 95
fi
"""
DEPLOY_CLEANUP = r"""
cd /opt/cinexplorer
for letter in a b c d d; do
    printf -v revision '%40s' ''
    revision=${revision// /$letter}
    printf '2026-11-01T00:00:00Z ci - - %s sha-%s\n' "$revision" "${revision:0:7}" >> deploy-history.log
done
cat > fixture-images <<'IMAGES'
ghcr.io/andrewrcr/cinexplorer-web sha-aaaaaaa 1
ghcr.io/andrewrcr/cinexplorer-backend sha-aaaaaaa 2
ghcr.io/andrewrcr/cinexplorer-web sha-1111111 3
ghcr.io/andrewrcr/cinexplorer-web sha-bbbbbbb 4
ghcr.io/andrewrcr/cinexplorer-backend sha-ccccccc 5
ghcr.io/andrewrcr/cinexplorer-web sha-ddddddd 6
ghcr.io/andrewrcr/cinexplorer-backend latest 7
ghcr.io/another/project sha-aaaaaaa 8
IMAGES
cd deploy-logs
completed=20260101T000000Z-aaaaaaa.old001
pending=20260102T000000Z-bbbbbbb.old002
recent=20260103T000000Z-ccccccc.old003
unknown=20260104T000000Z-ddddddd.old004
touch -d '31 days ago' "$completed" "$pending" "$pending.status.tmp" "$recent" "$unknown"
printf '1\n' > "$completed.status"
printf '0\n' > "$recent.status"
printf 'unknown\n' > "$unknown.status"
touch -d '31 days ago' "$completed.status" "$unknown.status"
"""
INTERRUPTED_SNAPSHOT_READ = r"""
cat > /fixture-state/job-bash-environment <<'ENV'
unset BASH_ENV
read() {
    case $(/usr/bin/readlink "/proc/$$/fd/0") in
        */cinexplorer-maintenance.*/"$FAIL_STEP")
            SNAPSHOT_READS=$((${SNAPSHOT_READS:-0} + 1))
            if ((SNAPSHOT_READS == ${FAIL_READ_NUMBER:-2})); then
                builtin read "$@" 0<&-
                return $?
            fi
            ;;
    esac
    builtin read "$@"
}
ENV
"""
CURL = r"""#!/usr/bin/env bash
set -euo pipefail
url=${!#}
printf 'ping:%s\n' "$url" >> /opt/cinexplorer/job-events
printf '%s\n' "$url" >> /opt/cinexplorer/ping-urls
find /opt/cinexplorer/backups -type f | wc -l >> /opt/cinexplorer/ping-dumps
if [[ $* == *--data-binary* ]]; then cat > /opt/cinexplorer/ping-body; fi
if [[ ${FAIL_STEP:-} == ping && $url != */fail ]]; then
    printf 'heartbeat failed\n' >&2; exit 22
fi
"""


@dataclass
class JobResult:
    status: int
    urls: str
    body: str
    uploaded: str
    dumps: list[str]
    cleaned: list[str]
    dumps_at_ping: list[int]
    journal: str
    events: list[str]
    deploy_logs: list[str]


class NightlyTests(unittest.TestCase):
    def run_job(self, job: str, fail_step: str = "", setup: str = "") -> JobResult:
        with UbuntuFixture() as fixture:
            fixture.bootstrap()
            fixture.shell(
                "mkdir -p /opt/cinexplorer/repo/infrastructure; cd /opt/cinexplorer/repo; "
                "for command in demo/management/commands/delete_demos "
                "users/management/commands/delete_unverified_accounts "
                "movie/management/commands/refresh_movie_cards; do "
                'mkdir -p "backend/apps/${command%/*}"; touch "backend/apps/$command.py"; done; '
                "chown -R deploy:deploy /opt/cinexplorer/repo"
            )
            if setup:
                fixture.shell(setup)
            history_command = (
                "cat /opt/cinexplorer/deploy-history.log 2>/dev/null || true"
            )
            history = fixture.shell(history_command).stdout
            fixture.write("/usr/bin/docker", DOCKER, mode="755")
            fixture.write("/usr/bin/curl", CURL, mode="755")
            result = fixture.run(
                [
                    "env",
                    *ENVIRONMENT,
                    f"FAIL_STEP={fail_step}",
                    "BASH_ENV=/fixture-state/job-bash-environment",
                    "bash",
                    f"/source/{job}.sh",
                ],
                user="deploy",
                check=False,
            )
            self.assertEqual(fixture.shell(history_command).stdout, history)
            urls = fixture.shell(
                "cat /opt/cinexplorer/ping-urls 2>/dev/null || true"
            ).stdout
            body = fixture.shell(
                "cat /opt/cinexplorer/ping-body 2>/dev/null || true"
            ).stdout
            uploaded = fixture.shell(
                "cat /opt/cinexplorer/uploaded 2>/dev/null || true"
            ).stdout
            dumps = fixture.run(
                ["find", "/opt/cinexplorer/backups", "-type", "f"]
            ).stdout.splitlines()
            cleaned = fixture.shell(
                "for marker in tokens-cleaned sessions-cleaned demos-deleted unverified-deleted cards-refreshed; do "
                'if [[ -f /opt/cinexplorer/$marker ]]; then printf "%s\\n" "$marker"; fi; done'
            ).stdout.splitlines()
            dumps_at_ping = [
                int(count)
                for count in fixture.read("/opt/cinexplorer/ping-dumps").splitlines()
            ]
            deploy_logs = fixture.run(
                [
                    "find",
                    "/opt/cinexplorer/deploy-logs",
                    "-type",
                    "f",
                    "-printf",
                    "%f\n",
                ]
            ).stdout.splitlines()
            return JobResult(
                result.returncode,
                urls,
                body,
                uploaded,
                dumps,
                cleaned,
                dumps_at_ping,
                result.stdout + result.stderr,
                fixture.read("/opt/cinexplorer/job-events").splitlines(),
                deploy_logs,
            )

    def test_maintenance_removes_only_old_deploy_images_and_completed_logs(
        self,
    ) -> None:
        result = self.run_job("maintenance", setup=DEPLOY_CLEANUP)

        self.assertEqual(result.status, 0)
        self.assertEqual(result.urls, "https://heartbeat.fixture/maintenance\n")
        self.assertCountEqual(
            [event for event in result.events if event.startswith("removed-image:")],
            [
                "removed-image:ghcr.io/andrewrcr/cinexplorer-backend:sha-aaaaaaa",
                "removed-image:ghcr.io/andrewrcr/cinexplorer-web:sha-1111111",
            ],
        )
        self.assertCountEqual(
            result.deploy_logs,
            [
                "20260102T000000Z-bbbbbbb.old002",
                "20260102T000000Z-bbbbbbb.old002.status.tmp",
                "20260103T000000Z-ccccccc.old003",
                "20260103T000000Z-ccccccc.old003.status",
                "20260104T000000Z-ddddddd.old004",
                "20260104T000000Z-ddddddd.old004.status",
            ],
        )

    def test_maintenance_reports_failed_removals_and_continues_cleanup(self) -> None:
        result = self.run_job(
            "maintenance",
            "image",
            DEPLOY_CLEANUP
            + r"""
locked=20260105T000000Z-aaaaaaa.old005
printf '1\n' > "$locked.status"
touch -d '31 days ago' "$locked" "$locked.status"
chown deploy:deploy ./*
chown root:root "$locked" .
chmod 1777 .
""",
        )

        self.assertNotEqual(result.status, 0)
        self.assertEqual(result.urls, "https://heartbeat.fixture/maintenance/fail\n")
        self.assertIn("image removal failed", result.body)
        self.assertIn("20260105T000000Z-aaaaaaa.old005", result.body)
        self.assertIn(
            "removed-image:ghcr.io/andrewrcr/cinexplorer-web:sha-1111111",
            result.events,
        )
        self.assertEqual(
            result.cleaned,
            [
                "tokens-cleaned",
                "sessions-cleaned",
                "demos-deleted",
                "unverified-deleted",
                "cards-refreshed",
            ],
        )
        self.assertIn("20260105T000000Z-aaaaaaa.old005", result.deploy_logs)
        self.assertIn("20260105T000000Z-aaaaaaa.old005.status", result.deploy_logs)
        self.assertNotIn("20260101T000000Z-aaaaaaa.old001", result.deploy_logs)
        self.assertNotIn("20260101T000000Z-aaaaaaa.old001.status", result.deploy_logs)

    def test_maintenance_preserves_refresh_failure_and_runs_cleanup(self) -> None:
        result = self.run_job(
            "maintenance",
            "refresh",
            DEPLOY_CLEANUP
            + r"""
locked=20250101T000000Z-aaaaaaa.lock01
printf '0\n' > "$locked.status"
touch -d '31 days ago' "$locked" "$locked.status"
chown deploy:deploy ./*
chown root:root "$locked" .
chmod 1777 .
""",
        )

        self.assertEqual(result.status, 19)
        self.assertEqual(result.urls, "https://heartbeat.fixture/maintenance/fail\n")
        self.assertEqual(len(result.body.splitlines()), 20)
        self.assertIn("Stale TMDB IDs: 550", result.body)
        self.assertIn("20250101T000000Z-aaaaaaa.lock01", result.journal)
        self.assertNotIn("20260101T000000Z-aaaaaaa.old001", result.deploy_logs)
        self.assertTrue(
            any(event.startswith("removed-image:") for event in result.events)
        )

    def test_maintenance_keeps_images_when_reference_checks_are_incomplete(
        self,
    ) -> None:
        for step, setup, message in [
            ("inspect", "", "Could not confirm container image references"),
            (
                "",
                r"""
cat > /usr/local/bin/grep <<'GREP'
#!/usr/bin/env bash
if [[ $1 == -Fqx ]]; then printf 'fixture lookup error\n' >&2; exit 2; fi
exec /usr/bin/grep "$@"
GREP
chmod 755 /usr/local/bin/grep
""",
                "fixture lookup error",
            ),
        ]:
            with self.subTest(step=step):
                result = self.run_job("maintenance", step, DEPLOY_CLEANUP + setup)
                self.assertNotEqual(result.status, 0)
                self.assertEqual(
                    result.urls, "https://heartbeat.fixture/maintenance/fail\n"
                )
                self.assertIn(message, result.body)
                self.assertFalse(
                    any(event.startswith("removed-image:") for event in result.events)
                )
                self.assertNotIn("20260101T000000Z-aaaaaaa.old001", result.deploy_logs)

    def test_maintenance_keeps_images_when_history_snapshot_cannot_be_written(
        self,
    ) -> None:
        result = self.run_job(
            "maintenance",
            setup=DEPLOY_CLEANUP
            + r"""
cat > /fixture-state/job-bash-environment <<'ENV'
unset BASH_ENV
trap '' XFSZ
ulimit -f 4
ENV
cd /opt/cinexplorer
history=$(cat deploy-history.log)
for ((i=0; i<512; i++)); do
    printf '%s\n' "$history"
done > deploy-history.log
""",
        )

        self.assertNotEqual(result.status, 0)
        self.assertEqual(result.urls, "https://heartbeat.fixture/maintenance/fail\n")
        self.assertFalse(
            any(event.startswith("removed-image:") for event in result.events)
        )
        self.assertNotIn("20260101T000000Z-aaaaaaa.old001", result.deploy_logs)

    def test_maintenance_keeps_images_when_history_read_is_interrupted(self) -> None:
        result = self.run_job(
            "maintenance", "history", DEPLOY_CLEANUP + INTERRUPTED_SNAPSHOT_READ
        )

        self.assertEqual(result.status, 1)
        self.assertEqual(result.urls, "https://heartbeat.fixture/maintenance/fail\n")
        self.assertIn("Could not read the complete deployment history", result.body)
        self.assertFalse(
            any(event.startswith("removed-image:") for event in result.events)
        )
        self.assertNotIn("20260101T000000Z-aaaaaaa.old001", result.deploy_logs)

    def test_maintenance_reports_interrupted_log_list_read(self) -> None:
        later = "20260109T000000Z-aaaaaaa.old009"
        result = self.run_job(
            "maintenance",
            "status-files",
            DEPLOY_CLEANUP
            + INTERRUPTED_SNAPSHOT_READ
            + f"""
printf '0\\n' > {later}.status
touch -d '31 days ago' {later} {later}.status
""",
        )

        self.assertEqual(result.status, 1)
        self.assertEqual(result.urls, "https://heartbeat.fixture/maintenance/fail\n")
        self.assertIn("Could not read the complete deploy log list", result.body)
        self.assertNotIn("20260101T000000Z-aaaaaaa.old001", result.deploy_logs)
        self.assertIn(later, result.deploy_logs)
        self.assertIn(f"{later}.status", result.deploy_logs)

    def test_maintenance_keeps_images_when_container_list_is_unreadable(self) -> None:
        result = self.run_job(
            "maintenance",
            "containers",
            DEPLOY_CLEANUP
            + INTERRUPTED_SNAPSHOT_READ
            + r"""
cat >> /fixture-state/job-bash-environment <<'ENV'
FAIL_READ_NUMBER=1
mapfile() {
    if [[ $(/usr/bin/readlink "/proc/$$/fd/0") == */cinexplorer-maintenance.*/containers ]]; then
        builtin mapfile "$@" 0<&-
    else
        builtin mapfile "$@"
    fi
}
ENV
""",
        )

        self.assertEqual(result.status, 1)
        self.assertEqual(result.urls, "https://heartbeat.fixture/maintenance/fail\n")
        self.assertIn("Could not read the complete container list", result.body)
        self.assertFalse(
            any(event.startswith("removed-image:") for event in result.events)
        )
        self.assertNotIn("20260101T000000Z-aaaaaaa.old001", result.deploy_logs)

    def test_maintenance_keeps_images_when_image_list_read_is_interrupted(self) -> None:
        result = self.run_job(
            "maintenance",
            "images",
            DEPLOY_CLEANUP
            + INTERRUPTED_SNAPSHOT_READ
            + "\nprintf 'FAIL_READ_NUMBER=3\\n' >> /fixture-state/job-bash-environment\n",
        )

        self.assertEqual(result.status, 1)
        self.assertEqual(result.urls, "https://heartbeat.fixture/maintenance/fail\n")
        self.assertIn("Could not read the complete deployment image list", result.body)
        self.assertFalse(
            any(event.startswith("removed-image:") for event in result.events)
        )
        self.assertNotIn("20260101T000000Z-aaaaaaa.old001", result.deploy_logs)

    def test_maintenance_reports_unreadable_status_and_expires_later_log(self) -> None:
        unreadable = "20251231T000000Z-aaaaaaa.old000"
        result = self.run_job(
            "maintenance",
            setup=DEPLOY_CLEANUP
            + f"\nprintf '0\\n' > {unreadable}.status\n"
            + f"touch -d '31 days ago' {unreadable} {unreadable}.status\n"
            + r"""
cat > /fixture-state/job-bash-environment <<'ENV'
unset BASH_ENV
cat() {
    /usr/bin/cat "$@" || return $?
    if [[ ${!#} == */20251231T000000Z-aaaaaaa.old000.status ]]; then
        snapshot=$(/usr/bin/readlink "/proc/$$/fd/1")
        [[ $snapshot == /tmp/cinexplorer-maintenance.*/status ]] || return 98
        rm -- "$snapshot"
    fi
}
ENV
""",
        )

        self.assertEqual(result.status, 1)
        self.assertEqual(result.urls, "https://heartbeat.fixture/maintenance/fail\n")
        self.assertIn("Could not verify deployment status", result.body)
        self.assertIn(unreadable, result.body)
        self.assertIn(unreadable, result.deploy_logs)
        self.assertIn(f"{unreadable}.status", result.deploy_logs)
        self.assertNotIn("20260101T000000Z-aaaaaaa.old001", result.deploy_logs)
        self.assertNotIn("20260101T000000Z-aaaaaaa.old001.status", result.deploy_logs)

    def test_maintenance_reports_unreadable_log_directory(self) -> None:
        result = self.run_job("maintenance", setup=DEPLOY_CLEANUP + "\nchmod 0300 .\n")

        self.assertNotEqual(result.status, 0)
        self.assertEqual(result.urls, "https://heartbeat.fixture/maintenance/fail\n")
        self.assertIn("Permission denied", result.body)
        self.assertIn("20260101T000000Z-aaaaaaa.old001", result.deploy_logs)

    def test_maintenance_expires_valid_outcomes_at_thirty_days(self) -> None:
        result = self.run_job(
            "maintenance",
            setup=r"""
cat > /usr/local/bin/date <<'DATE'
#!/usr/bin/env bash
if [[ $* == +%s ]]; then printf '1798459200\n'; else exec /usr/bin/date "$@"; fi
DATE
chmod 755 /usr/local/bin/date
cd /opt/cinexplorer/deploy-logs
expired=20260101T000000Z-aaaaaaa.old001
recent=20260102T000000Z-aaaaaaa.old002
partial=20260103T000000Z-aaaaaaa.old003
corrupt=20260104T000000Z-aaaaaaa.old004
extra_line=20260105T000000Z-aaaaaaa.old005
touch "$expired" "$recent" "$partial" "$corrupt" "$extra_line"
printf '0\n' > "$expired.status"
printf '0\n' > "$recent.status"
printf '1' > "$partial.status"
printf '1\0002\n' > "$corrupt.status"
printf '1\n\n' > "$extra_line.status"
touch -d "@$((1798459200 - 30 * 86400))" ./*.status
touch -d "@$((1798459200 - 30 * 86400 + 1))" "$recent.status"
""",
        )

        self.assertEqual(result.status, 0)
        self.assertEqual(result.urls, "https://heartbeat.fixture/maintenance\n")
        survivor_names = [
            f"2026010{index}T000000Z-aaaaaaa.old00{index}" for index in range(2, 6)
        ]
        self.assertCountEqual(
            result.deploy_logs,
            survivor_names + [f"{name}.status" for name in survivor_names],
        )

    def test_maintenance_reports_log_only_failures_and_retries_orphan_status(
        self,
    ) -> None:
        result = self.run_job(
            "maintenance",
            setup=DEPLOY_CLEANUP
            + r"""
locked=20250101T000000Z-aaaaaaa.lock01
orphan=20250102T000000Z-aaaaaaa.lock02
printf '0\n' > "$locked.status"
printf '255\n' > "$orphan.status"
touch -d '31 days ago' "$locked" "$orphan" "$locked.status" "$orphan.status"
chown deploy:deploy ./*
chown root:root "$locked" "$orphan.status" .
chmod 1777 .
""",
        )

        locked = "20250101T000000Z-aaaaaaa.lock01"
        orphan = "20250102T000000Z-aaaaaaa.lock02"
        self.assertNotEqual(result.status, 0)
        self.assertEqual(result.urls, "https://heartbeat.fixture/maintenance/fail\n")
        self.assertIn(locked, result.body)
        self.assertIn(f"{orphan}.status", result.body)
        self.assertIn(locked, result.deploy_logs)
        self.assertIn(f"{locked}.status", result.deploy_logs)
        self.assertNotIn(orphan, result.deploy_logs)
        self.assertIn(f"{orphan}.status", result.deploy_logs)
        self.assertNotIn("20260101T000000Z-aaaaaaa.old001", result.deploy_logs)

        retry = self.run_job(
            "maintenance",
            setup=(
                f"cd /opt/cinexplorer/deploy-logs && printf '255\\n' > {orphan}.status && "
                f"touch -d '31 days ago' {orphan}.status"
            ),
        )
        self.assertEqual(retry.status, 0)
        self.assertEqual(retry.urls, "https://heartbeat.fixture/maintenance\n")
        self.assertEqual(retry.deploy_logs, [])

    def test_backup_validates_uploads_and_deletes_before_success_ping(self) -> None:
        result = self.run_job("backup")
        self.assertEqual(result.status, 0)
        self.assertEqual(result.urls, "https://heartbeat.fixture/backup\n")
        self.assertRegex(
            result.uploaded,
            r"^r2:fixture-bucket/fixture-prefix/cinexplorer-.*\.dump\n$",
        )
        self.assertEqual(result.dumps, [])
        self.assertEqual(result.dumps_at_ping, [0])

    def test_backup_failures_report_the_failing_step(self) -> None:
        for step, expected, message in [
            ("dump", 11, "dump step failed"),
            ("list", 12, "archive validation failed"),
            ("upload", 13, "object upload failed"),
            ("ping", 22, "heartbeat failed"),
        ]:
            with self.subTest(step=step):
                result = self.run_job("backup", step)
                self.assertEqual(result.status, expected)
                self.assertTrue(
                    result.urls.endswith("https://heartbeat.fixture/backup/fail\n")
                )
                self.assertIn(message, result.body)
                self.assertEqual(len(result.dumps), 0 if step == "ping" else 1)
                if step in ("dump", "list", "upload"):
                    self.assertEqual(result.uploaded, "")

    def test_backup_removes_local_copies_30_days_old_before_dumping(self) -> None:
        backups = "/opt/cinexplorer/backups"
        old = [
            f"{backups}/cinexplorer-20261101T100000Z.dump.Ab12Cd",
            f"{backups}/cinexplorer-20261101T100000Z.dump",
            f"{backups}/before-restore-20261101T120000Z.dump",
            # an interrupted download, under rclone's temporary name
            f"{backups}/cinexplorer-20261101T100000Z.dump.123abc45.partial",
        ]
        kept = [
            f"{backups}/cinexplorer-20261212T100000Z.dump.Ef34Gh",
            f"{backups}/cinexplorer-20261116T100000Z.dump",
            f"{backups}/before-restore-20261116T120000Z.dump",
            f"{backups}/notes.txt",
            f"{backups}/notes.dump.txt",
        ]
        setup = "; ".join(
            [
                *(f"touch -d '30 days ago' {path}" for path in old),
                *(f"touch -d '29 days ago' {path}" for path in kept[1:3]),
                f"touch -d '2 days ago' {kept[0]}",
                f"touch -d '90 days ago' {kept[3]} {kept[4]}",
                f"chown deploy:deploy {backups}/*",
            ]
        )
        # a failed dump stops the job, showing the removal came before it
        result = self.run_job("backup", "dump", setup)
        self.assertEqual(result.status, 11)
        for path in old:
            self.assertNotIn(path, result.dumps)
        for path in kept:
            self.assertIn(path, result.dumps)
        self.assertEqual(len(result.dumps), len(kept) + 1)
        self.assertIn("dump", result.events)

    def test_backup_reports_a_failed_removal_and_stops_before_dumping(self) -> None:
        backups = "/opt/cinexplorer/backups"
        # the job can still create its dump in a sticky folder, but not remove another owner's copy there
        stuck = f"{backups}/cinexplorer-20261101T100000Z.dump"
        removable = [
            f"{backups}/cinexplorer-201611{day:02d}T100000Z.dump"
            for day in range(1, 26)
        ]
        setup = "; ".join(
            [
                f"chown root:root {backups}",
                f"chmod 1777 {backups}",
                f"touch -d '40 days ago' {stuck}",
                *(f"touch -d '40 days ago' {path}" for path in removable),
                *(f"chown deploy:deploy {path}" for path in removable),
            ]
        )
        result = self.run_job("backup", setup=setup)
        self.assertNotEqual(result.status, 0)
        self.assertEqual(result.urls, "https://heartbeat.fixture/backup/fail\n")
        self.assertIn(stuck, result.body)
        self.assertIn("Operation not permitted", result.body)
        self.assertNotIn("dump", result.events)
        self.assertEqual(result.uploaded, "")

    def test_maintenance_cleans_up_then_deletes_accounts_then_refreshes_cards(
        self,
    ) -> None:
        result = self.run_job("maintenance")
        self.assertEqual(result.status, 0)
        self.assertEqual(result.urls, "https://heartbeat.fixture/maintenance\n")
        self.assertEqual(
            result.cleaned,
            [
                "tokens-cleaned",
                "sessions-cleaned",
                "demos-deleted",
                "unverified-deleted",
                "cards-refreshed",
            ],
        )
        self.assertEqual(
            result.events,
            [
                "tokens",
                "sessions",
                "demos",
                "unverified",
                "refresh",
                "ping:https://heartbeat.fixture/maintenance",
            ],
        )
        self.assertLess(
            result.journal.index("Cleaning expired sessions."),
            result.journal.index("Demos deleted: 2"),
        )
        self.assertLess(
            result.journal.index("Demos deleted: 2"),
            result.journal.index("Never-verified accounts deleted: 3"),
        )
        self.assertLess(
            result.journal.index("Never-verified accounts deleted: 3"),
            result.journal.index("Refreshed: 2; failed: 0"),
        )
        self.assertLess(
            result.journal.index("Refreshed: 2; failed: 0"),
            result.journal.index("Reporting maintenance success."),
        )

    def test_maintenance_failures_report_the_failing_step(self) -> None:
        for step, expected, message in [
            ("tokens", 17, "token cleanup failed"),
            ("sessions", 18, "session cleanup failed"),
            ("demos", 20, "demo deletion failed"),
            ("unverified", 21, "unverified account deletion failed"),
            ("refresh", 19, "Stale TMDB IDs: 550"),
            ("ping", 22, "heartbeat failed"),
        ]:
            with self.subTest(step=step):
                result = self.run_job("maintenance", step)
                self.assertEqual(result.status, expected)
                self.assertTrue(
                    result.urls.endswith("https://heartbeat.fixture/maintenance/fail\n")
                )
                self.assertIn(message, result.body)
                if step == "tokens":
                    self.assertEqual(result.cleaned, [])
                elif step == "sessions":
                    self.assertEqual(result.cleaned, ["tokens-cleaned"])
                elif step == "demos":
                    self.assertEqual(
                        result.cleaned, ["tokens-cleaned", "sessions-cleaned"]
                    )
                    self.assertNotIn("unverified", result.events)
                    self.assertNotIn("refresh", result.events)
                elif step == "unverified":
                    self.assertEqual(
                        result.cleaned,
                        ["tokens-cleaned", "sessions-cleaned", "demos-deleted"],
                    )
                    self.assertNotIn("refresh", result.events)
                elif step == "refresh":
                    self.assertEqual(
                        result.cleaned,
                        [
                            "tokens-cleaned",
                            "sessions-cleaned",
                            "demos-deleted",
                            "unverified-deleted",
                        ],
                    )
                    self.assertEqual(len(result.body.splitlines()), 20)
                    self.assertEqual(result.body.splitlines()[0], "refresh output 8")
                    self.assertEqual(
                        result.body.splitlines()[-1], "Stale TMDB IDs: 550"
                    )


if __name__ == "__main__":
    unittest.main()
