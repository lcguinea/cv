# Inventario de audios — `One Page Luis Guinea/audios`

Generado por `data/music-catalog/build_audio_inventory.py` (solo lectura sobre la carpeta privada; versión legible por máquina: `audio_inventory.json`). No editar a mano: regenerar.

Reglas aplicadas:

- Solo cuentan los registros existentes (`music_preview_manifest.json`, `human_review_decisions.json`, `audio_links_*.json`, `catalog_master.json`, previews públicos) y la clasificación humana.
- No se deducen créditos, autoría, participación de Luis ni estado de publicación a partir de nombres de carpeta o de archivo. La carpeta se muestra como dato literal.
- La duración sale de lectores de la biblioteca estándar (cabecera Xing/Info/VBRI o recorrido de frames en MP3, átomo `mvhd` en M4A/MP4). ffprobe está disponible y se muestra solo como contraste.
- Las coincidencias solo de duración o de nombre no prueban identidad.

## Resumen

- Archivos de audio: **109** (2 jpeg, 13 jpg, 6 m4a, 87 mp3, 16 wav, 1 zip); tamaño total 1945.22 MB.
- Duración obtenida con la biblioteca estándar: 109 de 125.
- Carpetas: Cantautor (21), Coautorías (6), Covers (1), Instrumentales (5), Jingles (3), Productor (39), Spotify (27), _MASTERS y COVER ARTS OFICIALES-20261019T225214Z-1-001.zip (1), _zip_extraido_20261019 (22).

| Categoría | Archivos |
|---|---|
| Master privado: fuente autorizada de un preview publicado | 81 |
| Ya catalogada | 2 |
| Cover (catalogada; los registros la identifican como cover) | 0 |
| Versión de una obra catalogada | 2 |
| Posible duplicado | 0 |
| Obra nueva (revisión humana sin obra en catalog_master.json) | 3 |
| Caso ambiguo | 37 |

## Inventario completo

