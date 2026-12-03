"""Publication gate of La Trampa del Streaming (/la-trampa-del-streaming/).

The book pages, their stylesheet, script and share image are copied into the public artifact by tools/build_site.py
only while PUBLISHED is True. It stays False until the author approves the production activation checklist
(docs/la-trampa-del-streaming/ACTIVACION.md): a merge to main can never put the funnel online by itself.
tests/test_trampa.py checks that a published build carries a configured backend URL and no draft legal text.
"""

PUBLISHED = False

PAGES = (
    "la-trampa-del-streaming/index.html",
    "la-trampa-del-streaming/guia/index.html",
    "la-trampa-del-streaming/baja/index.html",
    "la-trampa-del-streaming/privacidad/index.html",
)
ASSETS = (
    "css/trampa.css",
    "js/trampa.js",
    "assets/images/trampa-10-metricas-og.jpg",
    "assets/images/trampa-10-metricas-portada-720.webp",
    "assets/images/trampa-10-metricas-portada-1080.webp",
    "assets/images/trampa-10-metricas-pliegos.webp",
    "assets/images/moctezuma-music-logo-negativo.png",
    "fonts/newsreader-300.woff2",
    "fonts/newsreader-400.woff2",
    "fonts/newsreader-600.woff2",
    "fonts/newsreader-300-italic.woff2",
    "fonts/newsreader-400-italic.woff2",
    "fonts/montserrat-500.woff2",
    "fonts/montserrat-700.woff2",
    "fonts/montserrat-800.woff2",
    "fonts/OFL-Newsreader.txt",
    "fonts/OFL-Montserrat.txt",
)
# Site-wide files the book pages also use. tools/build_site.py always publishes them (they are not gated here); the
# loopback pilot server must serve them too, or the pilot shows 404s that production would not have.
SITE_ASSETS_USED = (
    "assets/images/profile.webp",
)

# Image-rights release gate (Mission 009). The landing shows the cover (photograph V9351, session «Calor Latino_Valerie»)
# and two spreads of the A4 edition that contain photographs whose authorship or publication permission is still open
# (16_Final_Editorial_Production/13_Aprobacion/DERECHOS_DE_IMAGEN_PENDIENTES.md: R1 Valerie session, R2 own photos).
# Approval of the design is not approval of the rights. Each entry is removed only when its written permission or
# confirmed authorship is on file; tests/test_trampa.py refuses a published build while this tuple is not empty.
RIGHTS_PENDING = ()
# How each former item was cleared. An item leaves RIGHTS_PENDING only with an entry here naming the decision.
RIGHTS_CLEARANCE = (
    ("R1", "D67", "2026-12-03", "author confirms he holds publication rights for V9312, V9329, V9347, V9351 (cover), V9454; "
     "no contractual attribution requirement known to the author; photographer not named (no credit invented)"),
    ("R2", "D67", "2026-12-03", "author confirms publication rights for P03, P06, P07, P10, P11, P14, P15, P16"),
)
