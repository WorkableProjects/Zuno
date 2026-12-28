import { PART_COUNT } from "../src/games/gridiron/sim/physics/body";
/** Shared by the simulation tests: a league, lineups and one-line snaps. */
import { generateLeague } from "../src/games/gridiron/gmLeague";
import type { DefCallFull } from "../src/games/gridiron/gmTypes";
import { frameSize, type PlayLog } from "../src/games/gridiron/sim/log/playlog";
import { loadJolt } from "../src/games/gridiron/sim/physics/load";
import type { JoltModule } from "../src/games/gridiron/sim/physics/world";
import { YARD } from "../src/games/gridiron/sim/physics/units";
import { buildDefense, fitToField, rolesFor } from "../src/games/gridiron/sim/plan/build";
import { buildKick, surprise, type KickPlans } from "../src/games/gridiron/sim/plan/kicks";
import type { SpecialPlan } from "../src/games/gridiron/sim/plan/special";
import type { PlayPlan } from "../src/games/gridiron/sim/plan/types";
import type { KickKind, PlayInput, SimPlayer } from "../src/games/gridiron/sim/play/football";

/**
 * The books hold hundreds of plays, and a real snap takes a second. Everyday runs play every core play and a fifth of the
 * rest; `BOOK=all` plays everything, and `BOOK=2/6` the second sixth of it.
 */
export function sampled<T>(list: readonly T[], extra: (x: T) => boolean): T[] {
  const want = process.env.BOOK;
  if (want === "all") return [...list];
  if (want) { const [k, n] = want.split("/").map(Number); return list.filter((_, i) => i % n === k - 1); }
  let seen = 0;
  return list.filter((x) => !extra(x) || seen++ % 5 === 0);
}
export const jolt = (): Promise<JoltModule> => loadJolt();
const L = generateLeague(42);
const everyone = Object.values(L.players);
const POS: Record<string, string> = { QB: "QB", LT: "OT", RT: "OT", LG: "OG", RG: "OG", C: "C", RB: "RB", FB: "FB", WR: "WR", TE: "TE", DL: "DT", EDGE: "DE", LB: "OLB", CB: "CB", NB: "CB", FS: "FS", SS: "SS", K: "K", P: "P", LS: "LS" };
const SIZE: Record<string, [number, number]> = { QB: [75, 222], RB: [70, 213], FB: [72, 245], WR: [73, 200], TE: [77, 250], OT: [77.5, 315], OG: [76, 316], C: [75.5, 306], DE: [76, 272], DT: [75, 308], OLB: [74.5, 245], CB: [71.5, 193], FS: [72.5, 202], SS: [73, 210], K: [72, 190], P: [74, 210], LS: [74, 240] };
export function lineup(team: number, roles: string[]): SimPlayer[] {
  const used = new Set<number>();
  return roles.map((r) => {
    const pos = POS[r];
    const p = everyone.filter((x) => x.teamId === team && x.pos === pos && !used.has(x.id)).sort((a, b) => b.attrs.awr - a.attrs.awr)[0] ?? everyone.find((x) => x.teamId === team && !used.has(x.id))!;
    used.add(p.id);
    return { id: p.id, num: p.num, r: { ...p.attrs }, heightIn: SIZE[pos][0], weightLb: SIZE[pos][1] };
  });
}
const PKG: Record<string, string[]> = { Base: ["LB", "LB", "LB", "CB", "CB"], Nickel: ["LB", "LB", "CB", "CB", "NB"], Dime: ["LB", "CB", "CB", "NB", "NB"], "Goal Line": ["LB", "LB", "LB", "CB", "CB"] };
export const FAIR = { wind: [0, 0, 0] as [number, number, number], wet: 0, snow: 0 };

