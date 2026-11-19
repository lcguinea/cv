# Revisión editorial de metadatos musicales de /music/

Fecha: 2026-10-14. Estado: **borrador para revisión de Luis Guinea**. Este documento no cambia datos publicados: `human_review_decisions.json`, `js/music-data.js` y la interfaz siguen intactos.

Compañero tabular: `revision_metadatos_musica_20261014.csv` (64 filas, mismas columnas y más evidencia técnica). Ajustes de interfaz propuestos: `propuesta_ux_filtros_20261014.md`.

## 1. Alcance, fuentes y método

- **Obras:** las 64 publicadas en `/music/`, en el mismo orden curado de la web. Se obtienen con el propio generador (`generate_public_music_data.py`), así que títulos, artistas y años son exactamente los publicados.
- **Fuentes consultadas:**
  - `catalog_master.json` y `catalog_recordings.json`: título, artistas, año, tipo de lanzamiento, versión y créditos.
  - `spikes/essentia/human_review_decisions.json`: las 28 clasificaciones humanas, revisión del 2026-09-28.
  - `vocabularies.json`: vocabulario aprobado de 14 géneros y 12 moods.
  - `music_preview_manifest.json`: fragmentos de letra transcritos para elegir el estribillo de cada preview.
  - Los 64 másteres locales: los mismos archivos de los que se recortaron las previews, verificados por sha256.
- **Campo `editorial` del catálogo:** está vacío (sin género ni mood) en las 64 obras. La única fuente de clasificación existente es la revisión humana.
- **Análisis de señal:** se ejecutó Essentia 2.1b6, con los modelos del spike fijados por sha256, sobre los 64 másteres completos.
  - Género: MAEST Discogs400, EffNet Discogs400 y MTG-Jamendo genre.
  - Atmósfera e instrumentos: MTG-Jamendo mood/theme e instrument.
  - Voz/instrumental y tempo: detector de voz, RhythmExtractor2013, Percival y TempoCNN.
  - Tonalidad (tres perfiles), complejidad dinámica, sonoridad y danceability.
  - El mapeo a la taxonomía es el de `spikes/essentia/map_taxonomy.py`, sin cambios.

### Qué significa «escucha» en este documento

**Nadie ha escuchado las 36 grabaciones pendientes para preparar este documento.** Yo no puedo escuchar audio. Lo que hice fue medir la señal con modelos automáticos y leer los metadatos. Por eso cada propuesta indica su base:

- `Señal (Essentia) + metadatos`: descriptores medidos sobre el máster, más título, versión, créditos y artista.
- `… + fragmento de letra transcrito`: se usa además el estribillo transcrito del manifiesto de previews.
- `… + obra original conocida (cover)`: se usa además lo que se sabe públicamente de la canción original.

Ninguna propuesta está marcada como `human_review`. Todas requieren tu escucha o validación antes de publicarse.

### Fiabilidad medida del análisis automático

Antes de proponer nada, comparé la sugerencia de Essentia con tus 28 clasificaciones:

- **Género:** Essentia coincide en al menos un género en **17 de 28** obras, alrededor del 61 %.
  - Falla con lo latino y lo regional: La Martiniana y El Feo (regional mexicano), El Beso (bolero) y Agua de Mar.
  - Acierta con pop, rock y folk.
- **Mood:** coincide en **0 de 28**. El modelo de atmósfera no sirve para este catálogo.

En consecuencia:

- Las propuestas de **género** combinan los modelos con los metadatos. Su confianza va de baja a alta.
- Las propuestas de **mood** no salen del modelo de atmósfera. Se razonan a partir de tres cosas:
  - descriptores medibles: modo mayor o menor, tempo, instrumentación, dinámica y danceability;
  - la letra transcrita;
  - el patrón editorial de tus 28 decisiones.
- Por eso casi todos los moods llevan confianza **baja**.

## 2. Cómo usar esta revisión

1. **Bloque A (28 revisadas):** confirma que cada clasificación existente puede publicarse tal cual. No se ha modificado ninguna.
2. **Bloque B (36 propuestas):** para cada obra, acepta, corrige o rechaza el género y el mood. La columna «Decisión pendiente» dice qué escuchar.
3. **Al aprobar,** las decisiones se pueden transcribir a `human_review_decisions.json` (`values.genre`, `values.mood`, `evidence: human_review`) y regenerar `js/music-data.js`. No hay que tocar la interfaz.

En el CSV, filtra por la columna `grupo` para separar los dos bloques. La columna `evidencia_senal` contiene la evidencia técnica completa.

## 3. Bloque A · 28 clasificaciones revisadas (se conservan sin cambios)

