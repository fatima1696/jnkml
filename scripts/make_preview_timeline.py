import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--lang", choices=["en", "es"], default="en")
    ap.add_argument("--out", required=True)
    args = ap.parse_args()

    cfg = json.loads((ROOT / "config" / "shots.json").read_text(encoding="utf-8"))
    fps = int(cfg["meta"]["fps"])
    lang_cfg = cfg["languages"][args.lang]
    shots_out = []
    phrases = []
    cur_f = 0

    for idx, sh in enumerate(lang_cfg["shots"]):
        dur = 4.2
        fc = int(round(dur * fps))
        st = cur_f / fps
        en = (cur_f + fc) / fps
        shots_out.append({
            "index": idx,
            "id": sh["id"],
            "scene": sh["scene"],
            "title": sh["title"],
            "start_sec": round(st, 3),
            "end_sec": round(en, 3),
            "duration_sec": dur,
            "start_frame": cur_f,
            "end_frame": cur_f + fc,
            "frame_count": fc,
        })
        toks = sh["narration"].split()
        step = (dur * 0.85) / max(1, len(toks))
        words = [
            {"text": tk, "start": round(st + 0.2 + i * step, 3), "end": round(st + 0.2 + (i + 1) * step, 3)}
            for i, tk in enumerate(toks)
        ]
        # Take first 4 words as sample phrase around midpoint
        mid_words = words[:min(4, len(words))]
        phrases.append({
            "start": st,
            "end": en,
            "displayEnd": en,
            "text": " ".join(w["text"] for w in mid_words),
            "words": mid_words,
        })
        cur_f += fc

    payload = {
        "meta": {"language": args.lang, "fps": fps, "total_frames": cur_f, "duration": round(cur_f / fps, 3)},
        "keyWords": lang_cfg["keyWords"],
        "shots": shots_out,
        "phrases": phrases,
    }
    out_p = Path(args.out)
    out_p.parent.mkdir(parents=True, exist_ok=True)
    out_p.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"[preview-tl] Wrote {out_p} ({len(shots_out)} shots)")


if __name__ == "__main__":
    main()
