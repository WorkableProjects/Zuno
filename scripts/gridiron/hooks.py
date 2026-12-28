#!/usr/bin/env python3
"""The music of the openings, cut from published pieces by Kevin MacLeod (incompetech.com, CC BY 4.0).

Each package has one piece and each season another. This finds the strongest eight bars of a piece, starts them on
the beat, and writes public/sounds/gridiron/hooks/*.mp3, the tempo of each to hooks/tempo.json and the credit of each
to hooks/CREDITS.md. Needs numpy and ffmpeg. Usage: hooks.py <folder for the downloads>
"""
import json, os, subprocess, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np

PACKS = {
    "d3": "Movement Proposition", "cbs": "Take a Chance", "fox": "Full On", "nbc": "Heroic Age", "tnf": "The Complex",
    "espn": "Future Gladiator", "nfln": "Rocket Power", "netflix": "Undaunted", "yt": "Nonstop",
    "hs": "Militaire Electronic", "college": "Waunobe March", "zuno": "Voltaic", "prime": "At Launch",
    "classic": "Private Eye", "one": "Raving Energy", "vision": "Cut and Run", "press": "Hiding Your Reality",
    "arcade": "Rhinoceros", "chalk": "The Whip", "varsity": "I Got a Stick Arr Bryan Teoh", "gala": "Disco con Tutti",
}
SEASONS = {
    "christmas": "Jingle Bells", "halloween": "Graveyard Shift", "july4": "Americana", "stpatricks": "Galway",
    "thanksgiving": "Comin Round the Mountain", "wildcard": "Clenched Teeth", "divisional": "Prelude and Action",
    "conference": "Our Story Begins", "bowl": "The Curtain Rises",
}
BARS, TAIL, SR = 8, 1.5, 22050
OUT = os.path.join(os.path.dirname(__file__), "../../public/sounds/gridiron/hooks")
HOP = 256


def get(url, to):
    if not os.path.exists(to):
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "music-fetch/1.0"}), timeout=50) as r, open(to + ".part", "wb") as f:
            f.write(r.read())
        os.rename(to + ".part", to)
    return to


def read(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


def onsets(x):
    n = (len(x) - 1024) // HOP
    w = np.hanning(1024)
    mag = np.array([np.log1p(60 * np.abs(np.fft.rfft(w * x[i * HOP:i * HOP + 1024]))) for i in range(n)])
    d = np.maximum(0, np.diff(mag, axis=0)).sum(1)
    low = np.maximum(0, np.diff(mag[:, :8], axis=0)).sum(1)
    return d / (d.mean() + 1e-9), low / (low.mean() + 1e-9)


def cut(name, title, info, folder, season):
    piece = info[title]
    x = read(get("https://incompetech.com/music/royalty-free/mp3-royaltyfree/" + urllib.parse.quote(piece["filename"]), os.path.join(folder, name + ".mp3")))
    env, low = onsets(x)
    fps, best = SR / HOP, None
    said = float(piece["bpm"])
    loud = np.array([np.sqrt(np.mean(x[i * HOP:i * HOP + HOP] ** 2)) for i in range(len(env))])
    total = np.cumsum(loud)
    peak = np.maximum(env, np.maximum(np.roll(env, 1), np.roll(env, -1)))
    deep = np.maximum(low, np.maximum(np.roll(low, 1), np.roll(low, -1)))
    for bpm in said * np.linspace(0.985, 1.015, 25):
        beat = 60 / bpm * fps
        need = int(BARS * 4 * beat + TAIL * fps)
        steps = np.arange(BARS * 4) * beat
        starts = np.arange(1, max(2, len(env) - need), 2)
        at = (starts[:, None] + steps[None, :]).astype(int)
        at = np.minimum(at, len(env) - 1)
        on, first = peak[at].mean(1), deep[at[:, ::4]].mean(1)
        body = (total[at[:, -1]] - total[at[:, 0]]) / (at[:, -1] - at[:, 0] + 1) / (loud.max() * 0.5 + 1e-9)
        score = on + 0.7 * first + 2.2 * body + 0.35 * np.minimum(4.0, peak[at[:, 0]])
        k = int(np.argmax(score))
        if best is None or score[k] > best[0]:
            best = (score[k], bpm, float(starts[k]), on[k], body[k])
    _, bpm, s, on, body = best
    # The start is set to the very attack, so that nothing is cut off and the first cut is on it.
    mid = int(s * HOP) + 512
    near = x[max(0, mid - 1200):mid + 1200]
    rise = np.convolve(np.abs(near), np.ones(64) / 64, "same")
    begin = max(0, max(0, mid - 1200) + int(np.argmax(np.diff(rise[::16]))) * 16 - 110) / SR
    long = BARS * 240 / bpm + TAIL
    out = os.path.join(OUT, f"{'season-' if season else ''}{name}.mp3")
    keep = 9.0 if season else long
    fade = 1.35
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{begin:.4f}", "-t", f"{keep:.3f}", "-i", os.path.join(folder, name + ".mp3"), "-af",
                    f"loudnorm=I=-15:TP=-1.5:LRA=9,afade=t=in:d=0.004,afade=t=out:st={keep - fade:.3f}:d={fade}:curve=qsin", "-ar", "44100", "-b:a", "128k", "-map_metadata", "-1", out], check=True)
    return name, round(bpm, 2), round(begin, 2), round(float(on), 2), round(float(body), 2), title


def main():
    folder = sys.argv[1]
    os.makedirs(folder, exist_ok=True)
    pieces = json.load(open(get("https://incompetech.com/music/royalty-free/pieces.json", os.path.join(folder, "pieces.json"))))
    info = {p["title"].strip(): p for p in pieces}
    jobs = [(n, t, False) for n, t in PACKS.items()] + [(n, t, True) for n, t in SEASONS.items()]
    for _, t, _ in jobs:
        assert "/by/4.0" in info[t]["license"], t
    with ThreadPoolExecutor(4) as pool:
        done = list(pool.map(lambda j: cut(j[0], j[1], info, folder, j[2]), jobs))
    for d in done:
        print(*d)
    json.dump({d[0]: d[1] for d in done[:len(PACKS)]}, open(os.path.join(OUT, "tempo.json"), "w"), indent=1)
    lines = [f"- `{'season-' if s else ''}{n}.mp3`: \"{t}\" by Kevin MacLeod (incompetech.com), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)" for n, t, s in jobs]
    open(os.path.join(OUT, "CREDITS.md"), "w").write("# Music of the openings\n\nWritten and recorded by Kevin MacLeod. Each file is a part of the piece, leveled and faded at the end; nothing else was changed. Cut by `scripts/gridiron/hooks.py`.\n\n" + "\n".join(lines) + "\n")


main()