| # | Título | Artistas | Año | Géneros actuales | Moods actuales | Essentia (solo referencia) | Decisión pendiente |
|---|---|---|---|---|---|---|---|
| 1 | Hasta Que Lleguemos Al Mar | Luis Guinea; Tony Barhoum | 2024 | Pop; Folk / Cantautor | Cálida; Luminosa | Folk / Cantautor | Confirmar publicación |
| 2 | Hace Tanto Tiempo | Luis Guinea | 2021 | Pop; Folk / Cantautor | Cálida; Íntima; Melancólica | Pop; Folk / Cantautor | Confirmar publicación |
| 3 | Volver a Verte | Luis Guinea | 2020 | Pop; Latino tradicional | Cálida; Íntima; Onírica | — | Confirmar publicación |
| 5 | Nuestro Hogar | Luis Guinea | 2022 | Pop; Rock | Cálida; Luminosa | Pop; Rock | Confirmar publicación |
| 6 | 12 Meses | Rogelio Edel | 2022 | Pop; Folk / Cantautor | Cálida; Íntima; Melancólica | Rock; Pop | Confirmar publicación |
| 7 | La Bamba | Rogelio Edel | 2022 | Reggae | Luminosa; Cálida; Juguetona; Rítmica | — | Confirmar publicación |
| 9 | Abrazo Imaginario | Ricardo Bojalil | 2022 | Pop | Cálida; Íntima; Melancólica | Pop; Rock | Confirmar publicación |
| 10 | Allá | Rogelio Edel | 2022 | Pop | Cálida; Íntima; Melancólica | Pop; Rock | Confirmar publicación |
| 11 | Anoche Me Enamoré | Rogelio Edel | 2021 | Pop | Cálida; Íntima; Luminosa | Pop; Jazz y blues | Confirmar publicación |
| 12 | Eres Veneno | Rogelio Edel | 2024 | Pop; Rock | Melancólica; Tensa | Folk / Cantautor; Rock | Confirmar publicación |
| 13 | Imagina | Rogelio Edel | 2024 | Pop | Cálida; Íntima; Onírica | — | Confirmar publicación |
| 14 | Invencible | Ana Guinea | 2021 | Pop; Rock | Cálida; Épica | Pop; Rock | Confirmar publicación |
| 15 | Si Antes Te Hubiera Conocido - Cover Acústico | Ana Guinea; Luis Guinea | 2024 | Pop; Folk / Cantautor | Cálida; Íntima; Luminosa | — | Confirmar publicación |
| 16 | Vida Tras Vida | Ana Guinea | 2024 | Pop; Folk / Cantautor | Cálida; Melancólica; Íntima | Folk / Cantautor; Rock | Confirmar publicación |
| 17 | Volver a Verte | Ana Guinea | 2022 | Pop; Folk / Cantautor | Cálida; Íntima; Melancólica | Folk / Cantautor; Pop | Confirmar publicación |
| 18 | Me Voy | Rogelio Edel; Asociación Nacional de Ex Integrantes de la Rondalla de Saltillo | 2025 | Pop; Folk / Cantautor | Cálida; Melancólica; Íntima | Rock | Confirmar publicación |
| 19 | Antes de Irme | Luis Guinea | 2023 | Pop; Folk / Cantautor | Cálida; Íntima; Melancólica | Folk / Cantautor | Confirmar publicación |
| 20 | Bendito Cacao | Karla Bravo; Luis Guinea | 2022 | Pop; Folk / Cantautor | Cálida; Luminosa; Juguetona | Folk / Cantautor | Confirmar publicación |
| 21 | De Cabeza | Luis Guinea | 2020 | Pop; Rock | Cálida; Luminosa | Folk / Cantautor | Confirmar publicación |
| 22 | Agua de Mar | Luis Guinea; Salo; Efra Ardila | 2021 | Pop; Folk / Cantautor | Cálida; Luminosa; Juguetona | Urbano latino | Confirmar publicación |
| 26 | El Beso | Tufic; Luis Guinea | 2026 | Pop; Latino tradicional | Cálida; Íntima; Vintage | Tropical | Confirmar publicación |
| 27 | La Martiniana | Luis Guinea | 2025 | Regional mexicano | Cálida; Melancólica; Épica | Folk / Cantautor; Pop | Confirmar publicación |
| 31 | How Deep Is Your Love | Luis Guinea | 2022 | Pop; R&B / Soul | Cálida; Íntima; Onírica | Pop; Rock | Confirmar publicación |
| 46 | Así Habla El Amor | Luis Guinea | s/f | Pop; Folk / Cantautor | Cálida; Luminosa; Íntima | Pop; Rock | Confirmar publicación |
| 47 | El Feo | Luis Guinea | s/f | Regional mexicano | Luminosa; Juguetona; Vintage | Cinematográfica y clásica; Pop | Confirmar publicación |
| 48 | Inenarrable (Qué Suerte) | Luis Guinea | s/f | Pop; Folk / Cantautor | Cálida; Íntima; Melancólica | Pop | Confirmar publicación |
| 49 | Ojos Marrones - Cover | Luis Guinea | s/f | Pop; Folk / Cantautor | Cálida; Luminosa; Juguetona | Rock | Confirmar publicación |
| 50 | Promesas Decepciones - Cover | Luis Guinea | s/f | Pop; Folk / Cantautor | Melancólica; Íntima | Rock; Pop | Confirmar publicación |

La columna Essentia es informativa. Cuando discrepa (La Martiniana, El Feo, Agua de Mar, El Beso…), prevalece tu decisión humana, como fija `human_review_decisions.json`.

## 4. Bloque B · 36 propuestas nuevas

### 4.1 Vista rápida

