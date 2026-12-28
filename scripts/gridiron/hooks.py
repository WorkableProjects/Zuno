"""The music that opens a broadcast: one score for each network and station, and a motif for each season.

Every note is written here. It is played by FluidR3_GM (Frank Wen, MIT license) through fluidsynth.
    apt-get install fluidsynth fluid-soundfont-gm ffmpeg && pip install mido
    python3 scripts/gridiron/hooks.py [names]
Eight bars and a last hit. The picture cuts on bars 0, 1, 3, 5 and 7 (src/games/gridiron/gmHook.ts has the same speeds).
"""
import os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
import mido

SF = "/usr/share/sounds/sf2/FluidR3_GM.sf2"
OUT = os.path.join(os.path.dirname(__file__), "../../public/sounds/gridiron/hooks")
TPB = 480
SCALES = {"min": [0, 2, 3, 5, 7, 8, 10], "maj": [0, 2, 4, 5, 7, 9, 11], "dor": [0, 2, 3, 5, 7, 9, 10], "mix": [0, 2, 4, 5, 7, 9, 10], "phr": [0, 1, 3, 5, 7, 8, 10], "lyd": [0, 2, 4, 6, 7, 9, 11]}
# Program numbers, General MIDI from 0.
I = dict(piano=0, ep=4, glock=9, vibes=11, marimba=12, tub=14, organ=16, church=19, acc=21, gtr=25, clean=27, mute=28, over=29, dist=30, abass=32, fbass=33, pick=34, slap=36, sbass=38, sbass2=39, violin=40, cello=42, trem=44, pizz=45, harp=46, timp=47, str=48, slow=49, synstr=50, choir=52, hit=55, trp=56, tbn=57, tuba=58, horn=60, brass=61, synbr=62, sax=66, clar=71, picc=72, flute=73, whis=78, square=80, saw=81, lead5=86, pad=89, sweep=95, banjo=105, fiddle=110, pipes=109, taiko=116, rev=119, bari=67)
KIT = dict(std=0, room=8, power=16, elec=24, tr808=25, jazz=32, orch=48)
# One bar of sixteenths. K kick, S snare, C clap, H hat, O open hat, R ride, T/t toms, X crash, B tambourine, L clave, r rim.
HIT = dict(K=36, S=38, C=39, H=42, O=46, R=51, T=45, t=41, X=49, B=54, L=75, r=37, G=52)

def spec(bpm, key, mode, kit, groove, bass, lead, second, pad, stab, chords, tune, **more):
    return dict(bpm=bpm, key=key, mode=mode, kit=kit, groove=groove, bass=bass, lead=lead, second=second, pad=pad, stab=stab, chords=chords, tune=tune, **more)

