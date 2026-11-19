# Navegación interna sin recarga: reproducción musical continua (10 nov 2026)

Estado: **en local, en la rama `feat/formacion-musical`, sin commit, push ni despliegue.** Es una mejora arquitectónica independiente de las mejoras visuales de Formación (ver §5 para separarla en su propio commit).

Vista previa: `PORT=8791 node local-server.js` y abrir `http://127.0.0.1:8791/`.

## 1. Arquitectura

**Antes:** el sitio es multipágina. Cada clic cargaba un documento nuevo y destruía el `<audio>`. El motor (`js/player.js`) creaba otro, saltaba al segundo guardado en `sessionStorage` y reanudaba. Medido con un servidor que admite rangos: un corte de 0,14 a 0,31 s en cada cambio de página, en todo el sitio.

**Ahora:** `js/soft-nav.js` es una mejora progresiva y se carga la primera en todas las páginas del sitio.

1. Intercepta solo los clics en enlaces internos elegibles. Descarga la página siguiente y la valida: debe ser HTML del mismo origen, incluir `soft-nav.js` y tener la barra del reproductor.
2. Libera el «ámbito» de la página que se abandona: sus escuchas en `window` y `document`, temporizadores, observadores, escuchas de `matchMedia`, suscripciones a `LGPlayer.on` y peticiones `fetch`. Las peticiones se abortan y sus callbacks ya no se ejecutan, igual que en una descarga tradicional de la página.
3. Actualiza la URL (`pushState`) y la cabecera: título, descripción, `robots`, Open Graph, Twitter, canonical, JSON-LD, `lang` y `data-lang-default`.
4. Sustituye el `<body>` y ejecuta de nuevo, en orden y de forma síncrona, los scripts de esa página. Por eso no hay destello de texto sin traducir. **Nunca vuelve a ejecutar `player.js` ni `music-data.js`**: en el lugar de `player.js` vuelve a montar sus vistas sobre el HTML nuevo.
5. Emite `DOMContentLoaded` y `load` para los scripts que los esperan (`i18n.js`), se desplaza al ancla o arriba, mueve el foco a `<main>` y anuncia el título en una región `role="status"`.
6. Atrás y Adelante (`popstate`) cargan la entrada de la misma forma y restauran la posición de desplazamiento guardada. El historial propio de los filtros de `/music/` se deja a esa página.

**Navegación tradicional, sin intercepción:**
- Navegadores sin `fetch`, `DOMParser` o la API de historial, o con JavaScript desactivado.
- Enlaces externos, `mailto:` y `tel:`, descargas y archivos (mp3, xml, imágenes…).
- `target` distinto de `_self`, `rel="external"`, `data-no-soft`, y clics con modificadores o con otro botón.
- Anclas dentro de la misma página.
- Enlaces compartidos de `/music/` con `?song`, `?q`, `?artist`, `?credit`, `?mood` o `?genre`, y las páginas de vista previa. En una carga completa arrancan lo que enlazan; ese comportamiento se conserva.
- Enlaces de la agenda con `#confirm=` o `#manage=`.
- Páginas fuera de la estructura común (`404.html`).
- Cualquier error al descargar o inicializar la página siguiente, que se resuelve con una carga completa.
- Formularios: no se interceptan nunca.

**Instancia única:** el motor y su `<audio>` se crean una sola vez por documento. La navegación interna mantiene el documento, así que el mismo elemento suena durante toda la visita.

## 2. Archivos

| Archivo | Cambio |
|---|---|
| `js/soft-nav.js` | **Nuevo** (≈ 300 líneas) |
| `js/player.js` | +9 / −1. `on()` devuelve una función de baja y avisa a la capa; las tres vistas (barra, destacados de Inicio y «Sonando mientras eliges» de la agenda) pasan a `mountPlayerViews()`. **El motor de audio no cambia** y funciona igual sin `soft-nav.js` |
| `index.html`, `cv.html`, `sobre-mi.html`, `music/index.html`, `agenda/index.html` | Una etiqueta `<script src="…js/soft-nav.js">` antes de `strings.js` |
| `tools/build_formacion.py` | `soft-nav.js` en la lista de scripts, y regeneración de `formacion/**/index.html` |
| `tools/build_site.py` | `js/soft-nav.js` en la lista de publicación |
| `css/styles.css` | 1 regla: `main[tabindex="-1"]:focus{outline:none}` (foco programático tras navegar) |
| `tests/test_soft_nav.py`, `tests/support/soft_nav_scenarios.js` | **Nuevos** |
| `tests/test_reservas.py`, `tests/test_site_navigation_i18n.py` | Listas esperadas de scripts actualizadas |
| `local-server.js` (misión 03, solo desarrollo, sin versionar) | Admite rangos (`206`) y sirve los tipos de archivo correctos |

**Sin cambios:** `js/agenda.js`, `apps-script/Code.gs`, `js/music-page.js`, `js/site.js`, `js/i18n.js` y `js/learn.js`. Un test comprueba que la agenda y su backend no cambian.

**Revertir:** quitar la etiqueta `<script>` de las páginas (y de `tools/build_formacion.py`) y borrar `js/soft-nav.js`. Los cambios de `player.js` son compatibles hacia atrás.

## 3. Pruebas en Chrome (audio real, servidor con rangos)

Sonda: el elemento `<audio>` del motor se captura una vez y se comprueba en cada paso. Se cuentan sus eventos `pause`, `emptied`, `loadstart`, `seeking` y `abort`, los `<audio>` nuevos creados y si el documento es el mismo (una marca en `window`). La **deriva** es el avance del audio menos el tiempo de reloj transcurrido: 0 significa continuidad exacta.

