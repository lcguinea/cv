# Formación Musical en luisguinea.com · Informe de misión (10 nov 2026)

Estado: **implementado en la rama local `feat/formacion-musical`, sin commit, sin push y sin desplegar.** Cada push a `main` publica en producción (`.github/workflows/pages.yml`), así que no se ha hecho ninguno.

Vista previa local: `PORT=8791 node local-server.js` y abrir `http://127.0.0.1:8791/formacion/`.

---

## 1. Auditoría breve de la web

**Tecnología.** HTML estático, CSS único (`css/styles.css`) y JavaScript sin framework ni dependencias. Bilingüe EN/ES en la misma URL (`js/strings.js` + `js/i18n.js`). Publicación por GitHub Pages desde una lista blanca (`tools/build_site.py`) con validación de referencias. Reproductor global persistente entre páginas. 196 tests de la biblioteca estándar.

**Lenguaje visual (BRAND.md).** «Editorial intelligence»: Instrument Serif para titulares, Inter para texto, IBM Plex Mono para rótulos. Paper `#F2EFE8`, Ink `#111`, un único acento terracota `#C85A32` reservado a estados y detalles, bandas Sand y Olive que nunca son contiguas, filetes finos y sin tarjetas redondeadas. Fotografía real en blanco y negro.

**Agenda (`/agenda/`).** Reservas propias sobre Apps Script + Google Calendar: online o presencial, de 30 a 180 minutos, con campos libres de motivo (150 caracteres) y notas. Ya resuelve «hablar antes de empezar», así que **no se ha creado ningún sistema de reservas nuevo ni se ha tocado el existente**.

**Problemas detectados**
- **SEO en español:** todas las páginas sirven inglés en el HTML y cambian a español con JavaScript. Google renderiza con navegador en inglés, así que una búsqueda como «clases de piano Valencia» no encontraría texto en español. La nueva sección se sirve en español (ver §4).
- **Choque de etiquetas:** en español, el menú ya usa «Formación» para la formación académica. La nueva entrada se llama **«Clases»** (EN «Lessons») para no tener dos «Formación».
- **Test roto previo:** `test_every_used_key_exists_and_every_key_is_used` ya fallaba antes de este trabajo por seis claves `agenda.*` sin usar (del commit `40513a1`). No lo he tocado porque es ajeno a la misión.
- **Sin fotografía docente:** solo hay retrato (`profile.webp`) y la foto de Jazztone Studios. No he usado la del estudio en la sección, porque daría a entender que las clases se imparten allí.

## 2. Inventario de los anuncios

| Anuncio | Precio | Contenido aprovechable | Problemas |
|---|---|---|---|
| TCP · Piano («Maestría en Piano: De Principiante a Virtuoso») | 18 €/h, 1.ª clase gratis | Técnica, lectura, repertorio clásico y contemporáneo, teoría aplicada, improvisación, acompañamiento | Título hiperbólico; menciona «13 años» y premios sin nombrar; ninguna reseña habla de piano |
| TCP · Producción y mezcla «In The Box» | 20 €/h, 1.ª clase gratis | Grabación, edición, mezcla y máster en el DAW del alumno (Logic, Pro Tools, Ableton, Cubase) | Cubase no figura en CV_MASTER |
| Apprentus · «Desde el papel al estudio» | desde 30 €/h | Composición, producción y lanzamiento | Promete un «curso completo» |
| Apprentus · Autogestión artística | desde 23 €/h | 8 módulos: marca, marketing, audiencia, giras, finanzas, networking | Promete 16 videolecciones y una comunidad online |
| Apprentus · Producción musical | 23 €/h | 8 módulos, de la idea a la masterización | Promete vídeos y sesiones de preguntas en directo |
| Apprentus · Composición de canciones | desde 23 €/h | 6 módulos: estructura, melodía, géneros, arreglo | Igual que los anteriores |

**Perfil común.** Apprentus: profesor desde julio de 2023, en casa del profesor y online, 60 minutos. TCP: «4 años dando clase», niños, adolescentes y adultos.

**Testimonios.** Hay 6 en TCP (todos de 5 estrellas y fechados en julio de 2024) y 1 sin texto visible en Apprentus. Firman Pablo Delgado, Rogelio Edel, Tufic, Andrea Perez, Sofía López y Lucas Martínez.

