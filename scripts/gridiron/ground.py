"""The ground on game day: horns, bells, sticks, organs, drumlines, whistles, fireworks, and the wall of noise on a third down.
Everything is worked out here from sine waves and noise, and from the crowd recordings that are already in the game. One file and a list."""
import json, subprocess, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve
src, out, listing, wall = sys.argv[1:5]
SR = 32000
r = np.random.default_rng(12)
def band(x, a, b): return sosfilt(butter(2, [a, b], "band", fs=SR, output="sos"), x)
def low(x, a): return sosfilt(butter(2, a, "low", fs=SR, output="sos"), x)
def high(x, a): return sosfilt(butter(2, a, "high", fs=SR, output="sos"), x)
def T(s): return np.arange(int(s * SR)) / SR
def bowl(x, wet=.35, long=1.3):
    n = int(long * SR); ir = r.normal(size=n) * np.exp(-np.arange(n) / SR * 4.2); ir = low(ir, 3200); ir[:int(.05 * SR)] *= .1; ir /= np.sqrt(np.sum(ir ** 2))
    y = np.concatenate([x, np.zeros(n)]); return y + wet * fftconvolve(y, ir)[:len(y)]
def norm(x, p=.85): return x / (np.max(np.abs(x)) + 1e-9) * p
def put(y, at, x):
    i = max(0, int(at * SR)); e = min(len(y), i + len(x))
    if e > i: y[i:e] += x[:e - i]
S = {}
# air horns, big and small
for n, (f, secs) in enumerate([(311, 1.1), (392, .7), (466, .45), (277, 1.6)]):
    t = T(secs); y = sum(np.sign(np.sin(2 * np.pi * f * k * t + .3 * np.sin(2 * np.pi * 6 * t))) / k for k in (1, 1.26, 1.5)); S[f"airhorn{n+1}"] = bowl(band(y, 250, 5200) * np.minimum(1, t * 60) * np.minimum(1, (secs - t) * 14), .3)
def bell(f, secs=.5): t = T(secs); return sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * d) for k, a, d in [(1, 1, 9), (1.51, .8, 11), (2.2, .5, 16), (3.4, .35, 24)]) + .3 * r.normal(size=len(t)) * np.exp(-t * 160)
for n, (f, gap, cnt) in enumerate([(560, .19, 14), (690, .15, 18), (480, .24, 10), (820, .11, 22)]):
    y = np.zeros(int((gap * cnt + .8) * SR))
    for i in range(cnt): put(y, i * gap + r.normal() * .012, bell(f * (1 + r.normal() * .004)) * (.7 + .3 * r.random()))
    S[f"cowbell{n+1}"] = bowl(y, .3)
def stick(): t = T(.09); return band(r.normal(size=len(t)), 260, 2600) * np.exp(-t * 60)
for n, (rate, secs) in enumerate([(2.2, 4), (3.4, 4), (5.5, 3)]):
    y = np.zeros(int((secs + .5) * SR))
    for p in range(60):
        o = r.normal() * .03
        for i in range(int(rate * secs)): put(y, max(0, i / rate + o + r.normal() * .012), stick() * r.random())
    S[f"sticks{n+1}"] = bowl(y, .4)
def clap(): t = T(.05); return band(r.normal(size=len(t)), 700, 3800) * np.exp(-t * 110)
def stomp(): t = T(.28); return np.sin(2 * np.pi * (62 - 40 * t) * t) * np.exp(-t * 16) + .3 * low(r.normal(size=len(t)), 300) * np.exp(-t * 30)
for n, (pat, beat) in enumerate([("SS C ", .27), ("S C S CC", .24), ("C C CCC CCCC CC", .2), ("SSS C C", .23)]):
    y = np.zeros(int((len(pat) * beat * 3 + .6) * SR))
    for rep in range(3):
        for i, c in enumerate(pat):
            if c == " ": continue
            for p in range(46): put(y, max(0, (rep * len(pat) + i) * beat + r.normal() * .018), (clap() if c == "C" else stomp() * .4) * r.random())
    S[f"stomp{n+1}"] = bowl(y, .45)
