# Muestra v1 de clasificación editorial

Generado por `select_and_classify_sample.py`. No editar a mano: se regenera en cada ejecución.
La taxonomía está en [`../TAXONOMY.md`](../TAXONOMY.md).

## Criterio de selección

- Semilla: `interactive-cv/music-catalog/sample-v1`. Tamaño: 14 obras.
- **Paso 1. Cuotas proporcionales** al número de obras de cada artista principal (primer artista), con los cuatro artistas mayoritarios por separado y el resto agrupado; reparto por mayor resto.
- **Paso 2. Obras forzadas:** toda obra con un audio local candidato entra primero, para poner a prueba la regla de audio. Cuenta dentro de la cuota de su grupo.
- **Paso 3. Selección voraz por diversidad**, recorriendo los grupos por turnos. En cada turno se elige la obra que aporta más valores nuevos de: artist, year, release_type, is_collaboration, luis_credited, site_role, audio_inventory, pending_conflict. Los empates se resuelven con `sha256(semilla|id)`.
- `site_role` es el rol publicado hoy en `js/music-data.js`. Solo se usa para estratificar: `credits` está vacío en todas las fuentes, así que el rol real no consta.

| Grupo | Obras en catálogo | Cuota |
|---|---|---|
| (resto de artistas) | 28 | 4 |
| Rogelio Edel | 17 | 3 |
| Ana Guinea | 19 | 3 |
| Patty Gleason | 11 | 2 |
| Luis Guinea | 16 | 2 |

## Obras seleccionadas

| # | id | Artistas | Año | Tipo | Colab. | LG acreditado | Rol sitio | Inventario de audio | Conflicto pend. | Motivo |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `antes-de-irme--luis-guinea--2023` | Luis Guinea | 2023 | single | no | sí | sin_dato | lista_archivos_audio_LuisGuinea.xlsx | no | forzada: tiene un audio local candidato (prueba la regla de audio de la sección 12) |
| 2 | `lo-que-queda-de-mi--escala-de-grises--2016` | Escala de Grises | 2016 | single | no | no | Producer | lista_archivos_audio_Songwriting.xlsx | sí | diversidad: aporta artist=Escala de Grises, year=2016, luis_credited=False, site_role=Producer, audio_inventory=lista_archivos_audio_Songwriting.xlsx, pending_conflict=True |
| 3 | `contigo-aprendi-cover--ana-guinea--2020` | Ana Guinea | 2020 | album | no | no | sin_dato | lista_archivos_audio_AnaGuinea.xlsx | no | diversidad: aporta artist=Ana Guinea, year=2020, release_type=album, audio_inventory=lista_archivos_audio_AnaGuinea.xlsx |
| 4 | `me-voy--rogelio-edel--2025` | Rogelio Edel, Asociación Nacional de Ex Integrantes de la Rondalla de Saltillo | 2025 | single | sí | no | sin_dato | lista_archivos_audio_RogelioEdel.xlsx | no | diversidad: aporta artist=Rogelio Edel, year=2025, is_collaboration=True, audio_inventory=lista_archivos_audio_RogelioEdel.xlsx |
| 5 | `como-decirte--luis-guinea--2022` | Luis Guinea, Pablo Delgado | 2022 | single | sí | sí | Artist | sin_inventario | no | diversidad: aporta year=2022, site_role=Artist, audio_inventory=sin_inventario |
| 6 | `aleluya-en-la-tierra--patty-gleason--2020` | Patty Gleason | 2020 | album | no | no | sin_dato | sin_inventario | sí | diversidad: aporta artist=Patty Gleason |
| 7 | `a-escondidas--isabella-macias--2018` | Isabella Macías | 2018 | single | no | no | Producer | sin_inventario | no | diversidad: aporta artist=Isabella Macías, year=2018 |
| 8 | `vida-tras-vida--ana-guinea--2024` | Ana Guinea | 2024 | single | no | no | sin_dato | lista_archivos_audio_AnaGuinea.xlsx | no | diversidad: aporta year=2024 |
| 9 | `sunday-morning--rogelio-edel--2021` | Rogelio Edel | 2021 | single | no | no | sin_dato | lista_archivos_audio_RogelioEdel.xlsx | sí | diversidad: aporta year=2021 |
| 10 | `sublime-gracia--patty-gleason--2020` | Patty Gleason | 2020 | album | no | no | sin_dato | sin_inventario | sí | diversidad: aporta ningún valor nuevo (desempate por hash) |
| 11 | `me-llamas-version-acustica--segundo-piso--2017` | Segundo Piso | 2017 | single | no | no | sin_dato | sin_inventario | no | diversidad: aporta artist=Segundo Piso, year=2017 |
| 12 | `close-to-you-cover--ana-guinea--2020` | Ana Guinea | 2020 | album | no | no | sin_dato | lista_archivos_audio_AnaGuinea.xlsx | no | diversidad: aporta ningún valor nuevo (desempate por hash) |
| 13 | `ya-no-sigo-esperando--rogelio-edel--2023` | Rogelio Edel | 2023 | single | no | no | sin_dato | sin_inventario | no | diversidad: aporta ningún valor nuevo (desempate por hash) |
| 14 | `i-ll-be-home-for-christmas--louisiana--2012` | Louisiana | 2012 | single | no | no | sin_dato | sin_inventario | no | diversidad: aporta artist=Louisiana, year=2012 |

