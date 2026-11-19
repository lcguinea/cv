#!/usr/bin/env python3
"""Comprobación de integridad del catálogo maestro en solo lectura, sin XLSX ni CSV.

Solo biblioteca estándar. Lee únicamente estos cuatro ficheros, con rutas relativas
a este script:

  catalog_master.json
  internal/provenance.json
  internal/conflicts.json
  internal/build_manifest.json

Sirve donde las fuentes XLSX y los CSV no están disponibles (por ejemplo, un
sandbox que solo copia ficheros de texto). No sustituye a verify_catalog.py, que
contrasta la maestra con la fuente principal celda a celda.

Uso:  python3 data/music-catalog/check_integrity.py
Éxito: una línea «INTEGRIDAD OK: 91 obras …» seguida de la cobertura por campo.
Fallo: «INTEGRIDAD FALLIDA: N errores», la lista de errores y código de salida 1.
"""

import hashlib
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
MASTER = HERE / "catalog_master.json"
PROV = HERE / "internal" / "provenance.json"
CONFLICTS = HERE / "internal" / "conflicts.json"
MANIFEST = HERE / "internal" / "build_manifest.json"

EXPECTED = 91
ISRC_RE = re.compile(r"^[A-Z]{2}[A-Z0-9]{3}\d{7}$")
AUDIO_EXT = {".mp3", ".wav", ".m4a", ".aif", ".aiff", ".flac", ".ogg", ".oga", ".aac", ".wma", ".opus", ".alac", ".mp4"}
STATUSES = {"original", "consolidado", "pendiente_revision", "pendiente_clasificacion"}
OBJECTIVE_FIELDS = ["title", "artists", "credits", "release.album", "release.date", "release.year", "release.type",
                    "release.track_number", "release.disc_number", "release.status", "duration_ms", "explicit",
                    "is_collaboration", "isrc", "spotify.track_id", "spotify.url", "apple_music.url",
                    "apple_music.track_id", "apple_music.collection_id", "apple_music.storefront",
                    "artwork.file", "artwork.web_file", "audio_ref"]
EDITORIAL_FIELDS = ["genre", "subgenre", "mood", "emotion", "energy", "tempo_bpm", "vocals_instrumental",
                    "vocal_type", "language", "theme", "use_scene"]
# Atributos subjetivos: deben estar vacíos salvo respaldo explícito en la procedencia.
SUBJECTIVE = ["genre", "subgenre", "mood", "emotion", "energy", "theme", "use_scene"]
# Claves internas prohibidas en el fichero público (subcadena, sin distinguir mayúsculas).
FORBIDDEN_KEY = re.compile(r"note|conflict|provenance|review", re.I)
# «status» solo se admite como release.status (dato público «released»), nunca como estado interno.
ALLOWED_STATUS_PATH = "release.status"


def get(w, path):
    node = w
    for part in path.split("."):
        node = node.get(part) if isinstance(node, dict) else None
    return node


def empty(v):
    return v in (None, [], "")


