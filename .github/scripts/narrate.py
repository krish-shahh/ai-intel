"""Render a brief's narration with Kokoro (voice af_heart) into briefs/audio/<slug>/.

Usage: python narrate.py briefs/<slug>.canvas.json <model_dir>

Narration lines may mark pronunciation inline: [lives](/lˈɪvz/). Words whose sound
depends on meaning (lives, read, lead, ...) must carry a mark or be reworded; an
unmarked one skips that clip rather than risk saying it wrong. The reader falls back
to timed captions for any beat without a clip, so a failure here never blocks a brief.
"""
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import soundfile as sf
from kokoro_onnx import Kokoro

VOICE = "af_heart"
SPEED = 0.95
OVERRIDE = re.compile(r"\[([^\]]+)\]\(/([^/]+)/\)")
LEXICON = {
    "Character.AI's": "kˈæɹɪktɚ ˌeɪˈaɪz",
    "Character.AI": "kˈæɹɪktɚ ˌeɪˈaɪ",
    "OpenAI's": "ˌoʊpənˌeɪˈaɪz",
    "OpenAI": "ˌoʊpənˌeɪˈaɪ",
    "xAI": "ˌɛksˌeɪˈaɪ",
    "typed": "tˈaɪpt",
}
HETERONYMS = {
    "lives", "live", "read", "lead", "leads", "close", "closes", "record", "records", "present",
    "content", "minute", "wind", "tear", "wound", "object", "project", "produce", "refuse",
    "permit", "conduct", "contract", "contracts", "increase", "decrease", "row", "bass", "bow",
    "desert", "polish", "use", "uses", "excuse", "estimate", "estimates", "separate", "invalid",
}
# "read" as a noun ("the brief's own read") takes the default /ɹiːd/ sound.
ALLOWED = [re.compile(r"\b(own|quick|close|good) read\b", re.I)]
SAFE_ID = re.compile(r"^[\w-]+$")


def apply_lexicon(text):
    for word, ph in LEXICON.items():
        text = re.sub(rf"(?<![\[\w]){re.escape(word)}(?![\w\]])", f"[{word}](/{ph}/)", text)
    return text


def unmarked_heteronyms(text):
    plain = OVERRIDE.sub("", text)
    for pattern in ALLOWED:
        plain = pattern.sub("", plain)
    return sorted({w for w in re.findall(r"[A-Za-z]+", plain) if w.lower() in HETERONYMS})


def to_phonemes(kokoro, text):
    out, pos = [], 0
    for m in OVERRIDE.finditer(text):
        if m.start() > pos:
            out.append(kokoro.tokenizer.phonemize(text[pos:m.start()], "en-us"))
        out.append(m.group(2))
        pos = m.end()
    if pos < len(text):
        out.append(kokoro.tokenizer.phonemize(text[pos:], "en-us"))
    return " ".join(p.strip() for p in out if p.strip())


def main():
    spec_path, model_dir = Path(sys.argv[1]), Path(sys.argv[2])
    slug = spec_path.name.removesuffix(".canvas.json")
    spec = json.loads(spec_path.read_text())
    out_dir = spec_path.parent / "audio" / slug
    out_dir.mkdir(parents=True, exist_ok=True)
    kokoro = Kokoro(str(model_dir / "kokoro-v1.0.onnx"), str(model_dir / "voices-v1.0.bin"))
    rendered = skipped = 0
    for story in spec.get("stories", []):
        story_id = str(story.get("id", ""))
        if not SAFE_ID.match(story_id):
            continue
        beats = story.get("beats", [])
        if story.get("tier") != "lead":
            beats = beats[:1]
        for i, beat in enumerate(beats):
            line = apply_lexicon(str(beat.get("say", "")))
            # Spoken lines drop the source credits the caption shows: "(The Verge)".
            line = re.sub(r"\s*\((?:[A-Z][\w.&' -]{1,40})\)(?=[.,;:!?]|$)", "", line).strip()
            bad = unmarked_heteronyms(line)
            if not line or bad:
                print(f"skip {story_id}-{i}: unmarked {bad}" if bad else f"skip {story_id}-{i}: empty")
                skipped += 1
                continue
            samples, rate = kokoro.create(to_phonemes(kokoro, line), voice=VOICE, speed=SPEED, is_phonemes=True)
            with tempfile.NamedTemporaryFile(suffix=".wav") as wav:
                sf.write(wav.name, samples, rate)
                subprocess.run(
                    ["ffmpeg", "-loglevel", "error", "-y", "-i", wav.name, "-ac", "1", "-c:a", "aac", "-b:a", "40k",
                     "-movflags", "+faststart", str(out_dir / f"{story_id}-{i}.m4a")],
                    check=True,
                )
            rendered += 1
    print(f"rendered {rendered} clip(s), skipped {skipped}, into {out_dir}")


if __name__ == "__main__":
    main()
