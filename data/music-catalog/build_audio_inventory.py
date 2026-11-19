#!/usr/bin/env python3
"""Inventory every recording under One Page Luis Guinea/audios and match it against the records.

Read-only over the private folder: files are only opened for reading (size, sha256, duration).
Durations come from standard-library parsers (MP3 Xing/Info/VBRI header or frame walk, MP4/M4A
`mvhd`, WAV via `wave`). When ffprobe is on PATH it is used only as an independent cross-check and
reported in its own field; it never replaces the standard-library value.

Correspondence uses existing records only: music_preview_manifest.json, human_review_decisions.json
(decisions, evidence paths, reviewed assets, relations), the Essentia link manifests, catalog_master.json
(audio_ref, duration_ms, title) and the public previews. Credits, authorship, Luis's participation and
publication status are NEVER deduced from folder or file names: the folder is reported as a literal
fact only. Title similarity is used solely to say which human-review heading of the manually reviewed
Cantautor block a file belongs to, and it is labelled as such.

Writes audio_inventory.json (machine-readable) and AUDIO_INVENTORY.md (human report).
Usage: python3 data/music-catalog/build_audio_inventory.py
"""

import hashlib
import json
import re
import shutil
import subprocess
import sys
import unicodedata
from pathlib import Path

from audio_stdlib import stdlib_duration

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
AUDIOS = REPO / "One Page Luis Guinea" / "audios"
AUDIOS_REL = "One Page Luis Guinea/audios"
MASTER = HERE / "catalog_master.json"
DECISIONS = HERE / "spikes" / "essentia" / "human_review_decisions.json"
MANIFEST = HERE / "music_preview_manifest.json"
SELECTION = HERE / "public_music_selection.json"
ONEPAGE = HERE / "spikes" / "essentia" / "audio_links_onepage.json"
LINK_FILES = [HERE / "spikes" / "essentia" / name for name in (
    "audio_links_sample15.json", "audio_links_validation3.json", "audio_links.json")]
PREVIEW_DIR = REPO / "assets" / "audio" / "previews"
MUSIC_DATA = REPO / "js" / "music-data.js"
OUT_JSON = HERE / "audio_inventory.json"
OUT_MD = HERE / "AUDIO_INVENTORY.md"

AUDIO_EXTENSIONS = {".mp3", ".m4a", ".mp4", ".wav", ".aif", ".aiff", ".flac", ".ogg", ".aac"}
DURATION_TOLERANCE_S = 1.0  # TAXONOMY.md §12

CATEGORIES = {
    "master": "Master privado: fuente autorizada de un preview publicado",
    "ya_catalogada": "Ya catalogada",
    "cover": "Cover (catalogada; los registros la identifican como cover)",
    "version": "Versión de una obra catalogada",
    "posible_duplicado": "Posible duplicado",
    "obra_nueva": "Obra nueva (revisión humana sin obra en catalog_master.json)",
    "caso_ambiguo": "Caso ambiguo",
}


def ffprobe_duration(path):
    tool = shutil.which("ffprobe")
    if not tool:
        return None
    result = subprocess.run([tool, "-v", "error", "-show_entries", "format=duration",
                             "-of", "default=nw=1:nk=1", str(path)], capture_output=True, text=True)
    try:
        return float(result.stdout.strip())
    except ValueError:
        return None


# --------------------------------------------------------------------------- helpers

def nfc(text):
    return unicodedata.normalize("NFC", text)


def fold(text):
    text = unicodedata.normalize("NFD", text or "")
    text = "".join(ch for ch in text if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z0-9]", "", text.lower())


def sha256_file(path):
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def tail(path):
    """Repo-relative tail of a manifest path (manifests may carry absolute paths)."""
    path = nfc(str(path))
    index = path.find(AUDIOS_REL)
    return path[index:] if index >= 0 else path


# --------------------------------------------------------------------------- records

def load_records():
    master = load(MASTER)
    decisions = load(DECISIONS)
    manifest = load(MANIFEST)
    selection = load(SELECTION)
    onepage = load(ONEPAGE)
    links = []
    for path in LINK_FILES:
        if path.is_file():
            data = load(path)
            for key in ("selected", "linked"):
                for item in data.get(key) or []:
                    if isinstance(item, dict) and item.get("path"):
                        links.append({**item, "_file": path.name})
    music_data = MUSIC_DATA.read_text(encoding="utf-8") if MUSIC_DATA.is_file() else ""
    return {
        "works": {work["id"]: work for work in master},
        "decisions": decisions,
        "manifest": manifest,
        "selection": [entry["review_id"] for entry in selection["entries"]],
        "onepage": onepage,
        "links": links,
        "previews": sorted(p.name for p in PREVIEW_DIR.glob("*.mp3")) if PREVIEW_DIR.is_dir() else [],
        "music_data_previews": re.findall(r"preview:'([^']+)'", music_data),
    }


