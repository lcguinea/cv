#!/usr/bin/env python3
"""Verificación en solo lectura del catálogo maestro generado por build_catalog.py.

Solo biblioteca estándar y sin importar build_catalog.py: el lector de XLSX y las
correspondencias se reimplementan aquí para que la comprobación sea independiente.
No escribe ningún archivo salvo, con --report, internal/verification_report.txt.

Uso:  python3 data/music-catalog/verify_catalog.py [--report]
Éxito: una línea «VERIFICACION OK: 91 obras …» seguida de la cobertura por campo.
--report: escribe en internal/verification_report.txt exactamente la misma salida que
imprime, tanto si pasa (empieza por «VERIFICACION OK») como si falla (lista de errores).
"""

import contextlib
import csv
import io
import json
import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
PRIMARY_FILE = REPO / "One Page Luis Guinea" / "catalogo_sin_duplicados_con_isrc_prioridad.xlsx"
PRIMARY_SHEET = "Released"
MASTER = HERE / "catalog_master.json"
PROV = HERE / "internal" / "provenance.json"
CONFLICTS = HERE / "internal" / "conflicts.csv"
CONFLICTS_JSON = HERE / "internal" / "conflicts.json"
REPORT = HERE / "internal" / "verification_report.txt"
TEMPLATE_CSV = HERE / "classification_template.csv"
TEMPLATE_XLSX = HERE / "classification_template.xlsx"

EXPECTED = 91
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
RNS = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
ISRC_RE = re.compile(r"^[A-Z0-9]{12}$")
AUDIO_EXT = {".mp3", ".wav", ".m4a", ".aif", ".aiff", ".flac", ".ogg", ".oga", ".aac", ".wma", ".opus", ".alac", ".mp4"}
FORBIDDEN_KEY = re.compile(r"note|conflict|provenance|review|internal|comment", re.I)
STATUSES = {"original", "consolidado", "pendiente_revision"}
MULTI = ["genre", "subgenre", "mood", "emotion", "vocal_type", "language", "theme", "use_scene"]
SINGLE = ["energy", "tempo_bpm", "vocals_instrumental"]
EDITORIAL_COLS = {"Primary Genre": "genre", "Subgenres": "subgenre", "Secondary Mood": "mood", "BPM": "tempo_bpm",
                  "Vocal Type": "vocal_type", "Languages": "language", "Theme": "theme",
                  "Suggested Scene / Use": "use_scene"}


def get(w, path):
    node = w
    for part in path.split("."):
        node = node.get(part) if isinstance(node, dict) else None
    return node


def basename(p):
    return p.replace("\\", "/").rsplit("/", 1)[-1]


# columna de la fuente principal -> (campo, función que da la representación esperada en la maestra)
COLUMN_CHECKS = {
    "Track Name": ("title", lambda w: w["title"]),
    "Artists": ("artists", lambda w: ", ".join(w["artists"]) if w["artists"] else None),
    "Album": ("release.album", lambda w: w["release"]["album"]),
    "Release Date": ("release.date", lambda w: w["release"]["date"]),
    "Album Type": ("release.type", lambda w: w["release"]["type"]),
    "Release Type": ("release.type", lambda w: w["release"]["type"]),
    "Release Year": ("release.year", lambda w: None if w["release"]["year"] is None else str(w["release"]["year"])),
    "Track Number": ("release.track_number", lambda w: None if w["release"]["track_number"] is None else str(w["release"]["track_number"])),
    "Disc Number": ("release.disc_number", lambda w: None if w["release"]["disc_number"] is None else str(w["release"]["disc_number"])),
    "Duration (ms)": ("duration_ms", lambda w: None if w["duration_ms"] is None else str(w["duration_ms"])),
    "Explicit": ("explicit", lambda w: None if w["explicit"] is None else ("1" if w["explicit"] else "0")),
    "Es colaboración": ("is_collaboration", lambda w: None if w["is_collaboration"] is None else ("1" if w["is_collaboration"] else "0")),
    "ISRC": ("isrc", lambda w: w["isrc"]),
    "Spotify URL": ("spotify.url", lambda w: w["spotify"]["url"]),
    "Apple Music URL": ("apple_music.url", lambda w: w["apple_music"]["url"]),
}
BASENAME_CHECKS = {
    "Artwork (URL or filename)": ("artwork.file", lambda w: w["artwork"]["file"]),
    "Audio File (URL or filename)": ("audio_ref", lambda w: w["audio_ref"]),
}
OBJECTIVE_FIELDS = ["title", "artists", "credits", "release.album", "release.date", "release.year", "release.type",
                    "release.track_number", "release.disc_number", "release.status", "duration_ms", "explicit",
                    "is_collaboration", "isrc", "spotify.track_id", "spotify.url", "apple_music.url",
                    "apple_music.track_id", "apple_music.collection_id", "apple_music.storefront",
                    "artwork.file", "artwork.web_file", "audio_ref"]