# a clap that gets faster until everybody has lost it
y = np.zeros(int(6 * SR)); at = 0.; g = .7
while at < 5.4:
    for p in range(40): put(y, max(0, at + r.normal() * .02), clap() * r.random())
    at += g; g = max(.09, g * .87)
S["build"] = bowl(y, .4)
def pipe(f, secs): t = T(secs); return sum(a * np.sin(2 * np.pi * f * k * t) for k, a in [(1, 1), (2, .6), (3, .3), (4, .25), (.5, .4)]) * np.minimum(1, t * 90) * np.minimum(1, (secs - t) * 40)
N = lambda m: 440 * 2 ** ((m - 69) / 12)
RIFF = {"organ1": [(60, .16), (64, .16), (67, .16), (72, .34), (67, .16), (72, .7)], "organ2": [(67, .2), (67, .2), (72, .4), (71, .2), (72, .2), (74, .7)], "organ3": [(60, .14), (60, .14), (63, .14), (65, .3), (63, .14), (65, .14), (67, .6)], "organ4": [(55, .3), (60, .3), (64, .3), (67, .3), (64, .15), (67, .8)],
        "organ5": [(48, .25), (0, .1), (48, .25), (0, .1), (51, .25), (0, .1), (53, .7)], "organ6": [(72, .12), (71, .12), (70, .12), (69, .12), (68, .12), (67, .6)]}
for k, notes in RIFF.items(): S[k] = bowl(np.concatenate([pipe(N(m), d) + .5 * pipe(N(m + 4 if m % 12 in (0, 5, 7) else m + 3), d) if m else np.zeros(int(d * SR)) for m, d in notes]), .4)
def snare(v=1): t = T(.16); return v * (high(r.normal(size=len(t)), 1500) * np.exp(-t * 34) + .5 * np.sin(2 * np.pi * 190 * t) * np.exp(-t * 40))
def bass(v=1): t = T(.45); return v * np.sin(2 * np.pi * (74 - 34 * t) * t) * np.exp(-t * 9)
def cym(): t = T(1.1); return .5 * high(r.normal(size=len(t)), 5000) * np.exp(-t * 4)
for n, (sn, bs, bpm) in enumerate([("x..xx.x.xx.xx.x.", "X...X...X.X.X...", 116), ("xxxxx.xxx.xxx.xx", "X..X..X...X..X..", 124), ("x.x.xx.xx.x.xxxx", "X...X..XX...X..X", 108), ("xx.xx.xx.xx.x.x.", "X.X...X.X.X...X.", 132), ("....x.......x...", "X.X...X.X.X...X.", 96)]):
    st = 60 / bpm / 4; y = np.zeros(int((st * 32 + 1.2) * SR))
    for rep in range(2):
        for i in range(16):
            if sn[i] == "x": put(y, (rep * 16 + i) * st, snare(.4 + .5 * (i % 4 == 0)))
            if bs[i] == "X": put(y, (rep * 16 + i) * st, bass(1.1))
    put(y, st * 32 - .02, cym()); S[f"drumline{n+1}"] = bowl(y, .35)
# two fingers in the mouth
for n, path in enumerate([[2300, 3100, 2500], [1900, 2900], [2600, 2600, 3300, 2200], [2100, 3300, 3300], [2800, 2300, 3000]]):
    secs = .3 + .13 * len(path); t = T(secs); f = np.interp(t, np.linspace(0, secs, len(path)), path); S[f"fingers{n+1}"] = bowl((np.sin(2 * np.pi * np.cumsum(f) / SR) + .06 * r.normal(size=len(t))) * np.minimum(1, t * 50) * np.minimum(1, (secs - t) * 25), .4)
for n in range(4):
    y = np.zeros(int(3.2 * SR))
    for i in range(1 + n): t = T(1.2); put(y, .1 + i * .36 + r.random() * .1, (low(r.normal(size=len(t)), 260) * 3 + .5 * low(r.normal(size=len(t)), 1800) * np.exp(-t * 9)) * np.exp(-t * 4.5))
    t = T(1.4); put(y, .5, .12 * high(r.normal(size=len(t)), 2500) * (r.random(len(t)) > .93) * np.exp(-t * 2)); S[f"firework{n+1}"] = bowl(y, .5, 1.8)
