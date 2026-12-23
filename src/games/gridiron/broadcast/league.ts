/**
 * Scores from the other games of the week, as they stand at the same moment. The league works out the rest of the
 * week from fixed seeds, so playing those games ahead here gives the same scores they will be recorded with.
 */
import { bothHalftimes } from "../gmHalftime";
import { gameSeed } from "../gmCareer";
import { quarterText, simulateGame } from "../gmEngine";
import type { Career, ScheduledGame } from "../gmTypes";
import { gameTime } from "./view";

export interface LeagueGame {
  id: number;
  away: string;
  home: string;
  frames: Array<{ at: number; quarter: number; score: [number, number] }>;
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
  const { state, result } = simulateGame({ home: c.teams[g.home], away: c.teams[g.away], players: c.players, seed: gameSeed(c, g), playoff: !!g.round, neutral: g.neutral, week: g.week, rules: c.rules, halftime: bothHalftimes });
  const frames = state.plays.map((r) => ({
    at: gameTime(r.quarter, r.after && r.after.quarter === r.quarter ? r.after.clock : 0, !!g.round),
    quarter: r.quarter,
    score: r.score,
  }));
  return { ...base, frames, final: result.score, finalText: result.ot ? "Final/OT" : "Final", recorded: false };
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