| # | Título | Artistas | Año | Géneros propuestos | Moods propuestos | Confianza |
|---|---|---|---|---|---|---|
| 4 | Cómo Decirte | Luis Guinea; Pablo Delgado | 2022 | Pop; Rock | Cálida; Luminosa | género: media · mood: baja |
| 8 | A Escondidas | Isabella Macías | 2018 | Pop; Urbano latino | Rítmica; Juguetona | género: pop alta, urbano latino baja · mood: baja |
| 23 | Sunday Morning | Rogelio Edel | 2021 | Pop; Folk / Cantautor | Cálida; Íntima | género: media · mood: baja |
| 24 | In My Life - Cover | Rogelio Edel | 2021 | Pop; Folk / Cantautor | Cálida; Íntima | género: media · mood: baja |
| 25 | Contigo Aprendí - Cover | Ana Guinea | 2020 | Pop; Latino tradicional | Cálida; Íntima | género: media · mood: media |
| 28 | I Want U | Rogelio Edel | 2025 | Pop; Folk / Cantautor | Cálida; Íntima | género: media · mood: baja |
| 29 | Mejor Versión | Rogelio Edel | 2025 | Pop; Urbano latino | Rítmica; Luminosa | género: media-alta · mood: baja |
| 30 | Te Extraño | Rogelio Edel | 2025 | Pop; Folk / Cantautor | Cálida; Íntima; Melancólica | género: media · mood: baja |
| 32 | Jesus, Set Me Free | Luis Guinea | 2021 | Rock; Pop | Cálida | género: media · mood: baja |
| 33 | ¿Por Qué Lloras? | Renata Isabel; Luis Guinea | 2017 | Pop; Folk / Cantautor | Íntima; Melancólica | género: media · mood: baja |
| 34 | Sin Mirar Atrás | Alexander Acha | 2024 | Pop; Rock | Cálida; Luminosa | género: media · mood: baja |
| 35 | Llegue Muy Tarde | Valeria Ferro | 2023 | Pop; Folk / Cantautor | Íntima; Melancólica | género: baja · mood: baja |
| 36 | Si Estás De Paso | Allan Perz | 2016 | Pop; Rock | Melancólica; Cálida | género: media · mood: baja |
| 37 | Alguien Como Yo | Segundo Piso | 2014 | Pop; Rock | Luminosa; Cálida | género: media · mood: baja |
| 38 | Tóxica | Isabella Macías | 2018 | Pop | Rítmica | género: alta · mood: baja |
| 39 | Toxic | Isabella Macías | 2018 | Pop | Rítmica | género: alta · mood: baja |
| 40 | Quién Soy - Acústica | Louisiana | 2017 | Pop; Folk / Cantautor | Íntima; Melancólica | género: media · mood: media |
| 41 | A Million Dreams - Acoustic Cover | Isabella Macías | 2018 | Pop | Íntima; Cálida | género: media · mood: baja |
| 42 | Shallow - Cover | Ana Guinea | 2020 | Pop; Rock | Íntima; Épica | género: media · mood: baja |
| 43 | En Libertad - Cover | Ana Guinea | 2020 | Pop; Folk / Cantautor | Cálida; Íntima | género: media · mood: baja |
| 44 | Te Esperé - Cover | Ana Guinea | 2020 | Pop; Folk / Cantautor | Íntima; Melancólica | género: media · mood: media |
| 45 | Súper Héroe | Edson Corona; Charlie B | 2017 | Hip-Hop; Pop | Cálida; Melancólica | género: alta · mood: baja |
| 51 | It Feels Like Falling In Love | Anne Noor | s/f | Pop; Jazz y blues | Cálida; Íntima | género: pop media, jazz baja · mood: baja |
| 52 | Peligro | Nina Jori; Carla Calderon; Luis Guinea; Salvador Álvarez | s/f | Urbano latino; Pop | Rítmica; Juguetona | género: media · mood: baja |
| 53 | Hagamos Un Trío | Luis Guinea; Mirley Cauich Navarro | s/f | Folk / Cantautor; Pop | Juguetona; Luminosa | género: alta · mood: media |
| 54 | Dime Señorita | Carla Calderón; Luis Guinea; Efraín Ardila; Brandon Orr | s/f | Urbano latino; Pop | Rítmica; Cálida | género: alta · mood: baja |
| 55 | Vuelta Completa | Luis Guinea; Carla Merchant; Angel Elizalde; Paola Zozaya | s/f | Urbano latino; Pop | Rítmica; Luminosa | género: alta · mood: baja |
| 56 | Diamonds - Cover | Luis Guinea | s/f | Cinematográfica y clásica; Electrónica | Onírica; Épica | género: media · mood: baja |
| 57 | One Last Time vs Rather Be vs Outside vs Summer | Luis Guinea | s/f | Cinematográfica y clásica; Pop | Épica; Luminosa | género: media · mood: baja |
| 58 | Prometheus | Luis Guinea | s/f | Cinematográfica y clásica; Electrónica | Épica; Onírica | género: alta · mood: media |
| 59 | She Wolf - Cover | Luis Guinea | s/f | Cinematográfica y clásica; Electrónica | Onírica; Épica | género: media · mood: baja |
| 60 | Singularidad del Genio | Luis Guinea | s/f | Cinematográfica y clásica | Melancólica; Épica | género: alta · mood: media |
| 61 | Alacrán | Daniela Gómez | s/f | **pendiente de escucha** | **pendiente de escucha** | insuficiente |
| 62 | Jinne, Jinne | Canciones de Puño y Letra | s/f | Pop | Luminosa; Juguetona; Rítmica | género: alta · mood: media |
| 63 | Dame Más de Ti | Rogelio Edel | s/f | Pop; Rock | Luminosa; Cálida | género: media · mood: baja |
| 64 | Te Vi (We Belong Together) | Rogelio Edel; Luis Guinea | s/f | Pop; Electrónica | Onírica; Íntima | género: media · mood: media |

### 4.2 Justificación y decisión, obra por obra

#### 4. Cómo Decirte — Luis Guinea, Pablo Delgado (2022)

- **Estado:** pendiente. Tipo Single. Créditos de Luis: Artist, Songwriter, Producer.
- **Propuesta:** géneros Pop; Rock; moods Cálida; Luminosa.
- **Confianza:** género: media · mood: baja. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** Banda eléctrica completa (bajo, batería, guitarras, sintetizador). Ritmo ~160/80 BPM con buena confianza (1,9). MAEST: Pop Rock, Alternative Rock y Ska; Jamendo: pop y reggae. Letra romántica («cómo decirte que te quiero junto a mí»).
- **Decisión pendiente:** Escuchar: ¿hay contratiempo ska o reggae? Si lo hay, valorar «reggae» en lugar de «rock».

#### 8. A Escondidas — Isabella Macías (2018)

- **Estado:** pendiente. Tipo Single. Créditos de Luis: Producer.
- **Propuesta:** géneros Pop; Urbano latino; moods Rítmica; Juguetona.
- **Confianza:** género: pop alta, urbano latino baja · mood: baja. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** MAEST Dance-pop 0,69 con Reggaeton 0,24 y Tropical House 0,22. Pulso estable de 98 BPM (tres estimadores coinciden). Base de sintetizador, bajo y percusión. Estribillo «No me digas que no» repetido 7 veces.
- **Decisión pendiente:** Confirmar si el ritmo es dembow (urbano latino) o solo dance-pop. Si es solo dance-pop, dejar únicamente «pop».

#### 23. Sunday Morning — Rogelio Edel (2021)

- **Estado:** pendiente. Tipo Single. Créditos de Luis: Producer.
- **Propuesta:** géneros Pop; Folk / Cantautor; moods Cálida; Íntima.
- **Confianza:** género: media · mood: baja. **Base:** Señal (Essentia) + metadatos. **Escucha humana:** no.
- **Justificación:** MAEST: Acoustic, Folk y Neo Soul; Jamendo: pop y popfolk. Guitarra acústica, piano y bajo. Tonalidad Si♭ mayor (3/3). ~80 BPM, con confianza baja. Canción en inglés.
- **Decisión pendiente:** Escuchar: valorar «rnb_soul», porque MAEST detecta un leve rastro de Neo Soul (0,07).

#### 24. In My Life - Cover — Rogelio Edel (2021)

- **Estado:** pendiente. Tipo Single. Créditos de Luis: Producer.
- **Propuesta:** géneros Pop; Folk / Cantautor; moods Cálida; Íntima.
- **Confianza:** género: media · mood: baja. **Base:** Señal (Essentia) + metadatos + obra original conocida (cover). **Escucha humana:** no.
- **Justificación:** Versión de «In My Life» (The Beatles). La señal indica arreglo acústico: guitarra acústica, bajo y piano; Jamendo: pop 0,57 y popfolk 0,35. La mayor (3/3), 113 BPM.
- **Decisión pendiente:** Decidir si añadir «vintage», solo si la producción evoca deliberadamente la época de la versión original.

