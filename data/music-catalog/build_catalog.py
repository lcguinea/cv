#!/usr/bin/env python3
"""Genera la fuente maestra del catálogo musical publicado (91 obras).

Solo biblioteca estándar. Lee los XLSX originales en modo lectura (zipfile +
xml.etree) y escribe únicamente dentro de data/music-catalog/:

  catalog_master.json            datos públicos, solo metadata objetiva
  internal/provenance.json       trazabilidad por obra y por campo
  internal/conflicts.md|.csv     discrepancias entre fuentes
  internal/conflicts.json        mismas discrepancias, como lista de objetos
  internal/build_manifest.json   sha256 de fuentes y salidas, nº de obras y cobertura
  classification_template.xlsx   plantilla de clasificación manual
  classification_template.csv    mismo contenido en CSV (UTF-8 con BOM)

Aplica además las correcciones humanas explícitas de audio_ref de
audio_ref_corrections.json (resolución resuelto_humano, valor original en la procedencia).

Es determinista: sin marcas de tiempo, orden estable y ZIP con fecha fija.
Uso:  python3 data/music-catalog/build_catalog.py [--force-template]
"""

import csv
import hashlib
import io
import json
import os
import re
import sys
import unicodedata
import zipfile
from pathlib import Path
from urllib.parse import unquote, urlsplit, parse_qs
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
SRC_DIR = REPO / "One Page Luis Guinea"
ARTWORK_DIR = SRC_DIR / "artworks"
WEB_IMAGES_DIR = REPO / "assets" / "images"
INTERNAL = HERE / "internal"
# Correcciones humanas explícitas de audio_ref: los XLSX no se tocan; el valor original
# queda en la procedencia y la corrección en conflicts.* (resolución resuelto_humano).
AUDIO_REF_CORRECTIONS = HERE / "audio_ref_corrections.json"
AUDIO_REF_CORRECTIONS_SCHEMA = "audio-ref-corrections-v1"

EXPECTED_WORKS = 91

# Fuentes. La clave corta se usa en la procedencia y en los conflictos.
PRIMARY = ("P", "catalogo_sin_duplicados_con_isrc_prioridad.xlsx", "Released")
SECONDARY = [
    ("A", "catalogo_con_apple_urls.xlsx", "Sheet1"),
    ("S", "catalogo_con_isrc_desde_spotify_url.xlsx", "Sheet1"),
    ("D", "catalogo_isrc_desde_deezer.xlsx", "Sheet1"),
    ("C", "catalogo_completo_para_web_y_supervisores.xlsx", "Spotify"),
]
INVENTORIES = [
    "lista_archivos_audio_AnaGuinea.xlsx",
    "lista_archivos_audio_LuisGuinea.xlsx",
    "lista_archivos_audio_LukasEisenhart.xlsx",
    "lista_archivos_audio_RogelioEdel.xlsx",
    "lista_archivos_audio_Songwriting.xlsx",
]

# Columna de origen -> campo de la maestra (ruta con puntos).
SCALAR_MAP = {
    "title": ["Track Name"],
    "artists": ["Artists"],
    "release.album": ["Album"],
    "release.date": ["Release Date"],
    "release.year": ["Release Year"],
    "release.type": ["Album Type", "Release Type"],
    "release.track_number": ["Track Number"],
    "release.disc_number": ["Disc Number"],
    "duration_ms": ["Duration (ms)"],
    "explicit": ["Explicit"],
    "is_collaboration": ["Es colaboración"],
    "isrc": ["ISRC", "ISRC (from Spotify)", "ISRC_from_Deezer"],
    "spotify.url": ["Spotify URL"],
    "apple_music.url": ["Apple Music URL"],
}
ARTWORK_COL = "Artwork (URL or filename)"
AUDIO_COL = "Audio File (URL or filename)"
INTERNAL_ONLY = {"Popularity": "popularity"}
# Columnas editoriales de la plantilla antigua que se copian literalmente si
# alguna vez tienen valor. «Mood / Emotion» no se mapea: la guía no separa
# mood y emoción y elegir destino sería una inferencia.
EDITORIAL_MAP = {
    "Primary Genre": "genre",
    "Subgenres": "subgenre",
    "Secondary Mood": "mood",
    "BPM": "tempo_bpm",
    "Vocal Type": "vocal_type",
    "Languages": "language",
    "Theme": "theme",
    "Suggested Scene / Use": "use_scene",
}
EDITORIAL_FIELDS = [
    ("genre", list), ("subgenre", list), ("mood", list), ("emotion", list),
    ("energy", None), ("tempo_bpm", None), ("vocals_instrumental", None),
    ("vocal_type", list), ("language", list), ("theme", list), ("use_scene", list),
]
# Campos objetivos de la maestra (rutas con puntos) sobre los que se mide la cobertura.
OBJECTIVE_FIELDS = ["title", "artists", "credits", "release.album", "release.date", "release.year", "release.type",
                    "release.track_number", "release.disc_number", "release.status", "duration_ms", "explicit",
                    "is_collaboration", "isrc", "spotify.track_id", "spotify.url", "apple_music.url",
                    "apple_music.track_id", "apple_music.collection_id", "apple_music.storefront",
                    "artwork.file", "artwork.web_file", "audio_ref"]
MAPPED_COLS = ({c for cols in SCALAR_MAP.values() for c in cols}
               | {ARTWORK_COL, AUDIO_COL} | set(INTERNAL_ONLY) | set(EDITORIAL_MAP))

