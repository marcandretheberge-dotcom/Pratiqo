"""Render the preview voices locally. See docs/yo/KOREAN_ARRIVAL_PREVIEW.md."""
import argparse
import json
from pathlib import Path

import lameenc
import numpy as np
from supertonic import TTS

root = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser()
parser.add_argument("model_dir", type=Path)
args = parser.parse_args()
lines = json.loads((root / "lib/yo/korean/arrival-lines.json").read_text(encoding="utf8"))
out = root / "public/audio/yo/ko/arrival-v1"
out.mkdir(parents=True, exist_ok=True)
tts = TTS(model="supertonic-3", model_dir=args.model_dir, auto_download=False,
          intra_op_num_threads=4, inter_op_num_threads=1)
voices = {role: tts.get_voice_style(style) for role, style in [("traveller", "F1"), ("staff", "M1")]}
for line in lines:
    dest = out / (line["id"] + ".mp3")
    if dest.exists():
        continue
    np.random.seed(417 + lines.index(line))
    wave, _ = tts.synthesize(line.get("spoken", line["ko"]), voices[line["role"]],
                             lang="ko", total_steps=12, speed=1.0)
    wave = wave.reshape(-1)
    peak = np.max(np.abs(wave))
    if not np.isfinite(wave).all() or peak < .01 or len(wave) < tts.sample_rate * .4:
        raise ValueError("Invalid recording: " + line["id"])
    encoder = lameenc.Encoder()
    encoder.set_channels(1)
    encoder.set_in_sample_rate(tts.sample_rate)
    encoder.set_bit_rate(96)
    encoder.set_quality(2)
    pcm = np.rint(wave * (28000 / peak)).astype("<i2")
    data = encoder.encode(pcm.tobytes()) + encoder.flush()
    with dest.open("xb") as target:
        target.write(data)
    print(line["id"], round(len(wave) / tts.sample_rate, 2), "s", flush=True)
