#!/usr/bin/env python3
"""Spike Essentia · paso 3: mapping EXPERIMENTAL hacia la taxonomía v1.

Solo lee out/raw/*.json (salida cruda de analyze.py) y vocabularies.json. Escribe
out/mapped/*.json y out/summary.md. No escribe nada en catalog_master.json, en la
plantilla ni en /music/. Corre con cualquier Python 3 (no importa Essentia).

Reglas del mapping (ver INFORME.md):
- Solo se mapean etiquetas con correspondencia defendible, en tablas explícitas.
  Lo que no está en una tabla se conserva crudo y no produce ningún valor.
- Nada de lo que sale de aquí es un valor asignado: todo es `sugerencia` con su
  evidencia, pendiente de revisión humana.
- Emotion, Theme, Use/Scene, Language y Vocal Type NO se producen nunca.
  Arousal/valence son una señal auxiliar y no se traducen a ninguna categoría.
- tempo_class se deriva del BPM con los umbrales de vocabularies.json.
- key/scale e instrumentación son resultados experimentales fuera del esquema.
"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
VOCAB = HERE.parent.parent / "vocabularies.json"
RAW = HERE / "out" / "raw"
MAPPED = HERE / "out" / "mapped"

# Discogs400 (EffNet y MAEST comparten las 400 clases) -> (genre, subgenre|None).
# Solo estilos cuyo significado coincide con la definición de TAXONOMY.md.
DISCOGS = {
    "Pop---Ballad": ("pop", "pop_ballad"),
    "Pop---Indie Pop": ("pop", "indie_pop"),
    "Pop---Europop": ("pop", None),
    "Electronic---Synth-pop": ("pop", "synth_pop"),
    "Electronic---Dance-pop": ("pop", "dance_pop"),
    "Rock---Pop Rock": ("rock", "pop_rock"),
    "Rock---Soft Rock": ("rock", "soft_rock"),
    "Rock---Alternative Rock": ("rock", "alternative_rock"),
    "Rock---Indie Rock": ("rock", "indie_rock"),
    "Rock---Classic Rock": ("rock", None),
    "Rock---Hard Rock": ("rock", None),
    "Rock---AOR": ("rock", None),
    "Rock---Arena Rock": ("rock", None),
    "Rock---Blues Rock": ("rock", None),
    "Rock---Folk Rock": ("rock", None),
    "Folk, World, & Country---Folk": ("folk_singer_songwriter", None),
    "Funk / Soul---Soul": ("rnb_soul", None),
    "Funk / Soul---Rhythm & Blues": ("rnb_soul", None),
    "Funk / Soul---Contemporary R&B": ("rnb_soul", "contemporary_rnb"),
    "Funk / Soul---Neo Soul": ("rnb_soul", "neo_soul"),
    "Funk / Soul---Funk": ("rnb_soul", "funk"),
    "Hip Hop---Boom Bap": ("hip_hop", "boom_bap"),
    "Hip Hop---Trap": ("hip_hop", "trap"),
    "Hip Hop---Pop Rap": ("hip_hop", None),
    "Hip Hop---Conscious": ("hip_hop", None),
    "Hip Hop---Jazzy Hip-Hop": ("hip_hop", None),
    "Electronic---Ambient": ("electronic", "ambient"),
    "Electronic---Downtempo": ("electronic", "downtempo"),
    "Electronic---House": ("electronic", "house"),
    "Electronic---Deep House": ("electronic", "house"),
    "Electronic---Tropical House": ("electronic", "house"),
    "Electronic---Techno": ("electronic", None),
    "Electronic---Trance": ("electronic", None),
    "Electronic---Trip Hop": ("electronic", None),
    "Electronic---Modern Classical": ("cinematic_classical", "neoclassical"),
    "Jazz---Swing": ("jazz_blues", "swing"),
    "Jazz---Big Band": ("jazz_blues", "swing"),
    "Jazz---Contemporary Jazz": ("jazz_blues", None),
    "Jazz---Smooth Jazz": ("jazz_blues", None),
    "Jazz---Cool Jazz": ("jazz_blues", None),
    "Jazz---Bop": ("jazz_blues", None),
    "Jazz---Hard Bop": ("jazz_blues", None),
    "Jazz---Latin Jazz": ("jazz_blues", None),
    "Jazz---Soul-Jazz": ("jazz_blues", None),
    "Jazz---Fusion": ("jazz_blues", None),
    "Jazz---Bossa Nova": ("latin_traditional", "bossa_nova"),
    "Latin---Bossanova": ("latin_traditional", "bossa_nova"),
    "Latin---Bolero": ("latin_traditional", "bolero"),
    "Latin---Son": ("latin_traditional", "son"),
    "Latin---Son Montuno": ("latin_traditional", "son"),
    "Latin---Nueva Cancion": ("latin_traditional", "trova"),
    "Latin---Salsa": ("latin_tropical", "salsa"),
    "Latin---Cumbia": ("latin_tropical", "cumbia"),
    "Latin---Merengue": ("latin_tropical", "merengue"),
    "Latin---Reggaeton": ("latin_urban", "reggaeton"),
    "Latin---Mariachi": ("regional_mexican", "mariachi_ranchera"),
    "Latin---Ranchera": ("regional_mexican", "mariachi_ranchera"),
    "Latin---Norteño": ("regional_mexican", "norteno"),
    "Classical---Classical": ("cinematic_classical", None),
    "Classical---Romantic": ("cinematic_classical", None),
    "Classical---Modern": ("cinematic_classical", None),
    "Classical---Contemporary": ("cinematic_classical", None),
    "Classical---Neo-Classical": ("cinematic_classical", "neoclassical"),
    "Classical---Neo-Romantic": ("cinematic_classical", None),
    "Stage & Screen---Score": ("cinematic_classical", "orchestral_score"),
    "Stage & Screen---Soundtrack": ("cinematic_classical", None),
}
DISCOGS.update({f"Blues---{s}": ("jazz_blues", "blues") for s in (
    "Chicago Blues", "Country Blues", "Delta Blues", "Electric Blues", "Modern Electric Blues",
    "Piano Blues", "Texas Blues", "Louisiana Blues", "Harmonica Blues")})
# Góspel es audible (coro, llamada y respuesta), pero christian_worship exige letra devocional.
REQUIRES_LYRICS = {"Funk / Soul---Gospel": ("christian_worship", "gospel"),
                   "Folk, World, & Country---Gospel": ("christian_worship", "gospel")}

JAMENDO_GENRE = {
    "pop": ("pop", None), "synthpop": ("pop", "synth_pop"), "electropop": ("pop", None),
    "rock": ("rock", None), "poprock": ("rock", "pop_rock"), "alternativerock": ("rock", "alternative_rock"),
    "classicrock": ("rock", None), "hardrock": ("rock", None),
    "singersongwriter": ("folk_singer_songwriter", None), "folk": ("folk_singer_songwriter", None),
    "soul": ("rnb_soul", None), "rnb": ("rnb_soul", None), "funk": ("rnb_soul", "funk"),
    "hiphop": ("hip_hop", None), "rap": ("hip_hop", None),
    "electronic": ("electronic", None), "electronica": ("electronic", None),
    "ambient": ("electronic", "ambient"), "downtempo": ("electronic", "downtempo"),
    "house": ("electronic", "house"), "deephouse": ("electronic", "house"), "edm": ("electronic", "edm"),
    "techno": ("electronic", None), "trance": ("electronic", None),
    "jazz": ("jazz_blues", None), "blues": ("jazz_blues", "blues"), "swing": ("jazz_blues", "swing"),
    "lounge": ("jazz_blues", "lounge"), "bossanova": ("latin_traditional", "bossa_nova"),
    "classical": ("cinematic_classical", None), "orchestral": ("cinematic_classical", None),
    "symphonic": ("cinematic_classical", None), "soundtrack": ("cinematic_classical", None),
}

# MTG-Jamendo mood/theme -> Mood (atmósfera sonora). Solo términos que describen sonido.
# Excluidos a propósito: sad, happy, love, romantic, hopeful, emotional, inspiring
# (emoción o tema), christmas, holiday, travel, nature, party, film, advertising...
# (tema o uso: juicio humano).
JAMENDO_MOOD = {
    "calm": "calm", "relaxing": "calm", "dark": "dark", "epic": "epic",
    "melancholic": "melancholic", "dream": "dreamy", "groovy": "groovy",
    "retro": "vintage", "fun": "playful", "funny": "playful",
}
MOOD_EXCLUSIVE = [("dark", "bright"), ("calm", "tense")]

GENRE_MIN = 0.10      # activación sigmoide media mínima para proponer un género
MOOD_MIN = 0.10
INSTRUMENT_MIN = 0.15
VOICE_MIN = 0.90      # softmax voice/instrumental, media de la pista
VOICE_FRAMES_MIN = 0.50  # fracción de frames con voice > 0.5
BPM_CONF_GOOD = 1.5   # escala de RhythmExtractor2013 multifeature: >1.5 buena, >3.5 excelente
BPM_CONF_EXCELLENT = 3.5
BPM_AGREE_TOL = 0.04   # dos estimaciones coinciden si difieren <= 4 %


def load_vocab():
    return json.load(open(VOCAB))["fields"]


def vocab_ids(vocab, field):
    return {t["id"] for t in vocab[field]["terms"]}


def tempo_class(bpm, vocab):
    for t in vocab["tempo_class"]["terms"]:
        if "bpm_min" in t and t["bpm_min"] <= bpm <= t["bpm_max"]:
            return t["id"]
    return None


def map_tempo(raw, vocab):
    r = raw["rhythm"]
    bpm, conf = r["bpm"], r["confidence"]
    out = {"source": r, "suggestion": None, "octave_alternatives": []}
    rounded = int(round(bpm))
    if not 40 <= rounded <= 220:
        out["reason"] = "BPM fuera del rango 40–220 del vocabulario"
        return out
    tier = "excelente" if conf > BPM_CONF_EXCELLENT else "buena" if conf > BPM_CONF_GOOD else "baja"
    second = raw.get("tempo_second_opinions", {})
    others = {"percival": second.get("percival", {}).get("bpm"),
              "tempocnn": second.get("tempocnn", {}).get("global_bpm")}
    same = [k for k, v in others.items() if v and abs(v - bpm) / bpm <= BPM_AGREE_TOL]
    octave = [k for k, v in others.items() if v and k not in same and any(
        abs(v * f - bpm) / bpm <= BPM_AGREE_TOL for f in (0.5, 2.0))]
    # Solo se considera automatizable si los tres estimadores coinciden sin corregir la octava
    # y la confianza de RhythmExtractor2013 es al menos buena.
    level = ("automatizable_con_muestreo" if len(same) == 2 and conf > BPM_CONF_GOOD
             else "asistible_octava_dudosa" if octave else "asistible")
    out["agreement"] = {"others": others, "same_octave": same, "octave_related": octave,
                        "tolerance": BPM_AGREE_TOL, "level": level}
    out["suggestion"] = {"tempo_bpm": rounded, "tempo_class": tempo_class(rounded, vocab),
                         "confidence_tier": tier}
    # El detector no sabe cuál es la negra que marcaría un oyente (§7): se listan las octavas.
    for f in (0.5, 2.0):
        alt = int(round(bpm * f))
        if 40 <= alt <= 220:
            out["octave_alternatives"].append({"tempo_bpm": alt, "tempo_class": tempo_class(alt, vocab)})
    return out


def rank_genres(scores, table, source):
    agg = {}
    for s in scores:
        target = table.get(s["label"])
        if not target:
            continue
        g, sub = target
        e = agg.setdefault(g, {"genre": g, "score": 0.0, "subgenres": {}, "labels": []})
        e["score"] = max(e["score"], s["score"])
        e["labels"].append({"label": s["label"], "score": s["score"]})
        if sub:
            e["subgenres"][sub] = max(e["subgenres"].get(sub, 0.0), s["score"])
    for e in agg.values():
        e["source"] = source
        e["labels"] = sorted(e["labels"], key=lambda x: -x["score"])[:3]
    return sorted(agg.values(), key=lambda e: -e["score"])


def map_genre(raw):
    effnet = rank_genres(raw["genre_discogs400"]["scores"], DISCOGS, "genre_discogs400-discogs-effnet-1")
    maest = rank_genres(raw["maest_discogs400"]["scores"], DISCOGS, "discogs-maest-30s-pw-2")
    jam = rank_genres(raw["mtg_jamendo_genre"]["scores"], JAMENDO_GENRE, "mtg_jamendo_genre-discogs-effnet-1")
    combined = {}
    for src_name, ranking in (("effnet", effnet), ("maest", maest), ("jamendo", jam)):
        for e in ranking:
            c = combined.setdefault(e["genre"], {"genre": e["genre"], "by_model": {}, "subgenres": {}})
            c["by_model"][src_name] = round(e["score"], 4)
            for sub, sc in e["subgenres"].items():
                c["subgenres"].setdefault(sub, {})[src_name] = round(sc, 4)
    for c in combined.values():
        c["models_above_min"] = sum(1 for v in c["by_model"].values() if v >= GENRE_MIN)
        c["max_score"] = max(c["by_model"].values())
    ranked = sorted(combined.values(), key=lambda c: (-c["models_above_min"], -c["max_score"]))
    suggestion = [c["genre"] for c in ranked if c["models_above_min"] >= 2][:2]
    subs = []
    for c in ranked:
        if c["genre"] in suggestion:
            for sub, per in c["subgenres"].items():
                if sum(1 for v in per.values() if v >= GENRE_MIN) >= 2:
                    subs.append(sub)
    flags = [{"label": s["label"], "score": s["score"], "would_map_to": REQUIRES_LYRICS[s["label"]],
              "reason": "christian_worship exige letra devocional; el audio no basta"}
             for key in ("genre_discogs400", "maest_discogs400") for s in raw[key]["scores"]
             if s["label"] in REQUIRES_LYRICS and s["score"] >= GENRE_MIN]
    return {"rule": f"género propuesto si >=2 de 3 modelos lo superan con score >= {GENRE_MIN}",
            "suggestion": {"genre": suggestion, "subgenre": subs[:2]},
            "candidates": ranked[:6], "requires_lyrics": flags,
            "top_raw": {"effnet": raw["genre_discogs400"]["scores"][:5],
                        "maest": raw["maest_discogs400"]["scores"][:5],
                        "jamendo": raw["mtg_jamendo_genre"]["scores"][:5]}}


def map_mood(raw):
    scores = raw["mtg_jamendo_moodtheme"]["scores"]
    cand = {}
    for s in scores:
        m = JAMENDO_MOOD.get(s["label"])
        if m and s["score"] >= MOOD_MIN and s["score"] > cand.get(m, {"score": 0})["score"]:
            cand[m] = {"mood": m, "score": s["score"], "from": s["label"]}
    ranked = sorted(cand.values(), key=lambda c: -c["score"])
    chosen = []
    for c in ranked:
        if any(c["mood"] in pair and other in chosen for pair in MOOD_EXCLUSIVE
               for other in pair if other != c["mood"]):
            continue
        chosen.append(c["mood"])
    unmapped = [s for s in scores[:10] if s["label"] not in JAMENDO_MOOD]
    return {"rule": f"solo tags de atmósfera con tabla explícita y score >= {MOOD_MIN}",
            "suggestion": chosen[:3], "candidates": ranked,
            "top10_raw_unmapped": unmapped}


def map_vocals(raw):
    vi = raw["voice_instrumental"]
    v = {s["label"]: s["score"] for s in vi["scores"]}
    frac = vi.get("frames", {}).get("voice_gt_0_5_fraction")
    # Una pista con voz tiene intro, puentes o coda instrumentales: basta con que la voz
    # domine una parte sustancial de los frames.
    voice = v["voice"] >= VOICE_MIN or (frac is not None and frac >= VOICE_FRAMES_MIN)
    no_voice = v["instrumental"] >= VOICE_MIN and (frac is None or frac <= 0.05)
    if no_voice:
        sug, note = "instrumental", "ninguna parte con voz; confirmar con escucha"
    elif voice:
        sug, note = None, ("hay voz, pero vocal frente a wordless_vocal depende de si la letra es "
                           "inteligible: lo decide una persona")
    else:
        sug, note = None, "modelo indeciso"
    return {"scores": v, "voice_frame_fraction": frac, "suggestion": sug,
            "voice_detected": voice, "note": note}


def map_key(raw):
    res = raw["key"]["results"]
    votes = {}
    for r in res:
        votes.setdefault(f"{r['key']} {r['scale']}", []).append(r["profile"])
    best = max(votes.items(), key=lambda kv: (len(kv[1]), max(r["strength"] for r in res
                                                             if f"{r['key']} {r['scale']}" == kv[0])))
    return {"experimental": True, "outside_schema": True, "consensus": best[0],
            "profiles_agreeing": best[1], "all": res}


def map_instruments(raw):
    tags = [s for s in raw["mtg_jamendo_instrument"]["scores"] if s["score"] >= INSTRUMENT_MIN]
    return {"experimental": True, "outside_schema": True, "min_score": INSTRUMENT_MIN,
            "detected": tags, "top8_raw": raw["mtg_jamendo_instrument"]["scores"][:8]}


def map_track(raw, vocab):
    m = {"work_id": raw["work_id"], "title": raw["title"], "status": "EXPERIMENTAL: no escribir en el master",
         "tempo": map_tempo(raw["raw"], vocab), "genre": map_genre(raw["raw"]),
         "mood": map_mood(raw["raw"]), "vocals_instrumental": map_vocals(raw["raw"]),
         "key_scale": map_key(raw["raw"]), "instrumentation": map_instruments(raw["raw"]),
         "arousal_valence_auxiliary": {
             "note": "señal auxiliar; no se traduce a Emotion ni a ninguna categoría semántica",
             "emomusic": raw["raw"]["emomusic"]["values"], "deam": raw["raw"]["deam"]["values"]},
         "not_produced": {
             "emotion": "juicio humano sobre letra e interpretación",
             "theme": "juicio humano sobre la letra",
             "use_scene": "siempre juicio humano (§11)",
             "language": "no hay modelo de idioma en el spike; no se infiere",
             "vocal_type": "no se infiere timbre ni delivery",
             "energy": "sin modelo validado; arousal solo como apoyo (§12)"}}
    return m


def check_tables(vocab):
    """Todo destino de las tablas existe en vocabularies.json y respeta el padre."""
    genres, moods = vocab_ids(vocab, "genre"), vocab_ids(vocab, "mood")
    parent = {t["id"]: t["parent"] for t in vocab["subgenre"]["terms"]}
    errors = []
    for table in (DISCOGS, JAMENDO_GENRE, REQUIRES_LYRICS):
        for label, (g, sub) in table.items():
            if g not in genres:
                errors.append(f"{label}: genre {g} no existe")
            if sub and parent.get(sub) != g:
                errors.append(f"{label}: subgenre {sub} no cuelga de {g}")
    for label, m in JAMENDO_MOOD.items():
        if m not in moods:
            errors.append(f"{label}: mood {m} no existe")
    return errors


def fmt(v):
    return ", ".join(v) if v else "—"


def main():
    vocab = load_vocab()
    errs = check_tables(vocab)
    if errs:
        raise SystemExit("\n".join(errs))
    MAPPED.mkdir(parents=True, exist_ok=True)
    rows = []
    for p in sorted(RAW.glob("*.json")):
        raw = json.load(open(p))
        m = map_track(raw, vocab)
        json.dump(m, open(MAPPED / p.name, "w"), ensure_ascii=False, indent=2)
        t = m["tempo"]["suggestion"] or {}
        rows.append((raw, m, t))
    lines = ["# Resumen del mapping experimental", "",
             "Generado por `map_taxonomy.py` a partir de `out/raw/`. Nada de esto es un valor asignado.", "",
             "| Obra | BPM (conf.) | Percival / TempoCNN | Nivel tempo | Tempo Class | Octavas | Key (perfiles) | Género sugerido | Subgénero | Mood sugerido | Voz | Arousal/Valence (emoMusic) | Coste (s / RTF) |",
             "|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
    for raw, m, t in rows:
        r = raw["raw"]["rhythm"]
        k = m["key_scale"]
        vi = m["vocals_instrumental"]
        av = m["arousal_valence_auxiliary"]["emomusic"]
        octs = "; ".join(f"{o['tempo_bpm']}" for o in m["tempo"]["octave_alternatives"])
        lines.append(
            f"| `{raw['work_id']}` | {r['bpm']} ({r['confidence']}) | "
            f"{m['tempo']['agreement']['others']['percival']} / {m['tempo']['agreement']['others']['tempocnn']} | "
            f"{m['tempo']['agreement']['level']} | {t.get('tempo_class', '—')} "
            f"({t.get('confidence_tier', '—')}) | {octs or '—'} | {k['consensus']} ({len(k['profiles_agreeing'])}/3) | "
            f"{fmt(m['genre']['suggestion']['genre'])} | {fmt(m['genre']['suggestion']['subgenre'])} | "
            f"{fmt(m['mood']['suggestion'])} | voice {vi["scores"]["voice"]:.2f} · frames {vi["voice_frame_fraction"]} | "
            f"{av['arousal']:.2f} / {av['valence']:.2f} | {raw['cost']['total_s']} / {raw['cost']['realtime_factor']} |")
    (HERE / "out" / "summary.md").write_text("\n".join(lines) + "\n")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
