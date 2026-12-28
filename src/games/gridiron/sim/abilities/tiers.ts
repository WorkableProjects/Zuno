/**
 * How good a man is at an ability, and which ones suit him. Everybody starts at bronze. What he does in games earns silver, gold and
 * platinum. The mark is part of the id (`needle@3` is Needle in gold), so everything that looks an ability up keeps working.
 */
import type { AttrKey, Attrs, Player, Pos } from "../../gmTypes";
import { ABILITY_BY_ID, abilityOf } from "./defs";
import type { Ability, EffectKey } from "./types";

export const METALS = ["Bronze", "Silver", "Gold", "Platinum"] as const;
export const plainId = (id: string): string => id.split("@")[0];
export const tierOf = (id: string): 1 | 2 | 3 | 4 => (Number(id.split("@")[1] ?? 1) || 1) as 1 | 2 | 3 | 4;
/** What he still has to do for the next one, in plays made. */
const COST = [0, 5, 9, 15];

/** The rating behind each number an ability moves. */
const FROM: Record<EffectKey, AttrKey[]> = {
  topSpeed: ["spd"], accel: ["agi", "spd"], cutLoss: ["agi"], push: ["str"], anchor: ["str", "pbk"], handSpeed: ["agi", "prs"], balance: ["bcv", "str"], balanceRecover: ["agi"], hitForce: ["str", "tak"],
  grip: ["tak"], ballSecurity: ["bcv"], catchGrip: ["cat"], catchTiming: ["cat", "rte"], catchContact: ["cat", "str"], aimShort: ["tas"], aimMedium: ["tam"], aimDeep: ["tad"], aimPressure: ["awr"], aimMoving: ["agi", "tam"],
  armSpeed: ["thp"], release: ["awr"], reaction: ["awr", "zcv", "mcv"], vision: ["awr", "bcv"], biteOnFakes: ["awr"], stuntPickup: ["awr", "pbk"], firstStep: ["agi", "prs"], hideCatch: ["rte"], kickPower: ["kpw"], kickAim: ["kac"], fatigue: ["str"], weatherLoss: ["awr"],
};
/** How well an ability suits him: the ratings it leans on against the rest of what he is good at. */
export function fitOf(a: Ability, attrs: Attrs): number {
  let sum = 0, n = 0;
  for (const k in a.effects) { const by = Math.abs(a.effects[k as EffectKey]! - 1), l = FROM[k as EffectKey]; sum += (by * l.reduce((s, x) => s + (attrs[x] ?? 50), 0)) / l.length; n += by; }
  return n ? sum / n : 0;
}
/** The abilities a man could learn, the ones that suit him best first. */
export const suited = (list: readonly Ability[], attrs: Attrs | undefined): Ability[] => (attrs ? list.map((a, i) => ({ a, i, v: fitOf(a, attrs) })).sort((x, y) => y.v - x.v || x.i - y.i).map((x) => x.a) : [...list]);

