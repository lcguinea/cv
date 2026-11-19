#!/usr/bin/env python3
"""Spike Essentia · banco de clasificación humana (muestra Essentia de 15 obras + revisión humana).

Genera human_classification_bank.xlsx y .json a partir de:
  - catalog_master.json          metadata objetiva (solo lectura)
  - audio_links_sample15.json    catalog_category + vinculación (evidencia declarada)
  - out/raw_conserved/*.json     salida cruda de los modelos conservados (analyze_conserved.py)
  - human_review_decisions.json  32 clasificaciones históricas transcritas del documento humano
                                 y 8 decisiones humanas explícitas posteriores (evidence human_review),
                                 y sus relaciones obra/versión/asset. Una fila por clasificación;
                                 las obras de la muestra sin decisión humana conservan el bloque D vacío.
                                 Las sugerencias [IA] nunca rellenan ni corrigen el bloque D.

Solo biblioteca estándar (zipfile + xml.etree), reutilizando el mecanismo y
estilo de build_catalog.py (sheet_xml, sharedStrings, estilos, ZIP
determinista). No añade dependencias externas. No toca catalog_master.json
ni ningún fichero de /music/.

Separa con claridad tres bloques de columnas:
  A. Metadata objetiva de la obra e identidad de la revisión humana (gris, protegida)
  B. catalog_category (azul, protegida) — evidencia editorial de la carpeta
  C. Sugerencias automáticas de Essentia, prefijo "[IA]" (ámbar, protegida,
     nunca ground truth)
  D. Columnas humanas (blanco, editable), con los valores human_review
Hoja aparte "Relaciones": obra/versión/asset, ambigüedades y discrepancias.

Uso:
  python3 build_human_classification_bank.py
"""
import io
import json
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape
import re

HERE = Path(__file__).resolve().parent
CATALOG = HERE.parent.parent / "catalog_master.json"
LINKS = HERE / "audio_links_sample15.json"
RAW_DIR = HERE / "out" / "raw_conserved"
OUT_XLSX = HERE / "human_classification_bank.xlsx"
OUT_JSON = HERE / "human_classification_bank.json"
DECISIONS = HERE / "human_review_decisions.json"

CATEGORY_LABEL = {
    "artist": "artist (Cantautor)",
    "producer": "producer (Productor)",
    "instrumental": "instrumental (Instrumentales)",
    "co_write": "co_write (Coautorías)",
}

REF_COLS = ["work_id", "Title", "Artists", "Year", "Duration (s)", "ISRC", "Credits"]
# identidad de la clasificación humana: no es metadata de catálogo, pero tampoco se edita
REVIEW_COLS = ["review_id", "Reviewed Heading", "Reviewed Asset", "Catalog Link", "Catalog Link Detail"]
CATEGORY_COLS = ["catalog_category"]
SUGGESTION_COLS = [
    "[IA] Genre MAEST top1 (score)", "[IA] Genre MAEST top2 (score)", "[IA] Genre MAEST top3 (score)",
    "[IA] Genre MTG-Jamendo top1 (score)", "[IA] Genre MTG-Jamendo top2 (score)", "[IA] Genre MTG-Jamendo top3 (score)",
    "[IA] Key bgate", "[IA] Key temperley", "[IA] Key edma", "[IA] Key consenso",
    "[IA] BPM RhythmExtractor2013 (confianza)", "[IA] BPM Percival", "[IA] BPM TempoCNN",
    "[IA] BPM acuerdo/octava",
    "[IA] Instrumentación (>=0.15)", "[IA] % voz (frames>0.5)", "[IA] voice_instrumental (top, score)",
]
HUMAN_COLS = ["Genre", "Subgenre", "Mood", "Emotion", "Energy", "Tempo/BPM", "Tempo Class",
              "Vocals/Instrumental", "Vocal Type", "Language", "Theme", "Use/Scene",
              "Version Type", "Key", "Evidence", "Decision", "Notas"]
