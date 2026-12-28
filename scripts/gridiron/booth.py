"""The voices of the three newest packages, spoken by Kokoro-82M (Apache 2.0): nobody's voice is copied. Each package has two people who
sound nothing alike, or one keeper and the hall he talks in. Writes public/sounds/gridiron/booth-<package>.mp3 and a list of where each line is.
Usage: booth.py <model.onnx> <voices.bin>"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
K, SR = Kokoro(sys.argv[1], sys.argv[2]), 24000
HERE = os.path.dirname(__file__); OUT = os.path.join(HERE, "../../public/sounds/gridiron"); LIST = os.path.join(HERE, "../../src/games/gridiron/broadcast/air/booth.json")
# package -> who -> (voice, speed, pitch, hall)
CAST = {
 "tw": {"a": ("am_michael", 1.08, 1.0, 0), "b": ("am_puck", 1.24, 1.05, 0)},
 "sc": {"a": ("am_onyx", 1.06, 1.0, .04), "b": ("af_nova", 1.06, 1.0, .04)},
 "colossus": {"a": ("bm_george", .86, .84, .34), "b": ("bm_lewis", .92, .72, .5)},
}
LINES = {
 "tw": {
  "open": ["a:We are live. Good to have you here, it is football time.", "b:Chat, we are so back! Let's go!"],
  "half": ["a:That is the half. Stretch your legs, we will be right here.", "b:Do not go anywhere, chat. Second half is going to be wild!"],
  "final": ["a:And that is the game.", "b:G G! What a stream! What a game!"],
  "touchdown": ["a:He is in! Touchdown!", "b:Oh my days! Clip it! Somebody clip that!", "a:Touchdown! They finish the drive!", "b:Six! That is six! Let's go!"],
  "kick": ["a:It is up, and it is good.", "b:Money! Straight down the middle!"], "miss": ["a:No good. It stays out.", "b:Oh no! He missed it! He missed it!"],
  "turnover": ["a:Turnover! The defense has it!", "b:No way! No way! He just took that!"], "sack": ["a:Down he goes. Sacked.", "b:Get him out of there! What a hit!"],
  "big": ["a:That is a big gain.", "b:He is flying! Look at him go!", "b:Chat, are you seeing this?"], "first": ["a:That moves the chains.", "a:First down."],
  "red": ["a:They are in the red zone now.", "b:Red zone! Everybody wake up!"], "fourth": ["a:Fourth down. Here we go.", "b:Fourth down! Do they dare?"],
  "two": ["a:Two minutes to go.", "b:Crunch time, chat! Two minutes!"], "timeout": ["a:Timeout on the field."], "flag": ["a:There is a flag down.", "b:Uh oh. Laundry on the field."],
  "lifetime": ["b:That is the play of the year! I am losing my mind!", "a:You will be watching that one for a long time."], "lead": ["a:And we have a new leader.", "b:The lead changes! I love this game!"],
 },
 "sc": {
  "open": ["a:Good evening, and welcome to the center of it all.", "b:The studio is lit. The field is ready. So are we."],
  "half": ["a:That brings us to halftime. Let's go inside the numbers.", "b:Here is how the first half went down."],
  "final": ["a:That is your final.", "b:We have the highlights, start to finish."],
  "touchdown": ["a:Touchdown! And you will see that one again tonight.", "b:He takes it in, and that is your lead story.", "a:Six points. Put it on the reel."],
  "kick": ["a:Right through the uprights.", "b:Three more on the board."], "miss": ["a:Wide. No points.", "b:That one gets away."],
  "turnover": ["a:Picked up by the defense, and the game turns.", "b:A takeaway, at the worst possible time."], "sack": ["a:Dropped in the backfield.", "b:Nowhere to go, and down he goes."],
  "big": ["a:That is one for the countdown.", "b:Look at the room he had."], "first": ["a:Fresh set of downs.", "b:The drive goes on."],
  "red": ["a:Knocking on the door.", "b:Inside the twenty."], "fourth": ["a:Fourth down. Decision time."], "two": ["a:Two minutes remain.", "b:And here comes the finish."],
  "timeout": ["b:They will talk it over."], "flag": ["a:We have a flag. Let's hear it from the referee."], "lifetime": ["a:That is not a highlight. That is history.", "b:Number one. No debate."], "lead": ["a:There is a change at the top.", "b:And the lead has changed hands."],
 },
 "colossus": {
  "open": ["a:The gates are open. The fire is lit.", "b:Let it begin."], "half": ["a:Half the tale is told. The stone remembers it.", "b:Rest. Then rise."],
  "final": ["a:It is finished. Carve it deep.", "b:The hall will remember."], "touchdown": ["a:They have broken through! Let the fire rise!", "a:Six! Ring it across the hall!", "b:The wall has fallen!"],
  "kick": ["a:True as an arrow.", "b:Three for the stone."], "miss": ["a:The wind has taken it.", "b:Not today."],
  "turnover": ["a:Stolen! The tide has turned!", "b:What was yours, is theirs."], "sack": ["a:Struck down where he stood!", "b:Crushed."],
  "big": ["a:See how he runs!", "a:The ground shakes under him!", "b:Onward!"], "first": ["a:They march on.", "b:Forward."],
  "red": ["a:They stand before the gate.", "b:Hold the gate!"], "fourth": ["a:One chance. No more.", "b:Choose."], "two": ["a:The sand runs low.", "b:Two minutes."],
  "timeout": ["b:Hold."], "flag": ["a:The law has spoken."], "lifetime": ["a:They will sing of this for a hundred years!", "b:A legend is born!"], "lead": ["a:The throne has a new master.", "b:The scales have tipped."],
 },
}
listing = {}
for pack, groups in LINES.items():
    parts, at, listing[pack] = [], 0.0, []
    for group, lines in groups.items():
        for line in lines:
            who, say = line.split(":", 1); voice, speed, pitch, hall = CAST[pack][who]
            x, sr = K.create(say, voice=voice, speed=speed / pitch, lang="en-gb" if voice.startswith("b") else "en-us"); x = np.asarray(x, np.float64)
            if pitch != 1: x = np.interp(np.arange(0, len(x), pitch), np.arange(len(x)), x)
            loud = np.abs(x) > .01; a, b = np.argmax(loud), len(x) - np.argmax(loud[::-1]); x = x[max(0, a - 200):b + 700]
            x = np.tanh(1.7 * x / (np.max(np.abs(x)) + 1e-9)); spoken = len(x) / SR
            if hall:
                # The room he stands in: noise that dies away.
                n = int(SR * (.35 + 2.2 * hall)); r = np.random.default_rng(7).normal(size=n) * np.exp(-np.arange(n) / (n / 5.5)); r = np.convolve(r, np.ones(6) / 6, "same"); r /= np.sqrt(np.sum(r ** 2))
                size = len(x) + n; wet = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(r, size), size); dry = np.pad(x, (0, n)); x = dry + hall * wet
            x[-300:] *= np.linspace(1, 0, 300); x = .86 * x / np.max(np.abs(x))
            listing[pack].append({"on": group, "who": who, "say": say, "at": round(at, 3), "len": round(len(x) / SR, 3), "said": round(spoken, 3)})
            parts += [x, np.zeros(int(.12 * SR))]; at += len(x) / SR + int(.12 * SR) / SR
    wav = f"/tmp/booth-{pack}.wav"; sf.write(wav, np.concatenate(parts), SR)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-b:a", "72k", "-map_metadata", "-1", os.path.join(OUT, f"booth-{pack}.mp3")], check=True); print(pack, round(at, 1), "s")
os.makedirs(os.path.dirname(LIST), exist_ok=True); json.dump(listing, open(LIST, "w"), separators=(",", ":"))
