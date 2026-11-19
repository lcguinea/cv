# Formación Musical · Iteración 2: dirección de arte y UX (10 nov 2026)

Estado: **en local, en la rama `feat/formacion-musical`, sin commit, push, merge ni despliegue.** Todos los cambios están en el área de preparación (staged) para que los revises con `git diff --cached`.

Vista previa: `PORT=8791 node local-server.js` y abrir `http://127.0.0.1:8791/formacion/`.

Capturas: `/private/tmp/claude-501/-Users-luiscarlos-Documents-Pruebas-interactive-cv/3374dbca-f379-4629-a742-d62556195356/scratchpad/iteracion-2/` (`despues/` y `comparativa/`; en cada par, la izquierda es el antes y la derecha el después). Esa carpeta es temporal: cópiala si quieres conservarla.

---

## 1. Qué ha cambiado, por sección

| Sección | Antes | Después |
|---|---|---|
| Hero | Lede de 3 frases, retrato a 4/12 columnas | Tu lede exacto, foto a 7/12 columnas, «Explorar las clases» + «Solicitar información». En móvil, titular, botones y foto caben en el primer pantallazo (la foto empieza a 453 px; el área útil es de 783 px) |
| ¿Qué te gustaría conseguir? | Lista de 6 frases | Índice asimétrico de 5 objetivos: piano como entrada grande con un teclado dibujado en CSS (tres octavas, teclas negras en su posición real), y cada objetivo con un detalle musical en mono (`Estrofa · Estribillo · Puente`, `ii · V · I`…) |
| Áreas | 5 filas de 3 columnas de texto | Bloques alternos de imagen y texto con escalas distintas: nombre, una frase, tres competencias y un enlace. El detalle de Armonía y Carrera queda en «Ver contenidos» (desplegable) |
| Método | 4 principios con párrafo | Tus 3 principios sobre banda Olive, en escalera descendente |
| Sobre mí | 2 párrafos y 7 credenciales | Segunda fotografía, una frase personal y 3 hechos (formación, trayectoria, docencia y presente); enlaces a música, CV e historia |
| Modalidades | 4 modalidades y una tabla de 5 condiciones | Tus 3 modalidades, con tu texto, y una línea de condiciones en mono |
| Preguntas | 8 | 5, con respuestas de una o dos frases |
| Consulta | Radios, 3 pasos, bloques de ayuda | Área, nivel, modalidad, nombre, correo y mensaje; enlace secundario a la agenda |
| Subpáginas | Programa en columnas abiertas | Foto o composición en el hero, «Para quién» breve, programa en desplegables (el primer nivel abierto), un enlace a tu música filtrada (`?credit=producer`, `composer`, `artist`) y 3 preguntas |

**Texto visible al cargar el hub:** de 1.383 a 600 palabras (**−57 %**). Supera el 30–40 % que pediste: no se ha perdido ningún contenido pedagógico, porque las listas de Armonía y Carrera siguen en desplegables y los programas completos están en las subpáginas (lo comprueba un test). Si prefieres quedarte en el −40 %, la forma más natural de recuperar texto es abrir por defecto los desplegables de Armonía y Carrera.

**Superficies del hub:** Paper, Sand, Paper, Olive, Paper, Sand, Paper e Ink. Nunca hay dos iguales seguidas. En modo oscuro, Olive conserva su superficie (BRAND.md §8).

**Reproductor fijo:** mide 61 px en móvil y 72 px en escritorio. Ya existía un margen inferior en el `body`; he añadido `scroll-padding-bottom` en estas páginas para que el navegador no deje un campo enfocado del formulario debajo de la barra. El motor del reproductor no se ha tocado.

## 2. Inventario de fotografías