def col_index(ref):
    n = 0
    for ch in re.match(r"[A-Z]+", ref).group():
        n = n * 26 + ord(ch) - 64
    return n - 1


def read_sheet(path, sheet_name=None, index=0):
    with zipfile.ZipFile(path) as z:
        shared = []
        if "xl/sharedStrings.xml" in z.namelist():
            for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall(NS + "si"):
                shared.append("".join(t.text or "" for t in si.iter(NS + "t")))
        wb = ET.fromstring(z.read("xl/workbook.xml"))
        targets = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
        sheets = list(wb.find(NS + "sheets"))
        sh = next(s for s in sheets if s.get("name") == sheet_name) if sheet_name else sheets[index]
        target = targets[sh.get(RNS + "id")].lstrip("/")
        target = target if target.startswith("xl/") else "xl/" + target
        grid = {}
        for row in ET.fromstring(z.read(target)).iter(NS + "row"):
            cells = {}
            for c in row.findall(NS + "c"):
                v = c.find(NS + "v")
                if c.get("t") == "s" and v is not None:
                    cells[col_index(c.get("r"))] = shared[int(v.text)]
                elif c.get("t") == "inlineStr":
                    cells[col_index(c.get("r"))] = "".join(t.text or "" for t in c.iter(NS + "t"))
                elif v is not None:
                    cells[col_index(c.get("r"))] = v.text or ""
            grid[int(row.get("r"))] = cells
    headers = grid.get(1, {})
    rows = []
    for rn in sorted(grid):
        if rn == 1:
            continue
        rec = {headers[i]: v for i, v in grid[rn].items() if i in headers}
        if any(v.strip() for v in rec.values()):
            rows.append((rn, rec))
    return [headers[i] for i in sorted(headers)], rows


