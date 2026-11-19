#!/usr/bin/env python3
"""Verifica en solo lectura la taxonomía v1 y la muestra clasificada (sample_v1/).

Comprueba:
  1. vocabularies.json: ids únicos, padres de subgénero válidos, escala de Energy 1..5,
     rangos de tempo contiguos y sin solapes, ningún término repetido entre Mood, Emotion,
     Theme y Use/Scene.
  2. TAXONOMY.md y vocabularies.json declaran exactamente los mismos ids por campo.
  3. XLSX y CSV de trabajo: misma cabecera (plantilla + Tempo Class + Sample), 91 filas,
     mismos ids y mismo orden que la plantilla, columnas A–G idénticas a la plantilla, y
     el mismo contenido en la hoja Classification del XLSX que en el CSV.
  4. Muestra: entre 12 y 15 obras, ids existentes y únicos, marcadas en la columna Sample,
     y reproducible (la selección recalculada coincide).
  5. Solo las filas de la muestra tienen valores editoriales o notas.
  6. Cada valor respeta el vocabulario, la cardinalidad y las reglas cruzadas.
  7. Evidencia: una entrada por obra y campo; la clase de evidencia es coherente con el valor.
  8. Plantilla base y maestra intactas: sha256 igual al de build_manifest.json y bloque
     editorial vacío en catalog_master.json.
  9. Ningún audio dentro de data/music-catalog/.

Uso:  python3 data/music-catalog/verify_classification.py [--sample-dir DIR]
"""

import csv
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import select_and_classify_sample as sc  # noqa: E402

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
RNS = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
EXCLUSIVE = [("mood", "dark", "bright"), ("mood", "calm", "tense"), ("emotion", "joy", "sorrow")]
EVIDENCE_USED = {"objetivo", "analisis_audio", "pendiente_humano"}


