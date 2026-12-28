/**
 * Gridiron GM's trophies that follow from the career itself, read whenever it changes (GridironPlay.tsx). Names and what each is
 * worth are in lib/trophyData.ts. A career that God Mode has touched earns none of them.
 */
import { NFL_CLUBS } from "./nfl/clubs";
import type { Career, Player, ScheduledGame, StatLine } from "./gmTypes";

const CLUB_IDS = new Set(NFL_CLUBS.map((x) => `nfl-${x.abbr.toLowerCase()}`));
interface Mine { g: ScheduledGame; side: 0 | 1; us: number; them: number; lines: StatLine[] }
/** Your finished games of this season, first to last. */
function mine(c: Career): Mine[] {
  return c.schedule.flatMap((g) => {
    const side = g.home === c.userTeam ? 0 : g.away === c.userTeam ? 1 : null;
    if (side === null || !g.result) return [];
    const lines = Object.entries(g.result.players).filter(([id]) => c.players[Number(id)]?.teamId === c.userTeam).map(([, l]) => l);
    return [{ g, side: side as 0 | 1, us: g.result.score[side], them: g.result.score[1 - side], lines }];
  }).sort((a, b) => a.g.week - b.g.week);
}
const own = (c: Career, id: number | null | undefined): Player | null => { const p = id == null ? undefined : c.players[id]; return p && p.teamId === c.userTeam ? p : null; };
const won = (c: Career, i: number) => c.history[i]?.champion === c.userTeam;
const last = (c: Career) => c.history[c.history.length - 1];
const PLAYOFFS = 19;

/** The top of the Difficulty slider (RulesScreen.tsx). */
export const TOP_DIFFICULTY = 2;

export const GM_TROPHIES: Record<string, (c: Career, games: Mine[]) => boolean> = {
  "gm-first-game": (c, m) => c.history.length === 0 && !!m[0] && m[0].us > m[0].them && c.schedule.every((g) => (g.home !== c.userTeam && g.away !== c.userTeam) || g.week >= m[0].g.week),
  "gm-shutout": (_c, m) => m.some((x) => x.us > 0 && x.them === 0),
  "gm-one-point": (_c, m) => m.some((x) => x.us - x.them === 1),
  "gm-overtime": (_c, m) => m.some((x) => x.g.result!.ot && x.us > x.them),
  "gm-snow": (_c, m) => m.some((x) => x.g.result!.weather === "Snow" && x.us > x.them),
  "gm-tie": (_c, m) => m.some((x) => x.us === x.them),
  "gm-field-goal": (_c, m) => m.some((x) => x.lines.some((l) => l.longFg >= 50)),
  "gm-draft": (c) => Object.values(c.players).filter((p) => p.draft?.teamId === c.userTeam && p.draft.year === c.year).length >= 5,
  "gm-own-play": (c) => (c.customPlays?.length ?? 0) > 0,
  "gm-playoffs": (c) => c.schedule.some((g) => g.week >= PLAYOFFS && (g.home === c.userTeam || g.away === c.userTeam)),
  "gm-air-400": (_c, m) => m.some((x) => x.lines.some((l) => l.pYds >= 400)),
  "gm-ground-200": (_c, m) => m.some((x) => x.lines.some((l) => l.rYds >= 200)),
  "gm-sacks": (_c, m) => m.some((x) => x.g.result!.team[x.side].sacks >= 6),
  "gm-mvp": (c) => last(c)?.awards.MVP?.teamId === c.userTeam,
  "gm-steal": (c) => (last(c)?.allPro ?? []).some((id) => { const p = own(c, id); return !!p?.draft && p.draft.teamId === c.userTeam && p.draft.round >= 5; }),
  "gm-record": (c) => Object.values(c.records).some((r) => !!own(c, r.playerId) && c.history.length > 0),
  "gm-twelve": (c, m) => m.filter((x) => x.g.week < PLAYOFFS && x.us > x.them).length >= 12 || (last(c)?.userRecord[0] ?? 0) >= 12,
  "gm-rookie-run": (c) => c.history.length === 0 && GM_TROPHIES["gm-playoffs"](c, []),
  "gm-back-to-back": (c) => c.history.some((_, i) => i > 0 && won(c, i) && won(c, i - 1)),
  "gm-hall": (c) => c.hallOfFame.some((h) => { const p = c.players[h.playerId]; return p?.career[p.career.length - 1]?.teamId === c.userTeam; }),
  "gm-worst-first": (c) => c.history.some((_, i) => i > 0 && won(c, i) && c.history[i - 1].userRecord[0] <= 5),
  "gm-unbeaten": (c, m) => {
    const season = m.filter((x) => x.g.week < PLAYOFFS), left = c.schedule.some((g) => g.week < PLAYOFFS && !g.result && (g.home === c.userTeam || g.away === c.userTeam));
    return (c.rules?.difficulty ?? 1) >= TOP_DIFFICULTY && season.length >= 14 && !left && season.every((x) => x.us > x.them);
  },
};
/** What can be earned at a school: things done in one game. Titles, drafts and full seasons belong to the pros. */
const ANYWHERE = new Set(["gm-shutout", "gm-one-point", "gm-overtime", "gm-snow", "gm-field-goal", "gm-own-play", "gm-air-400", "gm-ground-200", "gm-sacks"]);
/** The NFL clubs beaten this season, each a trophy of its own. Only in the NFL league, and only once you are in it. */
export function clubsBeaten(c: Career): string[] {
  if (c.god || c.mode !== "nfl" || c.level) return [];
  return [...new Set(mine(c).filter((x) => x.us > x.them).map((x) => `nfl-${c.teams[x.side ? x.g.home : x.g.away].abbr.toLowerCase()}`))].filter((id) => CLUB_IDS.has(id));
}
export function gmEarned(c: Career): string[] {
  if (c.god) return [];
  const m = mine(c);
  return [...clubsBeaten(c), ...Object.keys(GM_TROPHIES).filter((id) => !c.level || ANYWHERE.has(id)).filter((id) => { try { return GM_TROPHIES[id](c, m); } catch { return false; } })];
}