#### 25. Contigo Aprendí - Cover — Ana Guinea (2020)

- **Estado:** pendiente. Tipo Album. Créditos de Luis: Producer.
- **Propuesta:** géneros Pop; Latino tradicional; moods Cálida; Íntima.
- **Confianza:** género: media · mood: media. **Base:** Señal (Essentia) + metadatos + obra original conocida (cover). **Escucha humana:** no.
- **Justificación:** Versión de «Contigo aprendí» (Armando Manzanero), un bolero. MAEST: Fado 0,29, Ballad 0,25 y Vocal 0,21. Guitarra acústica y voz al frente. ~81 BPM. Usa el mismo par que tus boleros revisados (El Beso, Volver a Verte 2020).
- **Decisión pendiente:** Escuchar: «latino tradicional» solo si el arreglo conserva el lenguaje de bolero; si no, «pop» + «folk / cantautor».

#### 28. I Want U — Rogelio Edel (2025)

- **Estado:** pendiente. Tipo EP. Créditos de Luis: Producer.
- **Propuesta:** géneros Pop; Folk / Cantautor; moods Cálida; Íntima.
- **Confianza:** género: media · mood: baja. **Base:** Señal (Essentia) + metadatos. **Escucha humana:** no.
- **Justificación:** MAEST: Acoustic 0,37 y Folk 0,32; Jamendo: pop, popfolk y folk. Guitarra acústica predominante. Mi menor (2/3). Estribillo en inglés «I want you baby».
- **Decisión pendiente:** Validar el mood por escucha. El modo menor podría sugerir «melancólica».

#### 29. Mejor Versión — Rogelio Edel (2025)

- **Estado:** pendiente. Tipo EP. Créditos de Luis: Producer.
- **Propuesta:** géneros Pop; Urbano latino; moods Rítmica; Luminosa.
- **Confianza:** género: media-alta · mood: baja. **Base:** Señal (Essentia) + metadatos. **Escucha humana:** no.
- **Justificación:** MAEST: Reggaeton 0,58, Dance-pop 0,22 y Trap 0,10. 93 BPM con confianza alta (2,4) y acuerdo 3/3. Danceability alta (1,34). Fa♯ mayor (3/3).
- **Decisión pendiente:** Confirmar si el ritmo urbano es el eje o un color secundario.

#### 30. Te Extraño — Rogelio Edel (2025)

- **Estado:** pendiente. Tipo EP. Créditos de Luis: Producer.
- **Propuesta:** géneros Pop; Folk / Cantautor; moods Cálida; Íntima; Melancólica.
- **Confianza:** género: media · mood: baja. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** MAEST: Acoustic 0,39 y Folk 0,38; Jamendo: pop, popfolk y folk. Guitarra acústica al frente. La♭ mayor (3/3). Letra de pérdida («Siento que desapareció el color»).
- **Decisión pendiente:** «Melancólica» se apoya en la letra, no en la señal (la tonalidad es mayor). Confirmar por escucha.

#### 32. Jesus, Set Me Free — Luis Guinea (2021)

- **Estado:** pendiente. Tipo Single. Créditos de Luis: Artist, Songwriter.
- **Propuesta:** géneros Rock; Pop; moods Cálida.
- **Confianza:** género: media · mood: baja. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** MAEST: Indie Rock 0,38, Alternative Rock 0,38 y Pop Rock 0,18. Batería, bajo, guitarra eléctrica y sintetizador. ~72 BPM, Re mayor (3/3). Letra devocional en inglés («Oh Jesus set me free», 7 apariciones).
- **Decisión pendiente:** Decidir si es «cristiana y alabanza». El vocabulario exige letra devocional más convenciones de producción del género; si solo cuenta la temática, se queda en rock/pop con el tema faith_spirituality. El mood queda pendiente de escucha.

#### 33. ¿Por Qué Lloras? — Renata Isabel, Luis Guinea (2017)

- **Estado:** pendiente. Tipo Single. Créditos de Luis: Artist.
- **Propuesta:** géneros Pop; Folk / Cantautor; moods Íntima; Melancólica.
- **Confianza:** género: media · mood: baja. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** MAEST: Ballad 0,33, Vocal 0,20 y Folk 0,16. Guitarra acústica y piano. Si mayor (3/3), ~94 BPM. Estribillo «¿Por qué lloras? Si tú nunca abriste el…».
- **Decisión pendiente:** «Melancólica» se deduce de la letra; la señal no indica modo menor.

#### 34. Sin Mirar Atrás — Alexander Acha (2024)

- **Estado:** pendiente. Tipo Single. Créditos de Luis: Co-writer.
- **Propuesta:** géneros Pop; Rock; moods Cálida; Luminosa.
- **Confianza:** género: media · mood: baja. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** MAEST: Ballad 0,31 y Pop Rock 0,16; Jamendo: pop 0,49 y rock 0,29. Banda con piano y guitarra eléctrica, mezcla densa (−13 dB). Si♭ mayor (3/3). Estribillo esperanzado («Deja hoy que paso al amor»).
- **Decisión pendiente:** Validar si es más balada pop (solo «pop») que pop rock.

#### 35. Llegue Muy Tarde — Valeria Ferro (2023)

- **Estado:** pendiente. Tipo Single. Créditos de Luis: Co-writer.
- **Propuesta:** géneros Pop; Folk / Cantautor; moods Íntima; Melancólica.
- **Confianza:** género: baja · mood: baja. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** Señales débiles: MAEST Folk 0,17, Norteño 0,11 y MPB 0,09; Jamendo: pop 0,31. Guitarra acústica y piano. Mi mayor (2/3), ~90 BPM. Letra de culpa («Quizás me merezco el castigo»).
- **Decisión pendiente:** Escuchar: descartar o confirmar «regional mexicano» (MAEST detecta un leve rastro de norteño).

#### 36. Si Estás De Paso — Allan Perz (2016)

- **Estado:** pendiente. Tipo Single. Créditos de Luis: Producer.
- **Propuesta:** géneros Pop; Rock; moods Melancólica; Cálida.
- **Confianza:** género: media · mood: baja. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** MAEST: Ballad 0,24 y Pop Rock 0,23; Jamendo: pop 0,41 y rock 0,35. Guitarra eléctrica y batería. 128 BPM (confianza 1,9). Re mayor (3/3). Letra de despedida («vuelva a sufrir tu partida»).
- **Decisión pendiente:** «Melancólica» se deduce de la letra. Validar por escucha.