# campo de human_review_decisions.json -> columna humana; las listas se unen con "; " (TAXONOMY.md §1)
HUMAN_FIELD_COLS = [("genre", "Genre"), ("subgenre", "Subgenre"), ("mood", "Mood"), ("emotion", "Emotion"),
                    ("energy", "Energy"), ("tempo_bpm", "Tempo/BPM"), ("tempo_class", "Tempo Class"),
                    ("vocals_instrumental", "Vocals/Instrumental"), ("vocal_type", "Vocal Type"),
                    ("language", "Language"), ("theme", "Theme"), ("use_scene", "Use/Scene"),
                    ("version_type", "Version Type"), ("evidence", "Evidence")]
REL_COLS = ["relation_id", "type", "review_ids", "work_id", "version_type", "asset", "duration_s",
            "link_status", "statement"]
HEADER = REF_COLS + REVIEW_COLS + CATEGORY_COLS + SUGGESTION_COLS + HUMAN_COLS
N_REF = len(REF_COLS) + len(REVIEW_COLS) + len(CATEGORY_COLS)    # protegidas, gris/azul
N_SUGGESTION = len(SUGGESTION_COLS)                               # protegidas, ámbar
# el resto son humanas, editables

INSTRUCTIONS_SHEET = [
    "Banco de clasificación humana apoyado por Essentia (muestra de 15 obras + 40 clasificaciones human_review)",
    "",
    "REVISION HUMANA: las columnas del bloque D contienen 32 clasificaciones históricas aprobadas en "
    "One Page Luis Guinea/CLASIFICACION_HUMANA_MUSICA.md (evidence human_review, 2026-09-28), transcritas en "
    "human_review_decisions.json, más 8 decisiones humanas explícitas posteriores (#33–#40). Tienen autoridad "
    "sobre el bloque C. Una fila por clasificación: 'Antes de "
    "Irme' ocupa dos filas (una obra, versiones mariachi y acoustic_piano). 'Catalog Link' = unmapped significa "
    "que la decisión se conserva pero no se pudo asignar sin ambigüedad a una obra de catalog_master.json; el "
    "motivo está en 'Catalog Link Detail'. La hoja Relaciones recoge obra/versión/asset, ambigüedades y "
    "discrepancias (How Deep Is Your Love MP3/MP4, Agua de Mar/Aguita de Mar). Para cambiar una decisión humana, "
    "edita human_review_decisions.json y regenera: este fichero se sobrescribe.",
    "",
    "Generado por data/music-catalog/spikes/essentia/build_human_classification_bank.py.",
    "Experimental: no forma parte de classification_template.xlsx ni de catalog_master.json. "
    "Antes de rellenarlo, guarda una copia con otro nombre; el generador puede sobrescribir este fichero.",
    "",
    "BLOQUE A — METADATA OBJETIVA (gris, columnas A-G): work_id, Title, Artists, Year, Duration (s), ISRC, "
    "Credits. Solo lectura, viene de catalog_master.json; vacía si la clasificación no está mapeada. work_id es "
    "la clave para reincorporar la decisión. Columnas H-L: review_id, Reviewed Heading (encabezado literal del "
    "documento humano), Reviewed Asset, Catalog Link (mapped/unmapped) y Catalog Link Detail.",
    "",
    "BLOQUE B — catalog_category (azul, columna H): artist, producer, instrumental o co_write. Es la carpeta "
    "de 'One Page Luis Guinea/audios/' donde el usuario clasificó el audio (Cantautor/Productor/Instrumentales/"
    "Coautorías). Es evidencia editorial declarada por el titular, NO una predicción de audio, y es mutuamente "
    "excluyente. Está deliberadamente separada de Genre/Theme/Use-Scene y de los créditos objetivos: no la "
    "confundas con esas columnas. Detalle en CATALOG_CATEGORY.md.",
    "",
    "BLOQUE C — SUGERENCIAS AUTOMATICAS DE ESSENTIA (ámbar, prefijo '[IA]'): salida de los modelos conservados "
    "del spike (MAEST 30s-pw-2, EffNet-Discogs400 con las cabezas genre_discogs400/mtg_jamendo_genre/"
    "voice_instrumental/mtg_jamendo_instrument, TempoCNN, y el DSP RhythmExtractor2013 + PercivalBpmEstimator "
    "+ KeyExtractor). SON SUGERENCIAS, NUNCA GROUND TRUTH: no las copies tal cual en las columnas humanas sin "
    "escuchar la pista. Solo lectura.",
    "",
    "  Genre MAEST / MTG-Jamendo: top-3 estilos con su score (0-1), sin mapear a la taxonomía; para orientar, no "
    "para copiar literalmente como Genre.",
    "  Key bgate/temperley/edma: tonalidad y modo según cada perfil de KeyExtractor. 'Key consenso' indica "
    "cuántos de los 3 perfiles coinciden (3/3, 2/3 o 'sin acuerdo') y la tonalidad más repetida si la hay. Sin "
    "datos de referencia: la precisión no está medida (ver INFORME-SPIKE-ESSENTIA-20260928.md §6).",
    "  BPM: se muestran los tres estimadores por separado (RhythmExtractor2013 con su confianza 0-5,32, "
    "Percival, TempoCNN) y una columna de acuerdo/octava que dice si los tres coinciden (±4%), si hay indicio "
    "de error de octava (una lectura es aprox. el doble o la mitad de otra) o si discrepan sin relación de "
    "octava. Solo cuando el acuerdo es total conviene automatizar Tempo/BPM; en cualquier otro caso decide "
    "una persona.",
    "  Instrumentación: instrumentos con score >=0.15 de mtg_jamendo_instrument, informativo, fuera del "
    "esquema de 11 campos.",
    "  % voz: fracción de frames con score de voz > 0.5 (voice_instrumental). No distingue vocal de "
    "wordless_vocal, ni mide instrumental (la muestra no tiene audios de esa categoría vinculados). Se muestra "
    "también la etiqueta y score más alta del propio head voice_instrumental.",
    "",
    "BLOQUE D — COLUMNAS HUMANAS (blanco, editables): Genre, Subgenre, Mood, Emotion, Energy, Tempo/BPM, "
    "Tempo Class, Vocals/Instrumental, Vocal Type, Language, Theme, Use/Scene, Version Type, Key, Evidence, "
    "Decision, Notas. Valores múltiples separados por '; '. Key conserva la marca '(probable)' del documento. "
    "Un campo vacío es 'sin clasificar': no se rellena desde el bloque C, el título ni el nombre del fichero. "
    "No existe columna perceived_tempo: no hay vocabulario humano aprobado.",
    "",
    "DECISION: decisiones negativas literales del documento humano (separadas por ' | '). NOTAS: notas literales "
    "del documento humano (separadas por ' | ').",
    "",
    "RESOLVER DISCREPANCIAS DE BPM: si '[IA] BPM acuerdo/octava' no dice 'acuerdo 3/3', escucha la pista y "
    "marca el pulso a mano; no promedies los tres valores. Si dos valores difieren en un factor ~2, es "
    "probable un error de octava: elige el que sientas como el pulso principal, no el numérico más alto.",
    "RESOLVER DISCREPANCIAS DE KEY: key/scale no forma parte de los 11 campos del esquema; se ofrece solo como "
    "apoyo. Si los tres perfiles no coinciden, no la copies a ninguna columna del bloque D salvo que la "
    "verifiques de oído o con un instrumento.",
    "",
    "Ninguna celda de los bloques A, B o C debe copiarse mecánicamente al bloque D sin verificación humana.",
]