def heading_title(heading):
    return heading.split(" — ")[0] if " — " in heading and not re.search(r"\(\d{4}\)$", heading) \
        else heading


def is_cover(work, decision):
    values = (decision or {}).get("values") or {}
    if str(values.get("version_type") or "").startswith("cover"):
        return "human_review_decisions values.version_type=" + values["version_type"]
    statement = ((decision or {}).get("credits_decision") or {}).get("statement") or ""
    if re.search(r"\bes un cover\b", statement):
        return "human_review_decisions credits_decision: «es un cover»"
    if work and re.search(r"\bcover\b", work.get("title", ""), re.I):
        return f"catalog_master.json title «{work['title']}»"
    return None


# --------------------------------------------------------------------------- inventory

def scan():
    entries = []
    for path in sorted(AUDIOS.rglob("*"), key=lambda p: nfc(str(p))):
        if not path.is_file() or path.name == ".DS_Store":
            continue
        relative = nfc(path.relative_to(REPO).as_posix())
        duration, method = stdlib_duration(path)
        entries.append({
            "path": relative,
            "folder": nfc(path.relative_to(AUDIOS).parts[0]),
            "subfolder": nfc("/".join(path.relative_to(AUDIOS).parts[1:-1])) or None,
            "file": nfc(path.name),
            "format": path.suffix.lower().lstrip("."),
            "is_audio": path.suffix.lower() in AUDIO_EXTENSIONS,
            "size_bytes": path.stat().st_size,
            "sha256": sha256_file(path),
            "duration_s": None if duration is None else round(duration, 3),
            "duration_method": method,
            "duration_ffprobe_s": None,
        })
    return entries


