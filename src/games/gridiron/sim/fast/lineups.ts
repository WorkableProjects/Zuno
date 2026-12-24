/** Who is on the field for a call, and how good they are right now (fatigue, home field, scheme fit, coaching). */
import { picked } from "../../gmSpecialists";
import { edgeOf, PERSONA_FORCE, type PersonaSetting } from "../../gmPersona";
import { felt } from "../abilities/beyond";
import { SLOT_POS } from "../../gmLeague";
import { ovr, schemeFit } from "../../gmPlayers";
import type { AttrKey, DefPackage, DepthSlot, Personnel, Player, Team } from "../../gmTypes";
import { noteKey } from "./desk";
import { defRatings, offRatings, type DefRatings, type OffRatings } from "./model";

export type Side = 0 | 1;
/** The parts of a game this file reads. The engine's GameState fits. */
export interface LineupGame {
  home: Team;
  away: Team;
  players: Record<number, Player>;
  neutral: boolean;
  out: number[];
  fatigue: Record<number, number>;
  body?: Record<number, number>;
  rest?: number[];
  sit?: number[];
  shift?: number;
  playoff?: boolean;
  rules?: { personas?: PersonaSetting };
}
export interface Unit { players: Player[]; roles: string[] }

export const teamOf = (g: LineupGame, side: Side): Team => (side === 0 ? g.home : g.away);
export const other = (s: Side): Side => (s === 0 ? 1 : 0);

function available(g: LineupGame, p: Player | undefined, teamId: number): p is Player {
  return !!p && p.teamId === teamId && !p.injury && !p.ps && !p.retired && !g.out.includes(p.id);
}

const rosters = noteKey<[Player[] | null, Player[] | null]>();
/** Everybody on one team, found once a game: reading through the whole league takes long. */
function rosterOf(g: LineupGame, side: Side, teamId: number): Player[] {
  const r = rosters.get(g) ?? rosters.set(g, [null, null]);
  return (r[side] ??= Object.values(g.players).filter((p) => p.teamId === teamId));
}

export function slotPlayers(g: LineupGame, side: Side, slot: DepthSlot, count: number, exclude: number[] = []): Player[] {
  const t = teamOf(g, side);
  const out: Player[] = [];
  // Men getting their breath back wait until everybody else who can play here has been asked.
  const off = (id: number) => !!(g.rest?.includes(id) || g.sit?.includes(id));
  const waiting: Player[] = [];
  for (const id of t.depth[slot] ?? []) {
    const p = g.players[id];
    if (available(g, p, t.id) && !exclude.includes(p.id) && !out.includes(p)) (off(id) ? waiting : out).push(p);
    if (out.length >= count) return out;
  }
  for (const p of waiting) { out.push(p); if (out.length >= count) return out; }
  const prefs = SLOT_POS[slot];
  // Best position first, then best man. Rated once each: this runs for every spot on the field.
  const rated: Array<{ p: Player; at: number; o: number }> = [];
  for (const p of rosterOf(g, side, t.id)) if (available(g, p, t.id) && !exclude.includes(p.id) && !out.includes(p)) { const at = prefs.indexOf(p.pos); rated.push({ p, at: at < 0 ? 99 : at, o: ovr(p) }); }
  const pool = rated.sort((x, y) => x.at - y.at || y.o - x.o).map((x) => x.p);
  for (const p of pool) {
    if (out.length >= count) break;
    out.push(p);
  }
  return out;
}

interface Cache { shift: number; ratings: Map<string, { at: number; off?: OffRatings; def?: DefRatings }>; out: number; last: number; units: Map<string, Unit>; bonus: Map<number, number> }
const caches = noteKey<Cache>();
/** Lineups only change when somebody is hurt, so they are worked out once until then. */
function cacheOf(g: LineupGame): Cache {
  const out = g.out.length;
  const last = out ? g.out[out - 1] : 0;
  let c = caches.get(g);
  if (!c) caches.set(g, (c = { shift: g.shift ?? 0, out, last, ratings: new Map(), units: new Map(), bonus: new Map() }));
  else if (c.out !== out || c.last !== last || c.shift !== (g.shift ?? 0)) { c.shift = g.shift ?? 0; c.out = out; c.last = last; c.units.clear(); c.ratings.clear(); }
  return c;
}

function taker(g: LineupGame, side: Side) {
  const used: number[] = [];
  return (slot: DepthSlot, n: number) => {
    const ps = slotPlayers(g, side, slot, n, used);
    for (const p of ps) used.push(p.id);
    return ps;
  };
}