def norm(s):
    import unicodedata
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    return " ".join(re.sub(r"[^a-z0-9]+", " ", s).split())


def octave_related(a, b, tol=0.06):
    if not a or not b:
        return False
    for factor in (2.0, 0.5):
        if abs(a * factor - b) / b <= tol:
            return True
    return False


def bpm_agreement(rhythm_bpm, percival_bpm, tempocnn_bpm):
    vals = [rhythm_bpm, percival_bpm, tempocnn_bpm]
    lo, hi = min(vals), max(vals)
    if hi > 0 and (hi - lo) / hi <= 0.04:
        return "acuerdo 3/3"
    pairs = [("Rhythm~Percival", rhythm_bpm, percival_bpm), ("Rhythm~TempoCNN", rhythm_bpm, tempocnn_bpm),
             ("Percival~TempoCNN", percival_bpm, tempocnn_bpm)]
    oct_pairs = [name for name, a, b in pairs if octave_related(a, b)]
    if oct_pairs:
        return "posible error de octava (" + ", ".join(oct_pairs) + ")"
    return "sin acuerdo"


def key_consensus(results):
    from collections import Counter
    combos = [f"{r['key']} {r['scale']}" for r in results]
    counts = Counter(combos)
    top, n = counts.most_common(1)[0]
    if n == 3:
        return f"{top} (3/3)"
    if n == 2:
        return f"{top} (2/3)"
    return "sin acuerdo"


