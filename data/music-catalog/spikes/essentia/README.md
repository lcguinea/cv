# Banco de clasificación humana apoyado por Essentia

Estado: **experimental**. Vive solo en `data/music-catalog/spikes/essentia/`.
No sustituye a `classification_template.xlsx`, no se ha reincorporado a
`catalog_master.json` y no es consumido por `/music/`. Sin commit, push ni
deploy hasta que se decida adoptarlo (ver §8 del informe del spike sobre la
licencia AGPLv3/CC BY-NC).

## Qué es

Una muestra de **15 obras** del catálogo (91 obras en total), cada una con
un audio local en `One Page Luis Guinea/audios/` vinculado de forma
inequívoca por nombre y duración, analizadas con los modelos de Essentia
que el spike recomendó conservar. El banco combina esa metadata y esas
sugerencias en una hoja de cálculo pensada para que una persona la revise
y decida, **no** para tomar las predicciones como clasificación final.

Ficheros:

- `human_classification_bank.xlsx` — el banco, para trabajar en Excel/
  Numbers/LibreOffice.
- `human_classification_bank.json` — la misma información en JSON, con la
  misma separación de columnas.
- `build_human_classification_bank.py` — el generador (solo `zipfile` +
  `xml.etree`, sin dependencias nuevas).
- `CATALOG_CATEGORY.md` — la dimensión `catalog_category` en detalle.
- `INFORME-SPIKE-ESSENTIA-20260928.md` — el spike técnico original
  (instalación, modelos, licencias, coste).
- `estado/clasificacion-humana-essentia-diagnostico.md` (fuera de esta
  carpeta) — el reporte de la iteración que hizo la vinculación y esta
  ejecución del banco.

## Las cuatro categorías de `catalog_category`

Vienen de las cuatro subcarpetas que el propio Luis Guinea usa para
organizar sus audios en `One Page Luis Guinea/audios/`. Es un dato
**editorial**, declarado por la carpeta, no una predicción de Essentia:

| ID | Carpeta | Qué significa |
|---|---|---|
| `artist` | `Cantautor` | Canciones propias como cantautor |
| `producer` | `Productor` | Producciones a terceros |
| `instrumental` | `Instrumentales` | Instrumentales |
| `co_write` | `Coautorías` | Coautorías |

Es mutuamente excluyente y está separada de `Genre`, `Subgenre`, `Mood`,
`Theme`, `Use/Scene` y de los créditos objetivos del catálogo: describe el
rol profesional bajo el que se archivó el audio, no el sonido ni el uso de
la obra. Detalle completo, reglas y límites en `CATALOG_CATEGORY.md`.

## Cómo está organizado el XLSX

Una hoja de datos (`Human Classification`), una hoja `Instrucciones` y
una hoja `Relaciones` (obra/versión/asset, ambigüedades y discrepancias,
R01–R10). Las columnas de `Human Classification` se agrupan en 4 bloques, con color y
protección de hoja para que no se editen por accidente los tres primeros:

| Bloque | Columnas | Color | Editable |
|---|---|---|---|
| A. Metadata objetiva | `work_id`, Title, Artists, Year, Duration (s), ISRC, Credits | gris | no |
| B. `catalog_category` | `catalog_category` | azul | no |
| C. Sugerencias automáticas (prefijo `[IA]`) | ver tabla abajo | ámbar | no |
| D. Columnas humanas | ver tabla abajo | blanco | **sí** |

La hoja tiene protección sin contraseña (evita ediciones accidentales en
A-C) y las columnas del bloque D quedan desbloqueadas para escribir. `work_id`
es la clave para volver a cruzar la decisión humana con el catálogo.

### Bloque C — columnas `[IA]` (sugerencias, nunca ground truth)

