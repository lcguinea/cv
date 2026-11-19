#!/usr/bin/env python3
"""Selecciona una muestra reproducible del catálogo y la clasifica con la taxonomía v1.

Solo biblioteca estándar (más `ffprobe`, si está instalado, para leer la duración de
audios locales). Lee sin modificar catalog_master.json, internal/*.json,
classification_template.csv, vocabularies.json y js/music-data.js. Escribe
únicamente en data/music-catalog/sample_v1/:

  classification_sample_v1.xlsx          copia de trabajo de la plantilla (91 filas; solo la
                                         muestra lleva clasificación) + hojas Evidence, Sample,
                                         Vocabularies e Instrucciones
  classification_sample_v1.csv           hoja Classification en CSV (UTF-8 con BOM)
  classification_sample_v1_evidence.json selección, audios candidatos y procedencia por valor
  SAMPLE_REPORT.md                       informe legible de la muestra

Reglas de clasificación (TAXONOMY.md, sección 12):
  1. objetivo:         solo si la procedencia del campo editorial es «original» con valor.
  2. analisis_audio:   solo con audio local inequívoco (nombre + duración ±1,0 s) y un
                       método de medición validado para ese atributo.
  3. pendiente_humano: en cualquier otro caso; el campo queda vacío.
Nunca se deduce nada del título, el artista, el artwork ni el nombre del fichero.

Determinista: sin marcas de tiempo; ZIP con fecha fija. No sobrescribe una salida que
haya cambiado (por ejemplo, rellenada a mano) salvo con --force.
Uso:  python3 data/music-catalog/select_and_classify_sample.py [--force]
"""

import csv
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import unicodedata
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
sys.path.insert(0, str(HERE))
from build_catalog import REF_COLS, EDIT_COLS, TEMPLATE_HEADER, col_letter, xml_text  # noqa: E402

OUT_DIR = HERE / "sample_v1"
OUT_XLSX = OUT_DIR / "classification_sample_v1.xlsx"
OUT_CSV = OUT_DIR / "classification_sample_v1.csv"
OUT_JSON = OUT_DIR / "classification_sample_v1_evidence.json"
OUT_MD = OUT_DIR / "SAMPLE_REPORT.md"

SEED = "interactive-cv/music-catalog/sample-v1"
SAMPLE_SIZE = 14
SAMPLE_TAG = "v1"
BIG_ARTISTS = ["Ana Guinea", "Rogelio Edel", "Luis Guinea", "Patty Gleason"]
OTHER_GROUP = "(resto de artistas)"
AUDIO_EXT = {".wav", ".mp3", ".m4a", ".aif", ".aiff", ".flac", ".ogg", ".aac"}
DURATION_TOLERANCE_S = 1.0

EXTRA_COLS = [("Tempo Class", "tempo_class"), ("Sample", None)]
SHEET_HEADER = TEMPLATE_HEADER + [c for c, _ in EXTRA_COLS]
# Campos editoriales en el orden de la hoja (sin Credits ni Classifier notes)
FIELD_COLS = [(c, k) for c, k in EDIT_COLS if k] + [("Tempo Class", "tempo_class")]
FIELDS = [k for _, k in FIELD_COLS]
SELECTION_FEATURES = ["artist", "year", "release_type", "is_collaboration", "luis_credited",
                      "site_role", "audio_inventory", "pending_conflict"]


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


def rank(wid):
    return hashlib.sha256(f"{SEED}|{wid}".encode()).hexdigest()


# --------------------------------------------------------------------------
# Carga de entradas (solo lectura)
# --------------------------------------------------------------------------

def load_inputs():
    master = json.loads((HERE / "catalog_master.json").read_text(encoding="utf-8"))
    prov = json.loads((HERE / "internal" / "provenance.json").read_text(encoding="utf-8"))
    conflicts = json.loads((HERE / "internal" / "conflicts.json").read_text(encoding="utf-8"))
    vocab = json.loads((HERE / "vocabularies.json").read_text(encoding="utf-8"))
    with open(HERE / "classification_template.csv", encoding="utf-8-sig", newline="") as f:
        template = list(csv.reader(f))
    if template[0] != TEMPLATE_HEADER:
        raise SystemExit("classification_template.csv no tiene la cabecera esperada")
    return master, prov, conflicts, vocab, template


