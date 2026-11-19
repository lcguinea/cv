#!/usr/bin/env python3
"""Pruebas focalizadas del spike Essentia (mapping y trazabilidad de la salida cruda).

No importan Essentia: corren con cualquier Python 3.
  python3 -m unittest test_map_taxonomy -v
"""
import copy
import json
import unittest
from pathlib import Path

import map_taxonomy as mt

HERE = Path(__file__).resolve().parent


def fake_raw(bpm=120.0, conf=3.0, percival=120.0, tempocnn=120.0, voice=0.95, frames=0.9,
             moods=None, discogs=None):
    def scores(pairs):
        return [{"label": l, "score": s} for l, s in sorted(pairs, key=lambda p: -p[1])]
    discogs = discogs or [("Pop---Ballad", 0.4), ("Rock---Pop Rock", 0.2)]
    return {"work_id": "w", "title": "t", "raw": {
        "rhythm": {"bpm": bpm, "confidence": conf},
        "tempo_second_opinions": {"percival": {"bpm": percival}, "tempocnn": {"global_bpm": tempocnn}},
        "key": {"results": [{"profile": p, "key": "C", "scale": "major", "strength": 0.9}
                            for p in ("bgate", "temperley", "edma")]},
        "genre_discogs400": {"scores": scores(discogs)},
        "maest_discogs400": {"scores": scores(discogs)},
        "mtg_jamendo_genre": {"scores": scores([("pop", 0.4)])},
        "mtg_jamendo_moodtheme": {"scores": scores(moods or [("calm", 0.3)])},
        "mtg_jamendo_instrument": {"scores": scores([("piano", 0.5), ("voice", 0.1)])},
        "voice_instrumental": {"scores": scores([("voice", voice), ("instrumental", 1 - voice)]),
                               "frames": {"voice_gt_0_5_fraction": frames}},
        "emomusic": {"values": {"valence": 5.0, "arousal": 5.0}},
        "deam": {"values": {"valence": 5.0, "arousal": 5.0}}}}


class TablesTest(unittest.TestCase):
    def test_todo_destino_existe_en_vocabularies(self):
        self.assertEqual(mt.check_tables(mt.load_vocab()), [])

    def test_mood_no_mapea_emocion_ni_tema(self):
        for tag in ("sad", "happy", "love", "romantic", "hopeful", "emotional", "christmas",
                    "holiday", "travel", "party", "film", "advertising"):
            self.assertNotIn(tag, mt.JAMENDO_MOOD, tag)


class TempoTest(unittest.TestCase):
    def setUp(self):
        self.vocab = mt.load_vocab()

    def test_umbrales_de_tempo_class(self):
        cases = {40: "very_slow", 69: "very_slow", 70: "slow", 89: "slow", 90: "medium",
                 114: "medium", 115: "fast", 139: "fast", 140: "very_fast", 220: "very_fast"}
        for bpm, cls in cases.items():
            self.assertEqual(mt.tempo_class(bpm, self.vocab), cls, bpm)
        self.assertIsNone(mt.tempo_class(221, self.vocab))

    def test_tres_estimadores_de_acuerdo_es_automatizable(self):
        t = mt.map_tempo(fake_raw()["raw"], self.vocab)
        self.assertEqual(t["agreement"]["level"], "automatizable_con_muestreo")

    def test_octava_distinta_no_es_automatizable(self):
        t = mt.map_tempo(fake_raw(bpm=140, percival=70, tempocnn=70)["raw"], self.vocab)
        self.assertEqual(t["agreement"]["level"], "asistible_octava_dudosa")
        self.assertIn(70, [o["tempo_bpm"] for o in t["octave_alternatives"]])

    def test_confianza_baja_no_es_automatizable_aunque_coincidan(self):
        t = mt.map_tempo(fake_raw(conf=0.5)["raw"], self.vocab)
        self.assertEqual(t["agreement"]["level"], "asistible")


class CamposHumanosTest(unittest.TestCase):
    def test_nunca_produce_campos_humanos(self):
        m = mt.map_track(fake_raw(moods=[("sad", 0.9), ("love", 0.9), ("christmas", 0.9)]),
                         mt.load_vocab())
        for field in ("emotion", "theme", "use_scene", "language", "vocal_type", "energy"):
            self.assertNotIn(field, m)
            self.assertIn(field, m["not_produced"])
        self.assertEqual(m["mood"]["suggestion"], [])

    def test_voz_detectada_nunca_se_convierte_en_vocal(self):
        m = mt.map_vocals(fake_raw(voice=0.62, frames=0.68)["raw"])
        self.assertTrue(m["voice_detected"])
        self.assertIsNone(m["suggestion"])

    def test_gospel_no_entra_en_genero_sin_letra(self):
        raw = fake_raw(discogs=[("Funk / Soul---Gospel", 0.8)])["raw"]
        g = mt.map_genre(raw)
        self.assertNotIn("christian_worship", g["suggestion"]["genre"])
        self.assertTrue(g["requires_lyrics"])

    def test_genero_exige_dos_modelos(self):
        raw = fake_raw()["raw"]
        raw["maest_discogs400"]["scores"] = [{"label": "Pop---Ballad", "score": 0.01}]
        raw["mtg_jamendo_genre"]["scores"] = [{"label": "rock", "score": 0.5}]
        g = mt.map_genre(raw)
        # pop solo lo sostiene EffNet; rock lo sostienen EffNet (Pop Rock) y Jamendo.
        self.assertEqual(g["suggestion"]["genre"], ["rock"])


class SalidaCrudaTest(unittest.TestCase):
    """La salida real conserva modelo, versión y sha256 antes de cualquier mapping."""

    def test_procedencia_de_cada_modelo(self):
        raws = sorted((HERE / "out" / "raw").glob("*.json"))
        if not raws:
            self.skipTest("sin salida cruda: ejecutar analyze.py primero")
        lock = {e["file"]: e["sha256"] for e in json.loads((HERE / "models.lock.json").read_text())["files"]}
        for p in raws:
            raw = json.loads(p.read_text())["raw"]
            for key in ("genre_discogs400", "maest_discogs400", "mtg_jamendo_genre", "mtg_jamendo_moodtheme",
                        "mtg_jamendo_instrument", "voice_instrumental", "emomusic", "deam"):
                block = raw[key]
                self.assertEqual(block["sha256_pb"], lock[block["model"] + ".pb"], (p.name, key))
                self.assertTrue(block["version"], (p.name, key))
            for key in ("genre_discogs400", "maest_discogs400", "mtg_jamendo_moodtheme"):
                self.assertEqual(len(raw[key]["scores"]), {"mtg_jamendo_moodtheme": 56}.get(key, 400))


if __name__ == "__main__":
    unittest.main()
