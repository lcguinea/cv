# Catálogo musical publicado: fuente maestra y plantilla de clasificación

Esta carpeta contiene la fuente maestra de las **91 obras publicadas**. Se genera de forma reproducible a partir de los XLSX de `One Page Luis Guinea/`, que se leen sin modificarlos. `/music/` consume una proyección pública generada en `js/music-data.js`; el navegador no carga la maestra directamente (sección 6).

```sh
python3 data/music-catalog/build_catalog.py    # genera; termina con «CATALOGO OK: 91 obras …»
python3 data/music-catalog/verify_catalog.py   # verifica en solo lectura; «VERIFICACION OK: 91 obras …»
python3 data/music-catalog/verify_catalog.py --report   # ídem y guarda la salida en internal/verification_report.txt
python3 data/music-catalog/check_integrity.py  # integridad sin XLSX ni CSV; «INTEGRIDAD OK: 91 obras …»
```

El orden de regeneración está en la [sección 7](#7-manifiesto-verificación-e-integridad).

Los scripts:

- Usan solo la biblioteca estándar de Python 3 y leen los XLSX con `zipfile` y `xml.etree`.
- No usan red.
- Calculan todas las rutas a partir de `__file__`.

La salida es determinista: dos ejecuciones sobre las mismas fuentes producen ficheros idénticos byte a byte, porque no incluye marcas de tiempo y el ZIP del XLSX lleva una fecha fija.

| Fichero | Visibilidad | Contenido |
|---|---|---|
| `catalog_master.json` | **Público** | Lista de 91 obras ordenadas por `id`. Solo metadata objetiva respaldada por las fuentes y un bloque editorial vacío. |
| `internal/provenance.json` | Interno | Trazabilidad por obra y campo: celdas de origen, valor original, estado y regla. |
| `internal/conflicts.csv` / `internal/conflicts.md` | Interno | Registro de discrepancias: resueltas automáticamente (con su evidencia) y pendientes de decisión manual. |
| `internal/conflicts.json` | Interno | El mismo contenido que `conflicts.csv`, como lista de objetos JSON (sección 7). |
| `internal/build_manifest.json` | Interno | sha256 de cada fuente leída y de cada salida, nº de obras, recuento de conflictos y cobertura por campo. Sin marcas de tiempo (sección 7). |
| `internal/verification_report.txt` | Interno | Salida literal de `verify_catalog.py --report` (sección 7). |
| `classification_template.xlsx` / `.csv` | Interno (herramienta de trabajo) | Plantilla de clasificación manual: una fila por obra. |
| `build_catalog.py` / `verify_catalog.py` | — | Generador y verificador. |
| `check_integrity.py` | — | Comprobación de integridad que solo lee JSON (sección 7). |

> **Privacidad.** `internal/provenance.json` guarda literalmente los valores originales. Eso incluye las rutas de Google Drive de las columnas `Artwork` y `Audio File`, con el nombre de usuario y la cuenta de correo. `internal/` no debe publicarse ni copiarse al sitio. `catalog_master.json` solo lleva el nombre del fichero de audio, nunca la ruta.

## 1. Esquema público: `catalog_master.json`

Raíz: array JSON de exactamente 91 objetos, ordenados por `id` (orden de código Unicode). Los valores ausentes son `null` (escalares) o `[]` (listas). Nunca se usa la cadena vacía.

| Campo | Tipo | Cardinalidad | Origen |
|---|---|---|---|
| `id` | string | 1 | Derivado: `slug(título)--slug(primer artista)--año`. El slug quita acentos, pasa a minúsculas y cambia por `-` todo lo que no sea `[a-z0-9]`. El generador falla si hay colisión. |
| `title` | string | 1 | `Track Name` |
| `artists` | string[] | 1..n | `Artists`, dividido por `", "`, en el orden de la fuente |
| `credits` | `{name: string, roles: string[]}`[] | 0..n | Hoy `[]`: `Role`, `Composer(s)` y `Performer(s)` están vacías en todas las fuentes. Se rellenará desde la columna `Credits` de la plantilla. |
| `release.album` | string | 0..1 | `Album` |
| `release.date` | string `AAAA-MM-DD` | 0..1 | `Release Date` |
| `release.year` | integer | 0..1 | `Release Year` (comprobado frente a la fecha) |
| `release.type` | string (`single` \| `album`) | 0..1 | `Album Type`, contrastado con `Release Type` |
| `release.track_number` / `release.disc_number` | integer | 0..1 | `Track Number` / `Disc Number` |
| `release.status` | string | 1 | `"released"`: la obra está en la hoja `Released` (la columna `Release Status` está vacía) |
| `duration_ms` | integer | 0..1 | `Duration (ms)` |
| `explicit` | boolean | 0..1 | `Explicit` (0/1) |
| `is_collaboration` | boolean | 0..1 | Valor literal de `Es colaboración` (0/1). Su criterio no está documentado en las fuentes. |
| `isrc` | string | 0..1 | `ISRC`. Solo se publica si es coherente y único; ver conflictos. |
| `spotify.track_id` | string | 1 | Segmento `track/<id>` de `Spotify URL` |
| `spotify.url` | string | 1 | `Spotify URL` |
| `apple_music.url` | string | 0..1 | `Apple Music URL`, sin modificar (`0` = sin URL) |
| `apple_music.track_id` / `collection_id` / `storefront` | string | 0..1 | Extraídos de la URL de Apple: parámetro `i=`, id numérico del álbum y primer segmento de la ruta |
| `artwork.file` | string (ruta relativa a la raíz del repo) | 0..1 | JPG de `One Page Luis Guinea/artworks/`. No se copia ningún fichero. |
| `artwork.web_file` | string (ruta relativa a la raíz del repo) | 0..1 | Derivado `.webp` que ya existe en `assets/images/` |
| `audio_ref` | string | 0..1 | Solo el **nombre** del fichero de `Audio File`. No se copia ni se publica ningún audio. |
| `editorial.genre`, `.subgenre`, `.mood`, `.emotion`, `.theme`, `.use_scene`, `.vocal_type`, `.language` | string[] | 0..n | Vacíos. Clasificación manual. |
| `editorial.energy`, `.vocals_instrumental` | string \| null | 0..1 | Vacíos. Clasificación manual. |
| `editorial.tempo_bpm` | integer \| null | 0..1 | Vacío. Clasificación manual. |

Prohibido en el fichero público: cualquier clave de notas, conflictos, procedencia, revisión o comentarios. `verify_catalog.py` lo comprueba.

## 2. Esquema interno

### `internal/provenance.json`

```text
{
  generated_by, statuses{…},
  sources:           { P|A|S|D|C: {file, sheet, data_rows, sha256} },
  audio_inventories: { <xlsx>: {file, sheet, rows, sha256} },
  works: { <id>: {
      primary_row: {file, sheet, row}, spotify_track_id,
      fields: { <campo con puntos>: {
          status: original | consolidado | pendiente_revision | pendiente_clasificacion,
          value:  <valor público>,
          original:        [{ref: "P!J88", column, value}],   // celda(s) de la fuente principal, valor literal
          corroborated_by: ["A!J84", "S!J84", …],             // celdas de otras fuentes con el mismo valor
          differing:       [{ref, column, value}],             // celdas con otro valor
          rule:  "regla de consolidación o motivo de revisión",
          conflicts: ["C054", …] } },
      internal_only: { popularity: [{ref, column, value}] },  // conservado, no publicado
      unmapped: [{ref, column, value}] } }                    // columnas sin destino (hoy vacías)
}
```

`ref` usa la clave de la fuente y la celda (`P!J88`). La correspondencia entre clave y fichero/hoja está en `sources`.

| Clave | Fuente | Papel |
|---|---|---|
| `P` | `catalogo_sin_duplicados_con_isrc_prioridad.xlsx › Released` | **Principal** (última etapa del linaje, recomendada por la auditoría) |
| `A` | `catalogo_con_apple_urls.xlsx › Sheet1` | Contraste: URL de Apple originales, celdas vacías antes del marcador `0` |
| `S` | `catalogo_con_isrc_desde_spotify_url.xlsx › Sheet1` | Contraste: `ISRC (from Spotify)` |
| `D` | `catalogo_isrc_desde_deezer.xlsx › Sheet1` | Contraste (idéntica a `S`; `ISRC_from_Deezer` vacía) |
| `C` | `catalogo_completo_para_web_y_supervisores.xlsx › Spotify` | Contraste: extracción bruta con duplicados; IDs de Spotify alternativos |
| — | `lista_archivos_audio_*.xlsx` | Corroboran las rutas de `Audio File` (`corroborated_by`) |

### Estados

- **original**: se copia tal cual el valor de la fuente principal. Ninguna otra fuente lo contradice.
- **consolidado**: el valor se obtiene con una regla determinista e inequívoca, descrita en `rule`. Por ejemplo:
  - dividir `Artists`;
  - pasar `0`/`1` a booleano;
  - extraer IDs de una URL;
  - `0` → sin URL de Apple, porque en la etapa `A` la celda está vacía;
  - artwork por nombre exacto de fichero.
- **pendiente_revision**: hay una discrepancia entre fuentes, falta el dato en la fuente principal o hay una sospecha objetiva. Siempre enlaza a un conflicto `pendiente_manual` de `conflicts.csv`/`conflicts.json`, y `check_integrity.py` lo comprueba. Hasta la versión anterior, los campos editoriales vacíos también tenían este estado, con la regla «Sin dato en ninguna fuente. Clasificación manual pendiente». Ahora tienen el estado siguiente.
- **pendiente_clasificacion**: campo editorial sin dato en ninguna fuente, con la misma regla «Sin dato en ninguna fuente. Clasificación manual pendiente». Lo clasificará el usuario a mano. No es un conflicto y no tiene entrada en `conflicts.*`. Si un campo editorial llega a tener un conflicto `pendiente_manual` (por ejemplo, un BPM no entero en una fuente), el generador lo pasa a `pendiente_revision`.

### `internal/conflicts.csv`

Columnas:

- `conflict_id`, `work_id`, `title`, `field`, `type`;
- `resolution` (`resuelto_auto` | `pendiente_manual`);
- `public_value` (JSON, vacío si es null);
- `values` (JSON: lista de `{source, value}`);
- `evidence`.

`conflicts.md` resume lo mismo y añade observaciones sin discrepancia entre fuentes (artworks compartidos o idénticos, duraciones redondas).

Política de valor público ante un conflicto pendiente:

- Se conserva el valor de la fuente principal.
- El valor público queda **vacío** si la fuente principal está vacía (no se rellena desde otra fuente sin decisión) o si el valor duplicaría el identificador de otra obra.
- En un identificador duplicado, se conserva solo en la obra cuyo valor es coherente en todas las etapas. Si ninguna se distingue, se vacía en todas.

## 3. Correspondencia entre columnas de las fuentes y campos de la maestra

| Columna (fuente) | Campo | Regla |
|---|---|---|
| `Track Name` | `title` | literal |
| `Artists` | `artists` | dividir por `", "` |
| `Album` | `release.album` | literal |
| `Release Date` | `release.date` | literal (se valida `AAAA-MM-DD`) |
| `Release Year` | `release.year` | entero; conflicto si difiere del año de la fecha |
| `Album Type`, `Release Type` | `release.type` | literal; conflicto si difieren |
| `Track Number`, `Disc Number` | `release.track_number`, `release.disc_number` | entero |
| `Duration (ms)` | `duration_ms` | entero |
| `Explicit` | `explicit` | 0/1 → booleano |
| `Es colaboración` | `is_collaboration` | 0/1 → booleano |
| `ISRC` (P, A, S, D, C), `ISRC (from Spotify)` (S, D), `ISRC_from_Deezer` (D) | `isrc` | literal, **sin** pasar a mayúsculas ni corregir |
| `Spotify URL` | `spotify.url`, `spotify.track_id` | literal; id = `track/<id>`; es la clave de cruce entre fuentes |
| `Apple Music URL` | `apple_music.url`, `.track_id`, `.collection_id`, `.storefront` | literal; `0` = sin URL, solo si la etapa `A` está vacía |
| `Artwork (URL or filename)` | `artwork.file`, `artwork.web_file` | Se usa el nombre de la columna si existe en `artworks/`. Si no, el único `artworks/<Track Name> - <primer artista>.jpg` (`/`→`_`, comparación NFC). `web_file`: el `.webp` de `assets/images/` cuyo nombre es el del JPG sin signos y con `-` en vez de espacios, solo si existe. |
| `Audio File (URL or filename)` | `audio_ref` | solo el nombre del fichero; la ruta completa queda en la procedencia |
| `Primary Genre`, `Subgenres`, `Secondary Mood`, `BPM`, `Vocal Type`, `Languages`, `Theme`, `Suggested Scene / Use` | `editorial.genre`, `.subgenre`, `.mood`, `.tempo_bpm`, `.vocal_type`, `.language`, `.theme`, `.use_scene` | Copia literal si hubiera valor. Hoy están vacías en todas las fuentes. |
| `Mood / Emotion` | — | Sin destino automático: la guía no separa mood y emoción. Si tuviera valor, se registraría como conflicto `columna_sin_mapeo`. |
| `Popularity` | — (interno) | Métrica de Spotify tomada en un momento dado. Se conserva en `internal_only.popularity`, no se publica. |
| Resto de columnas de la plantilla antigua | — | Vacías en todas las fuentes. Son `YouTube URL`, `Duration (mm:ss)`, `Tempo Feeling`, `Instrumentation`, `Lyrics`, `Description`, `Tags`, `Role`, `Release Status`, `One Stop`, `License Type`, `Master Owner`, `Publishing Owner`, `Performing Rights Org`, `Composer(s)`, `Performer(s)`, `Explicit Lyrics`, `Licensed Samples`, `Alternate Versions`, `ISWC`, `Additional Notes` y `Preview URL`. Cualquier valor futuro se registraría como conflicto `columna_sin_mapeo`, para no perderlo. |

La hoja `Local` (55 inéditos) queda fuera: esta maestra cubre solo lo publicado.

## 4. Propuesta de estructura editorial (sin taxonomía)

Aquí solo se fija la **forma** de cada campo. **Los vocabularios cerrados de Genre, Subgenre, Mood, Emotion, Energy, Vocals/Instrumental, Vocal Type, Theme y Use/Scene se definirán manualmente más adelante.** Este documento no propone ningún término.

| Campo | Cardinalidad | Forma propuesta | Decisiones pendientes |
|---|---|---|---|
| `genre` | 0..n (normalmente 1–2) | Identificadores de un vocabulario controlado | Lista de géneros; ¿máximo por obra?; idioma de las etiquetas |
| `subgenre` | 0..n | Identificadores de un vocabulario jerárquico; cada subgénero declara su `genre` padre | ¿Jerarquía obligatoria o libre? |
| `mood` | 0..n | Vocabulario controlado: atmósfera o sensación de la pista | Separación frente a `emotion` (las guías actuales las mezclan en «Mood / Emotion») |
| `emotion` | 0..n | Vocabulario controlado, distinto de `mood` | Definir el criterio que las distingue |
| `energy` | 0..1 | Valor de una escala ordinal cerrada | Número de niveles y etiquetas (las guías no lo definen) |
| `tempo_bpm` | 0..1 | Entero positivo, medido o declarado por el titular; nunca estimado | ¿Añadir `tempo_feel` como campo aparte? (la plantilla antigua tenía «Tempo Feeling») |
| `vocals_instrumental` | 0..1 | Valor de una enumeración cerrada | Valores de la enumeración |
| `vocal_type` | 0..n | Vocabulario controlado | Términos; solo aplica si la pista tiene voz |
| `language` | 0..n | Recomendación de formato: códigos ISO 639-1 (`es`, `en`…), para que el filtro no dependa del idioma de la interfaz | Confirmar el formato |
| `theme` | 0..n | Vocabulario controlado | Términos |
| `use_scene` | 0..n | Vocabulario controlado orientado a sync (escenas y usos) | Términos |

Estructura recomendada para los vocabularios, cuando se definan. Por ejemplo, un futuro `data/music-catalog/vocabularies.json` con `{campo: [{id, label_en, label_es, parent?, definition}]}`.

- La maestra guarda el `id` estable.
- La interfaz muestra `label_en` o `label_es` según el idioma.
- Mientras no exista el vocabulario, la plantilla admite texto libre. La normalización a `id` se hará al reincorporarla, y todo término que no esté en el vocabulario se registrará como conflicto, sin descartarlo.

## 5. Clasificación manual y reincorporación

1. Copia `classification_template.xlsx` (o el `.csv`) a un fichero nuevo, por ejemplo `data/music-catalog/input/classification_filled.xlsx`. No rellenes la plantilla generada. El generador se niega a sobrescribirla si cambia, salvo con `--force-template`.
2. Las columnas A–G (`id`, `Title`, `Artists`, `Year`, `ISRC`, `Spotify URL` y `Apple Music URL`) son de referencia. La hoja está protegida sin contraseña. **`id` es la clave de reincorporación y no debe cambiarse.**
3. Rellena las columnas H–T:
   - **Valores múltiples:** van separados por `;`.
   - **Energy, Tempo/BPM y Vocals/Instrumental:** admiten un solo valor.
   - **Credits:** `Nombre: rol1, rol2; Nombre2: rol`.
   - **Classifier notes:** nunca se publican.
   - **Celda vacía:** significa «sin clasificar».
4. Reincorporación. Es un paso futuro y **no está implementado todavía**: se añadirá al generador cuando el vocabulario esté definido. Funcionará así:
   - `build_catalog.py` leerá el fichero rellenado (XLSX o CSV) como una fuente más y cruzará las filas por `id`, con `Spotify URL` como control.
   - Partirá los valores por `;`, quitará los espacios y validará contra el vocabulario.
   - Escribirá `editorial.*` y `credits` con estado `original` y procedencia `{file, sheet, row, column, value}`.
   - Registrará como conflicto cualquier id desconocido, obra ausente, término fuera del vocabulario o BPM no entero.
   - `Classifier notes` solo irá a `internal/`.
   - La maestra seguirá regenerándose por completo desde las fuentes, de forma reproducible.

## 6. Conversión determinista a los datos de `/music/`

`music/index.html` carga `js/music-data.js`, que define `window.MUSIC_DATA` como un array de objetos `{title, artist, role, artwork, releaseType, year, roles, preview}`. `role` es la faceta primaria `Artist`/`Producer`/`Composer`; `roles` lista todos los créditos públicos de Luis Guinea en la obra. `render()`:

- busca en `title`, `artist`, `role` y `releaseType`;
- busca también en `roles` y muestra `roles`; filtra por `role` con igualdad exacta (`"Artist"`, `"Producer"` o `"Composer"`);
- pinta la imagen `../assets/images/${encodeURIComponent(artwork)}`;
- si `preview` es un nombre `^[a-z0-9][a-z0-9-]*\.mp3$`, crea `<audio controls preload="none">` con `../assets/audio/previews/${encodeURIComponent(preview)}`; si es `null` (o no es válido), muestra `music.noPreview` («No hay preview corto disponible»).

La integración usa una proyección generada, no carga `catalog_master.json` en el navegador:

```text
catalog_master.json                          metadata objetiva de obras publicadas
human_review_decisions.json                  identidad resuelta: review_id → work_id
public_music_selection.json                  solo review_id y orden editorial
music_preview_manifest.json                  review_id → work_id → fuente privada (+sha256) → preview
                 ↓
generate_public_music_data.py                valida mapping/rol + lista blanca
                 ↓
js/music-data.js                             artefacto público consumido por /music/
```

`public_music_selection.json` solo conserva `review_id` y orden. No repite ids de obra, roles,
títulos, artistas, tipos de lanzamiento ni artworks. El generador exige que cada caso esté
`mapped` y resuelve su `work_id` desde la decisión humana. Sin decisión de créditos, el rol es el
`catalog_category` definido en `CATALOG_CATEGORY.md` (carpeta de primer nivel del audio vinculado):
la correspondencia 1:1 `audios/Cantautor` (`Artist`) o `audios/Productor` (`Producer`) se lee de la
evidencia versionada, es decir `catalog_link.evidence` de la decisión humana y la fuente autorizada
de un preview `verified` en `music_preview_manifest.json`; debe ser inequívoca y otra carpeta es
error. No lee `human_classification_bank.json`: es un derivado del spike, ignorado por Git, y la
proyección debe reconstruirse desde un checkout limpio. También acepta una faceta explícita respaldada por
`credits_decision`: `Artist` exige crédito `artist`, `Producer` exige `producer` y `Composer` exige
`songwriter`. Después exige `release.status == "released"` y
comprueba que el artwork web existe:

```text
para cada {review_id} de public_music_selection.json:
  decision    = human_review_decisions.json[review_id]
  work_id     = decision.catalog_link.work_id      # solo status=mapped
  role        = evidencia o decisión verificada    # Artist, Producer o Composer (faceta primaria)
  roles       = decision.credits de Luis Guinea    # si existe; si no, [role]
  w           = catalog_master.json[work_id]
  title       = w.title
  artist      = w.artists unidos con ", "
  artwork     = nombre de fichero de w.artwork.web_file
  releaseType = {"single": "Single", "album": "Album"}[w.release.type]
  year        = w.release.year
```

### Bloqueos de la selección pública anterior

Las ocho entradas retiradas recibieron decisiones humanas explícitas en los casos #33–#40. Seis
vuelven a la selección: `Adiós Amor (Versión Bolero)`, `Blue Moon`, `Cómo Decirte`, `A Escondidas`,
`Lo Que Queda de Mí` y `Shape of You - Acoustic`. `Ya No Soy Esclavo` y `Lo Que Venga` quedan
excluidas por decisión humana explícita: Luis Guinea no participó. El generador rechaza cualquier
intento de añadir un caso con `public_exclusion: true`.

`Abrazo Imaginario` volvió a publicarse tras una decisión humana explícita (2026-09-30): Ricardo
Bojalil es el intérprete vocal (campo `artist`); Luis Guinea compuso/escribió la canción, la produjo
y realizó la grabación. La decisión vive en `credits`/`credits_decision` del caso #01 de
`human_review_decisions.json` (fuera de los campos literales protegidos; `values.catalog_category:
artist` del documento humano se conserva). El generador la proyecta como `role: "Producer"` (faceta
primaria compatible con el filtro) y `roles: ["Songwriter", "Producer", "Recording Engineer"]`.
`vocal_performer` no se exporta: el intérprete ya figura en `artist`.

La selección resultante contiene 13 obras, en el orden de las 15 originales y sin las dos obras de
Patty Gleason. Los casos #33–#40 elevan la capa humana a 40 clasificaciones: 29 mapeadas y 11 aún
abiertas. No se infieren créditos desde títulos, carpetas, audio, Essentia ni el sitio histórico.
Ninguno de los 11 casos `unmapped` se usa en la selección pública.

### Previews de audio

`music_preview_manifest.json` es la autoridad declarativa de los previews: exactamente una entrada
por obra de la selección, con `review_id`, `work_id` (debe coincidir con el mapping humano),
`status` (`verified` o `blocked`), `source` relativa bajo `One Page Luis Guinea/audios/` (privada,
ignorada por Git) y su `source_sha256`, `preview` (`assets/audio/previews/<work_id>.mp3`),
`trim_policy` y la evidencia o autorización humana (`association`). Las entradas `blocked` dejan
fuente y preview en `null` y documentan candidatos, contradicciones y la evidencia que falta.

`generate_music_previews.py` valida el manifiesto y el sha256 de cada fuente y codifica con ffmpeg
la política uniforme `uniform-start30-v1`: inicio en el segundo 30, 44,5 s codificados (ffprobe
< 45,000 s), fundidos de 0,5 s y 2 s, MP3 CBR 128 kbps, 44,1 kHz estéreo, sin metadatos y con flags
bitexact (mismos bytes en cada ejecución). No existía una política previa ni se hace análisis
musical. Los masters solo se leen; el directorio de previews no admite ficheros no declarados.

El `audio_ref` de #02 (`Llegue Muy Tarde.wav` en la fuente principal) se corrige a
`Hace Tanto Tiempo.mp3` mediante `audio_ref_corrections.json`, que consume `build_catalog.py`
(conflicto `resuelto_humano`; el valor original queda en la procedencia).

La salida tiene un esquema cerrado de ocho campos: `title`, `artist`, `role`, `artwork`,
`releaseType`, `year`, `roles` y `preview` (nombre del fichero validado en `assets/audio/previews/`
o `null`). No exporta `audio_ref`, rutas fuente, masters, procedencia, conflictos, evidencia,
decisiones de revisión, identificadores de plataformas, ISRC ni facetas editoriales. Se regenera con:

```sh
python3 data/music-catalog/generate_music_previews.py
python3 data/music-catalog/generate_public_music_data.py
python3 data/music-catalog/check_public_music.py   # ejecuta también las pruebas focalizadas
```

## 7. Manifiesto, verificación e integridad

### `internal/conflicts.json`

Lista JSON con un objeto por conflicto. Mismas filas, mismo orden y mismas claves que `conflicts.csv`: `conflict_id`, `work_id`, `title`, `field`, `type`, `resolution`, `public_value`, `values` y `evidence`.

La única diferencia es el tipo: en el JSON, `public_value` es el valor nativo (`null` si no hay) y `values` es una lista de `{source, value}`. En el CSV ambos van serializados como texto JSON. `verify_catalog.py` comprueba que los dos ficheros tienen el mismo contenido.

Existe porque algunos entornos de verificación (el sandbox de Argos) solo copian ficheros de texto como `.json`, `.md` o `.txt`, y excluyen `.csv` y `.xlsx`.

### `internal/build_manifest.json`

Lo escribe `build_catalog.py` al final, cuando ya existen las demás salidas. Es determinista: no contiene marcas de tiempo, y dos ejecuciones sobre las mismas fuentes producen bytes idénticos.

```text
{
  generated_by: "data/music-catalog/build_catalog.py",
  works: 91,
  sources:       [{key: P|A|S|D|C|null, name, path, sheet, role: principal|contraste|inventario_audio, sha256}],
  artworks_read: [{name, path, sha256}],            // JPG de artworks/ referenciados por la maestra (se leen para detectar duplicados)
  outputs:       [{name, path, sha256}],            // catalog_master.json, provenance.json, conflicts.json,
                                                    // conflicts.csv, conflicts.md, classification_template.xlsx/.csv
  conflicts:     {total, resuelto_auto, pendiente_manual},
  objective_fields: [{field, with_value, total}],   // cobertura de los campos objetivos
  editorial_fields: [{field, with_value, total}]    // cobertura de los campos editoriales (hoy 0)
}
```

`path` es relativo a la raíz del repositorio. Por ejemplo, la fuente principal figura como `One Page Luis Guinea/catalogo_sin_duplicados_con_isrc_prioridad.xlsx`. El manifiesto no incluye su propio sha256, ni el de `verification_report.txt`, que se genera después.

### `internal/verification_report.txt`

Salida literal de `verify_catalog.py --report`: el mismo texto que el script imprime por pantalla. No se edita a mano.

- Si la verificación pasa, empieza por `VERIFICACION OK: 91 obras`.
- Si falla, empieza por `VERIFICACION FALLIDA: N errores` y lista los errores. En ese caso no contiene la línea OK, y el script sale con código 1.

### `check_integrity.py`

Solo usa la biblioteca estándar y trabaja en solo lectura, con rutas relativas a `__file__`. Lee **únicamente** `catalog_master.json`, `internal/provenance.json`, `internal/conflicts.json` e `internal/build_manifest.json`, sin XLSX ni CSV, así que funciona en un sandbox que solo copia ficheros de texto. No sustituye a `verify_catalog.py`, que contrasta la maestra con la fuente principal celda a celda.

Comprueba:

- Exactamente 91 obras, igual que `works` del manifiesto.
- `id` únicos.
- `isrc`, `spotify.track_id` y `apple_music.url` no vacíos únicos. Los ISRC con formato anómalo se informan como `AVISO`, sin corregirlos.
- El sha256 de `catalog_master.json`, `provenance.json` y `conflicts.json` coincide con `outputs` del manifiesto.
- Cada obra tiene procedencia, y cada campo objetivo con valor tiene una entrada con estado válido, el mismo valor y un origen o una regla.
- Todo campo `pendiente_revision` tiene al menos un conflicto `pendiente_manual` en `conflicts.json` para esa obra y ese campo. Cada `conflicts` citado en la procedencia existe y pertenece a esa obra y ese campo.
- `genre`, `subgenre`, `mood`, `emotion`, `energy`, `theme` y `use_scene` vacíos, salvo que la procedencia los respalde explícitamente: estado `original`, celda de origen y mismo valor.
- `catalog_master.json` sin claves internas: ninguna clave que contenga `note`, `conflict`, `provenance` o `review`. Las claves con `status` solo se admiten en `release.status`, que es un dato público («released»), y nunca con un estado interno como valor.
- Ningún archivo de audio en `data/music-catalog/`.
- La cobertura calculada sobre la maestra coincide con la del manifiesto.

Si todo pasa, imprime `INTEGRIDAD OK: 91 obras …` y la cobertura por campo. Si no, imprime `INTEGRIDAD FALLIDA: N errores`, lista los errores y sale con código 1.

### Orden de regeneración

```sh
python3 data/music-catalog/build_catalog.py            # 1. maestra, procedencia, conflictos (.csv/.md/.json), plantillas y, al final, build_manifest.json
python3 data/music-catalog/verify_catalog.py --report  # 2. contraste con las fuentes XLSX y escritura de internal/verification_report.txt
python3 data/music-catalog/check_integrity.py          # 3. integridad de los JSON frente al manifiesto (no necesita XLSX ni CSV)
```

Cada paso depende del anterior:

- `verify_catalog.py` necesita las salidas del paso 1 y los XLSX originales.
- `check_integrity.py` necesita el manifiesto del paso 1. Si se edita a mano cualquier JSON generado, falla por sha256: hay que regenerar desde el paso 1.

Reproducibilidad: al repetir el paso 1 sobre las mismas fuentes, todos los sha256 de `outputs` y el propio `build_manifest.json` quedan idénticos.