def correspond(entries, records):
    works = records["works"]
    classifications = records["decisions"]["classifications"]
    by_review = {c["review_id"]: c for c in classifications}
    relations = records["decisions"].get("relations") or []
    selection = set(records["selection"])
    manifest_entries = records["manifest"]["entries"]
    by_sha = {}
    for entry in entries:
        by_sha.setdefault(entry["sha256"], []).append(entry["path"])

    onepage_status = {}
    for item in records["onepage"].get("linked_unambiguous") or []:
        onepage_status[tail(item["path"])] = ("linked", [item["work_id"]], "nombre + duración ±1,0 s")
    for item in records["onepage"].get("ambiguous") or []:
        onepage_status[tail(item["path"])] = ("ambiguous", [c["work_id"] for c in item.get("candidates") or []],
                                              item.get("reason"))
    for item in records["onepage"].get("unmatched") or []:
        onepage_status[tail(item["path"])] = ("unmatched", [c["work_id"] for c in item.get("candidates") or []],
                                              item.get("reason"))

    for entry in entries:
        path, name = entry["path"], entry["file"]
        evidence, work_ids, review_ids = [], set(), set()

        for m in manifest_entries:
            if m.get("source") and nfc(m["source"]) == path:
                entry["preview_source_of"] = {"review_id": m["review_id"], "work_id": m["work_id"],
                                              "preview": m["preview"], "sha256_matches":
                                              m["source_sha256"] == entry["sha256"]}
                work_ids.add(m["work_id"])
                review_ids.add(m["review_id"])
                evidence.append(f"music_preview_manifest.json #{m['review_id']} source (verified, "
                                f"sha256 {'coincide' if m['source_sha256'] == entry['sha256'] else 'DIFIERE'})")
            for candidate in m.get("candidates") or []:
                if nfc(candidate.get("source", "")) == path:
                    evidence.append(f"music_preview_manifest.json #{m['review_id']} candidato rechazado: "
                                    f"{candidate.get('rejected_because')}")

        for c in classifications:
            link = c.get("catalog_link") or {}
            cited = [nfc(e.get("source", "")) for e in (link.get("evidence") or []) + (link.get("findings") or [])]
            if path in cited or (c.get("reviewed_asset") and nfc(c["reviewed_asset"]) == name):
                review_ids.add(c["review_id"])
                how = "reviewed_asset" if c.get("reviewed_asset") and nfc(c["reviewed_asset"]) == name \
                    else "ruta citada en catalog_link"
                evidence.append(f"human_review_decisions.json #{c['review_id']} ({how}, {link.get('status')})")
                if link.get("status") == "mapped":
                    work_ids.add(link["work_id"])

        for link in records["links"]:
            if link.get("sha256") == entry["sha256"] or tail(link["path"]) == path:
                basis = "sha256" if link.get("sha256") == entry["sha256"] else "ruta"
                evidence.append(f"{link['_file']}: work_id {link.get('work_id')} ({basis})")
                if link.get("work_id"):
                    work_ids.add(link["work_id"])
                    for c in classifications:
                        cl = c.get("catalog_link") or {}
                        if cl.get("work_id") == link["work_id"] and "audio_links_sample15" in (cl.get("detail") or ""):
                            review_ids.add(c["review_id"])

        status = onepage_status.get(path)
        entry["onepage_link"] = None if status is None else {"status": status[0], "work_ids": status[1],
                                                              "reason": status[2]}
        if status is None:
            evidence.append("audio_links_onepage.json: archivo no presente en ese inventario previo")
        else:
            evidence.append(f"audio_links_onepage.json: {status[0]} ({status[2]})")
            if status[0] == "linked":
                work_ids.update(status[1])

        version_relations = [r for r in relations if r.get("type") == "work_version"
                             and r.get("asset") and nfc(r["asset"]) == name]
        for r in relations:
            if r.get("asset") and (nfc(r["asset"]) == name or path.endswith("/" + nfc(r["asset"]))):
                evidence.append(f"human_review_decisions.json relación {r['relation_id']} ({r['link_status']})")

        # Heading of the manually reviewed Cantautor block, only for files with no other review link.
        if not review_ids and entry["folder"] == "Cantautor":
            hits = [c for c in classifications if (c.get("catalog_link") or {}).get("status") == "unmapped"
                    and fold(heading_title(c["heading"])) and fold(heading_title(c["heading"])) in fold(Path(name).stem)]
            if len(hits) == 1:
                review_ids.add(hits[0]["review_id"])
                evidence.append(f"human_review_decisions.json #{hits[0]['review_id']} por título del encabezado "
                                f"«{hits[0]['heading']}» (bloque Cantautor revisado manualmente; solo identifica "
                                "la clasificación, no créditos ni obra de catálogo)")

        stem = fold(Path(name).stem)
        audio_ref_hits = [w["id"] for w in works.values() if w.get("audio_ref") and fold(Path(w["audio_ref"]).stem) == stem]
        duration_hits = []
        if entry["duration_s"] is not None:
            for w in works.values():
                if isinstance(w.get("duration_ms"), int) and abs(w["duration_ms"] / 1000 - entry["duration_s"]) <= DURATION_TOLERANCE_S:
                    duration_hits.append({"work_id": w["id"], "delta_s": round(abs(w["duration_ms"] / 1000 - entry["duration_s"]), 3)})
        entry["audio_ref_matches"] = audio_ref_hits
        entry["duration_matches"] = duration_hits
        # TAXONOMY.md §12 rule (normalised title + duration ±1.0 s), only as a proposal for files
        # that no record links yet; it never sets the category or publication by itself.
        entry["proposed_correspondences"] = [
            h for h in duration_hits
            if not work_ids and fold(works[h["work_id"]].get("title", "")) and
            fold(works[h["work_id"]]["title"]) in stem
        ]
        for work_id in audio_ref_hits:
            evidence.append(f"catalog_master.json audio_ref de {work_id} con el mismo nombre base (otro formato)")

        entry["review_ids"] = sorted(review_ids)
        entry["work_ids"] = sorted(work_ids)
        entry["evidence"] = evidence
        entry["sha256_duplicates"] = [p for p in by_sha[entry["sha256"]] if p != path]

        decisions = [by_review[r] for r in entry["review_ids"]]
        mapped = [d for d in decisions if (d.get("catalog_link") or {}).get("status") == "mapped"]
        unmapped = [d for d in decisions if (d.get("catalog_link") or {}).get("status") == "unmapped"]
        work = works.get(entry["work_ids"][0]) if len(entry["work_ids"]) == 1 else None
        cover = is_cover(work, mapped[0] if mapped else None)
        entry["cover_evidence"] = cover

        notes = []
        if entry.get("preview_source_of"):
            category = "master"
        elif version_relations:
            category = "version"
            notes.append(version_relations[0]["statement"])
        elif entry["sha256_duplicates"]:
            category = "posible_duplicado"
            notes.append("mismo sha256 que " + ", ".join(entry["sha256_duplicates"]))
        elif status and status[0] == "ambiguous":
            category = "posible_duplicado"
            notes.append(f"el audio cumple nombre+duración con {len(status[1])} registros del catálogo "
                         f"({', '.join(status[1])}): posible registro duplicado en catalog_master.json")
        elif len(entry["work_ids"]) == 1 and (mapped or (status and status[0] == "linked")):
            category = "cover" if cover else "ya_catalogada"
        elif unmapped and not any((d.get("catalog_link") or {}).get("candidates") for d in unmapped):
            category = "obra_nueva"
        else:
            category = "caso_ambiguo"
        if len(entry["work_ids"]) > 1:
            notes.append("los registros vinculan el archivo a más de una obra: " + ", ".join(entry["work_ids"]))
        if unmapped:
            notes.append((unmapped[0].get("catalog_link") or {}).get("detail", ""))
        if category == "caso_ambiguo" and not entry["review_ids"] and not entry["work_ids"]:
            if audio_ref_hits:
                deltas = [h for h in duration_hits if h["work_id"] in audio_ref_hits]
                notes.append("el nombre base coincide con el audio_ref de " + ", ".join(audio_ref_hits)
                             + ("; la duración también cuadra (±1,0 s)" if deltas else
                                "; la duración NO cuadra (±1,0 s): no se afirma identidad"))
            else:
                notes.append("sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas")
        if entry["proposed_correspondences"]:
            notes.append("correspondencia nueva PROPUESTA por la regla de TAXONOMY.md §12 (título normalizado + "
                         "duración ±1,0 s) con " + ", ".join(f"{h['work_id']} Δ{h['delta_s']} s"
                                                            for h in entry["proposed_correspondences"])
                         + "; ningún registro la confirma y la participación de Luis no consta: "
                           "requiere confirmación humana")
        elif duration_hits and category in ("caso_ambiguo", "obra_nueva"):
            notes.append("coincidencia solo de duración (no prueba identidad): "
                         + ", ".join(f"{h['work_id']} Δ{h['delta_s']} s" for h in duration_hits))
        entry["category"] = category
        entry["notes"] = [n for n in notes if n]

        published = bool(entry.get("preview_source_of")) and entry["preview_source_of"]["review_id"] in selection
        entry["public_status"] = "fuente privada de preview publicado" if published else "no publicado"
        entry["requires_human_decision"] = category in ("obra_nueva", "caso_ambiguo", "posible_duplicado")
    return entries


