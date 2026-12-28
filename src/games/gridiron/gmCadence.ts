/**
 * What a quarterback says at the line, and how. Every one of them has a cadence of his own; it can be built out of recorded words
 * or said into a microphone, as many as he likes, and one of them comes up at random each snap.
 */
import { rngFor } from "./gmRandom";
import type { Player } from "./gmTypes";

export const WORDS = ["Set!", "Hut!", "Hike!", "Go!", "Ready!", "Down!", "Hut, hut!", "Set, hut!", "White eighty!", "Blue eighty!", "Green nineteen!", "Red eighty!", "Black fifteen!", "Blue forty two!", "White eighteen!", "Gold fifty!", "Omaha!", "Easy, easy!", "Alert, alert!", "Kill, kill, kill!", "Check, check!", "Turbo, turbo!", "Lucky!", "Kershaw! Kershaw!", "LeBron James! LeBron James!", "Yeah, here we go!", "Here we go!", "Let's go!", "Hey, hey!", "Ready, set!", "Three nineteen!", "Two fifty five!", "Texas! Texas!", "Bravo! Bravo!"] as const;
/** The words the ball can move on. */
export const LAST = ["Hut!", "Hut, hut!", "Set, hut!", "Hike!", "Go!"] as const;
export const VOICES = ["Steady", "Gravel", "Bright", "Deep", "Young", "Old hand"] as const;
export const BODIES = { none: "Nothing", clap: "Claps", stomp: "Stomps his foot" } as const;
/** What he can say in his own voice besides the cadence: heard when that is what he does. */
export const EVENTS = { route: "A hot route", check: "An audible", protect: "A protection call", hurry: "Hurrying them up", score: "A touchdown" } as const;
export type EventKind = keyof typeof EVENTS;
/** One way he says it: words in a row, or a recording. `odds` is how often it comes up next to the others, 1 to 5. */
export interface CallLine { id: number; words: string[]; /** A recording on this device, by its number. */ take?: number; name?: string; odds: number }
export interface Cadence { voice: number; /** 0 to 100, both: 50 is as recorded. */ pitch: number; pace: number; body: keyof typeof BODIES; lines: CallLine[]; own?: Partial<Record<EventKind, number[]>> }
export const MOST = 12, LONGEST = 6;