def load_site_roles(master):
    """Rol publicado en /music/ (js/music-data.js). Solo sirve para estratificar."""
    path = REPO / "js" / "music-data.js"
    text = path.read_text(encoding="utf-8")
    q = r"'((?:[^'\\]|\\.)*)'"
    pat = re.compile(r"title:\s*" + q + r",\s*artist:\s*" + q + r",\s*role:\s*" + q)
    roles = {}
    for title, artist, role in pat.findall(text):
        title, artist = title.replace("\\'", "'"), artist.replace("\\'", "'")
        hits = [w["id"] for w in master
                if norm(w["title"]) == norm(title)
                and norm(artist) in ({norm(a) for a in w["artists"]} | {norm(", ".join(w["artists"]))})]
        if len(hits) == 1:
            roles[hits[0]] = role
    return roles


def inventory_of(prov_work):
    f = prov_work["fields"].get("audio_ref", {})
    names = sorted({r.split("›")[0].split("/")[-1] for r in f.get("corroborated_by") or []})
    return names[0] if len(names) == 1 else ("sin_inventario" if not names else "+".join(names))


def features(w, prov, pending, roles):
    return {
        "artist": w["artists"][0],
        "year": w["release"]["year"],
        "release_type": w["release"]["type"],
        "is_collaboration": w["is_collaboration"],
        "luis_credited": "Luis Guinea" in w["artists"],
        "site_role": roles.get(w["id"], "sin_dato"),
        "audio_inventory": inventory_of(prov["works"][w["id"]]),
        "pending_conflict": bool(pending.get(w["id"])),
    }


# --------------------------------------------------------------------------
# Audios locales
# --------------------------------------------------------------------------

def ffprobe_duration(path):
    exe = shutil.which("ffprobe")
    if not exe:
        return None, "ffprobe no disponible"
    r = subprocess.run([exe, "-v", "error", "-show_entries", "format=duration", "-of",
                        "default=noprint_wrappers=1:nokey=1", str(path)],
                       capture_output=True, text=True, check=False)
    try:
        return float(r.stdout.strip()), None
    except ValueError:
        return None, f"ffprobe no pudo leer la duración: {r.stderr.strip()[:200]}"


def scan_local_audio(master):
    """Audios del repositorio (fuera de .git) y su vínculo con obras. No se modifican."""
    paths = []
    for root, dirs, files in os.walk(REPO):
        dirs[:] = sorted(d for d in dirs if d not in {".git", "node_modules"})
        paths += [Path(root) / f for f in files if Path(f).suffix.lower() in AUDIO_EXT]
    found = []
    for p in sorted(paths):
        rel = p.relative_to(REPO)
        stem = norm(p.stem)
        cands = []
        for w in master:
            by_title = norm(w["title"]) == stem
            by_ref = bool(w["audio_ref"]) and norm(Path(w["audio_ref"]).stem) == stem
            if by_title or by_ref:
                cands.append((w, "titulo" if by_title else "audio_ref"))
        entry = {"path": str(rel), "sha256": sha256_file(p), "matches": []}
        dur, err = ffprobe_duration(p)
        entry["duration_s"] = None if dur is None else round(dur, 3)
        if err:
            entry["probe_error"] = err
        for w, how in cands:
            expected = w["duration_ms"] / 1000 if w["duration_ms"] is not None else None
            if dur is None or expected is None:
                ok, why = False, "sin duración comparable"
            else:
                diff = abs(dur - expected)
                ok = diff <= DURATION_TOLERANCE_S
                why = (f"duración {dur:.3f} s frente a {expected:.3f} s de duration_ms "
                       f"(diferencia {diff:.3f} s; tolerancia {DURATION_TOLERANCE_S} s)")
            entry["matches"].append({"work_id": w["id"], "matched_by": how,
                                     "audio_ref": w["audio_ref"], "verified": ok, "evidence": why})
        found.append(entry)
    return found


