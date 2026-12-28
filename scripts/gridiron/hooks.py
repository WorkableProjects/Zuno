#!/usr/bin/env python3
"""The music of the openings: published pieces by several composers, from free-stock-music.com, all CC BY.

One piece for each package, and one of its own for Christmas, Halloween and the big game. It is cut to begin on a beat of its
strongest part and runs under everything before the kickoff. Writes public/sounds/gridiron/hooks/*.mp3, the tempo of each to
tempo.json and the credits to CREDITS.md. Needs numpy and ffmpeg. Usage: hooks.py <folder for the downloads> [only these packages ...]
"""
import html, json, os, re, subprocess, sys, time
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
import numpy as np

SITE = "https://www.free-stock-music.com/"
AP, AN = "alex-productions-", "alexander-nakarada-"
PIECES = {
    "d3": AP + "united", "cbs": "fscm-productions-the-adventure-begins", "fox": AP + "titan", "nbc": AN + "main-theme-overture-the-grand-score",
    "tnf": "fsm-team-power", "espn": "jayjen-pratzapp-valiant", "nfln": AN + "chase", "netflix": AP + "burn-it-down", "yt": "fsm-team-racing",
    "hs": AP + "sport-rock-workout-hard", "college": AP + "empires", "zuno": AP + "atomic", "prime": "scott-buckley-legacy", "classic": AP + "hard-as-steel",
    "one": AP + "majestic", "vision": AP + "timeless", "press": AN + "legends", "arcade": "punch-deck-kinetic", "chalk": AP + "training-day",
    "varsity": AN + "guitar-hero", "gala": "scott-buckley-pathfinder",
    "tw": AP + "epic-cinematic-gaming-cyberpunk-reset", "sc": AP + "breaking-news", "colossus": AN + "the-great-battle",
    "season-christmas": AN + "carol-of-the-bells-rock-version", "season-halloween": AN + "hall-of-the-metal-king", "season-bowl": "hayden-folker-hero-theme",
    "season-july4": AP + "legendary-epic-heroic-cinematic-music-heroic", "season-thanksgiving": AP + "rise-again", "season-stpatricks": "punch-deck-i-cant-stop",
    "season-wildcard": AP + "savage", "season-divisional": AP + "champion", "season-conference": AP + "hearts-of-iron",
}
NFL = {"d3", "cbs", "fox", "nbc", "tnf", "espn", "nfln", "netflix", "yt", "tw", "sc", "colossus"}
SR, HOP, BARS = 22050, 256, 8
OUT = os.path.join(os.path.dirname(__file__), "../../public/sounds/gridiron/hooks")


def curl(url):
    return subprocess.run(["curl", "-s", "-L", "-m", "60", "-A", "Mozilla/5.0", "-e", SITE, SITE + url], capture_output=True, check=True).stdout


def fetch(job):
    """The recording, and what its own page says: title, composer and license."""
    folder, slug = job
    kept, page = os.path.join(folder, slug + ".html"), ""
    for turn in range(4):
        page = open(kept).read() if os.path.exists(kept) else curl(slug + ".html").decode("utf8", "ignore")
        if "Artist / Author" in page:
            open(kept, "w").write(page)
            break
        time.sleep(2 + 2 * turn)
    else:
        raise SystemExit(f"{slug}: no such page ({len(page)} characters)")
    f = os.path.join(folder, slug + ".mp3")
    if not os.path.exists(f) or os.path.getsize(f) < 200_000:
        with open(f, "wb") as o:
            o.write(curl(re.search(r"/music/[^'\"]+/" + re.escape(slug) + r"\.mp3", page).group(0).lstrip("/")))
    head = html.unescape(re.search(r"<title>([^<]+)", page).group(1))
    title = re.split(r" by | \| ", head)[0]
    text = re.sub(r"\s+", " ", re.sub(r"<[^>]*>", " ", html.unescape(page)))
    by = re.search(r"Artist / Author : (.{2,60}?) (?:Website|Duration) :", text).group(1)
    # The block with the tempo and the quality is the track's own; the pieces listed under it have other licenses.
    lic = set(re.findall(r"Duration : [0-9:]+ BPM : ([0-9.]+) MP3 quality : [0-9]+ kbps (?:WAV quality : [^|]{0,40} )?License: Creative Commons / [^()|]{0,60}\(CC (BY[A-Z-]*) ([0-9.]+)", text))
    assert len(lic) == 1, (slug, lic)
    bpm, kind, version = lic.pop()
    return slug, (title.strip(), re.sub(r"\s*•\s*", " and ", by.replace(" (CreatorChords)", "")).strip(), f"{kind.lower()}/{version}", float(bpm))


def onsets(x):
    n = (len(x) - 1024) // HOP
    w = np.hanning(1024)
    mag = np.log1p(60 * np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(x, 1024)[::HOP][:n] * w, axis=1)))
    d, low = np.maximum(0, np.diff(mag, axis=0)).sum(1), np.maximum(0, np.diff(mag[:, :8], axis=0)).sum(1)
    return d / d.mean(), low / low.mean()