| Ruta | Deriva | Eventos | `<audio>` nuevos | Barras |
|---|---|---|---|---|
| Inicio → Formación → Piano → Composición → Producción → Formación | 0 a 0,01 s | 0 | 0 | 1 |
| Formación → Música → CV → Sobre mí → Agenda → Inicio | −0,01 a 0,01 s | 0 | 0 | 1 |
| Inicio → Agenda (salir al instante) → Inicio → Atrás → Adelante | −0,01 a 0 s | 0 | 0 | 1 |
| Atrás ×3 y Adelante ×2 (Agenda, Sobre mí, CV) | −0,01 a 0,01 s | 0* | 0 | 1 |
| **Clics de ratón reales**: Inicio → Formación, Formación → Música | 5,89 s de audio en 5,89 s de reloj; 4,52 s en 4,51 s | 0 | 0 | 1 |

\* En una pasada la canción terminó y el motor pasó a la siguiente (su comportamiento normal). Se repitió registrando el título: misma pista y 0 eventos.

**Otras comprobaciones**
- **Idioma y tema** tras navegar: cada clic de ES/EN dispara exactamente un `lg:language` y el titular conserva la cursiva. El tema cambia una vez por clic, con `aria-pressed` correcto, y ambos persisten entre páginas.
- **Duplicación y fugas:** tras cuatro ciclos Música ↔ Formación, el ámbito de cada página mide lo mismo en cada visita (Música: 10 escuchas, 1 observador, 1 `matchMedia` y 2 suscripciones; Formación: 8, 0, 1 y 1).
- **Música:** 76 filas, el reproductor grande sincronizado con el motor y la barra oculta mientras el grande está visible; el play/pausa alterna una sola vez por clic.
- **Formación:** `?area=armonia#consulta` preselecciona el área, llega a la consulta y la validación funciona. Las anclas de la misma página siguen siendo nativas (0 navegaciones internas). `../#background` llega a su sección bajo la cabecera, y Atrás recupera la posición exacta.
- **Agenda** tras navegación interna: horarios reales del backend (34 días), con modalidad, duración, día y hora, el resumen y el bloque de datos visibles, una sola hora marcada y la traducción funcionando. **No se envió ninguna reserva.** Salir mientras carga ya no produce errores.
- **Teclado:** Enter sobre un enlace navega dentro del mismo documento, el foco pasa a `<main>`, se anuncia el título nuevo y el siguiente Tab llega al primer enlace del contenido, con foco visible.
- **Móvil (390 px):** el menú se abre, navega y se cierra; tras tres navegaciones, un doble toque alterna una sola vez; sin desbordamiento.
- **Enlace directo y recarga** de `/formacion/piano/`: correctos (carga tradicional). Un enlace al 404 hace carga completa.
- **Consola:** sin errores en ninguna de las pasadas finales.

**Automáticas:** 224 tests, de los cuales 223 pasan. El único fallo es el previo de las seis claves `agenda.*` sin usar (anterior a esta rama). `tests/test_soft_nav.py` comprueba:
- La integración en las 9 páginas.
- Que el motor se crea una sola vez y que la capa no vuelve a ejecutar `player.js` ni `music-data.js`.
- Que la agenda no cambia.
- 6 escenarios en Node: reglas de enlaces (22 casos), registro y liberación del ámbito, scripts persistentes e inactividad sin las API necesarias.

## 4. Errores encontrados y corregidos durante las pruebas

1. `swapBody` recorría una lista de nodos viva mientras la vaciaba, y la página quedaba vacía. Corregido; además, si falta `<main>` o la barra tras el intercambio, se hace una carga completa.
2. Una respuesta tardía de la agenda pintaba sobre el DOM antiguo, con riesgo de escribir en una agenda nueva. Ahora las peticiones de página se abortan y quedan sin resolver al salir.
3. Se perdía el `#fragmento` al navegar a otra página con ancla, porque `Response.url` no lo incluye. Ahora se conserva.

## 5. Riesgos y limitaciones

- **Sigue habiendo un corte de ~0,2 s en las transiciones que mantienen navegación tradicional:** enlaces compartidos de `/music/`, enlaces de la agenda con token, el 404, la entrada directa, la recarga y la vuelta desde otro sitio. Es el comportamiento de antes.
- **Recarga en una entrada creada por navegación interna:** el navegador no restaura el desplazamiento (`scrollRestoration = 'manual'`) y la página empieza arriba.
- **Scripts nuevos:** deben tolerar ejecutarse más de una vez por documento. Todo lo que registren en `window` o `document` se libera solo. Lo que no se cubre: estado global propio, `requestAnimationFrame` en bucle y promesas que no sean de `fetch`. Para excluir un enlace: `data-no-soft`.
- **Sin probar:** Safari, Firefox, dispositivos móviles reales y lectores de pantalla reales. En Firefox no hace falta `AbortSignal.any`; hay un camino alternativo.
- **Commit separado:** para que esta mejora quede aparte de Formación, se pueden preparar juntos `js/soft-nav.js`, `js/player.js`, los dos tests nuevos, las etiquetas `<script>` de las cinco páginas originales, la línea de `tools/build_site.py`, la regla CSS y los dos tests ajustados. La línea de `tools/build_formacion.py` y las páginas de Formación regeneradas dependen de la rama de Formación.
