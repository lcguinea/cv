import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import verify_catalog_integration as verifier


class PhysicalAudioCheckTests(unittest.TestCase):
    def setUp(self):
        self.by_id = {
            rid: {"catalog_link": {"work_id": rid, "evidence": [{
                "source": f"One Page Luis Guinea/audios/{rid}.mp3", "citation": "persisted"
            }]}}
            for rid in verifier.PHYSICAL_REVIEW_IDS
        }
        self.works = {rid: {"duration_ms": 100000} for rid in verifier.PHYSICAL_REVIEW_IDS}

    def test_missing_masters_is_explicitly_not_performed(self):
        with patch.object(verifier, "REPO", Path("/definitely-missing")):
            errors, done = verifier.physical_audio_check(self.by_id, self.works)
        self.assertEqual(errors, [])
        self.assertFalse(done)

    def test_duration_discrepancy_is_an_error_when_masters_exist(self):
        fake_paths = {rid: Path(f"/tmp/{rid}.mp3") for rid in verifier.PHYSICAL_REVIEW_IDS}
        with patch.object(verifier, "REPO", Path("/tmp")), \
             patch.object(Path, "is_file", return_value=True), \
             patch.object(verifier, "ffprobe_duration", return_value=102.0):
            errors, done = verifier.physical_audio_check(self.by_id, self.works)
        self.assertTrue(done)
        self.assertEqual(len(errors), 3)

    def test_canonical_mapping_inconsistency_remains_a_failure(self):
        source = json.loads(verifier.DECISIONS.read_text(encoding="utf-8"))
        source["classifications"][0]["catalog_link"]["work_id"] = "wrong-work"
        with tempfile.NamedTemporaryFile(mode="w", suffix=".json") as f:
            json.dump(source, f, ensure_ascii=False)
            f.flush()
            with patch.object(verifier, "DECISIONS", Path(f.name)), \
                 patch.object(verifier, "physical_audio_check", return_value=([], False)):
                self.assertEqual(verifier.main(), 1)


if __name__ == "__main__":
    unittest.main()