**Contenido obsoleto, incoherente o arriesgado (para corregir en los anuncios):**
1. **Privacidad:** Apprentus publica una calle concreta («Carrer de Joaquim Ballester»).
2. **Obsoleto:** Apprentus dice «máster en curso» en Berklee, pero lo terminaste en julio de 2024.
3. **Incoherente:** «más de 13 años» frente a «10+ years» en CV_MASTER (2015 hasta hoy).
4. **No verificable en CV_MASTER** (no lo he publicado): «galardonado en festivales», «único compositor latinoamericano en el Sync Camp de Polonia», «Top 10 global de Berklee», certificación Pro Tools 2020, nota media de 9,7, Palau de les Arts y Auditorio Luis Elizondo.
5. **Oferta que probablemente no existe:** videolecciones, comunidad online y sesiones de preguntas en directo en los cuatro «cursos» de Apprentus.
6. **Testimonios:** Pablo Delgado, Rogelio Edel y Tufic aparecen como artistas en tu catálogo. Publicarlos en tu web como reseñas de alumnos sin indicarlo restaría credibilidad. Además, los seis tienen la misma fecha y ninguno habla de piano.

## 3. Arquitectura final

He validado las seis áreas propuestas y las he simplificado a **cinco áreas más la mentoría como formato**: una mentoría puede tratar de cualquier área, así que encaja mejor como modalidad que como asignatura.

```
/formacion/                      Hub: por dónde empezar · 5 áreas · método · profesor · modalidades
                                 y condiciones · preguntas · consulta
/formacion/piano/                Subpágina (búsqueda local fuerte y contenido propio por niveles)
/formacion/composicion/          Subpágina (composición y songwriting)
/formacion/produccion-musical/   Subpágina (DAW, grabación, mezcla)
/formacion/#armonia              En el hub: poca búsqueda propia, se combina con piano y composición
/formacion/#carrera              En el hub: carrera artística y negocio musical
/formacion/#mentorias            En el hub, dentro de modalidades
```

Armonía y Carrera artística no tienen página propia para no crear páginas finas. Si generan demanda, se convierten en subpágina añadiendo una entrada en `tools/formacion_content.py`.

**Navegación.** Nueva entrada «Clases / Lessons» en el menú de las cinco páginas existentes, tras Música; enlace en el pie; fila «Clases de música» en Contacto de la portada; migas en las subpáginas y enlaces cruzados entre áreas. Sitemap actualizado.

## 4. Diseño y posicionamiento

