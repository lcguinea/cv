#!/usr/bin/env python3
"""Verifica en solo lectura la integración de 40 decisiones human_review con catalog_master.json.

Arquitectura: catalog_master.json (sha256 fijado, editorial vacío) no se toca; las decisiones viven en
human_review_decisions.json, que referencia los ids canónicos mediante catalog_link.work_id. Comprueba:
  1. Las 32 decisiones históricas se conservan literalmente y los objetos completos de los casos
     33..40 (incluidos mapping, créditos, procedencia, faceta y exclusión) tienen sha256 explícito.
  2. Los 18 mapeos previos no cambian; todo mapeo nuevo tiene evidencia factual persistida con fuente
     y cita, y su work_id existe, el título y el artista del encabezado coinciden con el registro
     canónico. La comprobación física opcional (ffprobe) revalida las duraciones de los tres MP3
     cuando están disponibles, pero no forma parte de la validación canónica.
  3. Los casos no demostrados siguen abiertos: Agua de Mar/Aguita de Mar, Antes de Irme (audio_ref sin
     versión) y How Deep Is Your Love (MP3/MP4 sin equivalencia técnica), más los unmapped con motivo.
  4. Sin duplicados ni relaciones contradictorias (obra / versión / asset separados).
  5. Derivados sincronizados: human_classification_bank.json == build_human_classification_bank.collect().
     (La hoja XLSX la comprueba verify_human_review_bank.py.)

Uso: python3 data/music-catalog/spikes/essentia/verify_catalog_integration.py
     (añadir --physical-audio-check para exigirla; --no-physical-audio-check fuerza el modo canónico)
"""
import hashlib
import json
import re
import shutil
import subprocess
import sys
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
CATALOG_DIR = HERE.parent.parent
REPO = CATALOG_DIR.parent.parent
DECISIONS = HERE / "human_review_decisions.json"
BANK_JSON = HERE / "human_classification_bank.json"
CATALOG = CATALOG_DIR / "catalog_master.json"
LITERAL_FIELDS = ("review_id", "heading", "reviewed_asset", "values", "notes", "negative_decisions")
TOLERANCE_S = 1.0
PHYSICAL_REVIEW_IDS = ("20", "21", "25")

# Línea base fijada antes de la integración (fase verificada: 32 / 18 mapeadas / 14 sin mapear / 10 relaciones).
LITERAL_SHA256 = "5c8b2f39d67caaf024f939d4293e8ddfa9cd29313f733a38f9ed153582a9785f"
# Ampliación humana posterior: hashes individuales para que no se reescriba silenciosamente
# ni la evidencia histórica ni ninguna de las ocho decisiones nuevas.
POST_REVIEW_LITERAL_SHA256 = {
    "33": "6ef398361b1ee65be16c5fbe85e1598146911ea9f2b273b4a14fce5767adb1dc",
    "34": "5923f3f55413ad1d6239a2a509b9f1710d932d9ab17c6d5aed6586926bb6a3ec",
    "35": "ace2255ddca3c9d4bd99b65f955369617694ddfad2b36daf69ecb93d502906ff",
    "36": "49dc14e9a11f4dd07e80cec1eac200300ed937c533e0bd4ada4dc3b5c73ddd19",
    "37": "540e778d3a581e03a36c54fe34690fcbd8d3d7d217553ef8829282f9afd58679",
    "38": "c2b8c52b16b59aa2f3c79fbab7dedf83da0cb6f4cc93ad5317bc90bef72f957d",
    "39": "f2407509c31531f3d4ff5ff545a4041d9dd5d33aa32ffd8e4b8b71139124a3bc",
    "40": "734985f920fc97376decfc59e7319625b265a3775d5c2fbd6f7583578cceed8d",
}
BASELINE_MAPPED = {
    **{f"{i:02d}": w for i, w in enumerate([
        "abrazo-imaginario--ricardo-bojalil--2022", "hace-tanto-tiempo--luis-guinea--2021",
        "nuestro-hogar--luis-guinea--2022", "volver-a-verte--luis-guinea--2020",
        "12-meses--rogelio-edel--2022", "alla--rogelio-edel--2022", "anoche-me-enamore--rogelio-edel--2021",
        "eres-veneno--rogelio-edel--2024", "imagina--rogelio-edel--2024", "invencible--ana-guinea--2021",
        "la-bamba--rogelio-edel--2022", "me-voy--rogelio-edel--2025",
        "si-antes-te-hubiera-conocido-cover-acustico--ana-guinea--2024", "vida-tras-vida--ana-guinea--2024",
        "volver-a-verte--ana-guinea--2022"], start=1)},
    "17": "antes-de-irme--luis-guinea--2023",
    "18": "antes-de-irme--luis-guinea--2023",
    "32": "how-deep-is-your-love--luis-guinea--2022",
}
# Mapeos nuevos permitidos: solo con evidencia factual registrada.
NEW_MAPPED = {"20": "bendito-cacao--karla-bravo--2022", "21": "de-cabeza--luis-guinea--2020",
              "25": "hasta-que-lleguemos-al-mar--luis-guinea--2024"}
