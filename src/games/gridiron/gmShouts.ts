/**
 * What is shouted on the field and the sideline: one recording with every line in it (public/sounds/gridiron/voices.mp3, made by
 * scripts/gridiron/voices.py), and where each line is. A line is never the one heard last, and a man keeps his voice.
 */
import { ownWord } from "./gmOwnVoice";
import { openSfxVoice } from "../../lib/sfx";
import { loadSoundLevel } from "./gmAmbience";
import { Rack } from "./gmFieldSfx";
import { clip } from "./gmSamples";
import list from "./gmShouts.json";
import type { Rage } from "./field3d/touchdown";

export type Shout = "set" | "call" | "hut" | "line" | "defense" | "ball" | "coach-mad" | "coach-ref" | "coach-glad" | "coach-tell" | "joy" | "blame" | "lift";
export interface Line { group: string; voice: number; say: string; at: number; len: number }
export const LINES = list as Line[];
/** How loud each kind is, next to the pads. */
const LEVEL: Record<Shout, number> = { set: 0.12, call: 0.12, hut: 0.155, line: 0.15, defense: 0.16, ball: 0.24, "coach-mad": 0.3, "coach-ref": 0.28, "coach-glad": 0.26, "coach-tell": 0.17, joy: 0.24, blame: 0.24, lift: 0.2 };

const last = new Map<string, string>();
/** A line of this kind. `voice` picks the man; `say` a line by its first words. */
export function lineFor(group: Shout, voice = -1, r: () => number = Math.random, say = ""): Line {
  const all = LINES.filter((l) => l.group === group && (!say || l.say.startsWith(say))), voices = Math.max(...all.map((l) => l.voice)) + 1;
  const his = voice < 0 ? all : all.filter((l) => l.voice === voice % voices);
  const fresh = his.filter((l) => l.say !== last.get(group)), from = fresh.length ? fresh : his, x = from[Math.floor(r() * from.length) % from.length];
  last.set(group, x.say);
  return x;
}
interface How { voice?: number; say?: string; near?: number; pan?: number; wait?: number; level?: number }
/** Plays one on a rack. Returns how long it lasts, or 0 when the recording is not there. */
export function yell(rack: Rack, group: Shout, o: How = {}): number {
  // The man himself, when he has said it for us.
  const own = group === "hut" || group === "set" ? ownWord(rack.ac, group) : null, buffer = own ?? clip(rack.ac, "voices");
  if (!buffer) return 0;
  const l = own ? { at: 0, len: own.duration } : lineFor(group, o.voice, Math.random, o.say), rate = 0.97 + 0.06 * Math.random(), near = o.near ?? 1, t = rack.ac.currentTime + 0.006 + (o.wait ?? 0);
  const v = rack.voice(LEVEL[group] * near * (o.level ?? 1), o.pan ?? 0), src = rack.ac.createBufferSource(), far = rack.ac.createBiquadFilter();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  // From across the field only the middle of a voice gets here.
  far.type = "lowpass"; far.frequency.value = 1800 + 7000 * near ** 2;
  src.connect(far).connect(v.out);
  // And the empty stand behind him gives a little of it back.
  const back = rack.ac.createDelay(0.5), less = rack.ac.createGain();
  back.delayTime.value = 0.19; less.gain.value = 0.16;
  far.connect(back).connect(less).connect(v.out);
  v.run(src, t, t + l.len / rate + 0.02, l.at);
  return l.len / rate;
}
const open = (secs: number) => { const k = { off: 0, low: 0.45, full: 1 }[loadSoundLevel()], v = k ? openSfxVoice(k, (secs + 1) * 1000) : null; return v ? new Rack(v.ac, v.out) : null; };
/** One line after another, each with its moment. False when nothing can be heard, so that something else can be. */
export function yells(...list: Array<[group: Shout, at: number, how?: How]>): boolean {
  const rack = open(Math.max(...list.map((l) => l[1])) + 3);
  if (!rack || !clip(rack.ac, "voices")) return false;
  for (const [group, at, how] of list) yell(rack, group, { ...how, wait: at });
  return true;
}
/** On the way up to the line: a lineman, somebody on the other side, and now and then a coach who is not happy with the clock. */
export function chatter(seed: number, tight: boolean) {
  const r = (n: number) => ((seed * 7919 + n * 104729) % 997) / 997;
  yells(["defense", 0.7 + r(1), { near: 0.55, pan: 0.5 - r(2) }], ...(r(3) < 0.6 ? [["line", 1.6 + r(4), { near: 0.8, pan: r(5) - 0.5 }] as [Shout, number, How]] : []), ...(tight || r(6) < 0.25 ? [["coach-tell", 0.2 + r(7), { near: 0.35, pan: r(8) < 0.5 ? -0.8 : 0.8 }] as [Shout, number, How]] : []));
}
/** A coach after a play, from his sideline. */
export const coachSays = (glad: boolean, side: 0 | 1, seed: number) => yells([glad ? "coach-glad" : "coach-mad", 0.5, { near: 0.5, pan: side ? 0.7 : -0.7, voice: seed }]);
/** What is said while the picture is on the men after a touchdown; `cut` is when it goes to the other side. */
export const RAGE_SHOUTS: Record<Rage, Array<[Shout, number, How?]>> = {
  blame: [["blame", 0.1, { voice: 0 }], ["blame", 1.35, { voice: 1, pan: 0.2 }], ["blame", 2.6, { voice: 0, pan: -0.2 }]],
  pound: [["blame", 1.4, { voice: 1, near: 0.6, say: "Come on" }]], kick: [["blame", 0.4, { voice: 0, say: "Come on" }]],
  coach: [["coach-mad", 0.1, { voice: 0 }], ["coach-mad", 2, { voice: 0 }]],
  ref: [["coach-ref", 0.2, { voice: 1, say: "That's holding" }], ["coach-ref", 1.9, { voice: 1, say: "Where" }]], alone: [["lift", 1.2, { voice: 0 }]],
};
export const partyShouts = (seed: number, rage: Rage, cut: number) => yells(["joy", 0.5, { voice: seed }], ["joy", 1.7, { voice: seed + 1, pan: 0.35, near: 0.8 }], ["joy", 3, { voice: seed + 2, pan: -0.35, near: 0.8 }], ...RAGE_SHOUTS[rage].map(([g, at, how]): [Shout, number, How?] => [g, cut + at, how]));