# A tune is two bars: (beat, length, step of the scale). Chords are steps of the scale, one a bar for bars 1 to 7.
HOOKS = {
    # Steel and a slow, heavy beat.
    "d3": spec(104, 38, "min", "tr808", dict(K="K..K..K...K.....", S="........S.......", H="H.HHH.H.HHH.HHHH"), "sbass", "tbn", "horn", "choir", "hit", [0, 0, 5, 3, 0, 5, 6], [(0, 1.5, 0), (1.5, .5, 2), (2, 1.5, 4), (3.5, .5, 3), (4, 1, 2), (5, 1, 4), (6, 2, 6)], ost="cello", ostp=[0, 0, 7, 0, 0, 7, 0, 5]),
    # A Sunday afternoon: full brass, bright, straight ahead.
    "cbs": spec(120, 46, "maj", "orch", dict(K="K...K...K...K...", S="....S..S....S.SS", X="X..............."), "tuba", "trp", "horn", "str", "brass", [0, 3, 4, 0, 5, 3, 4], [(0, .75, 4), (.75, .25, 4), (1, 1, 7), (2, .5, 6), (2.5, .5, 7), (3, 1, 8), (4, 1.5, 9), (5.5, .5, 8), (6, 1, 7), (7, 1, 4)], ost="str", ostp=[0, 4, 7, 4, 0, 4, 7, 4]),
    # A march that never lets go of the snare.
    "fox": spec(132, 43, "dor", "power", dict(K="K..KK...K..KK...", S="S.SSS.SSS.SSSSSS", T="..............T."), "pick", "tbn", "trp", "str", "brass", [0, 0, 6, 3, 0, 6, 4], [(0, .5, 0), (.5, .5, 0), (1, .5, 4), (1.5, .5, 4), (2, 1, 6), (3, 1, 4), (4, .5, 3), (4.5, .5, 4), (5, 1, 2), (6, 2, 0)], ost="over", ostp=[0, 0, 0, 0, 0, 0, 3, 5]),
    # Sunday night: strings that run, a band that rocks under them.
    "nbc": spec(138, 45, "min", "power", dict(K="K.....K.K.K.....", S="....S.......S...", H="H.H.H.H.H.H.H.H."), "pick", "violin", "trp", "slow", "over", [0, 5, 2, 6, 0, 5, 6], [(0, 1, 7), (1, .5, 6), (1.5, .5, 7), (2, 1.5, 9), (3.5, .5, 8), (4, 1, 7), (5, 1, 4), (6, 1, 6), (7, 1, 7)], ost="str", ostp=[0, 7, 12, 7, 3, 7, 12, 7]),
    # Neon.
    "tnf": spec(128, 41, "min", "elec", dict(K="K...K...K...K...", C="....C.......C...", O="..O...O...O...O.", H="H.HHH.HHH.HHH.HH"), "sbass2", "saw", "lead5", "sweep", "synbr", [0, 0, 3, 5, 0, 3, 6], [(0, .75, 0), (.75, .75, 2), (1.5, .5, 4), (2, .75, 6), (2.75, .75, 4), (3.5, .5, 2), (4, .75, 3), (4.75, .75, 4), (5.5, .5, 6), (6, 2, 7)], ost="square", ostp=[0, 12, 7, 12, 3, 12, 7, 10]),
    # Monday: a guitar, and brass that answers it.
    "espn": spec(112, 40, "mix", "power", dict(K="K..K....K.K.....", S="....S.......S..S", H="H.H.H.H.H.H.H.H."), "pick", "dist", "trp", "organ", "brass", [0, 6, 3, 0, 0, 6, 4], [(0, .5, 0), (.75, .25, 0), (1, .5, 2), (1.5, 1, 3), (3, .5, 2), (3.5, .5, 0), (4, .5, 6), (4.75, .25, 6), (5, 1, 7), (6.5, .5, 4), (7, 1, 0)], ost="mute", ostp=[0, 0, 12, 0, 10, 0, 7, 0]),
    # Drumline and a bass with a bounce.
    "nfln": spec(108, 43, "dor", "room", dict(K="K..K..K.K..K....", S="..SS.S.SS.SSS.SS", t="t.......t......."), "slap", "brass", "bari", "ep", "trp", [0, 0, 3, 3, 0, 4, 0], [(0, .25, 4), (.5, .25, 4), (1, .5, 6), (1.75, .75, 7), (3, .5, 6), (3.5, .5, 4), (4, .25, 3), (4.5, .25, 3), (5, .5, 4), (5.75, 1.25, 0)], ost="clean", ostp=[0, None, 7, None, 10, None, 7, 12]),
    # The lights are out in a cinema.
    "netflix": spec(96, 36, "min", "orch", dict(K="K.......K.......", t="t..t..t.t..t..tt", G="G..............."), "cello", "horn", "violin", "choir", "timp", [0, 0, 5, 5, 0, 5, 4], [(0, 3, 4), (3, 1, 3), (4, 3, 2), (7, 1, 4)], ost="trem", ostp=[0, 0, 3, 3, 0, 0, 5, 5]),
    # Something to nod to with a phone in your hand.
    "yt": spec(124, 48, "maj", "elec", dict(K="K...K...K...K...", C="....C.......C...", H="..H...H...H...HH"), "sbass", "marimba", "whis", "ep", "synbr", [0, 4, 5, 3, 0, 4, 3], [(0, .5, 4), (.5, .5, 4), (1, .5, 6), (1.5, .5, 7), (2.5, .5, 4), (3, 1, 2), (4, .5, 4), (4.5, .5, 4), (5, .5, 3), (5.5, .5, 2), (6, 2, 0)], ost="pizz", ostp=[0, 7, 4, 7, 12, 7, 4, 7]),
    # Nine kids, a tuba and a bass drum on a strap.
    "hs": spec(126, 46, "maj", "std", dict(K="K.......K.......", S="....S.S.....S.SS", X="X......."+"........"), "tuba", "trp", "clar", None, "tbn", [0, 0, 3, 4, 0, 3, 4], [(0, .5, 0), (.5, .5, 2), (1, 1, 4), (2, .5, 4), (2.5, .5, 5), (3, 1, 4), (4, .5, 5), (4.5, .5, 4), (5, .5, 3), (5.5, .5, 2), (6, 2, 4)], ost="glock", ostp=[0, None, None, None, 7, None, None, None]),
    # Three hundred of them.
    "college": spec(148, 44, "maj", "std", dict(K="K...K...K...K...", S="S.SSS.SSS.SSS.SS", X="X.......X......."), "tuba", "trp", "tbn", "horn", "brass", [0, 0, 3, 0, 5, 1, 4], [(0, 1, 0), (1, .5, 0), (1.5, .5, 1), (2, 1, 2), (3, 1, 4), (4, 1.5, 5), (5.5, .5, 4), (6, 1, 2), (7, 1, 4)], ost="picc", ostp=[12, 16, 19, 16, 12, 16, 19, 24]),
    # The house band.
    "zuno": spec(118, 45, "min", "power", dict(K="K..K..K.K..K..K.", S="....S.......S...", H="HHH.HHH.HHH.HHH."), "sbass2", "brass", "saw", "synstr", "synbr", [0, 5, 6, 0, 0, 5, 6], [(0, .75, 0), (.75, .25, 2), (1, 1, 4), (2, .5, 3), (2.5, .5, 2), (3, 1, 6), (4, .75, 5), (4.75, .25, 4), (5, 1, 2), (6, 2, 4)], ost="clean", ostp=[0, 3, 7, 10, 7, 3, 0, 3]),
    # Glass.
    "prime": spec(100, 42, "lyd", "elec", dict(K="K.......K.K.....", C="........C.......", H="..H...H...H...H."), "sbass", "vibes", "flute", "pad", "harp", [0, 4, 1, 5, 0, 4, 1], [(0, 1.5, 4), (1.5, 1, 6), (2.5, 1.5, 8), (4, 1.5, 7), (5.5, .5, 6), (6, 2, 4)], ost="ep", ostp=[0, 7, 11, 14, 11, 7, 11, 14]),
    # Friday night, 1984.
    "classic": spec(122, 43, "mix", "room", dict(K="K.....K.K.....K.", S="....S.......S...", B="B.B.B.B.B.B.B.B.", O="..............O."), "slap", "synbr", "sax", "synstr", "brass", [0, 3, 6, 3, 0, 3, 4], [(0, .5, 4), (.5, .25, 6), (1, .5, 7), (1.5, .5, 6), (2.5, .5, 4), (3, 1, 6), (4, .5, 3), (4.5, .25, 4), (5, .5, 6), (5.5, .5, 4), (6, 2, 0)], ost="ep", ostp=[0, None, 7, 10, None, 7, 12, None]),
    # A few round notes and a lot of air.
    "one": spec(116, 47, "maj", "tr808", dict(K="K.....K...K.....", C="....C.......C...", L="..L..L....L..L.."), "abass", "marimba", "vibes", "slow", "pizz", [0, 5, 3, 4, 0, 5, 4], [(0, .5, 0), (1, .5, 4), (1.5, .5, 2), (2.5, .5, 4), (3, .75, 7), (4, .5, 5), (5, .5, 4), (5.5, .5, 2), (6.5, 1.5, 4)], ost="pizz", ostp=[0, None, 7, None, 4, None, 7, None]),
    # The scoreboard operator has been waiting for this all week.
    "vision": spec(134, 41, "phr", "elec", dict(K="K...K...K...K...", S="....S.......S..S", H="HHHHHHHHHHHHHHHH"), "sbass", "square", "saw", "sweep", "synbr", [0, 1, 0, 5, 0, 1, 6], [(0, .25, 0), (.5, .25, 0), (1, .25, 4), (1.5, .25, 5), (2, .5, 4), (3, .5, 1), (4, .25, 0), (4.5, .25, 0), (5, .25, 4), (5.5, .25, 6), (6, 1.5, 7)], ost="square", ostp=[0, 0, 12, 0, 1, 0, 12, 7]),
    # The newsreel starts to roll.
    "press": spec(140, 48, "maj", "jazz", dict(K="K.......K.......", S="..S..SS...S..SS.", R="R...R.R.R...R.R."), "abass", "clar", "trp", "trp", "brass", [0, 5, 1, 4, 0, 1, 4], [(0, .75, 4), (.75, .25, 5), (1, .5, 4), (1.5, .5, 2), (2, 1, 0), (3.25, .75, 2), (4, .75, 3), (4.75, .25, 4), (5, .5, 3), (5.5, .5, 1), (6, 2, 4)], ost="piano", ostp=[None, 7, None, 12, None, 7, None, 16]),
    # Insert coin.
    "arcade": spec(150, 45, "min", "elec", dict(K="K...K...K...K.K.", S="....S.......S...", H="H.H.H.H.H.H.H.H."), "square", "square", "saw", None, "square", [0, 5, 6, 4, 0, 5, 6], [(0, .5, 7), (.5, .5, 9), (1, .5, 11), (1.5, .5, 9), (2, .5, 7), (2.5, .5, 6), (3, 1, 4), (4, .5, 5), (4.5, .5, 6), (5, .5, 7), (5.5, .5, 9), (6, 2, 11)], ost="square", ostp=[0, 3, 7, 12, 0, 3, 7, 12]),
    # A coach, a blackboard and whoever can whistle.
    "chalk": spec(110, 43, "maj", "room", dict(K="K..K....K..K....", C="....C.......C.C.", r="..r...r...r...r."), "abass", "whis", "gtr", None, "gtr", [0, 3, 0, 4, 0, 3, 4], [(0, 1, 4), (1, .5, 5), (1.5, .5, 4), (2, 1, 2), (3, 1, 4), (4, 1, 7), (5, .5, 6), (5.5, .5, 5), (6, 2, 4)], ost="gtr", ostp=[0, 7, 12, 7, 4, 7, 12, 7]),
    # Homecoming.
    "varsity": spec(136, 41, "maj", "std", dict(K="K...K...K...K...", S="S..SS.SSS..SS.S.", X="X..............."), "tuba", "trp", "horn", "horn", "tbn", [0, 4, 5, 3, 0, 3, 4], [(0, 1.5, 4), (1.5, .5, 2), (2, 1, 0), (3, 1, 4), (4, 1.5, 7), (5.5, .5, 6), (6, 1, 5), (7, 1, 4)], ost="glock", ostp=[0, 7, 12, 7, 16, 12, 7, 12]),
    # The curtain, and a trio that has played this room before.
    "gala": spec(112, 46, "dor", "jazz", dict(K="K.........K.....", R="R..RR..RR..RR..R", r="....r.......r..."), "abass", "sax", "vibes", "str", "trp", [0, 3, 0, 4, 0, 3, 4], [(0, .75, 4), (.75, .75, 6), (1.5, 1, 8), (3, .5, 7), (3.5, .5, 6), (4, 1.5, 4), (5.5, .5, 2), (6, 2, 6)], ost="piano", ostp=[0, None, 10, None, None, 14, None, 10]),
}

