#!/usr/bin/env python3
"""Verifica en solo lectura la consolidación de la clasificación humana (evidence human_review).

Autoridad histórica: One Page Luis Guinea/CLASIFICACION_HUMANA_MUSICA.md. Comprueba:
  1. Los casos 01..32 conservan literalmente el documento y los casos posteriores tienen
     credits_decision.source = «decisión humana explícita»; cada encabezado,
     campo, lista, marca «(probable)», nota y decisión negativa coincide literalmente con el
     documento: sin truncar, sin añadir campos, evidence human_review en todas.
  2. Ninguna entrada tiene perceived_tempo; el vocabulario no lo define.
  3. Reglas estructurales (a)–(f) del encargo.
  4. Valores dentro de vocabularies.json (con las extensiones aprobadas) y cardinalidades.
     Las incoherencias con reglas de la taxonomía que el documento aprobó se avisan, no se corrigen.
  5. human_classification_bank.json es exactamente lo que genera build_human_classification_bank.collect().
  6. human_classification_bank.xlsx contiene lo mismo que el JSON (hojas Human Classification y Relaciones).
  7. catalog_master.json intacto: sha256 de internal/build_manifest.json y bloque editorial vacío.
  8. TAXONOMY.md y vocabularies.json declaran los mismos ids por campo.

Uso: python3 data/music-catalog/spikes/essentia/verify_human_review_bank.py
"""
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

HERE = Path(__file__).resolve().parent
CATALOG_DIR = HERE.parent.parent
REPO = CATALOG_DIR.parent.parent
DOC = REPO / "One Page Luis Guinea" / "CLASIFICACION_HUMANA_MUSICA.md"
DECISIONS = HERE / "human_review_decisions.json"
BANK_JSON = HERE / "human_classification_bank.json"
BANK_XLSX = HERE / "human_classification_bank.xlsx"

sys.path.insert(0, str(HERE))
import build_human_classification_bank as builder  # noqa: E402

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
RNS = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
FIELD_ALIASES = {"vocals": "vocals_instrumental"}
MULTI = {"genre", "subgenre", "mood", "emotion", "vocal_type", "language", "theme", "use_scene"}
SPECIAL = {"tempo_bpm", "key", "key_confidence", "evidence", "catalog_category"}
CATEGORIES = {"artist", "producer", "instrumental", "co_write"}
SECTION_RE = re.compile(r"^## (\d{2})\. (.+)$")
FIELD_RE = re.compile(r"^-\s+([a-z_]+):\s*(.*)$")
NEG_RE = re.compile(r"^(?:-\s*)?[Dd]ecisi(?:ó|o)n(?:es)? negativas?:\s*(.*?)\.?$")
ASSET_RE = re.compile(r"^Asset(?: revisado|/master histórico)?: `([^`]+)`")


def parse_doc(text):
    sections = {}
    current = None
    in_sub = False
    for line in text.splitlines():
        m = SECTION_RE.match(line)
        if m:
            current = {"heading": m.group(2).strip(), "fields": {}, "notes": [], "negative": []}
            sections[m.group(1)] = current
            in_sub = False
            continue
        if line.startswith("# ") or line.startswith("## "):
            current = None
            continue
        if current is None or not line.strip():
            continue
        if line.startswith("### "):
            in_sub = True
            current["notes"].append(line.rstrip())
            continue
        neg = NEG_RE.match(line.strip())
        if neg and not in_sub:
            current["negative"].extend(p.strip() for p in neg.group(1).split("; "))
            continue
        fm = FIELD_RE.match(line)
        if fm and not in_sub:
            field = FIELD_ALIASES.get(fm.group(1), fm.group(1))
            current["fields"][field] = (re.findall(r"`([^`]+)`", fm.group(2)), fm.group(2))
            continue
        current["notes"].append(line.rstrip())
    return sections


def expected_values(fields, E, rid):
    out = {}
    for field, (vals, rest) in fields.items():
        if not vals:
            E(f"#{rid}.{field}: el documento no da valores entre backticks")
            continue
        if field in MULTI:
            out[field] = vals
            continue
        if len(vals) != 1:
            E(f"#{rid}.{field}: campo escalar con {len(vals)} valores en el documento")
        if field == "key":
            out["key"] = vals[0]
            if "(probable)" in rest:
                out["key_confidence"] = "probable"
        elif field == "tempo_bpm":
            out[field] = int(vals[0])
        else:
            out[field] = vals[0]
    return out


