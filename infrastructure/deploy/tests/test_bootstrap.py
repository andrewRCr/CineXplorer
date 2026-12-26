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
        for comments in (False, True):
            with self.subTest(comments=comments), UbuntuFixture() as fixture:
                fixture.shell(
                    "mkdir -p /opt/cinexplorer; "
                    "ssh-keygen -q -t ed25519 -N '' -f /root/fixture-old; "
                    "ssh-keygen -q -t ed25519 -N '' -f /root/fixture-new"
                )
                first = fixture.read("/root/fixture-old.pub").rstrip("\n")
                second = fixture.read("/root/fixture-new.pub").rstrip("\n")
                separator = "\n  \n\t# replacement key\n" if comments else "\n"
                fixture.write(
                    "/opt/cinexplorer/ci-deploy.pub", first + separator + second
                )

                fixture.bootstrap()

                keys = fixture.read("/home/deploy/.ssh/authorized_keys")
                owner = fixture.read("/root/.ssh/authorized_keys")
                self.assertEqual(keys, f"{owner}\n{prefix}{first}\n{prefix}{second}\n")

    def test_invalid_ci_key_leaves_installed_keys_intact(self) -> None:
        with UbuntuFixture() as fixture:
            fixture.bootstrap()
            installed = fixture.read("/home/deploy/.ssh/authorized_keys")
            fixture.write("/opt/cinexplorer/ci-deploy.pub", "not a public key\n")

            result = fixture.run(["bash", "/source/bootstrap.sh"], check=False)

            self.assertNotEqual(result.returncode, 0)
            self.assertIn(
                "Invalid public key in /opt/cinexplorer/ci-deploy.pub", result.stderr
            )
            self.assertEqual(
                fixture.read("/home/deploy/.ssh/authorized_keys"), installed
            )


if __name__ == "__main__":
    unittest.main()