/** One takeover for each way to play a position. Who a man is comes from his ratings, never from a coin. */
export interface Style { id: string; name: string; takeover: string; score: (a: Attrs) => number }
const S = (id: string, name: string, takeover: string, score: Style["score"]): Style => ({ id, name, takeover, score });
/** `Balanced` wins when nothing stands out: the mean of the others plus a little. */
const BACKS = [S("agility", "Agility back", "daylight", (a) => a.spd * 0.45 + a.agi * 0.55), S("power", "Power back", "wrecking_ball", (a) => a.str * 0.7 + a.bcv * 0.3 + 6), S("balanced", "Balanced back", "runaway", (a) => (a.spd + a.agi + a.str + 6 + a.bcv) / 4 + 2.5)];
const LINE = [S("mauler", "Road grader", "avalanche", (a) => a.rbk), S("wall", "Pass protector", "clean_sheet", (a) => a.pbk), S("balanced", "Complete lineman", "brick_house", (a) => (a.rbk + a.pbk) / 2 + 1.5)];
const RUSH = [S("speed", "Speed rusher", "jailbreak", (a) => a.spd * 0.4 + a.agi * 0.6 + 4), S("power", "Power rusher", "game_wrecker", (a) => a.str), S("stopper", "Run stopper", "immovable", (a) => a.tak * 0.6 + a.str * 0.4 + 1)];
const SAFE = [S("center", "Center fielder", "shutdown", (a) => a.zcv), S("enforcer", "Enforcer", "last_word", (a) => a.tak + 2), S("balanced", "Complete safety", "heat_seeker", (a) => (a.zcv + a.tak + a.spd) / 3 + 1)];
export const STYLES: Record<Pos, Style[]> = {
  QB: [S("deep", "Deep arm", "deep_sight", (a) => a.tad * 0.6 + a.thp * 0.4), S("surgeon", "Surgeon", "surgeon", (a) => a.tas * 0.5 + a.tam * 0.3 + a.awr * 0.2 + 1), S("scrambler", "Scrambler", "houdini", (a) => a.spd * 0.5 + a.agi * 0.5 + 9)],
  RB: BACKS, FB: [S("blocker", "Lead blocker", "bulldozer", (a) => a.rbk + 4), S("power", "Power back", "wrecking_ball", (a) => a.str * 0.6 + a.bcv * 0.4)],
  WR: [S("burner", "Deep threat", "burner", (a) => a.spd), S("route", "Route runner", "unguardable", (a) => a.rte * 0.7 + a.agi * 0.3 + 2), S("hands", "Possession", "velcro", (a) => a.cat * 0.7 + a.str * 0.3 + 5)],
  TE: [S("hands", "Receiving tight end", "velcro", (a) => a.cat * 0.6 + a.rte * 0.4), S("blocker", "Blocking tight end", "bulldozer", (a) => a.rbk + 2), S("balanced", "Complete tight end", "above_the_rim", (a) => (a.cat + a.rbk + a.str) / 3 + 2)],
  OT: LINE, OG: LINE, C: LINE, DE: RUSH, DT: RUSH,
  OLB: [S("rusher", "Edge rusher", "jailbreak", (a) => a.prs), S("cover", "Coverage linebacker", "radar", (a) => a.zcv + 3), S("hitter", "Run and hit", "heat_seeker", (a) => a.tak)],
  MLB: [S("captain", "Field captain", "radar", (a) => a.awr * 0.5 + a.zcv * 0.5 + 2), S("hitter", "Thumper", "enforcer", (a) => a.tak * 0.6 + a.str * 0.4)],
  CB: [S("man", "Man corner", "blanket", (a) => a.mcv), S("zone", "Zone corner", "lights_out", (a) => a.zcv), S("press", "Press corner", "storm_front", (a) => a.str * 0.5 + a.tak * 0.5 + 8)],
  FS: SAFE, SS: SAFE,
  K: [S("power", "Big leg", "cannon", (a) => a.kpw), S("aim", "Accurate leg", "money_leg", (a) => a.kac)], P: [S("power", "Big leg", "cannon", (a) => a.kpw), S("aim", "Accurate leg", "money_leg", (a) => a.kac)],
  LS: [S("snapper", "Long snapper", "bullseye", () => 1)],
};
export const styleOf = (p: { pos: Pos; attrs: Attrs }): Style => STYLES[p.pos].reduce((best, s) => (s.score(p.attrs) > best.score(p.attrs) ? s : best));

/** The ability that gets better next: the lowest first, and among those the one that suits him best. */
export function nextTier(p: Pick<Player, "abilities" | "attrs">): { id: string; cost: number } | null {
  let best: { id: string; cost: number; t: number; v: number } | null = null;
  for (const id of p.abilities ?? []) {
    const a = abilityOf(id), t = tierOf(id);
    if (!a || a.tier !== "ability" || t >= 4 || id.includes(":")) continue;
    const v = fitOf(a, p.attrs);
    if (!best || t < best.t || (t === best.t && v > best.v)) best = { id, cost: COST[t], t, v };
  }
  return best && { id: best.id, cost: best.cost };
}
/** Makes it one better and says what it is called now. */
export function tierUp(p: Pick<Player, "abilities">, id: string): string {
  const now = `${plainId(id)}@${Math.min(4, tierOf(id) + 1)}`;
  p.abilities = (p.abilities ?? []).map((x) => (x === id ? now : x));
  return `${ABILITY_BY_ID.get(plainId(id))?.name ?? ""} (${METALS[tierOf(now) - 1]})`;
}
/** Once a year: abilities that never suited him make room for ones that do. How many he has, and how good he is at them, stays. */
export function refit(p: Pick<Player, "pos" | "attrs" | "abilities">, all: readonly Ability[]): void {
  const have = p.abilities ?? [], pool = suited(all.filter((a) => a.tier === "ability" && a.pos.includes(p.pos)), p.attrs), good = new Set(pool.slice(0, 14).map((a) => a.id));
  const used = new Set(have.map(plainId));
  p.abilities = have.map((id) => {
    const a = abilityOf(id);
    if (!a || id.includes(":")) return id;
    if (a.tier === "takeover") return styleOf(p).takeover;
    if (a.tier !== "ability" || good.has(plainId(id))) return id;
    const next = pool.find((x) => !used.has(x.id));
    if (!next) return id;
    used.add(next.id);
    return tierOf(id) > 1 ? `${next.id}@${tierOf(id)}` : next.id;
  });
}
