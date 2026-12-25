/**
 * What a game does to the men in it. Every hit costs something, and a big one costs far more than several small ones. A man
 * who has been beaten up is slower and weaker, is hurt more easily, and comes off for a while when somebody can take his place.
 * Watched games are measured by the physics. Games on the quick model are worked out from what happened on the play.
 */
import type { GameState, PlayRecord } from "./gmEngine";
import { SLOT_POS } from "./gmLeague";
import { ovr } from "./gmPlayers";
import { weightOf } from "./gmPhysique";
import { hashSeed } from "./gmRandom";
import type { DepthSlot, Player, Pos } from "./gmTypes";
import type { Played } from "./sim/play/run";

export type BlowKind = "hit" | "big" | "pancake";
export interface Blow { id: number; /** Kilonewtons at the worst moment. */ force: number; kind: BlowKind; by?: number }
/** From here a hit is one people talk about. */
export const HEAVY = 6.5;
/** From here a man does not know where he is for a few plays. */
export const DAZING = 9.4;
const DAZE = 5;
/** 0 to 1: how much of a hit is still in him. */
export const dazedOf = (g: Pick<GameState, "dazed">, id: number): number => (g.dazed?.[id] ?? 0) / DAZE;

const LIMIT: Partial<Record<Pos, number>> = { RB: 38, FB: 44, DE: 40, DT: 38, WR: 40, TE: 42, OLB: 44, MLB: 50, CB: 48, FS: 52, SS: 50, OT: 62, OG: 62, C: 68, QB: 200, K: 200, P: 200, LS: 200 };
export const bodyOf = (g: Pick<GameState, "body">, id: number): number => g.body?.[id] ?? 0;
/** How a man looks after what he has taken, for people. */
export const bodyWord = (v: number): string => (v >= 75 ? "Battered" : v >= 50 ? "Banged up" : v >= 25 ? "Sore" : "Fine");
/** Tired legs and a sore body together, 0 to 100. */
export const spent = (g: Pick<GameState, "body" | "fatigue">, id: number): number => Math.min(100, bodyOf(g, id) * 0.75 + Math.min(60, g.fatigue[id] ?? 0) * 0.55);

/** What one blow costs him: little below an ordinary collision, then faster and faster. Light men and brittle ones feel it more. */
export function cost(p: Player, force: number): number {
  const over = Math.max(0, force - 5);
  return (0.17 * force + 0.8 * over * over) * Math.sqrt(225 / weightOf(p)) * (0.75 + p.injProne / 160);
}

/** The blows of a watched snap, off the physics' own log. */
export function measured(rec: PlayRecord, played: Played): Blow[] {
  const man = (i: number | undefined) => (i === undefined || i < 0 ? undefined : i < 11 ? rec.spec.offPlayers[i]?.id : rec.spec.defPlayers[i - 11]?.id);
  const out: Blow[] = [];
  const add = (i: number | undefined, force: number, kind: BlowKind, by?: number) => { const id = man(i); if (id !== undefined) out.push({ id, force, kind, by: man(by) }); };
  for (const e of played.log.events) {
    if (e.kind === "contact" && (e.value ?? 0) >= 2.5) {
      const f = Math.min(12, 0.95 * e.value!);
      add(e.who, f, f >= HEAVY ? "big" : "hit", e.by);
      add(e.by, f * 0.8, "hit", e.who);
    }
    // Flat on his back with somebody on top of him.
    if (e.kind === "pancake") add(e.who, 8.5, "pancake", e.by);
  }
  return out;
}
/** About what a snap on the quick model would have cost: the runner and whoever stopped him, the passer who was hit, and the line every time. */
export function guessed(g: GameState, rec: PlayRecord): Blow[] {
  const o = rec.spec.outcome, off = rec.spec.offPlayers, dfn = rec.spec.defPlayers, out: Blow[] = [];
  if (rec.spec.special || ["kneel", "spike", "penalty"].includes(o.kind)) return out;
  // One seed a snap, then plain steps: this runs on every play of every game in the league.
  let state = hashSeed(g.seed, "blow", rec.n);
  const u = (_: string) => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) >>> 4) / 268435456;
  const hit = (id: number | undefined, force: number, by?: number) => { if (id !== undefined) out.push({ id, force, kind: force >= HEAVY ? "big" : "hit", by }); };
  const stopped = o.kind === "sack" ? 0 : o.kind === "complete" ? o.targetIdx : o.kind === "interception" ? undefined : o.carrierIdx ?? o.targetIdx, by = dfn[o.tacklerIdx ?? o.defenderIdx ?? -1]?.id;
  if (stopped !== undefined && stopped >= 0 && !o.touchdown && o.kind !== "incomplete") { const f = 2.6 + 7.4 * u("tackle") ** 3 + (o.kind === "sack" ? 1.2 : 0); hit(off[stopped]?.id, f, by); hit(by, f * 0.8, off[stopped]?.id); }
  for (let i = 1; i <= 5; i++) hit(off[i]?.id, 2.4 + 1.6 * u(`o${i}`));
  for (let i = 0; i < 4; i++) hit(dfn[i]?.id, 2.4 + 1.8 * u(`d${i}`));
  const flat = u("pancake");
  if (flat < 0.055) { const i = Math.floor(u("who") * 4); if (dfn[i]) out.push({ id: dfn[i].id, force: 8.5, kind: "pancake", by: off[1 + Math.floor(u("by") * 5)]?.id }); }
  return out;
}

