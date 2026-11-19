# Spike técnico: Essentia como motor local de análisis del catálogo musical

Fecha: 2026-09-28 · Repositorio `cv` (`/Users/luiscarlos/Documents/Pruebas/interactive-cv`), rama `main`, HEAD `064fc25`.

Estado: **experimental**. Nada de este spike se ha escrito en `catalog_master.json`, en `classification_template.*`, en `sample_v1/` ni en `/music/`. No hay commit, push ni deploy.

## 1. Conclusión

Essentia **se instala y funciona** en este Mac (M1, macOS 26.6.2) con wheels oficiales de PyPI, dentro de un venv propio, sin tocar nada global. Analiza una pista de 3–4 minutos en 20–33 s, y la salida es **determinista**: dos corridas completas dieron exactamente los mismos números.

Sirve para **asistir** a una persona, no para clasificar sola:

- **Género y subgénero:** es la señal más sólida. Los tres modelos coinciden en el género en las 5 pistas.
- **BPM:** solo es fiable si tres estimadores coinciden. Pasó en 1 de 5 pistas. En 2 hubo error de octava (140 frente a 70) y en otras 2 los estimadores discreparon sin relación de octava.
- **Voz:** detecta presencia de voz. No distingue `vocal` de `wordless_vocal`.
- **Mood, Emotion, Energy, Theme y Use/Scene:** los modelos oficiales no los resuelven. Se quedan como humanos.

**Hay un bloqueo que debes decidir tú antes de adoptarlo:** la licencia. La librería es AGPLv3 y la documentación la presenta «para aplicaciones no comerciales». Los modelos preentrenados son CC BY-NC y para uso comercial hace falta una licencia propietaria del MTG-UPF (sección 8). Si clasificar el catálogo para sync o licencias cuenta como uso comercial, no se puede usar en producción sin esa licencia.

## 2. Estado inicial y preservación

- `git status` al empezar: 6 ficheros modificados (`css/styles.css`, `cv.html`, `index.html`, `js/site.js`, `js/strings.js`, `music/index.html`) y 7 entradas sin versionar (`BRAND.md`, `One Page Luis Guinea/`, `cover.png`, `data/`, `favicon.ico`, `local-server.js`, `profile_pic.png`). Todo `data/` está sin versionar.
- `data/music-catalog/` contiene `TAXONOMY.md`, `SCHEMA.md`, `vocabularies.json`, `catalog_master.json` (91 obras), la plantilla de clasificación, los scripts `build_catalog.py`, `check_integrity.py`, `verify_catalog.py`, `verify_classification.py` y `select_and_classify_sample.py`, y las carpetas `sample_v1/` e `internal/`.
- Antes de empezar se guardó el sha256 de los 108 ficheros modificados o sin versionar. Al terminar, los 108 coinciden (`shasum -c` sin fallos). `git status` solo añade ficheros bajo `data/music-catalog/spikes/essentia/`. HEAD sigue siendo `064fc25`.
- `TAXONOMY.md` y `vocabularies.json` se leyeron y no se modificaron.

## 3. Instalación realizada

Todo lo instalado está en `/Users/luiscarlos/Documents/Pruebas/cv-essentia-spike-runtime/`, fuera del repositorio. Ocupa 942 MB y se puede borrar entero sin efectos en otro sitio.

| Qué | De dónde | Versión | Mecanismo |
|---|---|---|---|
| Python | Homebrew `python@3.14` ya instalado (`/opt/homebrew/opt/python@3.14/bin/python3.14`) | 3.14.7 | No se instaló nada; solo se usó para crear el venv |
| venv | `python3.14 -m venv` | — | `cv-essentia-spike-runtime/.venv` (473 MB) |
| `essentia-tensorflow` | PyPI, wheel oficial `cp314-macosx_15_0_arm64` publicado por el MTG el 2026-05-19 | 2.1b6.dev1438 | `pip install --require-hashes --no-index` desde `wheels/` (sha256 `c50c41f3…d192`, igual al publicado en PyPI) |
| `numpy`, `pyyaml`, `six` | PyPI (dependencias declaradas) | 2.5.3, 6.0.3, 1.17.0 | Igual, con hash fijado |
| Modelos | `https://essentia.upf.edu/models/` (sitio oficial del MTG-UPF) | ver tabla de la sección 4 | `fetch_models.py`: descarga a `.part`, renombra y fija el sha256 en `models.lock.json` |