/** Any other group a game keeps asking for, worked out once until somebody is hurt. */
export function keptUnit(g: LineupGame, key: string, make: () => Unit): Unit {
  const { units } = cacheOf(g);
  let u = units.get(key);
  if (!u) units.set(key, (u = make()));
  return u;
}

/** The eleven for a personnel grouping: QB, five linemen, back, receivers, tight ends, fullback. */
export function offenseUnit(g: LineupGame, side: Side, per: Personnel): Unit {
  const units = cacheOf(g).units;
  const key = `${side}o${per}`;
  const hit = units.get(key);
  if (hit) return hit;
  const take = taker(g, side);
  const qb = take("QB", 1);
  const ol = [...take("LT", 1), ...take("LG", 1), ...take("C", 1), ...take("RG", 1), ...take("RT", 1)];
  const rb = take("RB", 1);
  const fbs = per === "21" || per === "22" ? take("FB", 1) : [];
  const tes = take("TE", per === "12" || per === "22" ? 2 : per === "10" ? 0 : 1);
  const wrs = take("WR", 4 - fbs.length - tes.length);
  const players = [...qb, ...ol, ...rb, ...wrs, ...tes, ...fbs];
  const roles = ["QB", "LT", "LG", "C", "RG", "RT", "RB", ...wrs.map(() => "WR"), ...tes.map(() => "TE"), ...fbs.map(() => "FB")];
  const u = { players: players.slice(0, 11), roles: roles.slice(0, 11) };
  units.set(key, u);
  return u;
}

/** The eleven for a package: four up front, linebackers, corners, free safety, strong safety. */
export function defenseUnit(g: LineupGame, side: Side, pkg: DefPackage): Unit {
  const units = cacheOf(g).units;
  const key = `${side}d${pkg}`;
  const hit = units.get(key);
  if (hit) return hit;
  const t = teamOf(g, side);
  const odd = t.defBase === "3-4";
  const take = taker(g, side);
  const front = odd ? [...take("LE", 1), ...take("DT", 1), ...take("RE", 1), ...take("ROLB", 1)] : [...take("LE", 1), ...take("DT", 2), ...take("RE", 1)];
  const lbs = pkg === "Nickel" ? [...take("MLB", 1), ...take("LOLB", 1)] : pkg === "Dime" ? take("MLB", 1) : odd ? [...take("LOLB", 1), ...take("MLB", 2)] : [...take("LOLB", 1), ...take("MLB", 1), ...take("ROLB", 1)];
  const cbs = take("CB", pkg === "Nickel" ? 3 : pkg === "Dime" ? 4 : 2);
  const players = [...front, ...lbs, ...cbs, ...take("FS", 1), ...take("SS", 1)];
  const roles = ["DL", "DL", "DL", odd ? "EDGE" : "DL", ...lbs.map(() => "LB"), ...cbs.map((_, i) => (i < 2 ? "CB" : "NB")), "FS", "SS"];
  const u = { players: players.slice(0, 11), roles: roles.slice(0, 11) };
  units.set(key, u);
  return u;
}

function coachBonus(t: Team, p: Player): number {
  const group = { QB: "QB", RB: "RB", FB: "RB", WR: "WR", TE: "WR", OT: "OL", OG: "OL", C: "OL", DE: "DL", DT: "DL", OLB: "LB", MLB: "LB", CB: "DB", FS: "DB", SS: "DB", K: "ST", P: "ST", LS: "ST" }[p.pos] as keyof Team["staff"];
  const c = t.staff[group];
  const coord = ["QB", "RB", "WR", "OL"].includes(group) ? t.staff.OC : group === "ST" ? undefined : t.staff.DC;
  return ((c?.rating ?? 60) - 60) / 25 + ((coord?.rating ?? 60) - 60) / 30;
}

/** Who he is and how he feels, as points on every rating. Only what holds from the first snap to the last. */
function mindBonus(g: LineupGame, p: Player, side: Side): number {
  const force = PERSONA_FORCE[g.rules?.personas ?? "standard"] ?? 1;
  return force ? 24 * edgeOf(p, { home: !g.neutral && side === 0, lead: 0, quarter: 1, playoff: !!g.playoff, opponent: teamOf(g, side === 0 ? 1 : 0).id, bad: false }, force) : 0;
}