#### 37. Alguien Como Yo — Segundo Piso (2014)

- **Estado:** pendiente. Tipo Single. Créditos de Luis: Producer.
- **Propuesta:** géneros Pop; Rock; moods Luminosa; Cálida.
- **Confianza:** género: media · mood: baja. **Base:** Señal (Essentia) + metadatos. **Escucha humana:** no.
- **Justificación:** MAEST: Acoustic, Pop Rock y Blues Rock; Jamendo: pop 0,33 y reggae 0,32. Danceability alta (1,32). Fa mayor (3/3), 160/80 BPM. Tags de atmósfera happy y uplifting.
- **Decisión pendiente:** Escuchar: Jamendo da reggae casi al nivel de pop; valorar «reggae».

#### 38. Tóxica — Isabella Macías (2018)

- **Estado:** pendiente. Tipo Single. Créditos de Luis: Producer, Arranger.
- **Propuesta:** géneros Pop; moods Rítmica.
- **Confianza:** género: alta · mood: baja. **Base:** Señal (Essentia) + metadatos. **Escucha humana:** no.
- **Justificación:** MAEST: Dance-pop 0,43 y Europop 0,20; Jamendo: pop, electronic y dance. 118 BPM con confianza alta (2,4) y acuerdo 3/3. Sintetizadores al frente. Mi menor.
- **Decisión pendiente:** Debe clasificarse igual que «Toxic» (misma producción en otro idioma). Valorar si añadir «electrónica» o «tensa».

#### 39. Toxic — Isabella Macías (2018)

- **Estado:** pendiente. Tipo Single. Créditos de Luis: Arranger, Producer.
- **Propuesta:** géneros Pop; moods Rítmica.
- **Confianza:** género: alta · mood: baja. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** Misma huella que «Tóxica»: 118 BPM, Mi menor (3/3), Dance-pop 0,55, House 0,14. Estribillo «Toxic is our love, I'm done».
- **Decisión pendiente:** Debe clasificarse igual que «Tóxica».

#### 40. Quién Soy - Acústica — Louisiana (2017)

- **Estado:** pendiente. Tipo Single. Créditos de Luis: Songwriter, Co-writer, Arranger, Performer, Producer.
- **Propuesta:** géneros Pop; Folk / Cantautor; moods Íntima; Melancólica.
- **Confianza:** género: media · mood: media. **Base:** Señal (Essentia) + metadatos. **Escucha humana:** no.
- **Justificación:** Versión acústica, según el título. MAEST: Ballad 0,25 y Folk 0,15. Piano y guitarra acústica, danceability baja (0,78). Si menor (2/3), 100 BPM.
- **Decisión pendiente:** Confirmar el mood por escucha.

#### 41. A Million Dreams - Acoustic Cover — Isabella Macías (2018)

- **Estado:** pendiente. Tipo Single. Créditos de Luis: Producer, Arranger.
- **Propuesta:** géneros Pop; moods Íntima; Cálida.
- **Confianza:** género: media · mood: baja. **Base:** Señal (Essentia) + metadatos + obra original conocida (cover). **Escucha humana:** no.
- **Justificación:** Versión acústica de «A Million Dreams» (The Greatest Showman). La señal solo detecta piano y algo de batería. MAEST Ballad 0,34; Jamendo: pop 0,50 y classical 0,20. Sol mayor (3/3), ~70 BPM.
- **Decisión pendiente:** Valorar «cinematográfica y clásica» como segundo género si el arreglo de piano es de carácter teatral.

#### 42. Shallow - Cover — Ana Guinea (2020)

- **Estado:** pendiente. Tipo Album. Créditos de Luis: Arranger, Producer.
- **Propuesta:** géneros Pop; Rock; moods Íntima; Épica.
- **Confianza:** género: media · mood: baja. **Base:** Señal (Essentia) + metadatos + obra original conocida (cover). **Escucha humana:** no.
- **Justificación:** Versión de «Shallow» (A Star Is Born). MAEST: Acoustic 0,21, Pop Rock 0,20 y Folk Rock 0,19. Piano y guitarra acústica. Complejidad dinámica muy alta (9,4), lo que indica un crescendo marcado. Sol mayor (3/3).
- **Decisión pendiente:** «Épica» se apoya en el crescendo medido, no en una escucha. Confirmar.

#### 43. En Libertad - Cover — Ana Guinea (2020)

- **Estado:** pendiente. Tipo Album. Créditos de Luis: Arranger, Producer.
- **Propuesta:** géneros Pop; Folk / Cantautor; moods Cálida; Íntima.
- **Confianza:** género: media · mood: baja. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** MAEST: Acoustic 0,25 y Ballad 0,21; Jamendo: pop y popfolk. Guitarra acústica y piano. Sol mayor (2/3). Estribillo «conocerte me cambió la vida».
- **Decisión pendiente:** Validar el mood por escucha.

#### 44. Te Esperé - Cover — Ana Guinea (2020)

- **Estado:** pendiente. Tipo Album. Créditos de Luis: Producer, Arranger.
- **Propuesta:** géneros Pop; Folk / Cantautor; moods Íntima; Melancólica.
- **Confianza:** género: media · mood: media. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** MAEST: Folk 0,22, Vocal y Acoustic; Jamendo: pop, popfolk y folk. Tempo lento (~65 BPM), guitarra acústica y piano. Estribillo de dolor («ya sentí que me moría… el tiempo cerró la herida»). La atmósfera «sad» aparece en el top 4.
- **Decisión pendiente:** Validar por escucha.

#### 45. Súper Héroe — Edson Corona, Charlie B (2017)

- **Estado:** pendiente. Tipo Single. Créditos de Luis: Songwriter, Co-writer, Arranger, Producer, Performer.
- **Propuesta:** géneros Hip-Hop; Pop; moods Cálida; Melancólica.
- **Confianza:** género: alta · mood: baja. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** MAEST: Trap 0,49, Pop Rap 0,36 y Conscious 0,35; Jamendo: hiphop 0,58 y rap 0,37. 140/70 BPM con confianza alta. Piano, bajo y sintetizador. La menor (3/3). Estribillo «para salvar tu corazón».
- **Decisión pendiente:** Confirmar si hay rap o solo estética hip-hop; el género vale igual en ambos casos. El mood es tentativo.