| Columna | De dónde sale | Cómo leerla |
|---|---|---|
| `[IA] Genre MAEST top1/2/3 (score)` | `discogs-maest-30s-pw-2`, 400 estilos Discogs, ventanas de 30 s | Score 0-1, sin mapear a la taxonomía del catálogo. La señal más fiable del spike (acuerdo 3/3 con los otros dos modelos en la muestra inicial de 5), pero sin datos de referencia medidos aún en estas 15. |
| `[IA] Genre MTG-Jamendo top1/2/3 (score)` | `mtg_jamendo_genre-discogs-effnet-1`, 87 géneros | Segunda opinión de género, vocabulario distinto (MTG-Jamendo, no Discogs). |
| `[IA] Key bgate / temperley / edma` | `KeyExtractor` con tres perfiles | Tonalidad + modo + fuerza (0-1) por perfil. Fuera del esquema de 11 campos; experimental. |
| `[IA] Key consenso` | Comparación de los tres perfiles | `X (3/3)` si los tres coinciden, `X (2/3)` si coinciden dos, `sin acuerdo` si los tres difieren. |
| `[IA] BPM RhythmExtractor2013 (confianza)` | `RhythmExtractor2013`, método `multifeature` | BPM + confianza en escala 0-5,32 (>3,5 excelente, 1,5-3,5 buena, <1 muy baja). |
| `[IA] BPM Percival` | `PercivalBpmEstimator` | Segunda opinión de tempo, sin confianza. |
| `[IA] BPM TempoCNN` | `TempoCNN` (`deeptemp-k16-3`) | Tercera opinión de tempo. |
| `[IA] BPM acuerdo/octava` | Comparación de los tres | `acuerdo 3/3` si los tres coinciden dentro de ±4%; `posible error de octava (…)` si algún par es ~2x o ~0,5x del otro; `sin acuerdo` en el resto. Solo con `acuerdo 3/3` conviene tratar el BPM como automatizable (ver §7 del informe del spike). |
| `[IA] Instrumentación (>=0.15)` | `mtg_jamendo_instrument-discogs-effnet-1` | Instrumentos con score ≥0,15. Informativo, fuera del esquema. |
| `[IA] % voz (frames>0.5)` | `voice_instrumental`, fracción de frames | % de frames con score de voz >0,5. Más robusto que la media (no se diluye con intros instrumentales), pero no distingue `vocal` de `wordless_vocal`. |
| `[IA] voice_instrumental (top, score)` | Mismo head, etiqueta con mayor score medio | `voice` o `instrumental` con su score medio (0-1). |

Modelos **no** ejecutados en este banco (descartados en el spike, sin
evidencia nueva que los reincorpore): `mtg_jamendo_moodtheme`,
`msd-musicnn-1`, `emomusic-msd-musicnn-2`, `deam-msd-musicnn-2`.

### Bloque D — columnas humanas (human_review)

`Genre`, `Subgenre`, `Mood`, `Emotion`, `Energy`, `Tempo/BPM`,
`Tempo Class`, `Vocals/Instrumental`, `Vocal Type`, `Language`, `Theme`,
`Use/Scene`, `Version Type`, `Key`, `Evidence`, `Decision`, `Notas`.
Contienen 32 clasificaciones históricas y 8 decisiones humanas explícitas posteriores (ver la
sección siguiente).
`Decision` guarda las decisiones negativas literales y `Notas` las notas
literales del documento humano. `Notas` es de uso interno, nunca se publica.

## Revisión humana consolidada (2026-09-28; ampliada 2026-10-01)