def main():
    errors, warnings = [], []
    try:
        master_bytes = MASTER.read_bytes()
        prov_bytes = PROV.read_bytes()
        conflicts_bytes = CONFLICTS.read_bytes()
        works = json.loads(master_bytes.decode("utf-8"))
        prov = json.loads(prov_bytes.decode("utf-8"))
        conflicts = json.loads(conflicts_bytes.decode("utf-8"))
        manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        print("INTEGRIDAD FALLIDA: 1 errores")
        print(f"  - no se pueden leer los ficheros de entrada: {e}")
        return 1

    # 1. exactamente 91 obras, igual que el manifiesto
    n = len(works) if isinstance(works, list) else -1
    if n != EXPECTED:
        errors.append(f"catalog_master.json tiene {n} obras, no {EXPECTED}")
    if manifest.get("works") != n:
        errors.append(f"el manifiesto declara {manifest.get('works')} obras y la maestra tiene {n}")
    if not isinstance(works, list):
        works = []

    # 2. id únicos
    ids = [w.get("id") for w in works]
    if not all(ids) or len(set(ids)) != len(ids):
        dup = sorted({i for i in ids if ids.count(i) > 1})
        errors.append(f"id vacíos o repetidos: {dup or 'id vacío'}")

    # 3. ISRC, Spotify ID y Apple Music URL no vacíos únicos; ISRC anómalos solo se informan
    for field in ("isrc", "spotify.track_id", "apple_music.url"):
        seen = {}
        for w in works:
            v = get(w, field)
            if not empty(v):
                seen.setdefault(v, []).append(w.get("id"))
        for v, owners in sorted(seen.items()):
            if len(owners) > 1:
                errors.append(f"{field} repetido: {v} en {', '.join(owners)}")
    for w in works:
        v = w.get("isrc")
        if not empty(v) and not ISRC_RE.match(v):
            warnings.append(f"ISRC con formato anómalo (no se corrige): {w.get('id')} = {v!r}")

    # 4. sha256 de las salidas frente al manifiesto
    declared = {o.get("name"): o.get("sha256") for o in manifest.get("outputs", [])}
    for name, data in (("catalog_master.json", master_bytes), ("provenance.json", prov_bytes),
                       ("conflicts.json", conflicts_bytes)):
        actual = hashlib.sha256(data).hexdigest()
        if name not in declared:
            errors.append(f"el manifiesto no declara el sha256 de {name}")
        elif declared[name] != actual:
            errors.append(f"sha256 de {name} ({actual[:12]}…) no coincide con el manifiesto ({str(declared[name])[:12]}…)")

    # 5. procedencia de cada obra y de cada campo objetivo con valor
    pw = prov.get("works", {})
    if set(pw) != set(ids):
        missing = sorted(set(ids) - set(pw))
        extra = sorted(set(pw) - set(ids))
        errors.append(f"provenance.json no cubre exactamente las obras (faltan {missing}, sobran {extra})")
    manifest_fields = [f.get("field") for f in manifest.get("objective_fields", [])]
    if manifest_fields != OBJECTIVE_FIELDS:
        errors.append("la lista de campos objetivos del manifiesto no coincide con la esperada")
    for w in works:
        fields = pw.get(w.get("id"), {}).get("fields", {})
        for f in OBJECTIVE_FIELDS:
            v = get(w, f)
            if empty(v):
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

    # 6. todo campo pendiente_revision tiene su conflicto en conflicts.json
    by_key = {}
    conflict_ids = [c.get("conflict_id") for c in conflicts]
    if len(set(conflict_ids)) != len(conflict_ids):
        errors.append("conflict_id repetidos en conflicts.json")
    for c in conflicts:
        by_key.setdefault((c.get("work_id"), c.get("field")), []).append(c)
        if c.get("work_id") not in pw:
            errors.append(f"conflicts.json {c.get('conflict_id')}: obra desconocida {c.get('work_id')}")
    by_cid = {c.get("conflict_id"): c for c in conflicts}
    for wid, entry in sorted(pw.items()):
        for f, p in sorted(entry.get("fields", {}).items()):
            if p.get("status") not in STATUSES:
                errors.append(f"{wid}: {f} con estado de procedencia no válido {p.get('status')!r}")
            for cid in p.get("conflicts", []):
                c = by_cid.get(cid)
                if c is None:
                    errors.append(f"{wid}: {f} cita el conflicto {cid}, que no está en conflicts.json")
                elif (c.get("work_id"), c.get("field")) != (wid, f):
                    errors.append(f"{wid}: {f} cita {cid}, que pertenece a {c.get('work_id')} / {c.get('field')}")
            if p.get("status") == "pendiente_revision":
                pending = [c for c in by_key.get((wid, f), []) if c.get("resolution") == "pendiente_manual"]
                if not pending:
                    errors.append(f"{wid}: {f} está en pendiente_revision sin conflicto pendiente_manual en conflicts.json")

    # 7. atributos subjetivos vacíos salvo respaldo explícito en la procedencia
    for w in works:
        ed = w.get("editorial")
        if not isinstance(ed, dict) or sorted(ed) != sorted(EDITORIAL_FIELDS):
            errors.append(f"{w.get('id')}: bloque editorial ausente o con campos inesperados")
            continue
        fields = pw.get(w["id"], {}).get("fields", {})
        for k in SUBJECTIVE:
            v = ed.get(k)
            if empty(v):
                continue
            p = fields.get(f"editorial.{k}", {})
            if p.get("status") != "original" or not p.get("original") or p.get("value") != v:
                errors.append(f"{w['id']}: editorial.{k} = {v!r} sin respaldo explícito en la procedencia")

    # 8. sin claves internas en catalog_master.json
    def walk(node, path):
        if isinstance(node, dict):
            for k, v in node.items():
                full = f"{path}{k}"
                if FORBIDDEN_KEY.search(k):
                    errors.append(f"clave interna en catalog_master.json: {full}")
                elif "status" in k.lower():
                    if full.split(".", 1)[-1] != ALLOWED_STATUS_PATH or v in STATUSES:
                        errors.append(f"clave de estado interna en catalog_master.json: {full} = {v!r}")
                walk(v, f"{full}.")
        elif isinstance(node, list):
            for item in node:
                walk(item, path)
    for w in works:
        walk(w, f"{w.get('id')}.")

    # 9. sin archivos de audio en data/music-catalog
    for p in sorted(HERE.rglob("*")):
        if p.is_file() and p.suffix.lower() in AUDIO_EXT:
            errors.append(f"archivo de audio dentro de data/music-catalog: {p.relative_to(HERE)}")

    # 10. cobertura calculada frente a la declarada en el manifiesto
    cov = [(f, sum(1 for w in works if not empty(get(w, f))))
           for f in OBJECTIVE_FIELDS + [f"editorial.{k}" for k in EDITORIAL_FIELDS]]
    declared_cov = {d.get("field"): d.get("with_value")
                    for d in manifest.get("objective_fields", []) + manifest.get("editorial_fields", [])}
    for f, have in cov:
        if declared_cov.get(f) != have:
            errors.append(f"cobertura de {f}: maestra {have}, manifiesto {declared_cov.get(f)}")

    if errors:
        print(f"INTEGRIDAD FALLIDA: {len(errors)} errores")
        for e in errors:
            print(f"  - {e}")
        return 1

    pend = sum(1 for c in conflicts if c.get("resolution") == "pendiente_manual")
    print(f"INTEGRIDAD OK: {n} obras, id únicos, ISRC/Spotify ID/Apple Music URL únicos, "
          f"sha256 coherentes con el manifiesto, {len(conflicts)} conflictos ({pend} pendientes)")
    for wmsg in warnings:
        print(f"AVISO: {wmsg}")
    print("Cobertura por campo (obras con valor / total):")
    for f, have in cov:
        print(f"  {f:28s} {have:3d}/{n}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
