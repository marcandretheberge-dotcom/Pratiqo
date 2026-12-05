"""Render the authored Montevideo scripts locally. No credentials or hosted voice API."""
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
import onnxruntime as ort
import soundfile as sf
from kokoro_onnx import Kokoro


def main(model, voices):
    root = Path(__file__).resolve().parents[2]
    lines = json.loads(subprocess.check_output([
        "node", "--import", "tsx", "-e",
        "console.log(JSON.stringify(require('./lib/yo/spanish/montevideoArrival').phrases))"
    ], cwd=root))
    options = ort.SessionOptions()
    options.intra_op_num_threads = 3
    engine = Kokoro.from_session(ort.InferenceSession(model, options, providers=["CPUExecutionProvider"]), voices)
    folder = root / "public/audio/yo/es/montevideo"
    folder.mkdir(parents=True, exist_ok=True)
    for key, phrase in lines.items():
        samples, rate = engine.create(phrase["es"], voice="ef_dora", lang="es-419", speed=0.94)
        if not np.isfinite(samples).all() or len(samples) < rate // 4 or np.abs(samples).max() < 0.01:
            raise ValueError(f"Empty or invalid recording: {key}")
        sf.write(folder / f"{key}.mp3", samples, rate, format="MP3")
        print(key, round(len(samples) / rate, 1), flush=True)


if __name__ == "__main__":
    main(*sys.argv[1:])
