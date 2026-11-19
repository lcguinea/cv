#!/usr/bin/env python3
"""Spike Essentia · paso 2: análisis crudo por pista.

Corre dentro del venv del spike (essentia-tensorflow). Lee los audios vinculados en
audio_links.json (sin copiarlos ni modificarlos) y escribe, por pista, un JSON en
out/raw/ con las predicciones crudas de cada modelo: etiqueta, score, modelo,
versión y sha256 del modelo. No hace ningún mapping a la taxonomía; eso es
map_taxonomy.py.

Uso:
  .venv/bin/python analyze.py DIRECTORIO_DE_MODELOS [work_id ...]
"""
import hashlib
import json
import platform
import resource
import sys
import time
from pathlib import Path

import numpy as np
import essentia
import essentia.standard as es

HERE = Path(__file__).resolve().parent
LINKS = HERE / "audio_links.json"
LOCK = HERE / "models.lock.json"
OUT = HERE / "out" / "raw"

essentia.log.warningActive = False
essentia.log.infoActive = False


def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


class Models:
    def __init__(self, root):
        self.root = Path(root)
        self.lock = {e["file"]: e for e in json.load(open(LOCK))["files"]}
        for name, e in self.lock.items():
            if sha256_file(self.root / name) != e["sha256"]:
                sys.exit(f"modelo alterado: {name}")

        self._algos = {}
        self.load_timings = {}

    def algo(self, key, factory):
        """Crea el algoritmo una sola vez; el tiempo de carga del grafo va a load_timings."""
        if key not in self._algos:
            t = time.perf_counter()
            self._algos[key] = factory()
            self.load_timings[key] = round(time.perf_counter() - t, 3)
        return self._algos[key]

    def meta(self, stem):
        return json.load(open(self.root / f"{stem}.json"))

    def pb(self, stem):
        return str(self.root / f"{stem}.pb")

    def ident(self, stem):
        m = self.meta(stem)
        return {"model": stem, "version": m.get("version"), "release_date": m.get("release_date"),
                "sha256_pb": self.lock[f"{stem}.pb"]["sha256"], "url": self.lock[f"{stem}.pb"]["url"]}

    def io(self, stem, purpose):
        s = self.meta(stem)["schema"]
        out = next(o["name"] for o in s["outputs"] if o.get("output_purpose") == purpose)
        return s["inputs"][0]["name"], out


def timed(timings, key, fn):
    t = time.perf_counter()
    r = fn()
    timings[key] = round(time.perf_counter() - t, 3)
    return r


def labelled(stem_meta, vec, top=None):
    classes = stem_meta["classes"]
    pairs = sorted(zip(classes, (float(x) for x in vec)), key=lambda p: -p[1])
    if top:
        pairs = pairs[:top]
    return [{"label": c, "score": round(s, 5)} for c, s in pairs]