def fmt_top(scores, n):
    return [f"{s['label']} ({s['score']:.3f})" for s in scores[:n]]


def ref_values(work):
    if work is None:
        return {c: "" for c in REF_COLS}
    return {
        "work_id": work["id"],
        "Title": work["title"] or "",
        "Artists": ", ".join(work["artists"]),
        "Year": "" if work["release"]["year"] is None else str(work["release"]["year"]),
        "Duration (s)": "" if work.get("duration_ms") is None else f"{work['duration_ms'] / 1000:.1f}",
        "ISRC": work["isrc"] or "",
        "Credits": "; ".join(f"{c.get('name', '')}: {', '.join(c.get('roles', []))}" for c in work.get("credits", [])),
    }


def review_values(decision):
    if decision is None:
        return {c: "" for c in REVIEW_COLS}
    link = decision["catalog_link"]
    detail = link.get("detail") or ""
    if link.get("candidates"):
        detail += " | candidatos no confirmados: " + ", ".join(link["candidates"])
    return {
        "review_id": decision["review_id"],
        "Reviewed Heading": decision["heading"],
        "Reviewed Asset": decision.get("reviewed_asset") or "",
        "Catalog Link": link["status"],
        "Catalog Link Detail": detail,
    }


def flat(value):
    if value is None:
        return ""
    if isinstance(value, list):
        return "; ".join(str(v) for v in value)
    return str(value)


def human_values(decision):
    """Bloque D desde human_review_decisions.json. Lo ausente queda vacío: nunca se infiere."""
    out = {c: "" for c in HUMAN_COLS}
    if decision is None:
        return out
    vals = decision["values"]
    for field, col in HUMAN_FIELD_COLS:
        out[col] = flat(vals.get(field))
    if vals.get("key"):
        out["Key"] = vals["key"] + (f" ({vals['key_confidence']})" if vals.get("key_confidence") else "")
    out["Decision"] = " | ".join(decision.get("negative_decisions", []))
    out["Notas"] = " | ".join(decision.get("notes", []))
    return out


def relation_row(rel):
    return {
        "relation_id": rel["relation_id"],
        "type": rel["type"],
        "review_ids": "; ".join(rel["review_ids"]),
        "work_id": rel.get("work_id") or "",
        "version_type": rel.get("version_type") or "",
        "asset": rel.get("asset") or "",
        "duration_s": rel.get("duration_s") or "",
        "link_status": rel["link_status"],
        "statement": rel["statement"],
    }


def build_row(work, link, raw, decision):
    row = {c: "" for c in HEADER}
    row.update(ref_values(work))
    row.update(review_values(decision))
    if link is not None:
        row["catalog_category"] = link["catalog_category"]
    elif decision is not None:
        row["catalog_category"] = decision["values"].get("catalog_category", "")
    row.update(suggestion_values(raw))
    row.update(human_values(decision))
    return row


