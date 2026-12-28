"""Cuts the weather of Gridiron GM out of field recordings from Freesound, one recording for each kind of weather. Nothing is generated.
Every source is CC0 1.0 (checked on its page; the list is in public/sounds/gridiron/CREDITS.md). Needs ffmpeg and numpy.
Run: python3 scripts/gridiron/weather.py <folder for the downloads>"""
import os, subprocess, sys
import numpy as np
SR, LONG, FADE, MORE = 44100, 20.0, 3.0, 0.3
OUT = os.path.join(os.path.dirname(__file__), "../../public/sounds/gridiron")
#        preview on cdn.freesound.org/previews, from second, high-pass (handling and traffic rumble)
LOOPS = {
    "drizzle": ("551/551310_1224849", 14, 150), "rain": ("848/848030_13183432", 93, 90), "downpour": ("827/827255_12262933", 63, 50), "storm": ("645/645918_5902878", 0.5, 45),
    "flurries": ("450/450237_612689", 75, 160), "snow": ("719/719961_2247456", 92, 120), "blizzard": ("505/505999_7846219", 85, 45),
    "breezy": ("434/434079_1661766", 36, 80), "gale": ("876/876000_19205925", 2, 45), "dust": ("627/627055_2677090", 70, 70),
}
HITS = {"thunder1": ("574/574412_97550", 0, 12), "thunder2": ("574/574416_97550", 0, 14), "thunder3": ("717/717909_97550", 2, 14)}

def fetch(folder, path):
    f = os.path.join(folder, path.split("/")[1].split("_")[0] + ".mp3")
    if not os.path.exists(f): subprocess.run(["curl", "-sfL", "-o", f, f"https://cdn.freesound.org/previews/{path}-hq.mp3"], check=True)
    return f
def read(f, at, long, hp):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(at), "-t", str(long), "-i", f, "-af", f"highpass=f={hp}:poles=2", "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
def write(name, x, rate):
    peak = np.abs(x).max()
    if peak > 0.89: x = np.where(np.abs(x) > 0.7, np.sign(x) * (0.7 + 0.19 * np.tanh((np.abs(x) - 0.7) / 0.19)), x)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "libmp3lame", "-b:a", rate, os.path.join(OUT, name + ".mp3")], input=x.astype(np.float32).tobytes(), check=True)
    print(name, f"{len(x) / SR:.1f}s rms {20 * np.log10(np.sqrt((x ** 2).mean())):.1f} dB peak {np.abs(x).max():.2f}")

def main(folder):
    n, k = int(LONG * SR), int(FADE * SR)
    for name, (path, at, hp) in LOOPS.items():
        x = read(fetch(folder, path), at, LONG + FADE + 0.5, hp)
        assert len(x) >= n + k, (name, len(x) / SR)
        # The end runs over into the beginning, at the same loudness throughout, so the loop has no seam.
        a = np.linspace(0, np.pi / 2, k)[:, None]
        loop = x[:n].copy(); loop[:k] = x[:k] * np.sin(a) + x[n:n + k] * np.cos(a)
        loop *= 10 ** (-24 / 20) / np.sqrt((loop ** 2).mean())
        # A little of the start again after the end: the player loops inside it, clear of what the encoder adds at the edges.
        write(f"sky-{name}", np.concatenate([loop, loop[:int(MORE * SR)]]), "80k")
    for name, (path, at, long) in HITS.items():
        x = read(fetch(folder, path), at, long, 30)
        fade = np.minimum(1, (len(x) - np.arange(len(x))) / (3 * SR))[:, None]
        write(name, x * fade * 0.89 / np.abs(x).max(), "80k")
main(sys.argv[1])