#### 51. It Feels Like Falling In Love — Anne Noor (sin fecha)

- **Estado:** pendiente. Tipo Unreleased. Créditos de Luis: Co-writer, Co-arranger, Co-producer.
- **Propuesta:** géneros Pop; Jazz y blues; moods Cálida; Íntima.
- **Confianza:** género: pop media, jazz baja · mood: baja. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** Señales débiles: MAEST Contemporary Jazz 0,16, Folk 0,14 y Ballad 0,13; Jamendo: pop 0,41. Guitarras, piano y batería. La mayor (3/3), ~87 BPM. Estribillo «it feels like falling in love».
- **Decisión pendiente:** Escuchar: «jazz y blues» solo si hay lenguaje armónico de jazz; si no, «pop» solo o «pop» + «folk / cantautor».

#### 52. Peligro — Nina Jori, Carla Calderon, Luis Guinea, Salvador Álvarez (sin fecha)

- **Estado:** pendiente. Tipo Unreleased. Créditos de Luis: Co-writer.
- **Propuesta:** géneros Urbano latino; Pop; moods Rítmica; Juguetona.
- **Confianza:** género: media · mood: baja. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** MAEST: Reggaeton 0,28, Zouk 0,17 y Trap 0,13; Jamendo: hiphop 0,37 y reggae 0,34. 95 BPM con confianza muy alta (3,05). Sintetizador, bajo y percusión. Sol menor (3/3). Estribillo «Ay, ay, ay» (38 apariciones).
- **Decisión pendiente:** Confirmar «urbano latino» frente a «tropical»: el modelo detecta Zouk.

#### 53. Hagamos Un Trío — Luis Guinea, Mirley Cauich Navarro (sin fecha)

- **Estado:** pendiente. Tipo Unreleased. Créditos de Luis: Songwriter, Co-writer.
- **Propuesta:** géneros Folk / Cantautor; Pop; moods Juguetona; Luminosa.
- **Confianza:** género: alta · mood: media. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** MAEST Folk 0,61, la señal de folk más clara del catálogo. Guitarra acústica al frente. Re mayor (3/3), ~98 BPM. Letra humorística («eres como el WhatsApp… págame la renta»), en la misma línea que «El Feo» y «Bendito Cacao», que clasificaste como «juguetona».
- **Decisión pendiente:** Validar por escucha.

#### 54. Dime Señorita — Carla Calderón, Luis Guinea, Efraín Ardila, Brandon Orr (sin fecha)

- **Estado:** pendiente. Tipo Unreleased. Créditos de Luis: Songwriter, Co-writer, Co-producer.
- **Propuesta:** géneros Urbano latino; Pop; moods Rítmica; Cálida.
- **Confianza:** género: alta · mood: baja. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** MAEST Reggaeton 0,67; Jamendo: latin, hiphop y reggae. 90 BPM con confianza muy alta (2,98). Bajo, percusión y teclados. Do♯ menor. Estribillo «Dime señorita… yo me dejo llevar».
- **Decisión pendiente:** Validar el mood por escucha.

#### 55. Vuelta Completa — Luis Guinea, Carla Merchant, Angel Elizalde, Paola Zozaya (sin fecha)

- **Estado:** pendiente. Tipo Unreleased. Créditos de Luis: Songwriter, Co-writer, Producer.
- **Propuesta:** géneros Urbano latino; Pop; moods Rítmica; Luminosa.
- **Confianza:** género: alta · mood: baja. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** MAEST Reggaeton 0,91, el valor más alto de todo el análisis. 90 BPM. Danceability 1,38. Sintetizador, bajo y percusión. Letra «quiero llevarte a descubrir el planeta».
- **Decisión pendiente:** Validar el mood por escucha.

#### 56. Diamonds - Cover — Luis Guinea (sin fecha)

- **Estado:** pendiente. Tipo SelfPublished, versión Instrumental. Créditos de Luis: Arranger, Producer.
- **Propuesta:** géneros Cinematográfica y clásica; Electrónica; moods Onírica; Épica.
- **Confianza:** género: media · mood: baja. **Base:** Señal (Essentia) + metadatos + obra original conocida (cover). **Escucha humana:** no.
- **Justificación:** Instrumental, versión de «Diamonds» (Rihanna). MAEST: New Age 0,16 y Classical 0,11; Jamendo: soundtrack 0,27 y electronic 0,26. Piano, sintetizador y batería. Atmósfera «epic» en el top 1.
- **Decisión pendiente:** Anomalía: el detector de voz marca voz en el 68 % de los fragmentos de un instrumental (probable sintetizador melódico). Confirmar por escucha que no hay voz.

#### 57. One Last Time vs Rather Be vs Outside vs Summer — Luis Guinea (sin fecha)

- **Estado:** pendiente. Tipo SelfPublished, versión Mashup. Créditos de Luis: Arranger, Producer.
- **Propuesta:** géneros Cinematográfica y clásica; Pop; moods Épica; Luminosa.
- **Confianza:** género: media · mood: baja. **Base:** Señal (Essentia) + metadatos + obra original conocida (cover). **Escucha humana:** no.
- **Justificación:** Mashup instrumental de cuatro éxitos pop. MAEST: New Age 0,36, Ambient 0,15 y Classical 0,12; Jamendo: soundtrack 0,39, classical 0,29 y orchestral 0,20. Piano y batería, 110 BPM. Atmósferas epic, inspiring y film.
- **Decisión pendiente:** Decidir si el segundo género es «pop» (por el material de origen) o «electrónica».

#### 58. Prometheus — Luis Guinea (sin fecha)

- **Estado:** pendiente. Tipo SelfPublished, versión Instrumental. Créditos de Luis: Songwriter, Arranger, Producer.
- **Propuesta:** géneros Cinematográfica y clásica; Electrónica; moods Épica; Onírica.
- **Confianza:** género: alta · mood: media. **Base:** Señal (Essentia) + metadatos. **Escucha humana:** no.
- **Justificación:** Composición original instrumental. MAEST: Ambient 0,37, New Age 0,30 y Soundtrack 0,24; Jamendo: soundtrack 0,39 y ambient 0,32. Solo sintetizador y piano. La menor. Atmósferas epic y film (0,20 cada una).
- **Decisión pendiente:** Valorar «oscura» por el modo menor y el registro, solo tras escucha.