def suggestion_values(raw):
    """Bloque C ([IA]): evidencia automática separada; no toca el bloque D."""
    if raw is None:
        return {c: "" for c in SUGGESTION_COLS}

    maest = fmt_top(raw["raw"]["maest_discogs400"]["scores"], 3)
    jamendo = fmt_top(raw["raw"]["mtg_jamendo_genre"]["scores"], 3)
    keys = {k["profile"]: k for k in raw["raw"]["key"]["results"]}

    r_bpm = raw["raw"]["rhythm"]["bpm"]
    r_conf = raw["raw"]["rhythm"]["confidence"]
    p_bpm = raw["raw"]["tempo_second_opinions"]["percival"]["bpm"]
    t_bpm = raw["raw"]["tempo_second_opinions"]["tempocnn"]["global_bpm"]

    instr = raw["raw"]["mtg_jamendo_instrument"]["scores"]
    instr_txt = ", ".join(f"{s['label']} {s['score']:.2f}" for s in instr if s["score"] >= 0.15) or "(ninguno >=0.15)"

    vi = raw["raw"]["voice_instrumental"]
    vi_top = vi["scores"][0]

    return {
        "[IA] Genre MAEST top1 (score)": maest[0] if len(maest) > 0 else "",
        "[IA] Genre MAEST top2 (score)": maest[1] if len(maest) > 1 else "",
        "[IA] Genre MAEST top3 (score)": maest[2] if len(maest) > 2 else "",
        "[IA] Genre MTG-Jamendo top1 (score)": jamendo[0] if len(jamendo) > 0 else "",
        "[IA] Genre MTG-Jamendo top2 (score)": jamendo[1] if len(jamendo) > 1 else "",
        "[IA] Genre MTG-Jamendo top3 (score)": jamendo[2] if len(jamendo) > 2 else "",
        "[IA] Key bgate": f"{keys['bgate']['key']} {keys['bgate']['scale']} ({keys['bgate']['strength']:.2f})",
        "[IA] Key temperley": f"{keys['temperley']['key']} {keys['temperley']['scale']} ({keys['temperley']['strength']:.2f})",
        "[IA] Key edma": f"{keys['edma']['key']} {keys['edma']['scale']} ({keys['edma']['strength']:.2f})",
        "[IA] Key consenso": key_consensus(raw["raw"]["key"]["results"]),
        "[IA] BPM RhythmExtractor2013 (confianza)": f"{r_bpm:.2f} ({r_conf:.2f})",
        "[IA] BPM Percival": f"{p_bpm:.2f}",
        "[IA] BPM TempoCNN": f"{t_bpm:.2f}",
        "[IA] BPM acuerdo/octava": bpm_agreement(r_bpm, p_bpm, t_bpm),
        "[IA] Instrumentación (>=0.15)": instr_txt,
        "[IA] % voz (frames>0.5)": f"{vi['frames']['voice_gt_0_5_fraction'] * 100:.1f}%",
        "[IA] voice_instrumental (top, score)": f"{vi_top['label']} ({vi_top['score']:.3f})",
    }


# --------------------------------------------------------------------------
# XLSX (zipfile + xml.etree, estilo build_catalog.py)
# --------------------------------------------------------------------------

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


