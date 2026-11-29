#!/usr/bin/env python3
"""Regression checks for the least-privilege GSC ingestion workflow contract."""
from pathlib import Path
import re
import unittest

WORKFLOW = Path(".github/workflows/indice-data.yml")


def step_block(source: str, name: str) -> str:
    marker = f"      - name: {name}\n"
    if source.count(marker) != 1:
        raise AssertionError(f"expected exactly one workflow step named {name!r}")
    tail = source.split(marker, 1)[1]
    next_step = re.search(r"\n      - name: ", tail)
    return tail[: next_step.start()] if next_step else tail


class IndiceWorkflowContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source = WORKFLOW.read_text(encoding="utf-8")

    def test_url_export_runs_for_all_supported_countries(self):
        block = step_block(self.source, "Exportar URLs novas (blocos de 50 mil)")
        condition = re.search(r"^\s*if:\s*\$\{\{(.*?)\}\}\s*$", block, re.M)
        self.assertIsNotNone(condition, "URL export step must have an explicit country guard")
        for country in ("br", "us", "uk"):
            self.assertIn(f"steps.context.outputs.base == '{country}'", condition.group(1))

    def test_export_artifact_is_uploaded_for_all_supported_countries(self):
        block = step_block(self.source, "Anexar URLs exportadas")
        condition = re.search(r"^\s*if:\s*\$\{\{(.*?)\}\}\s*$", block, re.M)
        self.assertIsNotNone(condition, "artifact upload must have an explicit country guard")
        for country in ("br", "us", "uk"):
            self.assertIn(f"steps.context.outputs.base == '{country}'", condition.group(1))
        self.assertIn("path: ${{ runner.temp }}/gsc-export/", block)
        self.assertIn("if-no-files-found: error", block)
        self.assertIn("retention-days: 30", block)

    def test_ingest_job_is_read_only_and_does_not_persist_checkout_credentials(self):
        ingest = self.source.split("  ingest:\n", 1)[1].split("\n  publish:\n", 1)[0]
        self.assertRegex(ingest, r"(?m)^\s*contents:\s*read\s*$")
        checkout = step_block(ingest, "Checkout sem persistir credenciais")
        self.assertIn("persist-credentials: false", checkout)

    def test_rfb_secret_is_withheld_from_non_main_and_non_br_runs(self):
        ingest = self.source.split("  ingest:\n", 1)[1].split("\n  publish:\n", 1)[0]
        block = step_block(ingest, "Ingestão")
        match = re.search(
            r"(?m)^\s*INDICE_RFB_SHARE_TOKEN:\s*\$\{\{(.*?)\}\}\s*$",
            block,
        )
        self.assertIsNotNone(match, "RFB token must be explicitly scoped")
        expression = match.group(1)
        self.assertIn("github.ref == 'refs/heads/main'", expression)
        self.assertIn("steps.context.outputs.base == 'br'", expression)
        self.assertIn("secrets.INDICE_RFB_SHARE_TOKEN", expression)
        self.assertIn("|| ''", expression)

    def test_privileged_publisher_is_restricted_to_main(self):
        publish = self.source.split("\n  publish:\n", 1)[1]
        self.assertRegex(publish, r"(?m)^\s*if:\s*github\.ref == 'refs/heads/main'\s*$")
        self.assertRegex(publish, r"(?m)^\s*needs:\s*ingest\s*$")

    def test_url_export_uses_runner_temp_and_fails_on_pipeline_errors(self):
        block = step_block(self.source, "Exportar URLs novas (blocos de 50 mil)")
        self.assertIn("TMPDIR: ${{ runner.temp }}", block)
        self.assertRegex(block, r"(?m)^\s*set -euo pipefail\s*$")
        self.assertIn('--out="$RUNNER_TEMP/gsc-export"', block)
        self.assertIn('tee "$RUNNER_TEMP/export.log"', block)


if __name__ == "__main__":
    unittest.main()
