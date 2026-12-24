/**
 * Training camp battles. Where two men are close at a position, camp decides: three sessions, and you choose what each one tests.
 * The better man at that thing usually wins it, not always. The winner starts, and comes out of camp a little better for it.
 */
import { inbox } from "./gmCareer";
import { teamPlayers } from "./gmLeague";
import { fullName, OVR_WEIGHTS, ovr } from "./gmPlayers";
import { clamp, rngFor } from "./gmRandom";
import { ATTR_LABELS, type AttrKey, type Career, type DepthSlot, type Player, type Pos } from "./gmTypes";

export interface Battle { pos: Pos; a: number; b: number; /** Who won each session so far, and what it tested. */ sessions: Array<{ test: AttrKey; won: 0 | 1 }>; winner?: 0 | 1 }
export interface CampState { year: number; battles: Battle[] }
export const SESSIONS = 3;
/** Starters each position needs, so a battle is always for a real job. */
const JOBS: Array<[Pos, number]> = [["QB", 1], ["RB", 1], ["WR", 3], ["TE", 1], ["OT", 2], ["OG", 2], ["C", 1], ["DE", 2], ["DT", 2], ["OLB", 2], ["MLB", 1], ["CB", 2], ["FS", 1], ["SS", 1]];

/** This camp's battles: the closest calls on the roster, four at most. Drawn once, the first time anybody looks. */
export function campOf(c: Career): CampState | null {
  if (c.phase !== "camp") return null;
  if (c.camp?.year === c.year) return c.camp;
  const mine = teamPlayers(c.userTeam, c.players, true).filter((p) => !p.injury && !p.retired);
  const close: Array<{ gap: number; b: Battle }> = [];
  for (const [pos, jobs] of JOBS) {
    const men = mine.filter((p) => p.pos === pos).sort((x, y) => ovr(y) - ovr(x) || x.id - y.id);
    const a = men[jobs - 1], b = men[jobs];
    if (!a || !b) continue;
    const gap = ovr(a) - ovr(b);
    // A young man with a future gets a longer look.
    if (gap <= 9) close.push({ gap: gap - (b.age <= 23 && b.pot > ovr(b) + 4 ? 3 : 0), b: { pos, a: a.id, b: b.id, sessions: [] } });
  }
  c.camp = { year: c.year, battles: close.sort((x, y) => x.gap - y.gap).slice(0, 4).map((x) => x.b) };
  return c.camp;
}

/** What a session can test at a position: the three things that matter most there. */
export const testsFor = (pos: Pos): AttrKey[] => (Object.entries(OVR_WEIGHTS[pos]) as Array<[AttrKey, number]>).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([k]) => k);
const men = (c: Career, b: Battle): [Player | undefined, Player | undefined] => [c.players[b.a], c.players[b.b]];
/** The chance the first man wins a session of this. */
export function edge(c: Career, b: Battle, test: AttrKey): number {
  const [x, y] = men(c, b);
  if (!x || !y) return 0.5;
  const gap = x.attrs[test] - y.attrs[test] + (x.work - y.work) * 0.05;
  return clamp(0.5 + gap * 0.035, 0.1, 0.9);
}
export const tally = (b: Battle): [number, number] => [b.sessions.filter((s) => s.won === 0).length, b.sessions.filter((s) => s.won === 1).length];

export function runSession(c: Career, index: number, test: AttrKey): string {
  const b = campOf(c)?.battles[index];
  if (!b || b.winner !== undefined) return "That job is settled.";
  const r = rngFor(c.seed, "battle", c.year, b.pos, b.sessions.length);
  const won: 0 | 1 = r() < edge(c, b, test) ? 0 : 1;
  b.sessions.push({ test, won });
  const [x, y] = tally(b);
  const p = men(c, b)[won];
  if (x < 2 && y < 2) return `${p ? fullName(p) : "He"} wins the ${ATTR_LABELS[test].toLowerCase()} session.`;
  b.winner = x > y ? 0 : 1;
  return crown(c, b);
}
function crown(c: Career, b: Battle): string {
  const all = men(c, b);
  const w = all[b.winner!], l = all[b.winner! === 0 ? 1 : 0];
  if (!w || !l) return "That job is settled.";
  for (const { test } of b.sessions) if (w.attrs[test] < 99) w.attrs[test] = Math.min(99, w.attrs[test] + 1);
  w.morale = clamp(w.morale + 8, 0, 100);
  l.morale = clamp(l.morale - 4, 0, 100);
  w.ps = false;
  const { depth } = c.teams[c.userTeam];
  for (const k of Object.keys(depth) as DepthSlot[]) {
    if (k === "KR" || k === "PR") continue;
    const list = depth[k]!;
    const i = list.indexOf(w.id), j = list.indexOf(l.id);
    if (j < 0) continue;
    if (i < 0) list.splice(j, 0, w.id);
    else if (i > j) [list[i], list[j]] = [list[j], list[i]];
  }
  const text = `${fullName(w)} beats out ${fullName(l)} at ${b.pos}, ${Math.max(...tally(b))} sessions to ${Math.min(...tally(b))}.`;
  inbox(c, "news", "Coaching staff", `${b.pos} job won`, text);
  return text;
}
/** Camp breaks. The staff finishes whatever you left open, on the things the position needs most. */
export function closeCamp(c: Career) {
  const camp = campOf(c);
  camp?.battles.forEach((b, i) => { const t = testsFor(b.pos); while (b.winner === undefined) runSession(c, i, t[b.sessions.length % t.length]); });
}
export function validateCamp(raw: unknown): CampState | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const x = raw as Partial<CampState>;
  if (typeof x.year !== "number" || !Array.isArray(x.battles)) return undefined;
  const ok = x.battles.filter((b) => b && typeof b.a === "number" && typeof b.b === "number" && b.pos in OVR_WEIGHTS && Array.isArray(b.sessions)).slice(0, 4)
    .map((b): Battle => ({ pos: b.pos, a: b.a, b: b.b, sessions: b.sessions.filter((s) => s && s.test in ATTR_LABELS && (s.won === 0 || s.won === 1)).slice(0, SESSIONS), ...(b.winner === 0 || b.winner === 1 ? { winner: b.winner } : {}) }));
  return { year: x.year, battles: ok };
}