# --------------------------------------------------------------------------
# Selección reproducible
# --------------------------------------------------------------------------

def group_of(w):
    return w["artists"][0] if w["artists"][0] in BIG_ARTISTS else OTHER_GROUP


def quotas(master, n):
    sizes = {}
    for w in master:
        sizes[group_of(w)] = sizes.get(group_of(w), 0) + 1
    exact = {g: n * s / len(master) for g, s in sizes.items()}
    q = {g: int(v) for g, v in exact.items()}
    for g in sorted(exact, key=lambda g: (-(exact[g] - q[g]), g))[: n - sum(q.values())]:
        q[g] += 1
    return sizes, q


def select_sample(master, feats, audio):
    """Cuotas proporcionales por artista principal y, dentro de cada grupo, voraz por diversidad."""
    sizes, quota = quotas(master, SAMPLE_SIZE)
    by_id = {w["id"]: w for w in master}
    chosen, reasons = [], {}
    covered = set()

    def take(wid, reason):
        chosen.append(wid)
        reasons[wid] = reason
        covered.update((k, feats[wid][k]) for k in SELECTION_FEATURES)

    forced = sorted({m["work_id"] for a in audio for m in a["matches"]})
    remaining = dict(quota)
    for wid in forced:
        take(wid, "forzada: tiene un audio local candidato (prueba la regla de audio de la sección 12)")
        remaining[group_of(by_id[wid])] -= 1
    if any(v < 0 for v in remaining.values()):
        raise SystemExit("los audios candidatos superan la cuota de su grupo; revisar el criterio")

    order = sorted(remaining, key=lambda g: (-quota[g], g))
    while any(remaining[g] > 0 for g in order):
        for g in order:
            if remaining[g] <= 0:
                continue
            pool = [w["id"] for w in master if group_of(w) == g and w["id"] not in chosen]
            best = min(pool, key=lambda wid: (-sum((k, feats[wid][k]) not in covered
                                                   for k in SELECTION_FEATURES), rank(wid)))
            new = [f"{k}={feats[best][k]}" for k in SELECTION_FEATURES if (k, feats[best][k]) not in covered]
            take(best, "diversidad: aporta " + (", ".join(new) if new else "ningún valor nuevo (desempate por hash)"))
            remaining[g] -= 1
    return chosen, reasons, sizes, quota


# --------------------------------------------------------------------------
# Clasificación
# --------------------------------------------------------------------------

def join_value(v):
    if v is None:
        return ""
    return "; ".join(v) if isinstance(v, list) else str(v)


def tempo_class_for(bpm, vocab):
    for t in vocab["fields"]["tempo_class"]["terms"]:
        if "bpm_min" in t and t["bpm_min"] <= bpm <= t["bpm_max"]:
            return t["id"]
    return None


def classify(w, prov_work, audio, vocab):
    verified = [(a, m) for a in audio for m in a["matches"] if m["work_id"] == w["id"] and m["verified"]]
    rejected = [(a, m) for a in audio for m in a["matches"] if m["work_id"] == w["id"] and not m["verified"]]
    if verified:
        audio_note = ("audio local verificado (" + ", ".join(a["path"] for a, _ in verified) +
                      "), pero no hay un método de medición validado para este atributo")
    elif rejected:
        audio_note = ("audio local candidato RECHAZADO: " +
                      "; ".join(f"{a['path']}: {m['evidence']}" for a, m in rejected))
    elif w["audio_ref"]:
        audio_note = "no hay audio local de esta obra (audio_ref solo nombra un fichero externo)"
    else:
        audio_note = "no hay audio local de esta obra ni audio_ref en las fuentes"

    out = {}
    for field in FIELDS:
        if field == "tempo_class":
            bpm_entry = out["tempo_bpm"]
            if bpm_entry["value"]:
                tc = tempo_class_for(int(bpm_entry["value"]), vocab)
                out[field] = {"value": tc, "evidence_class": bpm_entry["evidence_class"],
                              "mechanism": "derivado de tempo_bpm con los umbrales de TAXONOMY.md §7",
                              "refs": ["tempo_bpm"]}
            else:
                out[field] = {"value": "", "evidence_class": "pendiente_humano",
                              "mechanism": "sin tempo_bpm del que derivarlo; free_time solo puede fijarlo "
                                           "una persona tras escuchar",
                              "refs": ["tempo_bpm"]}
            continue
        pf = prov_work["fields"].get(f"editorial.{field}", {})
        value = join_value(w["editorial"].get(field))
        if value and pf.get("status") == "original" and pf.get("original"):
            out[field] = {"value": value, "evidence_class": "objetivo",
                          "mechanism": "valor literal de la fuente principal",
                          "refs": [o["ref"] for o in pf["original"]]}
            continue
        out[field] = {
            "value": "", "evidence_class": "pendiente_humano",
            "mechanism": "sin evidencia: " + (
                f"procedencia editorial.{field} = {pf.get('status')} ({pf.get('rule')}); ") + audio_note,
            "refs": [f"internal/provenance.json#works/{w['id']}/fields/editorial.{field}"],
        }
    return out


