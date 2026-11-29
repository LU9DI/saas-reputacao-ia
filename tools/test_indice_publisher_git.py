#!/usr/bin/env python3
"""Synthetic integration tests for the exact Git publisher helper."""
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent
HELPER = ROOT / "apply_indice_payload.sh"


def run(args, cwd, env=None, check=True):
    merged = os.environ.copy()
    if env:
        merged.update(env)
    return subprocess.run(args, cwd=cwd, env=merged, text=True,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=check)


class PublisherGitIntegration(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix="sec03-publisher-")
        self.root = Path(self.tmp.name)
        self.repo = self.root / "repo"
        self.repo.mkdir()
        run(["git", "init", "-q", "-b", "main"], self.repo)
        run(["git", "config", "user.name", "Test"], self.repo)
        run(["git", "config", "user.email", "test@example.invalid"], self.repo)
        for target in ("indice/data", "indice/data-us", "indice/data-uk"):
            p = self.repo / target
            p.mkdir(parents=True)
            (p / "meta.json").write_text('{"old":true}\n')
            (p / "old-stale.json").write_text("stale\n")
        (self.repo / "frontend/scripts").mkdir(parents=True)
        (self.repo / "frontend/scripts/sync-indice-snapshot.mjs").write_text(
            'import { mkdirSync, writeFileSync } from "node:fs";\n'
            'mkdirSync("frontend/src/generated", { recursive: true });\n'
            'writeFileSync("frontend/src/generated/indice-snapshot.json", \'{"trusted":true}\\n\');\n'
        )
        (self.repo / "frontend/src/generated").mkdir(parents=True)
        (self.repo / "frontend/src/generated/indice-snapshot.json").write_text('{"trusted":true}\n')
        (self.repo / "README.md").write_text("keep\n")
        run(["git", "add", "-A"], self.repo)
        run(["git", "commit", "-qm", "fixture base"], self.repo)
        self.output = self.root / "github-output"
        self.output.write_text("")

    def tearDown(self):
        self.tmp.cleanup()

    def payload(self, base, version="new"):
        d = self.root / f"payload-{base}"
        target = {"br":"indice/data", "us":"indice/data-us", "uk":"indice/data-uk"}[base]
        (d / target).mkdir(parents=True)
        (d / target / "meta.json").write_text(f'{{"version":"{version}"}}\n')
        # An unexpected extra file is intentionally ignored by the apply helper.
        (d / "outside").mkdir()
        (d / "outside/evil.txt").write_text("not staged\n")
        return d

    def invoke(self, base, payload, branch="indice/dados-test-1-1"):
        return run(["bash", str(HELPER), base, str(payload), branch], self.repo,
                   {"GITHUB_OUTPUT": str(self.output)}, check=False)

    def reset_to_main(self):
        run(["git", "checkout", "-q", "main"], self.repo)
        run(["git", "branch", "-D", "indice/dados-br-1-1", "indice/dados-us-1-1", "indice/dados-uk-1-1"], self.repo, check=False)
        self.output.write_text("")

    def test_all_datasets_replace_stale_files_and_stage_only_allowed_paths(self):
        for base, target in (("br", "indice/data"), ("us", "indice/data-us"), ("uk", "indice/data-uk")):
            with self.subTest(base=base):
                self.reset_to_main()
                payload = self.payload(base)
                result = self.invoke(base, payload, f"indice/dados-{base}-1-1")
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertEqual(self.output.read_text().strip().splitlines()[-1], "changed=true")
                staged = run(["git", "diff-tree", "--no-commit-id", "--name-only", "-r", "HEAD"], self.repo).stdout.splitlines()
                allowed = {target, "frontend/src/generated/indice-snapshot.json"}
                self.assertTrue(staged)
                self.assertTrue(all(any(p == a or p.startswith(a + "/") for a in allowed) for p in staged), staged)
                self.assertFalse((self.repo / target / "old-stale.json").exists())
                self.assertEqual((self.repo / "frontend/src/generated/indice-snapshot.json").read_text(), '{"trusted":true}\n')
                self.assertFalse((self.repo / "outside/evil.txt").exists())

    def test_noop_does_not_create_branch_or_commit(self):
        d = self.root / "noop"
        (d / "indice/data").mkdir(parents=True)
        (d / "indice/data/meta.json").write_text('{"old":true}\n')
        (d / "indice/data/old-stale.json").write_text("stale\n")
        result = self.invoke("br", d)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("changed=false", self.output.read_text())
        self.assertEqual(run(["git", "branch", "--show-current"], self.repo).stdout.strip(), "main")
        self.assertEqual(run(["git", "rev-list", "--count", "HEAD"], self.repo).stdout.strip(), "1")

    def test_invalid_base_and_missing_expected_payload_fail_before_git_changes(self):
        before = run(["git", "rev-parse", "HEAD"], self.repo).stdout.strip()
        self.assertNotEqual(self.invoke("../../main", self.root).returncode, 0)
        self.assertNotEqual(self.invoke("us", self.root / "missing").returncode, 0)
        self.assertEqual(run(["git", "rev-parse", "HEAD"], self.repo).stdout.strip(), before)

    def test_dirty_checkout_is_rejected_without_staging(self):
        (self.repo / "README.md").write_text("modified\n")
        result = self.invoke("br", self.payload("br"))
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("not clean", result.stderr)
        self.assertEqual(run(["git", "branch", "--show-current"], self.repo).stdout.strip(), "main")

    def test_untracked_checkout_path_is_rejected_without_staging(self):
        (self.repo / "untracked.txt").write_text("must not be ignored\n")
        result = self.invoke("br", self.payload("br"))
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("untracked", result.stderr)
        self.assertEqual(run(["git", "branch", "--show-current"], self.repo).stdout.strip(), "main")
        self.assertEqual(run(["git", "rev-list", "--count", "HEAD"], self.repo).stdout.strip(), "1")


if __name__ == "__main__":
    unittest.main(verbosity=2)
