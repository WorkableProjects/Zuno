/**
 * Getting better. Three kinds of points come from three places: skill from what you did in games, mind from film and right decisions,
 * body from training and rest. What the next point costs is always on the screen, and nothing is rolled in secret. 99 is not the end:
 * past it each rating has gates, and a gate opens for one thing done in a real game.
 */
import { clamp, hashSeed } from "../gmRandom";
import { overall } from "../gmPlayers";
import type { AttrKey, Player } from "../gmTypes";

export type Bank = "skill" | "mind" | "body";
export type Points = Record<Bank, number>;
/** What a quarterback builds, and with which points. */
export const BUILDS: ReadonlyArray<{ k: AttrKey; from: Bank; name: string; does: (v: number) => string }> = [
  { k: "thp", from: "skill", name: "Arm strength", does: (v) => `Throws leave his hand at ${Math.round(((19.5 + 7.5 * clamp((v - 40) / 59, 0, 1)) * (1 + 0.012 * Math.max(0, v - 99))) * 2.237)} mph at full power` },
  { k: "tas", from: "skill", name: "Short accuracy", does: (v) => miss(v, 8) },
  { k: "tam", from: "skill", name: "Medium accuracy", does: (v) => miss(v, 16) },
  { k: "tad", from: "skill", name: "Deep accuracy", does: (v) => miss(v, 32) },
  { k: "awr", from: "mind", name: "Awareness", does: (v) => `Feels the rush ${Math.round(100 * clamp((v - 40) / 59, 0, 1.6))}% as soon as the best there are` },
  { k: "spd", from: "body", name: "Speed", does: (v) => `${(14.2 + 6.3 * clamp((v - 40) / 59, 0, 1) + 0.16 * Math.max(0, v - 99)).toFixed(1)} mph in the open` },
  { k: "agi", from: "body", name: "Agility", does: () => "Quicker cuts and a better escape from the first man" },
  { k: "bcv", from: "body", name: "Ball security", does: (v) => `It takes a hit ${Math.round(Math.max(0, v - 40) * 0.8)}% harder to free the ball than from a man who never worked on it` },
  { k: "cat", from: "skill", name: "Catching", does: () => "For the day the play is thrown to you" },
  { k: "str", from: "body", name: "Strength", does: () => "Harder to bring down, and hits take less out of him" },
];
const miss = (v: number, yards: number) => {
  const acc = clamp((v - 40) / 59, 0, 1), inches = yards * 36 * (0.008 + 0.02 * (1 - acc)) * 0.8 / (1 + 0.04 * Math.max(0, v - 99));
  return `A ${yards}-yard throw misses by about ${inches.toFixed(1)} inches`;
};

export const GATES = [99, 105, 110, 120, 130, 145, 160] as const;
/** The gate this rating stands at, or null when the way is free. After the last one there is one every twenty points. */
export function gateAt(v: number): number | null {
  if (v < 99) return null;
  return (GATES as readonly number[]).includes(v) || (v > 160 && (v - 160) % 20 === 0) ? v : null;
}
export type Opened = Partial<Record<AttrKey, number[]>>;
export const shut = (v: number, k: AttrKey, open: Opened): boolean => { const g = gateAt(v); return g !== null && !(open[k] ?? []).includes(g); };

/** What each gate wants to see. */
export const FEATS: Record<string, { text: string; did: (f: GameFeats) => boolean }> = {
  thp: { text: "Complete a throw that travels 50 yards in the air", did: (f) => f.longAir >= 50 },
  tas: { text: "Lead a winning drive in the last two minutes without an incomplete pass", did: (f) => f.perfectDrive },
  tam: { text: "Convert six third downs through the air in one win", did: (f) => f.won && f.thirds >= 6 },
  tad: { text: "Throw two touchdowns of 30 yards or more in one game", did: (f) => f.bombs >= 2 },
  awr: { text: "Win after trailing by ten, without a turnover", did: (f) => f.won && f.behind >= 10 && f.turnovers === 0 },
  spd: { text: "Run for 40 yards on one play", did: (f) => f.longRun >= 40 },
  agi: { text: "Throw a touchdown after leaving the pocket, and win", did: (f) => f.won && f.onTheMove },
  bcv: { text: "Win without a turnover after running for 20 yards on one play", did: (f) => f.won && f.turnovers === 0 && f.longRun >= 20 },
  cat: { text: "Win from ten points behind", did: (f) => f.won && f.behind >= 10 },
  str: { text: "Score on the ground in the fourth quarter of a one-score game", did: (f) => f.toughScore },
};
export interface GameFeats { won: boolean; longAir: number; perfectDrive: boolean; thirds: number; bombs: number; behind: number; turnovers: number; longRun: number; onTheMove: boolean; toughScore: boolean }
export const NO_FEATS: GameFeats = { won: false, longAir: 0, perfectDrive: false, thirds: 0, bombs: 0, behind: 0, turnovers: 0, longRun: 0, onTheMove: false, toughScore: false };