ISRC_RE = re.compile(r"^[A-Z]{2}[A-Z0-9]{3}\d{7}$")
SPOTIFY_RE = re.compile(r"^https://open\.spotify\.com/track/([A-Za-z0-9]{22})$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
RNS = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"


class BuildError(Exception):
    pass


# --------------------------------------------------------------------------
# Lectura XLSX (solo lectura)
# --------------------------------------------------------------------------

def col_index(ref):
    n = 0
    for ch in re.match(r"[A-Z]+", ref).group():
        n = n * 26 + ord(ch) - 64
    return n - 1


def read_xlsx(path, sheet_name):
    """Devuelve (cabeceras, filas). Cada fila: (nº fila, {cabecera: (valor, celda)})."""
    with zipfile.ZipFile(path) as z:
        shared = []
        if "xl/sharedStrings.xml" in z.namelist():
            for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall(NS + "si"):
                shared.append("".join(t.text or "" for t in si.iter(NS + "t")))
        wb = ET.fromstring(z.read("xl/workbook.xml"))
        rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        targets = {r.get("Id"): r.get("Target") for r in rels}
        target = None
        for s in wb.find(NS + "sheets"):
            if s.get("name") == sheet_name:
                target = targets[s.get(RNS + "id")].lstrip("/")
        if target is None:
            raise BuildError(f"{path.name}: no existe la hoja {sheet_name!r}")
        if not target.startswith("xl/"):
            target = "xl/" + target
        grid = {}
        for row in ET.fromstring(z.read(target)).iter(NS + "row"):
            cells = {}
            for c in row.findall(NS + "c"):
                kind, v = c.get("t"), c.find(NS + "v")
                if kind == "s" and v is not None:
                    val = shared[int(v.text)]
                elif kind == "inlineStr":
                    val = "".join(t.text or "" for t in c.iter(NS + "t"))
                elif v is not None:
                    val = v.text or ""
                else:
                    continue
                cells[col_index(c.get("r"))] = (val, c.get("r"))
            grid[int(row.get("r"))] = cells
    header_cells = grid.get(1, {})
    headers = {i: v for i, (v, _) in header_cells.items() if v.strip()}
    rows = []
    for rn in sorted(grid):
        if rn == 1:
            continue
        rec = {headers[i]: cell for i, cell in grid[rn].items() if i in headers}
        if any(v.strip() for v, _ in rec.values()):
            rows.append((rn, rec))
    return [headers[i] for i in sorted(headers)], rows


def rel(path):
    return Path(os.path.relpath(path, REPO)).as_posix()


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def nfc(s):
    return unicodedata.normalize("NFC", s)


def norm_text(s):
    s = unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", norm_text(s)).strip("-")


def spotify_id(url):
    m = SPOTIFY_RE.match((url or "").strip())
    return m.group(1) if m else None


# --------------------------------------------------------------------------
# Construcción
# --------------------------------------------------------------------------

class Builder:
    def __init__(self):
        self.sources = {}
        self.conflicts = []
        self.prov = {}
        self.raw_sources = {}
        self.out_of_scope = []
        self.observations = []
        self.artwork_hashes = {}

    # -- utilidades de procedencia ----------------------------------------
    def ref(self, key, rn, col, cell):
        _, fname, sheet = self.sources[key]["spec"]
        return {"source": key, "file": rel(SRC_DIR / fname), "sheet": sheet,
                "row": rn, "column": col, "cell": cell[1], "value": cell[0]}

    @staticmethod
    def compact(r):
        if "source" in r:
            return f"{r['source']}!{r['cell']}" if r.get("cell") else f"{r['source']}!fila {r['row']}"
        return f"{r['file']}›{r['sheet']}!fila {r['row']}"

    def set_prov(self, wid, field, status, value, sources, rule=None):
        """Procedencia compacta: celdas de la fuente principal con su valor original,
        referencias de otras celdas que coinciden y, con su valor, las que difieren."""
        self.raw_sources[(wid, field)] = sources
        entry = {"status": status, "value": value}
        original =[r for r in sources if r.get("source") == "P"]
        base = original[0]["value"].strip() if original and "value" in original[0] else None
        if original:
            entry["original"] = [{k: v for k, v in (("ref", self.compact(r)), ("column", r.get("column")),
                                                     ("value", r.get("value"))) if v is not None}
                                 for r in original]
        same, differ = [], []
        for r in sources:
            if r.get("source") == "P":
                continue
            if r.get("source") and "value" in r and r["value"].strip() != base:
                differ.append({"ref": self.compact(r), "column": r["column"], "value": r["value"]})
            else:
                same.append(self.compact(r))
        if same:
            entry["corroborated_by"] = same
        if differ:
            entry["differing"] = differ
        if rule:
            entry["rule"] = rule
        self.prov[wid]["fields"][field] = entry

    def add_conflict(self, wid, title, field, ctype, resolution, public_value, values, evidence):
        self.conflicts.append({
            "work_id": wid, "title": title, "field": field, "type": ctype,
            "resolution": resolution, "public_value": public_value,
            "values": values, "evidence": evidence,
        })

    # -- carga -------------------------------------------------------------
    def load(self):
        for key, fname, sheet in [PRIMARY] + SECONDARY:
            path = SRC_DIR / fname
            if not path.is_file():
                raise BuildError(f"No se encuentra la fuente {rel(path)}")
            headers, rows = read_xlsx(path, sheet)
            self.sources[key] = {"spec": (key, fname, sheet), "headers": headers,
                                 "rows": rows, "sha256": sha256(path)}
        self.inventory = {}
        self.inventory_meta = {}
        for fname in INVENTORIES:
            path = SRC_DIR / fname
            headers, rows = read_xlsx(path, "Sheet1")
            self.inventory_meta[fname] = {"file": rel(path), "sheet": "Sheet1",
                                          "rows": len(rows), "sha256": sha256(path)}
            for rn, rec in rows:
                full = rec.get("Full Path", ("", ""))[0].strip()
                if full:
                    self.inventory.setdefault(full, []).append(
                        {"file": rel(path), "sheet": "Sheet1", "row": rn})
        self.load_audio_corrections()
        self.artwork_files = {nfc(p.name): p for p in ARTWORK_DIR.iterdir()
                              if p.is_file() and p.suffix.lower() == ".jpg"}
        self.web_files = {nfc(p.name): p for p in WEB_IMAGES_DIR.iterdir()
                          if p.is_file() and p.suffix.lower() == ".webp"}

    def load_audio_corrections(self):
        self.audio_corrections, self.applied_corrections = {}, set()
        data = json.loads(AUDIO_REF_CORRECTIONS.read_text(encoding="utf-8"))
        self.audio_corrections_meta = {"file": rel(AUDIO_REF_CORRECTIONS), "sha256": sha256(AUDIO_REF_CORRECTIONS)}
        if data.get("schema") != AUDIO_REF_CORRECTIONS_SCHEMA or not isinstance(data.get("corrections"), list):
            raise BuildError(f"{rel(AUDIO_REF_CORRECTIONS)}: esquema no válido")
        for c in data["corrections"]:
            keys = ("work_id", "source_value", "corrected_value", "authority", "date", "statement")
            if not all(isinstance(c.get(k), str) and c[k].strip() for k in keys):
                raise BuildError(f"{rel(AUDIO_REF_CORRECTIONS)}: corrección incompleta {c.get('work_id')!r}")
            if "/" in c["corrected_value"] or "\\" in c["corrected_value"]:
                raise BuildError(f"{rel(AUDIO_REF_CORRECTIONS)}: corrected_value debe ser un nombre de fichero")
            if c["work_id"] in self.audio_corrections:
                raise BuildError(f"{rel(AUDIO_REF_CORRECTIONS)}: corrección repetida para {c['work_id']}")
            self.audio_corrections[c["work_id"]] = c

    # -- resolución genérica de un campo escalar ----------------------------
    def observations_for(self, sid, cols):
        obs = []
        for key in ["P"] + [k for k, _, _ in SECONDARY]:
            for rn, rec in self.by_id[key].get(sid, []):
                for col in cols:
                    if col in rec:
                        obs.append((key, rn, col, rec[col]))
        return obs

    def build(self):
        self.load()
        p_rows = self.sources["P"]["rows"]
        self.by_id = {}
        for key, src in self.sources.items():
            idx = {}
            for rn, rec in src["rows"]:
                sid = spotify_id(rec.get("Spotify URL", ("", ""))[0])
                idx.setdefault(sid, []).append((rn, rec))
            self.by_id[key] = idx

        if len(p_rows) != EXPECTED_WORKS:
            raise BuildError(
                f"La hoja principal {PRIMARY[1]} › {PRIMARY[2]} tiene {len(p_rows)} filas de datos, "
                f"no {EXPECTED_WORKS}. No se fuerza el número.")
        bad = [rn for rn, rec in p_rows if not spotify_id(rec.get("Spotify URL", ("", ""))[0])]
        if bad:
            raise BuildError(f"Filas principales sin URL de pista de Spotify válida: {bad}")
        dup = [s for s, v in self.by_id["P"].items() if len(v) > 1]
        if dup:
            raise BuildError(f"ID de Spotify repetidos en la fuente principal: {dup}")

        works = []
        for rn, rec in p_rows:
            works.append(self.build_work(rn, rec))
        ids = [w["id"] for w in works]
        if len(set(ids)) != len(ids):
            raise BuildError("Colisión de id derivados: " + ", ".join(sorted({i for i in ids if ids.count(i) > 1})))
        unapplied = sorted(set(self.audio_corrections) - self.applied_corrections)
        if unapplied:
            raise BuildError(f"{rel(AUDIO_REF_CORRECTIONS)}: correcciones sin obra con audio_ref: {unapplied}")

        self.dedupe(works, "isrc", lambda w: w["isrc"], lambda w: w.__setitem__("isrc", None))
        self.dedupe(works, "apple_music.url", lambda w: w["apple_music"]["url"], self.clear_apple)
        self.alternate_spotify_ids(works)
        self.audio_title_collisions(works)
        self.artwork_observations(works)
        self.duration_observations(works)
        self.annotate_isrc_candidates(works)
        works.sort(key=lambda w: w["id"])
        self.works = works
        return works

    def annotate_isrc_candidates(self, works):
        """Añade a la evidencia si un ISRC candidato de otra fuente ya es el de otra obra."""
        owners = {}
        for w in works:
            p_isrc = self.by_id["P"][w["spotify"]["track_id"]][0][1].get("ISRC", ("", ""))[0].strip()
            if p_isrc:
                owners.setdefault(p_isrc, []).append(w["id"])
        for c in self.conflicts:
            if c["field"] != "isrc" or c["type"] not in ("vacio_en_fuente_principal", "valores_distintos"):
                continue
            notes = []
            for v in c["values"]:
                val = v["value"].strip()
                if v["source"].startswith("P:") or not val:
                    continue
                other = [o for o in owners.get(val, []) if o != c["work_id"]]
                if other:
                    notes.append(f"El candidato {val} es el ISRC de otra obra en la fuente principal ({', '.join(other)}).")
                elif val != val.upper():
                    notes.append(f"El candidato {val} está en minúsculas; no se normaliza.")
            if notes:
                c["evidence"] += " " + " ".join(notes)

    def build_work(self, rn, rec):
        raw = lambda col: rec.get(col, ("", ""))[0].strip()
        title, artists_raw = raw("Track Name"), raw("Artists")
        artists = [a.strip() for a in artists_raw.split(", ")] if artists_raw else []
        year = raw("Release Year") or raw("Release Date")[:4]
        wid = "--".join([slugify(title), slugify(artists[0] if artists else ""), year])
        sid = spotify_id(raw("Spotify URL"))
        self.prov[wid] = {"primary_row": {"file": rel(SRC_DIR / PRIMARY[1]), "sheet": PRIMARY[2], "row": rn},
                          "spotify_track_id": sid, "fields": {}, "internal_only": {}, "unmapped": []}
        w = {
            "id": wid,
            "title": None,
            "artists": [],
            "credits": [],
            "release": {"album": None, "date": None, "year": None, "type": None,
                        "track_number": None, "disc_number": None, "status": "released"},
            "duration_ms": None,
            "explicit": None,
            "is_collaboration": None,
            "isrc": None,
            "spotify": {"track_id": None, "url": None},
            "apple_music": {"url": None, "track_id": None, "collection_id": None, "storefront": None},
            "artwork": {"file": None, "web_file": None},
            "audio_ref": None,
            "editorial": {name: ([] if kind is list else None) for name, kind in EDITORIAL_FIELDS},
        }
        self.set_prov(wid, "release.status", "consolidado", "released",
                      [{"source": "P", "file": rel(SRC_DIR / PRIMARY[1]), "sheet": PRIMARY[2], "row": rn}],
                      "Obra presente en la hoja «Released» (publicadas); la columna «Release Status» está vacía.")

        for field, cols in SCALAR_MAP.items():
            self.resolve_scalar(w, wid, title, sid, field, cols)

        # Spotify ID: derivado de la URL pública.
        if w["spotify"]["url"]:
            w["spotify"]["track_id"] = sid
            self.set_prov(wid, "spotify.track_id", "consolidado", sid,
                          self.raw_sources[(wid, "spotify.url")],
                          "Segmento track/<id> de «Spotify URL».")
        self.apple_derived(w, wid, title)
        self.check_year(w, wid, title)
        self.resolve_artwork(w, wid, title, sid, rn, rec)
        self.resolve_audio(w, wid, title, rn, rec)
        self.resolve_editorial(w, wid, title, rn, rec)
        self.internal_and_unmapped(wid, title, sid)
        return w

    def resolve_scalar(self, w, wid, title, sid, field, cols):
        obs = self.observations_for(sid, cols)
        primary_col = cols[0]
        p_obs = [o for o in obs if o[0] == "P" and o[2] == primary_col]
        p_raw = p_obs[0][3][0].strip() if p_obs else ""
        refs = [self.ref(k, rn, col, cell) for k, rn, col, cell in obs]

        placeholder = field == "apple_music.url" and p_raw == "0"
        norm = lambda v: None if (field == "apple_music.url" and v.strip() == "0") else (v.strip() or None)
        values = {}
        for k, rn, col, cell in obs:
            v = norm(cell[0])
            if v is not None:
                values.setdefault(v, []).append(self.ref(k, rn, col, cell))
        pv = norm(p_raw)
        conflict_values = [{"source": f"{r['source']}:{r['file']}›{r['sheet']}!{r['cell']}", "value": r["value"]}
                           for r in refs if r["value"].strip()]

        if pv is None:
            if not values:
                a_rows = self.by_id["A"].get(sid, [])
                if placeholder and a_rows and all(not r.get("Apple Music URL", ("", ""))[0].strip() for _, r in a_rows):
                    self.add_conflict(wid, title, field, "marcador_0_sin_url", "resuelto_auto", None, conflict_values,
                                      "«0» es un marcador de ausencia: en catalogo_con_apple_urls.xlsx (etapa anterior) "
                                      "la celda está vacía y ninguna fuente contiene una URL para esta pista.")
                    self.set_prov(wid, field, "consolidado", None,
                                  [r for r in refs if r["value"].strip() or r["source"] == "A"],
                                  "Valor «0» interpretado como ausencia de URL (celda vacía en la etapa anterior).")
                return
            self.add_conflict(wid, title, field, "vacio_en_fuente_principal", "pendiente_manual", None, conflict_values,
                              "La fuente principal no tiene valor y otra fuente sí. La consolidación posterior lo "
                              "dejó vacío sin constancia del motivo; no se rellena automáticamente.")
            self.set_prov(wid, field, "pendiente_revision", None, refs,
                          "Vacío en la fuente principal; candidato(s) en otras fuentes registrados en conflicts.")
            return

        public = self.cast(w, wid, title, field, pv, refs)
        if public is None:
            return
        others = [v for v in values if v != pv]
        if others:
            self.add_conflict(wid, title, field, "valores_distintos", "pendiente_manual", public, conflict_values,
                              "Las fuentes discrepan; se conserva el valor de la fuente principal marcado pendiente.")
            self.set_prov(wid, field, "pendiente_revision", public, refs,
                          "Discrepancia entre fuentes; valor de la fuente principal conservado.")
        else:
            rule = {
                "artists": "Cadena «Artists» dividida por «, ».",
                "explicit": "«0»/«1» convertido a booleano.",
                "is_collaboration": "«0»/«1» convertido a booleano (valor literal de «Es colaboración»).",
            }.get(field)
            self.set_prov(wid, field, "consolidado" if rule else "original", public, values[pv], rule)

    def cast(self, w, wid, title, field, pv, refs):
        """Convierte el valor principal al tipo público. Devuelve None si no es convertible."""
        def fail(reason):
            self.add_conflict(wid, title, field, "formato_no_valido", "pendiente_manual", None,
                              [{"source": "P", "value": pv}], reason)
            self.set_prov(wid, field, "pendiente_revision", None, refs, reason)
            return None
        if field in ("release.year", "release.track_number", "release.disc_number", "duration_ms"):
            if not pv.isdigit():
                return fail("Se esperaba un entero.")
            value = int(pv)
        elif field in ("explicit", "is_collaboration"):
            if pv not in ("0", "1"):
                return fail("Se esperaba 0 o 1.")
            value = pv == "1"
        elif field == "release.date":
            if not DATE_RE.match(pv):
                return fail("Se esperaba una fecha AAAA-MM-DD.")
            value = pv
        elif field == "artists":
            value = [a.strip() for a in pv.split(", ")]
        elif field == "apple_music.url":
            if not pv.startswith("https://music.apple.com/"):
                return fail("No es una URL de Apple Music.")
            value = pv
        else:
            value = pv
        parent, _, leaf = field.rpartition(".")
        (w[parent] if parent else w)[leaf] = value
        return value

    def apple_derived(self, w, wid, title):
        url = w["apple_music"]["url"]
        if not url:
            return
        parts = urlsplit(url)
        path = [unquote(p) for p in parts.path.split("/") if p]
        q = parse_qs(parts.query)
        src = self.raw_sources[(wid, "apple_music.url")]
        if len(path) >= 4 and path[1] == "album" and path[3].isdigit():
            w["apple_music"]["storefront"] = path[0]
            w["apple_music"]["collection_id"] = path[3]
            self.set_prov(wid, "apple_music.storefront", "consolidado", path[0], src, "Primer segmento de la ruta de la URL.")
            self.set_prov(wid, "apple_music.collection_id", "consolidado", path[3], src, "Segmento numérico tras el slug del álbum.")
        if q.get("i") and q["i"][0].isdigit():
            w["apple_music"]["track_id"] = q["i"][0]
            self.set_prov(wid, "apple_music.track_id", "consolidado", q["i"][0], src, "Parámetro i= de la URL.")
        # Observación objetiva: el slug de la URL no comparte ninguna palabra con título ni álbum.
        if len(path) >= 3:
            slug_words = set(norm_text(path[2]).split())
            ref_words = set(norm_text(f"{w['title'] or ''} {w['release']['album'] or ''}").split())
            if slug_words and not slug_words & ref_words:
                self.add_conflict(wid, title, "apple_music.url", "slug_no_coincide_con_titulo", "pendiente_manual", url,
                                  [{"source": "P", "value": url}, {"source": "P:Track Name", "value": w["title"]},
                                   {"source": "P:Album", "value": w["release"]["album"]}],
                                  f"El slug «{path[2]}» no comparte ninguna palabra con el título ni el álbum. "
                                  "Posible emparejamiento erróneo; no verificado en línea. Se conserva el valor.")
                self.prov[wid]["fields"]["apple_music.url"]["status"] = "pendiente_revision"
                self.prov[wid]["fields"]["apple_music.url"]["rule"] = "Slug sin relación textual con título/álbum; verificar."

    def clear_apple(self, w):
        for k in w["apple_music"]:
            w["apple_music"][k] = None
        for f in ("apple_music.storefront", "apple_music.collection_id", "apple_music.track_id"):
            self.prov[w["id"]]["fields"].pop(f, None)

    def check_year(self, w, wid, title):
        y, d = w["release"]["year"], w["release"]["date"]
        if y is not None and d and str(y) != d[:4]:
            self.add_conflict(wid, title, "release.year", "anio_distinto_de_fecha", "pendiente_manual", y,
                              [{"source": "P:Release Year", "value": str(y)}, {"source": "P:Release Date", "value": d}],
                              "El año no coincide con la fecha de lanzamiento.")
            self.prov[wid]["fields"]["release.year"]["status"] = "pendiente_revision"

    def resolve_artwork(self, w, wid, title, sid, rn, rec):
        refs = [self.ref(k, r, c, cell) for k, r, c, cell in self.observations_for(sid, [ARTWORK_COL])
                if cell[0].strip()]
        col_val = rec.get(ARTWORK_COL, ("", ""))[0].strip()
        col_base = nfc(col_val.replace("\\", "/").rsplit("/", 1)[-1]) if col_val else ""
        rule_name = nfc(f"{w['title']} - {w['artists'][0]}".replace("/", "_") + ".jpg") if w["title"] and w["artists"] else ""
        chosen, status, rule = None, None, None
        if col_base and col_base in self.artwork_files:
            chosen, status = col_base, "original"
            rule = "Nombre de fichero de la columna «Artwork» presente en artworks/."
        elif rule_name in self.artwork_files:
            chosen, status = rule_name, "consolidado"
            rule = ("La ruta de la columna «Artwork» no existe en el repositorio; se usa el único fichero "
                    "artworks/<Track Name> - <primer artista>.jpg («/» → «_»), coincidencia exacta en NFC.")
            self.add_conflict(wid, title, "artwork.file", "ruta_artwork_inexistente", "resuelto_auto", rel(ARTWORK_DIR / chosen),
                              [{"source": f"P:{ARTWORK_COL}", "value": col_val},
                               {"source": "artworks/", "value": chosen}],
                              f"«{col_base}» no existe en artworks/. Existe exactamente un fichero con el título y el "
                              "primer artista exactos de la obra.")
        elif col_val:
            self.add_conflict(wid, title, "artwork.file", "artwork_no_localizado", "pendiente_manual", None,
                              [{"source": f"P:{ARTWORK_COL}", "value": col_val}],
                              "Ni la ruta de la columna ni la convención de nombre localizan un fichero.")
            self.set_prov(wid, "artwork.file", "pendiente_revision", None, refs, "Artwork no localizado.")
            return
        else:
            return
        w["artwork"]["file"] = rel(ARTWORK_DIR / chosen)
        self.set_prov(wid, "artwork.file", status, w["artwork"]["file"], refs, rule)
        web = re.sub(r"\s", "-", re.sub(r"[^\w\s-]", "", chosen[:-4])) + ".webp"
        if web in self.web_files:
            w["artwork"]["web_file"] = rel(WEB_IMAGES_DIR / web)
            self.set_prov(wid, "artwork.web_file", "consolidado", w["artwork"]["web_file"], refs,
                          "Derivado .webp existente en assets/images/: nombre del JPG sin signos, espacios → «-».")

    def resolve_audio(self, w, wid, title, rn, rec):
        cell = rec.get(AUDIO_COL)
        if not cell or not cell[0].strip():
            return
        full = cell[0].strip()
        base = full.replace("\\", "/").rsplit("/", 1)[-1]
        w["audio_ref"] = base
        sources = [self.ref("P", rn, AUDIO_COL, cell)] + [
            dict(m, column="Full Path", value=full) for m in self.inventory.get(full, [])]
        rule = ("Solo el nombre de fichero de «Audio File»; la ruta completa queda en la procedencia. "
                + ("Ruta presente en un inventario de audio." if full in self.inventory
                   else "Ruta ausente de los inventarios de audio."))
        fix = self.audio_corrections.get(wid)
        if fix is not None:
            if fix["source_value"] != base:
                raise BuildError(f"{rel(AUDIO_REF_CORRECTIONS)}: {wid} corrige {fix['source_value']!r}, "
                                 f"pero la fuente principal dice {base!r}")
            w["audio_ref"] = fix["corrected_value"]
            self.applied_corrections.add(wid)
            rule = (f"Corrección humana explícita de {rel(AUDIO_REF_CORRECTIONS)} ({fix['authority']}, "
                    f"{fix['date']}): «{base}» de la fuente principal se sustituye por «{fix['corrected_value']}». "
                    f"{fix['statement']} La fuente original se conserva en «original».")
            self.add_conflict(wid, title, "audio_ref", "audio_ref_corregido_por_decision_humana", "resuelto_humano",
                              fix["corrected_value"],
                              [{"source": "P", "value": base},
                               {"source": rel(AUDIO_REF_CORRECTIONS), "value": fix["corrected_value"]}],
                              f"{fix['statement']} Decisión: {fix['authority']} ({fix['date']}). "
                              "Los XLSX no se modifican.")
        self.set_prov(wid, "audio_ref", "consolidado", w["audio_ref"], sources, rule)

    def resolve_editorial(self, w, wid, title, rn, rec):
        for col, name in EDITORIAL_MAP.items():
            cell = rec.get(col)
            if not cell or not cell[0].strip():
                continue
            val = cell[0].strip()
            ref = self.ref("P", rn, col, cell)
            if name == "tempo_bpm":
                if not val.isdigit():
                    self.add_conflict(wid, title, "editorial.tempo_bpm", "formato_no_valido", "pendiente_manual", None,
                                      [{"source": f"P:{col}", "value": val}], "BPM no entero.")
                    continue
                w["editorial"][name] = int(val)
            else:
                w["editorial"][name].append(val)
            self.set_prov(wid, f"editorial.{name}", "original", w["editorial"][name], [ref],
                          "Copia literal de la columna de la plantilla original.")
        for name, kind in EDITORIAL_FIELDS:
            f = f"editorial.{name}"
            if f not in self.prov[wid]["fields"]:
                self.set_prov(wid, f, "pendiente_clasificacion", w["editorial"][name], [],
                              "Sin dato en ninguna fuente. Clasificación manual pendiente.")

    def internal_and_unmapped(self, wid, title, sid):
        p_rec = self.by_id["P"][sid][0][1]
        for key, src in self.sources.items():
            for rn, rec in self.by_id[key].get(sid, []):
                for col, cell in rec.items():
                    if not cell[0].strip():
                        continue
                    if key != "P" and col in ({ARTWORK_COL, AUDIO_COL} | set(EDITORIAL_MAP)):
                        pv = p_rec.get(col, ("", ""))[0].strip()
                        if cell[0].strip() != pv:
                            field = {ARTWORK_COL: "artwork.file", AUDIO_COL: "audio_ref"}.get(
                                col, f"editorial.{EDITORIAL_MAP.get(col)}")
                            self.add_conflict(wid, title, field, "valor_distinto_en_fuente_secundaria",
                                              "pendiente_manual", None,
                                              [{"source": f"P:{col}", "value": pv}, {"source": f"{key}:{col}", "value": cell[0]}],
                                              "Una fuente secundaria tiene otro valor; no se usa automáticamente.")
                    elif col in INTERNAL_ONLY:
                        self.prov[wid]["internal_only"].setdefault(INTERNAL_ONLY[col], []).append(
                            {"ref": self.compact(self.ref(key, rn, col, cell)), "column": col, "value": cell[0]})
                    elif col not in MAPPED_COLS:
                        r = self.ref(key, rn, col, cell)
                        self.prov[wid]["unmapped"].append({"ref": self.compact(r), "column": col, "value": cell[0]})
                        field = "editorial.mood" if col == "Mood / Emotion" else f"source:{col}"
                        self.add_conflict(wid, title, field, "columna_sin_mapeo", "pendiente_manual", None,
                                          [{"source": f"{key}:{col}", "value": cell[0]}],
                                          "Valor en una columna sin destino automático; decidir manualmente.")

    # -- pasadas globales ---------------------------------------------------
    def dedupe(self, works, field, get, clear):
        groups = {}
        for w in works:
            v = get(w)
            if v:
                groups.setdefault(v, []).append(w)
        for value, group in sorted(groups.items()):
            if len(group) < 2:
                continue
            contested = [w for w in group if self.prov[w["id"]]["fields"][field]["status"] == "pendiente_revision"]
            keep = [w for w in group if w not in contested]
            drop = contested if len(keep) == 1 else group
            names = ", ".join(sorted(w["id"] for w in group))
            for w in drop:
                clear(w)
                p = self.prov[w["id"]]["fields"][field]
                p.update(status="pendiente_revision", value=None,
                         rule=f"Identificador compartido por varias obras ({names}); se vacía el valor público.")
                self.add_conflict(w["id"], w["title"], field, "identificador_duplicado", "pendiente_manual", None,
                                  [{"source": o["id"], "value": value} for o in group],
                                  "El mismo valor aparece en varias obras. "
                                  + ("Esta obra tiene además discrepancias entre fuentes; se conserva solo en la obra "
                                     "cuyo valor es coherente en todas las etapas." if len(keep) == 1 else
                                     "Todas las fuentes lo asignan a ambas; elegir una sería arbitrario, se vacía en todas."))

    def alternate_spotify_ids(self, works):
        by_key = {}
        for w in works:
            src = self.by_id["P"][w["spotify"]["track_id"]][0][1]
            k = tuple(src.get(c, ("", ""))[0].strip() for c in ("Track Name", "Artists", "Release Date"))
            by_key.setdefault(k, []).append(w)
        p_ids = set(self.by_id["P"])
        for key, _, _ in SECONDARY:
            for sid, rows in sorted(self.by_id[key].items(), key=lambda x: str(x[0])):
                if sid in p_ids:
                    continue
                for rn, rec in rows:
                    k = tuple(rec.get(c, ("", ""))[0].strip() for c in ("Track Name", "Artists", "Release Date"))
                    matches = by_key.get(k, [])
                    ref = self.ref(key, rn, "Spotify URL", rec.get("Spotify URL", ("", "")))
                    if len(matches) == 1:
                        w = matches[0]
                        self.add_conflict(w["id"], w["title"], "spotify.track_id", "id_spotify_alternativo",
                                          "pendiente_manual", w["spotify"]["track_id"],
                                          [{"source": "P", "value": w["spotify"]["track_id"]},
                                           {"source": f"{key}:{ref['file']}›{ref['sheet']}!{ref['cell']}", "value": sid}],
                                          "Otra fuente tiene un ID distinto con título, artistas y fecha idénticos "
                                          f"(duración {rec.get('Duration (ms)', ('',''))[0]} ms frente a "
                                          f"{w['duration_ms']} ms). Se conserva el ID de la fuente principal.")
                        p = self.prov[w["id"]]["fields"]["spotify.track_id"]
                        p["status"] = "pendiente_revision"
                        p["rule"] = "Existe un ID de Spotify alternativo en otra fuente; confirmar el oficial."
                    else:
                        self.out_of_scope.append((ref, k))

    def audio_title_collisions(self, works):
        titles = {}
        for w in works:
            titles.setdefault(norm_text(w["title"]), []).append(w)
        for w in works:
            if not w["audio_ref"]:
                continue
            stem = norm_text(w["audio_ref"].rsplit(".", 1)[0])
            others = [o for o in titles.get(stem, []) if norm_text(o["title"]) != norm_text(w["title"])]
            if others:
                self.add_conflict(w["id"], w["title"], "audio_ref", "audio_con_titulo_de_otra_obra", "pendiente_manual",
                                  w["audio_ref"], [{"source": "P", "value": w["audio_ref"]}] +
                                  [{"source": o["id"], "value": o["title"]} for o in others],
                                  "El nombre del fichero de audio coincide exactamente con el título de otra obra "
                                  "publicada. Se conserva la referencia, marcada pendiente.")
                p = self.prov[w["id"]]["fields"]["audio_ref"]
                p["status"] = "pendiente_revision"
                p["rule"] += " Nombre coincide con el título de otra obra; verificar."

    def artwork_observations(self, works):
        by_file, by_hash = {}, {}
        for w in works:
            f = w["artwork"]["file"]
            if f:
                by_file.setdefault(f, []).append(w["id"])
        for f in sorted(by_file):
            self.artwork_hashes[f] = sha256(REPO / f)
            by_hash.setdefault(self.artwork_hashes[f], []).append(f)
        for f, ids in sorted(by_file.items()):
            if len(ids) > 1:
                self.observations.append(f"El artwork `{f}` lo comparten {len(ids)} obras: {', '.join('`'+i+'`' for i in ids)}.")
        for h, files in sorted(by_hash.items()):
            if len(files) > 1:
                self.observations.append(
                    f"{len(files)} ficheros de artwork son idénticos byte a byte (sha256 `{h[:12]}…`): "
                    + ", ".join(f"`{Path(f).name}`" for f in files) + ".")

    def duration_observations(self, works):
        rounded = sorted(w["id"] for w in works if w["duration_ms"] and w["duration_ms"] % 1000 == 0)
        if rounded:
            self.observations.append(
                f"{len(rounded)} duraciones son múltiplos exactos de 1000 ms (las fuentes coinciden; puede que "
                "sean aproximadas): " + ", ".join(f"`{i}`" for i in rounded) + ".")


# --------------------------------------------------------------------------
# Salidas
# --------------------------------------------------------------------------

def dump_json(obj):
    return (json.dumps(obj, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


CONFLICT_COLS = ["conflict_id", "work_id", "title", "field", "type", "resolution",
                 "public_value", "values", "evidence"]


def conflicts_csv(conflicts):
    buf = io.StringIO()
    wr = csv.writer(buf, lineterminator="\n")
    wr.writerow(CONFLICT_COLS)
    for c in conflicts:
        wr.writerow([c["conflict_id"], c["work_id"], c["title"], c["field"], c["type"], c["resolution"],
                     "" if c["public_value"] is None else json.dumps(c["public_value"], ensure_ascii=False),
                     json.dumps(c["values"], ensure_ascii=False), c["evidence"]])
    return buf.getvalue().encode("utf-8")


def conflicts_json(conflicts):
    """Mismo contenido que conflicts.csv, con public_value y values como JSON nativo."""
    return dump_json([{k: c[k] for k in CONFLICT_COLS} for c in conflicts])


def get_path(w, path):
    node = w
    for part in path.split("."):
        node = node.get(part) if isinstance(node, dict) else None
    return node


def coverage(works, fields):
    return [{"field": f, "with_value": sum(1 for w in works if get_path(w, f) not in (None, [], "")),
             "total": len(works)} for f in fields]


def build_manifest(b, works, conflicts, outputs):
    """Manifiesto determinista: sin marcas de tiempo, solo contenido y huellas."""
    sources = []
    for key, fname, sheet in [PRIMARY] + SECONDARY:
        s = b.sources[key]
        sources.append({"key": key, "name": fname, "path": rel(SRC_DIR / fname), "sheet": sheet,
                        "role": "principal" if key == "P" else "contraste", "sha256": s["sha256"]})
    for fname in INVENTORIES:
        m = b.inventory_meta[fname]
        sources.append({"key": None, "name": fname, "path": m["file"], "sheet": m["sheet"],
                        "role": "inventario_audio", "sha256": m["sha256"]})
    fix = b.audio_corrections_meta
    sources.append({"key": None, "name": Path(fix["file"]).name, "path": fix["file"], "sheet": None,
                    "role": "correccion_humana", "sha256": fix["sha256"]})
    pend = sum(1 for c in conflicts if c["resolution"] == "pendiente_manual")
    human = sum(1 for c in conflicts if c["resolution"] == "resuelto_humano")
    return dump_json({
        "generated_by": "data/music-catalog/build_catalog.py",
        "works": len(works),
        "sources": sources,
        "artworks_read": [{"name": Path(f).name, "path": f, "sha256": h} for f, h in sorted(b.artwork_hashes.items())],
        "outputs": [{"name": Path(p).name, "path": rel(p), "sha256": hashlib.sha256(data).hexdigest()}
                    for p, data in outputs],
        "conflicts": {"total": len(conflicts), "resuelto_auto": len(conflicts) - pend - human,
                      "resuelto_humano": human, "pendiente_manual": pend},
        "objective_fields": coverage(works, OBJECTIVE_FIELDS),
        "editorial_fields": coverage(works, [f"editorial.{n}" for n, _ in EDITORIAL_FIELDS]),
    })


def md_cell(v):
    return str(v).replace("|", "\\|").replace("\n", " ")


def conflicts_md(b, conflicts, error=None):
    L = ["# Conflictos del catálogo musical publicado", "",
         "Generado por `build_catalog.py`. No editar a mano: se regenera en cada ejecución.", ""]
    if error:
        L += ["## ERROR: el catálogo no se ha generado", "", error, ""]
        return ("\n".join(L) + "\n").encode("utf-8")
    pend = [c for c in conflicts if c["resolution"] == "pendiente_manual"]
    auto = [c for c in conflicts if c["resolution"] == "resuelto_auto"]
    human = [c for c in conflicts if c["resolution"] == "resuelto_humano"]
    L += ["## Política", "",
          "- **resuelto_auto**: solo cuando la evidencia es inequívoca. La regla y la evidencia constan en cada fila.",
          "- **resuelto_humano**: corrección explícita de Luis Guinea declarada en `audio_ref_corrections.json`. "
          "Los XLSX no se modifican; el valor original consta en `values` y en `internal/provenance.json`.",
          "- **pendiente_manual**: el valor público conserva el de la fuente principal, salvo que la fuente principal "
          "esté vacía o que el valor duplique el identificador de otra obra. En esos casos el valor público queda "
          "vacío. En `internal/provenance.json` el campo figura como `pendiente_revision`.",
          "- No se corrige ningún nombre, URL, ISRC ni asociación por plausibilidad. Por ejemplo, los ISRC en "
          "minúsculas no se pasan a mayúsculas.",
          "", "## Resumen", "",
          f"- Registros: {len(conflicts)} ({len(auto)} resueltos automáticamente, "
          + (f"{len(human)} resueltos por decisión humana, " if human else "")
          + f"{len(pend)} pendientes de decisión manual).",
          "", "| Tipo | Campo | Resolución | Nº |", "|---|---|---|---|"]
    counts = {}
    for c in conflicts:
        k = (c["type"], c["field"], c["resolution"])
        counts[k] = counts.get(k, 0) + 1
    for (t, f, r), n in sorted(counts.items()):
        L.append(f"| `{t}` | `{f}` | {r} | {n} |")
    L += ["", "## Pendientes de decisión manual", "",
          "| ID | Obra | Campo | Tipo | Valor público | Valores en fuentes | Evidencia |", "|---|---|---|---|---|---|---|"]
    for c in pend:
        vals = "<br>".join(md_cell(f"{v['source']}: {v['value']}") for v in c["values"])
        pv = "—" if c["public_value"] is None else md_cell(json.dumps(c["public_value"], ensure_ascii=False))
        L.append(f"| {c['conflict_id']} | `{c['work_id']}`<br>{md_cell(c['title'])} | `{c['field']}` | `{c['type']}` "
                 f"| {pv} | {vals} | {md_cell(c['evidence'])} |")
    if human:
        L += ["", "## Resueltos por decisión humana", "",
              "| ID | Obra | Campo | Tipo | Valor público | Valores en fuentes | Evidencia |", "|---|---|---|---|---|---|---|"]
        for c in human:
            vals = "<br>".join(md_cell(f"{v['source']}: {v['value']}") for v in c["values"])
            L.append(f"| {c['conflict_id']} | `{c['work_id']}`<br>{md_cell(c['title'])} | `{c['field']}` "
                     f"| `{c['type']}` | {md_cell(json.dumps(c['public_value'], ensure_ascii=False))} | {vals} "
                     f"| {md_cell(c['evidence'])} |")
    L += ["", "## Resueltos automáticamente", "",
          "Los detalles por fila están en `conflicts.csv`.", ""]
    by_type = {}
    for c in auto:
        by_type.setdefault((c["type"], c["field"]), []).append(c)
    for (t, f), cs in sorted(by_type.items()):
        L.append(f"- `{t}` en `{f}`: {len(cs)} obras ({cs[0]['conflict_id']}–{cs[-1]['conflict_id']}). "
                 f"Evidencia tipo: {cs[0]['evidence']}")
    L += ["", "## Observaciones sin discrepancia entre fuentes", ""]
    L += [f"- {o}" for o in b.observations] or ["- Ninguna."]
    L += ["", "## Fuera de alcance", "",
          "- La hoja `Local` de `catalogo_sin_duplicados_con_isrc_prioridad.xlsx` (inéditos) no forma parte de las "
          "91 obras publicadas y no se procesa.",
          "- Los campos de derechos de la plantilla original (One Stop, License Type, Master/Publishing Owner, PRO, "
          "ISWC…) están vacíos en todas las fuentes."]
    if b.out_of_scope:
        L.append("- Filas de fuentes secundarias con un ID de Spotify que no está en las 91 y sin obra equivalente exacta:")
        L += [f"  - {r['file']} › {r['sheet']} fila {r['row']}: {k[0]} / {k[1]} / {k[2]}" for r, k in b.out_of_scope]
    return ("\n".join(L) + "\n").encode("utf-8")


# -- plantilla ---------------------------------------------------------------

REF_COLS = ["id", "Title", "Artists", "Year", "ISRC", "Spotify URL", "Apple Music URL"]
EDIT_COLS = [("Genre", "genre"), ("Subgenre", "subgenre"), ("Mood", "mood"), ("Emotion", "emotion"),
             ("Energy", "energy"), ("Tempo/BPM", "tempo_bpm"), ("Vocals/Instrumental", "vocals_instrumental"),
             ("Vocal Type", "vocal_type"), ("Language", "language"), ("Theme", "theme"),
             ("Use/Scene", "use_scene"), ("Credits", None), ("Classifier notes", None)]
TEMPLATE_HEADER = REF_COLS + [c for c, _ in EDIT_COLS]

INSTRUCTIONS = [
    "Plantilla de clasificación manual del catálogo publicado (91 obras)",
    "",
    "Generada por data/music-catalog/build_catalog.py a partir de catalog_master.json.",
    "Antes de rellenarla, guarda una copia con otro nombre (por ejemplo classification_filled.xlsx). "
    "El generador no sobrescribe esta plantilla si ha cambiado, pero trabajar sobre una copia es más seguro.",
    "",
    "COLUMNAS DE REFERENCIA (gris, A–G): id, Title, Artists, Year, ISRC, Spotify URL y Apple Music URL. Son de "
    "solo lectura: la hoja está protegida sin contraseña para evitar ediciones accidentales. La columna id es la "
    "clave con la que se reincorporará la clasificación: no la cambies. Puedes ordenar o filtrar filas.",
    "",
    "COLUMNAS EDITORIALES (blanco, H–T): Genre, Subgenre, Mood, Emotion, Energy, Tempo/BPM, "
    "Vocals/Instrumental, Vocal Type, Language, Theme, Use/Scene, Credits y Classifier notes.",
    "",
    "VALORES MÚLTIPLES: sepáralos con punto y coma. Ejemplo: Pop; Balada. Se admiten en Genre, Subgenre, Mood, "
    "Emotion, Vocal Type, Language, Theme y Use/Scene.",
    "VALOR ÚNICO: Energy, Tempo/BPM (entero, sin decimales) y Vocals/Instrumental.",
    "CREDITS: una persona por bloque, separados por punto y coma; dentro de cada bloque, el nombre, dos puntos y "
    "los roles separados por comas. Ejemplo: Luis Guinea: producer, composer; Ana Guinea: vocals",
    "CLASSIFIER NOTES: uso interno. Nunca se publican.",
    "",
    "Deja la celda vacía si no sabes el valor: vacío significa «sin clasificar», no «ninguno».",
    "Los vocabularios cerrados (Genre, Mood, Emotion, Theme, Use/Scene, Energy, Vocals/Instrumental…) todavía no "
    "están definidos. Anota los términos tal como los usarías; la taxonomía definitiva se fijará después y los "
    "valores se normalizarán contra ella al reincorporarlos. Consulta data/music-catalog/SCHEMA.md.",
    "",
    "Formato de entrega: XLSX, o CSV en UTF-8 con las mismas cabeceras.",
]


def xml_text(s):
    s = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", s)
    return escape(s)


def col_letter(i):
    s = ""
    i += 1
    while i:
        i, r = divmod(i - 1, 26)
        s = chr(65 + r) + s
    return s


def template_rows(works):
    rows = []
    for w in works:
        ed = w["editorial"]
        row = [w["id"], w["title"] or "", ", ".join(w["artists"]),
               "" if w["release"]["year"] is None else str(w["release"]["year"]),
               w["isrc"] or "", w["spotify"]["url"] or "", w["apple_music"]["url"] or ""]
        for _, key in EDIT_COLS:
            v = ed.get(key) if key else None
            row.append("; ".join(v) if isinstance(v, list) else ("" if v is None else str(v)))
        rows.append(row)
    return rows


def build_xlsx(rows):
    strings, index = [], {}

    def sidx(s):
        if s not in index:
            index[s] = len(strings)
            strings.append(s)
        return index[s]

    def sheet_xml(data, styles, widths, extra_view="", tail=""):
        out = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
               '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
               'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">',
               f'<sheetViews><sheetView workbookViewId="0">{extra_view}</sheetView></sheetViews>',
               '<sheetFormatPr defaultRowHeight="15"/><cols>']
        for i, wd in enumerate(widths):
            out.append(f'<col min="{i+1}" max="{i+1}" width="{wd}" customWidth="1"/>')
        out.append('</cols><sheetData>')
        for r, row in enumerate(data, start=1):
            out.append(f'<row r="{r}">')
            for c, val in enumerate(row):
                st = styles(r, c)
                ref = f"{col_letter(c)}{r}"
                if val == "":
                    out.append(f'<c r="{ref}" s="{st}"/>')
                else:
                    out.append(f'<c r="{ref}" s="{st}" t="s"><v>{sidx(val)}</v></c>')
            out.append('</row>')
        out.append('</sheetData>' + tail + '</worksheet>')
        return "".join(out)

    ncol = len(TEMPLATE_HEADER)
    nref = len(REF_COLS)
    last = f"{col_letter(ncol - 1)}{len(rows) + 1}"
    main = sheet_xml(
        [TEMPLATE_HEADER] + rows,
        lambda r, c: (1 if c < nref else 2) if r == 1 else (3 if c < nref else 4),
        [34, 34, 30, 8, 16, 30, 30] + [18] * (len(EDIT_COLS) - 2) + [36, 36],
        extra_view=f'<pane xSplit="{nref}" ySplit="1" topLeftCell="{col_letter(nref)}2" activePane="bottomRight" '
                   'state="frozen"/><selection pane="bottomRight" activeCell="H2" sqref="H2"/>',
        tail='<sheetProtection sheet="1" objects="1" scenarios="1" formatCells="0" formatColumns="0" '
             f'formatRows="0" sort="0" autoFilter="0"/><autoFilter ref="A1:{last}"/>'
             '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>')
    instr = sheet_xml([[line] for line in INSTRUCTIONS], lambda r, c: 5 if r == 1 else 6, [120],
                      tail='<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>')
    sst = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
           f'<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="{len(strings)}" '
           f'uniqueCount="{len(strings)}">']
    for s in strings:
        sp = ' xml:space="preserve"' if s != s.strip() else ""
        sst.append(f"<si><t{sp}>{xml_text(s)}</t></si>")
    sst.append("</sst>")
    styles = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
              '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
              '<fonts count="3"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font>'
              '<font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font>'
              '<font><b/><sz val="14"/><name val="Calibri"/><family val="2"/></font></fonts>'
              '<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
              '<fill><patternFill patternType="solid"><fgColor rgb="FFBFBFBF"/><bgColor indexed="64"/></patternFill></fill>'
              '<fill><patternFill patternType="solid"><fgColor rgb="FFEDEDED"/><bgColor indexed="64"/></patternFill></fill>'
              '<fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/><bgColor indexed="64"/></patternFill></fill></fills>'
              '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
              '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
              '<cellXfs count="7">'
              '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
              '<xf numFmtId="49" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1"/>'
              '<xf numFmtId="49" fontId="1" fillId="4" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1"/>'
              '<xf numFmtId="49" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1" applyNumberFormat="1"/>'
              '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyProtection="1">'
              '<protection locked="0"/></xf>'
              '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
              '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1">'
              '<alignment wrapText="1" vertical="top"/></xf>'
              '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
              '</styleSheet>')
    workbook = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
                'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
                '<bookViews><workbookView activeTab="0"/></bookViews><sheets>'
                '<sheet name="Classification" sheetId="1" r:id="rId1"/>'
                '<sheet name="Instrucciones" sheetId="2" r:id="rId2"/></sheets>'
                '<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'
                f"Classification!$A$1:${col_letter(ncol - 1)}${len(rows) + 1}</definedName></definedNames>"
                '</workbook>')
    wb_rels = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
               '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
               '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
               '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>'
               '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
               '<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>'
               '</Relationships>')
    root_rels = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                 '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                 '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
                 '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>'
                 '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>'
                 '</Relationships>')
    content_types = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                     '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
                     '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
                     '<Default Extension="xml" ContentType="application/xml"/>'
                     '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
                     '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
                     '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
                     '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
                     '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>'
                     '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>'
                     '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>'
                     '</Types>')
    core = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" '
            'xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Music catalog classification template</dc:title>'
            '<dc:creator>build_catalog.py</dc:creator></cp:coreProperties>')
    app = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
           '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">'
           '<Application>build_catalog.py</Application></Properties>')
    parts = [("[Content_Types].xml", content_types), ("_rels/.rels", root_rels),
             ("docProps/core.xml", core), ("docProps/app.xml", app),
             ("xl/workbook.xml", workbook), ("xl/_rels/workbook.xml.rels", wb_rels),
             ("xl/styles.xml", styles), ("xl/worksheets/sheet1.xml", main),
             ("xl/worksheets/sheet2.xml", instr), ("xl/sharedStrings.xml", "".join(sst))]
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for name, data in parts:
            info = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, data.encode("utf-8"))
    return buf.getvalue()