| # | Ruta relativa (bajo `audios/`) | Formato | Tamaño | Duración (stdlib) | ffprobe | Categoría | Correspondencia | sha256 (12) |
|---|---|---|---|---|---|---|---|---|
| 1 | `Cantautor/Abrazo Imaginario - Master 1.1.mp3` | mp3 | 7.45 MB | 5:13.728 | 313.681 s | Master privado: fuente autorizada de un preview publicado | abrazo-imaginario--ricardo-bojalil--2022 · revisión #01 | `915f7795fc49` |
| 2 | `Cantautor/Agua de Mar (Master).mp3` | mp3 | 4.65 MB | 3:14.064 | 193.778 s | Ya catalogada | agua-de-mar--luis-guinea--2021 · revisión #16 | `d36bdbdbf163` |
| 3 | `Cantautor/Antes de Irme (Mariachi).mp3` | mp3 | 10.96 MB | 4:34.080 | 274.083 s | Versión de una obra catalogada | antes-de-irme--luis-guinea--2023 · revisión #17 | `c827727c0a25` |
| 4 | `Cantautor/Antes de Irme_Master.mp3` | mp3 | 5.90 MB | 4:54.922 | 294.922 s | Master privado: fuente autorizada de un preview publicado | antes-de-irme--luis-guinea--2023 · revisión #18 | `0081dcec63ca` |
| 5 | `Cantautor/Antes de irme (final).m4a` | m4a | 2.57 MB | 4:54.970 | 295.019 s | Versión de una obra catalogada | antes-de-irme--luis-guinea--2023 · revisión #18 | `d37844ec38ee` |
| 6 | `Cantautor/Así habla el amor.m4a` | m4a | 7.15 MB | 3:45.768 | 225.768 s | Master privado: fuente autorizada de un preview publicado | asi-habla-el-amor--luis-guinea · revisión #19 | `5d37b63d86f5` |
| 7 | `Cantautor/Bendito Cacao - Luis Guinea - Master 1.1.mp3` | mp3 | 6.07 MB | 4:44.212 | 284.183 s | Master privado: fuente autorizada de un preview publicado | bendito-cacao--karla-bravo--2022 · revisión #20 | `3544ad9c63b7` |
| 8 | `Cantautor/De Cabeza - Luis Guinea.mp3` | mp3 | 9.33 MB | 3:53.160 | 233.163 s | Master privado: fuente autorizada de un preview publicado | de-cabeza--luis-guinea--2020 · revisión #21 | `3b43a163ff50` |
| 9 | `Cantautor/El Feo (Master).mp3` | mp3 | 4.29 MB | 2:59.200 | 178.937 s | Master privado: fuente autorizada de un preview publicado | el-feo--luis-guinea · revisión #22 | `f38cf67ffbda` |
| 10 | `Cantautor/ElBeso_Tufic_LuisGuinea_Master.mp3` | mp3 | 28.83 MB | 5:07.776 | 307.776 s | Master privado: fuente autorizada de un preview publicado | el-beso--tufic · revisión #23 | `b4ae6683b1cc` |
| 11 | `Cantautor/Hace Tanto Tiempo.mp3` | mp3 | 5.43 MB | 2:15.744 | 135.747 s | Master privado: fuente autorizada de un preview publicado | hace-tanto-tiempo--luis-guinea--2021 · revisión #02 | `2f7d30560f48` |
| 12 | `Cantautor/Hasta El Altar.mp3` | mp3 | 4.98 MB | 3:28.013 | 207.707 s | Obra nueva (revisión humana sin obra en catalog_master.json) | — · revisión #24 | `ea7656a15ea0` |
| 13 | `Cantautor/Hasta Que Lleguemos Al Mar - Luis Guinea.mp3` | mp3 | 6.29 MB | 4:24.648 | 264.611 s | Master privado: fuente autorizada de un preview publicado | hasta-que-lleguemos-al-mar--luis-guinea--2024 · revisión #25 | `2344a7f8c84c` |
| 14 | `Cantautor/Inenarrable (Qué Suerte) - PianoVoz.mp3` | mp3 | 5.83 MB | 4:02.599 | 242.599 s | Master privado: fuente autorizada de un preview publicado | inenarrable-que-suerte-piano-voz--luis-guinea · revisión #26 | `896d4327b7aa` |
| 15 | `Cantautor/Junto A Mí.mp3` | mp3 | 4.49 MB | 3:44.052 | 224.052 s | Obra nueva (revisión humana sin obra en catalog_master.json) | — · revisión #27 | `4300cd6e8a98` |
| 16 | `Cantautor/La Martiniana_Master_V1.mp3` | mp3 | 4.44 MB | 3:41.664 | 221.664 s | Master privado: fuente autorizada de un preview publicado | la-martiniana--luis-guinea--2025 · revisión #28 | `41f73f51240f` |
| 17 | `Cantautor/Me Equivoqué (Regional Mexicano).mp3` | mp3 | 3.50 MB | 2:54.811 | 174.811 s | Obra nueva (revisión humana sin obra en catalog_master.json) | — · revisión #29 | `0e2965909ffc` |
| 18 | `Cantautor/Nuestro Hogar - Master 1.0.mp3` | mp3 | 5.05 MB | 3:40.108 | 220.067 s | Master privado: fuente autorizada de un preview publicado | nuestro-hogar--luis-guinea--2022 · revisión #03 | `7352c870c5db` |
| 19 | `Cantautor/Ojos Marrones_MocteMaster 1.0.mp3` | mp3 | 4.97 MB | 3:28.560 | 208.515 s | Master privado: fuente autorizada de un preview publicado | ojos-marrones-cover--luis-guinea · revisión #30 | `87922c5f20ca` |
| 20 | `Cantautor/Promesas Decepciones (Master).mp3` | mp3 | 3.73 MB | 1:33.192 | 93.195 s | Master privado: fuente autorizada de un preview publicado | promesas-decepciones-cover--luis-guinea · revisión #31 | `a22265ae804c` |
| 21 | `Cantautor/Volver A Verte_Final.m4a` | m4a | 6.84 MB | 3:30.012 | 210.069 s | Master privado: fuente autorizada de un preview publicado | volver-a-verte--luis-guinea--2020 · revisión #04 | `a1bbb816cd75` |
| 22 | `Coautorías/AGUA DE MAR_SALO x EFRA x LUISG_MstrbyPach 1 [4824].wav` | wav | 55.28 MB | 3:10.936 | 190.936 s | Master privado: fuente autorizada de un preview publicado | agua-de-mar--luis-guinea--2021 · revisión #16 | `b773cac419cc` |
| 23 | `Coautorías/DimeSeñorita_Latin_4.26.21_LuisGuinea.CarlaCalderon.EfrainArdila.BradonOrr.mp3` | mp3 | 6.01 MB | 2:30.073 | 150.073 s | Master privado: fuente autorizada de un preview publicado | dime-senorita--carla-calderon · revisión #74 | `7ed3a74ac8c0` |
| 24 | `Coautorías/Hagamos Un Trío.mp3` | mp3 | 7.14 MB | 2:58.512 | 178.512 s | Master privado: fuente autorizada de un preview publicado | hagamos-un-trio--luis-guinea · revisión #73 | `8926bdd4476d` |
| 25 | `Coautorías/It Feels Like Falling In Love_1.mp3` | mp3 | 3.72 MB | 3:05.592 | 185.592 s | Master privado: fuente autorizada de un preview publicado | it-feels-like-falling-in-love--anne-noor · revisión #44 | `63269435b5ea` |
| 26 | `Coautorías/Peligro_LUIS_CARLA_NINA_SALVADOR.mp3` | mp3 | 3.50 MB | 2:37.920 | 157.895 s | Master privado: fuente autorizada de un preview publicado | peligro--nina-jori · revisión #45 | `5acecdb2b70a` |
| 27 | `Coautorías/VueltaCompleta_Latin_4.26.21_LuisGuinea.CarlaMerchant.AngelElizalde.PaolaZozaya.mp3` | mp3 | 5.77 MB | 2:24.065 | 144.065 s | Master privado: fuente autorizada de un preview publicado | vuelta-completa--luis-guinea · revisión #75 | `2d3e85814fb3` |
| 28 | `Covers/Segundo Piso - Me Llamas.mp3` | mp3 | 2.13 MB | 3:30.338 | 210.286 s | Caso ambiguo | me-llamas-version-acustica--segundo-piso--2017 | `e37554ee9b46` |
| 29 | `Instrumentales/Diamonds (Mastered).m4a` | m4a | 6.74 MB | 6:05.389 | 365.389 s | Master privado: fuente autorizada de un preview publicado | diamonds-cover-instrumental--luis-guinea · revisión #46 | `694d31e28f1c` |
| 30 | `Instrumentales/One Last Time vs Rather Be vs Outside vs Summer.m4a` | m4a | 5.65 MB | 5:45.884 | 345.884 s | Master privado: fuente autorizada de un preview publicado | one-last-time-vs-rather-be-vs-outside-vs-summer--luis-guinea · revisión #47 | `3064e91322d0` |
| 31 | `Instrumentales/Prometheus.mp3` | mp3 | 4.41 MB | 3:40.056 | 220.055 s | Master privado: fuente autorizada de un preview publicado | prometheus--luis-guinea · revisión #48 | `ab3d9841ee81` |
| 32 | `Instrumentales/She Wolf (Mastered).m4a` | m4a | 6.49 MB | 6:22.061 | 382.061 s | Master privado: fuente autorizada de un preview publicado | she-wolf-cover-instrumental--luis-guinea · revisión #49 | `5f24c06755c2` |
| 33 | `Instrumentales/Singularidad del Genio_Master.mp3` | mp3 | 6.15 MB | 4:16.056 | 256.056 s | Master privado: fuente autorizada de un preview publicado | singularidad-del-genio--luis-guinea · revisión #50 | `62d6d890332a` |
| 34 | `Jingles/Bachoco_2019.mp3` | mp3 | 0.78 MB | 0:34.032 | 34.000 s | Caso ambiguo | — | `5dd1a61edb2b` |
| 35 | `Jingles/Bardal W 50 Fusión_2019.mp3` | mp3 | 1.35 MB | 0:58.800 | 58.760 s | Caso ambiguo | — | `c70eb745fedd` |
| 36 | `Jingles/MercadoLibre_2019.mp3` | mp3 | 1.37 MB | 1:00.072 | 60.040 s | Caso ambiguo | — | `0744c2e64652` |
| 37 | `Productor/Abe Rapa/1 Intro MASTER.mp3` | mp3 | 3.82 MB | 1:59.380 | 119.330 s | Master privado: fuente autorizada de un preview publicado | yeah-intro--abe-rapa--2024 · revisión #85 | `6e80d456ab43` |
| 38 | `Productor/Abe Rapa/2 Puerta MASTER.mp3` | mp3 | 8.57 MB | 4:27.703 | 267.670 s | Master privado: fuente autorizada de un preview publicado | puerta--abe-rapa--2024 · revisión #86 | `470f2d16c766` |
| 39 | `Productor/Abe Rapa/3 Luces MASTER.mp3` | mp3 | 6.50 MB | 3:23.050 | 203.000 s | Master privado: fuente autorizada de un preview publicado | luces-de-ayer--abe-rapa--2024 · revisión #87 | `d6646effcabf` |
| 40 | `Productor/Abe Rapa/4 Yeah MASTER.mp3` | mp3 | 6.53 MB | 3:24.042 | 204.000 s | Master privado: fuente autorizada de un preview publicado | best-of-me--abe-rapa--2024 · revisión #88 | `0377b17896d8` |
| 41 | `Productor/Abe Rapa/5 No Hay Mas MASTER.mp3` | mp3 | 6.83 MB | 3:33.551 | 213.500 s | Master privado: fuente autorizada de un preview publicado | no-hay-mas--abe-rapa--2024 · revisión #89 | `7f8ae2527db0` |
| 42 | `Productor/Abe Rapa/6 No Hay Mas (Stripped) MASTER.mp3` | mp3 | 6.74 MB | 3:30.547 | 210.500 s | Master privado: fuente autorizada de un preview publicado | no-hay-mas-stripped--abe-rapa · revisión #90 | `5a824032602c` |
| 43 | `Productor/Abe Rapa/Abe_BestofMe2024.jpg` | jpg | 1.26 MB | no disponible (stdlib) | — | Caso ambiguo | — | `b1938f192915` |
| 44 | `Productor/Alex Heredia/LANDR-DI QUE SI FULL MIX-Balanced-Medium.wav` | wav | 35.97 MB | 3:23.913 | 203.913 s | Master privado: fuente autorizada de un preview publicado | di-que-si--alex-heredia · revisión #91 | `f87e26511475` |
| 45 | `Productor/Ana Guinea/Ana Guinea - Volver a verte - Master 1.1.mp3` | mp3 | 4.57 MB | 3:36.432 | 216.405 s | Master privado: fuente autorizada de un preview publicado | volver-a-verte--ana-guinea--2022 · revisión #15 | `31c30b02def9` |
| 46 | `Productor/Ana Guinea/Contigo Aprendi_Master.mp3` | mp3 | 2.88 MB | 2:00.048 | 120.053 s | Master privado: fuente autorizada de un preview publicado | contigo-aprendi-cover--ana-guinea--2020 · revisión #43 | `2008a1cda5a9` |
| 47 | `Productor/Ana Guinea/Invencible.mp3` | mp3 | 5.37 MB | 3:54.031 | 234.000 s | Master privado: fuente autorizada de un preview publicado | invencible--ana-guinea--2021 · revisión #10 | `861f39b937d6` |
| 48 | `Productor/Ana Guinea/Si Antes Te Hubiera Conocido (Version Acustica).mp3` | mp3 | 6.57 MB | 2:44.208 | 164.211 s | Master privado: fuente autorizada de un preview publicado | si-antes-te-hubiera-conocido-cover-acustico--ana-guinea--2024 · revisión #13 | `3eee11008c55` |
| 49 | `Productor/Ana Guinea/Te Esperé (Master).mp3` | mp3 | 4.97 MB | 3:26.838 | 206.838 s | Master privado: fuente autorizada de un preview publicado | te-espere-cover--ana-guinea--2020 · revisión #71 | `11ddcc7ec7a3` |
| 50 | `Productor/Ana Guinea/Vida Tras Vida (FINALMIX).mp3` | mp3 | 4.68 MB | 3:16.104 | 196.068 s | Master privado: fuente autorizada de un preview publicado | vida-tras-vida--ana-guinea--2024 · revisión #14 | `4ae867e7e317` |
| 51 | `Productor/Daniela Gomez/Alacran (Master).mp3` | mp3 | 11.15 MB | 4:38.808 | 278.811 s | Master privado: fuente autorizada de un preview publicado | alacran--daniela-gomez · revisión #51 | `f7f8ef21771b` |
| 52 | `Productor/Donovan Lavoignet/Luis Guinea - Dime - PabliniD Mix2.0.wav` | wav | 65.61 MB | 3:46.564 | 226.564 s | Master privado: fuente autorizada de un preview publicado | dime--donovan-lavoignet · revisión #92 | `9d0a4980b6bc` |
| 53 | `Productor/Mandala Love/A Puro Dolor - Portada.jpg` | jpg | 1.44 MB | no disponible (stdlib) | — | Caso ambiguo | — | `6f3dfd12990b` |
| 54 | `Productor/Mandala Love/La Factoria - Medley (portada).jpg` | jpg | 1.25 MB | no disponible (stdlib) | — | Caso ambiguo | — | `b7df9c4560f2` |
| 55 | `Productor/Mandala Love/MEDLEY A PURO DOLOR FINAL 1644.wav` | wav | 59.97 MB | 5:37.285 | 337.285 s | Caso ambiguo | — | `825b9060cd22` |
| 56 | `Productor/Mandala Love/MEDLEY LA FACTORIA.mp3` | mp3 | 7.68 MB | 3:12.052 | 191.887 s | Caso ambiguo | — | `78d11b9ba93f` |
| 57 | `Productor/Mandala Love/Medley Cumbia Sabrosa - Mandala Love.wav` | wav | 56.99 MB | 5:20.495 | 320.495 s | Caso ambiguo | — | `a9220ec29967` |
| 58 | `Productor/Mandala Love/Medley Cumbia Sabrosa - Portada.jpg` | jpg | 6.16 MB | no disponible (stdlib) | — | Caso ambiguo | — | `5ff8f431713d` |
| 59 | `Productor/Pablo Delgado/Jinee Jinee (Jinee and Friends).mp3` | mp3 | 6.06 MB | 4:12.369 | 252.321 s | Master privado: fuente autorizada de un preview publicado | jinne-jinne--canciones-de-puno-y-letra · revisión #52 | `f2bf920183bc` |
| 60 | `Productor/Pablo Delgado/PDelgado_Cómo Decirte_MixV1_.mp3` | mp3 | 6.79 MB | 3:32.036 | 212.000 s | Master privado: fuente autorizada de un preview publicado | como-decirte--luis-guinea--2022 · revisión #35 | `0d04d6ea6888` |
| 61 | `Productor/Rogelio Edel/Allá_LGMix.mp3` | mp3 | 5.04 MB | 3:46.560 | 226.519 s | Master privado: fuente autorizada de un preview publicado | alla--rogelio-edel--2022 · revisión #06 | `c3b9d891f79e` |
| 62 | `Productor/Rogelio Edel/Anoche (Master)_1.mp3` | mp3 | 3.88 MB | 2:41.400 | 161.400 s | Master privado: fuente autorizada de un preview publicado | anoche-me-enamore--rogelio-edel--2021 · revisión #07 | `34717ab09af9` |
| 63 | `Productor/Rogelio Edel/Dame Más De Ti_roughmix.mp3` | mp3 | 4.15 MB | 3:27.528 | 207.528 s | Master privado: fuente autorizada de un preview publicado | dame-mas-de-ti-rough-mix--rogelio-edel · revisión #53 | `07272144f0ba` |
| 64 | `Productor/Rogelio Edel/Eres Veneno_LGMaster3.0.mp3` | mp3 | 6.34 MB | 4:24.336 | 264.341 s | Master privado: fuente autorizada de un preview publicado | eres-veneno--rogelio-edel--2024 · revisión #08 | `c927f4a52e36` |
| 65 | `Productor/Rogelio Edel/I want u - ROGELIO EDEL.mp3` | mp3 | 3.63 MB | 3:10.296 | 190.250 s | Master privado: fuente autorizada de un preview publicado | i-want-u--rogelio-edel--2025 · revisión #54 | `f643a133421d` |
| 66 | `Productor/Rogelio Edel/Imagina_Master3.0.mp3` | mp3 | 5.57 MB | 2:19.248 | 139.251 s | Master privado: fuente autorizada de un preview publicado | imagina--rogelio-edel--2024 · revisión #09 | `c31b5d33e697` |
| 67 | `Productor/Rogelio Edel/In my life_master1_1.mp3` | mp3 | 3.40 MB | 2:35.088 | 155.044 s | Master privado: fuente autorizada de un preview publicado | in-my-life-cover--rogelio-edel--2021 · revisión #42 | `46de9bc64772` |
| 68 | `Productor/Rogelio Edel/Mejor Versión_Master.mp3` | mp3 | 2.73 MB | 2:16.416 | 136.416 s | Master privado: fuente autorizada de un preview publicado | mejor-version--rogelio-edel--2025 · revisión #55 | `45c9ce6b59e1` |
| 69 | `Productor/Rogelio Edel/No Vuelvas_Master_4.0.mp3` | mp3 | 3.60 MB | 3:00.010 | 180.010 s | Master privado: fuente autorizada de un preview publicado | me-voy--rogelio-edel--2025 · revisión #12 | `eb069e5efd0f` |
| 70 | `Productor/Rogelio Edel/Rogelio Edel - 12 meses - Master 2.0.mp3` | mp3 | 5.72 MB | 3:57.408 | 237.383 s | Master privado: fuente autorizada de un preview publicado | 12-meses--rogelio-edel--2022 · revisión #05 | `dc6ffe013bc6` |
| 71 | `Productor/Rogelio Edel/Rogelio_Bamba_JCMxMster.mp3` | mp3 | 5.25 MB | 3:35.112 | 215.072 s | Master privado: fuente autorizada de un preview publicado | la-bamba--rogelio-edel--2022 · revisión #11 | `ba456152768c` |
| 72 | `Productor/Rogelio Edel/SundayMorning_V10_LaBuenaAhoraSíMasterFinalALV.mp3` | mp3 | 4.82 MB | 3:39.024 | 219.000 s | Master privado: fuente autorizada de un preview publicado | sunday-morning--rogelio-edel--2021 · revisión #41 | `4a3b18612a80` |
| 73 | `Productor/Rogelio Edel/Te Extraño_Master.mp3` | mp3 | 3.31 MB | 2:45.384 | 165.384 s | Master privado: fuente autorizada de un preview publicado | te-extrano--rogelio-edel--2025 · revisión #56 | `68377e185550` |
| 74 | `Productor/Rogelio Edel/Te Vi (We Belong Together)_roughmix.mp3` | mp3 | 6.76 MB | 2:49.056 | 169.059 s | Master privado: fuente autorizada de un preview publicado | te-vi-we-belong-together-rough-mix--rogelio-edel · revisión #57 | `bcac225b470e` |
| 75 | `Productor/Si Estás de Paso (masterizada).mp3` | mp3 | 4.24 MB | 3:31.931 | 211.931 s | Master privado: fuente autorizada de un preview publicado | si-estas-de-paso--allan-perz--2016 · revisión #59 | `af3873d3b55b` |
| 76 | `Spotify/Alexander Acha - Sin Mirar Atrás.mp3` | mp3 | 3.96 MB | 4:00.024 | 240.000 s | Master privado: fuente autorizada de un preview publicado | sin-mirar-atras--alexander-acha--2024 · revisión #58 | `348d3a8972b3` |
| 77 | `Spotify/Allan Perz - Si Estás De Paso.mp3` | mp3 | 3.54 MB | 3:37.632 | 217.606 s | Ya catalogada | si-estas-de-paso--allan-perz--2016 · revisión #59 | `d8aae89ebb9c` |
| 78 | `Spotify/Ana Guinea - En Libertad - Cover.mp3` | mp3 | 3.24 MB | 3:17.184 | 197.137 s | Master privado: fuente autorizada de un preview publicado | en-libertad-cover--ana-guinea--2020 · revisión #69 | `a3dceb4dbc7b` |
| 79 | `Spotify/Ana Guinea - Shallow - Cover.mp3` | mp3 | 3.53 MB | 3:35.640 | 215.597 s | Master privado: fuente autorizada de un preview publicado | shallow-cover--ana-guinea--2020 · revisión #68 | `2ed0942f05ce` |
| 80 | `Spotify/Ana Guinea - Te Esperé - Cover.mp3` | mp3 | 3.53 MB | 3:35.640 | 215.597 s | Caso ambiguo | — | `a67e43df0444` |
| 81 | `Spotify/Ana Guinea - Volver a Verte.mp3` | mp3 | 3.56 MB | 3:37.560 | 217.513 s | Caso ambiguo | — | `61b499a80d45` |
| 82 | `Spotify/Edson Corona, Charlie B - Súper Héroe.mp3` | mp3 | 4.17 MB | 4:14.736 | 254.699 s | Master privado: fuente autorizada de un preview publicado | super-heroe--edson-corona--2017 · revisión #70 | `9f1a598d31d2` |
| 83 | `Spotify/Isabella Macías - A Escondidas.mp3` | mp3 | 2.87 MB | 2:55.128 | 175.102 s | Master privado: fuente autorizada de un preview publicado | a-escondidas--isabella-macias--2018 · revisión #36 | `7fd987518b9c` |
| 84 | `Spotify/Isabella Macías - A Million Dreams - Acoustic Cover.mp3` | mp3 | 4.64 MB | 4:42.048 | 282.005 s | Master privado: fuente autorizada de un preview publicado | a-million-dreams-acoustic-cover--isabella-macias--2018 · revisión #67 | `5d99d1c515ce` |
| 85 | `Spotify/Isabella Macías - El Ganador.mp3` | mp3 | 2.86 MB | 2:51.672 | 171.630 s | Caso ambiguo | — | `b9229a6e605e` |
| 86 | `Spotify/Isabella Macías - Toxic.mp3` | mp3 | 2.86 MB | 2:51.672 | 171.630 s | Master privado: fuente autorizada de un preview publicado | toxic--isabella-macias--2018 · revisión #65 | `3765088206dc` |
| 87 | `Spotify/Isabella Macías - Tóxica.mp3` | mp3 | 2.89 MB | 2:51.672 | 171.648 s | Master privado: fuente autorizada de un preview publicado | toxica--isabella-macias--2018 · revisión #64 | `2a9d47f60352` |
| 88 | `Spotify/Louisiana - Quién Soy - Acústica.mp3` | mp3 | 3.83 MB | 3:55.248 | 235.207 s | Master privado: fuente autorizada de un preview publicado | quien-soy-acustica--louisiana--2017 · revisión #66 | `1c45d8eeabc2` |
| 89 | `Spotify/Luis Guinea - Hace Tanto Tiempo.mp3` | mp3 | 2.16 MB | 2:09.720 | 129.683 s | Caso ambiguo | — | `7e839797378d` |
| 90 | `Spotify/Luis Guinea - How Deep Is Your Love.mp3` | mp3 | 4.00 MB | 4:02.928 | 242.881 s | Master privado: fuente autorizada de un preview publicado | how-deep-is-your-love--luis-guinea--2022 · revisión #32 | `a21789c24409` |
| 91 | `Spotify/Luis Guinea - Jesus, Set Me Free.mp3` | mp3 | 4.50 MB | 4:36.720 | 276.677 s | Master privado: fuente autorizada de un preview publicado | jesus-set-me-free--luis-guinea--2021 · revisión #60 | `5e30fbc61f8c` |
| 92 | `Spotify/Luis Guinea, Salo, Efra Ardila - Agua de Mar.mp3` | mp3 | 3.22 MB | 3:10.872 | 190.845 s | Caso ambiguo | — | `767a5c6fdafa` |
| 93 | `Spotify/Renata Isabel, Luis Guinea - ¿Por Qué Lloras.mp3` | mp3 | 3.49 MB | 3:34.800 | 214.761 s | Master privado: fuente autorizada de un preview publicado | por-que-lloras--renata-isabel--2017 · revisión #61 | `961908d09a3b` |
| 94 | `Spotify/Rogelio Edel - 12 Meses.mp3` | mp3 | 4.02 MB | 4:00.216 | 240.187 s | Caso ambiguo | — | `b6a98df07cc4` |
| 95 | `Spotify/Rogelio Edel - Allá.mp3` | mp3 | 3.83 MB | 3:53.784 | 233.749 s | Caso ambiguo | — | `72c4bef6fd65` |
| 96 | `Spotify/Rogelio Edel - Anoche Me Enamoré.mp3` | mp3 | 2.75 MB | 2:41.376 | 161.344 s | Caso ambiguo | — | `426980f2e7cf` |
| 97 | `Spotify/Rogelio Edel - Imagina.mp3` | mp3 | 2.48 MB | 2:25.824 | 145.798 s | Caso ambiguo | — | `53c0f4135e20` |
| 98 | `Spotify/Rogelio Edel - In My Life.mp3` | mp3 | 2.53 MB | 2:33.120 | 153.088 s | Caso ambiguo | — | `a5ebf365c512` |
| 99 | `Spotify/Rogelio Edel - Sunday Morning.mp3` | mp3 | 3.60 MB | 3:39.048 | 219.011 s | Caso ambiguo | — | `28f7affc81f0` |
| 100 | `Spotify/Segundo Piso - Alguien Como Yo.mp3` | mp3 | 3.78 MB | 3:53.012 | 232.966 s | Master privado: fuente autorizada de un preview publicado | alguien-como-yo--segundo-piso--2014 · revisión #62 | `56480d5b4a6d` |
| 101 | `Spotify/Tufic, Luis Guinea - 'el beso'.mp3` | mp3 | 5.20 MB | 5:14.664 | 314.630 s | Caso ambiguo | — | `933854fc817a` |
| 102 | `Spotify/Valeria Ferro - Llegue Muy Tarde.mp3` | mp3 | 3.68 MB | 3:44.808 | 224.768 s | Master privado: fuente autorizada de un preview publicado | llegue-muy-tarde--valeria-ferro--2023 · revisión #63 | `106082468ee6` |
| 103 | `_MASTERS y COVER ARTS OFICIALES-20261019T225214Z-1-001.zip` | zip | 588.24 MB | no disponible (stdlib) | — | Caso ambiguo | — | `3e02d56f4922` |
| 104 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art 1000 Días.jpg` | jpg | 3.24 MB | no disponible (stdlib) | — | Caso ambiguo | — | `47354a45a19f` |
| 105 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art Cómo Decirte.jpeg` | jpeg | 1.24 MB | no disponible (stdlib) | — | Caso ambiguo | — | `89c11645fdaf` |
| 106 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art En El Momento Justo.jpg` | jpg | 0.58 MB | no disponible (stdlib) | — | Caso ambiguo | — | `d6608dd157e7` |
| 107 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art Solo Esta Noche.jpg` | jpg | 1.62 MB | no disponible (stdlib) | — | Caso ambiguo | — | `b4a3706a9b4c` |
| 108 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art Tonto Enamorado (Warm).jpeg` | jpeg | 0.54 MB | no disponible (stdlib) | — | Caso ambiguo | — | `0afad1f370c9` |
| 109 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado - 1000 Días.wav` | wav | 39.88 MB | 3:46.046 | 226.046 s | Master privado: fuente autorizada de un preview publicado | 1000-dias--pablo-delgado · revisión #76 | `81e9c32df1ba` |
| 110 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado - En El Momento Justo.wav` | wav | 41.95 MB | 3:57.831 | 237.831 s | Master privado: fuente autorizada de un preview publicado | en-el-momento-justo--pablo-delgado · revisión #77 | `3efdcdacf1d2` |
| 111 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado - Solo Esta Noche.wav` | wav | 67.50 MB | 4:15.109 | 255.109 s | Master privado: fuente autorizada de un preview publicado | solo-esta-noche--pablo-delgado · revisión #78 | `c470a3529416` |
| 112 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado - Tonto Enamorado.wav` | wav | 67.90 MB | 4:16.615 | 256.615 s | Master privado: fuente autorizada de un preview publicado | tonto-enamorado--pablo-delgado · revisión #79 | `9775a2ca669e` |
| 113 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado y Luis Guinea - Cómo Decirte.wav` | wav | 55.17 MB | 3:28.500 | 208.500 s | Caso ambiguo | — | `cfa7e0c4ac26` |
| 114 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Allí Estás (Claudia y Carlos) - Pablo Delgado y Luis Guinea (SPOTIFY).wav` | wav | 66.11 MB | 4:09.865 | 249.865 s | Master privado: fuente autorizada de un preview publicado | ahi-estas--canciones-de-puno-y-letra · revisión #80 | `45d2f6ddd832` |
| 115 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Allí Estás (Claudia y Carlos).jpg` | jpg | 0.28 MB | no disponible (stdlib) | — | Caso ambiguo | — | `c7de1461d5c0` |
| 116 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art El Sembrador (Familia y Chucho).jpg` | jpg | 0.28 MB | no disponible (stdlib) | — | Caso ambiguo | — | `b6ff15a59ad7` |
| 117 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Gracias Por Todo (Nietos y Tita).jpg` | jpg | 0.29 MB | no disponible (stdlib) | — | Caso ambiguo | — | `728494c57e19` |
| 118 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Hasta el Final de mis Días (Coté y Javier).jpg` | jpg | 0.32 MB | no disponible (stdlib) | — | Caso ambiguo | — | `115dccbe7cb3` |
| 119 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Jinee Jinee (Friends and Jinee).jpg` | jpg | 0.27 MB | no disponible (stdlib) | — | Caso ambiguo | — | `e6b0d005cef5` |
| 120 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Juntos Somos Imparables (Sofi y Tony).jpg` | jpg | 0.31 MB | no disponible (stdlib) | — | Caso ambiguo | — | `b2bd1f379e72` |
| 121 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL El Sembrador (Familia y Chucho) - Luis Guinea (SPOTIFY).wav` | wav | 45.16 MB | 2:50.687 | 170.687 s | Master privado: fuente autorizada de un preview publicado | el-sembrador--canciones-de-puno-y-letra · revisión #81 | `a16ab1194101` |
| 122 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Gracias Por Todo (Nietos y Tita) - Pablo Delgado y Luis Guinea (SPOTIFY).wav` | wav | 44.67 MB | 2:48.817 | 168.817 s | Master privado: fuente autorizada de un preview publicado | gracias-por-todo--canciones-de-puno-y-letra · revisión #82 | `79ed1b0e0cab` |
| 123 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Hasta el Final de mis Días (Coté y Javier) - Luis Guinea (SPOTIFY).wav` | wav | 45.78 MB | 2:53.000 | 173.000 s | Master privado: fuente autorizada de un preview publicado | hasta-el-final-de-mis-dias--canciones-de-puno-y-letra · revisión #83 | `55fe3ff13eb5` |
| 124 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Jinee Jinee (Friends and Jinee) - Pablo Delgado y Luis Guinea (SPOTIFY).wav` | wav | 66.76 MB | 4:12.321 | 252.321 s | Caso ambiguo | — | `563b4083616d` |
| 125 | `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Juntos Somos Imparables (Sofi y Tony) - Luis Guinea (SPOTIFY).wav` | wav | 56.38 MB | 3:33.073 | 213.073 s | Master privado: fuente autorizada de un preview publicado | juntos-somos-imparables--canciones-de-puno-y-letra · revisión #84 | `27664e369860` |

## Detalle por categoría

### Master privado: fuente autorizada de un preview publicado (81)

- `Cantautor/Abrazo Imaginario - Master 1.1.mp3`
  - preview `assets/audio/previews/abrazo-imaginario--ricardo-bojalil--2022.mp3` de `abrazo-imaginario--ricardo-bojalil--2022` (#01); sha256 coincide con el manifiesto
  - music_preview_manifest.json #01 source (verified, sha256 coincide)
  - audio_links_sample15.json: work_id abrazo-imaginario--ricardo-bojalil--2022 (sha256)
  - audio_links_validation3.json: work_id abrazo-imaginario--ricardo-bojalil--2022 (sha256)
  - audio_links_onepage.json: linked (nombre + duración ±1,0 s)
  - catalog_master.json audio_ref de abrazo-imaginario--ricardo-bojalil--2022 con el mismo nombre base (otro formato)
- `Cantautor/Antes de Irme_Master.mp3`
  - preview `assets/audio/previews/antes-de-irme--luis-guinea--2023.mp3` de `antes-de-irme--luis-guinea--2023` (#18); sha256 coincide con el manifiesto
  - music_preview_manifest.json #18 source (verified, sha256 coincide)
  - audio_links.json: work_id antes-de-irme--luis-guinea--2023 (sha256)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - human_review_decisions.json relación R13 (owner_designated_source)
  - catalog_master.json audio_ref de antes-de-irme--luis-guinea--2023 con el mismo nombre base (otro formato)
- `Cantautor/Así habla el amor.m4a`
  - preview `assets/audio/previews/asi-habla-el-amor--luis-guinea.mp3` de `asi-habla-el-amor--luis-guinea` (#19); sha256 coincide con el manifiesto
  - music_preview_manifest.json #19 source (verified, sha256 coincide)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Cantautor/Bendito Cacao - Luis Guinea - Master 1.1.mp3`
  - preview `assets/audio/previews/bendito-cacao--karla-bravo--2022.mp3` de `bendito-cacao--karla-bravo--2022` (#20); sha256 coincide con el manifiesto
  - music_preview_manifest.json #34 candidato rechazado: Fuera de la tolerancia ±1,0 s y título distinto; su duración coincide con bendito-cacao--karla-bravo--2022 (Δ 0,006 s).
  - music_preview_manifest.json #20 source (verified, sha256 coincide)
  - human_review_decisions.json #20 (ruta citada en catalog_link, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Cantautor/De Cabeza - Luis Guinea.mp3`
  - preview `assets/audio/previews/de-cabeza--luis-guinea--2020.mp3` de `de-cabeza--luis-guinea--2020` (#21); sha256 coincide con el manifiesto
  - music_preview_manifest.json #21 source (verified, sha256 coincide)
  - human_review_decisions.json #21 (ruta citada en catalog_link, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Cantautor/El Feo (Master).mp3`
  - preview `assets/audio/previews/el-feo--luis-guinea.mp3` de `el-feo--luis-guinea` (#22); sha256 coincide con el manifiesto
  - music_preview_manifest.json #22 source (verified, sha256 coincide)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Cantautor/ElBeso_Tufic_LuisGuinea_Master.mp3`
  - preview `assets/audio/previews/el-beso--tufic.mp3` de `el-beso--tufic` (#23); sha256 coincide con el manifiesto
  - music_preview_manifest.json #23 source (verified, sha256 coincide)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Cantautor/Hace Tanto Tiempo.mp3`
  - preview `assets/audio/previews/hace-tanto-tiempo--luis-guinea--2021.mp3` de `hace-tanto-tiempo--luis-guinea--2021` (#02); sha256 coincide con el manifiesto
  - music_preview_manifest.json #02 source (verified, sha256 coincide)
  - audio_links_sample15.json: work_id hace-tanto-tiempo--luis-guinea--2021 (sha256)
  - audio_links.json: work_id hace-tanto-tiempo--luis-guinea--2021 (sha256)
  - audio_links_onepage.json: linked (nombre + duración ±1,0 s)
  - catalog_master.json audio_ref de hace-tanto-tiempo--luis-guinea--2021 con el mismo nombre base (otro formato)
- `Cantautor/Hasta Que Lleguemos Al Mar - Luis Guinea.mp3`
  - preview `assets/audio/previews/hasta-que-lleguemos-al-mar--luis-guinea--2024.mp3` de `hasta-que-lleguemos-al-mar--luis-guinea--2024` (#25); sha256 coincide con el manifiesto
  - music_preview_manifest.json #25 source (verified, sha256 coincide)
  - human_review_decisions.json #25 (ruta citada en catalog_link, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Cantautor/Inenarrable (Qué Suerte) - PianoVoz.mp3`
  - preview `assets/audio/previews/inenarrable-que-suerte-piano-voz--luis-guinea.mp3` de `inenarrable-que-suerte-piano-voz--luis-guinea` (#26); sha256 coincide con el manifiesto
  - music_preview_manifest.json #26 source (verified, sha256 coincide)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Cantautor/La Martiniana_Master_V1.mp3`
  - preview `assets/audio/previews/la-martiniana--luis-guinea--2025.mp3` de `la-martiniana--luis-guinea--2025` (#28); sha256 coincide con el manifiesto
  - music_preview_manifest.json #28 source (verified, sha256 coincide)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Cantautor/Nuestro Hogar - Master 1.0.mp3`
  - preview `assets/audio/previews/nuestro-hogar--luis-guinea--2022.mp3` de `nuestro-hogar--luis-guinea--2022` (#03); sha256 coincide con el manifiesto
  - music_preview_manifest.json #03 source (verified, sha256 coincide)
  - audio_links_sample15.json: work_id nuestro-hogar--luis-guinea--2022 (sha256)
  - audio_links_onepage.json: linked (nombre + duración ±1,0 s)
  - catalog_master.json audio_ref de nuestro-hogar--luis-guinea--2022 con el mismo nombre base (otro formato)
- `Cantautor/Ojos Marrones_MocteMaster 1.0.mp3`
  - preview `assets/audio/previews/ojos-marrones-cover--luis-guinea.mp3` de `ojos-marrones-cover--luis-guinea` (#30); sha256 coincide con el manifiesto
  - music_preview_manifest.json #37 candidato rechazado: Fuera de la tolerancia ±1,0 s y título distinto.
  - music_preview_manifest.json #30 source (verified, sha256 coincide)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Cantautor/Promesas Decepciones (Master).mp3`
  - preview `assets/audio/previews/promesas-decepciones-cover--luis-guinea.mp3` de `promesas-decepciones-cover--luis-guinea` (#31); sha256 coincide con el manifiesto
  - music_preview_manifest.json #31 source (verified, sha256 coincide)
  - human_review_decisions.json #31 (reviewed_asset, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Cantautor/Volver A Verte_Final.m4a`
  - preview `assets/audio/previews/volver-a-verte--luis-guinea--2020.mp3` de `volver-a-verte--luis-guinea--2020` (#04); sha256 coincide con el manifiesto
  - music_preview_manifest.json #04 source (verified, sha256 coincide)
  - music_preview_manifest.json #37 candidato rechazado: Es la fuente de #04 (volver-a-verte--luis-guinea--2020, vínculo por audio_ref, Δ 0,058 s); título distinto. La duración sola no basta.
  - audio_links_sample15.json: work_id volver-a-verte--luis-guinea--2020 (sha256)
  - audio_links_validation3.json: work_id volver-a-verte--luis-guinea--2020 (sha256)
  - audio_links.json: work_id volver-a-verte--luis-guinea--2020 (sha256)
  - audio_links.json: work_id volver-a-verte--luis-guinea--2020 (sha256)
  - audio_links_onepage.json: linked (nombre + duración ±1,0 s)
  - catalog_master.json audio_ref de volver-a-verte--luis-guinea--2020 con el mismo nombre base (otro formato)
- `Coautorías/AGUA DE MAR_SALO x EFRA x LUISG_MstrbyPach 1 [4824].wav`
  - preview `assets/audio/previews/agua-de-mar--luis-guinea--2021.mp3` de `agua-de-mar--luis-guinea--2021` (#16); sha256 coincide con el manifiesto
  - music_preview_manifest.json #16 source (verified, sha256 coincide)
  - audio_links.json: work_id agua-de-mar--luis-guinea--2021 (sha256)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - catalog_master.json audio_ref de agua-de-mar--luis-guinea--2021 con el mismo nombre base (otro formato)
- `Coautorías/DimeSeñorita_Latin_4.26.21_LuisGuinea.CarlaCalderon.EfrainArdila.BradonOrr.mp3`
  - preview `assets/audio/previews/dime-senorita--carla-calderon.mp3` de `dime-senorita--carla-calderon` (#74); sha256 coincide con el manifiesto
  - music_preview_manifest.json #74 source (verified, sha256 coincide)
  - human_review_decisions.json #74 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Coautorías/Hagamos Un Trío.mp3`
  - preview `assets/audio/previews/hagamos-un-trio--luis-guinea.mp3` de `hagamos-un-trio--luis-guinea` (#73); sha256 coincide con el manifiesto
  - music_preview_manifest.json #73 source (verified, sha256 coincide)
  - human_review_decisions.json #73 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Coautorías/It Feels Like Falling In Love_1.mp3`
  - preview `assets/audio/previews/it-feels-like-falling-in-love--anne-noor.mp3` de `it-feels-like-falling-in-love--anne-noor` (#44); sha256 coincide con el manifiesto
  - music_preview_manifest.json #38 candidato rechazado: Fuera de la tolerancia ±1,0 s; es otra canción (coautoría), no un cover de Shape of You.
  - music_preview_manifest.json #44 source (verified, sha256 coincide)
  - human_review_decisions.json #44 (reviewed_asset, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Coautorías/Peligro_LUIS_CARLA_NINA_SALVADOR.mp3`
  - preview `assets/audio/previews/peligro--nina-jori.mp3` de `peligro--nina-jori` (#45); sha256 coincide con el manifiesto
  - music_preview_manifest.json #45 source (verified, sha256 coincide)
  - human_review_decisions.json #45 (reviewed_asset, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Coautorías/VueltaCompleta_Latin_4.26.21_LuisGuinea.CarlaMerchant.AngelElizalde.PaolaZozaya.mp3`
  - preview `assets/audio/previews/vuelta-completa--luis-guinea.mp3` de `vuelta-completa--luis-guinea` (#75); sha256 coincide con el manifiesto
  - music_preview_manifest.json #75 source (verified, sha256 coincide)
  - human_review_decisions.json #75 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Instrumentales/Diamonds (Mastered).m4a`
  - preview `assets/audio/previews/diamonds-cover-instrumental--luis-guinea.mp3` de `diamonds-cover-instrumental--luis-guinea` (#46); sha256 coincide con el manifiesto
  - music_preview_manifest.json #46 source (verified, sha256 coincide)
  - human_review_decisions.json #46 (reviewed_asset, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Instrumentales/One Last Time vs Rather Be vs Outside vs Summer.m4a`
  - preview `assets/audio/previews/one-last-time-vs-rather-be-vs-outside-vs-summer--luis-guinea.mp3` de `one-last-time-vs-rather-be-vs-outside-vs-summer--luis-guinea` (#47); sha256 coincide con el manifiesto
  - music_preview_manifest.json #47 source (verified, sha256 coincide)
  - human_review_decisions.json #47 (reviewed_asset, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Instrumentales/Prometheus.mp3`
  - preview `assets/audio/previews/prometheus--luis-guinea.mp3` de `prometheus--luis-guinea` (#48); sha256 coincide con el manifiesto
  - music_preview_manifest.json #48 source (verified, sha256 coincide)
  - human_review_decisions.json #48 (reviewed_asset, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Instrumentales/She Wolf (Mastered).m4a`
  - preview `assets/audio/previews/she-wolf-cover-instrumental--luis-guinea.mp3` de `she-wolf-cover-instrumental--luis-guinea` (#49); sha256 coincide con el manifiesto
  - music_preview_manifest.json #49 source (verified, sha256 coincide)
  - human_review_decisions.json #49 (reviewed_asset, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Instrumentales/Singularidad del Genio_Master.mp3`
  - preview `assets/audio/previews/singularidad-del-genio--luis-guinea.mp3` de `singularidad-del-genio--luis-guinea` (#50); sha256 coincide con el manifiesto
  - music_preview_manifest.json #50 source (verified, sha256 coincide)
  - human_review_decisions.json #50 (reviewed_asset, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Productor/Abe Rapa/1 Intro MASTER.mp3`
  - preview `None` de `yeah-intro--abe-rapa--2024` (#85); sha256 coincide con el manifiesto
  - music_preview_manifest.json #85 source (verified, sha256 coincide)
  - human_review_decisions.json #85 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Productor/Abe Rapa/2 Puerta MASTER.mp3`
  - preview `None` de `puerta--abe-rapa--2024` (#86); sha256 coincide con el manifiesto
  - music_preview_manifest.json #86 source (verified, sha256 coincide)
  - human_review_decisions.json #86 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Productor/Abe Rapa/3 Luces MASTER.mp3`
  - preview `None` de `luces-de-ayer--abe-rapa--2024` (#87); sha256 coincide con el manifiesto
  - music_preview_manifest.json #87 source (verified, sha256 coincide)
  - human_review_decisions.json #87 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Productor/Abe Rapa/4 Yeah MASTER.mp3`
  - preview `None` de `best-of-me--abe-rapa--2024` (#88); sha256 coincide con el manifiesto
  - music_preview_manifest.json #88 source (verified, sha256 coincide)
  - human_review_decisions.json #88 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Productor/Abe Rapa/5 No Hay Mas MASTER.mp3`
  - preview `None` de `no-hay-mas--abe-rapa--2024` (#89); sha256 coincide con el manifiesto
  - music_preview_manifest.json #89 source (verified, sha256 coincide)
  - human_review_decisions.json #89 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Productor/Abe Rapa/6 No Hay Mas (Stripped) MASTER.mp3`
  - preview `None` de `no-hay-mas-stripped--abe-rapa` (#90); sha256 coincide con el manifiesto
  - music_preview_manifest.json #90 source (verified, sha256 coincide)
  - human_review_decisions.json #90 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Productor/Alex Heredia/LANDR-DI QUE SI FULL MIX-Balanced-Medium.wav`
  - preview `None` de `di-que-si--alex-heredia` (#91); sha256 coincide con el manifiesto
  - music_preview_manifest.json #91 source (verified, sha256 coincide)
  - human_review_decisions.json #91 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Productor/Ana Guinea/Ana Guinea - Volver a verte - Master 1.1.mp3`
  - preview `assets/audio/previews/volver-a-verte--ana-guinea--2022.mp3` de `volver-a-verte--ana-guinea--2022` (#15); sha256 coincide con el manifiesto
  - music_preview_manifest.json #15 source (verified, sha256 coincide)
  - audio_links_sample15.json: work_id volver-a-verte--ana-guinea--2022 (sha256)
  - audio_links_onepage.json: linked (nombre + duración ±1,0 s)
  - catalog_master.json audio_ref de volver-a-verte--ana-guinea--2022 con el mismo nombre base (otro formato)
- `Productor/Ana Guinea/Contigo Aprendi_Master.mp3`
  - preview `assets/audio/previews/contigo-aprendi-cover--ana-guinea--2020.mp3` de `contigo-aprendi-cover--ana-guinea--2020` (#43); sha256 coincide con el manifiesto
  - cover según catalog_master.json title «Contigo Aprendí - Cover»
  - music_preview_manifest.json #43 source (verified, sha256 coincide)
  - human_review_decisions.json #43 (reviewed_asset, mapped)
  - audio_links_onepage.json: unmatched (nombre coincide pero ninguna duración cuadra (±1,0 s))
  - catalog_master.json audio_ref de contigo-aprendi-cover--ana-guinea--2020 con el mismo nombre base (otro formato)
- `Productor/Ana Guinea/Invencible.mp3`
  - preview `assets/audio/previews/invencible--ana-guinea--2021.mp3` de `invencible--ana-guinea--2021` (#10); sha256 coincide con el manifiesto
  - music_preview_manifest.json #10 source (verified, sha256 coincide)
  - audio_links_sample15.json: work_id invencible--ana-guinea--2021 (sha256)
  - audio_links_onepage.json: linked (nombre + duración ±1,0 s)
- `Productor/Ana Guinea/Si Antes Te Hubiera Conocido (Version Acustica).mp3`
  - preview `assets/audio/previews/si-antes-te-hubiera-conocido-cover-acustico--ana-guinea--2024.mp3` de `si-antes-te-hubiera-conocido-cover-acustico--ana-guinea--2024` (#13); sha256 coincide con el manifiesto
  - cover según human_review_decisions values.version_type=cover_acoustic
  - music_preview_manifest.json #33 candidato rechazado: Etiquetas title «Si Antes Te Hubiera Conocido (», artist «Ana Guinea, Luis Guinea», date 2024, frente a «Adiós Amor (Versión Bolero)» de Luis Guinea (2020). audio_links_onepage.json ya lo vincula por audio_ref a si-antes-te-hubiera-conocido-cover-acustico--ana-guinea--2024 (Δ 0,062 s). La duración sola no basta.
  - music_preview_manifest.json #13 source (verified, sha256 coincide)
  - audio_links_sample15.json: work_id si-antes-te-hubiera-conocido-cover-acustico--ana-guinea--2024 (sha256)
  - audio_links.json: work_id si-antes-te-hubiera-conocido-cover-acustico--ana-guinea--2024 (sha256)
  - audio_links_onepage.json: linked (nombre + duración ±1,0 s)
  - catalog_master.json audio_ref de si-antes-te-hubiera-conocido-cover-acustico--ana-guinea--2024 con el mismo nombre base (otro formato)
- `Productor/Ana Guinea/Te Esperé (Master).mp3`
  - preview `assets/audio/previews/te-espere-cover--ana-guinea--2020.mp3` de `te-espere-cover--ana-guinea--2020` (#71); sha256 coincide con el manifiesto
  - cover según catalog_master.json title «Te Esperé - Cover»
  - music_preview_manifest.json #71 source (verified, sha256 coincide)
  - human_review_decisions.json #71 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Productor/Ana Guinea/Vida Tras Vida (FINALMIX).mp3`
  - preview `assets/audio/previews/vida-tras-vida--ana-guinea--2024.mp3` de `vida-tras-vida--ana-guinea--2024` (#14); sha256 coincide con el manifiesto
  - music_preview_manifest.json #14 source (verified, sha256 coincide)
  - audio_links_sample15.json: work_id vida-tras-vida--ana-guinea--2024 (sha256)
  - audio_links_validation3.json: work_id vida-tras-vida--ana-guinea--2024 (sha256)
  - audio_links_onepage.json: linked (nombre + duración ±1,0 s)
  - catalog_master.json audio_ref de vida-tras-vida--ana-guinea--2024 con el mismo nombre base (otro formato)
- `Productor/Daniela Gomez/Alacran (Master).mp3`
  - preview `assets/audio/previews/alacran--daniela-gomez.mp3` de `alacran--daniela-gomez` (#51); sha256 coincide con el manifiesto
  - music_preview_manifest.json #51 source (verified, sha256 coincide)
  - human_review_decisions.json #51 (reviewed_asset, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Productor/Donovan Lavoignet/Luis Guinea - Dime - PabliniD Mix2.0.wav`
  - preview `None` de `dime--donovan-lavoignet` (#92); sha256 coincide con el manifiesto
  - music_preview_manifest.json #92 source (verified, sha256 coincide)
  - human_review_decisions.json #92 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Productor/Pablo Delgado/Jinee Jinee (Jinee and Friends).mp3`
  - preview `assets/audio/previews/jinne-jinne--canciones-de-puno-y-letra.mp3` de `jinne-jinne--canciones-de-puno-y-letra` (#52); sha256 coincide con el manifiesto
  - music_preview_manifest.json #52 source (verified, sha256 coincide)
  - human_review_decisions.json #52 (reviewed_asset, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Productor/Pablo Delgado/PDelgado_Cómo Decirte_MixV1_.mp3`
  - preview `assets/audio/previews/como-decirte--luis-guinea--2022.mp3` de `como-decirte--luis-guinea--2022` (#35); sha256 coincide con el manifiesto
  - music_preview_manifest.json #35 source (verified, sha256 coincide)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Productor/Rogelio Edel/Allá_LGMix.mp3`
  - preview `assets/audio/previews/alla--rogelio-edel--2022.mp3` de `alla--rogelio-edel--2022` (#06); sha256 coincide con el manifiesto
  - music_preview_manifest.json #06 source (verified, sha256 coincide)
  - audio_links_sample15.json: work_id alla--rogelio-edel--2022 (sha256)
  - audio_links_onepage.json: linked (nombre + duración ±1,0 s)
  - catalog_master.json audio_ref de alla--rogelio-edel--2022 con el mismo nombre base (otro formato)
- `Productor/Rogelio Edel/Anoche (Master)_1.mp3`
  - preview `assets/audio/previews/anoche-me-enamore--rogelio-edel--2021.mp3` de `anoche-me-enamore--rogelio-edel--2021` (#07); sha256 coincide con el manifiesto
  - music_preview_manifest.json #07 source (verified, sha256 coincide)
  - audio_links_sample15.json: work_id anoche-me-enamore--rogelio-edel--2021 (sha256)
  - audio_links.json: work_id anoche-me-enamore--rogelio-edel--2021 (sha256)
  - audio_links_onepage.json: linked (nombre + duración ±1,0 s)
  - catalog_master.json audio_ref de anoche-me-enamore--rogelio-edel--2021 con el mismo nombre base (otro formato)
- `Productor/Rogelio Edel/Dame Más De Ti_roughmix.mp3`
  - preview `assets/audio/previews/dame-mas-de-ti-rough-mix--rogelio-edel.mp3` de `dame-mas-de-ti-rough-mix--rogelio-edel` (#53); sha256 coincide con el manifiesto
  - music_preview_manifest.json #53 source (verified, sha256 coincide)
  - human_review_decisions.json #53 (reviewed_asset, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Productor/Rogelio Edel/Eres Veneno_LGMaster3.0.mp3`
  - preview `assets/audio/previews/eres-veneno--rogelio-edel--2024.mp3` de `eres-veneno--rogelio-edel--2024` (#08); sha256 coincide con el manifiesto
  - music_preview_manifest.json #08 source (verified, sha256 coincide)
  - audio_links_sample15.json: work_id eres-veneno--rogelio-edel--2024 (sha256)
  - audio_links.json: work_id eres-veneno--rogelio-edel--2024 (sha256)
  - audio_links_onepage.json: linked (nombre + duración ±1,0 s)
  - catalog_master.json audio_ref de eres-veneno--rogelio-edel--2024 con el mismo nombre base (otro formato)
- `Productor/Rogelio Edel/I want u - ROGELIO EDEL.mp3`
  - preview `assets/audio/previews/i-want-u--rogelio-edel--2025.mp3` de `i-want-u--rogelio-edel--2025` (#54); sha256 coincide con el manifiesto
  - music_preview_manifest.json #54 source (verified, sha256 coincide)
  - human_review_decisions.json #54 (reviewed_asset, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Productor/Rogelio Edel/Imagina_Master3.0.mp3`
  - preview `assets/audio/previews/imagina--rogelio-edel--2024.mp3` de `imagina--rogelio-edel--2024` (#09); sha256 coincide con el manifiesto
  - music_preview_manifest.json #09 source (verified, sha256 coincide)
  - audio_links_sample15.json: work_id imagina--rogelio-edel--2024 (sha256)
  - audio_links.json: work_id imagina--rogelio-edel--2024 (sha256)
  - audio_links_onepage.json: linked (nombre + duración ±1,0 s)
  - catalog_master.json audio_ref de imagina--rogelio-edel--2024 con el mismo nombre base (otro formato)
- `Productor/Rogelio Edel/In my life_master1_1.mp3`
  - preview `assets/audio/previews/in-my-life-cover--rogelio-edel--2021.mp3` de `in-my-life-cover--rogelio-edel--2021` (#42); sha256 coincide con el manifiesto
  - cover según catalog_master.json title «In My Life - Cover»
  - music_preview_manifest.json #42 source (verified, sha256 coincide)
  - human_review_decisions.json #42 (reviewed_asset, mapped)
  - audio_links_onepage.json: ambiguous (2 obras cumplen nombre+duración)
  - human_review_decisions.json relación R12 (single_public_row)
  - catalog_master.json audio_ref de in-my-life--rogelio-edel--2021 con el mismo nombre base (otro formato)
  - catalog_master.json audio_ref de in-my-life-cover--rogelio-edel--2021 con el mismo nombre base (otro formato)
- `Productor/Rogelio Edel/Mejor Versión_Master.mp3`
  - preview `assets/audio/previews/mejor-version--rogelio-edel--2025.mp3` de `mejor-version--rogelio-edel--2025` (#55); sha256 coincide con el manifiesto
  - music_preview_manifest.json #55 source (verified, sha256 coincide)
  - human_review_decisions.json #55 (reviewed_asset, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Productor/Rogelio Edel/No Vuelvas_Master_4.0.mp3`
  - preview `assets/audio/previews/me-voy--rogelio-edel--2025.mp3` de `me-voy--rogelio-edel--2025` (#12); sha256 coincide con el manifiesto
  - music_preview_manifest.json #12 source (verified, sha256 coincide)
  - human_review_decisions.json #12 (reviewed_asset, mapped)
  - audio_links_sample15.json: work_id me-voy--rogelio-edel--2025 (sha256)
  - audio_links.json: work_id me-voy--rogelio-edel--2025 (sha256)
  - audio_links_onepage.json: linked (nombre + duración ±1,0 s)
  - human_review_decisions.json relación R10 (historical_asset)
  - catalog_master.json audio_ref de me-voy--rogelio-edel--2025 con el mismo nombre base (otro formato)
- `Productor/Rogelio Edel/Rogelio Edel - 12 meses - Master 2.0.mp3`
  - preview `assets/audio/previews/12-meses--rogelio-edel--2022.mp3` de `12-meses--rogelio-edel--2022` (#05); sha256 coincide con el manifiesto
  - music_preview_manifest.json #05 source (verified, sha256 coincide)
  - audio_links_sample15.json: work_id 12-meses--rogelio-edel--2022 (sha256)
  - audio_links_onepage.json: linked (nombre + duración ±1,0 s)
  - catalog_master.json audio_ref de 12-meses--rogelio-edel--2022 con el mismo nombre base (otro formato)
- `Productor/Rogelio Edel/Rogelio_Bamba_JCMxMster.mp3`
  - preview `assets/audio/previews/la-bamba--rogelio-edel--2022.mp3` de `la-bamba--rogelio-edel--2022` (#11); sha256 coincide con el manifiesto
  - music_preview_manifest.json #11 source (verified, sha256 coincide)
  - audio_links_sample15.json: work_id la-bamba--rogelio-edel--2022 (sha256)
  - audio_links_onepage.json: linked (nombre + duración ±1,0 s)
  - catalog_master.json audio_ref de la-bamba--rogelio-edel--2022 con el mismo nombre base (otro formato)
- `Productor/Rogelio Edel/SundayMorning_V10_LaBuenaAhoraSíMasterFinalALV.mp3`
  - preview `assets/audio/previews/sunday-morning--rogelio-edel--2021.mp3` de `sunday-morning--rogelio-edel--2021` (#41); sha256 coincide con el manifiesto
  - music_preview_manifest.json #41 source (verified, sha256 coincide)
  - human_review_decisions.json #41 (reviewed_asset, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Productor/Rogelio Edel/Te Extraño_Master.mp3`
  - preview `assets/audio/previews/te-extrano--rogelio-edel--2025.mp3` de `te-extrano--rogelio-edel--2025` (#56); sha256 coincide con el manifiesto
  - music_preview_manifest.json #33 candidato rechazado: Fuera de la tolerancia ±1,0 s; título y carpeta (Rogelio Edel) no corresponden.
  - music_preview_manifest.json #56 source (verified, sha256 coincide)
  - human_review_decisions.json #56 (reviewed_asset, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Productor/Rogelio Edel/Te Vi (We Belong Together)_roughmix.mp3`
  - preview `assets/audio/previews/te-vi-we-belong-together-rough-mix--rogelio-edel.mp3` de `te-vi-we-belong-together-rough-mix--rogelio-edel` (#57); sha256 coincide con el manifiesto
  - music_preview_manifest.json #57 source (verified, sha256 coincide)
  - human_review_decisions.json #57 (reviewed_asset, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
- `Productor/Si Estás de Paso (masterizada).mp3`
  - preview `assets/audio/previews/si-estas-de-paso--allan-perz--2016.mp3` de `si-estas-de-paso--allan-perz--2016` (#59); sha256 coincide con el manifiesto
  - music_preview_manifest.json #59 source (verified, sha256 coincide)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - catalog_master.json audio_ref de si-estas-de-paso--allan-perz--2016 con el mismo nombre base (otro formato)
- `Spotify/Alexander Acha - Sin Mirar Atrás.mp3`
  - preview `assets/audio/previews/sin-mirar-atras--alexander-acha--2024.mp3` de `sin-mirar-atras--alexander-acha--2024` (#58); sha256 coincide con el manifiesto
  - music_preview_manifest.json #58 source (verified, sha256 coincide)
  - human_review_decisions.json #58 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Spotify/Ana Guinea - En Libertad - Cover.mp3`
  - preview `assets/audio/previews/en-libertad-cover--ana-guinea--2020.mp3` de `en-libertad-cover--ana-guinea--2020` (#69); sha256 coincide con el manifiesto
  - cover según catalog_master.json title «En Libertad - Cover»
  - music_preview_manifest.json #69 source (verified, sha256 coincide)
  - human_review_decisions.json #69 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Spotify/Ana Guinea - Shallow - Cover.mp3`
  - preview `assets/audio/previews/shallow-cover--ana-guinea--2020.mp3` de `shallow-cover--ana-guinea--2020` (#68); sha256 coincide con el manifiesto
  - cover según catalog_master.json title «Shallow - Cover»
  - music_preview_manifest.json #68 source (verified, sha256 coincide)
  - human_review_decisions.json #68 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Spotify/Edson Corona, Charlie B - Súper Héroe.mp3`
  - preview `assets/audio/previews/super-heroe--edson-corona--2017.mp3` de `super-heroe--edson-corona--2017` (#70); sha256 coincide con el manifiesto
  - music_preview_manifest.json #70 source (verified, sha256 coincide)
  - human_review_decisions.json #70 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Spotify/Isabella Macías - A Escondidas.mp3`
  - preview `assets/audio/previews/a-escondidas--isabella-macias--2018.mp3` de `a-escondidas--isabella-macias--2018` (#36); sha256 coincide con el manifiesto
  - music_preview_manifest.json #36 source (verified, sha256 coincide)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Spotify/Isabella Macías - A Million Dreams - Acoustic Cover.mp3`
  - preview `assets/audio/previews/a-million-dreams-acoustic-cover--isabella-macias--2018.mp3` de `a-million-dreams-acoustic-cover--isabella-macias--2018` (#67); sha256 coincide con el manifiesto
  - cover según catalog_master.json title «A Million Dreams - Acoustic Cover»
  - music_preview_manifest.json #67 source (verified, sha256 coincide)
  - human_review_decisions.json #67 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Spotify/Isabella Macías - Toxic.mp3`
  - preview `assets/audio/previews/toxic--isabella-macias--2018.mp3` de `toxic--isabella-macias--2018` (#65); sha256 coincide con el manifiesto
  - music_preview_manifest.json #65 source (verified, sha256 coincide)
  - human_review_decisions.json #65 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Spotify/Isabella Macías - Tóxica.mp3`
  - preview `assets/audio/previews/toxica--isabella-macias--2018.mp3` de `toxica--isabella-macias--2018` (#64); sha256 coincide con el manifiesto
  - music_preview_manifest.json #64 source (verified, sha256 coincide)
  - human_review_decisions.json #64 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Spotify/Louisiana - Quién Soy - Acústica.mp3`
  - preview `assets/audio/previews/quien-soy-acustica--louisiana--2017.mp3` de `quien-soy-acustica--louisiana--2017` (#66); sha256 coincide con el manifiesto
  - music_preview_manifest.json #66 source (verified, sha256 coincide)
  - human_review_decisions.json #66 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Spotify/Luis Guinea - How Deep Is Your Love.mp3`
  - preview `assets/audio/previews/how-deep-is-your-love--luis-guinea--2022.mp3` de `how-deep-is-your-love--luis-guinea--2022` (#32); sha256 coincide con el manifiesto
  - music_preview_manifest.json #32 source (verified, sha256 coincide)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Spotify/Luis Guinea - Jesus, Set Me Free.mp3`
  - preview `assets/audio/previews/jesus-set-me-free--luis-guinea--2021.mp3` de `jesus-set-me-free--luis-guinea--2021` (#60); sha256 coincide con el manifiesto
  - music_preview_manifest.json #60 source (verified, sha256 coincide)
  - human_review_decisions.json #60 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Spotify/Renata Isabel, Luis Guinea - ¿Por Qué Lloras.mp3`
  - preview `assets/audio/previews/por-que-lloras--renata-isabel--2017.mp3` de `por-que-lloras--renata-isabel--2017` (#61); sha256 coincide con el manifiesto
  - music_preview_manifest.json #61 source (verified, sha256 coincide)
  - human_review_decisions.json #61 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Spotify/Segundo Piso - Alguien Como Yo.mp3`
  - preview `assets/audio/previews/alguien-como-yo--segundo-piso--2014.mp3` de `alguien-como-yo--segundo-piso--2014` (#62); sha256 coincide con el manifiesto
  - music_preview_manifest.json #62 source (verified, sha256 coincide)
  - human_review_decisions.json #62 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `Spotify/Valeria Ferro - Llegue Muy Tarde.mp3`
  - preview `assets/audio/previews/llegue-muy-tarde--valeria-ferro--2023.mp3` de `llegue-muy-tarde--valeria-ferro--2023` (#63); sha256 coincide con el manifiesto
  - music_preview_manifest.json #63 source (verified, sha256 coincide)
  - human_review_decisions.json #63 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado - 1000 Días.wav`
  - preview `assets/audio/previews/1000-dias--pablo-delgado.mp3` de `1000-dias--pablo-delgado` (#76); sha256 coincide con el manifiesto
  - music_preview_manifest.json #76 source (verified, sha256 coincide)
  - human_review_decisions.json #76 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado - En El Momento Justo.wav`
  - preview `assets/audio/previews/en-el-momento-justo--pablo-delgado.mp3` de `en-el-momento-justo--pablo-delgado` (#77); sha256 coincide con el manifiesto
  - music_preview_manifest.json #77 source (verified, sha256 coincide)
  - human_review_decisions.json #77 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado - Solo Esta Noche.wav`
  - preview `assets/audio/previews/solo-esta-noche--pablo-delgado.mp3` de `solo-esta-noche--pablo-delgado` (#78); sha256 coincide con el manifiesto
  - music_preview_manifest.json #78 source (verified, sha256 coincide)
  - human_review_decisions.json #78 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado - Tonto Enamorado.wav`
  - preview `assets/audio/previews/tonto-enamorado--pablo-delgado.mp3` de `tonto-enamorado--pablo-delgado` (#79); sha256 coincide con el manifiesto
  - music_preview_manifest.json #79 source (verified, sha256 coincide)
  - human_review_decisions.json #79 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Allí Estás (Claudia y Carlos) - Pablo Delgado y Luis Guinea (SPOTIFY).wav`
  - preview `assets/audio/previews/ahi-estas--canciones-de-puno-y-letra.mp3` de `ahi-estas--canciones-de-puno-y-letra` (#80); sha256 coincide con el manifiesto
  - music_preview_manifest.json #80 source (verified, sha256 coincide)
  - human_review_decisions.json #80 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL El Sembrador (Familia y Chucho) - Luis Guinea (SPOTIFY).wav`
  - preview `assets/audio/previews/el-sembrador--canciones-de-puno-y-letra.mp3` de `el-sembrador--canciones-de-puno-y-letra` (#81); sha256 coincide con el manifiesto
  - music_preview_manifest.json #81 source (verified, sha256 coincide)
  - human_review_decisions.json #81 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Gracias Por Todo (Nietos y Tita) - Pablo Delgado y Luis Guinea (SPOTIFY).wav`
  - preview `assets/audio/previews/gracias-por-todo--canciones-de-puno-y-letra.mp3` de `gracias-por-todo--canciones-de-puno-y-letra` (#82); sha256 coincide con el manifiesto
  - music_preview_manifest.json #82 source (verified, sha256 coincide)
  - human_review_decisions.json #82 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Hasta el Final de mis Días (Coté y Javier) - Luis Guinea (SPOTIFY).wav`
  - preview `assets/audio/previews/hasta-el-final-de-mis-dias--canciones-de-puno-y-letra.mp3` de `hasta-el-final-de-mis-dias--canciones-de-puno-y-letra` (#83); sha256 coincide con el manifiesto
  - music_preview_manifest.json #83 source (verified, sha256 coincide)
  - human_review_decisions.json #83 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Juntos Somos Imparables (Sofi y Tony) - Luis Guinea (SPOTIFY).wav`
  - preview `assets/audio/previews/juntos-somos-imparables--canciones-de-puno-y-letra.mp3` de `juntos-somos-imparables--canciones-de-puno-y-letra` (#84); sha256 coincide con el manifiesto
  - music_preview_manifest.json #84 source (verified, sha256 coincide)
  - human_review_decisions.json #84 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo

### Ya catalogada (2)

- `Cantautor/Agua de Mar (Master).mp3`
  - human_review_decisions.json #16 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - human_review_decisions.json relación R07 (reviewed_asset)
- `Spotify/Allan Perz - Si Estás De Paso.mp3`
  - human_review_decisions.json #59 (reviewed_asset, mapped)
  - audio_links_onepage.json: archivo no presente en ese inventario previo

### Versión de una obra catalogada (2)

- `Cantautor/Antes de Irme (Mariachi).mp3`
  - human_review_decisions.json #17 (reviewed_asset, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
  - human_review_decisions.json relación R01 (version_of_work)
  - nota: Antes de Irme es una sola obra; esta es su versión mariachi. Sin BPM humano fijo aprobado.
- `Cantautor/Antes de irme (final).m4a`
  - human_review_decisions.json #18 (reviewed_asset, mapped)
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
  - human_review_decisions.json relación R02 (version_of_work)
  - nota: Misma composición/obra que #17: otra versión, no otra obra. Sin BPM.

### Obra nueva (revisión humana sin obra en catalog_master.json) (3)

- `Cantautor/Hasta El Altar.mp3`
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
  - human_review_decisions.json #24 por título del encabezado «Hasta El Altar» (bloque Cantautor revisado manualmente; solo identifica la clasificación, no créditos ni obra de catálogo)
  - nota: Sin mapear: catalog_master.json (91 obras) no tiene ninguna entrada con este título. Requiere decisión humana; no se inventa la relación. Reinvestigado: existe un registro fuente en la hoja Local (inédito) pero no en catalog_master.json; darlo de alta exige decisión de modelado (catálogo de inéditos), no tomada.
  - nota: coincidencia solo de duración (no prueba identidad): como-decirte--luis-guinea--2022 Δ0.487 s
- `Cantautor/Junto A Mí.mp3`
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
  - human_review_decisions.json #27 por título del encabezado «Junto A Mí» (bloque Cantautor revisado manualmente; solo identifica la clasificación, no créditos ni obra de catálogo)
  - nota: Sin mapear: catalog_master.json (91 obras) no tiene ninguna entrada con este título. Requiere decisión humana; no se inventa la relación. Reinvestigado: existe un registro fuente en la hoja Local (inédito) pero no en catalog_master.json; darlo de alta exige decisión de modelado (catálogo de inéditos), no tomada.
  - nota: coincidencia solo de duración (no prueba identidad): despacito--dalex-alvarez--2017 Δ0.266 s
- `Cantautor/Me Equivoqué (Regional Mexicano).mp3`
  - audio_links_onepage.json: unmatched (sin coincidencia de nombre)
  - human_review_decisions.json #29 por título del encabezado «Me Equivoqué — Regional Mexicano» (bloque Cantautor revisado manualmente; solo identifica la clasificación, no créditos ni obra de catálogo)
  - nota: Sin mapear: catalog_master.json (91 obras) no tiene ninguna entrada con este título. Requiere decisión humana; no se inventa la relación. Reinvestigado: la hoja Local tiene «Me Equivoqué» (Luis Guinea), no en catalog_master.json; la variante «Regional Mexicano» del encabezado no está demostrada como la misma obra/versión y darlo de alta exige decisión de modelado no tomada.
  - nota: coincidencia solo de duración (no prueba identidad): el-ganador--isabella-macias--2018 Δ0.407 s

### Caso ambiguo (37)

- `Covers/Segundo Piso - Me Llamas.mp3`
  - audio_links.json: work_id me-llamas-version-acustica--segundo-piso--2017 (sha256)
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: coincidencia solo de duración (no prueba identidad): lo-que-queda-de-mi--escala-de-grises--2016 Δ0.338 s, me-llamas-version-acustica--segundo-piso--2017 Δ0.338 s, robarte-un-beso--isabella-macias--2018 Δ0.995 s, si-estas-de-paso--allan-perz--2016 Δ0.338 s, volver-a-verte--luis-guinea--2020 Δ0.327 s
- `Jingles/Bachoco_2019.mp3`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Jingles/Bardal W 50 Fusión_2019.mp3`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Jingles/MercadoLibre_2019.mp3`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Productor/Abe Rapa/Abe_BestofMe2024.jpg`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Productor/Mandala Love/A Puro Dolor - Portada.jpg`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Productor/Mandala Love/La Factoria - Medley (portada).jpg`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Productor/Mandala Love/MEDLEY A PURO DOLOR FINAL 1644.wav`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
  - nota: coincidencia solo de duración (no prueba identidad): a-mi-lado-estaras--patty-gleason--2020 Δ0.298 s, a-puro-dolor-medley--mandala-love--2022 Δ0.0 s
- `Productor/Mandala Love/MEDLEY LA FACTORIA.mp3`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Productor/Mandala Love/Medley Cumbia Sabrosa - Mandala Love.wav`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
  - nota: correspondencia nueva PROPUESTA por la regla de TAXONOMY.md §12 (título normalizado + duración ±1,0 s) con medley-cumbia-sabrosa--mandala-love--2023 Δ0.0 s; ningún registro la confirma y la participación de Luis no consta: requiere confirmación humana
- `Productor/Mandala Love/Medley Cumbia Sabrosa - Portada.jpg`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Spotify/Ana Guinea - Te Esperé - Cover.mp3`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
  - nota: coincidencia solo de duración (no prueba identidad): la-bamba--rogelio-edel--2022 Δ0.569 s, llegue-muy-tarde--valeria-ferro--2023 Δ0.64 s, volver-a-verte--ana-guinea--2022 Δ0.765 s
- `Spotify/Ana Guinea - Volver a Verte.mp3`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Spotify/Isabella Macías - El Ganador.mp3`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
  - nota: coincidencia solo de duración (no prueba identidad): fue-en-un-cafe--rogelio-edel--2023 Δ0.168 s, toxic--isabella-macias--2018 Δ0.476 s, toxica--isabella-macias--2018 Δ0.328 s
- `Spotify/Luis Guinea - Hace Tanto Tiempo.mp3`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Spotify/Luis Guinea, Salo, Efra Ardila - Agua de Mar.mp3`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
  - nota: correspondencia nueva PROPUESTA por la regla de TAXONOMY.md §12 (título normalizado + duración ±1,0 s) con agua-de-mar--luis-guinea--2021 Δ0.064 s; ningún registro la confirma y la participación de Luis no consta: requiere confirmación humana
- `Spotify/Rogelio Edel - 12 Meses.mp3`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
  - nota: coincidencia solo de duración (no prueba identidad): sin-mirar-atras--alexander-acha--2024 Δ0.216 s
- `Spotify/Rogelio Edel - Allá.mp3`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
  - nota: coincidencia solo de duración (no prueba identidad): alguien-como-yo--segundo-piso--2014 Δ0.669 s, de-cabeza--luis-guinea--2020 Δ0.677 s, invencible--ana-guinea--2021 Δ0.216 s
- `Spotify/Rogelio Edel - Anoche Me Enamoré.mp3`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
  - nota: correspondencia nueva PROPUESTA por la regla de TAXONOMY.md §12 (título normalizado + duración ±1,0 s) con anoche-me-enamore--rogelio-edel--2021 Δ0.029 s; ningún registro la confirma y la participación de Luis no consta: requiere confirmación humana
- `Spotify/Rogelio Edel - Imagina.mp3`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
  - nota: coincidencia solo de duración (no prueba identidad): city-of-stars-cover--ana-guinea--2020 Δ0.176 s
- `Spotify/Rogelio Edel - In My Life.mp3`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Spotify/Rogelio Edel - Sunday Morning.mp3`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
  - nota: correspondencia nueva PROPUESTA por la regla de TAXONOMY.md §12 (título normalizado + duración ±1,0 s) con sunday-morning--rogelio-edel--2021 Δ0.048 s; ningún registro la confirma y la participación de Luis no consta: requiere confirmación humana
- `Spotify/Tufic, Luis Guinea - 'el beso'.mp3`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
  - nota: coincidencia solo de duración (no prueba identidad): abrazo-imaginario--ricardo-bojalil--2022 Δ0.984 s
- `_MASTERS y COVER ARTS OFICIALES-20261019T225214Z-1-001.zip`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art 1000 Días.jpg`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art Cómo Decirte.jpeg`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art En El Momento Justo.jpg`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art Solo Esta Noche.jpg`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art Tonto Enamorado (Warm).jpeg`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado y Luis Guinea - Cómo Decirte.wav`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
  - nota: correspondencia nueva PROPUESTA por la regla de TAXONOMY.md §12 (título normalizado + duración ±1,0 s) con como-decirte--luis-guinea--2022 Δ0.0 s; ningún registro la confirma y la participación de Luis no consta: requiere confirmación humana
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Allí Estás (Claudia y Carlos).jpg`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art El Sembrador (Familia y Chucho).jpg`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Gracias Por Todo (Nietos y Tita).jpg`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Hasta el Final de mis Días (Coté y Javier).jpg`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Jinee Jinee (Friends and Jinee).jpg`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Juntos Somos Imparables (Sofi y Tony).jpg`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Jinee Jinee (Friends and Jinee) - Pablo Delgado y Luis Guinea (SPOTIFY).wav`
  - audio_links_onepage.json: archivo no presente en ese inventario previo
  - nota: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas

## Comparación con previews y catálogo público

- Previews en `assets/audio/previews/`: 73; nombres publicados en `js/music-data.js`: 66.
- #33 `adios-amor-version-bolero--luis-guinea--2020`: manifiesto `blocked`, sin fuente autorizada en audios/
- #25 `hasta-que-lleguemos-al-mar--luis-guinea--2024`: manifiesto `verified`, fuente presente en audios/
- #02 `hace-tanto-tiempo--luis-guinea--2021`: manifiesto `verified`, fuente presente en audios/
- #34 `blue-moon--luis-guinea--2015`: manifiesto `blocked`, sin fuente autorizada en audios/
- #04 `volver-a-verte--luis-guinea--2020`: manifiesto `verified`, fuente presente en audios/
- #35 `como-decirte--luis-guinea--2022`: manifiesto `verified`, fuente presente en audios/
- #03 `nuestro-hogar--luis-guinea--2022`: manifiesto `verified`, fuente presente en audios/
- #05 `12-meses--rogelio-edel--2022`: manifiesto `verified`, fuente presente en audios/
- #11 `la-bamba--rogelio-edel--2022`: manifiesto `verified`, fuente presente en audios/
- #36 `a-escondidas--isabella-macias--2018`: manifiesto `verified`, fuente presente en audios/
- #37 `lo-que-queda-de-mi--escala-de-grises--2016`: manifiesto `blocked`, sin fuente autorizada en audios/
- #01 `abrazo-imaginario--ricardo-bojalil--2022`: manifiesto `verified`, fuente presente en audios/
- #38 `shape-of-you-acoustic--segundo-piso--2017`: manifiesto `blocked`, sin fuente autorizada en audios/
- #06 `alla--rogelio-edel--2022`: manifiesto `verified`, fuente presente en audios/
- #07 `anoche-me-enamore--rogelio-edel--2021`: manifiesto `verified`, fuente presente en audios/
- #08 `eres-veneno--rogelio-edel--2024`: manifiesto `verified`, fuente presente en audios/
- #09 `imagina--rogelio-edel--2024`: manifiesto `verified`, fuente presente en audios/
- #10 `invencible--ana-guinea--2021`: manifiesto `verified`, fuente presente en audios/
- #13 `si-antes-te-hubiera-conocido-cover-acustico--ana-guinea--2024`: manifiesto `verified`, fuente presente en audios/
- #14 `vida-tras-vida--ana-guinea--2024`: manifiesto `verified`, fuente presente en audios/
- #15 `volver-a-verte--ana-guinea--2022`: manifiesto `verified`, fuente presente en audios/
- #12 `me-voy--rogelio-edel--2025`: manifiesto `verified`, fuente presente en audios/
- #18 `antes-de-irme--luis-guinea--2023`: manifiesto `verified`, fuente presente en audios/
- #20 `bendito-cacao--karla-bravo--2022`: manifiesto `verified`, fuente presente en audios/
- #21 `de-cabeza--luis-guinea--2020`: manifiesto `verified`, fuente presente en audios/
- #16 `agua-de-mar--luis-guinea--2021`: manifiesto `verified`, fuente presente en audios/
- #41 `sunday-morning--rogelio-edel--2021`: manifiesto `verified`, fuente presente en audios/
- #42 `in-my-life-cover--rogelio-edel--2021`: manifiesto `verified`, fuente presente en audios/
- #43 `contigo-aprendi-cover--ana-guinea--2020`: manifiesto `verified`, fuente presente en audios/
- #23 `el-beso--tufic`: manifiesto `verified`, fuente presente en audios/
- #28 `la-martiniana--luis-guinea--2025`: manifiesto `verified`, fuente presente en audios/
- #54 `i-want-u--rogelio-edel--2025`: manifiesto `verified`, fuente presente en audios/
- #55 `mejor-version--rogelio-edel--2025`: manifiesto `verified`, fuente presente en audios/
- #56 `te-extrano--rogelio-edel--2025`: manifiesto `verified`, fuente presente en audios/
- #32 `how-deep-is-your-love--luis-guinea--2022`: manifiesto `verified`, fuente presente en audios/
- #60 `jesus-set-me-free--luis-guinea--2021`: manifiesto `verified`, fuente presente en audios/
- #61 `por-que-lloras--renata-isabel--2017`: manifiesto `verified`, fuente presente en audios/
- #58 `sin-mirar-atras--alexander-acha--2024`: manifiesto `verified`, fuente presente en audios/
- #63 `llegue-muy-tarde--valeria-ferro--2023`: manifiesto `verified`, fuente presente en audios/
- #59 `si-estas-de-paso--allan-perz--2016`: manifiesto `verified`, fuente presente en audios/
- #62 `alguien-como-yo--segundo-piso--2014`: manifiesto `verified`, fuente presente en audios/
- #64 `toxica--isabella-macias--2018`: manifiesto `verified`, fuente presente en audios/
- #65 `toxic--isabella-macias--2018`: manifiesto `verified`, fuente presente en audios/
- #66 `quien-soy-acustica--louisiana--2017`: manifiesto `verified`, fuente presente en audios/
- #67 `a-million-dreams-acoustic-cover--isabella-macias--2018`: manifiesto `verified`, fuente presente en audios/
- #68 `shallow-cover--ana-guinea--2020`: manifiesto `verified`, fuente presente en audios/
- #69 `en-libertad-cover--ana-guinea--2020`: manifiesto `verified`, fuente presente en audios/
- #71 `te-espere-cover--ana-guinea--2020`: manifiesto `verified`, fuente presente en audios/
- #70 `super-heroe--edson-corona--2017`: manifiesto `verified`, fuente presente en audios/
- #19 `asi-habla-el-amor--luis-guinea`: manifiesto `verified`, fuente presente en audios/
- #22 `el-feo--luis-guinea`: manifiesto `verified`, fuente presente en audios/
- #26 `inenarrable-que-suerte-piano-voz--luis-guinea`: manifiesto `verified`, fuente presente en audios/
- #30 `ojos-marrones-cover--luis-guinea`: manifiesto `verified`, fuente presente en audios/
- #31 `promesas-decepciones-cover--luis-guinea`: manifiesto `verified`, fuente presente en audios/
- #44 `it-feels-like-falling-in-love--anne-noor`: manifiesto `verified`, fuente presente en audios/
- #45 `peligro--nina-jori`: manifiesto `verified`, fuente presente en audios/
- #73 `hagamos-un-trio--luis-guinea`: manifiesto `verified`, fuente presente en audios/
- #74 `dime-senorita--carla-calderon`: manifiesto `verified`, fuente presente en audios/
- #75 `vuelta-completa--luis-guinea`: manifiesto `verified`, fuente presente en audios/
- #46 `diamonds-cover-instrumental--luis-guinea`: manifiesto `verified`, fuente presente en audios/
- #47 `one-last-time-vs-rather-be-vs-outside-vs-summer--luis-guinea`: manifiesto `verified`, fuente presente en audios/
- #48 `prometheus--luis-guinea`: manifiesto `verified`, fuente presente en audios/
- #49 `she-wolf-cover-instrumental--luis-guinea`: manifiesto `verified`, fuente presente en audios/
- #50 `singularidad-del-genio--luis-guinea`: manifiesto `verified`, fuente presente en audios/
- #51 `alacran--daniela-gomez`: manifiesto `verified`, fuente presente en audios/
- #52 `jinne-jinne--canciones-de-puno-y-letra`: manifiesto `verified`, fuente presente en audios/
- #53 `dame-mas-de-ti-rough-mix--rogelio-edel`: manifiesto `verified`, fuente presente en audios/
- #57 `te-vi-we-belong-together-rough-mix--rogelio-edel`: manifiesto `verified`, fuente presente en audios/
- #76 `1000-dias--pablo-delgado`: manifiesto `verified`, fuente presente en audios/
- #77 `en-el-momento-justo--pablo-delgado`: manifiesto `verified`, fuente presente en audios/
- #78 `solo-esta-noche--pablo-delgado`: manifiesto `verified`, fuente presente en audios/
- #79 `tonto-enamorado--pablo-delgado`: manifiesto `verified`, fuente presente en audios/
- #80 `ahi-estas--canciones-de-puno-y-letra`: manifiesto `verified`, fuente presente en audios/
- #81 `el-sembrador--canciones-de-puno-y-letra`: manifiesto `verified`, fuente presente en audios/
- #82 `gracias-por-todo--canciones-de-puno-y-letra`: manifiesto `verified`, fuente presente en audios/
- #83 `hasta-el-final-de-mis-dias--canciones-de-puno-y-letra`: manifiesto `verified`, fuente presente en audios/
- #84 `juntos-somos-imparables--canciones-de-puno-y-letra`: manifiesto `verified`, fuente presente en audios/
- #85 `yeah-intro--abe-rapa--2024`: manifiesto `blocked`, fuente presente en audios/
- #86 `puerta--abe-rapa--2024`: manifiesto `blocked`, fuente presente en audios/
- #87 `luces-de-ayer--abe-rapa--2024`: manifiesto `blocked`, fuente presente en audios/
- #88 `best-of-me--abe-rapa--2024`: manifiesto `blocked`, fuente presente en audios/
- #89 `no-hay-mas--abe-rapa--2024`: manifiesto `blocked`, fuente presente en audios/
- #90 `no-hay-mas-stripped--abe-rapa`: manifiesto `blocked`, fuente presente en audios/
- #91 `di-que-si--alex-heredia`: manifiesto `blocked`, fuente presente en audios/
- #92 `dime--donovan-lavoignet`: manifiesto `blocked`, fuente presente en audios/

Diferencias con el inventario previo `audio_links_onepage.json` (50 archivos escaneados entonces):

- ya no está en `audios/`: `Cantautor/Aguita de Mar (Master).mp3`
- ya no está en `audios/`: `Cantautor/How Deep Is Your Love.mp4`
- nuevo respecto a ese inventario: `Cantautor/Agua de Mar (Master).mp3`
- nuevo respecto a ese inventario: `Cantautor/Antes de Irme_Master.mp3`
- nuevo respecto a ese inventario: `Coautorías/AGUA DE MAR_SALO x EFRA x LUISG_MstrbyPach 1 [4824].wav`
- nuevo respecto a ese inventario: `Coautorías/DimeSeñorita_Latin_4.26.21_LuisGuinea.CarlaCalderon.EfrainArdila.BradonOrr.mp3`
- nuevo respecto a ese inventario: `Coautorías/Hagamos Un Trío.mp3`
- nuevo respecto a ese inventario: `Coautorías/VueltaCompleta_Latin_4.26.21_LuisGuinea.CarlaMerchant.AngelElizalde.PaolaZozaya.mp3`
- nuevo respecto a ese inventario: `Covers/Segundo Piso - Me Llamas.mp3`
- nuevo respecto a ese inventario: `Jingles/Bachoco_2019.mp3`
- nuevo respecto a ese inventario: `Jingles/Bardal W 50 Fusión_2019.mp3`
- nuevo respecto a ese inventario: `Jingles/MercadoLibre_2019.mp3`
- nuevo respecto a ese inventario: `Productor/Abe Rapa/1 Intro MASTER.mp3`
- nuevo respecto a ese inventario: `Productor/Abe Rapa/2 Puerta MASTER.mp3`
- nuevo respecto a ese inventario: `Productor/Abe Rapa/3 Luces MASTER.mp3`
- nuevo respecto a ese inventario: `Productor/Abe Rapa/4 Yeah MASTER.mp3`
- nuevo respecto a ese inventario: `Productor/Abe Rapa/5 No Hay Mas MASTER.mp3`
- nuevo respecto a ese inventario: `Productor/Abe Rapa/6 No Hay Mas (Stripped) MASTER.mp3`
- nuevo respecto a ese inventario: `Productor/Abe Rapa/Abe_BestofMe2024.jpg`
- nuevo respecto a ese inventario: `Productor/Alex Heredia/LANDR-DI QUE SI FULL MIX-Balanced-Medium.wav`
- nuevo respecto a ese inventario: `Productor/Ana Guinea/Te Esperé (Master).mp3`
- nuevo respecto a ese inventario: `Productor/Donovan Lavoignet/Luis Guinea - Dime - PabliniD Mix2.0.wav`
- nuevo respecto a ese inventario: `Productor/Mandala Love/A Puro Dolor - Portada.jpg`
- nuevo respecto a ese inventario: `Productor/Mandala Love/La Factoria - Medley (portada).jpg`
- nuevo respecto a ese inventario: `Productor/Mandala Love/MEDLEY A PURO DOLOR FINAL 1644.wav`
- nuevo respecto a ese inventario: `Productor/Mandala Love/MEDLEY LA FACTORIA.mp3`
- nuevo respecto a ese inventario: `Productor/Mandala Love/Medley Cumbia Sabrosa - Mandala Love.wav`
- nuevo respecto a ese inventario: `Productor/Mandala Love/Medley Cumbia Sabrosa - Portada.jpg`
- nuevo respecto a ese inventario: `Productor/Si Estás de Paso (masterizada).mp3`
- nuevo respecto a ese inventario: `Spotify/Alexander Acha - Sin Mirar Atrás.mp3`
- nuevo respecto a ese inventario: `Spotify/Allan Perz - Si Estás De Paso.mp3`
- nuevo respecto a ese inventario: `Spotify/Ana Guinea - En Libertad - Cover.mp3`
- nuevo respecto a ese inventario: `Spotify/Ana Guinea - Shallow - Cover.mp3`
- nuevo respecto a ese inventario: `Spotify/Ana Guinea - Te Esperé - Cover.mp3`
- nuevo respecto a ese inventario: `Spotify/Ana Guinea - Volver a Verte.mp3`
- nuevo respecto a ese inventario: `Spotify/Edson Corona, Charlie B - Súper Héroe.mp3`
- nuevo respecto a ese inventario: `Spotify/Isabella Macías - A Escondidas.mp3`
- nuevo respecto a ese inventario: `Spotify/Isabella Macías - A Million Dreams - Acoustic Cover.mp3`
- nuevo respecto a ese inventario: `Spotify/Isabella Macías - El Ganador.mp3`
- nuevo respecto a ese inventario: `Spotify/Isabella Macías - Toxic.mp3`
- nuevo respecto a ese inventario: `Spotify/Isabella Macías - Tóxica.mp3`
- nuevo respecto a ese inventario: `Spotify/Louisiana - Quién Soy - Acústica.mp3`
- nuevo respecto a ese inventario: `Spotify/Luis Guinea - Hace Tanto Tiempo.mp3`
- nuevo respecto a ese inventario: `Spotify/Luis Guinea - How Deep Is Your Love.mp3`
- nuevo respecto a ese inventario: `Spotify/Luis Guinea - Jesus, Set Me Free.mp3`
- nuevo respecto a ese inventario: `Spotify/Luis Guinea, Salo, Efra Ardila - Agua de Mar.mp3`
- nuevo respecto a ese inventario: `Spotify/Renata Isabel, Luis Guinea - ¿Por Qué Lloras.mp3`
- nuevo respecto a ese inventario: `Spotify/Rogelio Edel - 12 Meses.mp3`
- nuevo respecto a ese inventario: `Spotify/Rogelio Edel - Allá.mp3`
- nuevo respecto a ese inventario: `Spotify/Rogelio Edel - Anoche Me Enamoré.mp3`
- nuevo respecto a ese inventario: `Spotify/Rogelio Edel - Imagina.mp3`
- nuevo respecto a ese inventario: `Spotify/Rogelio Edel - In My Life.mp3`
- nuevo respecto a ese inventario: `Spotify/Rogelio Edel - Sunday Morning.mp3`
- nuevo respecto a ese inventario: `Spotify/Segundo Piso - Alguien Como Yo.mp3`
- nuevo respecto a ese inventario: `Spotify/Tufic, Luis Guinea - 'el beso'.mp3`
- nuevo respecto a ese inventario: `Spotify/Valeria Ferro - Llegue Muy Tarde.mp3`
- nuevo respecto a ese inventario: `_MASTERS y COVER ARTS OFICIALES-20261019T225214Z-1-001.zip`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art 1000 Días.jpg`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art Cómo Decirte.jpeg`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art En El Momento Justo.jpg`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art Solo Esta Noche.jpg`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art Tonto Enamorado (Warm).jpeg`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado - 1000 Días.wav`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado - En El Momento Justo.wav`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado - Solo Esta Noche.wav`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado - Tonto Enamorado.wav`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado y Luis Guinea - Cómo Decirte.wav`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Allí Estás (Claudia y Carlos) - Pablo Delgado y Luis Guinea (SPOTIFY).wav`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Allí Estás (Claudia y Carlos).jpg`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art El Sembrador (Familia y Chucho).jpg`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Gracias Por Todo (Nietos y Tita).jpg`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Hasta el Final de mis Días (Coté y Javier).jpg`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Jinee Jinee (Friends and Jinee).jpg`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Juntos Somos Imparables (Sofi y Tony).jpg`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL El Sembrador (Familia y Chucho) - Luis Guinea (SPOTIFY).wav`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Gracias Por Todo (Nietos y Tita) - Pablo Delgado y Luis Guinea (SPOTIFY).wav`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Hasta el Final de mis Días (Coté y Javier) - Luis Guinea (SPOTIFY).wav`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Jinee Jinee (Friends and Jinee) - Pablo Delgado y Luis Guinea (SPOTIFY).wav`
- nuevo respecto a ese inventario: `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Juntos Somos Imparables (Sofi y Tony) - Luis Guinea (SPOTIFY).wav`

## Correspondencias nuevas

Respecto a `audio_links_onepage.json` (vinculador automático previo), estos archivos quedan ahora vinculados por registros existentes (decisión humana o manifiesto de previews):

- `Cantautor/Agua de Mar (Master).mp3` → agua-de-mar--luis-guinea--2021 (revisión #16; antes: no inventariado)
- `Cantautor/Antes de Irme (Mariachi).mp3` → antes-de-irme--luis-guinea--2023 (revisión #17; antes: unmatched)
- `Cantautor/Antes de Irme_Master.mp3` → antes-de-irme--luis-guinea--2023 (revisión #18; antes: no inventariado)
- `Cantautor/Antes de irme (final).m4a` → antes-de-irme--luis-guinea--2023 (revisión #18; antes: unmatched)
- `Cantautor/Así habla el amor.m4a` → asi-habla-el-amor--luis-guinea (revisión #19; antes: unmatched)
- `Cantautor/Bendito Cacao - Luis Guinea - Master 1.1.mp3` → bendito-cacao--karla-bravo--2022 (revisión #20; antes: unmatched)
- `Cantautor/De Cabeza - Luis Guinea.mp3` → de-cabeza--luis-guinea--2020 (revisión #21; antes: unmatched)
- `Cantautor/El Feo (Master).mp3` → el-feo--luis-guinea (revisión #22; antes: unmatched)
- `Cantautor/ElBeso_Tufic_LuisGuinea_Master.mp3` → el-beso--tufic (revisión #23; antes: unmatched)
- `Cantautor/Hasta Que Lleguemos Al Mar - Luis Guinea.mp3` → hasta-que-lleguemos-al-mar--luis-guinea--2024 (revisión #25; antes: unmatched)
- `Cantautor/Inenarrable (Qué Suerte) - PianoVoz.mp3` → inenarrable-que-suerte-piano-voz--luis-guinea (revisión #26; antes: unmatched)
- `Cantautor/La Martiniana_Master_V1.mp3` → la-martiniana--luis-guinea--2025 (revisión #28; antes: unmatched)
- `Cantautor/Ojos Marrones_MocteMaster 1.0.mp3` → ojos-marrones-cover--luis-guinea (revisión #30; antes: unmatched)
- `Cantautor/Promesas Decepciones (Master).mp3` → promesas-decepciones-cover--luis-guinea (revisión #31; antes: unmatched)
- `Coautorías/AGUA DE MAR_SALO x EFRA x LUISG_MstrbyPach 1 [4824].wav` → agua-de-mar--luis-guinea--2021 (revisión #16; antes: no inventariado)
- `Coautorías/DimeSeñorita_Latin_4.26.21_LuisGuinea.CarlaCalderon.EfrainArdila.BradonOrr.mp3` → dime-senorita--carla-calderon (revisión #74; antes: no inventariado)
- `Coautorías/Hagamos Un Trío.mp3` → hagamos-un-trio--luis-guinea (revisión #73; antes: no inventariado)
- `Coautorías/It Feels Like Falling In Love_1.mp3` → it-feels-like-falling-in-love--anne-noor (revisión #44; antes: unmatched)
- `Coautorías/Peligro_LUIS_CARLA_NINA_SALVADOR.mp3` → peligro--nina-jori (revisión #45; antes: unmatched)
- `Coautorías/VueltaCompleta_Latin_4.26.21_LuisGuinea.CarlaMerchant.AngelElizalde.PaolaZozaya.mp3` → vuelta-completa--luis-guinea (revisión #75; antes: no inventariado)
- `Covers/Segundo Piso - Me Llamas.mp3` → me-llamas-version-acustica--segundo-piso--2017 (revisión —; antes: no inventariado)
- `Instrumentales/Diamonds (Mastered).m4a` → diamonds-cover-instrumental--luis-guinea (revisión #46; antes: unmatched)
- `Instrumentales/One Last Time vs Rather Be vs Outside vs Summer.m4a` → one-last-time-vs-rather-be-vs-outside-vs-summer--luis-guinea (revisión #47; antes: unmatched)
- `Instrumentales/Prometheus.mp3` → prometheus--luis-guinea (revisión #48; antes: unmatched)
- `Instrumentales/She Wolf (Mastered).m4a` → she-wolf-cover-instrumental--luis-guinea (revisión #49; antes: unmatched)
- `Instrumentales/Singularidad del Genio_Master.mp3` → singularidad-del-genio--luis-guinea (revisión #50; antes: unmatched)
- `Productor/Abe Rapa/1 Intro MASTER.mp3` → yeah-intro--abe-rapa--2024 (revisión #85; antes: no inventariado)
- `Productor/Abe Rapa/2 Puerta MASTER.mp3` → puerta--abe-rapa--2024 (revisión #86; antes: no inventariado)
- `Productor/Abe Rapa/3 Luces MASTER.mp3` → luces-de-ayer--abe-rapa--2024 (revisión #87; antes: no inventariado)
- `Productor/Abe Rapa/4 Yeah MASTER.mp3` → best-of-me--abe-rapa--2024 (revisión #88; antes: no inventariado)
- `Productor/Abe Rapa/5 No Hay Mas MASTER.mp3` → no-hay-mas--abe-rapa--2024 (revisión #89; antes: no inventariado)
- `Productor/Abe Rapa/6 No Hay Mas (Stripped) MASTER.mp3` → no-hay-mas-stripped--abe-rapa (revisión #90; antes: no inventariado)
- `Productor/Alex Heredia/LANDR-DI QUE SI FULL MIX-Balanced-Medium.wav` → di-que-si--alex-heredia (revisión #91; antes: no inventariado)
- `Productor/Ana Guinea/Contigo Aprendi_Master.mp3` → contigo-aprendi-cover--ana-guinea--2020 (revisión #43; antes: unmatched)
- `Productor/Ana Guinea/Te Esperé (Master).mp3` → te-espere-cover--ana-guinea--2020 (revisión #71; antes: no inventariado)
- `Productor/Daniela Gomez/Alacran (Master).mp3` → alacran--daniela-gomez (revisión #51; antes: unmatched)
- `Productor/Donovan Lavoignet/Luis Guinea - Dime - PabliniD Mix2.0.wav` → dime--donovan-lavoignet (revisión #92; antes: no inventariado)
- `Productor/Pablo Delgado/Jinee Jinee (Jinee and Friends).mp3` → jinne-jinne--canciones-de-puno-y-letra (revisión #52; antes: unmatched)
- `Productor/Pablo Delgado/PDelgado_Cómo Decirte_MixV1_.mp3` → como-decirte--luis-guinea--2022 (revisión #35; antes: unmatched)
- `Productor/Rogelio Edel/Dame Más De Ti_roughmix.mp3` → dame-mas-de-ti-rough-mix--rogelio-edel (revisión #53; antes: unmatched)
- `Productor/Rogelio Edel/I want u - ROGELIO EDEL.mp3` → i-want-u--rogelio-edel--2025 (revisión #54; antes: unmatched)
- `Productor/Rogelio Edel/In my life_master1_1.mp3` → in-my-life-cover--rogelio-edel--2021 (revisión #42; antes: ambiguous)
- `Productor/Rogelio Edel/Mejor Versión_Master.mp3` → mejor-version--rogelio-edel--2025 (revisión #55; antes: unmatched)
- `Productor/Rogelio Edel/SundayMorning_V10_LaBuenaAhoraSíMasterFinalALV.mp3` → sunday-morning--rogelio-edel--2021 (revisión #41; antes: unmatched)
- `Productor/Rogelio Edel/Te Extraño_Master.mp3` → te-extrano--rogelio-edel--2025 (revisión #56; antes: unmatched)
- `Productor/Rogelio Edel/Te Vi (We Belong Together)_roughmix.mp3` → te-vi-we-belong-together-rough-mix--rogelio-edel (revisión #57; antes: unmatched)
- `Productor/Si Estás de Paso (masterizada).mp3` → si-estas-de-paso--allan-perz--2016 (revisión #59; antes: no inventariado)
- `Spotify/Alexander Acha - Sin Mirar Atrás.mp3` → sin-mirar-atras--alexander-acha--2024 (revisión #58; antes: no inventariado)
- `Spotify/Allan Perz - Si Estás De Paso.mp3` → si-estas-de-paso--allan-perz--2016 (revisión #59; antes: no inventariado)
- `Spotify/Ana Guinea - En Libertad - Cover.mp3` → en-libertad-cover--ana-guinea--2020 (revisión #69; antes: no inventariado)
- `Spotify/Ana Guinea - Shallow - Cover.mp3` → shallow-cover--ana-guinea--2020 (revisión #68; antes: no inventariado)
- `Spotify/Edson Corona, Charlie B - Súper Héroe.mp3` → super-heroe--edson-corona--2017 (revisión #70; antes: no inventariado)
- `Spotify/Isabella Macías - A Escondidas.mp3` → a-escondidas--isabella-macias--2018 (revisión #36; antes: no inventariado)
- `Spotify/Isabella Macías - A Million Dreams - Acoustic Cover.mp3` → a-million-dreams-acoustic-cover--isabella-macias--2018 (revisión #67; antes: no inventariado)
- `Spotify/Isabella Macías - Toxic.mp3` → toxic--isabella-macias--2018 (revisión #65; antes: no inventariado)
- `Spotify/Isabella Macías - Tóxica.mp3` → toxica--isabella-macias--2018 (revisión #64; antes: no inventariado)
- `Spotify/Louisiana - Quién Soy - Acústica.mp3` → quien-soy-acustica--louisiana--2017 (revisión #66; antes: no inventariado)
- `Spotify/Luis Guinea - How Deep Is Your Love.mp3` → how-deep-is-your-love--luis-guinea--2022 (revisión #32; antes: no inventariado)
- `Spotify/Luis Guinea - Jesus, Set Me Free.mp3` → jesus-set-me-free--luis-guinea--2021 (revisión #60; antes: no inventariado)
- `Spotify/Renata Isabel, Luis Guinea - ¿Por Qué Lloras.mp3` → por-que-lloras--renata-isabel--2017 (revisión #61; antes: no inventariado)
- `Spotify/Segundo Piso - Alguien Como Yo.mp3` → alguien-como-yo--segundo-piso--2014 (revisión #62; antes: no inventariado)
- `Spotify/Valeria Ferro - Llegue Muy Tarde.mp3` → llegue-muy-tarde--valeria-ferro--2023 (revisión #63; antes: no inventariado)
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado - 1000 Días.wav` → 1000-dias--pablo-delgado (revisión #76; antes: no inventariado)
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado - En El Momento Justo.wav` → en-el-momento-justo--pablo-delgado (revisión #77; antes: no inventariado)
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado - Solo Esta Noche.wav` → solo-esta-noche--pablo-delgado (revisión #78; antes: no inventariado)
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado - Tonto Enamorado.wav` → tonto-enamorado--pablo-delgado (revisión #79; antes: no inventariado)
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Allí Estás (Claudia y Carlos) - Pablo Delgado y Luis Guinea (SPOTIFY).wav` → ahi-estas--canciones-de-puno-y-letra (revisión #80; antes: no inventariado)
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL El Sembrador (Familia y Chucho) - Luis Guinea (SPOTIFY).wav` → el-sembrador--canciones-de-puno-y-letra (revisión #81; antes: no inventariado)
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Gracias Por Todo (Nietos y Tita) - Pablo Delgado y Luis Guinea (SPOTIFY).wav` → gracias-por-todo--canciones-de-puno-y-letra (revisión #82; antes: no inventariado)
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Hasta el Final de mis Días (Coté y Javier) - Luis Guinea (SPOTIFY).wav` → hasta-el-final-de-mis-dias--canciones-de-puno-y-letra (revisión #83; antes: no inventariado)
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Juntos Somos Imparables (Sofi y Tony) - Luis Guinea (SPOTIFY).wav` → juntos-somos-imparables--canciones-de-puno-y-letra (revisión #84; antes: no inventariado)

Archivo ↔ clasificación humana sin obra de catálogo (por título del encabezado del bloque Cantautor revisado; no establece obra ni créditos):

- `Cantautor/Hasta El Altar.mp3` → revisión #24
- `Cantautor/Junto A Mí.mp3` → revisión #27
- `Cantautor/Me Equivoqué (Regional Mexicano).mp3` → revisión #29

Propuestas por la regla de TAXONOMY.md §12 (título normalizado + duración ±1,0 s), pendientes de confirmación humana:

- `Productor/Mandala Love/Medley Cumbia Sabrosa - Mandala Love.wav` → medley-cumbia-sabrosa--mandala-love--2023 (Δ 0.0 s)
- `Spotify/Luis Guinea, Salo, Efra Ardila - Agua de Mar.mp3` → agua-de-mar--luis-guinea--2021 (Δ 0.064 s)
- `Spotify/Rogelio Edel - Anoche Me Enamoré.mp3` → anoche-me-enamore--rogelio-edel--2021 (Δ 0.029 s)
- `Spotify/Rogelio Edel - Sunday Morning.mp3` → sunday-morning--rogelio-edel--2021 (Δ 0.048 s)
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado y Luis Guinea - Cómo Decirte.wav` → como-decirte--luis-guinea--2022 (Δ 0.0 s)

## Requiere decisión humana

Casos cuya identidad o participación de Luis no está determinada por los registros. No se publican.

- `Cantautor/Hasta El Altar.mp3` — Obra nueva (revisión humana sin obra en catalog_master.json): Sin mapear: catalog_master.json (91 obras) no tiene ninguna entrada con este título. Requiere decisión humana; no se inventa la relación. Reinvestigado: existe un registro fuente en la hoja Local (inédito) pero no en catalog_master.json; darlo de alta exige decisión de modelado (catálogo de inéditos), no tomada.; coincidencia solo de duración (no prueba identidad): como-decirte--luis-guinea--2022 Δ0.487 s
- `Cantautor/Junto A Mí.mp3` — Obra nueva (revisión humana sin obra en catalog_master.json): Sin mapear: catalog_master.json (91 obras) no tiene ninguna entrada con este título. Requiere decisión humana; no se inventa la relación. Reinvestigado: existe un registro fuente en la hoja Local (inédito) pero no en catalog_master.json; darlo de alta exige decisión de modelado (catálogo de inéditos), no tomada.; coincidencia solo de duración (no prueba identidad): despacito--dalex-alvarez--2017 Δ0.266 s
- `Cantautor/Me Equivoqué (Regional Mexicano).mp3` — Obra nueva (revisión humana sin obra en catalog_master.json): Sin mapear: catalog_master.json (91 obras) no tiene ninguna entrada con este título. Requiere decisión humana; no se inventa la relación. Reinvestigado: la hoja Local tiene «Me Equivoqué» (Luis Guinea), no en catalog_master.json; la variante «Regional Mexicano» del encabezado no está demostrada como la misma obra/versión y darlo de alta exige decisión de modelado no tomada.; coincidencia solo de duración (no prueba identidad): el-ganador--isabella-macias--2018 Δ0.407 s
- `Covers/Segundo Piso - Me Llamas.mp3` — Caso ambiguo: coincidencia solo de duración (no prueba identidad): lo-que-queda-de-mi--escala-de-grises--2016 Δ0.338 s, me-llamas-version-acustica--segundo-piso--2017 Δ0.338 s, robarte-un-beso--isabella-macias--2018 Δ0.995 s, si-estas-de-paso--allan-perz--2016 Δ0.338 s, volver-a-verte--luis-guinea--2020 Δ0.327 s
- `Jingles/Bachoco_2019.mp3` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Jingles/Bardal W 50 Fusión_2019.mp3` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Jingles/MercadoLibre_2019.mp3` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Productor/Abe Rapa/Abe_BestofMe2024.jpg` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Productor/Mandala Love/A Puro Dolor - Portada.jpg` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Productor/Mandala Love/La Factoria - Medley (portada).jpg` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Productor/Mandala Love/MEDLEY A PURO DOLOR FINAL 1644.wav` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas; coincidencia solo de duración (no prueba identidad): a-mi-lado-estaras--patty-gleason--2020 Δ0.298 s, a-puro-dolor-medley--mandala-love--2022 Δ0.0 s
- `Productor/Mandala Love/MEDLEY LA FACTORIA.mp3` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Productor/Mandala Love/Medley Cumbia Sabrosa - Mandala Love.wav` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas; correspondencia nueva PROPUESTA por la regla de TAXONOMY.md §12 (título normalizado + duración ±1,0 s) con medley-cumbia-sabrosa--mandala-love--2023 Δ0.0 s; ningún registro la confirma y la participación de Luis no consta: requiere confirmación humana
- `Productor/Mandala Love/Medley Cumbia Sabrosa - Portada.jpg` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Spotify/Ana Guinea - Te Esperé - Cover.mp3` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas; coincidencia solo de duración (no prueba identidad): la-bamba--rogelio-edel--2022 Δ0.569 s, llegue-muy-tarde--valeria-ferro--2023 Δ0.64 s, volver-a-verte--ana-guinea--2022 Δ0.765 s
- `Spotify/Ana Guinea - Volver a Verte.mp3` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Spotify/Isabella Macías - El Ganador.mp3` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas; coincidencia solo de duración (no prueba identidad): fue-en-un-cafe--rogelio-edel--2023 Δ0.168 s, toxic--isabella-macias--2018 Δ0.476 s, toxica--isabella-macias--2018 Δ0.328 s
- `Spotify/Luis Guinea - Hace Tanto Tiempo.mp3` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Spotify/Luis Guinea, Salo, Efra Ardila - Agua de Mar.mp3` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas; correspondencia nueva PROPUESTA por la regla de TAXONOMY.md §12 (título normalizado + duración ±1,0 s) con agua-de-mar--luis-guinea--2021 Δ0.064 s; ningún registro la confirma y la participación de Luis no consta: requiere confirmación humana
- `Spotify/Rogelio Edel - 12 Meses.mp3` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas; coincidencia solo de duración (no prueba identidad): sin-mirar-atras--alexander-acha--2024 Δ0.216 s
- `Spotify/Rogelio Edel - Allá.mp3` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas; coincidencia solo de duración (no prueba identidad): alguien-como-yo--segundo-piso--2014 Δ0.669 s, de-cabeza--luis-guinea--2020 Δ0.677 s, invencible--ana-guinea--2021 Δ0.216 s
- `Spotify/Rogelio Edel - Anoche Me Enamoré.mp3` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas; correspondencia nueva PROPUESTA por la regla de TAXONOMY.md §12 (título normalizado + duración ±1,0 s) con anoche-me-enamore--rogelio-edel--2021 Δ0.029 s; ningún registro la confirma y la participación de Luis no consta: requiere confirmación humana
- `Spotify/Rogelio Edel - Imagina.mp3` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas; coincidencia solo de duración (no prueba identidad): city-of-stars-cover--ana-guinea--2020 Δ0.176 s
- `Spotify/Rogelio Edel - In My Life.mp3` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `Spotify/Rogelio Edel - Sunday Morning.mp3` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas; correspondencia nueva PROPUESTA por la regla de TAXONOMY.md §12 (título normalizado + duración ±1,0 s) con sunday-morning--rogelio-edel--2021 Δ0.048 s; ningún registro la confirma y la participación de Luis no consta: requiere confirmación humana
- `Spotify/Tufic, Luis Guinea - 'el beso'.mp3` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas; coincidencia solo de duración (no prueba identidad): abrazo-imaginario--ricardo-bojalil--2022 Δ0.984 s
- `_MASTERS y COVER ARTS OFICIALES-20261019T225214Z-1-001.zip` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art 1000 Días.jpg` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art Cómo Decirte.jpeg` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art En El Momento Justo.jpg` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art Solo Esta Noche.jpg` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Cover Art Tonto Enamorado (Warm).jpeg` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/Pablo Delgado y Luis Guinea - Cómo Decirte.wav` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas; correspondencia nueva PROPUESTA por la regla de TAXONOMY.md §12 (título normalizado + duración ±1,0 s) con como-decirte--luis-guinea--2022 Δ0.0 s; ningún registro la confirma y la participación de Luis no consta: requiere confirmación humana
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Allí Estás (Claudia y Carlos).jpg` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art El Sembrador (Familia y Chucho).jpg` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Gracias Por Todo (Nietos y Tita).jpg` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Hasta el Final de mis Días (Coté y Javier).jpg` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Jinee Jinee (Friends and Jinee).jpg` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Cover Art Juntos Somos Imparables (Sofi y Tony).jpg` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas
- `_zip_extraido_20261019/_MASTERS y COVER ARTS OFICIALES/PyL Jinee Jinee (Friends and Jinee) - Pablo Delgado y Luis Guinea (SPOTIFY).wav` — Caso ambiguo: sin revisión humana ni vínculo de catálogo: identidad y participación no determinadas

### Identidad resuelta, publicación no autorizada

La obra está identificada por decisión humana o evidencia objetiva, pero no figura en `public_music_selection.json` ni tiene preview autorizado. Publicarla exige una decisión humana de selección y de fuente del preview (la clasificación humana no autoriza publicar audios).

- `Cantautor/Agua de Mar (Master).mp3` → agua-de-mar--luis-guinea--2021 (Ya catalogada)
- `Cantautor/Antes de Irme (Mariachi).mp3` → antes-de-irme--luis-guinea--2023 (Versión de una obra catalogada)
- `Cantautor/Antes de irme (final).m4a` → antes-de-irme--luis-guinea--2023 (Versión de una obra catalogada)
- `Spotify/Allan Perz - Si Estás De Paso.mp3` → si-estas-de-paso--allan-perz--2016 (Ya catalogada)
