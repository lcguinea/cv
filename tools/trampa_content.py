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
    "assets/images/trampa-og.jpg",
    "assets/images/trampa-guia-portada.webp",
    "assets/images/trampa-guia-metricas.webp",
    "assets/images/trampa-guia-radiografia.webp",
)