#### 59. She Wolf - Cover — Luis Guinea (sin fecha)

- **Estado:** pendiente. Tipo SelfPublished, versión Instrumental. Créditos de Luis: Arranger, Producer.
- **Propuesta:** géneros Cinematográfica y clásica; Electrónica; moods Onírica; Épica.
- **Confianza:** género: media · mood: baja. **Base:** Señal (Essentia) + metadatos + obra original conocida (cover). **Escucha humana:** no.
- **Justificación:** Instrumental, versión de «She Wolf» (David Guetta). MAEST: New Age, Ambient y Modern Classical; Jamendo: soundtrack 0,30, classical 0,30 y electronic 0,24. Piano, sintetizador y batería. 120 BPM (confianza 2,05).
- **Decisión pendiente:** Validar el mood por escucha.

#### 60. Singularidad del Genio — Luis Guinea (sin fecha)

- **Estado:** pendiente. Tipo SelfPublished, versión Instrumental. Créditos de Luis: Songwriter, Arranger, Producer.
- **Propuesta:** géneros Cinematográfica y clásica; moods Melancólica; Épica.
- **Confianza:** género: alta · mood: media. **Base:** Señal (Essentia) + metadatos. **Escucha humana:** no.
- **Justificación:** Composición original instrumental. MAEST Neo-Classical 0,35; Jamendo classical 0,45. Solo piano y violín. La menor (3/3).
- **Decisión pendiente:** Validar el mood por escucha.

#### 61. Alacrán — Daniela Gómez (sin fecha)

- **Estado:** pendiente. Tipo Unreleased. Créditos de Luis: Producer.
- **Propuesta:** géneros ninguno, pendiente de escucha; moods ninguno, pendiente de escucha.
- **Confianza:** insuficiente. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** Señales demasiado débiles y dispersas: MAEST Downtempo 0,12, Ambient 0,12 y Flamenco 0,10; Jamendo: pop 0,21. Tempo de confianza muy baja (0,15). Gran variación dinámica (8,2). Estribillo «Y yo quiero ser libre».
- **Decisión pendiente:** PENDIENTE DE ESCUCHA. No se propone género ni mood. Candidatos a comprobar: «pop», «electrónica» o «folk / cantautor».

#### 62. Jinne, Jinne — Canciones de Puño y Letra (sin fecha)

- **Estado:** pendiente. Tipo Unreleased. Créditos de Luis: Co-writer, Co-arranger, Co-producer.
- **Propuesta:** géneros Pop; moods Luminosa; Juguetona; Rítmica.
- **Confianza:** género: alta · mood: media. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** MAEST: Disco 0,43, Europop 0,36 y Synth-pop 0,32; Jamendo: pop 0,59. 130 BPM con confianza muy alta (3,26). La danceability más alta del catálogo (1,54). Atmósferas happy y energetic. Estribillo «with you is a surprise, Genie».
- **Decisión pendiente:** Validar si «electrónica» debe acompañar a «pop» (base synth-pop o disco).

#### 63. Dame Más de Ti — Rogelio Edel (sin fecha)

- **Estado:** pendiente. Tipo Unreleased, versión RoughMix. Créditos de Luis: Producer.
- **Propuesta:** géneros Pop; Rock; moods Luminosa; Cálida.
- **Confianza:** género: media · mood: baja. **Base:** Señal (Essentia) + metadatos. **Escucha humana:** no.
- **Justificación:** MAEST: Pop Rock 0,15 y Acoustic 0,14; Jamendo: pop 0,55 y rock 0,28. 118 BPM con confianza alta (2,7). La mayor (3/3). Atmósferas happy y uplifting.
- **Decisión pendiente:** El análisis es sobre la mezcla preliminar publicada en la web, no sobre el máster del EP. Validar si la clasificación vale para la obra.

#### 64. Te Vi (We Belong Together) — Rogelio Edel, Luis Guinea (sin fecha)

- **Estado:** pendiente. Tipo Unreleased, versión RoughMix. Créditos de Luis: Producer.
- **Propuesta:** géneros Pop; Electrónica; moods Onírica; Íntima.
- **Confianza:** género: media · mood: media. **Base:** Señal (Essentia) + metadatos + fragmento de letra transcrito. **Escucha humana:** no.
- **Justificación:** MAEST: Chillwave 0,57, Ambient 0,26 y Downtempo 0,16; Jamendo: chillout 0,32 y pop 0,27. Piano, bajo y sintetizador. Mi mayor (3/3), 90/60 BPM. Estribillo «quiero besar tus labios».
- **Decisión pendiente:** Mezcla preliminar. Validar por escucha.

## 5. Cobertura por género y mood

Recuento de obras por término. «Actual» es lo publicado hoy (28 obras). «Si se aprueban» suma las 35 propuestas con valor; «Alacrán» queda sin proponer. Una obra cuenta en cada término que lleva.

| Género | Actual | Propuesto | Si se aprueban |
|---|---|---|---|
| Pop (`pop`) | 25 | 31 | 56 |
| Rock (`rock`) | 4 | 7 | 11 |
| Folk / Cantautor (`folk_singer_songwriter`) | 14 | 10 | 24 |
| R&B / Soul (`rnb_soul`) | 1 | 0 | 1 |
| Hip-Hop (`hip_hop`) | 0 | 1 | 1 |
| Electrónica (`electronic`) | 0 | 4 | 4 |
| Jazz y blues (`jazz_blues`) | 0 | 1 | 1 |
| Latino tradicional (`latin_traditional`) | 2 | 1 | 3 |
| Urbano latino (`latin_urban`) | 0 | 5 | 5 |
| Regional mexicano (`regional_mexican`) | 2 | 0 | 2 |
| Cinematográfica y clásica (`cinematic_classical`) | 0 | 5 | 5 |
| Reggae (`reggae`) | 1 | 0 | 1 |

Géneros del vocabulario sin ninguna obra, ni actual ni propuesta: Tropical, Cristiana y alabanza.

| Mood | Actual | Propuesto | Si se aprueban |
|---|---|---|---|
| Luminosa (`bright`) | 11 | 9 | 20 |
| Cálida (`warm`) | 25 | 16 | 41 |
| Onírica (`dreamy`) | 3 | 4 | 7 |
| Íntima (`intimate`) | 17 | 14 | 31 |
| Melancólica (`melancholic`) | 12 | 8 | 20 |
| Tensa (`tense`) | 1 | 0 | 1 |
| Épica (`epic`) | 2 | 6 | 8 |
| Rítmica (`groovy`) | 1 | 8 | 9 |
| Juguetona (`playful`) | 5 | 4 | 9 |
| Vintage (`vintage`) | 2 | 0 | 2 |