const known = (w: unknown): w is string => typeof w === "string" && (WORDS as readonly string[]).includes(w);
const int = (v: unknown, lo: number, hi: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : or);
/** A sound cadence out of whatever a save or a file holds. Null when there is nothing in it. */
export function readCadence(v: unknown): Cadence | null {
  if (!v || typeof v !== "object") return null;
  const c = v as Partial<Cadence>, lines: CallLine[] = [];
  for (const x of Array.isArray(c.lines) ? c.lines : []) {
    if (!x || typeof x !== "object" || lines.length >= MOST) continue;
    const words = (Array.isArray(x.words) ? x.words : []).filter(known).slice(0, LONGEST), take = typeof x.take === "number" && x.take > 0 ? Math.floor(x.take) : undefined;
    if (!words.length && take === undefined) continue;
    lines.push({ id: lines.length + 1, words, odds: int(x.odds, 1, 5, 3), ...(take !== undefined ? { take } : {}), ...(typeof x.name === "string" && x.name.trim() ? { name: x.name.trim().slice(0, 28) } : {}) });
  }
  if (!lines.length) return null;
  const own: Cadence["own"] = {};
  for (const k of Object.keys(EVENTS) as EventKind[]) { const list = (c.own?.[k] ?? []).filter?.((n) => typeof n === "number" && n > 0).slice(0, 8); if (list?.length) own[k] = list; }
  return { voice: int(c.voice, 0, VOICES.length - 1, 0), pitch: int(c.pitch, 0, 100, 50), pace: int(c.pace, 0, 100, 50), body: c.body && c.body in BODIES ? c.body : "none", lines, ...(Object.keys(own).length ? { own } : {}) };
}
const line = (id: number, words: string[], odds = 3): CallLine => ({ id, words, odds });
const COLORS = ["White eighty!", "Blue eighty!", "Green nineteen!", "Red eighty!", "Black fifteen!", "Blue forty two!", "White eighteen!", "Gold fifty!", "Three nineteen!", "Two fifty five!"], NAMES = ["Omaha!", "Turbo, turbo!", "Lucky!", "Texas! Texas!", "Bravo! Bravo!"];
/** The one he grew up with. */
export function ownCadence(p: Pick<Player, "id">): Cadence {
  const r = rngFor("cadence", p.id), one = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)], a = one(COLORS), b = one(COLORS), end = one(["Hut!", "Hut!", "Set, hut!", "Hut, hut!", "Go!"]);
  const lines = [line(1, [a, a, end], 5), line(2, ["Set!", end], 3), line(3, [b, "Set!", "Hut!"], 2)];
  if (r() < 0.5) lines.push(line(4, ["Easy, easy!", a, end], 1));
  if (r() < 0.45) lines.push(line(5, [one(NAMES), "Set!", end], 1));
  return { voice: Math.floor(r() * VOICES.length), pitch: Math.round(28 + r() * 44), pace: Math.round(30 + r() * 45), body: one(["none", "none", "clap", "stomp"] as const), lines: lines.map((l, i) => ({ ...l, id: i + 1 })) };
}
export const cadenceOf = (p: Pick<Player, "id" | "cadence">): Cadence => readCadence(p.cadence) ?? ownCadence(p);
/** Which one this time: by its odds, and never the same twice running when there is another. */
export function nextLine(c: Cadence, last: number, r: () => number = Math.random): CallLine {
  const from = c.lines.length > 1 ? c.lines.filter((l) => l.id !== last) : c.lines;
  let n = r() * from.reduce((a, l) => a + l.odds, 0);
  return from.find((l) => (n -= l.odds) < 0) ?? from[from.length - 1];
}
/** What he says first, and the word the ball moves on. */
export const split = (l: CallLine): { first: string[]; last: string } => { const end = l.words[l.words.length - 1]; return (LAST as readonly string[]).includes(end) ? { first: l.words.slice(0, -1), last: end } : { first: l.words, last: "Hut!" }; };
/** What is shouted for a hot route, by its name on the sheet. */
export const ROUTE_CALLS: Record<string, string> = {
  Streak: "Go! Go ball!", Fade: "Fade! Fade!", "Slot fade": "Fade! Fade!", Curl: "Curl! Curl!", In: "In! In!", Out: "Out! Out!", "Speed out": "Out! Out!", Post: "Post! Post!", Comeback: "Come back!", Slant: "Slant! Slant!", Corner: "Corner! Corner!", Sluggo: "Sluggo! Sluggo!",
  "Post sit": "Sit! Sit it down!", "Deep over": "Over! Over!", Across: "Over! Over!", "Smoke screen": "Smoke! Smoke!", "Breaks past the marker": "Sticks! Sticks!", Return: "Return! Return!", Drag: "Drag! Drag!", "Short cross": "Cross! Cross!", "Deep cross": "Cross! Cross!", Flat: "Flat! Flat!", Zig: "Zig! Zig!",
  "Stick nod": "Nod! Nod!", Wheel: "Wheel! Wheel!", "Pass block": "Stay in! Stay in!", "Block and release": "Stay in! Stay in!", "Chip and release": "Chip! Chip!", Swing: "Swing! Swing!", "Swing wide": "Swing! Swing!", "Triple option": "Option! Option!", Texas: "Texas! Texas!",
};
/** And for everything else he changes at the line. */
export const CHECK_CALLS: Record<string, string> = {
  "Slide left": "Slide left! Slide left!", "Slide right": "Slide right! Slide right!", "Max protect": "Max, max! Everybody in!", "Everybody out": "Everybody out!", "All slants": "Slants, slants!", "All streaks": "Go, go, everybody go!", "Hurry up": "Hurry! Hurry! On the ball!", "Chew clock": "Slow it down! Slow it down!", Flipped: "Flip it! Flip it!", "Flip the play": "Flip it! Flip it!", Motion: "Move! Move!",
};
export const NEW_PLAY = ["Kill, kill! Kill, kill!", "Alert! Alert!", "Can it! Can it!", "New play! New play!", "Check with me! Check with me!"] as const;
/** What a change at the line sounds like, by the note that goes with it. */
export function callFor(note: string, r: () => number = Math.random): { kind: EventKind; say: string } | null {
  if (ROUTE_CALLS[note]) return { kind: "route", say: ROUTE_CALLS[note] };
  if (/^Breaks at/.test(note)) return null;
  const c = CHECK_CALLS[note];
  if (c) return { kind: /Hurry|Slow/.test(c) ? "hurry" : /Slide|Max|Everybody/.test(c) ? "protect" : "check", say: c };
  return note === "audible" ? { kind: "check", say: NEW_PLAY[Math.floor(r() * NEW_PLAY.length)] } : null;
}