def sha(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def col_index(ref):
    letters = re.match(r"[A-Z]+", ref).group(0)
    n = 0
    for ch in letters:
        n = n * 26 + ord(ch) - 64
    return n - 1


def read_xlsx(path):
    with zipfile.ZipFile(path) as z:
        sst = []
        if "xl/sharedStrings.xml" in z.namelist():
            for si in ET.fromstring(z.read("xl/sharedStrings.xml")).iter(NS + "si"):
                sst.append("".join(t.text or "" for t in si.iter(NS + "t")))
        wb = ET.fromstring(z.read("xl/workbook.xml"))
        rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        target = {r.get("Id"): r.get("Target") for r in rels}
        sheets = {}
        for s in wb.iter(NS + "sheet"):
            root = ET.fromstring(z.read("xl/" + target[s.get(RNS + "id")]))
            rows = []
            for row in root.iter(NS + "row"):
                cells = {}
                for c in row.iter(NS + "c"):
                    v = c.find(NS + "v")
                    val = "" if v is None else (sst[int(v.text)] if c.get("t") == "s" else v.text)
                    cells[col_index(c.get("r"))] = val
                width = max(cells) + 1 if cells else 0
                rows.append([cells.get(i, "") for i in range(width)])
            sheets[s.get("name")] = (rows, root)
        return sheets


def pad(rows, n):
    return [r + [""] * (n - len(r)) for r in rows]


def taxonomy_md_ids(text):
    out = {}
    for field, body in re.findall(r"<!-- vocab:(\w+) -->(.*?)<!-- /vocab -->", text, re.S):
        ids = re.findall(r"^\|\s*`([^`]+)`\s*\|", body, re.M)
        out[field] = ids
    return out


def main(argv):
    sample_dir = Path(argv[argv.index("--sample-dir") + 1]) if "--sample-dir" in argv else sc.OUT_DIR
    errors, info = [], []
    E = errors.append

    vocab = json.loads((HERE / "vocabularies.json").read_text(encoding="utf-8"))
    fields = vocab["fields"]
    terms = {f: {t["id"]: t for t in spec["terms"]} for f, spec in fields.items()}

    # 1. vocabulario
    for f, spec in fields.items():
        ids = [t["id"] for t in spec["terms"]]
        if len(ids) != len(set(ids)):
            E(f"vocabulario {f}: ids duplicados")
        for t in spec["terms"]:
            if not re.fullmatch(r"[a-z][a-z0-9_]*", t["id"]):
                E(f"vocabulario {f}: id no válido {t['id']!r}")
            if not all(t.get(k) for k in ("label_en", "label_es", "definition")):
                E(f"vocabulario {f}.{t['id']}: faltan etiquetas o definición")
    if set(fields) != set(sc.FIELDS) - {"tempo_bpm"}:  # tempo_bpm es un entero, sin vocabulario
        E(f"vocabularies.json no cubre exactamente los campos {sorted(set(sc.FIELDS) - {'tempo_bpm'})}")
    for t in fields["subgenre"]["terms"]:
        if t.get("parent") not in terms["genre"]:
            E(f"subgénero {t['id']}: padre inexistente {t.get('parent')!r}")
    if [t["ordinal"] for t in fields["energy"]["terms"]] != [1, 2, 3, 4, 5]:
        E("energy: la escala debe ser ordinal 1..5 en orden")
    ranges = [(t["bpm_min"], t["bpm_max"]) for t in fields["tempo_class"]["terms"] if "bpm_min" in t]
    if ranges[0][0] != 40 or ranges[-1][1] != 220 or any(a[1] + 1 != b[0] for a, b in zip(ranges, ranges[1:])):
        E(f"tempo_class: rangos no contiguos o fuera de 40–220: {ranges}")
    seen = {}
    for f in ("mood", "emotion", "theme", "use_scene"):
        for i in terms[f]:
            if i in seen:
                E(f"término {i!r} repetido en {seen[i]} y {f}")
            seen[i] = f
    if {e["id"] for e in vocab["evidence_classes"]} < EVIDENCE_USED:
        E("evidence_classes no incluye objetivo/analisis_audio/pendiente_humano")

    # 2. TAXONOMY.md ↔ vocabularies.json
    md = taxonomy_md_ids((HERE / "TAXONOMY.md").read_text(encoding="utf-8"))
    for f in fields:
        if f not in md:
            E(f"TAXONOMY.md no tiene tabla de vocabulario para {f}")
        elif md[f] != [t["id"] for t in fields[f]["terms"]]:
            E(f"TAXONOMY.md y vocabularies.json difieren en {f}: "
              f"{sorted(set(md[f]) ^ set(terms[f]))} (o en el orden)")

    # 3. ficheros de trabajo
    master = json.loads((HERE / "catalog_master.json").read_text(encoding="utf-8"))
    master_ids = {w["id"] for w in master}
    with open(HERE / "classification_template.csv", encoding="utf-8-sig", newline="") as fh:
        template = list(csv.reader(fh))
    with open(sample_dir / sc.OUT_CSV.name, encoding="utf-8-sig", newline="") as fh:
        work_csv = list(csv.reader(fh))
    sheets = read_xlsx(sample_dir / sc.OUT_XLSX.name)
    ncol = len(sc.SHEET_HEADER)
    work_xlsx = pad(sheets["Classification"][0], ncol)
    for name, rows in (("CSV", work_csv), ("XLSX", work_xlsx)):
        if rows[0] != sc.SHEET_HEADER:
            E(f"{name}: cabecera distinta de la esperada")
        if rows[0][:len(template[0])] != template[0]:
            E(f"{name}: las columnas A–T no coinciden con la plantilla")
        if len(rows) - 1 != len(template) - 1 or len(rows) - 1 != len(master):
            E(f"{name}: {len(rows) - 1} filas; se esperaban {len(master)}")
        for i, (r, t) in enumerate(zip(rows[1:], template[1:]), start=2):
            if r[:len(sc.REF_COLS)] != t[:len(sc.REF_COLS)]:
                E(f"{name} fila {i}: columnas de referencia A–G distintas de la plantilla ({r[0]})")
    if work_csv != work_xlsx:
        E("la hoja Classification del XLSX y el CSV no tienen el mismo contenido")
    for s in ("Evidence", "Sample", "Vocabularies", "Instrucciones"):
        if s not in sheets:
            E(f"XLSX: falta la hoja {s}")
    dv = sheets["Classification"][1].find(NS + "dataValidations")
    if dv is None or int(dv.get("count", 0)) != 3:
        E("XLSX: faltan las listas desplegables de Energy, Vocals/Instrumental y Tempo Class")

    ev = json.loads((sample_dir / sc.OUT_JSON.name).read_text(encoding="utf-8"))
    sample = [x["id"] for x in ev["selection"]["works"]]

    # 4. muestra
    if not 12 <= len(sample) <= 15:
        E(f"la muestra tiene {len(sample)} obras (se esperan 12–15)")
    if len(set(sample)) != len(sample):
        E("ids repetidos en la muestra")
    for wid in sample:
        if wid not in master_ids:
            E(f"id de la muestra inexistente en catalog_master.json: {wid}")
    col = {h: i for i, h in enumerate(sc.SHEET_HEADER)}
    marked = [r[0] for r in work_csv[1:] if r[col["Sample"]]]
    if sorted(marked) != sorted(sample):
        E(f"columna Sample ({len(marked)}) no coincide con la muestra del JSON ({len(sample)})")
    if any(r[col["Sample"]] not in ("", sc.SAMPLE_TAG) for r in work_csv[1:]):
        E("columna Sample con valores distintos de «v1»")
    m2, prov, conflicts, _, _ = sc.load_inputs()
    pending = {}
    for c in conflicts:
        if c["resolution"] == "pendiente_manual":
            pending.setdefault(c["work_id"], []).append(c)
    # site_role is a selection feature of sample_v1. The verifier must not read the live
    # js/music-data.js (it changes with every /music/ curation); it replays the frozen
    # historical input recorded in the evidence. Works absent from it were "sin_dato" then.
    roles = {item["id"]: item["features"]["site_role"]
             for item in ev["selection"]["works"]
             if item["features"]["site_role"] != "sin_dato"}
    feats = {w["id"]: sc.features(w, prov, pending, roles) for w in m2}
    # Se reutiliza el inventario de audios congelado en la evidencia: re-escanear el disco haría depender
    # la comprobación de audios privados e ignorados (p. ej. One Page Luis Guinea/audios/) que no existían
    # cuando se congeló la muestra.
    again, _, _, _ = sc.select_sample(m2, feats, ev["local_audio"])
    if again != sample:
        E(f"la selección no es reproducible: recalculada {again}")

    # 5 y 6. valores por fila
    edit_cols = [c for c, _ in sc.FIELD_COLS] + ["Credits", "Classifier notes"]
    key_of = dict(sc.FIELD_COLS)
    sample_set = set(sample)
    filled_values = 0
    for r in work_csv[1:]:
        wid = r[0]
        if wid not in sample_set:
            used = [c for c in edit_cols if r[col[c]]]
            if used:
                E(f"{wid}: tiene valores editoriales sin estar en la muestra: {used}")
            continue
        vals = {}
        for c, k in sc.FIELD_COLS:
            raw = r[col[c]]
            vals[k] = [v.strip() for v in raw.split(";")] if raw else []
            if raw:
                filled_values += 1
            lo, hi = fields[k]["cardinality"] if k != "tempo_bpm" else (0, 1)
            if vals[k] and not lo <= len(vals[k]) <= hi:
                E(f"{wid}.{k}: {len(vals[k])} valores (se admiten {lo}–{hi})")
            if not fields.get(k, {}).get("multi", True) and len(vals[k]) > 1:
                E(f"{wid}.{k}: admite un solo valor")
            if len(vals[k]) != len(set(vals[k])):
                E(f"{wid}.{k}: valores repetidos")
            if k == "tempo_bpm":
                for v in vals[k]:
                    if not (v.isdigit() and 40 <= int(v) <= 220):
                        E(f"{wid}.tempo_bpm: {v!r} no es un entero de 40 a 220")
            else:
                for v in vals[k]:
                    if v not in terms[k]:
                        E(f"{wid}.{k}: {v!r} no está en el vocabulario")
        for sg in vals["subgenre"]:
            if sg in terms["subgenre"] and terms["subgenre"][sg]["parent"] not in vals["genre"]:
                E(f"{wid}: subgénero {sg} sin su género padre en Genre")
        bpm = vals["tempo_bpm"]
        if bpm and bpm[0].isdigit():
            expected = sc.tempo_class_for(int(bpm[0]), vocab)
            if vals["tempo_class"] != [expected]:
                E(f"{wid}: tempo_class {vals['tempo_class']} no corresponde a {bpm[0]} BPM ({expected})")
        elif vals["tempo_class"] and vals["tempo_class"] != ["free_time"]:
            E(f"{wid}: tempo_class sin BPM solo puede ser free_time")
        if bpm and vals["tempo_class"] == ["free_time"]:
            E(f"{wid}: free_time exige BPM vacío")
        vi = vals["vocals_instrumental"]
        if vi == ["instrumental"] and (vals["vocal_type"] or vals["language"]):
            E(f"{wid}: instrumental con Vocal Type o Language")
        if vi == ["wordless_vocal"] and vals["language"]:
            E(f"{wid}: wordless_vocal con Language")
        if vi in (["vocal"], ["wordless_vocal"]) and not any(
                terms["vocal_type"].get(v, {}).get("kind") == "lead" for v in vals["vocal_type"]):
            E(f"{wid}: con voz pero sin ningún Vocal Type de tipo lead")
        if vals["vocal_type"] and not vi:
            E(f"{wid}: Vocal Type sin Vocals/Instrumental")
        for f, a, b in EXCLUSIVE:
            if a in vals[f] and b in vals[f]:
                E(f"{wid}.{f}: {a} y {b} son excluyentes")

        # 7. evidencia
        cls = ev["classifications"].get(wid)
        if cls is None or set(cls) != set(sc.FIELDS):
            E(f"{wid}: la evidencia no tiene exactamente una entrada por campo")
            continue
        for c, k in sc.FIELD_COLS:
            e = cls[k]
            if e["evidence_class"] not in EVIDENCE_USED:
                E(f"{wid}.{k}: clase de evidencia no válida {e['evidence_class']!r}")
            if e["value"] != r[col[c]]:
                E(f"{wid}.{k}: el valor de la evidencia no coincide con la hoja")
            if r[col[c]] and (e["evidence_class"] == "pendiente_humano" or not e["refs"]):
                E(f"{wid}.{k}: valor asignado sin evidencia")
            if not r[col[c]] and e["evidence_class"] != "pendiente_humano":
                E(f"{wid}.{k}: vacío pero con clase {e['evidence_class']}")
            if e["evidence_class"] == "analisis_audio" and not any(
                    m["work_id"] == wid and m["verified"] for a in ev["local_audio"] for m in a["matches"]):
                E(f"{wid}.{k}: analisis_audio sin audio local verificado")
    evid_sheet = sheets["Evidence"][0]
    if len(evid_sheet) - 1 != len(sample) * len(sc.FIELDS):
        E(f"hoja Evidence: {len(evid_sheet) - 1} filas; se esperaban {len(sample) * len(sc.FIELDS)}")
    if set(ev["classifications"]) != sample_set:
        E("la evidencia clasifica obras fuera de la muestra")

    # 8. plantilla y maestra intactas
    manifest = json.loads((HERE / "internal" / "build_manifest.json").read_text(encoding="utf-8"))
    declared = {o["name"]: o["sha256"] for o in manifest["outputs"]}
    for name in ("catalog_master.json", "classification_template.xlsx", "classification_template.csv"):
        key = next((k for k in declared if k.endswith(name)), None)
        if key is None or declared[key] != sha(HERE / name):
            E(f"{name} no coincide con el sha256 de build_manifest.json")
    for w in master:
        if any(v not in (None, []) for v in w["editorial"].values()):
            E(f"catalog_master.json: {w['id']} tiene datos editoriales")

    # 9. sin audio
    for p in HERE.rglob("*"):
        if p.is_file() and p.suffix.lower() in sc.AUDIO_EXT:
            E(f"archivo de audio dentro de data/music-catalog: {p.relative_to(HERE)}")

    if errors:
        print(f"CLASIFICACION FALLIDA: {len(errors)} errores")
        for e in errors:
            print("  - " + e)
        return 1
    cov = ev["coverage"]
    print(f"CLASIFICACION OK: taxonomía {vocab['version']} ({sum(len(t) for t in terms.values())} términos en "
          f"{len(fields)} campos, TAXONOMY.md sincronizado); muestra de {len(sample)} obras reproducible; "
          f"{len(work_csv) - 1} filas con ids y referencias idénticos a la plantilla; solo la muestra tiene "
          f"clasificación; {filled_values} celdas con valor, todas dentro del vocabulario; plantilla y maestra intactas")
    print("Cobertura en la muestra (objetivo / analisis_audio / pendiente_humano):")
    for f, c in cov.items():
        print(f"  {f:<20} {c['objetivo']:>2} / {c['analisis_audio']:>2} / {c['pendiente_humano']:>2}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