- **Autoridad:** `One Page Luis Guinea/CLASIFICACION_HUMANA_MUSICA.md`
  (32 clasificaciones históricas) y 8 decisiones humanas explícitas posteriores (#33–#40), todas
  con `evidence: human_review`. Tienen prioridad sobre el
  bloque C; ML/Essentia queda solo como evidencia separada.
- **Fuente consolidada:** `human_review_decisions.json`, una transcripción
  literal con listas completas, marcas `(probable)`, notas y decisiones
  negativas, más las relaciones obra/versión/asset (`relations`, R01–R11).
  El generador la vuelca al banco: 40 filas en la hoja *Human
  Classification*, la hoja *Relaciones*, y `human_review_decisions`/`relations`
  en el JSON. Para cambiar una decisión, edita este fichero y regenera.
- **Campos ausentes:** se omiten y quedan sin clasificar. No existe
  `perceived_tempo`. `catalog_category` solo figura donde viene de la
  vinculación de la muestra o del documento (#01).
- **`catalog_master.json` no se modifica:** es salida de `build_catalog.py`
  con el sha256 fijado en `internal/build_manifest.json`, su bloque
  `editorial` debe seguir vacío (`verify_classification.py`) y no tiene
  entidad versión. La relación obra/versión/asset vive en este banco.
- **Mapeo a obra (`Catalog Link`):** la asociación vive en `human_review_decisions.json`
  (`catalog_link.work_id` referencia los ids de `catalog_master.json`); no se duplica ningún campo
  humano en el catálogo. Los casos posteriores se admiten cuando el inventario sustenta un candidato
  único por título, artista y año y una decisión humana explícita confirma la identidad.
  - `mapped` (29): #01–#15 (work_id ya establecido en `audio_links_sample15.json`);
    #17 y #18 (`antes-de-irme--luis-guinea--2023`, una obra con dos versiones);
    #32 (`how-deep-is-your-love--luis-guinea--2022`, identidad humana de obra);
    y, con evidencia factual registrada, #20 `bendito-cacao--karla-bravo--2022`,
    #21 `de-cabeza--luis-guinea--2020` y #25 `hasta-que-lleguemos-al-mar--luis-guinea--2024`
    (título y artista únicos en el catálogo + MP3 local con duración ffprobe dentro de ±1,0 s de
    `duration_ms` + organización declarada en `lista_archivos_audio_LuisGuinea.xlsx`). Solo
    identidad de **obra**: no se afirma equivalencia técnica entre el MP3 local y el `audio_ref`;
    además, #33–#40 son los ocho mappings confirmados por inventario + decisión humana explícita.
  - `unmapped` (11), con la decisión humana conservada y `findings` de la reinvestigación:
    - #16 Agua de Mar: el MP3 local difiere 2,842 s del `audio_ref` (fuera de ±1,0 s) y
      «Aguita de Mar (Master).mp3» ya no existe en `audios/`.
    - #19, #24, #26, #27 y #29: hay un registro en la hoja `Local` (inéditos) de
      `catalogo_sin_duplicados_con_isrc_prioridad.xlsx`, fuera de `catalog_master.json` por diseño
      (SCHEMA.md). Darlos de alta exige una decisión de modelado (catálogo de inéditos) no tomada.
    - #23 El Beso: `CV_MASTER.md` lo cita como sencillo publicado, pero no figura en `Released`
      (discrepancia entre fuentes sin resolver).
    - #22, #28, #30 y #31: ninguna fuente factual los respalda. #30 solo coincide en duración con
      otra obra (`como-decirte--luis-guinea--2022`), lo que no prueba identidad.
- **Verificación de la integración:** `python3 verify_catalog_integration.py` (solo lectura, termina):
  literalidad de las 32 históricas y hashes de #33–#40, mapeos previos intactos, casos abiertos,
  sin duplicados/contradicciones y banco JSON = generador.
- **Ambigüedades conservadas:** el MP4 de How Deep Is Your Love es
  `ambiguous` y MP3 y MP4 no se declaran el mismo máster (R04–R06).
  «Agua de Mar (Master).mp3» frente a «Aguita de Mar (Master).mp3» queda
  como discrepancia sin resolver (R07–R08). A qué versión de Antes de Irme
  corresponde el `audio_ref` publicado no está establecido (R03). El MP3 de *Shape of You -
  Acoustic* (365,4 s) frente a la pista publicada (184 s) sigue abierto (R11).
- **Aviso de taxonomía no corregido:** #14 Vida Tras Vida usa el subgénero
  `pop_rock` sin `rock` en `genre`. Es la decisión humana y se conserva tal cual.
- **Verificación:** `python3 verify_human_review_bank.py`, solo lectura.

## Política: ninguna sugerencia es ground truth

Las columnas `[IA]` son de solo lectura y llevan el prefijo `[IA]` en el
propio encabezado para que no se confundan con las columnas humanas.
**No copies un valor `[IA]` a una columna humana sin haber escuchado la
pista.** El JSON separa explícitamente `sugerencias_automaticas_essentia`
de `columnas_humanas` en su bloque `columns`, y cada fila trae ambos
bloques sin mezclarlos: las columnas humanas solo contienen valores
`human_review` de `human_review_decisions.json`.

## Cómo resolver discrepancias

**BPM:** si `[IA] BPM acuerdo/octava` no dice `acuerdo 3/3`, no promedies
los tres valores ni tomes el de mayor confianza a ciegas. Escucha la pista
y marca el pulso que sentirías al chasquear los dedos. Si el texto dice
"posible error de octava", casi siempre el valor correcto es el más bajo
de los dos relacionados (una balada a 140 con sensación *half-time* de 70
es más plausible que una balada a 140 real): usa tu oído, no el número
más alto.

**Key/scale:** no forma parte de los 11 campos del esquema; trátalo como
apoyo. Si los tres perfiles de `KeyExtractor` no coinciden (`sin acuerdo`
o `2/3`), no lo copies a ninguna columna humana salvo que lo verifiques de
oído o con un instrumento. `temperley` tiende a caer en la relativa mayor
cuando discrepa (ver informe del spike, sección de tonalidad).

**Género:** si `[IA] Genre MAEST` y `[IA] Genre MTG-Jamendo` no coinciden
en el estilo principal, prioriza MAEST (fue el más consistente en el
spike inicial), pero sigue siendo una sugerencia: confírmalo escuchando y
usa el vocabulario cerrado de `TAXONOMY.md`, no la etiqueta cruda de
Discogs o Jamendo.

## Regenerar el banco

```sh
# 1. Vincular audios de One Page Luis Guinea/audios/ con el catálogo (ya hecho, ver
#    audio_links_onepage.json, no versionado)
python3 link_audio_onepage.py

# 2. Analizar con los modelos conservados (requiere el venv del spike; no instala nada)
/Users/luiscarlos/Documents/Pruebas/cv-essentia-spike-runtime/.venv/bin/python \
    analyze_conserved.py /Users/luiscarlos/Documents/Pruebas/cv-essentia-spike-runtime/models \
    audio_links_sample15.json [work_id ...]

# 3. Construir el banco (XLSX + JSON), solo biblioteca estándar; incorpora human_review_decisions.json
python3 build_human_classification_bank.py

# 4. Verificar la consolidación human_review (solo lectura)
python3 verify_human_review_bank.py
```

`build_human_classification_bank.py` tolera obras sin salida cruda todavía
(deja el bloque `[IA]` vacío para ellas y avisa por stdout) para poder
regenerar el banco de forma incremental mientras se van procesando pistas.

## Privacidad

`One Page Luis Guinea/audios/` está en `.gitignore` (raíz del repo). Los
ficheros de este directorio con rutas locales o predicciones sobre
masters sin publicar (`audio_links*.json`, `out/`) están en el
`.gitignore` propio de `data/music-catalog/spikes/essentia/`. El banco
(`human_classification_bank.xlsx`/`.json`) no contiene rutas de fichero
absolutas ni datos personales fuera de nombres de artista y título que ya
están en `catalog_master.json`; aun así, sigue siendo experimental y no se
versiona hasta que se revise (añádelo tú mismo si decides publicarlo).
# Verificación canónica y comprobación física

`verify_catalog_integration.py` separa dos niveles. La validación canónica no depende de abrir
los MP3: comprueba literalmente las 32 decisiones históricas y los hashes de las 8 posteriores,
los mapeos permitidos, títulos/artistas y
unicidad contra `catalog_master.json`, evidencia persistida (fuente y cita), casos abiertos,
relaciones, duplicados y derivados. Los tres MP3 de las decisiones #20, #21 y #25 solo se usaban
para revalidar con `ffprobe` la duración citada en la evidencia (284.183, 233.163 y 264.611 s,
respectivamente). Esa evidencia ya está persistida en `human_review_decisions.json`, junto con
la duración canónica, la fuente de audio y las fuentes de catálogo; además las decisiones dicen
expresamente que esto demuestra identidad de obra, no equivalencia técnica MP3↔WAV.

Por defecto, si los tres MP3 están presentes, se ejecuta también la comprobación física. En un
sandbox sin masters, `--no-physical-audio-check` ejecuta solo el nivel canónico e informa
`NO REALIZADA` (nunca “validada físicamente”). `--physical-audio-check` exige los tres MP3 y
falla ante una duración discrepante. En ambos modos una inconsistencia canónica sigue siendo
fallo.