def main():
    errors, warnings = [], []
    try:
        works = json.loads(MASTER.read_text(encoding="utf-8"))
        prov = json.loads(PROV.read_text(encoding="utf-8"))
        with CONFLICTS.open(encoding="utf-8", newline="") as f:
            conflicts = list(csv.DictReader(f))
    except (OSError, ValueError) as e:
        print(f"ERROR: no se pueden leer las salidas: {e}")
        return 1

    # 1. número de obras e id únicos
    if not isinstance(works, list) or len(works) != EXPECTED:
        errors.append(f"catalog_master.json tiene {len(works) if isinstance(works, list) else '?'} obras, no {EXPECTED}")
    ids = [w.get("id") for w in works]
    if len(set(ids)) != len(ids) or not all(ids):
        errors.append("hay id vacíos o repetidos")
    if ids != sorted(ids):
        errors.append("las obras no están en orden estable por id")
    by_id = {w["id"]: w for w in works}
    conflict_keys = {(c["work_id"], c["field"]) for c in conflicts}
    conflict_ids = {c["conflict_id"] for c in conflicts}
    for c in conflicts:
        if c["work_id"] not in by_id:
            errors.append(f"conflicts.csv {c['conflict_id']}: obra desconocida {c['work_id']}")
        if c["resolution"] not in ("resuelto_auto", "resuelto_humano", "pendiente_manual"):
            errors.append(f"conflicts.csv {c['conflict_id']}: resolución no válida {c['resolution']!r}")
    # conflicts.json debe tener el mismo contenido que conflicts.csv (valores JSON ya decodificados)
    try:
        as_csv = [dict(c, public_value=json.loads(c["public_value"]) if c["public_value"] else None,
                       values=json.loads(c["values"])) for c in conflicts]
        if json.loads(CONFLICTS_JSON.read_text(encoding="utf-8")) != as_csv:
            errors.append("conflicts.json no tiene el mismo contenido que conflicts.csv")
    except (OSError, ValueError) as e:
        errors.append(f"no se puede leer o comparar conflicts.json: {e}")

    # 2. unicidad de identificadores y formato ISRC
    for field in ("isrc", "spotify.track_id", "apple_music.url"):
        seen = {}
        for w in works:
            v = get(w, field)
            if v:
                seen.setdefault(v, []).append(w["id"])
        for v, owners in seen.items():
            if len(owners) > 1:
                errors.append(f"{field} repetido: {v} en {', '.join(owners)}")
    for w in works:
        if w["isrc"] and not ISRC_RE.match(w["isrc"]):
            msg = f"ISRC con formato no válido (no se corrige): {w['id']} = {w['isrc']!r}"
            (warnings if (w["id"], "isrc") in conflict_keys else errors).append(msg)
        if w["spotify"]["url"] and not w["spotify"]["url"].endswith("/track/" + (w["spotify"]["track_id"] or "")):
            errors.append(f"{w['id']}: spotify.track_id no coincide con la URL")

    # 3. procedencia: cada obra y cada campo objetivo con valor
    pw = prov.get("works", {})
    if set(pw) != set(ids):
        errors.append("provenance.json no cubre exactamente las obras de la maestra")
    for w in works:
        fields = pw.get(w["id"], {}).get("fields", {})
        for f in OBJECTIVE_FIELDS:
            v = get(w, f)
            if v in (None, [], ""):
                continue
            p = fields.get(f)
            if not p:
                errors.append(f"{w['id']}: {f} tiene valor pero no tiene procedencia")
            elif p.get("status") not in STATUSES:
                errors.append(f"{w['id']}: {f} con estado de procedencia no válido {p.get('status')!r}")
            elif p.get("value") != v:
                errors.append(f"{w['id']}: {f} difiere entre la maestra y la procedencia")
            elif not p.get("original") and not p.get("rule"):
                errors.append(f"{w['id']}: {f} sin referencia de origen ni regla")
        for f, p in fields.items():
            for cid in p.get("conflicts", []):
                if cid not in conflict_ids:
                    errors.append(f"{w['id']}: {f} cita el conflicto inexistente {cid}")
            if p.get("status") == "pendiente_revision" and p.get("conflicts") is None and not f.startswith("editorial."):
                errors.append(f"{w['id']}: {f} pendiente_revision sin conflicto registrado")

    # 4. ninguna pérdida de metadata objetiva de la fuente principal
    try:
        headers, rows = read_sheet(PRIMARY_FILE, PRIMARY_SHEET)
    except (OSError, KeyError, StopIteration, zipfile.BadZipFile) as e:
        errors.append(f"no se puede leer la fuente principal: {e}")
        rows = []
    if rows and len(rows) != EXPECTED:
        errors.append(f"la fuente principal tiene {len(rows)} filas de datos, no {EXPECTED}")
    by_sid = {w["spotify"]["track_id"]: w for w in works}
    checked = 0
    for rn, rec in rows:
        m = re.search(r"/track/([A-Za-z0-9]+)", rec.get("Spotify URL", ""))
        w = by_sid.get(m.group(1)) if m else None
        if w is None:
            errors.append(f"fila {rn} de la fuente principal sin obra en la maestra")
            continue
        fields = pw[w["id"]]["fields"]
        for col, raw in rec.items():
            raw = raw.strip()
            if not raw:
                continue
            checked += 1
            if col in COLUMN_CHECKS:
                field, rep = COLUMN_CHECKS[col]
                ok = rep(w) == raw
            elif col in BASENAME_CHECKS:
                field, rep = BASENAME_CHECKS[col]
                ok = bool(rep(w)) and basename(rep(w)) == basename(raw)
            elif col in EDITORIAL_COLS:
                field = "editorial." + EDITORIAL_COLS[col]
                v = get(w, field)
                ok = raw in v if isinstance(v, list) else (v is not None and str(v) == raw)
            elif col == "Popularity":
                vals = [e["value"] for e in pw[w["id"]].get("internal_only", {}).get("popularity", [])]
                if raw not in vals:
                    errors.append(f"{w['id']}: Popularity {raw!r} no está conservada en la procedencia")
                continue
            else:
                field = "editorial.mood" if col == "Mood / Emotion" else f"source:{col}"
                ok = False
            if ok:
                continue
            if (w["id"], field) in conflict_keys:
                continue
            original = [o.get("value") for o in fields.get(field, {}).get("original", [])]
            errors.append(f"{w['id']}: valor de «{col}» ({raw!r}) no está en la maestra ni en conflictos"
                          + (" (sí en procedencia)" if raw in original else ""))

    # 5. campos editoriales vacíos salvo respaldo explícito
    for w in works:
        ed = w.get("editorial", {})
        if sorted(ed) != sorted(MULTI + SINGLE):
            errors.append(f"{w['id']}: bloque editorial con campos inesperados")
        for k in MULTI:
            if not isinstance(ed.get(k), list):
                errors.append(f"{w['id']}: editorial.{k} debe ser una lista")
        for k, v in ed.items():
            if v in (None, []):
                continue
            p = pw[w["id"]]["fields"].get(f"editorial.{k}", {})
            if p.get("status") != "original" or not p.get("original") or p.get("value") != v:
                errors.append(f"{w['id']}: editorial.{k} tiene valor sin respaldo explícito en una fuente")
        for k in ("artists", "credits"):
            if not isinstance(w.get(k), list):
                errors.append(f"{w['id']}: {k} debe ser una lista")
        for c in w.get("credits", []):
            if set(c) != {"name", "roles"} or not isinstance(c["roles"], list):
                errors.append(f"{w['id']}: crédito mal formado {c}")

    # 6. sin claves internas en los datos públicos
    def walk(node, path):
        if isinstance(node, dict):
            for k, v in node.items():
                if FORBIDDEN_KEY.search(k):
                    errors.append(f"clave interna en catalog_master.json: {path}{k}")
                walk(v, f"{path}{k}.")
        elif isinstance(node, list):
            for item in node:
                walk(item, path)
    walk(works, "")

    # 7. sin archivos de audio en data/music-catalog
    for p in sorted(HERE.rglob("*")):
        if p.is_file() and p.suffix.lower() in AUDIO_EXT:
            errors.append(f"archivo de audio dentro de data/music-catalog: {p.relative_to(HERE)}")

    # 8. referencias de artwork existentes y plantilla coherente
    for w in works:
        for f in ("file", "web_file"):
            ref = w["artwork"][f]
            if ref and not (REPO / ref).is_file():
                errors.append(f"{w['id']}: artwork.{f} no existe: {ref}")
    try:
        t_rows = list(csv.reader(io.StringIO(TEMPLATE_CSV.read_text(encoding="utf-8-sig"))))
        x_headers, x_rows = read_sheet(TEMPLATE_XLSX, index=0)
        if [r[0] for r in t_rows[1:]] != ids:
            errors.append("classification_template.csv: los id no coinciden con la maestra (una fila por obra)")
        if [r.get("id") for _, r in x_rows] != ids:
            errors.append("classification_template.xlsx: los id no coinciden con la maestra (una fila por obra)")
        if t_rows and t_rows[0] != x_headers:
            errors.append("las cabeceras de la plantilla CSV y XLSX difieren")
    except (OSError, StopIteration, zipfile.BadZipFile, KeyError) as e:
        errors.append(f"no se puede leer la plantilla: {e}")

    if errors:
        print(f"VERIFICACION FALLIDA: {len(errors)} errores")
        for e in errors:
            print(f"  - {e}")
        return 1

    n = len(works)
    print(f"VERIFICACION OK: {n} obras, id únicos, ISRC/Spotify ID/Apple Music URL únicos, "
          f"{checked} celdas de la fuente principal comprobadas sin pérdida, "
          f"{len(conflicts)} conflictos ({sum(c['resolution'] == 'pendiente_manual' for c in conflicts)} pendientes)")
    for wmsg in warnings:
        print(f"AVISO: {wmsg}")
    print("Cobertura por campo (obras con valor / total):")
    for f in OBJECTIVE_FIELDS + [f"editorial.{k}" for k in MULTI + SINGLE]:
        have = sum(1 for w in works if get(w, f) not in (None, [], ""))
        print(f"  {f:28s} {have:3d}/{n}")
    return 0


def run(argv):
    if "--report" not in argv:
        return main()
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        code = main()
    sys.stdout.write(buf.getvalue())
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(buf.getvalue(), encoding="utf-8")
    return code


if __name__ == "__main__":
    sys.exit(run(sys.argv[1:]))
