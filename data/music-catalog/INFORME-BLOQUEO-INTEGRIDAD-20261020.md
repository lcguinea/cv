# Diagnóstico del bloqueo de integridad — 2026-10-20

## Resultado

`python3 data/music-catalog/check_integrity.py` termina con código 1 porque no
puede leer:

`data/music-catalog/internal/provenance.json`

La salida exacta es `INTEGRIDAD FALLIDA: 1 errores` seguida de un
`FileNotFoundError`. El directorio `data/music-catalog/internal/` tampoco existe
en el árbol accesible de esta ejecución.

## Evidencia y causa

- La rama es `main` y `HEAD` es `4ddb25c65462b8e9f459443d0320dfa5c1af1406`.
- `git ls-tree` de ese commit no contiene `data/music-catalog/internal/` ni
  `provenance.json`.
- `data/music-catalog/check_integrity.py` declara que lee cuatro salidas
  generadas: `catalog_master.json`, `internal/provenance.json`,
  `internal/conflicts.json` e `internal/build_manifest.json`.
- `data/music-catalog/build_catalog.py` genera `provenance.json` y el resto de
  `internal/` únicamente al reconstruir el catálogo desde las hojas XLSX y
  fuentes de inventario privadas.
- El directorio `internal/` está excluido por `.gitignore`, de acuerdo con
  `SCHEMA.md`, porque contiene trazabilidad privada y rutas originales.

## Decisión

No se modificó el verificador ni se fabricó `provenance.json`. Aceptar la
ausencia haría que la comprobación dejara de verificar su entrada obligatoria;
crear el archivo a mano requeriría inventar procedencia, valores originales o
hashes. La reparación segura requiere que la persona responsable regenere las
salidas internas desde las fuentes privadas legítimas, o aporte el artefacto
privado correspondiente fuera de este árbol.

## Comprobaciones de esta ejecución

- `python3 scripts/verificar_catalogo_masters.py`: `exit 0`, catálogo
  coherente con la ficha de pendientes.
- `python3 data/music-catalog/check_integrity.py`: `exit 1`, bloqueo descrito
  arriba.
- `python3 data/music-catalog/check_public_music.py`: se lanzó; su salida
  completa debe conservarse como evidencia del ejecutor de la misión.
- No se regeneraron catálogo, metadatos, previews ni artefactos internos.
- No se modificaron masters, ZIP, portadas ni pendientes.

## Revisión independiente solicitada

Se solicita revisión independiente del diagnóstico, especialmente de la
conclusión de que `provenance.json` es una salida privada obligatoria y no un
archivo que pueda corregirse de forma segura desde este árbol.