- Se eligió `essentia-tensorflow` y no `essentia` porque incluye todos los algoritmos clásicos más los de inferencia TensorFlow. Los dos paquetes instalan el mismo módulo y no deben convivir.
- No se usó `sudo`, no se instaló nada con Homebrew, no se tocaron el `site-packages` global ni los ficheros de configuración de pip, y no se clonó ningún repositorio.
- Los wheels (100 MB) se conservan en `wheels/` para reinstalar sin red.
- **Fragilidad a tener en cuenta:** la última versión solo publica wheels para CPython 3.14. Si Homebrew actualiza `python@3.14` a 3.15, el venv tendrá que recrearse con un 3.14 fijado. Otra opción es quedarse con los wheels cacheados.
- No se evaluaron Docker (imágenes `mtgupf/essentia-tensorflow`, solo x86_64) ni compilar desde el código fuente. Con wheels nativos no hizo falta.

Reproducir desde cero:

```sh
R=/Users/luiscarlos/Documents/Pruebas/cv-essentia-spike-runtime
SP=data/music-catalog/spikes/essentia
/opt/homebrew/opt/python@3.14/bin/python3.14 -m venv $R/.venv
$R/.venv/bin/python -m pip install --require-hashes --only-binary=:all: -r $SP/requirements.lock.txt
$R/.venv/bin/python $SP/fetch_models.py $R/models           # verifica contra models.lock.json
python3 $SP/link_audio.py LISTA_DE_RUTAS.txt                # vincula audios (regla §12)
$R/.venv/bin/python $SP/analyze.py $R/models                # salida cruda → out/raw/
python3 $SP/map_taxonomy.py                                 # mapping experimental → out/mapped/, out/summary.md
(cd $SP && python3 -m unittest test_map_taxonomy -v)
```

`LISTA_DE_RUTAS.txt` se generó con `find` sobre `~/Documents`, `~/Music`, `~/Downloads`, `~/Desktop`, `~/Movies` y `~/Library/CloudStorage`, filtrando por wav, mp3, aif, aiff, flac y m4a. Salieron 18 686 ficheros.

## 4. Modelos evaluados

Todos son oficiales y están fijados por sha256 en `models.lock.json`.

| Modelo | Versión | Qué da | Sobre qué corre |
|---|---|---|---|
| `discogs-effnet-bs64-1` | 1 (2022-02-17) | Embeddings de 1280 dimensiones cada ~2 s | Audio a 16 kHz |
| `genre_discogs400-discogs-effnet-1` | 1 | 400 estilos Discogs (sigmoide) | Embeddings EffNet |
| `discogs-maest-30s-pw-2` | 2 (2025-01-22) | 400 estilos Discogs (sigmoide), transformer con ventanas de 30 s | Audio a 16 kHz |
| `mtg_jamendo_genre-discogs-effnet-1` | 1 | 87 géneros de MTG-Jamendo | Embeddings EffNet |
| `mtg_jamendo_moodtheme-discogs-effnet-1` | 1 | 56 tags de mood y tema | Embeddings EffNet |
| `mtg_jamendo_instrument-discogs-effnet-1` | 1 | 40 instrumentos | Embeddings EffNet |
| `voice_instrumental-discogs-effnet-1` | 2 (en el JSON) | voice o instrumental (softmax) | Embeddings EffNet |
| `msd-musicnn-1` | 1 | Embeddings MusiCNN | Audio a 16 kHz |
| `emomusic-msd-musicnn-2`, `deam-msd-musicnn-2` | 2 | Valence y arousal en escala 1–9 | Embeddings MusiCNN |
| `deeptemp-k16-3` (TempoCNN) | 1 (2020) | Tempo global, como segunda opinión | Audio a 11 025 Hz |

Algoritmos sin modelo: `RhythmExtractor2013` (método `multifeature`), `PercivalBpmEstimator` (segunda opinión de tempo) y `KeyExtractor` con tres perfiles (`bgate`, que es el predeterminado, `temperley` y `edma`).

## 5. Audios analizados

La vinculación aplica la regla `analisis_audio` de `TAXONOMY.md` §12: el nombre normalizado debe coincidir con el título o con `audio_ref`, y la duración debe diferir de `duration_ms` en 1,0 s como mucho. Resultado: **64 audios vinculados a 40 de las 91 obras** y 35 candidatos rechazados, casi todos por duración. Se eligieron 5 obras, una por artista, y en las 5 el nombre coincide con `audio_ref`. Los audios se leyeron en su sitio: no se copiaron, movieron ni modificaron, y `analyze.py` vuelve a comprobar su sha256 antes de analizarlos.