Moods del vocabulario sin ninguna obra: Tranquila, Oscura.

## 6. Inconsistencias y observaciones

1. **«Cálida» casi no discrimina.**
   - Está en 25 de las 28 clasificaciones revisadas, y las propuestas la añaden a 16 obras más.
   - Como filtro devuelve casi todo el catálogo clasificado.
   - Decisión: reservarla para obras donde la calidez acústica sea rasgo distintivo, o aceptarla como identidad sonora del catálogo.
2. **«Tranquila» (`calm`) no se ha usado nunca.** Ni tu revisión ni las propuestas la usan; el modelo automático la sugirió para 3 obras revisadas y tú no la elegiste en ninguna. Se ha respetado ese criterio.
3. **«Tóxica» y «Toxic» son la misma producción en dos idiomas:** 118 BPM, Mi menor y la misma huella espectral. Se proponen idénticas; cualquier ajuste debe aplicarse a las dos.
4. **Instrumentales con voz detectada.**
   - «Diamonds - Cover» (instrumental) da voz en el 68 % de los fragmentos, probablemente por un sintetizador melódico.
   - Las demás instrumentales dan entre el 9 % y el 20 %.
   - Conviene confirmar por escucha que no hay voz antes de publicar el mood.
5. **Dos mezclas preliminares.** «Dame Más de Ti» y «Te Vi (We Belong Together)» se publican como *rough mix*. «Dame Más de Ti» tiene además un máster publicado en *Mil Versiones - EP*. La clasificación debería describir la obra, no la mezcla: valida que la mezcla preliminar es representativa.
6. **«Volver a Verte» aparece dos veces.**
   - Son dos grabaciones distintas: Luis Guinea (2020) y Ana Guinea (2022).
   - Tienen clasificaciones distintas (bolero frente a folk), coherentes con tu nota «Registro distinto». No es un error.
7. **Casos que piden criterio editorial, no escucha:**
   - si «Jesus, Set Me Free» entra en «Cristiana y alabanza»;
   - si los mashups y versiones instrumentales llevan el género del material original («pop») o el del arreglo («cinematográfica»).
8. **Moods deducidos de la letra.** El vocabulario define el mood como atmósfera sonora. Cinco propuestas de «melancólica» se apoyan en la letra y no en la señal: Te Extraño, ¿Por Qué Lloras?, Llegue Muy Tarde, Si Estás De Paso y Te Esperé. Las otras tres se apoyan en el modo menor medido: Quién Soy, Súper Héroe y Singularidad del Genio. Todas están señaladas en su ficha.
9. **Obras sin año.**
   - Son 19, todas inéditas o de publicación independiente. Ninguna fuente documenta su año y no se ha inventado ninguno.
   - Algunas etiquetas de MP3 tienen fecha de archivo (por ejemplo, «Dime Señorita» 2021-04-26). Eso es fecha de archivo, no de lanzamiento, y no se ha usado.

## 7. Nombres de artista posiblemente duplicados

No se ha unificado ningún nombre. La evidencia encontrada es esta:

| Variante A | Variante B | Dónde aparece cada una | Evidencia de que son la misma persona | Decisión pendiente |
|---|---|---|---|---|
| Carla Calderon («Peligro») | Carla Calderón («Dime Señorita») | A: hoja Local fila 32. B: grafía fijada por ti el 2026-10-13. | Solo cambia la tilde. Las etiquetas del MP3 de «Dime Señorita» escriben «Carla Calderon» para la persona que tú grafías «Carla Calderón». | Confirmar que es la misma persona y la grafía pública. |
| Efra Ardila («Agua de Mar») | Efraín Ardila («Dime Señorita») | A: artistas de Agua de Mar en `catalog_master.json`, que viene de la ficha publicada. B: grafía fijada por ti el 2026-10-13. | Las etiquetas del MP3 de «Dime Señorita» dicen «Efra Ardila»; la hoja Local dice «Efrain Ardila». | Confirmar que es la misma persona. Ojo: «Efra Ardila» puede ser su nombre artístico en plataformas; unificar podría desalinear el crédito publicado. |

Revisados y descartados como duplicados: «Luis Guinea» / «Ana Guinea» (personas distintas) y «Rogelio Edel» (grafía única en las 14 obras).

Se mantienen tal como están acreditados:

- «Asociación Nacional de Ex Integrantes de la Rondalla de Saltillo» (Me Voy);
- «Canciones de Puño y Letra» (Jinne, Jinne).

## 8. Puntos que necesitan tu aprobación

1. **Publicación de las 28 clasificaciones existentes** (bloque A). Están en la web local, aún sin desplegar.
2. **Las 36 propuestas** (bloque B), obra por obra. Prioridad:
   1. **Confianza alta** en género: Vuelta Completa, Dime Señorita, Súper Héroe, Hagamos Un Trío, Tóxica, Toxic, Jinne Jinne, Prometheus y Singularidad del Genio. Basta una escucha rápida.
   2. **Confianza baja o media:** escuchar con la pregunta concreta de su ficha.
   3. **Alacrán:** sin propuesta; requiere escucha.
3. **Criterios editoriales:**
   - el uso de «Cálida»;
   - «Cristiana y alabanza» para «Jesus, Set Me Free»;
   - el género de los covers instrumentales y del mashup;
   - aceptar moods deducidos de la letra.
4. **Artistas duplicados:** Carla Calderon / Calderón y Efra / Efraín Ardila.
5. **Ajustes de interfaz** (lógica OR dentro de cada grupo y restablecimiento completo), documentados en `propuesta_ux_filtros_20261014.md`, sin implementar.

## 9. Reproducibilidad

- **Análisis:** `scratchpad` de la sesión (no versionado). Usa los scripts del spike sin modificarlos (`analyze_conserved.py`, `map_taxonomy.py`) y el mismo runtime y modelos fijados en `models.lock.json`.
- **Comprobaciones:** antes de analizar cada máster se verificó su sha256 contra el manifiesto de previews.
- **Privacidad:** no se ha copiado ningún máster al repositorio y el documento no contiene rutas locales.