POST_REVIEW_MAPPED = {
    "33": "adios-amor-version-bolero--luis-guinea--2020",
    "34": "blue-moon--luis-guinea--2015",
    "35": "como-decirte--luis-guinea--2022",
    "36": "a-escondidas--isabella-macias--2018",
    "37": "lo-que-queda-de-mi--escala-de-grises--2016",
    "38": "shape-of-you-acoustic--segundo-piso--2017",
    "39": "ya-no-soy-esclavo--patty-gleason--2020",
    "40": "lo-que-venga--patty-gleason--2020",
}
POST_REVIEW_IDENTITY = {
    "33": ("Adiós Amor (Versión Bolero)", ["Luis Guinea"], 2020),
    "34": ("Blue Moon", ["Luis Guinea"], 2015),
    "35": ("Cómo Decirte", ["Luis Guinea", "Pablo Delgado"], 2022),
    "36": ("A Escondidas", ["Isabella Macías"], 2018),
    "37": ("Lo Que Queda de Mí", ["Escala de Grises"], 2016),
    "38": ("Shape of You - Acoustic", ["Segundo Piso"], 2017),
    "39": ("Ya No Soy Esclavo", ["Patty Gleason"], 2020),
    "40": ("Lo Que Venga", ["Patty Gleason"], 2020),
}
# Casos que deben seguir abiertos (sin work_id).
MUST_STAY_OPEN = {"16", "19", "22", "23", "24", "26", "27", "28", "29", "30", "31"}

errors = []


def E(msg):
    errors.append(msg)


def norm(s):
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    return " ".join(re.sub(r"[^a-z0-9]+", " ", s).split())


def canonical(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def ffprobe_duration(path):
    if not shutil.which("ffprobe"):
        return None
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of",
                        "default=nw=1:nk=1", str(path)], capture_output=True, text=True, timeout=120)
    try:
        return float(r.stdout.strip())
    except ValueError:
        return None


def physical_audio_check(by_id, works, *, require=False):
    """Revalida la evidencia de duración sin convertirla en una garantía canónica."""
    audio = {}
    for rid in PHYSICAL_REVIEW_IDS:
        ev = by_id[rid]["catalog_link"].get("evidence") or []
        path = next((REPO / e["source"] for e in ev
                     if e.get("source", "").startswith("One Page Luis Guinea/audios/")), None)
        audio[rid] = path
    missing = [rid for rid, path in audio.items() if path is None or not path.is_file()]
    if missing:
        if require:
            return [f"#{rid}: no está disponible el MP3 requerido para la comprobación física"
                    for rid in missing], False
        return [], False
    errors = []
    for rid, path in audio.items():
        wid = by_id[rid]["catalog_link"]["work_id"]
        dur = ffprobe_duration(path)
        if dur is None:
            errors.append(f"#{rid}: ffprobe no pudo leer la duración de {path.name}")
        elif abs(dur - works[wid]["duration_ms"] / 1000) > TOLERANCE_S:
            errors.append(f"#{rid}: la duración de {path.name} ({dur:.3f} s) no cuadra con "
                          f"duration_ms ±{TOLERANCE_S} s")
    return errors, True


