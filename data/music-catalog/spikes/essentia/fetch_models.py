#!/usr/bin/env python3
"""Spike Essentia · paso 0: descargar los modelos oficiales del spike.

Descarga solo desde https://essentia.upf.edu/models/ (sitio oficial del MTG-UPF)
a un directorio de modelos FUERA del repositorio, y escribe models.lock.json en
este directorio con URL, tamaño y sha256 de cada fichero. Si models.lock.json ya
existe, verifica los sha256 en lugar de volver a fijarlos.

Uso:
  python3 fetch_models.py DIRECTORIO_DE_MODELOS
"""
import hashlib
import json
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
LOCK = HERE / "models.lock.json"
BASE = "https://essentia.upf.edu/models/"

MODELS = [
    "feature-extractors/discogs-effnet/discogs-effnet-bs64-1",
    "feature-extractors/maest/discogs-maest-30s-pw-2",
    "feature-extractors/musicnn/msd-musicnn-1",
    "tempo/tempocnn/deeptemp-k16-3",
    "classification-heads/genre_discogs400/genre_discogs400-discogs-effnet-1",
    "classification-heads/mtg_jamendo_genre/mtg_jamendo_genre-discogs-effnet-1",
    "classification-heads/mtg_jamendo_moodtheme/mtg_jamendo_moodtheme-discogs-effnet-1",
    "classification-heads/mtg_jamendo_instrument/mtg_jamendo_instrument-discogs-effnet-1",
    "classification-heads/voice_instrumental/voice_instrumental-discogs-effnet-1",
    "classification-heads/emomusic/emomusic-msd-musicnn-2",
    "classification-heads/deam/deam-msd-musicnn-2",
]


def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    dest = Path(sys.argv[1]).resolve()
    dest.mkdir(parents=True, exist_ok=True)
    old = {e["file"]: e for e in json.load(open(LOCK))["files"]} if LOCK.exists() else {}
    files = []
    for m in MODELS:
        for ext in (".json", ".pb"):
            url = BASE + m + ext
            out = dest / (Path(m).name + ext)
            if not out.exists():
                # Se descarga a .part y se renombra: un corte no deja un fichero truncado aceptado.
                part = out.with_name(out.name + ".part")
                for attempt in range(1, 4):
                    print("descargando", url, "intento", attempt, flush=True)
                    try:
                        urllib.request.urlretrieve(url, part)
                        break
                    except OSError as e:
                        print("  fallo:", e, flush=True)
                else:
                    sys.exit(f"no se pudo descargar {url}")
                part.rename(out)
            digest = sha256_file(out)
            if out.name in old and old[out.name]["sha256"] != digest:
                sys.exit(f"sha256 distinto para {out.name}: {digest} != {old[out.name]['sha256']}")
            files.append({"file": out.name, "url": url, "bytes": out.stat().st_size, "sha256": digest})
    new = [f["file"] for f in files if f["file"] not in old]
    if new:
        json.dump({"source": BASE, "files": files}, open(LOCK, "w"), indent=2)
        print("fijados", len(new), "ficheros nuevos en", LOCK, new)
    print("verificados", len(files) - len(new), "ficheros ya fijados")


if __name__ == "__main__":
    main()