def review_flags(w, pending, audio, master):
    flags = []
    for c in pending.get(w["id"], []):
        flags.append(f"conflicto {c['conflict_id']} pendiente en {c['field']} ({c['type']})")
    if w["audio_ref"]:
        others = [o["id"] for o in master if o["id"] != w["id"] and o["audio_ref"] == w["audio_ref"]]
        if others:
            flags.append(f"audio_ref «{w['audio_ref']}» compartido con {', '.join(others)}")
    else:
        flags.append("sin audio_ref en las fuentes: no hay máster identificado para escuchar")
    for a in audio:
        for m in a["matches"]:
            if m["work_id"] == w["id"] and not m["verified"]:
                flags.append(f"audio local {a['path']} con el título de la obra, pero {m['evidence']}")
    return flags


# --------------------------------------------------------------------------
# Salidas
# --------------------------------------------------------------------------

INSTRUCTIONS = [
    "Copia de trabajo de la muestra v1: taxonomía editorial (borrador)",
    "",
    "Generada por data/music-catalog/select_and_classify_sample.py a partir de classification_template.csv. "
    "La plantilla base no se modifica. El script no sobrescribe este fichero si ha cambiado, salvo con --force.",
    "",
    "Classification: las mismas 91 filas y columnas A–T que la plantilla, más U «Tempo Class» (campo nuevo "
    "propuesto) y V «Sample» (v1 = obra de la muestra). Solo las filas de la muestra pueden llevar valores "
    "editoriales. Las celdas vacías de la muestra están pendientes de revisión humana.",
    "Evidence: una fila por obra de la muestra y campo, con el valor, la clase de evidencia "
    "(objetivo | analisis_audio | pendiente_humano), el mecanismo y las referencias.",
    "Sample: obras seleccionadas, criterio y rasgos de estratificación.",
    "Vocabularies: términos permitidos por campo (vocabularies.json). Energy, Vocals/Instrumental y "
    "Tempo Class tienen lista desplegable.",
    "",
    "Reglas: los valores múltiples se separan con «;». Usa el id del término, no la etiqueta. "
    "No deduzcas nada del título, el artista, el artwork ni el nombre del fichero. "
    "Consulta data/music-catalog/TAXONOMY.md.",
]


def build_rows(template, sample, cls, notes):
    rows = []
    for t in template[1:]:
        wid = t[0]
        row = list(t) + ["", ""]
        if wid in sample:
            for col, key in FIELD_COLS:
                row[SHEET_HEADER.index(col)] = cls[wid][key]["value"]
            row[SHEET_HEADER.index("Classifier notes")] = notes[wid]
            row[SHEET_HEADER.index("Sample")] = SAMPLE_TAG
        rows.append(row)
    return rows


