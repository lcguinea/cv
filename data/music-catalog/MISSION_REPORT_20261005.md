# Informe de misión — 2026-10-05

Misión: actualizar el desarrollo del CV (Grupo Botanas, inventario musical,
contrato del catálogo público, previews de coro, reproductor Music, i18n).
Este informe se completa en iteraciones sucesivas.

## Estado Git inicial

Registrado antes de cualquier edición de esta misión.

- Rama: `main`
- HEAD: `e29c6ae9c700d501f2272d3d9dc0350c2830a27a` (confirmado con `git rev-parse HEAD`;
  coincide con la punta remota de `origin/main` comunicada por Argos)
- `git status --short`:

```
 M css/styles.css
 M cv.html
 M index.html
 M js/site.js
 M js/strings.js
?? BRAND.md
?? "One Page Luis Guinea/"
?? cover.png
?? data/music-catalog/RETIRED_WORKS_INVENTORY.md
?? data/music-catalog/SCHEMA.md
?? data/music-catalog/TAXONOMY.md
?? data/music-catalog/build_catalog.py
?? data/music-catalog/check_integrity.py
?? data/music-catalog/classification_template.csv
?? data/music-catalog/classification_template.xlsx
?? data/music-catalog/internal/
?? data/music-catalog/sample_v1/
?? data/music-catalog/select_and_classify_sample.py
?? data/music-catalog/spikes/essentia/.gitignore
?? data/music-catalog/spikes/essentia/CATALOG_CATEGORY.md
?? data/music-catalog/spikes/essentia/INFORME-SPIKE-ESSENTIA-20260928.md
?? data/music-catalog/spikes/essentia/README.md
?? data/music-catalog/spikes/essentia/analyze.py
?? data/music-catalog/spikes/essentia/analyze_conserved.py
?? data/music-catalog/spikes/essentia/build_human_classification_bank.py
?? data/music-catalog/spikes/essentia/fetch_models.py
?? data/music-catalog/spikes/essentia/link_audio.py
?? data/music-catalog/spikes/essentia/link_audio_onepage.py
?? data/music-catalog/spikes/essentia/map_taxonomy.py
?? data/music-catalog/spikes/essentia/models.lock.json
?? data/music-catalog/spikes/essentia/requirements.lock.txt
?? data/music-catalog/spikes/essentia/test_map_taxonomy.py
?? data/music-catalog/spikes/essentia/test_verify_catalog_integration.py
?? data/music-catalog/spikes/essentia/verify_catalog_integration.py
?? data/music-catalog/spikes/essentia/verify_human_review_bank.py
?? data/music-catalog/verify_catalog.py
?? data/music-catalog/verify_classification.py
?? favicon.ico
?? local-server.js
?? profile_pic.png
```

Cambios preexistentes protegidos: no se revierte, borra ni sobrescribe ninguno
de los archivos anteriores; solo se hacen ediciones incrementales encima.
