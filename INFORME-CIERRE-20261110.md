# Cierre: Formación Musical, navegación continua, reproductor y avisos de reservas (10 nov 2026)

## Publicado

- **Formación Musical:** https://luisguinea.com/formacion/ (con `/piano/`, `/composicion/` y `/produccion-musical/`).
- **GitHub Pages:** ejecución 42874455489 del commit `d9c59cc`, con build y deploy correctos. Las cuatro páginas, `js/soft-nav.js` y las fotos responden 200.
- **Apps Script:** la implementación de la web (`AKfycbxj7SKKv5Pn…`, la misma URL `/exec` de `agenda/index.html`) pasa de la versión 6 (26 oct) a la **versión 7** (10 nov, 19:16). El código del editor coincide byte a byte con `apps-script/Code.gs` del commit `d9c59cc`, verificado por SHA-256. Se ejecuta como lcguinea@gmail.com, con acceso «Cualquiera» y los mismos permisos (`calendar`, `script.send_mail`): no se ha necesitado ninguna autorización nueva.

## Commits (separados, en `main`)

| Commit | Contenido |
|---|---|
| `2d8b473` feat(lessons) | Formación Musical: páginas, generador, textos, fotos, menú, formulario y la propuesta `enquiry.gs` (no desplegada) |
| `acb9fde` feat(nav) | Navegación interna sin recarga (`js/soft-nav.js`) y vistas remontables en `player.js` |
| `3ad38d1` feat(player) | «Gracias Por Todo» fuera de la reproducción automática |
| `d9c59cc` feat(agenda) | Aviso a Luis de cada reserva nueva y corrección del estado `manageEmail` |

Sin archivos temporales, credenciales ni datos privados: la dirección de aviso vive en la propiedad `NOTIFY_EMAIL` del proyecto, no en el repositorio público. Los informes `INFORME-*.md`, la carpeta privada y `local-server.js` siguen sin versionar.

## 1. «Gracias Por Todo»

- Sigue publicada y en el catálogo; suena si se elige a mano o con su enlace `?song=`.
- Nunca se elige automáticamente: ni al empezar una sesión, ni al terminar una vista previa, ni con «Siguiente», ni en una selección filtrada de `/music/` (incluidos un enlace de filtros y «Reproducir selección»).
- Tests: 3 rondas completas de elecciones automáticas, una cola que la contiene y 40 sesiones nuevas, y en ninguna aparece. En producción: `LGPlayer.autoplayable` devuelve falso para ella, y elegida a mano sigue sonando con la navegación continua (deriva 0,01 s, sin eventos).

## 2. Avisos de reservas

**Causa:** Google Calendar no avisa al organizador de los eventos creados en su propio calendario, y el backend solo escribía al visitante. `NOTIFY_EMAIL` ya valía lcguinea@gmail.com, pero solo se usaba para cancelaciones y cambios.

**Solución:** `notifyNewBooking_` se ejecuta dentro del bloqueo, después de crear el evento y guardar la reserva.
- Se envía una sola vez por reserva (`ownerNotified`).
- Las reservas fallidas no avisan, y un fallo del correo no deshace la reserva.
- Reply-To es el visitante, y nunca incluye su enlace privado de gestión.

**Corrección añadida:** la página de confirmación decía que no se había podido enviar el correo con el enlace de gestión aunque sí se enviaba (`manageMailed`, que nadie escribía desde `40513a1`).

**Prueba controlada en producción** (sin terceros): una reserva en https://luisguinea.com/agenda/ con lcguinea@gmail.com, «Prueba aviso (Claude)», online, 30 minutos, el 8 de enero de 2027 a las 22:30.
- **Llegó el aviso** a la bandeja de entrada, a las 18:17 UTC, con el asunto «Nueva reserva: Prueba aviso (Claude) · 2027-01-08 22:30». Incluía nombre, correo, fecha, hora en horario peninsular (Europe/Madrid), modalidad, motivo, el enlace de Google Meet y el enlace del evento en Google Calendar.
- La reserva se canceló al momento con su enlace de gestión. **También llegó el aviso de cancelación**, a las 18:19 UTC.

**Atención:** hay una **reserva real de hoy** (presencial, viernes 13 de noviembre a las 19:00) hecha antes de activar el aviso. No te llegó ningún aviso de ella; está en tu Google Calendar.

**Cancelaciones y cambios:** ya se notificaban a `NOTIFY_EMAIL` (sin cambios).

## 3. QA final

| Comprobación | Resultado |
|---|---|
| Persistencia del audio, local y en producción | Mismo `<audio>` en todas las rutas, sin pausa, recarga ni salto; deriva 0–0,01 s |
| Historial | Atrás y Adelante continuos; restauran la posición |
| Recarga | Recupera la posición exacta (6734 → 6734 px). Se corrigió: antes volvía arriba |
| Formularios | Validación y preselección de Formación; flujo completo de la agenda; reserva y cancelación reales de prueba |
| Móvil (390 px) | Menú, navegación y sin desbordamiento |
| Consola | Sin errores en local ni en producción |
| Safari | Renderizado correcto (comprobación visual). No se automatizó, porque exige activar «Permitir automatización remota» y no he cambiado ajustes del navegador |
| Firefox | No instalado: sin verificar |
| Tests | 226, de los cuales 225 pasan. El fallo es el antiguo `test_every_used_key_exists_and_every_key_is_used`: seis claves `agenda.*` sin usar desde `40513a1`. El workflow de Pages no lo ejecuta y no bloquea |

## Incidencias pendientes

1. Las seis claves `agenda.*` sin usar en `js/strings.js` (el test antiguo). Basta con borrarlas.
2. Firefox y la prueba interactiva en Safari, por hacer a mano.
3. Fotografías: tu autorización de publicar las mejoras visuales cubre los dos retratos con guitarra y el recorte de «Memories». Si quieres créditos o retirar alguno, se cambia en `tools/formacion_content.py`.
4. Caché: durante 10 minutos tras cada despliegue, quien tenga páginas antiguas en caché hará cargas completas (sin errores). Es el comportamiento previsto.
5. Siguen pendientes de tu decisión: tarifas (`COMMERCIAL.published`), testimonios y la activación del envío real del formulario de Formación (`apps-script/proposals/enquiry.gs`).
6. La rama `feat/formacion-musical` apunta al mismo commit que `main`; puedes borrarla.