def build_xlsx(template_xlsx, sheets):
    """sheets: [(nombre, filas, anchos, opciones)]. Reutiliza los estilos de la plantilla."""
    with zipfile.ZipFile(template_xlsx) as z:
        styles = z.read("xl/styles.xml").decode("utf-8")
    strings, index = [], {}

    def sidx(s):
        if s not in index:
            index[s] = len(strings)
            strings.append(s)
        return index[s]

    xml_sheets = []
    for name, data, widths, opt in sheets:
        out = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
               '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
               'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">',
               f'<sheetViews><sheetView workbookViewId="0">{opt.get("view", "")}</sheetView></sheetViews>',
               '<sheetFormatPr defaultRowHeight="15"/><cols>']
        out += [f'<col min="{i+1}" max="{i+1}" width="{wd}" customWidth="1"/>' for i, wd in enumerate(widths)]
        out.append("</cols><sheetData>")
        style = opt["style"]
        for r, row in enumerate(data, start=1):
            out.append(f'<row r="{r}">')
            for c, val in enumerate(row):
                ref, st = f"{col_letter(c)}{r}", style(r, c)
                out.append(f'<c r="{ref}" s="{st}"/>' if val == "" else
                           f'<c r="{ref}" s="{st}" t="s"><v>{sidx(val)}</v></c>')
            out.append("</row>")
        out.append("</sheetData>" + opt.get("tail", "") +
                   '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>'
                   "</worksheet>")
        xml_sheets.append((name, "".join(out)))

    sst = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
           f'<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="{len(strings)}" '
           f'uniqueCount="{len(strings)}">']
    for s in strings:
        sp = ' xml:space="preserve"' if s != s.strip() or "\n" in s else ""
        sst.append(f"<si><t{sp}>{xml_text(s)}</t></si>")
    sst.append("</sst>")
    n = len(xml_sheets)
    first_rows = len(sheets[0][1])
    workbook = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
                'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
                '<bookViews><workbookView activeTab="0"/></bookViews><sheets>' +
                "".join(f'<sheet name="{nm}" sheetId="{i+1}" r:id="rId{i+1}"/>' for i, (nm, _) in enumerate(xml_sheets)) +
                '</sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'
                f"{xml_sheets[0][0]}!$A$1:${col_letter(len(SHEET_HEADER) - 1)}${first_rows}</definedName>"
                "</definedNames></workbook>")
    rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    wb_rels = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
               '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
               "".join(f'<Relationship Id="rId{i+1}" Type="{rel}/worksheet" Target="worksheets/sheet{i+1}.xml"/>'
                       for i in range(n)) +
               f'<Relationship Id="rId{n+1}" Type="{rel}/styles" Target="styles.xml"/>'
               f'<Relationship Id="rId{n+2}" Type="{rel}/sharedStrings" Target="sharedStrings.xml"/>'
               "</Relationships>")
    root_rels = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                 '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                 f'<Relationship Id="rId1" Type="{rel}/officeDocument" Target="xl/workbook.xml"/>'
                 '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>'
                 f'<Relationship Id="rId3" Type="{rel}/extended-properties" Target="docProps/app.xml"/>'
                 "</Relationships>")
    ct = "application/vnd.openxmlformats-officedocument.spreadsheetml"
    content_types = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                     '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
                     '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
                     '<Default Extension="xml" ContentType="application/xml"/>'
                     f'<Override PartName="/xl/workbook.xml" ContentType="{ct}.sheet.main+xml"/>' +
                     "".join(f'<Override PartName="/xl/worksheets/sheet{i+1}.xml" ContentType="{ct}.worksheet+xml"/>'
                             for i in range(n)) +
                     f'<Override PartName="/xl/styles.xml" ContentType="{ct}.styles+xml"/>'
                     f'<Override PartName="/xl/sharedStrings.xml" ContentType="{ct}.sharedStrings+xml"/>'
                     '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>'
                     '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>'
                     "</Types>")
    core = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" '
            'xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Music catalog classification sample v1</dc:title>'
            "<dc:creator>select_and_classify_sample.py</dc:creator></cp:coreProperties>")
    app = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
           '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">'
           "<Application>select_and_classify_sample.py</Application></Properties>")
    parts = [("[Content_Types].xml", content_types), ("_rels/.rels", root_rels),
             ("docProps/core.xml", core), ("docProps/app.xml", app),
             ("xl/workbook.xml", workbook), ("xl/_rels/workbook.xml.rels", wb_rels), ("xl/styles.xml", styles)]
    parts += [(f"xl/worksheets/sheet{i+1}.xml", x) for i, (_, x) in enumerate(xml_sheets)]
    parts.append(("xl/sharedStrings.xml", "".join(sst)))
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for name, data in parts:
            info = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, data.encode("utf-8"))
    return buf.getvalue()