def build_xlsx(rows, rel_rows):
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

    ncol = len(HEADER)
    a = len(REF_COLS) + len(REVIEW_COLS)
    b = a + len(CATEGORY_COLS)
    c_end = b + len(SUGGESTION_COLS)
    last = f"{col_letter(ncol - 1)}{len(rows) + 1}"

    def style_for(r, c):
        if r == 1:
            if c < a:
                return 1   # header ref, gris
            if c < b:
                return 2   # header category, azul
            if c < c_end:
                return 3   # header sugerencias IA, ambar
            return 4       # header humano, verde
        if c < b:
            return 5       # dato ref/category, gris claro, protegido
        if c < c_end:
            return 6       # dato sugerencia IA, ambar claro, protegido
        return 7           # dato humano, blanco, editable

    main = sheet_xml(
        [HEADER] + rows, style_for,
        [30] * a + [22] * len(CATEGORY_COLS) + [26] * len(SUGGESTION_COLS) + [16] * len(HUMAN_COLS),
        extra_view=f'<pane xSplit="{b}" ySplit="1" topLeftCell="{col_letter(b)}2" activePane="bottomRight" '
                   f'state="frozen"/><selection pane="bottomRight" activeCell="{col_letter(b)}2" sqref="{col_letter(b)}2"/>',
        tail='<sheetProtection sheet="1" objects="1" scenarios="1" formatCells="0" formatColumns="0" '
             f'formatRows="0" sort="0" autoFilter="0"/><autoFilter ref="A1:{last}"/>'
             '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>')
    instr = sheet_xml([[line] for line in INSTRUCTIONS_SHEET], lambda r, c: 8 if r == 1 else 9, [130],
                      tail='<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>')
    relations = sheet_xml([REL_COLS] + rel_rows, lambda r, c: 1 if r == 1 else 5,
                          [12, 22, 12, 44, 16, 40, 12, 24, 110],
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
              '<fills count="8">'
              '<fill><patternFill patternType="none"/></fill>'
              '<fill><patternFill patternType="gray125"/></fill>'
              '<fill><patternFill patternType="solid"><fgColor rgb="FFBFBFBF"/><bgColor indexed="64"/></patternFill></fill>'  # 2 header gris
              '<fill><patternFill patternType="solid"><fgColor rgb="FFBDD7EE"/><bgColor indexed="64"/></patternFill></fill>'  # 3 header azul
              '<fill><patternFill patternType="solid"><fgColor rgb="FFFFD966"/><bgColor indexed="64"/></patternFill></fill>'  # 4 header ambar
              '<fill><patternFill patternType="solid"><fgColor rgb="FFC6E0B4"/><bgColor indexed="64"/></patternFill></fill>'  # 5 header verde
              '<fill><patternFill patternType="solid"><fgColor rgb="FFEDEDED"/><bgColor indexed="64"/></patternFill></fill>'  # 6 dato gris claro
              '<fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/><bgColor indexed="64"/></patternFill></fill>'  # 7 dato ambar claro
              '</fills>'
              '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
              '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
              '<cellXfs count="10">'
              '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'                                                    # 0
              '<xf numFmtId="49" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1"/>'  # 1 header ref
              '<xf numFmtId="49" fontId="1" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1"/>'  # 2 header category
              '<xf numFmtId="49" fontId="1" fillId="4" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1"/>'  # 3 header IA
              '<xf numFmtId="49" fontId="1" fillId="5" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1"/>'  # 4 header humano
              '<xf numFmtId="49" fontId="0" fillId="6" borderId="0" xfId="0" applyFill="1" applyNumberFormat="1"/>'               # 5 dato ref/category
              '<xf numFmtId="49" fontId="0" fillId="7" borderId="0" xfId="0" applyFill="1" applyNumberFormat="1"/>'               # 6 dato IA
              '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyProtection="1">'          # 7 dato humano
              '<protection locked="0"/></xf>'
              '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>'                                       # 8 titulo instrucciones
              '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1">'                                   # 9 texto instrucciones
              '<alignment wrapText="1" vertical="top"/></xf>'
              '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
              '</styleSheet>')

    workbook = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
                'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
                '<bookViews><workbookView activeTab="0"/></bookViews><sheets>'
                '<sheet name="Human Classification" sheetId="1" r:id="rId1"/>'
                '<sheet name="Instrucciones" sheetId="2" r:id="rId2"/>'
                '<sheet name="Relaciones" sheetId="3" r:id="rId5"/></sheets>'
                '<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'
                f"'Human Classification'!$A$1:${col_letter(ncol - 1)}${len(rows) + 1}</definedName></definedNames>"
                '</workbook>')
    wb_rels = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
               '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
               '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
               '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>'
               '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
               '<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>'
               '<Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>'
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
                     '<Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
                     '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
                     '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>'
                     '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>'
                     '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>'
                     '</Types>')
    core = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" '
            'xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Human classification bank (Essentia-assisted)</dc:title>'
            '<dc:creator>build_human_classification_bank.py</dc:creator></cp:coreProperties>')
    app = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
           '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">'
           '<Application>build_human_classification_bank.py</Application></Properties>')
    parts = [("[Content_Types].xml", content_types), ("_rels/.rels", root_rels),
             ("docProps/core.xml", core), ("docProps/app.xml", app),
             ("xl/workbook.xml", workbook), ("xl/_rels/workbook.xml.rels", wb_rels),
             ("xl/styles.xml", styles), ("xl/worksheets/sheet1.xml", main),
             ("xl/worksheets/sheet2.xml", instr), ("xl/worksheets/sheet3.xml", relations),
             ("xl/sharedStrings.xml", "".join(sst))]
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for name, data in parts:
            info = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, data.encode("utf-8"))
    return buf.getvalue()