/** How well a rating suits the body he was born with, 0.75 (made for it) to 1.7 (fights it). Fixed for a man. */
export function fitOf(p: Pick<Player, "id" | "archetype" | "weightLb" | "heightIn">, k: AttrKey, seed: number): number {
  const lb = p.weightLb ?? 215, tall = p.heightIn ?? 75, own = (hashSeed(seed, "gift", k) % 100) / 100;
  let f = 0.88 + 0.3 * own;
  if (k === "spd" || k === "agi") f *= 1 + (lb - 215) / 130;
  if (k === "str") f *= 1 - (lb - 215) / 220;
  if (k === "thp") f *= 1 - (tall - 75) / 60;
  const good: Record<string, AttrKey[]> = { "Pocket Passer": ["tam", "tad"], Scrambler: ["spd", "agi"], "Field General": ["awr", "tas"], Gunslinger: ["thp", "tad"] };
  if (good[p.archetype]?.includes(k)) f *= 0.82;
  return clamp(f, 0.75, 1.7);
}
/** What the next point costs. It climbs all the way and never stops climbing. */
export function costOf(v: number, fit: number, trust = 0): number {
  const base = v < 60 ? 3 : v < 99 ? 3 + ((v - 60) / 10) ** 1.75 * 2.5 : 32 + (v - 98) * 4.5 + ((v - 98) / 5) ** 2 * 3;
  return Math.max(1, Math.round(base * fit * (1 - 0.15 * clamp(trust, 0, 1))));
}
/** Buys one point. Says why when it cannot. */
export function buy(p: Player, k: AttrKey, bank: Points, open: Opened, seed: number, trust = 0): { ok: boolean; why?: string; cost: number } {
  const b = BUILDS.find((x) => x.k === k)!, v = p.attrs[k], cost = costOf(v, fitOf(p, k, seed), trust);
  if (shut(v, k, open)) return { ok: false, cost, why: `Gate at ${v}. ${FEATS[k].text}.` };
  if (bank[b.from] < cost) return { ok: false, cost, why: `${cost - bank[b.from]} more ${b.from} points` };
  bank[b.from] -= cost;
  p.attrs[k] = v + 1;
  return { ok: true, cost };
}
/** Opens the gates a game has earned. Returns the ratings that are free to go on. */
export function openGates(p: Player, open: Opened, f: GameFeats): AttrKey[] {
  const out: AttrKey[] = [];
  for (const { k } of BUILDS) {
    const g = gateAt(p.attrs[k]);
    if (g !== null && shut(p.attrs[k], k, open) && FEATS[k].did(f)) { (open[k] ??= []).push(g); out.push(k); }
  }
  return out;
}
/** A title, a big award or a record opens one gate of his choice. */
export function useKey(p: Player, k: AttrKey, open: Opened): boolean {
  const g = gateAt(p.attrs[k]);
  if (g === null || !shut(p.attrs[k], k, open)) return false;
  (open[k] ??= []).push(g);
  return true;
}
/** What the years take: first what is above 99, first the legs, the mind last of all. */
export function age(p: Player): Array<{ k: AttrKey; by: number }> {
  const out: Array<{ k: AttrKey; by: number }> = [], from: Partial<Record<AttrKey, number>> = { spd: 30, agi: 31, str: 34, thp: 36, tad: 36, tam: 38, tas: 39, awr: 43 };
  for (const { k } of BUILDS) {
    const years = p.age - from[k]!;
    if (years < 0) continue;
    const by = Math.min(p.attrs[k] - 30, Math.ceil(1 + years * 0.55 + Math.max(0, p.attrs[k] - 99) * 0.12));
    if (by > 0) { p.attrs[k] -= by; out.push({ k, by }); }
  }
  return out;
}
export const overallOf = (p: Player) => overall("QB", p.attrs);