def data_validations(vocab, last_row):
    dv = []
    for col, field in (("Energy", "energy"), ("Vocals/Instrumental", "vocals_instrumental"),
                       ("Tempo Class", "tempo_class")):
        letter = col_letter(SHEET_HEADER.index(col))
        ids = ",".join(t["id"] for t in vocab["fields"][field]["terms"])
        dv.append(f'<dataValidation type="list" allowBlank="1" showErrorMessage="1" '
                  f'sqref="{letter}2:{letter}{last_row}"><formula1>"{ids}"</formula1></dataValidation>')
    return f'<dataValidations count="{len(dv)}">' + "".join(dv) + "</dataValidations>"


def build_csv(rows):
    buf = io.StringIO()
    wr = csv.writer(buf, lineterminator="\r\n")
    wr.writerow(SHEET_HEADER)
    wr.writerows(rows)
    return ("﻿" + buf.getvalue()).encode("utf-8")


def coverage(sample, cls):
    cov = {}
    for f in FIELDS:
        c = {"objetivo": 0, "analisis_audio": 0, "pendiente_humano": 0}
        for wid in sample:
            c[cls[wid][f]["evidence_class"]] += 1
        cov[f] = c
    return cov


def report_md(ev):
    L = ["# Muestra v1 de clasificación editorial", "",
         "Generado por `select_and_classify_sample.py`. No editar a mano: se regenera en cada ejecución.",
         "La taxonomía está en [`../TAXONOMY.md`](../TAXONOMY.md).", "",
         "## Criterio de selección", ""]
    s = ev["selection"]
    L += [f"- Semilla: `{s['seed']}`. Tamaño: {len(s['works'])} obras.",
          "- **Paso 1. Cuotas proporcionales** al número de obras de cada artista principal (primer artista), "
          f"con los cuatro artistas mayoritarios por separado y el resto agrupado; reparto por mayor resto.",
          "- **Paso 2. Obras forzadas:** toda obra con un audio local candidato entra primero, para poner a "
          "prueba la regla de audio. Cuenta dentro de la cuota de su grupo.",
          "- **Paso 3. Selección voraz por diversidad**, recorriendo los grupos por turnos. En cada turno se elige la "
          f"obra que aporta más valores nuevos de: {', '.join(s['features'])}. Los empates se resuelven con "
          "`sha256(semilla|id)`.",
          "- `site_role` es el rol publicado hoy en `js/music-data.js`. Solo se usa para estratificar: "
          "`credits` está vacío en todas las fuentes, así que el rol real no consta.", "",
          "| Grupo | Obras en catálogo | Cuota |", "|---|---|---|"]
    L += [f"| {g} | {s['group_sizes'][g]} | {s['quotas'][g]} |" for g in sorted(s["quotas"], key=lambda g: -s["quotas"][g])]
    L += ["", "## Obras seleccionadas", "",
          "| # | id | Artistas | Año | Tipo | Colab. | LG acreditado | Rol sitio | Inventario de audio | Conflicto pend. | Motivo |",
          "|---|---|---|---|---|---|---|---|---|---|---|"]
    for i, x in enumerate(s["works"], 1):
        f = x["features"]
        L.append(f"| {i} | `{x['id']}` | {', '.join(x['artists'])} | {f['year']} | {f['release_type']} | "
                 f"{'sí' if f['is_collaboration'] else 'no'} | {'sí' if f['luis_credited'] else 'no'} | "
                 f"{f['site_role']} | {f['audio_inventory']} | {'sí' if f['pending_conflict'] else 'no'} | {x['reason']} |")
    L += ["", "Diversidad lograda:", ""]
    for k in s["features"]:
        vals = sorted({str(x["features"][k]) for x in s["works"]})
        L.append(f"- `{k}`: {len(vals)} valores distintos ({', '.join(vals)})")
    L += ["", "## Cobertura por campo (muestra)", "",
          "| Campo | objetivo | analisis_audio | pendiente_humano |", "|---|---|---|---|"]
    L += [f"| `{f}` | {c['objetivo']} | {c['analisis_audio']} | {c['pendiente_humano']} |" for f, c in ev["coverage"].items()]
    L += ["", "## Audios locales encontrados en el repositorio", ""]
    if not ev["local_audio"]:
        L.append("Ninguno.")
    for a in ev["local_audio"]:
        L.append(f"- `{a['path']}`: {a['duration_s']} s, sha256 `{a['sha256'][:12]}…`")
        if not a["matches"]:
            L.append("  - No coincide por nombre con ninguna de las 91 obras publicadas.")
        for m in a["matches"]:
            L.append(f"  - Candidato para `{m['work_id']}` (por {m['matched_by']}): "
                     f"{'VERIFICADO' if m['verified'] else 'RECHAZADO'}. {m['evidence']}.")
    L += ["", "## Marcas para revisión humana", ""]
    for x in s["works"]:
        fl = ev["review_flags"][x["id"]]
        L.append(f"- `{x['id']}`: " + ("; ".join(fl) if fl else "solo los campos editoriales pendientes"))
    L.append("")
    return "\n".join(L)


