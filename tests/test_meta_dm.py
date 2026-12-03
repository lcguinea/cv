#!/usr/bin/env python3
"""Tests for the Instagram / Messenger auto-replies of La Trampa del Streaming (workers/meta-dm), which replace ManyChat.

- tests/support/meta_dm_scenarios.mjs runs worker.js + account.js with the Durable Object on a real SQLite database
  (node:sqlite), a fake clock and a fake Graph API: signatures, concurrency and duplicate deliveries, cooldowns and abuse
  limits, bursts, the private-reply hourly limit, delivery failures and bounded retries, unknown outcomes without
  duplicate sends, crash recovery, token refresh / expiry / invalidation, keyword matching, privacy of logs and storage.
- Static checks: every automation off, no secret in the repository, the Durable Object and cron are declared.

Node 22.5+ is required (node:sqlite). Run: python3 -m unittest tests/test_meta_dm.py
"""

import json
import os
import re
import shutil
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "workers/meta-dm"
NODE = shutil.which("node") or next((p for p in ("/opt/homebrew/bin/node", "/usr/local/bin/node") if os.path.exists(p)), None)


class MetaDmScenarios(unittest.TestCase):
    def test_every_scenario_passes(self):
        if not NODE:
            raise AssertionError("node is required for the meta-dm tests")
        run = subprocess.run([NODE, "--no-warnings", str(ROOT / "tests/support/meta_dm_scenarios.mjs")], capture_output=True,
                             text=True, timeout=300, cwd=ROOT)
        self.assertEqual(run.returncode, 0, run.stderr)
        results = json.loads(run.stdout)
        self.assertGreaterEqual(len(results), 48)
        for name, outcome in results.items():
            with self.subTest(scenario=name):
                self.assertEqual(outcome, "ok")


class GatedConfiguration(unittest.TestCase):
    """Mission 015: the TRAMPA rule is active; REPLIES (off / allowlist / live) is the only gate and kill switch."""
    def setUp(self):
        self.toml = (DIR / "wrangler.toml").read_text(encoding="utf-8")

    def test_replies_gate_is_explicit(self):
        self.assertRegex(self.toml, r'(?m)^REPLIES = "(off|allowlist|live)"$')
        self.assertRegex(self.toml, r'(?m)^ALLOWLIST = "[0-9a-z@._,]*"$')
        self.assertRegex(self.toml, r'(?m)^IG_USERNAME = "soyluisguinea"$')
        self.assertRegex(self.toml, r'(?m)^DO_JURISDICTION = "eu"$')
        rules = (DIR / "rules.js").read_text(encoding="utf-8")
        self.assertEqual(len(re.findall(r"enabled:\s*true", rules)), 1, "only the approved TRAMPA rule")

    def test_platform_declarations(self):
        self.assertRegex(self.toml, r'(?m)^GRAPH_VERSION = "v27\.0"$')
        self.assertIn('new_sqlite_classes = ["AccountAgent"]', self.toml)
        self.assertIn('class_name = "AccountAgent"', self.toml)
        self.assertRegex(self.toml, r'(?m)^crons = \["[^"]+"\]$')

    def test_no_secret_in_the_repository(self):
        for path in sorted(p for p in DIR.rglob("*") if p.is_file()):
            text = path.read_text(encoding="utf-8")
            self.assertIsNone(re.search(r"EAA[A-Za-z0-9]{20,}|IGAA[A-Za-z0-9_-]{20,}|IGQV[A-Za-z0-9_-]{20,}|\b[0-9a-f]{32}\b", text), path.name)
            # Legal details stay out of the drafts: placeholders only (no Spanish NIF/DNI, no street address).
            self.assertIsNone(re.search(r"\b[0-9XYZ][0-9]{7}[A-Z]\b|\bC/ ", text), path.name)

    def test_tokens_never_logged(self):
        for name in ("worker.js", "account.js", "lib.js"):
            text = (DIR / name).read_text(encoding="utf-8")
            for line in text.splitlines():
                if re.search(r"\b(log|console\.(log|warn|error))\(", line):
                    self.assertNotRegex(line, r"token\.value|IG_ACCESS_TOKEN|access_token|META_APP_SECRET|\burl\b", f"{name}: {line.strip()}")


if __name__ == "__main__":
    unittest.main()
