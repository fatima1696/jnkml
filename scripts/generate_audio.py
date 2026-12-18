import argparse
import asyncio
import difflib
import json
import re
import subprocess
import wave
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SR = 44100


def fmt_srt_time(seconds: float) -> str:
    ms = int(round(max(0.0, seconds) * 1000))
    h, rem = divmod(ms, 3600000)
    m, rem = divmod(rem, 60000)
    s, ms = divmod(rem, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def norm_tok(s: str) -> str:
    return re.sub(r"[^a-z0-9áéíóúüñ%]+", "", s.lower())


def get_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


async def synth_edge_tts(text: str, voice: str, rate: str, pitch: str, out_mp3: Path) -> bool:
    try:
        import edge_tts
        comm = edge_tts.Communicate(text, voice=voice, rate=rate, pitch=pitch)
        await comm.save(str(out_mp3))
        return out_mp3.exists() and out_mp3.stat().st_size > 1500
    except Exception as exc:
        print(f"[tts] edge-tts failed ({exc}), trying fallback...")
        return False


def synth_fallback_tts(text: str, lang: str, out_mp3: Path):
    try:
        from gtts import gTTS
        gTTS(text=text, lang=lang).save(str(out_mp3))
        if out_mp3.exists() and out_mp3.stat().st_size > 800:
            return
    except Exception:
        pass
    wav_tmp = out_mp3.with_suffix(".espeak.wav")
    subprocess.run(["espeak-ng", "-v", lang, "-p", "38", "-s", "145", "-w", str(wav_tmp), text], check=True)
    subprocess.run(["ffmpeg", "-y", "-i", str(wav_tmp), "-b:a", "192k", str(out_mp3)], check=True)
    wav_tmp.unlink(missing_ok=True)


def master_authority_voice(src_mp3: Path, dst_wav: Path):
    """
    Applies broadcast authority vocal mastering:
    - Clean sub-rumble cut (75Hz highpass)
    - Warm chest-resonance authority boost at 135Hz (+3.2dB)
    - Subtle muddy-mid cut at 420Hz (-1.5dB)
    - Crisp vocal presence & diction at 3.2kHz (+2.2dB)
    - Controlled broadcast compression for commanding, steady vocal weight
    - Tight silence trim so pauses are controlled by timeline padding
    """
    af = (
        "silenceremove=start_periods=1:start_threshold=-46dB:stop_periods=-1:stop_duration=0.14:stop_threshold=-46dB,"
        "highpass=f=75,"
        "equalizer=f=135:width_type=o:width=1.2:g=3.2,"
        "equalizer=f=420:width_type=o:width=1.0:g=-1.5,"
        "equalizer=f=3200:width_type=o:width=1.4:g=2.2,"
        "acompressor=threshold=-18dB:ratio=3.2:attack=8:release=120:makeup=3.2,"
        "alimiter=limit=0.92"
    )
    subprocess.run(
        [
            "ffmpeg", "-y", "-i", str(src_mp3),
            "-af", af,
            "-ar", str(SR), "-ac", "2",
            str(dst_wav),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


def write_wav(path: Path, stereo: np.ndarray):
    stereo = np.clip(stereo, -0.98, 0.98)
    pcm = (stereo * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def to_stereo(m: np.ndarray, spread: float = 0.0) -> np.ndarray:
    if spread <= 0:
        return np.stack([m, m], axis=1)
    shift = int(spread * SR)
    r = np.roll(m, shift)
    return np.stack([m, r], axis=1)


def synth_sfx_stems(sfx_dir: Path, total_dur: float):
    sfx_dir.mkdir(parents=True, exist_ok=True)

    # 1. Cinematic evolving ambient pad (D minor brooding -> warm D major sunrise resolve)
    n = int((total_dur + 0.8) * SR)
    t = np.linspace(0, total_dur + 0.8, n, endpoint=False)
    resolve = np.clip((t - total_dur * 0.72) / max(1.0, total_dur * 0.25), 0.0, 1.0)
    # Slow breathing LFO
    lfo = 0.85 + 0.15 * np.sin(2 * np.pi * 0.18 * t)
    d2 = 0.17 * np.sin(2 * np.pi * 73.42 * t)
    a2 = 0.12 * np.sin(2 * np.pi * 110.00 * t)
    f3 = 0.08 * np.sin(2 * np.pi * 174.61 * t) * (1.0 - resolve)
    fs3 = 0.10 * np.sin(2 * np.pi * 185.00 * t) * resolve
    d4 = 0.07 * np.sin(2 * np.pi * 293.66 * t) * (0.25 + 0.75 * resolve)
    bed = (d2 + a2 + f3 + fs3 + d4) * lfo
    fade_in = np.minimum(1.0, t / 0.9)
    fade_out = np.minimum(1.0, np.maximum(0.0, (total_dur + 0.8 - t) / 1.4))
    write_wav(sfx_dir / "ambient_bed.wav", to_stereo(bed * fade_in * fade_out * 0.45, 0.006))

    # 2. Iron chain drag + heavy sub thud (Shot 1)
    dur = 0.95
    t = np.linspace(0, dur, int(dur * SR), endpoint=False)
    rng = np.random.default_rng(101)
    clinks = (0.5 + 0.5 * np.sin(2 * np.pi * 14 * t)) * rng.normal(0, 0.24, len(t))
    metal = 0.22 * np.sin(2 * np.pi * 920 * t) + 0.14 * np.sin(2 * np.pi * 1480 * t)
    sub = 0.45 * np.sin(2 * np.pi * (68 - 22 * t) * t) * np.exp(-4.5 * t)
    env = np.sin(np.pi * t / dur)
    write_wav(sfx_dir / "chain_drag.wav", to_stereo((clinks + metal * 0.6) * env * 0.55 + sub * 0.65, 0.004))

    # 3. Taut tension creak + heartbeat pulse (Shot 2)
    dur = 0.80
    t = np.linspace(0, dur, int(dur * SR), endpoint=False)
    creak = 0.34 * np.sin(2 * np.pi * (86 + 52 * t) * t) * np.sin(np.pi * t / dur)
    hb1 = 0.55 * np.sin(2 * np.pi * 55 * t) * np.exp(-22 * np.maximum(0, t - 0.05)) * (t >= 0.05)
    hb2 = 0.40 * np.sin(2 * np.pi * 50 * t) * np.exp(-24 * np.maximum(0, t - 0.28)) * (t >= 0.28)
    write_wav(sfx_dir / "tension_strain.wav", to_stereo((creak + hb1 + hb2) * 0.68))

    # 4. Warm supportive swell + soft bell chime (Shot 3)
    dur = 0.90
    t = np.linspace(0, dur, int(dur * SR), endpoint=False)
    swell = (0.40 * np.sin(2 * np.pi * 293.66 * t) + 0.28 * np.sin(2 * np.pi * 440.0 * t)) * (np.sin(np.pi * t / dur) ** 1.4)
    chime = 0.26 * np.sin(2 * np.pi * 880.0 * t) * np.exp(-5.0 * t)
    write_wav(sfx_dir / "warm_swell.wav", to_stereo((swell + chime) * 0.46, 0.005))

    # 5. Directional wind whoosh (Shot 4)
    dur = 0.65
    t = np.linspace(0, dur, int(dur * SR), endpoint=False)
    rng = np.random.default_rng(202)
    wind = rng.normal(0, 0.26, len(t))
    # Simple moving-average lowpass for airy wind
    kernel = np.ones(18) / 18.0
    wind_lp = np.convolve(wind, kernel, mode="same")
    sweep = 0.28 * np.sin(2 * np.pi * (110 + 210 * t) * t)
    write_wav(sfx_dir / "low_whoosh.wav", to_stereo((wind_lp * 1.4 + sweep) * np.sin(np.pi * t / dur) * 0.65, 0.007))

    # 6. Mirror glass crack + crystalline shimmer (Shot 5)
    dur = 0.55
    t = np.linspace(0, dur, int(dur * SR), endpoint=False)
    rng = np.random.default_rng(303)
    crack = rng.normal(0, 0.65, len(t)) * np.exp(-26 * t)
    glass = (
        0.32 * np.sin(2 * np.pi * 2650 * t) * np.exp(-14 * t)
        + 0.24 * np.sin(2 * np.pi * 3920 * t) * np.exp(-18 * t)
        + 0.16 * np.sin(2 * np.pi * 5180 * t) * np.exp(-22 * t)
    )
    write_wav(sfx_dir / "mirror_crack.wav", to_stereo((crack + glass) * 0.72, 0.003))

    # 7. Metallic chain snap + warm golden sunrise chord bloom (Shot 6)
    dur = 1.25
    t = np.linspace(0, dur, int(dur * SR), endpoint=False)
    rng = np.random.default_rng(404)
    snap = rng.normal(0, 0.75, len(t)) * np.exp(-38 * t) + 0.42 * np.sin(2 * np.pi * 1320 * t) * np.exp(-28 * t)
    bloom_env = np.clip((t - 0.08) / 0.35, 0, 1) * np.exp(-1.8 * np.maximum(0, t - 0.08))
    chord = (
        0.30 * np.sin(2 * np.pi * 293.66 * t)
        + 0.24 * np.sin(2 * np.pi * 369.99 * t)
        + 0.24 * np.sin(2 * np.pi * 440.00 * t)
        + 0.18 * np.sin(2 * np.pi * 587.33 * t)
    ) * bloom_env
    write_wav(sfx_dir / "chain_snap.wav", to_stereo((snap * 0.65 + chord * 0.58), 0.008))


def align_words(whisper_words, script_text: str, clip_offset: float, clip_dur: float):
    ref_tokens = script_text.strip().split()
    if not ref_tokens:
        return []
    if not whisper_words:
        step = clip_dur / len(ref_tokens)
        return [
            {"text": tok, "start": round(clip_offset + k * step, 3), "end": round(clip_offset + (k + 1) * step, 3)}
            for k, tok in enumerate(ref_tokens)
        ]

    w_norm = [norm_tok(w["text"]) for w in whisper_words]
    r_norm = [norm_tok(t) for t in ref_tokens]
    sm = difflib.SequenceMatcher(None, r_norm, w_norm, autojunk=False)
    aligned = []
    for _, i1, i2, j1, j2 in sm.get_opcodes():
        r_slice = ref_tokens[i1:i2]
        w_slice = whisper_words[j1:j2]
        if not r_slice:
            continue
        if w_slice:
            t_start = clip_offset + w_slice[0]["start"]
            t_end = clip_offset + w_slice[-1]["end"]
        else:
            prev_end = aligned[-1]["end"] if aligned else clip_offset
            t_start = prev_end
            t_end = min(clip_offset + clip_dur, prev_end + 0.22 * len(r_slice))
        span = max(0.08 * len(r_slice), t_end - t_start)
        step = span / len(r_slice)
        for k, tok in enumerate(r_slice):
            aligned.append({
                "text": tok,
                "start": round(t_start + k * step, 3),
                "end": round(t_start + (k + 1) * step, 3),
            })
    return aligned


def build_phrases(words):
    phrases, buf = [], []
    for w in words:
        buf.append(w)
        joined = " ".join(x["text"] for x in buf)
        ends_punct = w["text"][-1:] in '.,!?;:—"'
        if len(buf) >= 4 or len(joined) >= 24 or ends_punct:
            phrases.append({"start": buf[0]["start"], "end": buf[-1]["end"], "text": joined, "words": buf})
            buf = []
    if buf:
        phrases.append({"start": buf[0]["start"], "end": buf[-1]["end"], "text": " ".join(x["text"] for x in buf), "words": buf})
    for i, p in enumerate(phrases):
        nxt = phrases[i + 1] if i + 1 < len(phrases) else None
        p["displayEnd"] = round(nxt["start"] - 0.03, 3) if (nxt and nxt["start"] - p["end"] < 0.55) else round(p["end"] + 0.18, 3)
    return phrases


async def main_async(lang: str, whisper_model_name: str):
    cfg = json.loads((ROOT / "config" / "shots.json").read_text(encoding="utf-8"))
    fps = int(cfg["meta"]["fps"])
    pad_sec = float(cfg["meta"].get("padSeconds", 0.30))
    end_pad = float(cfg["meta"].get("endPadSeconds", 0.95))
    lang_cfg = cfg["languages"][lang]
    voice = lang_cfg["voice"]
    shots_cfg = lang_cfg["shots"]

    out_dir = ROOT / "output"
    clips_dir = out_dir / f"clips_{lang}"
    sfx_dir = out_dir / f"sfx_{lang}"
    clips_dir.mkdir(parents=True, exist_ok=True)

    from faster_whisper import WhisperModel
    w_model = WhisperModel(whisper_model_name, device="cpu", compute_type="int8")

    timeline_shots = []
    all_words = []
    srt_entries = []
    cur_t = 0.0

    for idx, sh in enumerate(shots_cfg):
        mp3_path = clips_dir / f"shot_{idx:02d}.mp3"
        wav_path = clips_dir / f"shot_{idx:02d}.wav"

        ok = await synth_edge_tts(sh["narration"], voice, sh.get("rate", "-4%"), sh.get("pitch", "-3Hz"), mp3_path)
        if not ok:
            synth_fallback_tts(sh["narration"], lang, mp3_path)
        master_authority_voice(mp3_path, wav_path)

        clip_dur = get_duration(wav_path)
        pad = end_pad if idx == len(shots_cfg) - 1 else pad_sec
        shot_dur = clip_dur + pad

        start_f = int(round(cur_t * fps))
        end_f = int(round((cur_t + shot_dur) * fps))
        if end_f <= start_f:
            end_f = start_f + fps
        exact_start_t = start_f / fps
        exact_end_t = end_f / fps

        segs, _ = w_model.transcribe(str(wav_path), language=lang, word_timestamps=True, vad_filter=False)
        raw_w = []
        for s in segs:
            for w in (s.words or []):
                txt = (w.word or "").strip()
                if txt:
                    raw_w.append({"text": txt, "start": float(w.start), "end": float(w.end)})
        aligned_w = align_words(raw_w, sh["narration"], exact_start_t + 0.06, clip_dur)
        all_words.extend(aligned_w)
        srt_entries.append((idx + 1, exact_start_t + 0.06, exact_start_t + 0.06 + clip_dur, sh["narration"]))

        timeline_shots.append({
            "index": idx,
            "id": sh["id"],
            "scene": sh["scene"],
            "title": sh["title"],
            "sfx": sh.get("sfx", "low_whoosh"),
            "sfxDelay": float(sh.get("sfxDelay", 0.12)),
            "wav": str(wav_path.relative_to(ROOT)),
            "start_sec": round(exact_start_t, 4),
            "end_sec": round(exact_end_t, 4),
            "duration_sec": round(exact_end_t - exact_start_t, 4),
            "start_frame": start_f,
            "end_frame": end_f,
            "frame_count": end_f - start_f,
        })
        print(f"[audio] Shot {idx + 1:02d} ({sh['scene']}): {exact_start_t:5.2f}s -> {exact_end_t:5.2f}s ({end_f - start_f}f)")
        cur_t = exact_end_t

    total_frames = timeline_shots[-1]["end_frame"]
    total_dur = total_frames / fps

    synth_sfx_stems(sfx_dir, total_dur)
    master_wav = out_dir / f"master_audio_{lang}.wav"

    inputs = ["-y", "-i", str(sfx_dir / "ambient_bed.wav")]
    filters = ["[0:a]aresample=44100,aformat=channel_layouts=stereo,volume=-23dB[bed]"]
    labels = ["[bed]"]
    inp_idx = 1

    for sh in timeline_shots:
        ms = int(round((sh["start_sec"] + 0.06) * 1000))
        inputs.extend(["-i", str(ROOT / sh["wav"])])
        filters.append(f"[{inp_idx}:a]aresample=44100,aformat=channel_layouts=stereo,volume=1.05,adelay={ms}|{ms}[vo{sh['index']}]")
        labels.append(f"[vo{sh['index']}]")
        inp_idx += 1

        sfx_file = sfx_dir / f"{sh['sfx']}.wav"
        if sfx_file.exists():
            sfx_ms = max(20, int(round((sh["start_sec"] + sh["sfxDelay"]) * 1000)))
            inputs.extend(["-i", str(sfx_file)])
            filters.append(f"[{inp_idx}:a]aresample=44100,aformat=channel_layouts=stereo,volume=-12dB,adelay={sfx_ms}|{sfx_ms}[sf{sh['index']}]")
            labels.append(f"[sf{sh['index']}]")
            inp_idx += 1

    filters.append(
        f"{''.join(labels)}amix=inputs={len(labels)}:duration=first:normalize=0,"
        "loudnorm=I=-14:TP=-1.5:LRA=9[outa]"
    )
    subprocess.run(
        [
            "ffmpeg", *inputs,
            "-filter_complex", ";".join(filters),
            "-map", "[outa]",
            "-t", f"{total_dur:.4f}",
            "-ar", str(SR), "-ac", "2",
            str(master_wav),
        ],
        check=True,
    )

    phrases = build_phrases(all_words)
    timeline_payload = {
        "meta": {
            "language": lang,
            "voice": voice,
            "fps": fps,
            "total_frames": total_frames,
            "duration": round(total_dur, 4),
        },
        "keyWords": lang_cfg["keyWords"],
        "shots": timeline_shots,
        "phrases": phrases,
    }
    tl_path = out_dir / f"timeline_{lang}.json"
    tl_path.write_text(json.dumps(timeline_payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    srt_lines = [f"{num}\n{fmt_srt_time(st)} --> {fmt_srt_time(en)}\n{txt}\n" for num, st, en, txt in srt_entries]
    (out_dir / f"captions_{lang}.srt").write_text("\n".join(srt_lines), encoding="utf-8")
    print(f"[audio] Built {lang} ({voice} authority): {total_dur:.2f}s / {total_frames}f -> {master_wav}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--lang", choices=["en", "es"], required=True)
    ap.add_argument("--model", default="base")
    args = ap.parse_args()
    asyncio.run(main_async(args.lang, args.model))
