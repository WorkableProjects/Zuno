/** Players between two leagues: a line on a list becomes a man on a roster, and the other way around. Name, face and number of his own stay. */
import { attrsForOverall } from "../gmGod";
import { teamPlayers, teamRating, autoDepth } from "../gmLeague";
import { assignNumber, completePlayer, generatePlayer, ovr, ROSTER_TEMPLATE, schemeFit } from "../gmPlayers";
import { clamp, gauss, rngFor, type Rng } from "../gmRandom";
import type { Career, Player, Pos, Team } from "../gmTypes";
import type { Level, SchoolLevel } from "../gmWords";
import { faceOf } from "../shell/portrait";
import { levelOf, makeStar, placeOf, rowFrom, starFrom, usual, type PastRow, type Star } from "./sides";

/** Everything he has done so far, the seasons of the league he is in now included. */
export const pastOf = (c: Career, p: Player): PastRow[] => [...(p.before ?? []), ...p.career.filter((x) => x.teamId >= 0).map((x) => rowFrom(x.year, levelOf(c), placeOf(c, x.teamId), p.pos, x.stats))];
export const toStar = (c: Career, p: Player, level: Level, team: number): Star => starFrom(p, ovr(p), level, team, pastOf(c, p));

/** What is worth nothing at a school: nobody there plays for money. */
function amateur(p: Player, level: SchoolLevel) {
  p.contract = { years: [] };
  if (p.focus === "money") p.focus = "playing time";
  if (p.persona?.includes("Mercenary")) p.persona = [...new Set(p.persona.map((x) => (x === "Mercenary" ? "Grinder" : x)))] as Player["persona"];
  // Boys have not grown into their bodies yet, and nobody shaves.
  if (level === "hs") { p.weightLb = Math.round((p.weightLb ?? 210) * 0.87); p.look = { ...p.look, skin: faceOf(p).skin, beard: "none" }; }
}
/** The same man for the same number, always: build, face, habits and the shape of his ratings. */
export function grow(seed: number, s: Star, level: Level): Player {
  const p = generatePlayer(rngFor(seed, "man", s.id), { pos: s.pos, quality: clamp(s.ovr, 40, 90), id: s.id, teamId: null, age: 20 });
  if (s.type && s.type !== p.archetype) { p.archetype = s.type; p.abilities = undefined; completePlayer(p); }
  Object.assign(p, { first: s.first, last: s.last, age: s.age, yrs: s.yrs, pot: Math.max(s.pot, s.ovr), attrs: attrsForOverall(s.pos, p.attrs, s.ovr), college: "" });
  p.contract = { years: [] };
  if (s.past?.length) p.before = s.past;
  if (s.draft) p.draft = { year: s.draft[0], round: s.draft[1], pick: s.draft[2], teamId: s.team };
  if (level !== "pro") amateur(p, level);
  return p;
}
/** Somebody nobody outside has heard of, for the rest of a roster. */
export function kid(c: Pick<Career, "seed" | "nextId">, level: SchoolLevel, pos: Pos, quality: number, yrs: number, r: Rng): Player {
  const q = clamp(quality, 30, 90), pot = q + (3 - yrs) * 3.2 + Math.abs(gauss(r, level === "hs" ? 11 : 6, 6));
  return grow(c.seed, makeStar(c.seed, c.nextId++, level, 0, q, pot, yrs, pos), level);
}
/** Puts a man on a team, with a number nobody there wears. */
export function join(c: Pick<Career, "seed" | "players">, p: Player, t: Team, college = "") {
  const taken = new Set(teamPlayers(t.id, c.players, true).filter((x) => x.id !== p.id).map((x) => x.num));
  p.teamId = t.id;
  p.ps = false;
  if (college) p.college = college;
  if (!p.num || taken.has(p.num)) assignNumber(rngFor(c.seed, "jersey", p.id, t.id), p, taken);
  c.players[p.id] = p;
}

const gap = (k: number) => (k === 0 ? 0 : k === 1 ? 4.5 : k === 2 ? 8 : 11);
/** A whole roster for a school of this standing: four classes, older ones better, with the names that are known in their places. */
export function squad(c: Pick<Career, "seed" | "nextId" | "players">, t: Team, level: SchoolLevel, rating: number, named: Star[], college: string) {
  const r = rngFor(c.seed, "squad", level, t.school ?? t.id, c.nextId), known = named.map((s) => grow(c.seed, s, level)), mine: Player[] = [];
  for (const [pos, n] of ROSTER_TEMPLATE) {
    const have = known.filter((p) => p.pos === pos);
    for (let k = have.length; k < n; k++) { const yrs = Math.floor(r() * 4); have.push(kid(c, level, pos, gauss(r, rating + 1 - gap(k) + (yrs - 1.8) * 1.6, 3.4), yrs, r)); }
    mine.push(...have);
  }
  for (const p of mine) join(c, p, t, college);
  tune(c.players, t, rating, new Set(named.map((s) => s.id)));
}
/** Moves everybody without a name a little, until the team is rated what it should be. */
export function tune(players: Record<number, Player>, t: Team, rating: number, leave: ReadonlySet<number>, most = 14) {
  autoDepth(t, players);
  for (let k = 0; k < 3; k++) {
    const d = Math.round(clamp((rating - teamRating(t, players).ovr) * 1.15, -most, most));
    if (!d) break;
    for (const p of teamPlayers(t.id, players, true)) if (!leave.has(p.id)) { p.attrs = attrsForOverall(p.pos, p.attrs, clamp(ovr(p) + d, 25, 96)); p.pot = Math.max(p.pot, ovr(p)); }
    autoDepth(t, players);
  }
}
/** Who he would play behind, and whether the way they play suits him: what a player asks before he comes. */
export function roomFor(c: Career, t: Team, p: Player): { better: number; fit: number } {
  return { better: teamPlayers(t.id, c.players).filter((x) => x.pos === p.pos && x.yrs < 3 && ovr(x) >= ovr(p) - 1).length, fit: schemeFit(p, t.offScheme, t.defBase) };
}
/** How good the players are who come in at the bottom of a school. */
export const freshLevel = (level: SchoolLevel, prestige: number): number => usual(level, prestige) - (level === "hs" ? 8.5 : 7);
