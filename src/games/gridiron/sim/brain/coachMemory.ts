/**
 * What both staffs have noticed in this game. Everything is read back from the game's own play list, so nothing extra is
 * saved, a reversed call is forgotten on its own, and the same game always teaches the same lessons.
 */
import type { GameState, PlayRecord } from "../../gmEngine";
import { DEF_CATALOG, findBuiltinDef, findBuiltinOff, OFF_CATALOG } from "../../gmPlayCatalog";
import type { DefCallFull, OffCall } from "../../gmTypes";
import { noteKey } from "../fast/desk";
import { clamp } from "../math";

export type Side = 0 | 1;
export interface SeenPlay { off: number; def: number; bucket: number; run: boolean; yards: number }
export interface Notes {
  /** What this team has called on offense, against what. Indexes are places in the built-in catalogs. */
  calls: SeenPlay[];
  /** Tallies of the same calls: per bucket and play, per bucket and defense, and runs per bucket. */
  offAt: Uint16Array;
  defAt: Uint16Array;
  defAll: Uint16Array;
  at: Uint16Array;
  runsAt: Uint16Array;
  runs: number;
  runYards: number;
  times: Map<string, number>; // by play key, custom plays included
  gained: Map<string, number>; // yards by play key
  total: number;
  used: number[]; // by catalog index, flagged snaps included
  count: number[]; // by catalog index
  result: number[]; // running sum of how each play did against par, in points
}
export interface Memory { n: number; last: PlayRecord | null; side: [Notes, Notes] }

export const lookOf = (c: Pick<OffCall, "formation" | "personnel">): string => `${c.formation}|${c.personnel}`;
export const playKey = (c: OffCall): string => `${c.formation}|${c.personnel}|${c.type}|${c.concept}|${c.gap ?? ""}`;
/** Down and distance as coaches chart it. */
export const bucketOf = (down: number, dist: number): number => (clamp(down, 1, 3) - 1) * 3 + (dist <= 3 ? 0 : dist <= 7 ? 1 : 2);

const BUCKETS = 9;

/** The plays the staffs price and keep score on. A variation counts as the one it varies. */
export const CORE_OFF = OFF_CATALOG.filter((p) => !p.like);
export const CORE_DEF = DEF_CATALOG.filter((p) => !p.like);
const coreOf = <T extends { id: string; like?: string }>(core: T[], p: T): number => core.findIndex((x) => x.id === (p.like ?? p.id));

// A variation can look exactly like another core play on paper (two kinds of Levels). The core play keeps its own count, so it
// comes last here: otherwise its calls would be written down as somebody else's and nothing would ever hold it back.
const offIndex = new Map([...OFF_CATALOG.filter((p) => p.like), ...CORE_OFF].map((p) => [playKey(p.call), coreOf(CORE_OFF, p)]));
const defIndex = new Map(CORE_DEF.map((p, i) => [`${p.call.pkg}|${p.call.call}|${p.call.shell}`, i]));
export function offIndexOf(c: OffCall, key = playKey(c)): number {
  let i = offIndex.get(key);
  if (i === undefined) {
    const near = findBuiltinOff(c) ?? CORE_OFF.find((p) => p.call.type === c.type) ?? CORE_OFF[0];
    offIndex.set(key, (i = Math.max(0, coreOf(CORE_OFF, near))));
  }
  return i;
}
export function defIndexOf(c: DefCallFull): number {
  const i = defIndex.get(`${c.pkg}|${c.call}|${c.shell}`);
  return i ?? Math.max(0, coreOf(CORE_DEF, findBuiltinDef(c) ?? CORE_DEF[0]));
}

const notes = (): Notes => ({ calls: [], offAt: new Uint16Array(BUCKETS * CORE_OFF.length), defAt: new Uint16Array(BUCKETS * CORE_DEF.length), defAll: new Uint16Array(CORE_DEF.length), at: new Uint16Array(BUCKETS), runsAt: new Uint16Array(BUCKETS), runs: 0, runYards: 0, gained: new Map(), times: new Map(), total: 0, used: CORE_OFF.map(() => 0), count: CORE_OFF.map(() => 0), result: CORE_OFF.map(() => 0) });
const all = noteKey<Memory>();

/** Yards a play is expected to gain, and what a yard is worth, for judging whether a call is working. */
const PAR = 5.3;
const YARD = 0.055;

export function memoryOf(g: GameState): Memory {
  let m = all.get(g);
  if (!m || m.n > g.plays.length || (m.n > 0 && g.plays[m.n - 1] !== m.last)) all.set(g, (m = { n: 0, last: null, side: [notes(), notes()] }));
  for (; m.n < g.plays.length; m.n++) {
    const p = g.plays[m.n];
    m.last = p;
    const { off, def, special, outcome: o } = p.spec;
    if (!off || !def || special || o.kind === "kneel" || o.kind === "spike") continue;
    const t = m.side[p.poss];
    const key = playKey(off);
    const i = offIndexOf(off, key);
    t.total++;
    t.used[i]++;
    t.times.set(key, (t.times.get(key) ?? 0) + 1);
    if (o.kind !== "penalty") t.gained.set(key, (t.gained.get(key) ?? 0) + clamp(o.yards, 0, 25));
    if (o.kind === "penalty") continue; // seen, but it says nothing about how the play works
    const bad = o.kind === "interception" || (o.kind === "fumble" && o.recoveredByDefense);
    const result = bad ? -0.6 : clamp((o.yards - PAR) * YARD, -0.4, 0.5);
    const k = bucketOf(p.down, p.dist);
    const j = defIndexOf(def);
    const run = off.type === "run";
    t.calls.push({ off: i, def: j, bucket: k, run, yards: o.yards });
    t.offAt[k * CORE_OFF.length + i]++;
    t.defAt[k * CORE_DEF.length + j]++;
    t.defAll[j]++;
    t.at[k]++;
    if (run) { t.runsAt[k]++; t.runs++; t.runYards += Math.min(20, o.yards); }
    t.count[i]++;
    t.result[i] += result;
  }
  return m;
}

/** 0-1: how much this team's runs have hurt the defense. Starts near nothing and needs evidence. */
export const runThreat = (n: Notes): number => (n.runs < 2 ? 0 : clamp(((n.runYards + 8 * 3.7) / (n.runs + 8) - 3.7) / 1.6, 0, 1));

/** 0-1: how well the defense knows a call by now. Two or three uses, or a normal share of the plays, teach it nothing. */
export function familiarity(n: Notes, call: OffCall): number {
  const times = n.times.get(playKey(call)) ?? 0;
  return times < 4 ? 0 : knownBy(times, n.total);
}
/**
 * How well the eleven men across from it know a play, 0 to 1. The second time is a coincidence; by the fourth or fifth they call
 * it out before the snap. A play that keeps gaining is remembered sooner. Plays from the book and your own count alike.
 */
export function caughtOn(n: Notes, call: OffCall): number {
  const times = n.times.get(playKey(call)) ?? 0;
  if (times < 2) return 0;
  const hurt = clamp((n.gained.get(playKey(call)) ?? 0) / times / 12, 0, 1);
  return clamp((times - 1.4 - n.total * 0.045 + hurt) / 6, 0, 0.85);
}
export const knownBy = (times: number, total: number): number => clamp((times - Math.max(3, total * 0.12)) / 22, 0, 1);