def write_guarded(path, data, force):
    if path.exists() and path.read_bytes() != data and not force:
        return f"NO SOBRESCRITO (ha cambiado; usa --force): {path.relative_to(REPO)}"
    if not path.exists() or path.read_bytes() != data:
        path.write_bytes(data)
        return f"escrito: {path.relative_to(REPO)}"
    return f"sin cambios: {path.relative_to(REPO)}"


def run():
    master, prov, conflicts, vocab, template = load_inputs()
    by_id = {w["id"]: w for w in master}
    pending = {}
    for c in conflicts:
        if c["resolution"] == "pendiente_manual":
            pending.setdefault(c["work_id"], []).append(c)
    roles = load_site_roles(master)
    feats = {w["id"]: features(w, prov, pending, roles) for w in master}
    audio = scan_local_audio(master)
    sample, reasons, sizes, quota = select_sample(master, feats, audio)

    cls, notes, flags = {}, {}, {}
    for wid in sample:
        cls[wid] = classify(by_id[wid], prov["works"][wid], audio, vocab)
        flags[wid] = review_flags(by_id[wid], pending, audio, master)
        pend = [f for f in FIELDS if cls[wid][f]["evidence_class"] == "pendiente_humano"]
        notes[wid] = (f"MUESTRA {SAMPLE_TAG}. Pendiente humano ({len(pend)}/{len(FIELDS)}): {', '.join(pend)}."
                      if pend else f"MUESTRA {SAMPLE_TAG}. Clasificada.")

    evidence = {
        "generated_by": "data/music-catalog/select_and_classify_sample.py",
        "taxonomy_version": vocab["version"],
        "inputs": {name: sha256_file(HERE / name) for name in
                   ["catalog_master.json", "internal/provenance.json", "internal/conflicts.json",
                    "classification_template.csv", "classification_template.xlsx", "vocabularies.json"]},
        "selection": {
            "seed": SEED, "size": SAMPLE_SIZE, "features": SELECTION_FEATURES,
            "group_sizes": sizes, "quotas": quota,
            "works": [{"id": wid, "title": by_id[wid]["title"], "artists": by_id[wid]["artists"],
                       "group": group_of(by_id[wid]), "features": feats[wid], "reason": reasons[wid]}
                      for wid in sample],
        },
        "local_audio": audio,
        "classifications": cls,
        "review_flags": flags,
        "coverage": coverage(sample, cls),
    }
    rows = build_rows(template, set(sample), cls, notes)

    evid_rows = [["id", "field", "value", "evidence_class", "mechanism", "refs"]]
    for wid in sample:
        for f in FIELDS:
            e = cls[wid][f]
            evid_rows.append([wid, f, e["value"], e["evidence_class"], e["mechanism"], " | ".join(e["refs"])])
    sample_rows = [["order", "id", "title", "artists", "group"] + SELECTION_FEATURES + ["reason", "review_flags"]]
    for i, x in enumerate(evidence["selection"]["works"], 1):
        sample_rows.append([str(i), x["id"], x["title"], ", ".join(x["artists"]), x["group"]] +
                           [str(x["features"][k]) for k in SELECTION_FEATURES] +
                           [x["reason"], " | ".join(flags[x["id"]])])
    voc_rows = [["field", "id", "label_en", "label_es", "parent / group / rango", "definition"]]
    for field, spec in vocab["fields"].items():
        for t in spec["terms"]:
            extra = t.get("parent") or t.get("kind") or (
                f"{t['bpm_min']}–{t['bpm_max']} BPM" if "bpm_min" in t else
                (f"ordinal {t['ordinal']}" if "ordinal" in t else ""))
            voc_rows.append([field, t["id"], t["label_en"], t["label_es"], extra, t["definition"]])

    nref = len(REF_COLS)
    last = len(rows) + 1
    header_style = lambda r, c: 1 if c < nref else 2
    classification = (
        "Classification", [SHEET_HEADER] + rows,
        [34, 34, 30, 8, 16, 30, 30] + [18] * 11 + [36, 60, 18, 8],
        {"style": lambda r, c: header_style(r, c) if r == 1 else (3 if c < nref else 4),
         "view": f'<pane xSplit="{nref}" ySplit="1" topLeftCell="{col_letter(nref)}2" activePane="bottomRight" '
                 'state="frozen"/><selection pane="bottomRight" activeCell="H2" sqref="H2"/>',
         "tail": '<sheetProtection sheet="1" objects="1" scenarios="1" formatCells="0" formatColumns="0" '
                 f'formatRows="0" sort="0" autoFilter="0"/><autoFilter ref="A1:{col_letter(len(SHEET_HEADER) - 1)}{last}"/>'
                 + data_validations(vocab, last)})
    plain = lambda r, c: 1 if r == 1 else 6
    xlsx = build_xlsx(HERE / "classification_template.xlsx", [
        classification,
        ("Evidence", evid_rows, [40, 20, 20, 18, 90, 60], {"style": plain}),
        ("Sample", sample_rows, [6, 40, 30, 30, 20] + [14] * len(SELECTION_FEATURES) + [60, 80], {"style": plain}),
        ("Vocabularies", voc_rows, [20, 24, 26, 30, 24, 90], {"style": plain}),
        ("Instrucciones", [[line] for line in INSTRUCTIONS], [120], {"style": lambda r, c: 5 if r == 1 else 6}),
    ])

    OUT_DIR.mkdir(exist_ok=True)
    force = "--force" in sys.argv[1:]
    js = (json.dumps(evidence, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    msgs = [write_guarded(OUT_XLSX, xlsx, force), write_guarded(OUT_CSV, build_csv(rows), force),
            write_guarded(OUT_JSON, js, force), write_guarded(OUT_MD, report_md(evidence).encode("utf-8"), force)]
    for m in msgs:
        print(m)
    if any(m.startswith("NO SOBRESCRITO") for m in msgs):
        print("MUESTRA NO ESCRITA: hay salidas modificadas; revisa los cambios o usa --force", file=sys.stderr)
        return 1
    cov = evidence["coverage"]
    assigned = sum(c["objetivo"] + c["analisis_audio"] for c in cov.values())
    print(f"MUESTRA OK: {len(sample)} obras; {assigned} valores asignados; "
          f"{sum(c['pendiente_humano'] for c in cov.values())} campos pendientes de revisión humana")
    return 0


if __name__ == "__main__":
    sys.exit(run())