| Uso | Archivo publicado | Origen | Categoría | Estado |
|---|---|---|---|---|
| Hero del hub | `assets/images/profile.webp` (ya publicado) | `profile_pic.png` | Retrato, en estudio | Autorizado en CV_MASTER |
| Piano (hub y subpágina) | `assets/images/learn/piano.webp`, 640×360, 15 KB | Recorte sin texto de la portada «Memories of a Broken Heart» (carpeta privada) | Piano e interpretación | **Confirmar:** obra no publicada en el catálogo y autor de la foto desconocido. Resolución baja |
| Producción (hub y subpágina) | `assets/images/learn/estudio.webp`, 980×430, 59 KB | Recorte de `cover.png` (Jazztone Studios) | Estudio y producción | Autorizado. El pie dice «donde trabajo como productor», **sin decir que las clases se den allí** |
| Carrera artística | `assets/images/learn/guitarra.webp`, 800×999, 33 KB | `One Page Luis Guinea/assets/hero.jpg` | Retrato con instrumento | **Confirmar autorización:** no figura en CV_MASTER, aunque ya se usó en la One Page anterior |
| Sobre mí | `assets/images/learn/artista.webp`, 1000×1250, 73 KB | `One Page Luis Guinea/assets/ww.jpg` (Fujifilm X-T5, 8 mar 2024) | Retrato documental | **Confirmar autorización y crédito del fotógrafo** |
| Composición | Composición tipográfica (pauta + «Estrofa · Estribillo · Puente») | — | Placeholder | Marcado con `data-photo-pending` |
| Armonía | Composición tipográfica («ii · V · I», `Dm7 G7 Cmaj7`) | — | Placeholder | Marcado con `data-photo-pending` |

Todas se muestran en blanco y negro mediante CSS. Los originales no se han modificado. No he usado nada de `~/Downloads`, que incluye imágenes generadas con IA, ni he generado imágenes. No hay ninguna foto de dirección musical o colaboraciones: las portadas de Mandala LOVE son gráficas.

## 3. Fotografías que todavía necesito (por prioridad)

1. **Piano en buena resolución** (manos y teclado, o tú tocando; ≥ 2000 px): sustituye a la portada de «Memories». Es la de mayor impacto.
2. **Composición:** cuaderno, letra a mano, partitura o tú escribiendo al piano o la guitarra. Sustituye a la composición tipográfica.
3. **Armonía:** teclado con material de análisis (cifrados, pizarra o partitura anotada).
4. **Dirección musical en directo** (Mandala Love u otro escenario): reforzaría Carrera y Sobre mí con evidencia real.
5. **Sesión de producción con pantalla del DAW** (de cerca, sin datos de clientes): una segunda imagen de producción distinta del estudio vacío.
6. Confirmación por escrito de que puedes publicar `hero.jpg`, `ww.jpg` y el fragmento de «Memories», y el crédito de cada fotógrafo.

## 4. Formulario: investigación y propuesta de integración

**Infraestructura actual:** la agenda usa una web app de Google Apps Script que se ejecuta con tu cuenta, ya tiene permiso para enviar correo (`script.send_mail`), es gratuita y recibe POST simples sin preflight. No hace falta ningún servicio nuevo.

**Propuesta (preparada, NO desplegada):** `apps-script/proposals/enquiry.gs` añade la operación `enquiry` sin modificar `Code.gs`, reutilizando su validación. Para cada consulta:
- Valida de forma estricta tipos, longitudes y valores permitidos, y rechaza caracteres de control y bidireccionales.
- Usa una trampa antispam (campo oculto): si se rellena, responde «enviado» sin enviar nada.
- Limita a 2 envíos por correo y hora, y a 20 envíos por hora en total.
- Envía **un único correo a ti**, con el visitante en Reply-To. **Nunca escribe al visitante**, así que nadie puede usar tu cuenta para enviar correo a terceros.
- No guarda nada: el correo es el único registro.

Pruebas: 9 escenarios con servicios de Google simulados (`tests/support/enquiry_scenarios.js`), todos superados.