| Obra | Fichero (bajo `Google Drive recmusica/Mi unidad/`) | Duración / catálogo | Δ | sha256 (prefijo) |
|---|---|---|---|---|
| `sin-mirar-atras--alexander-acha--2024` | `Puño y letra/Sin Mirar Atras/Sin Mirar Atrás.wav` | 239,52 s / 240,000 s | 0,477 s | `92b8ae4b12b3f2a3` |
| `en-libertad-cover--ana-guinea--2020` | `Producciones/Ana Guinea/En Libertad (Master).mp3` | 196,08 s / 196,005 s | 0,070 s | `4b8f99d06a892e22` |
| `super-heroe--edson-corona--2017` | `Producciones/Luis Guinea/Producciones Varias/Quisiera Ser Un Súper Héroe.mp3` | 246,91 s / 246,857 s | 0,052 s | `0c9745a6e9271480` |
| `lo-que-queda-de-mi--escala-de-grises--2016` | `Songwriting/Demo Editoras/Lo Que Queda De Mí.mp3` | 210,08 s / 210,000 s | 0,077 s | `a55db647c588fc13` |
| `a-escondidas--isabella-macias--2018` | `Producciones/Bela/A ESCONDIDAS MSTR 1.5.m4a` | 173,13 s / 173,072 s | 0,056 s | `fce8371633de72f2` |

Observación: `Lo Que Queda De Mí.mp3` está en una carpeta llamada «Demo Editoras». Cumple la regla §12, pero si la mezcla publicada es distinta, los resultados pueden variar un poco.

No hizo falta descargar material de terceros ni pedirte audios: había suficientes para cinco pistas.

## 6. Resultados crudos y mapping experimental

La salida cruda está en `out/raw/<id>.json`: las 400 puntuaciones Discogs de cada modelo y todas las de los demás, con su modelo, versión y sha256. El mapping está en `out/mapped/<id>.json` y la tabla en `out/summary.md`.

### Tempo

| Obra | RhythmExtractor2013 (confianza, escala 0–5,32) | Percival | TempoCNN | Nivel | Tempo Class si se toma RE2013 |
|---|---|---|---|---|---|
| A Escondidas | 97,96 (1,75, buena) | 97,97 | 98,0 | **automatizable con muestreo** | medium |
| En Libertad | 122,58 (−0,05, muy baja) | 95,7 | 92,0 | asistible | fast (dudoso) |
| Lo Que Queda De Mí | 139,76 (0,43, muy baja) | 69,84 | 70,0 | asistible, octava dudosa | very_fast (probable error: la alternativa es 70, slow) |
| Sin Mirar Atrás | 110,61 (0,82, muy baja) | 83,35 | 166,0 | asistible | medium (tres valores sin acuerdo) |
| Súper Héroe | 139,99 (2,72, buena) | 69,84 | 140,0 | asistible, octava dudosa | very_fast (trap: 140 con sensación half-time de 70) |

`RhythmExtractor2013` por sí solo habría puesto `very_fast` a una balada. La taxonomía (§7) pide el pulso que marcaría un oyente, y ningún detector sabe elegir entre 70 y 140. La regla que se implementó marca el BPM como automatizable solo cuando los tres estimadores coinciden (±4 %) y la confianza es al menos buena. En los demás casos se muestran las alternativas de octava para que decida una persona.

### Tonalidad (experimental, fuera del esquema)

| Obra | bgate | temperley | edma | Consenso |
|---|---|---|---|---|
| A Escondidas | Ab minor (0,84) | F# major (0,77) | Ab minor (0,82) | Ab minor, 2/3 |
| En Libertad | G major (0,85) | C major (0,85) | G major (0,82) | G major, 2/3 |
| Lo Que Queda De Mí | Bb minor (0,92) | C# major (0,81) | Bb minor (0,91) | Bb minor, 2/3 |
| Sin Mirar Atrás | Bb major (0,94) | Bb major (0,92) | Bb major (0,88) | Bb major, 3/3 |
| Súper Héroe | A minor (0,90) | A minor (0,88) | A minor (0,87) | A minor, 3/3 |

