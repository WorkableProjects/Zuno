"""Every line shouted on the field and the sideline. Spoken by Kokoro-82M (Apache 2.0), then turned from talking into shouting:
higher, harder, rougher, with the highs a raised voice has. Writes one sound file and a list of where each line is in it."""
import json, subprocess, sys, zlib
import numpy as np, pyworld as pw, soundfile as sf
from scipy.signal import butter, sosfilt
from kokoro_onnx import Kokoro
model, voices, out, listing = sys.argv[1:5]
# The fifth word picks the set: everything shouted on the field, or what a quarterback says at the line ("calls").
which = sys.argv[5] if len(sys.argv) > 5 else "field"
K = Kokoro(model, voices)
# group -> (voices, how hard 0..1, lines)
LINES = {
 "set": (["am_michael","am_fenrir","am_puck"], .55, ["Ready!", "Set!", "Down!", "Ready, set!", "Down, set!"]),
 "call": (["am_michael","am_fenrir","am_puck"], .6, ["Blue forty two!", "White eighteen!", "Green nineteen!", "Kill, kill!", "Easy, easy!", "Omaha! Omaha!", "Red eighty!", "Black fifteen!", "Alert, alert!", "Check, check!", "Turbo, turbo!", "Lucky! Lucky!"]),
 "hut": (["am_michael","am_fenrir","am_puck"], .8, ["Hut!", "Hut, hut!", "Set, hut!", "Go!"]),
 "line": (["am_adam","am_eric"], .55, ["Fifty two is the Mike!", "Watch the edge!", "Slide left, slide left!", "Slide right!", "I got the nose!", "He's coming! He's coming!", "You and me, you and me!", "Big on big!"]),
 "defense": (["am_onyx","am_echo"], .65, ["Watch the run!", "Pass, pass!", "Shift, shift!", "Screen! Screen!", "I got him, I got him!", "Cover two, cover two!", "Watch the tight end!", "Trips right! Trips right!", "Draw, draw!", "Back up, back up!", "Lock him up!", "Reverse! Reverse!"]),
 "ball": (["am_onyx","am_echo"], .85, ["Ball! Ball!", "Fumble! Fumble!", "Get on it!"]),
 "receiver": (["am_puck","am_fenrir"], .8, ["I'm open!", "Over here!", "Throw it!", "Go up and get it!", "Hey! Hey!"]),
 "after": (["am_echo","am_eric","am_puck"], .6, ["Good job, good job.", "I'll be here all day!", "Nice hit!", "You feel that?", "Same thing next time!", "That's one!", "Get off me!", "Too slow!", "Keep working!"]),
 "huddle": (["am_michael","am_fenrir"], .5, ["Break!", "On one, on one. Ready?", "Let's go, let's go!", "Next play, let's go!"]),
 "coach-mad": (["am_onyx","am_adam"], .9, ["What are we doing out there?", "Who had him? Who had him?", "Come on! Wake up!", "Are you kidding me?", "Get it together!", "That is on you!", "Wrap him up!", "How is he open?", "We worked on that all week!"]),
 "coach-ref": (["am_adam","am_onyx"], .85, ["Where is the flag?", "That's holding! Every time!", "You have got to call that!", "He was out of bounds!", "Watch the hands!"]),
 "coach-glad": (["am_onyx","am_adam"], .75, ["Yes! That's it!", "Let's go!", "That's how you do it!", "Attaboy!", "Way to go, big man!", "Beautiful! Beautiful!", "That's what I'm talking about!", "Great job, line!"]),
 "coach-tell": (["am_onyx","am_adam"], .6, ["Hurry up, hurry up!", "Watch the clock!", "Finish! Finish!", "Eyes up!", "Get lined up!", "Punt team, let's go!", "Two hands on the ball!", "Stay in bounds!"]),
 "joy": (["am_puck","am_fenrir","am_eric"], .85, ["Let's go!", "Yeah!", "All day!", "Too easy!", "Six! Six!", "They can't stop us!", "Woo!"]),
 "blame": (["am_echo","am_eric"], .8, ["That's your man!", "I had the flat!", "Come on, man!", "Where's the help?"]),
 "lift": (["am_michael"], .15, ["Get up. We're good.", "Next play. Next play.", "Shake it off."]),
 "fan": (["am_puck","af_bella","am_liam","af_nova","am_echo"], .9, ["Defense!", "Let's go!", "Come on, ref!", "Get him!", "Hit somebody!", "Throw the ball!", "You can't cover him!", "Wake up!", "That's my team!", "Not in our house!", "Oh, come on!"]),
 "vendor": (["am_adam","am_eric"], .55, ["Hot dogs! Get your hot dogs!", "Cold drinks here!", "Peanuts! Popcorn!", "Programs! Get your programs!", "Pretzels! Hot pretzels!"]),
 "announcer": (["am_onyx"], .2, ["First down!", "Third down!", "Make some noise!", "Touchdown!", "Fourth down!", "On your feet!", "Everybody up!", "Please rise.", "Two minutes!", "Defense, let's hear it!"]),
}
QB = ["am_michael","am_fenrir","am_puck","am_eric","am_liam","am_adam"]
CALLS = {
 "word": (QB, .62, ["Set!", "Hut!", "Hike!", "Go!", "Ready!", "Down!", "Hut, hut!", "Set, hut!", "White eighty!", "Blue eighty!", "Green nineteen!", "Red eighty!", "Black fifteen!", "Blue forty two!", "White eighteen!", "Gold fifty!", "Omaha!", "Easy, easy!", "Alert, alert!", "Kill, kill, kill!", "Check, check!", "Turbo, turbo!", "Lucky!", "Kershaw! Kershaw!", "LeBron James! LeBron James!", "Yeah, here we go!", "Here we go!", "Let's go!", "Hey, hey!", "Ready, set!", "Three nineteen!", "Two fifty five!", "Texas! Texas!", "Bravo! Bravo!"]),
 "route": (["am_michael","am_puck","am_liam"], .6, ["Go! Go ball!", "Curl! Curl!", "In! In!", "Out! Out!", "Post! Post!", "Come back!", "Slant! Slant!", "Corner! Corner!", "Sluggo! Sluggo!", "Sit! Sit it down!", "Over! Over!", "Smoke! Smoke!", "Sticks! Sticks!", "Return! Return!", "Drag! Drag!", "Fade! Fade!", "Cross! Cross!", "Flat! Flat!", "Zig! Zig!", "Nod! Nod!", "Wheel! Wheel!", "Stay in! Stay in!", "Chip! Chip!", "Swing! Swing!", "Option! Option!", "Texas! Texas!", "Deeper! Deeper!", "Shorter! Shorter!"]),
 "check": (["am_michael","am_puck","am_liam"], .66, ["Kill, kill! Kill, kill!", "Alert! Alert!", "Can it! Can it!", "New play! New play!", "Check with me! Check with me!", "Flip it! Flip it!", "Slide left! Slide left!", "Slide right! Slide right!", "Max, max! Everybody in!", "Everybody out!", "Fifty four's the Mike!", "Slants, slants!", "Go, go, everybody go!", "Hurry! Hurry! On the ball!", "Slow it down! Slow it down!", "Move! Move!"]),
}
if which == "calls": LINES = CALLS
SR = 24000
def shout(x, hard, seed):
    x = x.astype(np.float64)
    f0, t = pw.harvest(x, SR, f0_floor=60, f0_ceil=400)
    sp, ap = pw.cheaptrick(x, f0, t, SR), pw.d4c(x, f0, t, SR)
    r = np.random.default_rng(seed)
    v = f0 > 0
    mid = np.median(f0[v]) if v.any() else 120
    # A shout is high and stays high, with a wobble.
    want = mid * (1 + .85 * hard)
    f = np.where(v, want * (f0 / mid) ** 1.15 * (1 + .012 * hard * np.convolve(r.normal(size=len(f0)), np.ones(5) / 5, "same") * 3), 0)
    n = sp.shape[1]; hz = np.linspace(0, SR / 2, n)
    # The mouth is wide open: the first resonance goes up, and the highs with it.
    warp = 1 + .12 * hard * np.exp(-((hz - 700) / 600) ** 2)
    sp = np.stack([np.interp(hz / warp, hz, row) for row in sp])
    sp = sp * (10 ** ((np.interp(hz, [0, 250, 1200, 3200, 6000, 12000], [-9, -5, 3, 8, 3, 0]) * hard) / 10))
    ap = np.clip(ap + .16 * hard * np.clip(hz / 5000, 0, 1), 0, 1)
    y = pw.synthesize(f, np.ascontiguousarray(sp), np.ascontiguousarray(ap), SR, frame_period=5)
    # Rasp: the voice breaks up at about seventy a second.
    k = np.arange(len(y)) / SR
    y *= 1 - .22 * hard * (.5 + .5 * np.sin(2 * np.pi * (68 + 6 * np.sin(k * 9)) * k))
    y = sosfilt(butter(2, 160, "high", fs=SR, output="sos"), y)
    y /= np.sqrt(np.mean(y[np.abs(y) > 1e-3] ** 2)) + 1e-9
    y = np.tanh(y * (.35 + .75 * hard)) 
    loud = np.abs(y) > .02
    a, b = (np.argmax(loud), len(y) - np.argmax(loud[::-1])) if loud.any() else (0, len(y))
    y = y[max(0, a - 120):min(len(y), b + 1200)]
    e = min(400, len(y) // 4); y[:60] *= np.linspace(0, 1, 60); y[-e:] *= np.linspace(1, 0, e)
    return y / (np.max(np.abs(y)) + 1e-9) * .85
clips, all_ = [], []
at = 0.0
for group, (who, hard, lines) in LINES.items():
    for n, line in enumerate(lines):
        for m, name in enumerate(who):
            x, sr = K.create(line, voice=name, speed=1.0 + .2 * hard, lang="en-us")
            y = shout(np.asarray(x), hard, zlib.crc32((line + name).encode()))
            clips.append({"group": group, "voice": m, "say": line, "at": round(at, 3), "len": round(len(y) / SR, 3)})
            pad = np.zeros(int(.12 * SR)); all_ += [y, pad]; at += (len(y) + len(pad)) / SR
sf.write(out + ".wav", np.concatenate(all_), SR)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", out + ".wav", "-ac", "1", "-c:a", "libmp3lame", "-q:a", "6", out], check=True)
json.dump(clips, open(listing, "w"), indent=0)
print(len(clips), "lines", round(at, 1), "seconds")
