"""Renders "Zuno Home", the theme of the home screen, to public/music/background/Zuno Home.mp3.

Everything is synthesized here, so the piece is Zuno's own. It is in D major like the interface sounds (src/lib/sfx.ts), so a
menu tap over it is always in key. 60 bpm, 32 bars of 4: pads breathe through the whole piece, a bell line comes and goes, a soft
pulse carries the middle. It ends where it began. Needs numpy and ffmpeg:  python3 scripts/zuno-home-theme.py
"""
import subprocess, sys
import numpy as np

SR, BEAT, BARS = 44100, 1.0, 32
N = int(SR * (BARS * 4 * BEAT))
rng = np.random.default_rng(12)
mix, send = np.zeros((2, N + SR * 8)), np.zeros((2, N + SR * 8))
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def put(sig, at, pan=0.0, dry=1.0, wet=0.3):
    i = int(at * SR)
    sig = sig[: mix.shape[1] - i]
    g = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)])[:, None]
    mix[:, i : i + len(sig)] += g * sig * dry
    send[:, i : i + len(sig)] += g * sig * wet

def env(n, a, r):
    e = np.ones(n); a, r = int(a * SR), int(r * SR)
    e[:a] = np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    e[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return e

def pad(m, at, dur, level, pan):
    """Eight slightly detuned voices, each a few soft harmonics whose brightness swells and falls."""
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m)
    bright = 0.35 + 0.65 * np.sin(np.pi * t / dur) ** 2
    for k in range(4):
        d = 2 ** (((k - 1.5) * 4.5) / 1200); ph = rng.uniform(0, 6.28, 6)
        wob = 1.6 * np.sin(2 * np.pi * (0.11 + 0.03 * k) * t + ph[5])
        s = sum(np.sin(2 * np.pi * f * d * h * t + ph[h - 1] + wob * h * 0.4) / h ** 1.7 * (bright ** (h - 1)) for h in range(1, 6))
        put(s * env(n, 2.2, 3.4) * level / 4, at, pan + (k - 1.5) * 0.35, 1, 0.5)

def bell(m, at, level, pan=0.0):
    n = int(4.5 * SR); t = np.arange(n) / SR; f = hz(m)
    s = np.sin(2 * np.pi * f * t + 0.8 * np.exp(-t * 5) * np.sin(2 * np.pi * f * 2 * t)) * np.exp(-t * 1.5)
    s += 0.2 * np.sin(2 * np.pi * f * 2.003 * t) * np.exp(-t * 3.4) + 0.05 * np.sin(2 * np.pi * f * 3.01 * t) * np.exp(-t * 7)
    s *= np.minimum(1, t / 0.006)
    put(s * level, at, pan, 0.8, 0.9)
    for r in range(1, 4):  # echoes, a dotted eighth apart, crossing over
        put(s * level * 0.34 ** r, at + r * 0.75, -pan * (1 if r % 2 else -1), 0.7, 0.8)

def pulse(m, at, level):
    n = int(0.9 * SR); t = np.arange(n) / SR; f = hz(m)
    s = (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t) * np.exp(-t * 9)) * np.exp(-t * 4.2) * np.minimum(1, t / 0.012)
    put(s * level, at, 0, 1, 0.15)

def air(at, dur, level):
    n = int(dur * SR); w = np.fft.rfft(rng.standard_normal(n)); fr = np.fft.rfftfreq(n, 1 / SR)
    s = np.fft.irfft(w * np.exp(-((np.log2(np.maximum(fr, 1) / 1400)) ** 2) / 1.1), n)
    put(s / np.abs(s).max() * np.sin(np.linspace(0, np.pi, n)) ** 2 * level, at, rng.uniform(-0.6, 0.6), 0.6, 0.8)

# Four-bar phrases, one chord every two bars: Dmaj9, Bm11, Gmaj9, A6sus. The second half turns through Em9 and F#m7.
A = [(38, [57, 62, 66, 76]), (35, [57, 62, 66, 73]), (43, [59, 62, 66, 69]), (45, [59, 62, 64, 73])]
B = [(40, [55, 62, 66, 71]), (42, [57, 61, 64, 73]), (43, [59, 62, 66, 74]), (45, [57, 62, 64, 71])]
for i, (root, notes) in enumerate(A + A + B + A):
    at = i * 8 * BEAT
    pad(root, at, 10.5, 0.17, 0)
    pad(root + 12, at, 10.5, 0.10, 0)
    for k, m in enumerate(notes):
        pad(m, at + k * 0.18, 10.3, 0.085, (k - 1.5) * 0.35)
    air(at + 5, 5, 0.018)
    if 3 <= i <= 13:  # the pulse
        for b in range(8):
            pulse(root + (0 if b % 4 == 0 else 12), at + b, 0.15 if b % 4 == 0 else 0.07)

# The bell line: (beat, note). The first three notes are the ones that open the door in the welcome sound.
LINE = [(0, 74), (1.5, 78), (3, 81), (9, 85), (11, 81), (17, 83), (18.5, 78), (21, 81), (25, 76), (28, 78)]
ANSWER = [(1, 79), (3, 83), (6, 81), (9, 76), (11.5, 81), (17, 86), (19, 83), (21.5, 78), (26, 81), (29, 76)]
for start, line, level in [(8, LINE[:3], 0.10), (32, LINE, 0.12), (64, ANSWER, 0.13), (96, LINE[:8], 0.09)]:
    for j, (b, m) in enumerate(line):
        bell(m, start + b, level * (0.8 + 0.2 * (j % 3 == 0)), (-0.45, 0.35, 0.1)[j % 3])

# A long, dark, wide room.
L = int(4.2 * SR); tt = np.arange(L) / SR
size = 1 << int(np.ceil(np.log2(mix.shape[1] + L)))
out = mix.copy()
for ch in range(2):
    ir = rng.standard_normal(L) * np.exp(-tt * 1.5); spec = np.fft.rfft(ir)
    fr = np.fft.rfftfreq(L, 1 / SR); ir = np.fft.irfft(spec / (1 + (fr / 2600) ** 2) * (fr > 140), L)
    ir /= np.sqrt((ir ** 2).sum())
    out[ch] += 0.55 * np.fft.irfft(np.fft.rfft(send[ch], size) * np.fft.rfft(ir, size), size)[: out.shape[1]]
out = out[:, :N]
fade = np.ones(N); f = int(5 * SR); fade[-f:] = np.cos(np.linspace(0, np.pi / 2, f)) ** 2
fade[: SR // 2] = np.linspace(0, 1, SR // 2)
out = np.tanh(out * fade / np.abs(out).max() * 1.1) * 0.85
pcm = (out.T * 32767).astype("<i2").tobytes()
dest = sys.argv[1] if len(sys.argv) > 1 else "public/music/background/Zuno Home.mp3"
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af", "loudnorm=I=-18:TP=-1.5:LRA=9", "-ar", "44100", "-b:a", "112k", "-map_metadata", "-1", dest], input=pcm, check=True)