/** Points added to every attribute of a player today. */
function lift(g: LineupGame, p: Player, side: Side, bonus = cacheOf(g).bonus): number {
  let fixed = bonus.get(p.id);
  if (fixed === undefined) {
    const t = teamOf(g, side);
    fixed = (!g.neutral && side === 0 ? 1.5 : 0) + schemeFit(p, t.offScheme, t.defBase) + coachBonus(t, p) + mindBonus(g, p, side);
    bonus.set(p.id, fixed);
  }
  return fixed - tired(g, p);
}
/** Points off every rating: tired legs, and a body that has been hit. */
const tired = (g: LineupGame, p: Player) => Math.min(6, (g.fatigue[p.id] ?? 0) * 0.12) + Math.max(0, (g.body?.[p.id] ?? 0) - 18) * 0.11;

/** Effective attribute: fatigue, home field, scheme fit and coaching. */
export const rate = (g: LineupGame, p: Player | undefined, key: AttrKey, side: Side): number => (p ? felt(p.attrs[key]) + lift(g, p, side) : 40);

const lifts = (g: LineupGame, u: Unit, side: Side, rested: boolean): number[] => {
  const { bonus } = cacheOf(g);
  return u.players.map((p) => lift(g, p, side, bonus) + (rested ? tired(g, p) : 0));
};
/** `rested` leaves fatigue out: what a staff knows about its players before the game wears on them. */
export function offRatingsOf(g: LineupGame, side: Side, per: Personnel, rested = false): OffRatings {
  const u = offenseUnit(g, side, per);
  const { ratings } = cacheOf(g);
  const key = `r${side}${per}`;
  const hit = rested && ratings.get(key)?.off;
  if (hit) return hit;
  const r = offRatings(per, u.players.map(attrsOf), u.players[0]?.clutch, lifts(g, u, side, rested));
  if (rested) ratings.set(key, { at: 0, off: r });
  return r;
}
export function defRatingsOf(g: LineupGame, side: Side, pkg: DefPackage, rested = false): DefRatings {
  const u = defenseUnit(g, side, pkg);
  const { ratings } = cacheOf(g);
  const key = `r${side}${pkg}`;
  const hit = rested && ratings.get(key)?.def;
  if (hit) return hit;
  const r = defRatings(pkg, teamOf(g, side).defBase, u.players.map(attrsOf), lifts(g, u, side, rested));
  if (rested) ratings.set(key, { at: 0, def: r });
  return r;
}
const lifted = new WeakMap<object, { of: string; out: Player["attrs"] }>();
const attrsOf = (p: Player): Player["attrs"] => {
  let over = "";
  for (const k in p.attrs) if (p.attrs[k as AttrKey] > 99) over += k + p.attrs[k as AttrKey];
  if (!over) return p.attrs;
  const all = JSON.stringify(p.attrs);
  const hit = lifted.get(p);
  if (hit?.of === all) return hit.out;
  const out = { ...p.attrs };
  for (const k in out) out[k as AttrKey] = felt(out[k as AttrKey]);
  lifted.set(p, { of: all, out });
  return out;
};
/** The engine's own reading of both elevens for a snap, tired legs included. Read again every few plays, since fatigue builds slowly. */
export function onField(g: LineupGame & { plays: unknown[] }, side: Side, per: Personnel, pkg: DefPackage): { off: OffRatings; def: DefRatings } {
  const r = cacheOf(g).ratings;
  const now = g.plays.length >> 4;
  const ok = `${side}${per}`;
  const dk = `${side}${pkg}`;
  let o = r.get(ok);
  if (!o || o.at !== now) r.set(ok, (o = { at: now, off: offRatingsOf(g, side, per) }));
  let d = r.get(dk);
  if (!d || d.at !== now) r.set(dk, (d = { at: now, def: defRatingsOf(g, other(side), pkg) }));
  return { off: o.off!, def: d.def! };
}

/** The distance this team's kicker makes half the time today. */
export function kickRange(g: LineupGame & { weather: string }, side: Side, kicker: Player | undefined = keptUnit(g, side ? "1kick" : "0kick", () => ({ players: [picked(teamOf(g, side), "k", g.players, (p) => !g.out.includes(p.id)) ?? slotPlayers(g, side, "K", 1)[0]].filter((p) => !!p), roles: [] })).players[0]): number {
  const wind = g.weather === "Wind" ? 1.5 : g.weather === "Snow" ? 3 : g.weather === "Rain" ? 1 : 0;
  return 56 + (rate(g, kicker, "kpw", side) - 75) / 4 + (rate(g, kicker, "kac", side) - 75) / 7 - wind;
}