def tempo(env, told):
    """The published tempo, or its double or half, made exact on the recording."""
    e = env - env.mean()
    n = 1 << int(np.ceil(np.log2(len(e) * 2)))
    ac = np.fft.irfft(np.abs(np.fft.rfft(e, n)) ** 2)[:len(e)]
    fps = SR / HOP
    k = 1 if told >= 90 else 2
    k = 0.5 if told >= 180 else k
    best = (0, 100)
    for bpm in np.arange(told * k * 0.985, told * k * 1.015, 0.02):
        lag = 60 * fps / bpm
        # A tempo that holds for a whole bar and for four of them, not only from one beat to the next.
        v = sum(k * np.interp(lag * m, np.arange(len(ac)), ac) for m, k in ((1, 1), (2, 1), (4, 1.6), (8, 1), (16, 1)))
        v *= 1 - 0.12 * abs(np.log2(bpm / 112))
        if v > best[0]:
            best = (v, bpm)
    return best[1]


def cut(job):
    folder, name, slug, told = job
    src = os.path.join(folder, slug + ".mp3")
    x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32)
    env, low = onsets(x)
    fps, bpm, secs = SR / HOP, tempo(env, told), len(x) / SR
    want = 82 if name in NFL or name.startswith("season") else 46
    keep = min(want, secs * 0.72)
    beat = 60 / bpm * fps
    loud = np.sqrt(np.convolve(x ** 2, np.ones(HOP) / HOP, "same")[::HOP][:len(env)] + 1e-12)
    total = np.concatenate([[0], np.cumsum(loud)])
    near = lambda a: np.maximum(a, np.maximum(np.roll(a, 1), np.roll(a, -1)))
    peak, deep = near(env), near(low)
    last = int(min(len(env) - BARS * 4 * beat - 2, (secs - keep) * fps))
    starts = np.arange(1, max(2, last))
    at = np.minimum((starts[:, None] + np.arange(BARS * 4)[None] * beat).astype(int), len(env) - 1)
    body = (total[at[:, -1]] - total[at[:, 0]]) / (at[:, -1] - at[:, 0]) / np.percentile(loud, 95)
    before = np.maximum(0, starts - int(2 * beat))
    jump = (total[np.minimum(starts + int(4 * beat), len(env) - 1)] - total[starts]) / (4 * beat) / (1e-6 + (total[starts] - total[before]) / np.maximum(1, starts - before))
    score = peak[at].mean(1) + 0.8 * deep[at[:, ::4]].mean(1) + 3 * body + 0.5 * np.minimum(5, peak[starts]) + 0.35 * np.minimum(4, jump)
    k = int(starts[np.argmax(score)])
    mid = k * HOP + 512
    piece = np.abs(x[max(0, mid - 1400):mid + 1400])
    rise = np.convolve(piece, np.ones(96) / 96, "same")[::16]
    begin = max(0, (max(0, mid - 1400) + int(np.argmax(np.diff(rise))) * 16 - 160) / SR)
    keep = min(keep, secs - begin)
    fade = 5.0
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{begin:.4f}", "-t", f"{keep:.3f}", "-i", src, "-af",
                    f"loudnorm=I=-14:TP=-1.5:LRA=9,afade=t=in:d=0.004,afade=t=out:st={keep - fade:.2f}:d={fade}:curve=qsin", "-ar", "44100", "-b:a", "112k", "-map_metadata", "-1", os.path.join(OUT, name + ".mp3")], check=True)
    return name, slug, round(float(bpm), 2), round(begin, 2), round(keep, 1), round(float(body[k - 1]), 2)


def main():
    folder = sys.argv[1]
    os.makedirs(folder, exist_ok=True)
    only = set(sys.argv[2:])
    with ThreadPoolExecutor(4) as p:
        lic = dict(p.map(fetch, [(folder, s) for n, s in PIECES.items() if not only or n in only]))
    for s, (_, _, l, _) in lic.items():
        assert l in ("by/3.0", "by/4.0"), (s, l)
    with ProcessPoolExecutor(4) as p:
        done = list(p.map(cut, [(folder, n, s, lic[s][3]) for n, s in PIECES.items() if not only or n in only]))
    for d in done:
        print(*d, *lic[d[1]])
    if only:
        # The others stay as they are, to the byte.
        kept = json.load(open(os.path.join(OUT, "tempo.json")))
        json.dump({**kept, **{d[0]: d[2] for d in done}}, open(os.path.join(OUT, "tempo.json"), "w"), indent=1)
        with open(os.path.join(OUT, "CREDITS.md"), "a") as f:
            for d in done:
                t, a, l, _ = lic[d[1]]
                f.write(f'- `{d[0]}.mp3`: "{t}" by {a}, [CC BY {l[3:]}](https://creativecommons.org/licenses/{l}/), {SITE}{d[1]}.html\n')
        return
    json.dump({d[0]: d[2] for d in done}, open(os.path.join(OUT, "tempo.json"), "w"), indent=1)
    rows = [f'- `{n}.mp3`: "{t}" by {a}, [CC BY {l[3:]}](https://creativecommons.org/licenses/{l}/), {SITE}{s}.html' for n, s in PIECES.items() for t, a, l, _ in [lic[s]]]
    open(os.path.join(OUT, "CREDITS.md"), "w").write("# Music of the openings\n\nMusic promoted by https://www.free-stock-music.com. Each file is a part of the piece, leveled and faded at the end; nothing else was changed. Cut by `scripts/gridiron/hooks.py`.\n\n" + "\n".join(rows) + "\n")


if __name__ == "__main__":
    main()
