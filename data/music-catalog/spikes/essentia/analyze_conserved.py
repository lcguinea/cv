#!/usr/bin/env python3
"""Spike Essentia · análisis crudo con los modelos conservados únicamente.

Variante de analyze.py que ejecuta solo los modelos que el informe
(INFORME-SPIKE-ESSENTIA-20260928.md §11.3) recomienda conservar:
discogs-maest-30s-pw-2, discogs-effnet-bs64-1 con las cabezas
genre_discogs400, mtg_jamendo_genre, voice_instrumental y
mtg_jamendo_instrument, más TempoCNN (deeptemp-k16-3) y el DSP de
BPM (RhythmExtractor2013 + PercivalBpmEstimator) y tonalidad (KeyExtractor).
No ejecuta mtg_jamendo_moodtheme, msd-musicnn-1, emomusic ni deam: el spike
concluyó que no aportan nada usable en el esquema.

No instala ni descarga nada nuevo: usa el mismo runtime y los mismos modelos
ya preparados por el spike (models.lock.json).

Lee un audio_links*.json con la forma {"selected":[...]} o una lista de
enlaces pasada directamente. Uso:
  .venv/bin/python analyze_conserved.py DIRECTORIO_DE_MODELOS LINKS.json [work_id ...]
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
LOCK = HERE / "models.lock.json"
OUT = HERE / "out" / "raw_conserved"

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
           "catalog_category": link.get("catalog_category"),
           "audio": {"path": path, "sha256": link["sha256"], "duration_s": link["duration_s"]},
           "runtime": {"essentia": essentia.__version__, "python": platform.python_version(),
                       "machine": platform.machine(), "platform": platform.platform()},
           "models_run": "conserved-only (ver analyze_conserved.py)",
           "raw": {}}

    audio44 = timed(timings, "load_44k", lambda: es.MonoLoader(filename=path, sampleRate=44100)())
    audio16 = timed(timings, "load_16k", lambda: es.MonoLoader(filename=path, sampleRate=16000,
                                                                resampleQuality=4)())

    bpm, beats, conf, _, intervals = timed(
        timings, "rhythm", lambda: es.RhythmExtractor2013(method="multifeature")(audio44))
    res["raw"]["rhythm"] = {"algorithm": "RhythmExtractor2013", "method": "multifeature",
                            "bpm": round(float(bpm), 2), "confidence": round(float(conf), 3),
                            "beats": len(beats),
                            "interval_bpm_median": round(float(60.0 / np.median(intervals)), 2)
                            if len(intervals) else None}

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

    keys = []
    t = time.perf_counter()
    for prof in ("bgate", "temperley", "edma"):
        k, s, strength = es.KeyExtractor(profileType=prof)(audio44)
        keys.append({"profile": prof, "key": k, "scale": s, "strength": round(float(strength), 3)})
    timings["key"] = round(time.perf_counter() - t, 3)
    res["raw"]["key"] = {"algorithm": "KeyExtractor", "results": keys}

    eff = "discogs-effnet-bs64-1"
    _, eff_out = mdl.io(eff, "embeddings")
    eff_algo = mdl.algo(eff, lambda: es.TensorflowPredictEffnetDiscogs(graphFilename=mdl.pb(eff), output=eff_out))
    emb = timed(timings, "effnet_embeddings", lambda: eff_algo(audio16))
    res["raw"]["effnet"] = {**mdl.ident(eff), "frames": int(emb.shape[0])}

    heads = {"genre_discogs400": "genre_discogs400-discogs-effnet-1",
             "mtg_jamendo_genre": "mtg_jamendo_genre-discogs-effnet-1",
             "mtg_jamendo_instrument": "mtg_jamendo_instrument-discogs-effnet-1",
             "voice_instrumental": "voice_instrumental-discogs-effnet-1"}
    for key, stem in heads.items():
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
            vi = meta["classes"].index("voice")
            res["raw"][key]["frames"] = {"n": int(preds.shape[0]),
                                         "voice_gt_0_5_fraction": round(float((preds[:, vi] > 0.5).mean()), 4),
                                         "voice_p90": round(float(np.percentile(preds[:, vi], 90)), 4)}

    maest = "discogs-maest-30s-pw-2"
    _, m_out = mdl.io(maest, "predictions")
    maest_algo = mdl.algo(maest, lambda: es.TensorflowPredictMAEST(graphFilename=mdl.pb(maest), output=m_out))
    mp = timed(timings, "maest", lambda: maest_algo(audio16))
    mp = np.asarray(mp).reshape(-1, 400)
    res["raw"]["maest_discogs400"] = {**mdl.ident(maest), "windows": int(mp.shape[0]),
                                      "aggregation": "mean over 30 s windows", "activation": "Sigmoid",
                                      "scores": labelled(mdl.meta(maest), mp.mean(axis=0))}

    total = round(sum(timings.values()), 3)
    res["cost"] = {"timings_s": timings, "total_s": total,
                   "note": "solo modelos conservados; carga de modelos en out/run_conserved.json",
                   "realtime_factor": round(total / link["duration_s"], 4),
                   "peak_rss_mb": round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 2**20, 1)}
    return res


def main():
    mdl = Models(sys.argv[1])
    links_file = Path(sys.argv[2])
    wanted = set(sys.argv[3:])
    data = json.load(open(links_file))
    links = data["selected"] if isinstance(data, dict) and "selected" in data else data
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
              open(OUT.parent / "run_conserved.json", "w"), indent=2)


if __name__ == "__main__":
    main()
