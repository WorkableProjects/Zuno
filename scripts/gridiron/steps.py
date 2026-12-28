#!/usr/bin/env python3
"""Shoes on snow, on a soaked field and in dust, and a body going into them: cut from recordings, nothing is generated. Sources and
licenses (all CC0) are in public/sounds/gridiron/CREDITS.md. Needs numpy and ffmpeg. Usage: steps.py <folder with the unpacked sources>
Each file holds its sounds one after another, SLOT seconds apart; gmFieldSfx.ts plays one of them at a time."""
import glob, os, subprocess, sys
import numpy as np
SR = 44100
OUT = os.path.join(os.path.dirname(__file__), "../../public/sounds/gridiron")

def read(f, af="anull"):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-af", af, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)
def trim(x, long):
    e = np.convolve(np.abs(x), np.ones(220) / 220, "same"); at = max(0, int(np.argmax(e > 0.12 * e.max())) - 200)
    y = x[at:at + int(long * SR)].copy(); y = np.pad(y, (0, int(long * SR) - len(y))); n = int(0.09 * SR); y[-n:] *= np.linspace(1, 0, n) ** 1.5; y[:60] *= np.linspace(0, 1, 60)
    return y / max(np.abs(y).max(), 1e-6)
def write(name, parts, slot):
    n = int(slot * SR); x = np.zeros(n * len(parts))
    for i, p in enumerate(parts): x[i * n:i * n + min(n, len(p))] = p[:n] * 0.8
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-b:a", "96k", os.path.join(OUT, name + ".mp3")], input=x.astype(np.float32).tobytes(), check=True)
    print(name, len(parts), f"{len(x) / SR:.1f}s")

def main(d):
    snow = sorted(glob.glob(f"{d}/**/Corsica_S-Walking_on_snow_covered_gravel_[01]*.flac", recursive=True))[:12]
    sand = sorted(glob.glob(f"{d}/**/flac/Fantozzi-Sand*.flac", recursive=True))
    wet = [read(f, "highpass=f=90") for f in sorted(glob.glob(f"{d}/splash[12]_0.wav"))]
    steps = [trim(read(f, "highpass=f=70"), 0.42) for f in snow]
    write("steps-snow", steps, 0.5)
    write("steps-dust", [trim(read(f, "highpass=f=60"), 0.4) for f in sand], 0.5)
    # A shoe in standing water: the grass under it and the drops it throws, from different places in the same splashes.
    soft = [trim(read(f, "highpass=f=60,lowpass=f=2600"), 0.4) for f in sand]
    drops = []
    for x in wet:
        e = np.convolve(np.abs(x), np.ones(400) / 400, "same"); hits = np.argsort(e)[::-1]; used = []
        for h in hits:
            if all(abs(h - u) > 0.16 * SR for u in used): used.append(h)
            if len(used) == 4: break
        drops += [trim(x[max(0, u - 1500):], 0.4) for u in used]
    write("steps-wet", [0.45 * soft[i % len(soft)] + 0.75 * y for i, y in enumerate(drops)], 0.5)
    write("dive-wet", [trim(x, 1.5) for x in wet], 1.6)
    fall = []
    for i in range(3):
        y = np.zeros(int(0.9 * SR))
        for k, (a, g) in enumerate(((0, 1), (0.05, 0.8), (0.13, 0.7), (0.24, 0.45))): s = steps[(i * 4 + k) % len(steps)]; at = int(a * SR); y[at:at + len(s)] += g * s[:len(y) - at]
        fall.append(y / np.abs(y).max())
    write("dive-snow", fall, 1.0)
main(sys.argv[1])
