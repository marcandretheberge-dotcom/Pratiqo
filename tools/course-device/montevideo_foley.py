"""Two original, optional sound illustrations, not location recordings."""
from pathlib import Path
import numpy as np
import soundfile as sf

folder = Path(__file__).resolve().parents[2] / "public/audio/yo/es/montevideo"
rate = 24000
rng = np.random.default_rng(417)
t = np.arange(rate * 5) / rate
noise = rng.normal(size=len(t))
fade = np.minimum(np.minimum(t / .55, (t[-1] - t) / .9), 1)
wash = np.convolve(noise, np.ones(26) / 26, mode="same")
waves = wash * (.17 + .72 * np.sin(t * 1.7 - .7) ** 4)
fire = np.convolve(noise, np.ones(14) / 14, mode="same") * .065
for start in rng.integers(0, len(t) - 800, 52):
    fire[start:start+800] += noise[start:start+800] * np.exp(-np.arange(800) / 38) * rng.uniform(.1, .43)
for name, samples in [("rambla-wash", waves), ("parrilla-fire", fire)]:
    samples = samples * fade
    sf.write(folder / (name + ".mp3"), .38 * samples / np.abs(samples).max(), rate, format="MP3")
