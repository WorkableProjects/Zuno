/**
 * Forced wins, for God Mode: who has to win which game. A pick for one game beats a run of weeks, that beats one part of the
 * season, and that beats a whole season. Between two rules of the same kind the newer one counts.
 */
import type { Career, ScheduledGame } from "./gmTypes";

export type FateWhen = "season" | "regular" | "playoffs" | "weeks";
export interface FateRule { id: number; team: number; win: boolean; when: FateWhen; from?: number; to?: number; /** One league year, or every one. */ year: number | null }
export interface Fates { rules: FateRule[]; /** Winner by game, for the year it was picked in. */ games: Record<number, number>; year: number }
export const WHEN_NAME: Record<FateWhen, string> = { season: "Whole season", regular: "Regular season", playoffs: "Playoffs", weeks: "Weeks" };
const RANK: Record<FateWhen, number> = { season: 0, regular: 1, playoffs: 1, weeks: 2 };
export const MOST_RULES = 64;

const covers = (r: FateRule, g: ScheduledGame, year: number) =>
  (r.year === null || r.year === year) && (g.home === r.team || g.away === r.team)
  && (r.when === "season" || (r.when === "regular" ? !g.round : r.when === "playoffs" ? !!g.round : g.week >= (r.from ?? 1) && g.week <= (r.to ?? 99)));

/** The side that has to win: 0 home, 1 away, or null when nobody said. */
export function fateOf(c: Pick<Career, "god" | "year">, g: ScheduledGame): 0 | 1 | null {
  const f = c.god?.fates;
  if (!f) return null;
  const pick = f.year === c.year ? f.games[g.id] : undefined;
  if (pick === g.home) return 0;
  if (pick === g.away) return 1;
  let best: FateRule | null = null;
  for (const r of f.rules) if (covers(r, g, c.year) && (!best || RANK[r.when] >= RANK[best.when])) best = r;
  return best ? ((best.team === g.home) === best.win ? 0 : 1) : null;
}
/** Anything out of a save that is not a sound rule is dropped. */
export function cleanFates(v: unknown, teams: number, year: number): Fates | undefined {
  const x = v as Partial<Fates> | undefined;
  if (!x || typeof x !== "object") return undefined;
  const whole = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n);
  const rules = (Array.isArray(x.rules) ? x.rules : []).filter((r): r is FateRule => !!r && typeof r === "object" && whole(r.id) && whole(r.team) && r.team >= 0 && r.team < teams && typeof r.win === "boolean" && r.when in RANK && (r.year === null || whole(r.year)))
    .slice(-MOST_RULES).map((r) => ({ id: r.id, team: r.team, win: r.win, when: r.when, year: r.year, ...(r.when === "weeks" ? { from: whole(r.from) ? r.from : 1, to: whole(r.to) ? r.to : 22 } : {}) }));
  const games: Record<number, number> = {};
  if (x.games && typeof x.games === "object" && x.year === year) for (const [k, t] of Object.entries(x.games)) if (whole(t) && t >= 0 && t < teams) games[Number(k)] = t;
  return rules.length || Object.keys(games).length ? { rules, games, year } : undefined;
}
