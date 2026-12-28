/** The voice of whoever is calling it now: his cadence before the snap, the word the ball moves on, and a call for whatever he changes. */
import { cadenceOf, callFor, nextLine, split, type Cadence, type CallLine, type EventKind } from "./gmCadence";
import { takeNow } from "./gmOwnVoice";
import type { Rack } from "./gmFieldSfx";
import { LINES, open, playTake, yell, type How } from "./gmShouts";
import type { Player } from "./gmTypes";

let c: Cadence | null = null, who = -1, last = -1, now: CallLine | null = null;
/** Who has it, and which way he says it this time. */
export function caller(p: Pick<Player, "id" | "cadence">) {
  c = cadenceOf(p);
  if (p.id !== who) { who = p.id; last = -1; }
  now = nextLine(c, last);
  last = now.id;
}
export const habit = () => c?.body ?? "none";
export const rateOf = (x: Cadence) => 0.86 + 0.0028 * x.pitch;
const gapOf = (x: Cadence) => 0.5 - 0.0038 * x.pace;
const how = (x: Cadence, o: How): How => ({ ...o, voice: x.voice, rate: rateOf(x) });
const lenOf = (x: Cadence, say: string) => (LINES.find((l) => l.group === "word" && l.say === say && l.voice === x.voice)?.len ?? 0.6) / rateOf(x);
/** Says words one after another. Returns the seconds it takes, 0 when there is no sound. */
export function sayWords(rack: Rack, x: Cadence, words: string[], o: How = {}): number {
  let at = o.wait ?? 0;
  const from = at;
  for (const say of words) { const len = yell(rack, "word", how(x, { ...o, say, wait: at })); if (!len) return 0; at += len + gapOf(x); }
  return at - from;
}
/** The snap: the last word on the moment the ball moves, `dur` seconds from now, and as much of the rest before it as there is room for. */
export function snapCall(rack: Rack, o: How, dur: number): boolean {
  if (!c || !now) return false;
  const wait = o.wait ?? 0;
  if (now.take !== undefined && takeNow(now.take)) {
    const len = takeNow(now.take)!.pcm.length / takeNow(now.take)!.rate;
    // A recording is one breath: it ends on the snap. With no time for that he has said it already.
    if (dur > 0 || !said) playTake(rack, now.take, { ...o, wait: wait + Math.max(0, dur - len) });
    said = false;
    return true;
  }
  const { first, last: end } = split(now), room: string[] = [];
  let left = dur - 0.12;
  if (dur > 0) for (const w of [...first].reverse()) { const need = lenOf(c, w) + gapOf(c); if (need > left) break; room.unshift(w); left -= need; }
  if (room.length) sayWords(rack, c, room, { ...o, wait: wait + Math.max(0, left) });
  said = false;
  return yell(rack, "word", how(c, { ...o, say: end, wait: wait + Math.max(0, dur - 0.14) })) > 0;
}
let said = false;
/** At the line with all the time he wants: everything but the last word. */
export function lineCall() {
  if (!c || !now) return;
  const rack = open(6);
  if (!rack) return;
  if (now.take !== undefined && takeNow(now.take)) { playTake(rack, now.take, { near: 0.9 }); said = true; }
  else sayWords(rack, c, split(now).first, { near: 0.85 });
}
/** Something has changed at the line, and everybody has to hear it. */
export function changeCall(note: string) {
  const x = callFor(note);
  if (x) shout(x.kind, x.say);
}
export function shout(kind: EventKind, say = "") {
  if (!c) return;
  const rack = open(4), mine = (c.own?.[kind] ?? []).filter((id) => takeNow(id));
  if (!rack) return;
  if (mine.length) playTake(rack, mine[Math.floor(Math.random() * mine.length)], { near: 0.95 });
  else if (say) yell(rack, kind === "route" ? "route" : "check", how(c, { say, near: 0.9 }));
}
/** Hear one before keeping it. */
export function preview(x: Cadence, l: CallLine) {
  const rack = open(8);
  if (!rack) return;
  if (l.take !== undefined && takeNow(l.take)) { playTake(rack, l.take); return; }
  const { first, last: end } = split(l), len = first.length ? sayWords(rack, x, first) : 0;
  yell(rack, "word", how(x, { say: end, wait: len }));
}