def build_csv(rows):
    buf = io.StringIO()
    wr = csv.writer(buf, lineterminator="\r\n")
    wr.writerow(TEMPLATE_HEADER)
    wr.writerows(rows)
    return ("\ufeff" + buf.getvalue()).encode("utf-8")


# --------------------------------------------------------------------------
# Autoverificación y escritura
# --------------------------------------------------------------------------

def self_check(works, prov, conflicts, xlsx_bytes, csv_bytes):
    errors = []
    if len(works) != EXPECTED_WORKS:
        errors.append(f"{len(works)} obras, se esperaban {EXPECTED_WORKS}")
    for field, get in [("id", lambda w: w["id"]), ("isrc", lambda w: w["isrc"]),
                       ("spotify.track_id", lambda w: w["spotify"]["track_id"]),
                       ("apple_music.url", lambda w: w["apple_music"]["url"])]:
        vals = [get(w) for w in works if get(w)]
        if len(vals) != len(set(vals)):
            errors.append(f"valores repetidos en {field}")
    if set(prov["works"]) != {w["id"] for w in works}:
        errors.append("provenance.json no cubre exactamente las obras de la maestra")
    text = json.dumps(works, ensure_ascii=False)
    for bad in ('"notes"', '"conflict', '"provenance"', '"review'):
        if bad in text:
            errors.append(f"clave interna {bad} en la maestra")
    csv_rows = list(csv.reader(io.StringIO(csv_bytes.decode("utf-8-sig"))))
    if len(csv_rows) != EXPECTED_WORKS + 1 or [r[0] for r in csv_rows[1:]] != [w["id"] for w in works]:
        errors.append("classification_template.csv no tiene una fila por obra")
    with zipfile.ZipFile(io.BytesIO(xlsx_bytes)) as z:
        if z.testzip() is not None:
            errors.append("classification_template.xlsx corrupto")
        rows = ET.fromstring(z.read("xl/worksheets/sheet1.xml")).iter(NS + "row")
        if sum(1 for _ in rows) != EXPECTED_WORKS + 1:
            errors.append("classification_template.xlsx no tiene una fila por obra")
    return errors