t = T(1.8); S["cannon"] = bowl(low(r.normal(size=len(t)), 180) * 4 * np.exp(-t * 5) + r.normal(size=len(t)) * np.exp(-t * 60), .5, 2)
for n, secs in enumerate([1.4, 2.2]): t = T(secs); S[f"rattle{n+1}"] = bowl(band(r.normal(size=len(t)), 900, 5000) * (np.sin(2 * np.pi * 23 * t) > .4) * np.minimum(1, (secs - t) * 8), .25)
for n, f in enumerate([110, 98]): t = T(2.2); S[f"foghorn{n+1}"] = bowl(low(sum(np.sign(np.sin(2 * np.pi * f * k * t)) / (k + 1) for k in (1, 1.5, 2)), 900) * np.minimum(1, t * 6) * np.minimum(1, (2.2 - t) * 4), .5, 2)
def load(name):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{src}/{name}.mp3", "-ac", "1", "-ar", str(SR), "/tmp/_g.wav"], check=True); x, _ = sf.read("/tmp/_g.wav"); return x
# The stands in more moods, out of the recordings: another speed is another crowd.
def at_speed(x, k): return np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), x)
def fade(x, a=.05, b=.6): t = np.arange(len(x)) / SR; return x * np.minimum(1, t / a) * np.minimum(1, (t[-1] - t) / b + 1e-6)
for name, base, k, a in [("rise1", "cheer", .82, 1.1), ("rise2", "cheer2", .9, .8), ("rise3", "roar", 1.12, 1.4), ("pop1", "cheer", 1.22, .02), ("pop2", "cheer2", 1.3, .02), ("pop3", "roar", 1.3, .04), ("moan1", "groan", .85, .05), ("moan2", "groan", 1.12, .05), ("moan3", "boo", .82, .4), ("wow1", "gasp", .8, .03), ("wow2", "gasp", 1.2, .02), ("boo2", "boo", 1.14, .15), ("deep", "roar", .76, .3)]:
    S[name] = fade(at_speed(load(base), k), a)
clips, all_, at = [], [], 0.
for k, y in S.items():
    y = norm(y); e = int(.05 * SR); y[-e:] *= np.linspace(1, 0, e)
    clips.append({"name": k, "at": round(at, 3), "len": round(len(y) / SR, 3)}); pad = np.zeros(int(.1 * SR)); all_ += [y, pad]; at += (len(y) + len(pad)) / SR
sf.write("/tmp/_ground.wav", np.concatenate(all_), SR); subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "/tmp/_ground.wav", "-ac", "1", "-c:a", "libmp3lame", "-q:a", "6", out], check=True)
json.dump(clips, open(listing, "w"), indent=0)
# The wall: seventy thousand people at once, with no beginning and no end. The recordings over each other at many speeds.
L = int(14 * SR); X = int(2 * SR); y = np.zeros(L + X)
for name, k, g in [("roar", 1, 1), ("roar", .87, .9), ("roar", 1.09, .9), ("cheer", .93, .7), ("cheer2", 1.05, .7), ("crowd", 1.1, .8), ("cheer", 1.16, .5)]:
    x = at_speed(load(name), k); mid = x[int(len(x) * .22):int(len(x) * .72)]; w = np.hanning(len(mid)); p = 0
    while p < L + X: put(y, p / SR, mid * w * g * (.8 + .4 * r.random())); p += int(len(mid) * .42)
env = np.sqrt(np.convolve(y ** 2, np.ones(SR // 3) / (SR // 3), "same")) + 1e-6; y = y / env ** .7
y[:X] = y[:X] * np.sqrt(np.linspace(0, 1, X)) + y[L:L + X] * np.sqrt(np.linspace(1, 0, X)); y = norm(np.tanh(1.6 * norm(y[:L], 1)), .8)
sf.write("/tmp/_wall.wav", y, SR); subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "/tmp/_wall.wav", "-ac", "1", "-c:a", "libmp3lame", "-q:a", "5", wall], check=True)
print(len(clips), "sounds", round(at, 1), "seconds")