class Track:
    def __init__(self): self.ev = []
    def note(self, ch, beat, length, pitch, vel):
        pitch = max(12, min(115, int(pitch)))
        a = round(beat * TPB); b = max(a + 20, round((beat + length) * TPB) - 8)
        self.ev += [(a, 1, mido.Message("note_on", channel=ch, note=pitch, velocity=max(1, min(127, int(vel))))), (b, 0, mido.Message("note_off", channel=ch, note=pitch))]
    def set(self, ch, program, vol=100, pan=64, rev=40):
        self.ev += [(0, -1, mido.Message("program_change", channel=ch, program=program))] + [(0, -1, mido.Message("control_change", channel=ch, control=c, value=v)) for c, v in ((7, vol), (10, pan), (91, rev))]
    def save(self, path, bpm):
        f = mido.MidiFile(ticks_per_beat=TPB); t = mido.MidiTrack(); f.tracks.append(t); t.append(mido.MetaMessage("set_tempo", tempo=mido.bpm2tempo(bpm)))
        now = 0
        for at, _, m in sorted(self.ev, key=lambda e: (e[0], e[1])): t.append(m.copy(time=at - now)); now = at
        f.save(path)

def compose(s):
    t, sc, D = Track(), SCALES[s["mode"]], 9
    step = lambda n, base: base + 12 * (n // 7) + sc[n % 7]
    root, up = s["key"], s["key"] + 24
    chan = dict(bass=0, lead=1, second=2, pad=3, stab=4, ost=5, low=6, timp=7, sub=8, taiko=10)
    t.set(chan["bass"], I[s["bass"]], 112, 64, 12); t.set(chan["lead"], I[s["lead"]], 118, 58, 45); t.set(chan["second"], I[s["second"]], 100, 78, 50)
    if s["pad"]: t.set(chan["pad"], I[s["pad"]], 74, 64, 70)
    t.set(chan["stab"], I[s["stab"]], 112, 48, 40); t.set(chan["ost"], I[s["ost"]], 84, 88, 35); t.set(chan["low"], I["hit"], 96, 64, 60); t.set(chan["timp"], I["timp"], 108, 64, 50); t.set(chan["sub"], I["sbass"], 127, 64, 0); t.set(chan["taiko"], I["taiko"], 118, 64, 45)
    deep = lambda p: p - 12 * ((p - 28) // 12)
    t.set(D, KIT[s["kit"]], 116, 64, 22)
    drum = lambda beat, k, v: t.note(D, beat, .1, HIT[k], v)
    triad = lambda c: [step(c, up), step(c + 2, up), step(c + 4, up)]
    def groove(bar, vel=1.0, only=None):
        for k, line in s["groove"].items():
            if only and k not in only: continue
            for i, x in enumerate(line):
                if x != ".": drum(bar * 4 + i / 4, k, (104 if i % 4 == 0 else 78 if k in "HRBL" else 90) * vel)
    # Bar 0: the lights come up. One hit, a pulse underneath, and a roll into the first man.
    for p in (root - 12, root, root + 12): t.note(chan["low"], 0, 1.5, p + 12, 118)
    drum(0, "X", 118); drum(0, "K", 120); t.note(chan["timp"], 0, 1, root, 118)
    for i in range(16):
        if s["ostp"][i % 8] is not None: t.note(chan["ost"], i / 4, .24, root + 12 + s["ostp"][i % 8], 46 + i * 4)
    for i in range(8, 16): drum(i / 4, "S", 34 + (i - 8) * 11)
    for i, b in enumerate((3, 3.25, 3.5, 3.75)): t.note(chan["timp"], b, .25, root + (0 if i < 2 else 7), 78 + i * 12)
    # Bars 1 to 7.
    for bar in range(1, 8):
        c = s["chords"][bar - 1]; b0 = bar * 4; low = step(c, root - (12 if root > 40 else 0))
        quiet = bar == 5
        groove(bar, .8 if quiet else 1.0, set("KHROLB") if quiet else None)
        if bar in (1, 3, 5, 7): drum(b0, "X", 116); t.note(chan["low"], b0, 1, root + 12, 96); t.note(chan["timp"], b0, .8, root, 104)
        if bar in (2, 4, 6):
            for i in range(4): drum(b0 + 3 + i / 4, "T" if i % 2 == 0 else "t", 82 + i * 10); drum(b0 + 3 + i / 4, "S", 66 + i * 14)
        for i, x in enumerate(s["groove"].get("K", "K...K...K...K...")):
            if x != ".": t.note(chan["bass"], b0 + i / 4, .45, low if i % 8 else low, 104)
        # What is felt more than heard: a long low note under every kick that leads, and drums the size of a room on the cuts.
        for b, l in ((0, 1.4), (2.5, 1.2)) if bar % 2 else ((0, 1.4), (1.5, .8), (3, .9)): t.note(chan["sub"], b0 + b, l, deep(step(c, root)), 124)
        for b, v in ((0, 122), (.75, 84), (2.5, 104)) if bar in (1, 3, 5, 7) else ((0, 100), (3, 92), (3.5, 108)): t.note(chan["taiko"], b0 + b, .6, 48, v)
        t.note(chan["bass"], b0 + 3.5, .45, step(c + 4, root - (12 if root > 40 else 0)), 92)
        if s["pad"]:
            for p in triad(c): t.note(chan["pad"], b0, 4, p, 72)
        for i in range(16):
            o = s["ostp"][i % 8]
            if o is not None: t.note(chan["ost"], b0 + i / 4, .23, root + 12 + o + (sc[c % 7] if c else 0), 60 + (14 if i % 4 == 0 else 0))
        for b, v in ((0, 112), (1.5, 88), (2.5, 94)) if not quiet else ((0, 100),):
            for p in triad(c): t.note(chan["stab"], b0 + b, .4, p, v)
    # The first man's tune, the second man's a step higher, then both against each other.
    def tune(ch, bar, shift, octave, vel, cut=99):
        for b, l, n in s["tune"]:
            if b < cut: t.note(ch, bar * 4 + b, l * .94, step(n + shift, up + 12 * octave), vel)
    tune(chan["lead"], 1, 0, 0, 112)
    tune(chan["second"], 3, 1 if s["mode"] in ("maj", "mix", "lyd") else 2, 0, 114); tune(chan["lead"], 3, -3 if s["mode"] != "phr" else 0, 0, 62)
    for b, l, n in s["tune"]:
        if b < 4: t.note(chan["lead" if b % 2 < 1 else "second"], 20 + b, l * .9, step(n, up), 104)
        else: t.note(chan["lead"], 20 + b, l * .9, step(n, up), 112); t.note(chan["second"], 20 + b, l * .9, step(n + 2, up), 100)
    tune(chan["lead"], 7, 0, 0, 118, 4); tune(chan["second"], 7, 0, 1, 96, 4)
    for i in range(16): drum(28 + i / 4, "S", 58 + i * 4)
    # And the last word.
    for ch, base in ((chan["lead"], up), (chan["second"], up + 12), (chan["stab"], up)):
        for n in (0, 2, 4, 7): t.note(ch, 32, 1.6, step(n, base), 118)
    for p in (root - 12, root): t.note(chan["bass"], 32, 1.8, p, 118); t.note(chan["low"], 32, 1.8, p + 24, 120)
    t.note(chan["sub"], 0, 2.5, deep(root), 126); t.note(chan["taiko"], 0, 1, 45, 127); t.note(chan["sub"], 32, 3, deep(root), 127); t.note(chan["taiko"], 32, 1, 45, 127)
    t.note(chan["timp"], 32, 2, root, 124); drum(32, "X", 124); drum(32, "K", 124); drum(32, "S", 112)
    return t

# A season's motif sits on C and is turned to the key of the score. Only roots, fifths, fourths and seconds, so it fits major and minor.
C = 60
def season(name):
    t = Track(); d = lambda b, k, v=100, kit="orch": t.note(9, b, .1, HIT[k] if k in HIT else k, v)
    t.set(9, KIT["orch"], 118, 64, 60)
    def line(ch, prog, notes, vel=104, vol=112, rev=70):
        t.set(ch, I[prog], vol, 64, rev)
        for b, l, p in notes: t.note(ch, b, l, C + p, vel)
    if name == "halloween": line(0, "church", [(0, 3, -12), (0, 3, -5), (0, .5, 12), (.5, .5, 11), (1, 1.6, 12), (2.6, .9, 6)]); line(1, "tub", [(0, 3, 0), (2, 2, -5)], 90)
    if name == "thanksgiving": line(0, "fiddle", [(0, .25, 7), (.25, .25, 9), (.5, .25, 12), (.75, .25, 9), (1, .5, 7), (1.5, .25, 2), (1.75, .25, 5), (2, 1.5, 7)]); line(1, "banjo", [(i / 4, .25, [0, 7, 12, 7][i % 4]) for i in range(12)], 88); line(2, "horn", [(0, 3.4, -12), (0, 3.4, -5)], 76)
    if name == "christmas": line(0, "glock", [(0, .25, 12), (.25, .25, 19), (.5, .25, 24), (.75, .25, 19), (1, .25, 14), (1.25, .25, 19), (1.5, .5, 26), (2, 1.4, 24)]); line(1, "tub", [(0, 3, 0), (1, 2, 7), (2, 2, 0)], 92); line(2, "choir", [(0, 3.4, 0), (0, 3.4, 7)], 84)
    if name == "stpatricks": line(0, "fiddle", [(i / 3, .32, n) for i, n in enumerate([12, 9, 7, 9, 7, 2, 5, 7, 9])], 108); line(1, "pipes", [(0, 3.3, -12), (0, 3.3, -5)], 70, 80)
    if name == "july4": line(0, "picc", [(0, .5, 19), (.5, .25, 19), (.75, .25, 21), (1, .5, 24), (1.5, .5, 19), (2, 1.3, 24)]); line(1, "trp", [(0, .5, 0), (1, .5, 7), (2, 1.3, 12)]); [d(i / 8, "S", 60 + i * 3) for i in range(16)]; d(2, "X", 120)
    if name == "wildcard": line(0, "trem", [(0, 3.4, -12), (0, 3.4, -5), (1, 2.4, 2)], 96); line(1, "timp", [(0, .5, -24), (1, .3, -24), (1.5, .3, -24), (2, 1, -17)], 120)
    if name == "divisional": line(0, "horn", [(0, .75, 0), (.75, .25, 0), (1, 1, 7), (2, 1.4, 12)], 114); line(1, "slow", [(0, 3.4, -12), (0, 3.4, -5)], 88); line(2, "timp", [(0, .5, -24), (2, 1, -24)], 118)
    if name == "conference": line(0, "horn", [(0, 1, 7), (1, 1, 12), (2, 1.4, 14)], 112); line(1, "tbn", [(0, 1, 0), (1, 1, 5), (2, 1.4, 7)], 108); line(2, "tub", [(0, 3, -12), (2, 2, 0)], 96); d(0, "G", 110)
    if name == "bowl": line(0, "choir", [(0, 1, 7), (1, 1, 12), (2, 1.5, 14), (2, 1.5, 19)], 116); line(1, "brass", [(0, 1, 0), (1, 1, 7), (2, 1.5, 12)], 116); line(2, "harp", [(i / 8, .5, n) for i, n in enumerate([0, 2, 5, 7, 12, 14, 17, 19, 24, 26, 29, 31])], 80); line(3, "timp", [(0, .5, -24), (1, .5, -24), (2, 1, -24)], 122); d(0, "G", 118); d(2, "X", 124)
    return t
# What marks the beat all through it: sleigh bells, a log drum, a chain.
TICK = dict(halloween=[(74, 90), (85, 70)], thanksgiving=[(54, 80), (76, 90)], christmas=[(83, 110), (80, 60)], stpatricks=[(54, 96), (70, 60)], july4=[(38, 90), (40, 70)], wildcard=[(41, 110), (45, 90)], divisional=[(41, 110), (57, 40)], conference=[(35, 110), (52, 50)], bowl=[(57, 60), (81, 80)])

def render(name, track, bpm, secs, loud):
    os.makedirs(OUT, exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        mid, wav, out = f"{d}/a.mid", f"{d}/a.wav", os.path.join(OUT, f"{name}.mp3")
        track.save(mid, bpm)
        subprocess.run(["fluidsynth", "-ni", "-g", "0.7", "-r", "44100", "-F", wav, SF, mid], check=True, capture_output=True)
        # Pressed together the way a broadcast is, and out before the next picture.
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-t", f"{secs:.2f}", "-af", f"highpass=f=32,bass=g=4:f=75,acompressor=threshold=-26dB:ratio=5:attack=4:release=140:makeup=5,alimiter=limit=0.7,loudnorm=I={loud}:TP=-2:LRA=5,alimiter=limit=0.8:level=0,afade=t=out:st={max(.1, secs - .7):.2f}:d=0.7", "-ar", "44100", "-ac", "2", "-b:a", "96k", out], check=True)
    return name, os.path.getsize(out)

if __name__ == "__main__":
    want = set(sys.argv[1:]); jobs = [(n, compose(s), s["bpm"], 8 * 240 / s["bpm"] + 1.8, -15) for n, s in HOOKS.items()]
    for n, hits in TICK.items():
        t = Track(); t.set(9, 0, 120, 64, 40)
        for i, (p, v) in enumerate(hits): t.note(9, i * .02, .2, p, v)
        jobs += [(f"season-{n}", season(n), 100, 2.9, -16), (f"tick-{n}", t, 100, .6, -20)]
    with ThreadPoolExecutor(4) as pool:
        for name, size in pool.map(lambda j: render(*j), [j for j in jobs if not want or j[0] in want]): print(name, size)
