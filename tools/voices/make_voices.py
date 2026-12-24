#!/usr/bin/env python3
"""Records the game's lines on your Mac with Phosphene (Qwen3-TTS). Free and offline.

  1. Open Phosphene and install Speech once (Audio > Speech).
  2. python3 tools/voices/make_voices.py --sample     one line per voice, to check you like them
     python3 tools/voices/make_voices.py              everything; stop any time, it carries on where it left off
     python3 tools/voices/make_voices.py --only vivian --redo    record one voice again
     python3 tools/voices/make_voices.py --work 3 --rest 4    record 3 minutes, cool 4, repeat

Uses Phosphene's ready-made voices only. Nobody's real voice is copied.
"""
import argparse, glob, json, os, pathlib, subprocess, sys, tempfile, time, urllib.error, urllib.request

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent.parent / "public" / "voices"
VOICES = {  # who: (preset, how to say it, speed)
    "vivian": ("serena", "A glamorous, self-assured woman in her forties. Low, velvety and teasing, smiling as she flirts, in no hurry.", 0.95),
    "marcus": ("aiden", "A confident, good-looking man in his thirties. Deep, smooth and playful, flirting with a grin.", 0.97),
    "mochi": ("ono_anna", "A tiny, adorable, mischievous cat character. Bright, cute and a little purry.", 1.05),
    "student": ("vivian", "Speak with a Singaporean English accent, syllable-timed and clipped. A polite, friendly young medical student.", 1.0),
    "regular": ("eric", "A friendly patient in a hospital bed. Warm, dry sense of humour, gently cheeky.", 1.0),
    "checks": ("uncle_fu", "Speak English with a heavy Turkish, Middle Eastern accent, rolled R sounds and hard consonants. A warm older professor, encouraging.", 0.97),
    "stripes": ("ryan", "Speak English with a mild British accent. A calm, warm, encouraging professor.", 1.0),
    "redtie": ("aiden", "Speak English with a strong Indian accent, like a professor from India. Dry and measured, secretly proud, encouraging.", 0.98),
}

def call(url, body=None, timeout=900):
    req = urllib.request.Request(url, json.dumps(body).encode() if body else None, {"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r)

def studio():
    urls = [os.environ["PHOSPHENE_URL"]] if os.environ.get("PHOSPHENE_URL") else []
    if not urls:
        records = sorted(glob.glob(os.path.expanduser("~/.phosphene/servers/*.json")), key=os.path.getmtime, reverse=True)
        urls = [f"http://127.0.0.1:{pathlib.Path(p).stem}" for p in records] + [f"http://127.0.0.1:{p}" for p in (8198, 8199)]
    for u in urls:
        try:
            if call(u.rstrip("/") + "/agents/info", timeout=3).get("app") == "phosphene":
                return u.rstrip("/")
        except (OSError, ValueError):
            pass
    sys.exit("Phosphene is not running. Open the Phosphene app, then run this again.")

def shrink(wav, dest):
    """Small AAC file every phone can play. afconvert comes with macOS."""
    part = dest.with_suffix(".part.m4a")
    subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "48000", str(wav), str(part)], check=True)
    part.replace(dest)

def index():
    ids = sorted(p.stem for p in OUT.glob("*.m4a") if not p.name.endswith(".part.m4a"))
    (OUT / "manifest.json").write_text(json.dumps(ids) + "\n")
    return len(ids)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", choices=VOICES, action="append")
    ap.add_argument("--sample", action="store_true", help="one line per voice")
    ap.add_argument("--redo", action="store_true", help="record again even if the file exists")
    ap.add_argument("--work", type=float, default=0, help="minutes of recording before a rest (0 = never rest)")
    ap.add_argument("--rest", type=float, default=5, help="minutes to let the Mac cool")
    a = ap.parse_args()
    lines = [l for l in json.loads((HERE / "lines.json").read_text()) if not a.only or l["who"] in a.only]
    if a.sample:
        lines = list({l["who"]: l for l in reversed(lines)}.values())
    OUT.mkdir(parents=True, exist_ok=True)
    todo = [l for l in lines if a.redo or not (OUT / f"{l['id']}.m4a").exists()]
    base = studio()
    print(f"{len(todo)} lines to record, {len(lines) - len(todo)} already done.")
    try:
        began = time.monotonic()
        for n, l in enumerate(todo, 1):
            if a.work and time.monotonic() - began >= a.work * 60:
                index()
                print(f"Cooling for {a.rest:g} minutes.")
                time.sleep(a.rest * 60)
                began = time.monotonic()
            voice, how, speed = VOICES[l["who"]]
            try:
                r = call(base + "/speech/generate", {"text": l["text"], "voice": voice, "instruct": how, "speed": speed, "seed": 7, "title": l["id"], "wait": True})
            except urllib.error.HTTPError as e:
                why = e.read().decode(errors="replace")
                if e.code == 409 and "not_installed" in why:
                    sys.exit("Speech is not installed in Phosphene yet. Open Audio > Speech, press Install (about 6 GB), then run this again.")
                print(f"  skipped {l['id']}: {why[:160]}")
                continue
            shrink(r["path"], OUT / f"{l['id']}.m4a")
            print(f"{n}/{len(todo)} {l['who']}: {l['text'][:60]}")
            if n % 20 == 0:
                index()
    except KeyboardInterrupt:
        print("\nStopped. Run it again to carry on.")
    finally:
        print(index(), "voice clips ready in public/voices.")

if __name__ == "__main__":
    main()