def write_if_changed(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists() or path.read_bytes() != data:
        path.write_bytes(data)


def main(argv):
    force_template = "--force-template" in argv
    b = Builder()
    try:
        works = b.build()
    except BuildError as e:
        write_if_changed(INTERNAL / "conflicts.md", conflicts_md(b, [], error=str(e)))
        print(f"ERROR: {e}", file=sys.stderr)
        return 1

    order = {w["id"]: i for i, w in enumerate(works)}
    by_wid = {w["id"]: w for w in works}
    for c in b.conflicts:
        if not c["field"].startswith("source:"):
            node = by_wid[c["work_id"]]
            for part in c["field"].split("."):
                node = node.get(part) if isinstance(node, dict) else None
            c["public_value"] = node if node not in ([], "") else None
    b.conflicts.sort(key=lambda c: (order[c["work_id"]], c["field"], c["type"],
                                    json.dumps(c["values"], ensure_ascii=False)))
    for i, c in enumerate(b.conflicts, start=1):
        c["conflict_id"] = f"C{i:03d}"
    for c in b.conflicts:
        f = b.prov[c["work_id"]]["fields"].get(c["field"])
        if f is not None:
            f.setdefault("conflicts", []).append(c["conflict_id"])
            # Un campo editorial con un conflicto pendiente deja de estar solo «sin clasificar».
            if c["resolution"] == "pendiente_manual" and f["status"] == "pendiente_clasificacion":
                f["status"] = "pendiente_revision"

    prov = {
        "generated_by": "data/music-catalog/build_catalog.py",
        "statuses": {
            "original": "Valor copiado tal cual de la fuente principal y coherente con las demás fuentes.",
            "consolidado": "Valor derivado o normalizado con una regla determinista e inequívoca (ver «rule»).",
            "pendiente_revision": "Discrepancia, ausencia de dato o sospecha documentada; requiere decisión manual. "
                                  "Siempre enlaza a un conflicto de conflicts.csv/conflicts.json.",
            "pendiente_clasificacion": "Campo editorial sin dato en ninguna fuente; lo clasificará el usuario a mano. "
                                       "No es un conflicto.",
        },
        "sources": {k: {"file": rel(SRC_DIR / s["spec"][1]), "sheet": s["spec"][2],
                        "data_rows": len(s["rows"]), "sha256": s["sha256"]}
                    for k, s in sorted(b.sources.items())},
        "audio_inventories": b.inventory_meta,
        "works": {w["id"]: b.prov[w["id"]] for w in works},
    }
    rows = template_rows(works)
    xlsx_bytes, csv_bytes = build_xlsx(rows), build_csv(rows)

    errors = self_check(works, prov, b.conflicts, xlsx_bytes, csv_bytes)
    if errors:
        for e in errors:
            print(f"ERROR: {e}", file=sys.stderr)
        return 1

    for name, data in (("classification_template.xlsx", xlsx_bytes), ("classification_template.csv", csv_bytes)):
        p = HERE / name
        if p.exists() and p.read_bytes() != data and not force_template:
            print(f"ERROR: {rel(p)} difiere de la versión generada (¿se ha rellenado?). No se sobrescribe. "
                  "Muévela o usa --force-template.", file=sys.stderr)
            return 1

    outputs = [(HERE / "catalog_master.json", dump_json(works)),
               (INTERNAL / "provenance.json", dump_json(prov)),
               (INTERNAL / "conflicts.json", conflicts_json(b.conflicts)),
               (INTERNAL / "conflicts.csv", conflicts_csv(b.conflicts)),
               (INTERNAL / "conflicts.md", conflicts_md(b, b.conflicts)),
               (HERE / "classification_template.xlsx", xlsx_bytes),
               (HERE / "classification_template.csv", csv_bytes)]
    for path, data in outputs:
        write_if_changed(path, data)
    # El manifiesto va al final: contiene el sha256 de todo lo anterior.
    write_if_changed(INTERNAL / "build_manifest.json", build_manifest(b, works, b.conflicts, outputs))

    pend = sum(1 for c in b.conflicts if c["resolution"] == "pendiente_manual")
    human = sum(1 for c in b.conflicts if c["resolution"] == "resuelto_humano")
    print(f"CATALOGO OK: {len(works)} obras, ids únicos, {len(b.conflicts)} conflictos registrados "
          f"({len(b.conflicts) - pend - human} resueltos automáticamente, {human} por decisión humana, "
          f"{pend} pendientes)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