Diversidad lograda:

- `artist`: 8 valores distintos (Ana Guinea, Escala de Grises, Isabella Macías, Louisiana, Luis Guinea, Patty Gleason, Rogelio Edel, Segundo Piso)
- `year`: 10 valores distintos (2012, 2016, 2017, 2018, 2020, 2021, 2022, 2023, 2024, 2025)
- `release_type`: 2 valores distintos (album, single)
- `is_collaboration`: 2 valores distintos (False, True)
- `luis_credited`: 2 valores distintos (False, True)
- `site_role`: 3 valores distintos (Artist, Producer, sin_dato)
- `audio_inventory`: 5 valores distintos (lista_archivos_audio_AnaGuinea.xlsx, lista_archivos_audio_LuisGuinea.xlsx, lista_archivos_audio_RogelioEdel.xlsx, lista_archivos_audio_Songwriting.xlsx, sin_inventario)
- `pending_conflict`: 2 valores distintos (False, True)

## Cobertura por campo (muestra)

| Campo | objetivo | analisis_audio | pendiente_humano |
|---|---|---|---|
| `genre` | 0 | 0 | 14 |
| `subgenre` | 0 | 0 | 14 |
| `mood` | 0 | 0 | 14 |
| `emotion` | 0 | 0 | 14 |
| `energy` | 0 | 0 | 14 |
| `tempo_bpm` | 0 | 0 | 14 |
| `vocals_instrumental` | 0 | 0 | 14 |
| `vocal_type` | 0 | 0 | 14 |
| `language` | 0 | 0 | 14 |
| `theme` | 0 | 0 | 14 |
| `use_scene` | 0 | 0 | 14 |
| `tempo_class` | 0 | 0 | 14 |

## Audios locales encontrados en el repositorio

- `One Page Luis Guinea/assets/Antes De Irme.mp3`: 245.784 s, sha256 `e82748570a2c…`
  - Candidato para `antes-de-irme--luis-guinea--2023` (por titulo): RECHAZADO. duración 245.784 s frente a 294.867 s de duration_ms (diferencia 49.083 s; tolerancia 1.0 s).
- `One Page Luis Guinea/assets/Asi Habla El Amor.mp3`: 182.208 s, sha256 `f21a3dc13017…`
  - No coincide por nombre con ninguna de las 91 obras publicadas.

## Marcas para revisión humana

- `antes-de-irme--luis-guinea--2023`: audio local One Page Luis Guinea/assets/Antes De Irme.mp3 con el título de la obra, pero duración 245.784 s frente a 294.867 s de duration_ms (diferencia 49.083 s; tolerancia 1.0 s)
- `lo-que-queda-de-mi--escala-de-grises--2016`: conflicto C086 pendiente en apple_music.url (slug_no_coincide_con_titulo)
- `contigo-aprendi-cover--ana-guinea--2020`: solo los campos editoriales pendientes
- `me-voy--rogelio-edel--2025`: solo los campos editoriales pendientes
- `como-decirte--luis-guinea--2022`: solo los campos editoriales pendientes
- `aleluya-en-la-tierra--patty-gleason--2020`: conflicto C016 pendiente en isrc (vacio_en_fuente_principal); sin audio_ref en las fuentes: no hay máster identificado para escuchar
- `a-escondidas--isabella-macias--2018`: solo los campos editoriales pendientes
- `vida-tras-vida--ana-guinea--2024`: solo los campos editoriales pendientes
- `sunday-morning--rogelio-edel--2021`: conflicto C128 pendiente en spotify.track_id (id_spotify_alternativo)
- `sublime-gracia--patty-gleason--2020`: conflicto C125 pendiente en isrc (vacio_en_fuente_principal); sin audio_ref en las fuentes: no hay máster identificado para escuchar
- `me-llamas-version-acustica--segundo-piso--2017`: solo los campos editoriales pendientes
- `close-to-you-cover--ana-guinea--2020`: solo los campos editoriales pendientes
- `ya-no-sigo-esperando--rogelio-edel--2023`: sin audio_ref en las fuentes: no hay máster identificado para escuchar
- `i-ll-be-home-for-christmas--louisiana--2012`: sin audio_ref en las fuentes: no hay máster identificado para escuchar