def attach_ffprobe(entries):
    available = bool(shutil.which("ffprobe"))
    for entry in entries:
        if available and entry["is_audio"]:
            entry["duration_ffprobe_s"] = ffprobe_duration(REPO / entry["path"])
    return available


# --------------------------------------------------------------------------- outputs

def fmt_size(size):
    return f"{size / 1_000_000:.2f} MB"


def fmt_duration(entry):
    if entry["duration_s"] is None:
        return "no disponible (stdlib)"
    minutes, seconds = divmod(entry["duration_s"], 60)
    return f"{int(minutes)}:{seconds:06.3f}"


def write_markdown(entries, records, ffprobe_available):
    counts = {}
    for entry in entries:
        counts[entry["category"]] = counts.get(entry["category"], 0) + 1
    selection = records["selection"]
    manifest = {m["review_id"]: m for m in records["manifest"]["entries"]}
    lines = [
        "# Inventario de audios — `One Page Luis Guinea/audios`",
        "",
        "Generado por `data/music-catalog/build_audio_inventory.py` (solo lectura sobre la carpeta privada; "
        "versión legible por máquina: `audio_inventory.json`). No editar a mano: regenerar.",
        "",
        "Reglas aplicadas:",
        "",
        "- Solo cuentan los registros existentes (`music_preview_manifest.json`, `human_review_decisions.json`, "
        "`audio_links_*.json`, `catalog_master.json`, previews públicos) y la clasificación humana.",
        "- No se deducen créditos, autoría, participación de Luis ni estado de publicación a partir de nombres "
        "de carpeta o de archivo. La carpeta se muestra como dato literal.",
        "- La duración sale de lectores de la biblioteca estándar (cabecera Xing/Info/VBRI o recorrido de frames "
        "en MP3, átomo `mvhd` en M4A/MP4). " + ("ffprobe está disponible y se muestra solo como contraste."
                                                if ffprobe_available else "ffprobe no está disponible: sin contraste."),
        "- Las coincidencias solo de duración o de nombre no prueban identidad.",
        "",
        "## Resumen",
        "",
        f"- Archivos de audio: **{sum(1 for e in entries if e['is_audio'])}** "
        f"({', '.join(f'{n} {fmt}' for fmt, n in sorted(_count(entries, 'format').items()))}); "
        f"tamaño total {fmt_size(sum(e['size_bytes'] for e in entries))}.",
        f"- Duración obtenida con la biblioteca estándar: {sum(1 for e in entries if e['duration_s'] is not None)} "
        f"de {len(entries)}.",
        f"- Carpetas: {', '.join(f'{k} ({v})' for k, v in sorted(_count(entries, 'folder').items()))}.",
        "",
        "| Categoría | Archivos |",
        "|---|---|",
    ]
    for key, label in CATEGORIES.items():
        lines.append(f"| {label} | {counts.get(key, 0)} |")
    lines += ["", "## Inventario completo", "",
              "| # | Ruta relativa (bajo `audios/`) | Formato | Tamaño | Duración (stdlib) | ffprobe | Categoría | "
              "Correspondencia | sha256 (12) |",
              "|---|---|---|---|---|---|---|---|---|"]
    for index, entry in enumerate(entries, start=1):
        rel = entry["path"][len(AUDIOS_REL) + 1:]
        corr = ", ".join(entry["work_ids"]) or "—"
        if entry["review_ids"]:
            corr += " · revisión " + ", ".join("#" + r for r in entry["review_ids"])
        probe = "—" if entry["duration_ffprobe_s"] is None else f"{entry['duration_ffprobe_s']:.3f} s"
        lines.append(f"| {index} | `{rel}` | {entry['format']} | {fmt_size(entry['size_bytes'])} | "
                     f"{fmt_duration(entry)} | {probe} | {CATEGORIES[entry['category']]} | {corr} | "
                     f"`{entry['sha256'][:12]}` |")

    lines += ["", "## Detalle por categoría", ""]
    for key, label in CATEGORIES.items():
        group = [e for e in entries if e["category"] == key]
        if not group:
            continue
        lines += [f"### {label} ({len(group)})", ""]
        for entry in group:
            lines.append(f"- `{entry['path'][len(AUDIOS_REL) + 1:]}`")
            if entry.get("preview_source_of"):
                p = entry["preview_source_of"]
                lines.append(f"  - preview `{p['preview']}` de `{p['work_id']}` (#{p['review_id']}); sha256 "
                             f"{'coincide con el manifiesto' if p['sha256_matches'] else 'DIFIERE del manifiesto'}")
            if entry["cover_evidence"]:
                lines.append(f"  - cover según {entry['cover_evidence']}")
            for item in entry["evidence"]:
                lines.append(f"  - {item}")
            for note in entry["notes"]:
                lines.append(f"  - nota: {note}")
        lines.append("")

    lines += ["## Comparación con previews y catálogo público", ""]
    lines.append(f"- Previews en `assets/audio/previews/`: {len(records['previews'])}; nombres publicados en "
                 f"`js/music-data.js`: {len(records['music_data_previews'])}.")
    for review_id in selection:
        m = manifest.get(review_id) or {}
        source = m.get("source")
        found = any(e["path"] == nfc(source) for e in entries) if source else False
        lines.append(f"- #{review_id} `{m.get('work_id')}`: manifiesto `{m.get('status')}`"
                     + (f", fuente {'presente' if found else 'AUSENTE'} en audios/" if source else
                        ", sin fuente autorizada en audios/"))
    previous = {tail(i["path"]) for k in ("linked_unambiguous", "ambiguous", "unmatched")
                for i in records["onepage"].get(k) or []}
    current = {e["path"] for e in entries}
    lines += ["", "Diferencias con el inventario previo `audio_links_onepage.json` "
              f"({records['onepage'].get('counts', {}).get('scanned')} archivos escaneados entonces):", ""]
    for path in sorted(previous - current):
        lines.append(f"- ya no está en `audios/`: `{path[len(AUDIOS_REL) + 1:]}`")
    for path in sorted(current - previous):
        lines.append(f"- nuevo respecto a ese inventario: `{path[len(AUDIOS_REL) + 1:]}`")

    lines += ["", "## Correspondencias nuevas", "",
              "Respecto a `audio_links_onepage.json` (vinculador automático previo), estos archivos quedan ahora "
              "vinculados por registros existentes (decisión humana o manifiesto de previews):", ""]
    for entry in entries:
        previous_link = entry["onepage_link"]
        if entry["work_ids"] and (previous_link is None or previous_link["status"] != "linked"):
            lines.append(f"- `{entry['path'][len(AUDIOS_REL) + 1:]}` → {', '.join(entry['work_ids'])} "
                         f"(revisión {', '.join('#' + r for r in entry['review_ids']) or '—'}; antes: "
                         f"{previous_link['status'] if previous_link else 'no inventariado'})")
    lines += ["", "Archivo ↔ clasificación humana sin obra de catálogo (por título del encabezado del bloque "
              "Cantautor revisado; no establece obra ni créditos):", ""]
    for entry in entries:
        if entry["category"] == "obra_nueva":
            lines.append(f"- `{entry['path'][len(AUDIOS_REL) + 1:]}` → revisión "
                         f"{', '.join('#' + r for r in entry['review_ids'])}")
    lines += ["", "Propuestas por la regla de TAXONOMY.md §12 (título normalizado + duración ±1,0 s), "
              "pendientes de confirmación humana:", ""]
    proposals = [e for e in entries if e["proposed_correspondences"]]
    for entry in proposals:
        lines.append(f"- `{entry['path'][len(AUDIOS_REL) + 1:]}` → "
                     + ", ".join(f"{h['work_id']} (Δ {h['delta_s']} s)" for h in entry["proposed_correspondences"]))
    if not proposals:
        lines.append("- ninguna")

    lines += ["", "## Requiere decisión humana", "",
              "Casos cuya identidad o participación de Luis no está determinada por los registros. "
              "No se publican.", ""]
    for entry in entries:
        if entry["requires_human_decision"]:
            reason = "; ".join(entry["notes"]) if entry["notes"] else "sin registro"
            lines.append(f"- `{entry['path'][len(AUDIOS_REL) + 1:]}` — {CATEGORIES[entry['category']]}: {reason}")
    lines += ["", "### Identidad resuelta, publicación no autorizada", "",
              "La obra está identificada por decisión humana o evidencia objetiva, pero no figura en "
              "`public_music_selection.json` ni tiene preview autorizado. Publicarla exige una decisión humana "
              "de selección y de fuente del preview (la clasificación humana no autoriza publicar audios).", ""]
    for entry in entries:
        if entry["category"] in ("ya_catalogada", "cover", "version"):
            lines.append(f"- `{entry['path'][len(AUDIOS_REL) + 1:]}` → {', '.join(entry['work_ids'])} "
                         f"({CATEGORIES[entry['category']]})")
    lines.append("")
    OUT_MD.write_text("\n".join(lines), encoding="utf-8")


def _count(entries, key):
    counts = {}
    for entry in entries:
        counts[entry[key]] = counts.get(entry[key], 0) + 1
    return counts


def main():
    if not AUDIOS.is_dir():
        print(f"AUDIO INVENTORY FAILED: {AUDIOS_REL} not found", file=sys.stderr)
        return 1
    records = load_records()
    entries = scan()
    ffprobe_available = attach_ffprobe(entries)
    correspond(entries, records)
    payload = {
        "schema": "audio-inventory-v1",
        "generated_by": "data/music-catalog/build_audio_inventory.py",
        "audios_root": AUDIOS_REL,
        "duration_tolerance_s": DURATION_TOLERANCE_S,
        "ffprobe_cross_check": ffprobe_available,
        "categories": CATEGORIES,
        "counts": dict(sorted(_count(entries, "category").items())),
        "entries": entries,
    }
    OUT_JSON.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    write_markdown(entries, records, ffprobe_available)
    print(f"AUDIO INVENTORY OK: {len(entries)} files -> {OUT_JSON.name}, {OUT_MD.name} "
          f"({', '.join(f'{k} {v}' for k, v in payload['counts'].items())})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