/** After every snap from scrimmage: the blows land, whoever is off gets his breath back, and the benches look at who needs a rest. */
export function afterSnap(g: GameState, rec: PlayRecord, blows: Blow[]): void {
  if (!g.rules.fatigue) return;
  const body = (g.body ??= {}), on = new Set([...rec.spec.offPlayers, ...rec.spec.defPlayers].map((p) => p.id));
  rec.blows = blows.filter((b) => b.kind !== "hit").sort((a, b) => b.force - a.force).slice(0, 3);
  if (g.dazed) for (const id of Object.keys(g.dazed).map(Number)) if (--g.dazed[id] <= 0) delete g.dazed[id];
  for (const b of blows) if (b.kind === "big" && b.force >= DAZING) (g.dazed ??= {})[b.id] = DAZE;
  for (const b of blows) { const p = g.players[b.id]; if (p) body[b.id] = Math.min(100, (body[b.id] ?? 0) + cost(p, b.force)); }
  for (const id of g.rest ?? []) { if (body[id]) body[id] = Math.max(start(g.players[id]), body[id] - 0.45); g.fatigue[id] = Math.max(0, (g.fatigue[id] ?? 0) - 2.2); }
  rotate(g, on);
}
/** A man who came into the game worn starts part of the way there. */
export const start = (p: Player | undefined): number => Math.max(0, ((p?.wear ?? 0) - 15) * 0.4);

function rotate(g: GameState, on: Set<number>) {
  const was = g.rest ?? [], next: number[] = [];
  const team = (p: Player) => (p.teamId === g.home.id ? g.home : g.away);
  /** Whoever would come in for him, if there is a healthy man at his position who is not far worse. */
  const cover = (p: Player): boolean => {
    const t = team(p);
    for (const slot in t.depth) {
      const l = t.depth[slot as DepthSlot] ?? [];
      if (!l.includes(p.id) || !SLOT_POS[slot as DepthSlot].includes(p.pos) || slot === "KR" || slot === "PR") continue;
      if (l.some((id) => { const x = g.players[id]; return x && x.id !== p.id && x.pos === p.pos && !x.injury && !x.ps && !g.out.includes(id) && !next.includes(id) && !was.includes(id) && !g.sit?.includes(id) && ovr(x) >= ovr(p) - 22 && spent(g, id) < 45; })) return true;
    }
    return false;
  };
  for (const id of was) { const p = g.players[id]; if (p && !g.keep?.includes(id) && spent(g, id) > (LIMIT[p.pos] ?? 70) * 0.62) next.push(id); }
  for (const id of on) {
    const p = g.players[id];
    if (!p || next.includes(id) || g.keep?.includes(id)) continue;
    if (spent(g, id) >= (LIMIT[p.pos] ?? 70) && cover(p)) next.push(id);
  }
  if (!next.length && !was.length) return;
  if (next.length !== was.length || next.some((id, i) => id !== was[i])) { g.rest = next; g.shift = (g.shift ?? 0) + 1; }
}
/** The coach's word on one of his own: rest him, keep him in whatever happens, or leave it to the staff. */
export function setDuty(g: GameState, id: number, duty: "auto" | "sit" | "keep") {
  g.sit = (g.sit ?? []).filter((x) => x !== id);
  g.keep = (g.keep ?? []).filter((x) => x !== id);
  if (duty === "sit") g.sit.push(id);
  if (duty === "keep") { g.keep.push(id); g.rest = (g.rest ?? []).filter((x) => x !== id); }
  g.shift = (g.shift ?? 0) + 1;
}
export const dutyOf = (g: GameState, id: number): "auto" | "sit" | "keep" => (g.sit?.includes(id) ? "sit" : g.keep?.includes(id) ? "keep" : "auto");
/** Halftime: ice, tape and twelve minutes sitting down. */
export function breather(g: GameState) {
  for (const id of Object.keys(g.body ?? {}).map(Number)) g.body![id] = Math.max(start(g.players[id]), g.body![id] - 7);
  for (const id of Object.keys(g.fatigue).map(Number)) g.fatigue[id] = Math.max(0, g.fatigue[id] - 8);
}
