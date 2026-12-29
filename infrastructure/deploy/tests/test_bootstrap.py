"""bootstrap additions stay private, preserve owner keys and remain idempotent"""

import unittest

from bootstrap_fixture import UbuntuFixture


class BootstrapTests(unittest.TestCase):
    def test_with_and_without_restricted_ci_key(self) -> None:
        for ci_key in (False, True):
            with self.subTest(ci_key=ci_key), UbuntuFixture() as fixture:
                if ci_key:
                    fixture.shell(
                        "mkdir -p /opt/cinexplorer; "
                        "ssh-keygen -q -t ed25519 -N '' -f /root/fixture-ci; "
                        "cp /root/fixture-ci.pub /opt/cinexplorer/ci-deploy.pub"
                    )
                first = fixture.bootstrap()
                for path in (
                    "/usr/local/bin/cinexplorer-deploy",
                    "/opt/cinexplorer/deploy-logs",
                    "/opt/cinexplorer/backups",
                    "/opt/cinexplorer/operations",
                    "/etc/systemd/system/cinexplorer-backup.service",
                    "/etc/systemd/system/cinexplorer-backup.timer",
                    "/etc/systemd/system/cinexplorer-maintenance.service",
                    "/etc/systemd/system/cinexplorer-maintenance.timer",
                ):
                    self.assertIn(f"CHANGED: {path}", first.splitlines())
                permissions = fixture.run(
                    [
                        "stat",
                        "-c",
                        "%a:%U:%G",
                        "/usr/local/bin/cinexplorer-deploy",
                        "/opt/cinexplorer/deploy-logs",
                        "/opt/cinexplorer/backups",
                        "/opt/cinexplorer/operations",
                    ]
                ).stdout.splitlines()
                self.assertEqual(
                    permissions,
                    [
                        "755:root:root",
                        "700:deploy:deploy",
                        "700:deploy:deploy",
                        "700:deploy:deploy",
                    ],
                )
                root_keys = fixture.read("/root/.ssh/authorized_keys")
                keys = fixture.read("/home/deploy/.ssh/authorized_keys")
                self.assertTrue(keys.startswith(root_keys))
                forced = (
                    'restrict,command="/usr/local/bin/cinexplorer-deploy --from-ci" '
                )
                self.assertEqual(keys.count(forced), int(ci_key))
                if ci_key:
                    self.assertNotIn(
                        fixture.read("/opt/cinexplorer/ci-deploy.pub"), root_keys
                    )
                    self.assertTrue(
                        keys.endswith(
                            forced + fixture.read("/opt/cinexplorer/ci-deploy.pub")
                        )
                    )
                else:
                    self.assertEqual(keys, root_keys)
                for timer in (
                    "cinexplorer-backup.timer",
                    "cinexplorer-maintenance.timer",
                ):
                    fixture.run(["systemctl", "is-enabled", "--quiet", timer])
                    fixture.run(["systemctl", "is-active", "--quiet", timer])
                actions = fixture.read("/fixture-state/service-actions")
                self.assertEqual(actions.splitlines().count("daemon-reload"), 1)
                second = fixture.run(
                    ["sudo", "bash", "/source/bootstrap.sh"], user="deploy"
                ).stdout
                self.assertNotIn("CHANGED:", second.replace("UNCHANGED:", ""))
                self.assertEqual(
                    fixture.read("/home/deploy/.ssh/authorized_keys"), keys
                )
                self.assertEqual(
                    fixture.read("/fixture-state/service-actions"), actions
                )

    def test_writes_each_ci_key_on_its_own_line(self) -> None:
        prefix = 'restrict,command="/usr/local/bin/cinexplorer-deploy --from-ci" '
        for separator in ("\n", "\r\n  \r\n\t# replacement key\r\n"):
            with self.subTest(separator=separator), UbuntuFixture() as fixture:
                fixture.shell(
                    "mkdir -p /opt/cinexplorer; "
                    "ssh-keygen -q -t ed25519 -N '' -f /root/fixture-old; "
                    "ssh-keygen -q -t ed25519 -N '' -f /root/fixture-new"
                )
                first = fixture.read("/root/fixture-old.pub").rstrip("\n")
                second = fixture.read("/root/fixture-new.pub").rstrip("\n")
                fixture.write(
                    "/opt/cinexplorer/ci-deploy.pub", first + separator + second
                )

                fixture.bootstrap()

                keys = fixture.read("/home/deploy/.ssh/authorized_keys")
                owner = fixture.read("/root/.ssh/authorized_keys")
                self.assertEqual(keys, f"{owner}\n{prefix}{first}\n{prefix}{second}\n")

    def test_invalid_ci_key_leaves_installed_keys_intact(self) -> None:
        key_file = "/opt/cinexplorer/ci-deploy.pub"
        installed = "/home/deploy/.ssh/authorized_keys"
        saved_keys = "/root/fixture-installed-keys"
        for invalid in ("text", "nul", "bare-cr"):
            with self.subTest(invalid=invalid), UbuntuFixture() as fixture:
                fixture.shell(
                    "mkdir -p /opt/cinexplorer; "
                    "ssh-keygen -q -t ed25519 -N '' -f /root/fixture-old; "
                    "ssh-keygen -q -t ed25519 -N '' -f /root/fixture-new"
                )
                old_key = fixture.read("/root/fixture-old.pub").rstrip("\n")
                new_key = fixture.read("/root/fixture-new.pub").rstrip("\n")
                fixture.write(key_file, old_key + "\n")
                fixture.bootstrap()
                self.assertIn(old_key, fixture.read(installed))
                fixture.run(["cp", installed, saved_keys])
                bad_line, error = {
                    "text": ("not a public key", "at line 2"),
                    "nul": ("\0", "NUL byte"),
                    "bare-cr": (f"{new_key}\r{old_key}", "at line 2"),
                }[invalid]
                fixture.write(key_file, f"{new_key}\n{bad_line}\n")

                result = fixture.run(["bash", "/source/bootstrap.sh"], check=False)

                self.assertNotEqual(result.returncode, 0)
                self.assertIn(error, result.stderr)
                fixture.run(["cmp", installed, saved_keys])


if __name__ == "__main__":
    unittest.main()