def find_key(obj, key):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k == key:
                yield v
            else:
                yield from find_key(v, key)
    elif isinstance(obj, list):
        for v in obj:
            yield from find_key(v, key)


def col_index(ref):
    n = 0
    for ch in re.match(r"[A-Z]+", ref).group(0):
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
                    cells[col_index(c.get("r"))] = "" if v is None else (
                        sst[int(v.text)] if c.get("t") == "s" else v.text)
                width = max(cells) + 1 if cells else 0
                rows.append([cells.get(i, "") for i in range(width)])
            sheets[s.get("name")] = rows
        return sheets


def pad(rows, n):
    return [r + [""] * (n - len(r)) for r in rows]


def main():
    errors, warnings = [], []
    E, W = errors.append, warnings.append

    doc = parse_doc(DOC.read_text(encoding="utf-8"))
    src = json.loads(DECISIONS.read_text(encoding="utf-8"))
    decisions = src["classifications"]
    relations = src["relations"]
    by_id = {d["review_id"]: d for d in decisions}
    vocab = json.loads((CATALOG_DIR / "vocabularies.json").read_text(encoding="utf-8"))
    catalog = json.loads((CATALOG_DIR / "catalog_master.json").read_text(encoding="utf-8"))
    works = {w["id"]: w for w in catalog}

    # 1. Los 32 casos históricos siguen literales; 33..40 amplían la capa humana sin
    # fingir secciones nuevas en el documento original.
    historical_ids = [f"{i:02d}" for i in range(1, 33)]
    post_review_ids = [f"{i:02d}" for i in range(33, 41)]
    expected_ids = historical_ids + post_review_ids
    if sorted(doc) != historical_ids:
        E(f"el documento no tiene exactamente las secciones 01..32: {sorted(doc)}")
    if [d["review_id"] for d in decisions] != expected_ids:
        E("human_review_decisions.json no tiene exactamente 40 clasificaciones 01..40 en orden")
    for rid in historical_ids:
        d, s = by_id.get(rid), doc.get(rid)
        if d is None or s is None:
            E(f"#{rid}: falta en el documento o en las decisiones")
            continue
        if d["heading"] != s["heading"]:
            E(f"#{rid}: encabezado distinto del documento")
        exp = expected_values(s["fields"], E, rid)
        if d["values"] != exp:
            missing = sorted(set(exp) - set(d["values"]))
            extra = sorted(set(d["values"]) - set(exp))
            diff = sorted(k for k in set(exp) & set(d["values"]) if exp[k] != d["values"][k])
            E(f"#{rid}: valores distintos del documento (faltan {missing}, sobran {extra}, difieren {diff})")
        if d["values"].get("evidence") != "human_review":
            E(f"#{rid}: evidence no es human_review")
        if d["notes"] != s["notes"]:
            E(f"#{rid}: notas distintas del documento")
        if d["negative_decisions"] != s["negative"]:
            E(f"#{rid}: decisiones negativas distintas del documento")
        doc_assets = [m.group(1) for m in (ASSET_RE.match(n) for n in s["notes"]) if m]
        if (d.get("reviewed_asset") or None) != (doc_assets[0] if doc_assets else None):
            E(f"#{rid}: reviewed_asset {d.get('reviewed_asset')!r} no coincide con el documento {doc_assets}")
        link = d["catalog_link"]
        if link["status"] == "mapped":
            if link.get("work_id") not in works:
                E(f"#{rid}: work_id mapeado inexistente en catalog_master.json: {link.get('work_id')}")
        elif link["status"] == "unmapped":
            if link.get("work_id") is not None:
                E(f"#{rid}: unmapped con work_id")
            if not link.get("detail"):
                E(f"#{rid}: unmapped sin bloqueo documentado")
            for c in link.get("candidates", []):
                if c not in works:
                    E(f"#{rid}: candidato inexistente {c}")
        else:
            E(f"#{rid}: catalog_link.status no válido {link['status']!r}")
    for rid in post_review_ids:
        d = by_id.get(rid)
        if d is None:
            E(f"#{rid}: falta la decisión humana posterior")
            continue
        if (d.get("credits_decision") or {}).get("source") != "decisión humana explícita":
            E(f"#{rid}: la procedencia posterior no es «decisión humana explícita»")
        if d.get("values") != {"evidence": "human_review"}:
            E(f"#{rid}: values debe conservar solo evidence; los campos ausentes siguen sin clasificar")
        link = d.get("catalog_link") or {}
        if link.get("status") != "mapped" or link.get("work_id") not in works:
            E(f"#{rid}: el caso posterior no está mapeado a una obra canónica existente")
        detail = link.get("detail") or ""
        if "RETIRED_WORKS_INVENTORY.md" not in detail or "decisión humana explícita" not in detail:
            E(f"#{rid}: catalog_link.detail no conserva las dos fuentes de identidad requeridas")
    for rid in ("39", "40"):
        if not by_id.get(rid, {}).get("public_exclusion"):
            E(f"#{rid}: falta la exclusión pública explícita")

    # 2. perceived_tempo
    for name, obj in (("decisiones", src), ("vocabularies.json", vocab)):
        if any(v not in (None, "", []) for v in find_key(obj, "perceived_tempo")):
            E(f"{name}: perceived_tempo con valor")
    if "perceived_tempo" in vocab["fields"] or "perceived_tempo" in vocab.get("separate_fields", {}):
        E("vocabularies.json define perceived_tempo sin vocabulario humano aprobado")

    # 3. reglas estructurales
    def d_(rid):
        return by_id.get(rid, {"values": {}, "catalog_link": {}, "reviewed_asset": None})

    antes = [w["id"] for w in catalog if (w["title"] or "").strip().lower() == "antes de irme"]
    if antes != ["antes-de-irme--luis-guinea--2023"]:
        E(f"(a) catalog_master.json no tiene una única obra «Antes de Irme»: {antes}")
    for rid, vt, asset in (("17", "mariachi", "Antes de Irme (Mariachi).mp3"),
                           ("18", "acoustic_piano", "Antes de irme (final).m4a")):
        d = d_(rid)
        if d["catalog_link"].get("work_id") != "antes-de-irme--luis-guinea--2023":
            E(f"(a) #{rid} no apunta a antes-de-irme--luis-guinea--2023")
        if d["values"].get("version_type") != vt or d.get("reviewed_asset") != asset:
            E(f"(a) #{rid}: version_type/asset incorrectos")
        if "tempo_bpm" in d["values"]:
            E(f"(a) #{rid} tiene BPM")
        if not any(r["type"] == "work_version" and rid in r["review_ids"] and r["version_type"] == vt
                   and r["asset"] == asset and r["work_id"] == "antes-de-irme--luis-guinea--2023"
                   for r in relations):
            E(f"(a) falta la relación work_version de #{rid}")
    d = d_("26")
    if (d["values"].get("version_type"), d["values"].get("tempo_class")) != ("piano_vocal", "free_time") \
            or "tempo_bpm" in d["values"]:
        E("(b) Inenarrable debe ser piano_vocal, free_time y sin BPM")
    d = d_("32")
    if d["catalog_link"].get("work_id") != "how-deep-is-your-love--luis-guinea--2022" \
            or d.get("reviewed_asset") != "How Deep Is Your Love_1.mp3":
        E("(c) #32 no vincula How Deep Is Your Love_1.mp3 a how-deep-is-your-love--luis-guinea--2022")
    r32 = [r for r in relations if "32" in r["review_ids"]]
    if not any(r["asset"] == "Cantautor/How Deep Is Your Love.mp4" and r["link_status"] == "ambiguous" for r in r32):
        E("(c) el MP4 no queda como ambiguous")
    if {"254.64", "242.876", "244.000"} - {r["duration_s"] for r in r32}:
        E("(c) faltan duraciones como evidencia técnica")
    if any(r["link_status"] in ("same_master", "technical_identity", "same_asset") for r in relations):
        E("(c) alguna relación afirma identidad técnica entre masters")
    d = d_("16")
    if d.get("reviewed_asset") != "Agua de Mar (Master).mp3":
        E("(d) #16 no pertenece a Agua de Mar (Master).mp3")
    for r in relations:
        if "Aguita" in (r["asset"] or "") and (r["link_status"] != "unresolved_discrepancy" or r["work_id"]):
            E("(d) «Aguita de Mar» aparece vinculado o resuelto")
    if not any("Aguita" in (r["asset"] or "") and r["link_status"] == "unresolved_discrepancy" for r in relations):
        E("(d) falta la discrepancia explícita Agua de Mar / Aguita de Mar")
    if any("Aguita" in (x.get("reviewed_asset") or "") for x in decisions):
        E("(d) «Aguita de Mar» usado como asset revisado")
    ids_e = (d_("04")["catalog_link"].get("work_id"), d_("15")["catalog_link"].get("work_id"))
    if ids_e != ("volver-a-verte--luis-guinea--2020", "volver-a-verte--ana-guinea--2022"):
        E(f"(e) Volver a Verte no son registros distintos: {ids_e}")
    d = d_("12")
    if d.get("reviewed_asset") != "No Vuelvas_Master_4.0.mp3" \
            or d["catalog_link"].get("work_id") != "me-voy--rogelio-edel--2025" \
            or works.get("me-voy--rogelio-edel--2025", {}).get("title") != "Me Voy":
        E("(f) Me Voy no conserva el asset histórico No Vuelvas_Master_4.0.mp3 con título canónico")

    # 4. vocabulario y cardinalidades
    fields = dict(vocab["fields"])
    fields.update(vocab.get("separate_fields", {}))
    terms = {f: {t["id"]: t for t in spec["terms"]} for f, spec in fields.items()}
    evidence_ids = {e["id"] for e in vocab["evidence_classes"]}
    for bad_field, bad in (("theme", "commitment"), ("use_scene", "food_beverage_commercial")):
        if bad in terms[bad_field]:
            E(f"vocabulario: {bad_field}.{bad} no fue aprobado")
    if any("humor" in t for t in terms["theme"]):
        E("vocabulario: theme de humor no fue aprobado")
    for d in decisions:
        rid, vals = d["review_id"], d["values"]
        for f, v in vals.items():
            if f in SPECIAL:
                continue
            if f not in terms:
                E(f"#{rid}: campo {f} fuera del esquema")
                continue
            vs = v if isinstance(v, list) else [v]
            lo, hi = fields[f]["cardinality"]
            if not lo <= len(vs) <= hi:
                E(f"#{rid}.{f}: {len(vs)} valores (el esquema admite {lo}–{hi})")
            for x in vs:
                if x not in terms[f]:
                    E(f"#{rid}.{f}: {x!r} no está en el vocabulario")
        if vals.get("evidence") not in evidence_ids:
            E(f"#{rid}: clase de evidencia fuera de vocabularies.json")
        if "catalog_category" in vals and vals["catalog_category"] not in CATEGORIES:
            E(f"#{rid}: catalog_category no válida")
        if "key" in vals and not re.fullmatch(r"[A-G][#b]? (major|minor)", vals["key"]):
            E(f"#{rid}: key con formato no reconocido")
        bpm = vals.get("tempo_bpm")
        if bpm is not None and not (isinstance(bpm, int) and 40 <= bpm <= 220):
            E(f"#{rid}: tempo_bpm fuera de 40–220")
        if bpm is not None and vals.get("tempo_class") == "free_time":
            E(f"#{rid}: free_time con BPM")
        if bpm is not None:
            derived = next((t["id"] for t in fields["tempo_class"]["terms"]
                            if "bpm_min" in t and t["bpm_min"] <= bpm <= t["bpm_max"]), None)
            if derived != vals.get("tempo_class"):
                W(f"#{rid}: tempo_class {vals.get('tempo_class')} no coincide con la derivada de {bpm} BPM ({derived}); se conserva la decisión humana")
        for sg in vals.get("subgenre", []):
            parent = terms["subgenre"].get(sg, {}).get("parent")
            if parent and parent not in vals.get("genre", []):
                W(f"#{rid}: subgénero {sg} sin su género padre {parent} en genre; decisión humana conservada sin corregir")

    # 5. banco JSON = salida del generador
    bank = json.loads(BANK_JSON.read_text(encoding="utf-8"))
    expected = builder.collect()
    for key in sorted(set(expected) | set(bank)):
        if bank.get(key) != expected.get(key):
            if key == "rows" and isinstance(bank.get(key), list):
                for i, (a, b) in enumerate(zip(bank["rows"], expected["rows"])):
                    if a != b:
                        cols = sorted(k for k in set(a) | set(b) if a.get(k) != b.get(k))
                        E(f"banco JSON fila {i + 1} ({b.get('review_id') or b.get('work_id')}): difiere en {cols[:6]}")
                if len(bank["rows"]) != len(expected["rows"]):
                    E(f"banco JSON: {len(bank['rows'])} filas; el generador produce {len(expected['rows'])}")
            else:
                E(f"banco JSON: la clave {key!r} no coincide con lo que genera build_human_classification_bank.py")
    if [r["review_id"] for r in bank.get("rows", []) if r.get("review_id")] != expected_ids:
        E("banco JSON: las filas human_review no son exactamente 01..40")

    # 6. XLSX = JSON
    if not BANK_XLSX.exists():
        E("human_classification_bank.xlsx no existe")
    else:
        sheets = read_xlsx(BANK_XLSX)
        want_main = [builder.HEADER] + [[str(r[h]) for h in builder.HEADER] for r in bank.get("rows", [])]
        want_rel = [builder.REL_COLS] + [[builder.relation_row(r)[h] for h in builder.REL_COLS]
                                         for r in bank.get("relations", [])]
        for name, want in (("Human Classification", want_main), ("Relaciones", want_rel)):
            got = sheets.get(name)
            if got is None:
                E(f"XLSX: falta la hoja {name} (el XLSX no está regenerado con el generador actual)")
            elif pad(got, len(want[0])) != want:
                E(f"XLSX: la hoja {name} no coincide con el JSON ({len(got) - 1} filas frente a {len(want) - 1})")

    # 7. catalog_master.json intacto
    manifest = json.loads((CATALOG_DIR / "internal" / "build_manifest.json").read_text(encoding="utf-8"))
    declared = {o["name"]: o["sha256"] for o in manifest["outputs"]}
    actual = hashlib.sha256((CATALOG_DIR / "catalog_master.json").read_bytes()).hexdigest()
    if declared.get("catalog_master.json") != actual:
        E("catalog_master.json no coincide con el sha256 de build_manifest.json")
    for w in catalog:
        if any(v not in (None, []) for v in w["editorial"].values()):
            E(f"catalog_master.json: {w['id']} tiene datos editoriales")

    # 8. TAXONOMY.md ↔ vocabularies.json
    md = (CATALOG_DIR / "TAXONOMY.md").read_text(encoding="utf-8")
    md_ids = {f: re.findall(r"^\|\s*`([^`]+)`\s*\|", body, re.M)
              for f, body in re.findall(r"<!-- vocab:(\w+) -->(.*?)<!-- /vocab -->", md, re.S)}
    for f, spec in vocab["fields"].items():
        if md_ids.get(f) != [t["id"] for t in spec["terms"]]:
            E(f"TAXONOMY.md y vocabularies.json difieren en {f}")

    for w in warnings:
        print("AVISO: " + w)
    if errors:
        print(f"HUMAN_REVIEW FALLIDO: {len(errors)} errores")
        for e in errors:
            print("  - " + e)
        return 1
    hr = bank["human_review"]
    print(f"HUMAN_REVIEW OK: 32 clasificaciones históricas literales frente al documento + "
          f"{len(post_review_ids)} decisiones humanas explícitas posteriores; "
          f"{hr['mapped']} mapeadas, {hr['unmapped']} sin mapear con bloqueo documentado; "
          f"{len(relations)} relaciones; reglas (a)-(f) cumplidas; sin perceived_tempo; "
          f"JSON = generador = XLSX; catalog_master.json intacto; TAXONOMY.md sincronizado")
    return 0


if __name__ == "__main__":
    sys.exit(main())
