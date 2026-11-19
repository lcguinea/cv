#!/usr/bin/env python3
"""Spike Essentia · paso 1: vincular audios locales con obras del catálogo.

Aplica la regla `analisis_audio` de TAXONOMY.md §12, sin tocar nada:
  1) el nombre normalizado del fichero coincide con el título de la obra
     o con el nombre de `audio_ref`;
  2) la duración difiere de `duration_ms` en <= 1,0 s (medida con ffprobe).

Entrada: una lista de rutas candidatas (una por línea) y catalog_master.json,
que solo se lee. Salida: audio_links.json en este directorio. Los audios no se
copian ni se mueven; solo se registran su ruta y su sha256.

Uso:
  python3 link_audio.py LISTA_DE_RUTAS.txt
"""
import hashlib
import json
import re
import subprocess
import sys
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
CATALOG = HERE.parent.parent / "catalog_master.json"
OUT = HERE / "audio_links.json"
TOLERANCE_S = 1.0
AUDIO_EXT = {".wav", ".mp3", ".aif", ".aiff", ".flac", ".m4a"}


def norm(s):
    # Misma normalización que select_and_classify_sample.py.
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    return " ".join(re.sub(r"[^a-z0-9]+", " ", s).split())


def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def duration_s(p):
    r = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=nw=1:nk=1", str(p)],
        capture_output=True, text=True, timeout=120)
    try:
        return float(r.stdout.strip())
    except ValueError:
        return None


MAX_TRACKS = 5
SELECTION_RULE = ("un audio por obra: primero el que coincide con audio_ref, luego WAV/AIFF, luego menor "
                  "delta; entre obras, turnos por artista principal para diversificar; máximo 5")


def select(links):
    best = {}
    for r in links:
        key = (r["match_by"] != "audio_ref",
               Path(r["path"]).suffix.lower() not in (".wav", ".aif", ".aiff"),
               r["delta_s"], r["path"])
        if r["work_id"] not in best or key < best[r["work_id"]][0]:
            best[r["work_id"]] = (key, r)
    by_artist = {}
    for wid in sorted(best):
        by_artist.setdefault(best[wid][1]["artists"][0], []).append(best[wid][1])
    chosen = []
    while len(chosen) < MAX_TRACKS and any(by_artist.values()):
        for artist in sorted(by_artist):
            if by_artist[artist] and len(chosen) < MAX_TRACKS:
                chosen.append(by_artist[artist].pop(0))
    return chosen


def main():
    paths = [Path(l.strip()) for l in open(sys.argv[1]) if l.strip()]
    paths = [p for p in paths if p.suffix.lower() in AUDIO_EXT]
    works = json.load(open(CATALOG))

    keys = {}  # nombre normalizado -> [(id, motivo)]
    for w in works:
        keys.setdefault(norm(w["title"]), []).append((w["id"], "titulo"))
        if w.get("audio_ref"):
            keys.setdefault(norm(Path(w["audio_ref"]).stem), []).append((w["id"], "audio_ref"))
    by_id = {w["id"]: w for w in works}

    candidates = []
    for p in paths:
        for wid, why in keys.get(norm(p.stem), []):
            candidates.append((wid, why, p))

    links, rejected = [], []
    for wid, why, p in candidates:
        w = by_id[wid]
        d = duration_s(p)
        exp = (w.get("duration_ms") or 0) / 1000.0
        rec = {"work_id": wid, "title": w["title"], "artists": w["artists"],
               "match_by": why, "path": str(p), "duration_s": d,
               "duration_ms_catalog": w.get("duration_ms"),
               "delta_s": None if d is None or not exp else round(abs(d - exp), 3)}
        if rec["delta_s"] is not None and rec["delta_s"] <= TOLERANCE_S:
            rec["sha256"] = sha256_file(p)
            links.append(rec)
        else:
            rejected.append(rec)

    json.dump({"rule": "TAXONOMY.md §12 analisis_audio (nombre + duración ±1,0 s)",
               "candidates_scanned": len(paths),
               "selection_rule": SELECTION_RULE,
               "selected": select(links),
               "linked": sorted(links, key=lambda r: (r["work_id"], r["path"])),
               "rejected": sorted(rejected, key=lambda r: (r["work_id"], r["path"]))},
              open(OUT, "w"), ensure_ascii=False, indent=2)
    print(f"escaneados={len(paths)} candidatos={len(candidates)} "
          f"vinculados={len(links)} rechazados={len(rejected)} obras={len({l['work_id'] for l in links})}")


if __name__ == "__main__":
    main()