export function snap(plan: PlayPlan, call: DefCallFull, seed: number, more: Partial<PlayInput> = {}): PlayInput {
  const ballY = more.ballY ?? 26.67;
  const roles = ["DL", "DL", "DL", "DL", ...PKG[call.pkg], "FS", "SS"];
  let a = seed * 48271 + 11;
  const rand = () => (a = (a * 16807) % 2147483647) / 2147483647;
  const fitted = fitToField(plan, ballY);
  return { seed, plan: fitted, def: buildDefense(call, fitted, roles, rand), off: lineup(seed % 32, rolesFor(plan.personnel)), dfn: lineup((seed + 9) % 32, roles), los: 40, toGo: 10, ballY, weather: FAIR, ...more };
}
/** The men on the field for a kick, in the order special teams plays number them. */
const KICKING = (place: boolean) => (place ? ["K", "LT", "LG", "LS", "RG", "RT", "TE", "TE", "TE", "FB", "QB"] : ["LB", "LB", "LS", "LB", "LB", "TE", "TE", "SS", "CB", "CB"]);
export function kick(kind: KickKind, seed: number, los: number, called: Partial<KickPlans> = {}): PlayInput {
  const { plan, def, sp } = buildKick(kind, seed % 2 ? 1 : -1, called);
  const place = kind === "fg" || kind === "pat";
  return {
    seed, plan, def, kicks: sp, los, toGo: 10, ballY: 26.67, weather: FAIR, special: kind,
    off: lineup(seed % 32, place ? KICKING(true) : [kind === "punt" ? "P" : "K", ...KICKING(false)]),
    dfn: lineup((seed + 9) % 32, place ? ["DL", "DL", "EDGE", "EDGE", "DL", "LB", "LB", "CB", "CB", "SS", "FS"] : ["WR", "LB", "LB", "SS", "FS", "TE", "TE", "CB", "CB", "RB", "RB"]),
  };
}
/** A fake is an ordinary snap out of a kicking formation. */
export function fake(kick_: SpecialPlan, ret: SpecialPlan, seed: number, los = 40): PlayInput {
  const at = kick(kick_.use as KickKind, seed, los, { kick: kick_, ret });
  surprise(at.dfn, ret);
  return { ...at, special: undefined, kicks: undefined, toGo: 4 };
}

/** The rules every ball must follow, on every frame of a film. Returns what was broken. */
export function auditLog(log: PlayLog): string[] {
  const bad: string[] = [];
  const size = frameSize(log.players.length);
  const at = (f: number): [number, number, number] => [log.data[f * size + size - 7], log.data[f * size + size - 6], log.data[f * size + size - 5]];
  const given = log.events.filter((e) => ["snap", "handoff", "pitch", "throw", "catch", "interception", "fumble", "recovery", "tip", "drop", "kick"].includes(e.kind)).map((e) => e.t);
  for (let f = 1; f < log.frames; f++) {
    const [a, b] = [at(f - 1), at(f)];
    const speed = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * log.hz;
    const t = f / log.hz;
    if (!Number.isFinite(speed)) bad.push(`${t.toFixed(2)}: ball is nowhere`);
    else if (speed > 42 && !given.some((g) => Math.abs(g - t) < 0.2)) bad.push(`${t.toFixed(2)}: ball moves ${speed.toFixed(0)} m/s`);
    const [h, was] = [log.holder[f], log.holder[f - 1]];
    if (h !== was && !given.some((g) => t >= g - 0.05 && t <= g + 0.75)) bad.push(`${t.toFixed(2)}: ball goes from ${was} to ${h} with nothing recorded`);
    if (h >= 0) {
      const o = f * size + h * PART_COUNT * 7;
      const gap = Math.hypot(b[0] - log.data[o], b[2] - log.data[o + 2]) / YARD;
      // Measured from his hips: laid out in a dive, his hands are this far ahead of them.
      if (gap > 1.3) bad.push(`${t.toFixed(2)}: ball ${gap.toFixed(1)} yards from the man holding it`);
    }
  }
  return bad;
}