- **Posicionamiento:** «Aprende música haciendo música.» La diferencia es tocar, componer, producir y conocer la industria por dentro. Se demuestra con hechos verificados en CV_MASTER, no con adjetivos.
- **Evidencia en lugar de testimonios:** la sección del profesor enlaza a la música, la historia y el CV («Show, don't claim», BRAND.md §33).
- **Recorrido de conversión:** «¿Qué te gustaría conseguir?» lleva de seis situaciones reales al área adecuada. Después, áreas (qué aprendes, para quién, lo que consigues), método, profesor, condiciones y consulta.
- **Consulta sin backend:** un formulario con área, nivel, formato, para quién, objetivo y nombre compone un correo a lguinea@berklee.edu en el programa del visitante. Si no se abre, ofrece el mensaje para copiar. La web no guarda nada, no hay servicios de pago y no hay cobros. La alternativa es reservar una conversación en `/agenda/`, sin cambios en la agenda.
- **Idioma:** las páginas se sirven en español (`<html lang="es" data-lang-default="es">`). Quien llega desde una búsqueda, Google incluido, lee español; quien ya navega la web en inglés en esa pestaña, o eligió EN, sigue en inglés. El cambio es opt-in en `js/i18n.js` y el resto de páginas se comporta como antes.
- **Visual:** reutiliza tokens, tipografías y filetes; alterna Paper y Sand (nunca contiguas) y usa Ink en la consulta, como Contacto (Paper en modo oscuro). El acento terracota solo aparece en estados, el hover y la palabra destacada del titular. No hay imágenes nuevas.
- **SEO:** título y descripción propios por página (≤ 160 caracteres), un h1, jerarquía sin saltos, URLs limpias, canonical, Open Graph con `es_ES` y JSON-LD `Service` (proveedor `#person`, área Valencia, idiomas es/en) más `BreadcrumbList` en las subpáginas. No incluye precios, dirección ni `LocalBusiness`.

## 5. Página funcional

Archivos nuevos: `formacion/**/index.html` (generados), `js/learn.js`, `js/learn-strings.js` (generado), `tools/formacion_content.py` (textos), `tools/build_formacion.py` (generador con `--check`) y `tests/test_formacion.py`.
Archivos modificados: menú y pie de `index.html`, `cv.html`, `sobre-mi.html`, `music/index.html` y `agenda/index.html`; además `js/strings.js` (2 claves), `js/i18n.js` (idioma por defecto opt-in), `css/styles.css` (bloque `learn-` añadido al final), `sitemap.xml`, `tools/build_site.py` (lista blanca) y dos tests existentes, adaptados al menú nuevo.

## 6. Textos definitivos

Todos los textos, en ES y EN, están en **`tools/formacion_content.py`**, que es la única fuente. Reglas aplicadas: hechos solo de CV_MASTER.md, sin rayas, sin promesas de éxito y sin lenguaje de gurú. El máster se presenta como «Global Entertainment and Music Business», nunca como interpretación, jazz o pedagogía.

## 7. Propuesta comercial (pendiente de tu aprobación; nada de esto está publicado)

La web dice hoy: «La tarifa depende del área y del formato. Te la confirmo por escrito antes de la primera clase.»

| Servicio | Recomendación | Motivo |
|---|---|---|
| Piano | **desde 40 €/60 min** | Mantiene tu propuesta y deja margen para niveles avanzados |
| Armonía, composición y producción | **desde 45 €/60 min** | Tu propuesta; aplicación directa de la experiencia profesional |
| Mentoría | **desde 50 €/60 min**; sesión de 90 min a presupuesto | Trabajo previo de escucha y revisión |
| Bono de 4 sesiones al mes | 5–10 % menos que 4 clases sueltas | Compromiso y planificación sin carga operativa |
| Talleres grupales | Presupuesto por encargo | Sin calendario fijo hasta que haya demanda |

Mi recomendación es **«desde X €»**, no tarifa fija: da una referencia sin cerrar casos especiales.

**Riesgo:** tus anuncios cobran hoy 18–30 €/h. Si la web publica 40–50 €, conviene alinear los anuncios, o explicar la diferencia (por ejemplo, plan personalizado y material), antes de publicar, porque un mismo alumno puede ver los dos precios.

## 8. Evidencia visual

Capturas en `/private/tmp/claude-501/-Users-luiscarlos-Documents-Pruebas-interactive-cv/3374dbca-f379-4629-a742-d62556195356/scratchpad/capturas/`: hero en escritorio, áreas y consulta en modo oscuro, subpágina de producción, y móvil a 390 px (hub, programa de piano y preguntas).

## 9. Pruebas y problemas

- `python3 tools/build_site.py`: **artefacto válido**, 417 archivos y sin referencias rotas. `build_share_pages.js --check` y el contrato del catálogo: OK.
- Tests: **209, de los cuales 208 pasan.** El único fallo es el previo de las claves `agenda.*` (ver §1).
- `tests/test_formacion.py` (13 tests): generados al día, español estático igual a STRINGS.es, SEO, JSON-LD, accesibilidad del formulario, enlaces internos, lógica de idioma y **barreras editoriales**. El test falla si aparece €, «gratis», «descuento», «cancelación», la dirección o una de las afirmaciones no verificadas.
- En Chrome: escritorio a 1440 px y móvil a 390 px (iframe) sin desbordamiento horizontal; modo oscuro; cambio de idioma con la cursiva del titular; validación con foco y `aria-invalid`; preselección por `?area=`; correo compuesto en ES y EN. No envié el formulario hacia `mailto:` para no abrir tu programa de correo.
- Corregido durante las pruebas: titular demasiado grande en el primer pantallazo, especificidad del texto «Cómo son las clases», descripciones de más de 160 caracteres y un h2 que faltaba en las subpáginas.
- Sin verificar: lectores de pantalla reales, Safari y Firefox, y Lighthouse.

## 10. Publicación y mantenimiento

**Decisiones que necesito de ti antes de publicar**
1. Tarifas, bono y si se muestran en la web (§7).
2. ¿La primera conversación de orientación en la agenda es sin coste? La web no lo dice.
3. Testimonios: ¿quieres publicar alguno? Haría falta el texto íntegro, permiso de cada persona y, si es colaborador, indicarlo.
4. Edad mínima, duración de las sesiones largas y política de cancelación (hoy no se mencionan).
5. Una fotografía real tocando o dando clase (BRAND.md §13) sustituiría al retrato del hero.
6. Mejora opcional que requiere tu permiso porque toca la agenda: precargar el motivo con `?motivo=` desde las páginas de formación.

**Publicar** (cuando lo autorices): `git add -A && git commit` en `feat/formacion-musical`, revisar y fusionar en `main`. El push a `main` despliega automáticamente.

**Mantener:** edita `tools/formacion_content.py`, ejecuta `python3 tools/build_formacion.py` y luego `python3 -m unittest tests/test_formacion.py`. No edites a mano `formacion/**/index.html` ni `js/learn-strings.js`. Si cambias el menú en `sobre-mi.html`, regenera también: el generador copia de ahí la cabecera, el pie y el reproductor.