def analyze(link, mdl):
    path = link["path"]
    timings = {}
    res = {"work_id": link["work_id"], "title": link["title"], "artists": link["artists"],
           "audio": {"path": path, "sha256": link["sha256"], "duration_s": link["duration_s"]},
           "runtime": {"essentia": essentia.__version__, "python": platform.python_version(),
                       "machine": platform.machine(), "platform": platform.platform()},
           "raw": {}}

    audio44 = timed(timings, "load_44k", lambda: es.MonoLoader(filename=path, sampleRate=44100)())
    audio16 = timed(timings, "load_16k", lambda: es.MonoLoader(filename=path, sampleRate=16000,
                                                                resampleQuality=4)())

    # BPM. confidence de 'multifeature': [0, 5.32]; la doc la reparte en
    # <1 muy baja, 1–1.5 baja, 1.5–3.5 buena, >3.5 excelente.
    bpm, beats, conf, _, intervals = timed(
        timings, "rhythm", lambda: es.RhythmExtractor2013(method="multifeature")(audio44))
    res["raw"]["rhythm"] = {"algorithm": "RhythmExtractor2013", "method": "multifeature",
                            "bpm": round(float(bpm), 2), "confidence": round(float(conf), 3),
                            "beats": len(beats),
                            "interval_bpm_median": round(float(60.0 / np.median(intervals)), 2)
                            if len(intervals) else None}

    # Segundas opiniones de tempo, para detectar errores de octava (mitad o doble).
    perc = timed(timings, "percival", lambda: es.PercivalBpmEstimator(sampleRate=44100)(audio44))
    tc = "deeptemp-k16-3"
    audio11 = timed(timings, "load_11k", lambda: es.MonoLoader(filename=path, sampleRate=11025,
                                                                resampleQuality=4)())
    tc_algo = mdl.algo(tc, lambda: es.TempoCNN(graphFilename=mdl.pb(tc)))
    g_tempo, local_tempo, _ = timed(timings, "tempocnn", lambda: tc_algo(audio11))
    res["raw"]["tempo_second_opinions"] = {
        "percival": {"algorithm": "PercivalBpmEstimator", "bpm": round(float(perc), 2)},
        "tempocnn": {**mdl.ident(tc), "algorithm": "TempoCNN", "global_bpm": round(float(g_tempo), 2),
                     "local_bpm_median": round(float(np.median(local_tempo)), 2) if len(local_tempo) else None}}

    # Tonalidad con tres perfiles: la coincidencia entre perfiles es una señal de fiabilidad.
    keys = []
    t = time.perf_counter()
    for prof in ("bgate", "temperley", "edma"):
        k, s, strength = es.KeyExtractor(profileType=prof)(audio44)
        keys.append({"profile": prof, "key": k, "scale": s, "strength": round(float(strength), 3)})
    timings["key"] = round(time.perf_counter() - t, 3)
    res["raw"]["key"] = {"algorithm": "KeyExtractor", "results": keys}

    # Embeddings Discogs-EffNet (frames de ~2 s) y cabezas sobre ellos.
    eff = "discogs-effnet-bs64-1"
    _, eff_out = mdl.io(eff, "embeddings")
    eff_algo = mdl.algo(eff, lambda: es.TensorflowPredictEffnetDiscogs(graphFilename=mdl.pb(eff), output=eff_out))
    emb = timed(timings, "effnet_embeddings", lambda: eff_algo(audio16))
    res["raw"]["effnet"] = {**mdl.ident(eff), "frames": int(emb.shape[0])}

    heads = {"genre_discogs400": ("genre_discogs400-discogs-effnet-1", None),
             "mtg_jamendo_genre": ("mtg_jamendo_genre-discogs-effnet-1", None),
             "mtg_jamendo_moodtheme": ("mtg_jamendo_moodtheme-discogs-effnet-1", None),
             "mtg_jamendo_instrument": ("mtg_jamendo_instrument-discogs-effnet-1", None),
             "voice_instrumental": ("voice_instrumental-discogs-effnet-1", None)}
    for key, (stem, _) in heads.items():
        inp, out = mdl.io(stem, "predictions")
        head = mdl.algo(stem, lambda: es.TensorflowPredict2D(graphFilename=mdl.pb(stem), input=inp, output=out))
        preds = timed(timings, key, lambda: head(emb))
        mean = preds.mean(axis=0)
        meta = mdl.meta(stem)
        res["raw"][key] = {**mdl.ident(stem), "aggregation": "mean over effnet frames",
                           "activation": next(o.get("op") for o in meta["schema"]["outputs"]
                                              if o.get("output_purpose") == "predictions"),
                           "scores": labelled(meta, mean)}
        if key == "voice_instrumental":
            # La media se diluye con intros o puentes instrumentales: se guarda también por frame.
            vi = meta["classes"].index("voice")
            res["raw"][key]["frames"] = {"n": int(preds.shape[0]),
                                         "voice_gt_0_5_fraction": round(float((preds[:, vi] > 0.5).mean()), 4),
                                         "voice_p90": round(float(np.percentile(preds[:, vi], 90)), 4)}

    # MAEST 30 s: predice Discogs400 directamente sobre ventanas de 30 s.
    maest = "discogs-maest-30s-pw-2"
    _, m_out = mdl.io(maest, "predictions")
    maest_algo = mdl.algo(maest, lambda: es.TensorflowPredictMAEST(graphFilename=mdl.pb(maest), output=m_out))
    mp = timed(timings, "maest", lambda: maest_algo(audio16))
    mp = np.asarray(mp).reshape(-1, 400)
    res["raw"]["maest_discogs400"] = {**mdl.ident(maest), "windows": int(mp.shape[0]),
                                      "aggregation": "mean over 30 s windows", "activation": "Sigmoid",
                                      "scores": labelled(mdl.meta(maest), mp.mean(axis=0))}

    # Arousal/valence (escala 1–9) con MusiCNN: solo señal auxiliar.
    mus = "msd-musicnn-1"
    _, mus_out = mdl.io(mus, "embeddings")
    mus_algo = mdl.algo(mus, lambda: es.TensorflowPredictMusiCNN(graphFilename=mdl.pb(mus), output=mus_out))
    memb = timed(timings, "musicnn_embeddings", lambda: mus_algo(audio16))
    res["raw"]["musicnn"] = {**mdl.ident(mus), "frames": int(memb.shape[0])}
    for key, stem in (("emomusic", "emomusic-msd-musicnn-2"), ("deam", "deam-msd-musicnn-2")):
        inp, out = mdl.io(stem, "predictions")
        head = mdl.algo(stem, lambda: es.TensorflowPredict2D(graphFilename=mdl.pb(stem), input=inp, output=out))
        av = timed(timings, key, lambda: head(memb))
        mean = av.mean(axis=0)
        res["raw"][key] = {**mdl.ident(stem), "aggregation": "mean over musicnn frames",
                           "scale": "1-9", "classes": mdl.meta(stem)["classes"],
                           "values": {c: round(float(v), 3) for c, v in zip(mdl.meta(stem)["classes"], mean)}}

    total = round(sum(timings.values()), 3)
    res["cost"] = {"timings_s": timings, "total_s": total,
                   "note": "inferencia por pista; la carga de modelos se mide una vez en out/run.json",
                   "realtime_factor": round(total / link["duration_s"], 4),
                   "peak_rss_mb": round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 2**20, 1)}
    return res


def main():
    mdl = Models(sys.argv[1])
    wanted = set(sys.argv[2:])
    links = json.load(open(LINKS))["selected"]
    OUT.mkdir(parents=True, exist_ok=True)
    done = []
    for link in links:
        if wanted and link["work_id"] not in wanted:
            continue
        if sha256_file(link["path"]) != link["sha256"]:
            sys.exit(f"audio cambiado desde la vinculación: {link['path']}")
        t = time.perf_counter()
        r = analyze(link, mdl)
        r["cost"]["wall_s_including_hash"] = round(time.perf_counter() - t, 3)
        json.dump(r, open(OUT / f"{link['work_id']}.json", "w"), ensure_ascii=False, indent=2)
        print(link["work_id"], r["cost"]["total_s"], "s", "rtf", r["cost"]["realtime_factor"], flush=True)
        done.append({"work_id": link["work_id"], "duration_s": link["duration_s"], **r["cost"]})
    json.dump({"model_load_s": mdl.load_timings, "model_load_total_s": round(sum(mdl.load_timings.values()), 3),
               "tracks": done,
               "peak_rss_mb": round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 2**20, 1)},
              open(OUT.parent / "run.json", "w"), indent=2)


if __name__ == "__main__":
    main()