Cuando hay discrepancia, `temperley` cae en la relativa mayor (Bb minor → C#/Db major) o en una tonalidad vecina. No hay tonalidades de referencia con las que comparar, así que la precisión no está medida.

### Género y subgénero

Un género se propone solo si al menos 2 de los 3 modelos (EffNet-Discogs400, MAEST, Jamendo) lo puntúan con 0,10 o más. Solo se mapean los estilos con equivalencia defendible, recogidos en tablas explícitas de `map_taxonomy.py`.

| Obra | Top-3 crudo de MAEST | Género sugerido | Subgénero sugerido |
|---|---|---|---|
| A Escondidas | Dance-pop 0,73 · Tropical House 0,30 · House 0,22 | pop, electronic (latin_urban también pasa el umbral: Reggaeton 0,19) | dance_pop, house |
| En Libertad | Rock/Acoustic 0,26 · Folk 0,20 · Pop/Ballad 0,18 | folk_singer_songwriter, pop | — |
| Lo Que Queda De Mí | Pop/Ballad 0,30 · Pop/Vocal 0,18 · Latin/Tejano 0,09 | pop | pop_ballad |
| Sin Mirar Atrás | Pop/Ballad 0,51 · Pop/Vocal 0,28 · Pop Rock 0,28 | pop, rock | pop_ballad, pop_rock |
| Súper Héroe | Trap 0,57 · Pop Rap 0,28 · Conscious 0,15 | hip_hop | trap |

Los tres modelos coinciden en el género principal en las 5 pistas. MAEST da las puntuaciones más altas y definidas. EffNet-Discogs400 muestra más ruido: por ejemplo, «Laïkó» (pop griego) sale como estilo principal de «Lo Que Queda De Mí», con 0,19. Los estilos Gospel, que exigirían letra devocional para ser `christian_worship`, no se proponen nunca: solo se señalan. Ninguna pista los activó.

### Mood

Con la tabla estricta (solo tags que describen el sonido), **4 de 5 pistas no reciben ningún mood** y la quinta recibe `calm` (desde `relaxing`, 0,11). Los tags más altos de `mtg_jamendo_moodtheme` son de tema o de uso: `love` es el primero en 4 pistas, y aparecen `ballad`, `summer`, `christmas` (0,11 en «Sin Mirar Atrás», que no es navideña) y `sad`. Esto confirma que no deben traducirse a Emotion ni a Theme. Por eso quedan en crudo y sin mapear.

### Voz

| Obra | Media voice (softmax) | Fracción de frames con voice > 0,5 |
|---|---|---|
| A Escondidas | 0,62 | 0,68 |
| En Libertad | 0,90 | 0,91 |
| Lo Que Queda De Mí | 0,96 | 0,98 |
| Sin Mirar Atrás | 0,94 | 0,95 |
| Súper Héroe | 0,83 | 0,82 |

La media se diluye con las intros y los puentes instrumentales: con un umbral de 0,9 sobre la media, 2 pistas cantadas habrían salido «indecisas». Con la fracción de frames se detecta voz en las 5. El mapping nunca escribe `vocal`, porque distinguirlo de `wordless_vocal` exige saber si la letra es inteligible. La muestra no tiene instrumentales, así que **no se ha medido la detección de `instrumental`**.

### Instrumentación (experimental, fuera del esquema; umbral 0,15)

| Obra | Detectado |
|---|---|
| A Escondidas | bass 0,56, synthesizer 0,48, keyboard 0,43, drums 0,42, percussion 0,37, guitar 0,36, piano 0,17 |
| En Libertad | acousticguitar 0,39, guitar 0,31, drums 0,20, voice 0,20, bass 0,19, piano 0,17 |
| Lo Que Queda De Mí | guitar 0,27, piano 0,26, acousticguitar 0,25, bass 0,22, drums 0,21, synthesizer 0,17, electricguitar 0,17 |
| Sin Mirar Atrás | piano 0,35, electricguitar 0,30, guitar 0,28, drums 0,27, synthesizer 0,24, bass 0,24, acousticguitar 0,18 |
| Súper Héroe | piano 0,43 (drummachine solo 0,07, en un trap) |

### Arousal y valence (solo señal auxiliar)

Con emoMusic, arousal va de 3,57 a 5,28 y valence de 3,83 a 4,81. Con DEAM, arousal va de 4,25 a 5,90 y valence de 4,12 a 6,13. Las cinco pistas caen en una franja estrecha en torno al centro de la escala 1–9, así que discriminan poco. No se traducen a Emotion ni a Energy.

## 7. Coste de ejecución local

Medido en un Apple M1 con 16 GB. Hubo varias corridas completas de las 5 pistas; aquí van las dos últimas, con el mismo código.

- **Por pista:** entre 20,5 y 32,9 s de reloj para audios de 173 a 247 s, es decir, un factor de tiempo real de 0,09 a 0,13. En una corrida, `/usr/bin/time` registró 443 s de CPU de usuario para 97 s de reloj, así que usa unos 4–5 núcleos y cada pista cuesta unos 90 CPU·s.
- **Reparto:** MAEST se lleva de 13,6 a 22,2 s por pista (unos dos tercios del total). MusiCNN, unos 2,5 s. RhythmExtractor2013, unos 2 s. EffNet, entre 1,1 y 1,6 s. Percival, entre 0,5 y 0,8 s. KeyExtractor con tres perfiles, unos 0,3 s. TempoCNN, unos 0,1 s. Cada cabeza de clasificación, menos de 0,03 s.
- **Memoria:** pico de RSS de 3,9–4,2 GB en las dos últimas corridas (4,4 GB en una anterior), sobre todo por MAEST.
- **Carga de modelos:** 0,26–0,40 s al construir los algoritmos. TensorFlow difiere parte de la carga a la primera inferencia, que queda dentro del tiempo de la primera pista.
- **Estimación para el catálogo:** las 40 obras con audio vinculado tardarían unos 15–20 min con MAEST, o unos 5 min sin él.
- **Variabilidad:** la misma pista varió hasta 6 s entre corridas (probablemente carga térmica o de la máquina). Las predicciones no cambiaron ni en un decimal.

## 8. Licencias (condición previa para adoptarlo)

- **Librería Essentia:** AGPLv3. La página oficial de licencias dice que está disponible bajo AGPLv3 «para aplicaciones no comerciales» y que para uso comercial hay que licenciarla con el MTG-UPF.
- **Modelos:** la página de modelos dice «CC BY-NC-SA 4.0»; la de licencias dice «CC BY-NC-ND 4.0». Las dos son **no comerciales**, y en ambos casos hay una licencia propietaria disponible si se pide.
- Esto no es asesoría legal. El spike es una evaluación interna. Usarlo en producción para clasificar un catálogo que se ofrece para sync o licencias puede contar como uso comercial. Esa decisión es tuya, y quizá haya que consultar al MTG-UPF.

## 9. Evaluación campo por campo

| Campo | Veredicto | Evidencia del spike | Modelo que lo asiste |
|---|---|---|---|
| `tempo_bpm` | **Asistible.** Automatizable solo cuando hay triple acuerdo | 1 de 5 con acuerdo; 2 de 5 con error de octava; 2 de 5 sin acuerdo | RhythmExtractor2013 + PercivalBpmEstimator + TempoCNN `deeptemp-k16-3` |
| `tempo_class` | **Derivable** del BPM confirmado; hereda su estado | Umbrales de `vocabularies.json`, probados | — |
| `genre` | **Asistible** (señal fuerte) | Acuerdo 3/3 en el género principal en 5 de 5. Sin datos de referencia humanos: la precisión no está medida | MAEST 30s-pw-2 (principal) + EffNet-Discogs400 + Jamendo genre (voto) |
| `subgenre` | **Asistible** | Propuesto en 4 de 5 (ninguno en En Libertad); precisión sin medir | Los mismos |
| `mood` | **Humano** | 4 de 5 sin tag de atmósfera; los tags altos son de tema o uso | Ninguno (`moodtheme` solo en crudo) |
| `emotion` | **Humano** | No se produce; arousal y valence solo como apoyo y con poca dispersión | — |
| `energy` | **Humano** | No hay modelo validado; arousal en franja estrecha | — |
| `vocals_instrumental` | **Asistible** (presencia de voz) | Voz detectada en 5 de 5 por fracción de frames; `instrumental` sin medir | `voice_instrumental-discogs-effnet-1` |
| `vocal_type` | **Humano** | No se infiere, como se pidió | — |
| `language` | **Humano** | No hay modelo en el spike; no se infiere | — |
| `theme` | **Humano** | Exige letra; los tags de Jamendo (`love`, `christmas`) no son fiables ni se mapean | — |
| `use_scene` | **Humano** (§11) | No se produce nunca | — |
| key/scale (fuera del esquema) | **Asistible, experimental** | Consenso 3/3 en 2 de 5 y 2/3 en 3 de 5; sin datos de referencia | KeyExtractor (bgate + edma; temperley como control) |
| Instrumentation (fuera del esquema) | **Asistible, experimental** | Plausible en guitarras, synth y bajo; falla la caja de ritmos en el trap | `mtg_jamendo_instrument-discogs-effnet-1` |

## 10. Discrepancias y limitaciones

- **No hay datos de referencia.** Ninguna de las 5 pistas tiene todavía clasificación humana, así que el spike mide coherencia entre modelos, estabilidad y coste, **no precisión**. El siguiente paso para decidir con números es que etiquetes estas 5 pistas, o mejor 15–20, y comparar.
- La muestra es pequeña (5 pistas), toda cantada y casi toda pop o latina. Faltan instrumentales, piezas orquestales y tempo libre.
- Los umbrales (0,10 para género y mood, 0,15 para instrumentos, 0,50 de frames con voz, ±4 % de tempo) son de partida y no están calibrados.
- EffNet-Discogs400 propone estilos regionales ajenos al catálogo, como «Laïkó» y «Éntekhno». Si se usa solo, añade ruido.
- `Pop---Vocal`, `Rock---Acoustic` y `Latin` a secas no tienen correspondencia defendible y no se mapean, aunque puntúen alto.
- El modelo oficial de timbre de voz (`gender-discogs-effnet`) existe, pero no se evaluó porque se pidió no inferir Vocal Type.

## 11. Recomendación técnica

1. **Adoptarlo solo como asistente, y solo si se resuelve la licencia** (sección 8). Sus sugerencias entrarían como `analisis_audio` pendientes de confirmación humana, nunca como valores asignados.
2. **Instalación:** un venv de Python 3.14 con `requirements.lock.txt` (hashes fijados) y `models.lock.json`, fuera del repositorio, más la caché de wheels para reinstalar sin red. No hace falta Docker ni compilar.
3. **Modelos que conviene conservar:** `discogs-maest-30s-pw-2`, `discogs-effnet-bs64-1` con las cabezas `genre_discogs400`, `mtg_jamendo_genre`, `voice_instrumental` y `mtg_jamendo_instrument`, y `deeptemp-k16-3`.
4. **Modelos que se pueden descartar:** `mtg_jamendo_moodtheme`, `msd-musicnn-1`, `emomusic-msd-musicnn-2` y `deam-msd-musicnn-2`. No aportan nada que el esquema pueda usar y MusiCNN cuesta unos 2,5 s por pista.
5. **Antes de integrar nada:** clasificar a mano un conjunto de referencia (15–20 pistas con audio vinculado; hay 40 obras disponibles), medir la precisión de género, BPM y tonalidad, calibrar los umbrales y decidir si `tempo_class`, la tonalidad y la instrumentación entran en el esquema. `TAXONOMY.md` §13 ya las tiene como decisiones abiertas.

## 12. Ficheros del spike

Todos nuevos, en `data/music-catalog/spikes/essentia/`. No se modificó ningún fichero existente.

| Fichero | Papel |
|---|---|
| `INFORME-SPIKE-ESSENTIA-20260928.md` | Este informe |
| `requirements.lock.txt` | Dependencias con hash |
| `models.lock.json` | 22 ficheros de modelo con URL, tamaño y sha256 |
| `fetch_models.py` | Descarga y verificación de modelos |
| `link_audio.py` | Vinculación audio–obra (§12) y selección de pistas |
| `analyze.py` | Salida cruda (necesita el venv) |
| `map_taxonomy.py` | Mapping experimental y `summary.md` |
| `test_map_taxonomy.py` | 11 pruebas focalizadas |
| `audio_links.json`, `out/` | Resultados; el `.gitignore` del spike los excluye porque llevan rutas de Drive con el correo de la cuenta |
| `.gitignore` | Excluye `out/`, `audio_links.json` y `__pycache__/` |

Pruebas: `python3 -m unittest test_map_taxonomy` → 11/11 OK. Control negativo: se inyectaron un mapping `sad → melancholic`, un subgénero con padre incorrecto y una conversión de voz a `vocal`, y fallaron 4 pruebas, como se esperaba. No se ejecutó ninguna suite completa del proyecto.
