#!/usr/bin/env python3
"""Spike Essentia · vinculación completa de 'One Page Luis Guinea/audios/'.

Retoma link_audio.py (regla TAXONOMY.md §12 analisis_audio: nombre normalizado
coincide con el título o con audio_ref, y duración difiere de duration_ms en
<= 1,0 s) pero sobre TODOS los audios de 'One Page Luis Guinea/audios/', sin
límite de pistas, y añade catalog_category a partir de la subcarpeta de primer
nivel elegida por el usuario:

  Cantautor      -> artist
  Productor      -> producer
  Instrumentales -> instrumental
  Coautorías     -> co_write

catalog_category es evidencia editorial declarada por la carpeta, no se infiere
con Essentia. No se copian, mueven ni modifican audios; solo se lee su ruta,
duración y sha256. No se toca catalog_master.json.

Uso:
  python3 link_audio_onepage.py
"""
import hashlib
import json
import re
import subprocess
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent.parent.parent
AUDIOS_ROOT = REPO / "One Page Luis Guinea" / "audios"
CATALOG = HERE.parent.parent / "catalog_master.json"
OUT = HERE / "audio_links_onepage.json"
TOLERANCE_S = 1.0
AUDIO_EXT = {".wav", ".mp3", ".aif", ".aiff", ".flac", ".m4a", ".mp4"}

FOLDER_TO_CATEGORY = {
    "cantautor": "artist",
    "productor": "producer",
    "instrumentales": "instrumental",
    "coautorías": "co_write",
    "coautorias": "co_write",
}


def norm(s):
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


def category_for(path):
    rel = path.relative_to(AUDIOS_ROOT)
    top = norm(rel.parts[0])
    return FOLDER_TO_CATEGORY.get(top)


def main():
    paths = sorted(p for p in AUDIOS_ROOT.rglob("*") if p.is_file() and p.suffix.lower() in AUDIO_EXT)
    works = json.load(open(CATALOG))

    keys = {}
    for w in works:
        keys.setdefault(norm(w["title"]), []).append((w["id"], "titulo"))
        if w.get("audio_ref"):
            keys.setdefault(norm(Path(w["audio_ref"]).stem), []).append((w["id"], "audio_ref"))
    by_id = {w["id"]: w for w in works}

    linked, ambiguous, unmatched = [], [], []
    for p in paths:
        cat = category_for(p)
        cands = keys.get(norm(p.stem), [])
        if not cands:
            unmatched.append({"path": str(p.relative_to(REPO)), "catalog_category": cat, "reason": "sin coincidencia de nombre"})
            continue
        matches = []
        for wid, why in cands:
            w = by_id[wid]
            d = duration_s(p)
            exp = (w.get("duration_ms") or 0) / 1000.0
            delta = None if d is None or not exp else round(abs(d - exp), 3)
            matches.append({"work_id": wid, "title": w["title"], "artists": w["artists"],
                             "match_by": why, "duration_s": d, "duration_ms_catalog": w.get("duration_ms"),
                             "delta_s": delta})
        ok = [m for m in matches if m["delta_s"] is not None and m["delta_s"] <= TOLERANCE_S]
        if len(ok) == 1:
            rec = ok[0]
            rec["path"] = str(p.relative_to(REPO))
            rec["catalog_category"] = cat
            rec["sha256"] = sha256_file(p)
            linked.append(rec)
        elif len(ok) > 1:
            ambiguous.append({"path": str(p.relative_to(REPO)), "catalog_category": cat,
                               "reason": f"{len(ok)} obras cumplen nombre+duración", "candidates": ok})
        else:
            unmatched.append({"path": str(p.relative_to(REPO)), "catalog_category": cat,
                               "reason": "nombre coincide pero ninguna duración cuadra (±1,0 s)",
                               "candidates": matches})

    by_cat = {}
    for r in linked:
        by_cat.setdefault(r["catalog_category"], []).append(r["work_id"])

    json.dump({
        "rule": "TAXONOMY.md §12 analisis_audio (nombre + duración ±1,0 s), aplicada sin límite de pistas",
        "audios_root": str(AUDIOS_ROOT.relative_to(REPO)),
        "scanned": len(paths),
        "linked_unambiguous": sorted(linked, key=lambda r: (r["catalog_category"] or "", r["work_id"])),
        "ambiguous": sorted(ambiguous, key=lambda r: r["path"]),
        "unmatched": sorted(unmatched, key=lambda r: r["path"]),
        "counts": {
            "scanned": len(paths),
            "linked_unambiguous": len(linked),
            "ambiguous": len(ambiguous),
            "unmatched": len(unmatched),
            "linked_by_category": {k: len(v) for k, v in sorted(by_cat.items())},
        },
    }, open(OUT, "w"), ensure_ascii=False, indent=2)

    print(f"escaneados={len(paths)} vinculados_inequivocos={len(linked)} "
          f"ambiguos={len(ambiguous)} sin_vincular={len(unmatched)}")
    for k, v in sorted(by_cat.items()):
        print(f"  {k}: {len(v)}")


if __name__ == "__main__":
    main()