def collect():
    """Contenido completo del banco (lo que se escribe en el JSON). No escribe nada."""
    works = {w["id"]: w for w in json.load(open(CATALOG, encoding="utf-8"))}
    links = {link["work_id"]: link for link in json.load(open(LINKS, encoding="utf-8"))["selected"]}
    decisions = json.load(open(DECISIONS, encoding="utf-8"))
    missing_raw = []

    def raw_for(work_id):
        raw_path = RAW_DIR / f"{work_id}.json"
        if raw_path.exists():
            return json.load(open(raw_path, encoding="utf-8"))
        missing_raw.append(work_id)
        return None

    rows_dicts = []
    used = set()
    # Una fila por clasificación: 01..32 conservan el orden del documento histórico y
    # 33..40 son decisiones humanas explícitas posteriores.
    for d in decisions["classifications"]:
        wid = d["catalog_link"].get("work_id")
        work = works[wid] if wid else None
        link = links.get(wid) if wid else None
        raw = None
        if link is not None:
            used.add(wid)
            raw = raw_for(wid)
        rows_dicts.append(build_row(work, link, raw, d))
    # obras de la muestra Essentia sin decisión humana: bloque D vacío
    for wid in sorted(set(links) - used, key=lambda w: (links[w]["catalog_category"], w)):
        rows_dicts.append(build_row(works[wid], links[wid], raw_for(wid), None))

    classifications = decisions["classifications"]
    return {
        "generated_by": "build_human_classification_bank.py",
        "sample_size": len(links),
        "human_review": {
            "source": decisions["source"],
            "review_date": decisions["review_date"],
            "evidence": decisions["evidence"],
            "count": len(classifications),
            "mapped": sum(1 for d in classifications if d["catalog_link"]["status"] == "mapped"),
            "unmapped": sum(1 for d in classifications if d["catalog_link"]["status"] == "unmapped"),
        },
        "missing_raw_output": missing_raw,
        "columns": {"metadata_objetiva": REF_COLS, "revision_humana_identidad": REVIEW_COLS,
                    "catalog_category": CATEGORY_COLS, "sugerencias_automaticas_essentia": SUGGESTION_COLS,
                    "columnas_humanas": HUMAN_COLS, "relaciones": REL_COLS},
        "rows": rows_dicts,
        "human_review_decisions": classifications,
        "relations": decisions["relations"],
    }


def main():
    payload = collect()
    missing_raw = payload["missing_raw_output"]
    if missing_raw:
        print(f"AVISO: {len(missing_raw)} obras sin salida cruda todavia, se dejan vacias las columnas [IA]: "
              f"{', '.join(missing_raw)}")

    rows = [[str(d[h]) for h in HEADER] for d in payload["rows"]]
    rel_rows = [[relation_row(r)[h] for h in REL_COLS] for r in payload["relations"]]

    OUT_XLSX.write_bytes(build_xlsx(rows, rel_rows))
    with open(OUT_JSON, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2)

    hr = payload["human_review"]
    print(f"OK: {len(rows)} filas ({hr['count']} clasificaciones human_review: {hr['mapped']} mapeadas, "
          f"{hr['unmapped']} sin mapear; muestra Essentia {payload['sample_size']}), "
          f"{len(rel_rows)} relaciones -> {OUT_XLSX.name}, {OUT_JSON.name}")


if __name__ == "__main__":
    main()