**Lado web (`js/learn.js`):**
- **Con endpoint:** envía, muestra «Enviando…», confirma y limpia el formulario. Si el envío falla, conserva los datos y ofrece el correo con el mensaje listo para copiar. Ambos caminos están probados en Chrome con `fetch` simulado.
- **Sin endpoint (situación actual):** mantiene el `mailto:`, ahora con el campo de correo obligatorio. Lo único que cambia es la etiqueta del botón: «Preparar el correo».

**Para activarlo** (tú, tras aprobarlo; los pasos completos están en la cabecera del archivo):
1. Copia `enquiry.gs` al proyecto de Apps Script.
2. Añade una línea en `doPost` de `Code.gs`.
3. Publica una nueva versión de la web app (la URL `/exec` no cambia).
4. Pon esa URL en `ENQUIRY_ENDPOINT` de `tools/formacion_content.py` y regenera.

Aviso legal: el formulario incluye «Uso tus datos solo para responder a esta consulta». Con el envío real activo convendría enlazar una política de privacidad breve, que la web no tiene.

## 5. Condiciones comerciales (preparadas, no publicadas)

`COMMERCIAL` en `tools/formacion_content.py` contiene tus valores provisionales con `"published": False`:
- Piano: 40 €/h; armonía, composición y producción: 45 €/h; mentorías: 50 €/h.
- Orientación inicial de 15 minutos sin coste.
- Sesiones de 60 minutos.
- Cancelaciones con 24 horas de antelación.

Mientras la marca siga en `False`, el generador no publica nada de esto, y los tests fallan si aparece «€», «sin coste», «15 minutos» o «24 horas». Al aprobarlo, se cambia a `True` (se muestra una fila de tarifas en Modalidades) y se actualizan los textos de condiciones y el test. No hay testimonios ni edad mínima.

## 6. Pruebas técnicas

- `build_site.py`: **artefacto válido**, 421 archivos y sin referencias rotas. `build_share_pages.js --check` y el contrato del catálogo: OK. `build_formacion.py --check`: al día.
- Tests: **216, de los cuales 215 pasan.** El único fallo es el previo de las seis claves `agenda.*` sin usar, anterior a esta rama (ver el primer informe).
- `tests/test_formacion.py` (20 tests): texto visible ≤ 970 palabras, estructura (5 objetivos, 5 áreas con 3 competencias, 3 principios, 3 modalidades, 5 preguntas), detalle conservado en desplegables y subpáginas, fotos con dimensiones, `alt`, carga diferida, menos de 250 KB y presentes en la lista de publicación, condiciones sin publicar, campos del formulario y modo de envío, escenarios del backend, y que la propuesta no se publica. También siguen los tests de SEO, idioma y barreras editoriales.
- En Chrome: escritorio a 1440 px, tablet a 820 px y móvil a 390 px sin desplazamiento horizontal; modo oscuro; validación con foco y `aria-invalid` (área, nombre y correo); envío correcto y fallido con `fetch` simulado. Los desplegables son `<details>` nativos, que funcionan con teclado, y tienen foco visible. Con movimiento reducido se desactivan las transiciones.
- Sin verificar: lectores de pantalla reales, Safari y Firefox, Lighthouse y un recorrido completo con teclado.

## 7. Archivos

- Nuevos: `assets/images/learn/{piano,estudio,guitarra,artista}.webp`, `apps-script/proposals/enquiry.gs` y `tests/support/enquiry_scenarios.js`.
- Modificados en esta iteración: `tools/formacion_content.py` (textos, fotos, condiciones y endpoint), `tools/build_formacion.py` (plantillas), `js/learn.js`, el bloque `learn-` de `css/styles.css`, la lista de publicación en `tools/build_site.py` y dos tests.
- Regenerados: `formacion/**/index.html` y `js/learn-strings.js`.
- Sin cambios: `apps-script/Code.gs`, `js/agenda.js`, `js/player.js` y el resto de páginas.