def main():
    physical_required = "--physical-audio-check" in sys.argv[1:]
    physical_disabled = "--no-physical-audio-check" in sys.argv[1:]
    src = json.loads(DECISIONS.read_text(encoding="utf-8"))
    works = {w["id"]: w for w in json.loads(CATALOG.read_text(encoding="utf-8"))}
    cls = src["classifications"]
    by_id = {d["review_id"]: d for d in cls}
    warnings = []

    # --- recuento y unicidad
    if len(cls) != 40 or len(by_id) != 40 or sorted(by_id) != [f"{i:02d}" for i in range(1, 41)]:
        E(f"se esperaban 40 clasificaciones 01..40 únicas; hay {len(cls)} ({len(by_id)} ids)")
    rel_ids = [r["relation_id"] for r in src["relations"]]
    if len(src["relations"]) != 11 or len(set(rel_ids)) != len(rel_ids):
        E(f"se esperaban 11 relaciones con relation_id único; hay {len(src['relations'])}")

    # --- 1. literalidad
    literal = [{k: d[k] for k in LITERAL_FIELDS} for d in cls[:32]]
    if hashlib.sha256(canonical(literal).encode("utf-8")).hexdigest() != LITERAL_SHA256:
        E("las 32 decisiones humanas no coinciden con la línea base literal (sha256): se modificó "
          "heading, reviewed_asset, values, notes o negative_decisions")
    for rid, expected_hash in POST_REVIEW_LITERAL_SHA256.items():
        if hashlib.sha256(canonical(by_id[rid]).encode("utf-8")).hexdigest() != expected_hash:
            E(f"#{rid}: la decisión humana explícita posterior no coincide con su sha256")
    for d in cls:
        if d["values"].get("evidence") != "human_review":
            E(f"#{d['review_id']}: evidence no es human_review")

    # --- 2. mapeos
    mapped = {rid: d["catalog_link"]["work_id"] for rid, d in by_id.items() if d["catalog_link"]["status"] == "mapped"}
    for rid, wid in BASELINE_MAPPED.items():
        if mapped.get(rid) != wid:
            E(f"#{rid}: el mapeo previo cambió (esperado {wid}, actual {mapped.get(rid)})")
    added = {rid: wid for rid, wid in mapped.items()
             if rid not in BASELINE_MAPPED and rid not in POST_REVIEW_MAPPED}
    for rid, wid in added.items():
        if NEW_MAPPED.get(rid) != wid:
            E(f"#{rid}: mapeo nuevo no autorizado en la integración ({wid})")
    for rid, wid in NEW_MAPPED.items():
        link = by_id[rid]["catalog_link"]
        if wid not in works:
            E(f"#{rid}: work_id {wid} inexistente en catalog_master.json")
            continue
        if link["status"] != "mapped" or link["work_id"] != wid:
            E(f"#{rid}: se esperaba el mapeo demostrado a {wid}")
            continue
        work = works[wid]
        heading = by_id[rid]["heading"]
        title, _, artist = heading.partition(" — ")
        if norm(title) != norm(work["title"]):
            E(f"#{rid}: el título del encabezado no coincide con {wid}")
        if norm(artist) not in [norm(a) for a in work["artists"]]:
            E(f"#{rid}: el artista del encabezado no figura en los artistas de {wid}")
        if sum(1 for w in works.values() if norm(w["title"]) == norm(title)) != 1:
            E(f"#{rid}: el título no es único en catalog_master.json")
        ev = link.get("evidence") or []
        if len(ev) < 2 or any(not e.get("source") or not e.get("citation") for e in ev):
            E(f"#{rid}: mapeo nuevo sin evidencia factual completa (fuente y cita, al menos 2)")
            continue
        if link.get("candidates"):
            E(f"#{rid}: mapeo confirmado con candidates residuales")
    for rid, wid in POST_REVIEW_MAPPED.items():
        d = by_id[rid]
        link = d["catalog_link"]
        if link.get("status") != "mapped" or link.get("work_id") != wid or wid not in works:
            E(f"#{rid}: mapeo humano posterior incorrecto; se esperaba {wid}")
            continue
        detail = link.get("detail") or ""
        if "RETIRED_WORKS_INVENTORY.md" not in detail or "decisión humana explícita" not in detail:
            E(f"#{rid}: identidad posterior sin procedencia humana e inventario")
        if (d.get("credits_decision") or {}).get("source") != "decisión humana explícita":
            E(f"#{rid}: credits_decision sin procedencia humana explícita")
        title, artists, year = POST_REVIEW_IDENTITY[rid]
        work = works[wid]
        if (work.get("title"), work.get("artists"), (work.get("release") or {}).get("year")) != \
                (title, artists, year):
            E(f"#{rid}: título, artistas o año ya no coinciden con la identidad sustentada")
    for rid in ("39", "40"):
        if not by_id[rid].get("public_exclusion") or by_id[rid].get("credits") != []:
            E(f"#{rid}: Patty Gleason debe quedar sin créditos de Luis y excluida públicamente")

    physical_errors, physical_done = ([], False) if physical_disabled else physical_audio_check(
        by_id, works, require=physical_required)
    for error in physical_errors:
        E(error)
    if physical_done:
        physical_status = "comprobación física de duración OK"
    elif physical_required:
        physical_status = "comprobación física requerida y fallida"
    else:
        physical_status = "comprobación física NO REALIZADA (faltan masters; no validada físicamente)"

    # --- 3. casos abiertos
    for rid in MUST_STAY_OPEN:
        link = by_id[rid]["catalog_link"]
        if link["status"] != "unmapped" or link.get("work_id") is not None:
            E(f"#{rid}: debe seguir sin mapear (no hay evidencia que lo demuestre)")
        if not link.get("detail"):
            E(f"#{rid}: sin mapear sin motivo documentado")
    if set(by_id) - set(mapped) != MUST_STAY_OPEN:
        E("el conjunto de sin mapear no es el esperado tras la integración")
    rel = {r["relation_id"]: r for r in src["relations"]}
    # Agua de Mar vs Aguita de Mar
    if rel["R07"]["work_id"] is not None or rel["R08"]["work_id"] is not None \
            or rel["R08"]["link_status"] != "unresolved_discrepancy" or rel["R07"]["asset"] == rel["R08"]["asset"]:
        E("Agua de Mar / Aguita de Mar: la discrepancia debe seguir sin resolver y sin work_id")
    # Antes de Irme
    if {rel["R01"]["version_type"], rel["R02"]["version_type"]} != {"mariachi", "acoustic_piano"} \
            or rel["R01"]["work_id"] != rel["R02"]["work_id"]:
        E("Antes de Irme: debe ser una obra con versiones mariachi y acoustic_piano")
    if rel["R03"]["link_status"] != "not_asserted" or rel["R03"]["version_type"] is not None \
            or rel["R03"]["asset"] != "Antes de Irme_Master.wav":
        E("Antes de Irme: el audio_ref publicado no debe asignarse a ninguna versión")
    # How Deep Is Your Love
    if rel["R04"]["link_status"] != "work_identity_confirmed" or rel["R05"]["link_status"] != "ambiguous":
        E("How Deep Is Your Love: identidad de obra confirmada y MP4 ambiguo")
    if any(re.search(r"(?i)mismo m[aá]ster|same master", r["statement"]) and r["link_status"] not in
           ("ambiguous", "work_identity_confirmed") for r in (rel["R04"], rel["R05"], rel["R06"])):
        E("How Deep Is Your Love: no debe afirmarse equivalencia técnica MP3/MP4")
    if rel["R11"]["review_ids"] != ["38"] or rel["R11"]["link_status"] != "unresolved_discrepancy" \
            or rel["R11"]["duration_s"] != "365.4":
        E("Shape of You: la discrepancia MP3 365,4 s / publicación 184 s debe seguir abierta")

    # --- 4. duplicados y contradicciones
    assets = {}
    for r in src["relations"]:
        if r["asset"] is not None and r["type"] in ("work_version", "catalog_audio_ref"):
            assets.setdefault(r["asset"], set()).add(r["work_id"])
    for a, ws in assets.items():
        if len(ws) > 1:
            E(f"el asset {a} figura en más de una obra: {sorted(ws)}")
    seen = {}
    for rid, wid in mapped.items():
        if wid not in works:
            E(f"#{rid}: work_id inexistente {wid}")
        seen.setdefault(wid, []).append(rid)
    for wid, rids in seen.items():
        if len(rids) > 1 and not (wid == "antes-de-irme--luis-guinea--2023" and rids == ["17", "18"]):
            E(f"work_id duplicado entre clasificaciones {rids}: {wid} (solo Antes de Irme admite dos versiones)")
    versions = [(r["work_id"], r["version_type"]) for r in src["relations"] if r["type"] == "work_version"]
    if len(versions) != len(set(versions)):
        E("versión duplicada para una misma obra")
    for r in src["relations"]:
        for rid in r["review_ids"]:
            if rid not in by_id:
                E(f"{r['relation_id']}: review_id inexistente {rid}")
                continue
            linked = by_id[rid]["catalog_link"].get("work_id")
            if r["work_id"] is not None and r["work_id"] != linked:
                E(f"{r['relation_id']}: work_id {r['work_id']} contradice catalog_link de #{rid} ({linked})")
            if r["work_id"] is None and r["type"] != "distinct_records" and linked is not None:
                E(f"{r['relation_id']}: relación sin obra sobre #{rid}, que sí está mapeada")
    ids = [by_id["04"]["catalog_link"]["work_id"], by_id["15"]["catalog_link"]["work_id"]]
    if ids[0] == ids[1] or rel["R09"]["link_status"] != "distinct":
        E("Volver a Verte (2020 Luis / 2022 Ana) deben ser registros distintos")
    for rid, d in by_id.items():  # un candidato no puede ser a la vez el work_id de otra clasificación mapeada
        for c in d["catalog_link"].get("candidates", []):
            if c in seen:
                E(f"#{rid}: el candidato {c} ya está mapeado por {seen[c]}")

    # --- 5. derivados
    import build_human_classification_bank as builder  # noqa: E402
    if json.loads(BANK_JSON.read_text(encoding="utf-8")) != json.loads(json.dumps(builder.collect(), ensure_ascii=False)):
        E("human_classification_bank.json no coincide con el generador: regenera con build_human_classification_bank.py")
    hr = json.loads(BANK_JSON.read_text(encoding="utf-8"))["human_review"]
    if (hr["count"], hr["mapped"], hr["unmapped"]) != (40, len(mapped), 40 - len(mapped)):
        E("recuento mapped/unmapped del banco no coincide con las decisiones")

    for w in warnings:
        print("AVISO: " + w)
    if errors:
        print(f"INTEGRACION FALLIDA: {len(errors)} errores")
        for e in errors:
            print("  - " + e)
        return 1
    print(f"INTEGRACION OK: 32 decisiones históricas literales (sha256) + 8 posteriores (sha256); "
          f"{len(mapped)} mapeadas ({len(BASELINE_MAPPED)} previas + {len(added)} nuevas históricas con evidencia "
          f"+ {len(POST_REVIEW_MAPPED)} decisiones explícitas), {40 - len(mapped)} abiertas con motivo; "
          f"{len(src['relations'])} relaciones sin duplicados ni contradicciones; "
          f"Agua/Aguita, Antes de Irme audio_ref y How Deep MP3/MP4 siguen abiertos; banco JSON sincronizado; "
          f"{physical_status}")
    return 0


if __name__ == "__main__":
    sys.path.insert(0, str(HERE))
    sys.exit(main())
