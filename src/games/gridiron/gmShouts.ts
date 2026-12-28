/**
 * What is shouted on the field and the sideline: one recording with every line in it (public/sounds/gridiron/voices.mp3, made by
 * scripts/gridiron/voices.py), and where each line is. A line is never the one heard last, and a man keeps his voice.
 */
import { ownWord, takeBuffer } from "./gmOwnVoice";
import { openSfxVoice } from "../../lib/sfx";
import { loadSoundLevel } from "./gmAmbience";
import { Rack } from "./gmFieldSfx";
import { clip } from "./gmSamples";
import list from "./gmShouts.json";
import calls from "./gmCalls.json";
import type { Rage } from "./field3d/touchdown";

export type Shout = "set" | "call" | "hut" | "line" | "defense" | "ball" | "coach-mad" | "coach-ref" | "coach-glad" | "coach-tell" | "joy" | "blame" | "lift" | "receiver" | "after" | "huddle" | "fan" | "vendor" | "announcer" | "word" | "route" | "check";
export interface Line { group: string; voice: number; say: string; at: number; len: number }
/** Everything a quarterback says is in a recording of its own. */
const HIS = new Set(["word", "route", "check"]);
export const LINES = [...list, ...calls] as Line[];
/** How loud each kind is, next to the pads. */
const LEVEL: Record<Shout, number> = { set: 0.085, call: 0.085, hut: 0.11, line: 0.1, defense: 0.105, ball: 0.17, "coach-mad": 0.2, "coach-ref": 0.2, "coach-glad": 0.18, "coach-tell": 0.115, joy: 0.17, blame: 0.17, lift: 0.15, receiver: 0.12, after: 0.11, huddle: 0.09, fan: 0.09, vendor: 0.07, announcer: 0.16, word: 0.115, route: 0.11, check: 0.115 };

const last = new Map<string, string>();
/** A line of this kind. `voice` picks the man; `say` a line by its first words. */
export function lineFor(group: Shout, voice = -1, r: () => number = Math.random, say = ""): Line {
  const all = LINES.filter((l) => l.group === group && (!say || l.say.startsWith(say))), voices = Math.max(...all.map((l) => l.voice)) + 1;
  const his = voice < 0 ? all : all.filter((l) => l.voice === voice % voices);
  const fresh = his.filter((l) => l.say !== last.get(group)), from = fresh.length ? fresh : his, x = from[Math.floor(r() * from.length) % from.length];
  last.set(group, x.say);
  return x;
}
export interface How { voice?: number; say?: string; near?: number; pan?: number; wait?: number; level?: number; /** Faster and higher, or slower and lower: 1 is as recorded. */ rate?: number }
/** Plays one on a rack. Returns how long it lasts, or 0 when the recording is not there. */
export function yell(rack: Rack, group: Shout, o: How = {}): number {
  // The man himself, when he has said it for us.
  const word = group === "word" ? (o.say === "Hut!" ? "hut" : o.say === "Set!" ? "set" : null) : group === "hut" || group === "set" ? group : null, own = word ? ownWord(rack.ac, word) : null, buffer = own ?? clip(rack.ac, HIS.has(group) ? "calls" : "voices");
  if (!buffer) return 0;
  const l = own ? { at: 0, len: own.duration } : lineFor(group, o.voice, Math.random, o.say), rate = (o.rate ?? 1) * (0.985 + 0.03 * Math.random()), near = o.near ?? 1, t = rack.ac.currentTime + 0.006 + (o.wait ?? 0);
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
/** A place to play a few seconds of shouting on, as loud as he has set it. */
export const open = (secs: number) => { const k = { off: 0, low: 0.45, full: 1 }[loadSoundLevel()], v = k ? openSfxVoice(k, (secs + 1) * 1000) : null; return v ? new Rack(v.ac, v.out) : null; };
/** A recording of his own, on a rack. Returns how long it lasts. */
export function playTake(rack: Rack, id: number, o: How = {}): number {
  const b = takeBuffer(rack.ac, id);
  if (!b) return 0;
  const rate = o.rate ?? 1, t = rack.ac.currentTime + 0.006 + (o.wait ?? 0), v = rack.voice(0.13 * (o.near ?? 1) * (o.level ?? 1), o.pan ?? 0), src = rack.ac.createBufferSource();
  src.buffer = b; src.playbackRate.value = rate; src.connect(v.out);
  v.run(src, t, t + b.duration / rate + 0.02, 0);
  return b.duration / rate;
}
/** One line after another, each with its moment. False when nothing can be heard, so that something else can be. */
export function yells(...list: Array<[group: Shout, at: number, how?: How]>): boolean {
  const rack = open(Math.max(...list.map((l) => l[1])) + 3);
  if (!rack || !clip(rack.ac, HIS.has(list[0][0]) ? "calls" : "voices")) return false;
  for (const [group, at, how] of list) yell(rack, group, { ...how, wait: at });
  return true;
}
/** On the way up to the line: a lineman, somebody on the other side, and now and then a coach who is not happy with the clock. */
export function chatter(seed: number, tight: boolean) {
  const r = (n: number) => ((seed * 7919 + n * 104729) % 997) / 997;
  // Not every snap: a field that never stops talking is one nobody listens to.
  if (!tight && r(9) < 0.45) return;
  yells(["defense", 0.7 + r(1), { near: 0.55, pan: 0.5 - r(2) }], ...(r(3) < 0.35 ? [["line", 1.6 + r(4), { near: 0.8, pan: r(5) - 0.5 }] as [Shout, number, How]] : []), ...(tight || r(6) < 0.12 ? [["coach-tell", 0.2 + r(7), { near: 0.35, pan: r(8) < 0.5 ? -0.8 : 0.8 }] as [Shout, number, How]] : []));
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
/** Between two men after a play, now and then. */
export function afterwords(seed: number) {
  const r = (n: number) => ((seed * 6151 + n * 92821) % 991) / 991;
  if (r(1) < 0.2) yells(["after", 0.7 + r(2), { near: 0.55 + r(3) * 0.3, pan: r(4) - 0.5, voice: Math.floor(r(5) * 9) }]);
  else if (r(1) > 0.9) yells(["huddle", 2.4 + r(2), { near: 0.6, pan: r(4) - 0.5 }]);
}
