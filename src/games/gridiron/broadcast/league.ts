/**
 * Scores from the other games of the week, as they stand at the same moment. The league works out the rest of the
 * week from fixed seeds, so playing those games ahead here gives the same scores they will be recorded with.
 */
import { bothHalftimes } from "../gmHalftime";
import { playOut } from "../gmCareer";
import { quarterText } from "../gmEngine";
import type { Career, ScheduledGame } from "../gmTypes";
import { gameTime } from "./view";

/** Yards for one man on one snap. */
export interface Gain { at: number; id: number; what: "pass" | "run" | "catch"; yards: number; td: boolean }
export interface LeagueGame {
  id: number;
  away: string;
  home: string;
  frames: Array<{ at: number; quarter: number; score: [number, number] }>;
  /** What each snap put on somebody's line, in the order it happened. Left out where only the result is known. */
  gains?: Gain[];
  final: [number, number];
  finalText: string;
  /** Already played and recorded: always shown as final. */
  recorded: boolean;
}
export interface LeagueScore {
  id: number;
  away: string;
  home: string;
  /** [home, away] */
  score: [number, number];
  state: string;
  final: boolean;
}

export const otherGames = (c: Career, game: ScheduledGame) => c.schedule.filter((x) => x.week === game.week && x.id !== game.id);

export function leagueGame(c: Career, g: ScheduledGame): LeagueGame {
  const base = { id: g.id, away: c.teams[g.away].abbr, home: c.teams[g.home].abbr };
  if (g.result) return { ...base, frames: [], final: g.result.score, finalText: g.result.ot ? "Final/OT" : "Final", recorded: true };
  const { state, result } = playOut(c, g, { halftime: bothHalftimes });
  const frames = state.plays.map((r) => ({
    at: gameTime(r.quarter, r.after && r.after.quarter === r.quarter ? r.after.clock : 0, !!g.round),
    quarter: r.quarter,
    score: r.score,
  }));
  const gains: Gain[] = [];
  state.plays.forEach((r, i) => {
    const o = r.spec.outcome, men = r.spec.offPlayers, td = !!o.touchdown, at = frames[i].at;
    if (r.spec.special) return;
    if (o.kind === "run" || o.kind === "scramble") gains.push({ at, id: men[o.carrierIdx ?? 6]?.id ?? -1, what: "run", yards: o.yards, td });
    // A fumble still gained what it gained, for whoever had the ball.
    const thrown = r.spec.off?.type !== "run", lost = o.kind === "fumble";
    if (lost && !(thrown && (o.targetIdx !== undefined || (o.carrierIdx === 0 && o.defenderIdx !== undefined && o.yards < 0)))) gains.push({ at, id: men[o.carrierIdx ?? o.targetIdx ?? 6]?.id ?? -1, what: "run", yards: o.yards, td });
    if ((o.kind === "complete" || (lost && thrown)) && o.targetIdx !== undefined) gains.push({ at, id: men[o.passerIdx ?? 0]?.id ?? -1, what: "pass", yards: o.yards, td }, { at, id: men[lost ? o.carrierIdx ?? o.targetIdx : o.targetIdx]?.id ?? -1, what: "catch", yards: o.yards, td });
  });
  return { ...base, frames, gains, final: result.score, finalText: result.ot ? "Final/OT" : "Final", recorded: false };
}

/** The best line of its kind in a game so far, or null when nobody has done anything yet. */
export function leaderAt(g: LeagueGame, at: number, what: Gain["what"]): { id: number; yards: number; td: number } | null {
  const sum = new Map<number, { id: number; yards: number; td: number }>();
  for (const x of g.gains ?? []) {
    if (x.at > at) break;
    if (x.what !== what || x.id < 0) continue;
    const s = sum.get(x.id) ?? { id: x.id, yards: 0, td: 0 };
    s.yards += x.yards; s.td += x.td ? 1 : 0;
    sum.set(x.id, s);
  }
  let best: { id: number; yards: number; td: number } | null = null;
  for (const s of sum.values()) if (s.yards > 0 && (!best || s.yards > best.yards)) best = s;
  return best;
}
/** Where a game stands `at` seconds after kickoff. */
export function scoreAt(g: LeagueGame, at: number): LeagueScore {
  const base = { id: g.id, away: g.away, home: g.home };
  const last = g.frames[g.frames.length - 1];
  if (g.recorded || !last || at > last.at) return { ...base, score: g.final, state: g.finalText, final: true };
  let score: [number, number] = [0, 0];
  let quarter = 1;
  for (const f of g.frames) {
    if (f.at > at) break;
    score = f.score;
    quarter = f.quarter;
  }
  return { ...base, score, state: at === 1800 ? "Half" : quarterText(Math.max(quarter, Math.min(4, Math.ceil(at / 900) || 1))), final: false };
}
