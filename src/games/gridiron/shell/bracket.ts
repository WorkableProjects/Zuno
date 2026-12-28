/** Read-only views of the playoffs: the bracket for any field size, who is still in, each club's road and the leaders. */
import { BOWL, LEVEL } from "../gmWords";
import { computeStandings, CONF_NAMES, playoffSeeds, recordText } from "../gmLeague";
import type { Career, Player, ScheduledGame, StatLine } from "../gmTypes";
import { playoffsSet } from "./nav";
import type { Headline } from "./selectors";

export type Round = NonNullable<ScheduledGame["round"]>;
export const ROUND_ORDER: Round[] = ["WC", "DIV", "CONF", "BOWL"];
export const ROUND_TITLE: Record<Round, string> = { get WC() { return LEVEL === "pro" ? "Wild Card" : "First round"; }, get DIV() { return LEVEL === "pro" ? "Divisional" : "Quarterfinal"; }, get CONF() { return LEVEL === "pro" ? "Conference" : "Semifinal"; }, get BOWL() { return BOWL; } };
/** Which half of the bracket a team is in. In college that goes by its seed, not its conference. */
export const halfOf = (c: Career, id: number): 0 | 1 => (c.level === "college" ? (c.ladder?.post?.field[1].includes(id) ? 1 : 0) : c.teams[id].conf);
const CONFS = [0, 1] as const;

export const winnerOf = (g: ScheduledGame): number | null => (g.result ? (g.result.score[0] > g.result.score[1] ? g.home : g.away) : null);
export const loserOf = (g: ScheduledGame): number | null => (g.result ? (g.result.score[0] > g.result.score[1] ? g.away : g.home) : null);
export const playoffGames = (c: Career) => c.schedule.filter((g) => g.round);

/** The round being played now, which is what the menus dress for. Null outside the playoffs. */
export const eventOf = (c: Career): Round | null => (c.phase === "playoffs" ? c.schedule.find((g) => g.round && g.week === c.week)?.round ?? null : null);

/** A place in the bracket. `game` once it is drawn; before that, whoever is already known and what the rest depends on. */
export interface Slot { key: string; round: Round; conf: 0 | 1 | null; game: ScheduledGame | null; home: number | null; away: number | null; note: string }
export interface Bracket {
  /** Teams a conference sent: 4, 6 or 7. */
  field: number;
  rounds: Round[];
  seeds: Record<number, number>;
  slots: Slot[];
  champion: number | null;
}

/** The field is read from the games that were drawn, so changing the rules later cannot redraw a finished bracket. */
export function bracketOf(c: Career): Bracket | null {
  if (!playoffsSet(c)) return null;
  const games = playoffGames(c), wc = games.filter((g) => g.round === "WC").length / 2;
  const field = wc >= 3 ? 7 : wc >= 2 ? 6 : 4, byes = field === 7 ? 1 : field === 6 ? 2 : 0;
  const rounds = ROUND_ORDER.filter((r) => r !== "WC" || wc > 0);
  const st = computeStandings(c.teams, c.schedule), seeds: Record<number, number> = {};
  const order = CONFS.map((x) => (c.level === "college" ? c.ladder?.post?.field[x] ?? [] : playoffSeeds(x, c.teams, st, c.schedule, c.seed).slice(0, field)));
  order.forEach((ids, x) => ids.forEach((id, i) => (seeds[id] = c.level === "college" ? [[1, 4, 5, 8], [2, 3, 6, 7]][x][i] : i + 1)));
  const slots: Slot[] = [];
  const add = (round: Round, conf: 0 | 1, n: number, wait: (i: number) => Pick<Slot, "home" | "note">) => {
    const mine = games.filter((g) => g.round === round && halfOf(c, g.home) === conf).sort((a, b) => seeds[a.home] - seeds[b.home]);
    for (let i = 0; i < n; i++) {
      const g = mine[i] ?? null;
      slots.push({ key: `${round}${conf}${i}`, round, conf, game: g, away: g?.away ?? null, ...(g ? { home: g.home, note: "" } : wait(i)) });
    }
  };
  for (const x of CONFS) {
    if (wc) add("WC", x, wc, () => ({ home: null, note: "To be decided" }));
    add("DIV", x, 2, (i) => (i < byes ? { home: order[x][i], note: i === 0 ? "Lowest seed left" : "Wild Card winner" } : { home: null, note: "Wild Card winners" }));
    add("CONF", x, 1, () => ({ home: null, note: "Divisional winners" }));
  }
  const bowl = games.find((g) => g.round === "BOWL") ?? null;
  // A conference champion is known as soon as his own game is over.
  const won = CONFS.map((x) => { const g = games.find((y) => y.round === "CONF" && halfOf(c, y.home) === x); return g ? winnerOf(g) : null; });
  slots.push({ key: "BOWL", round: "BOWL", conf: null, game: bowl, home: bowl?.home ?? won[0], away: bowl?.away ?? won[1], note: "Conference champions" });
  return { field, rounds, seeds, slots, champion: bowl ? winnerOf(bowl) : null };
}

export interface Standing { state: "missed" | "alive" | "out" | "champion"; /** The game that ended it. */ last?: ScheduledGame }
export function standingOf(c: Career, id: number, b = bracketOf(c)): Standing {
  if (!b?.seeds[id]) return { state: "missed" };
  if (b.champion === id) return { state: "champion" };
  const last = playoffGames(c).find((g) => loserOf(g) === id);
  return last ? { state: "out", last } : { state: "alive" };
}
export const teamsLeft = (c: Career, b = bracketOf(c)) => (b ? Object.keys(b.seeds).map(Number).filter((id) => standingOf(c, id, b).state !== "out") : []);

/** One plain line on where a club stands. */
export function statusLine(c: Career, id: number): string {
  const b = bracketOf(c), t = c.teams[id];
  if (!b) return "";
  const s = standingOf(c, id, b);
  if (s.state === "missed") return `${t.city} missed the playoffs.`;
  if (s.state === "champion") return `${t.city} won the ${BOWL}.`;
  if (s.last) {
    const g = s.last, o = c.teams[winnerOf(g)!], [h, a] = g.result!.score;
    return `${t.city} lost to the ${o.name} ${Math.max(h, a)}-${Math.min(h, a)} in the ${g.round === "BOWL" ? BOWL : LEVEL !== "pro" ? ROUND_TITLE[g.round!].toLowerCase() : g.round === "CONF" ? "conference championship" : `${ROUND_TITLE[g.round!]} round`}.`;
  }
  const next = playoffGames(c).find((g) => !g.result && (g.home === id || g.away === id));
  if (next) { const o = c.teams[next.home === id ? next.away : next.home]; return `${t.city} ${next.neutral ? "face" : next.home === id ? "host" : "visit"} the ${o.name} next.`; }
  const played = playoffGames(c).some((g) => g.result && (g.home === id || g.away === id));
  return played ? `${t.city} won and waits for the next opponent.` : `${t.city} is the No. ${b.seeds[id]} seed and rests this week.`;
}

/** Who a club could meet in the round after the one being played, from every way the open games can still go. */
export function nextOpponents(c: Career, id: number, b = bracketOf(c)): number[] {
  const round = eventOf(c);
  if (!b || !round || standingOf(c, id, b).state !== "alive" || round === "BOWL") return [];
  const conf = halfOf(c, id), left = teamsLeft(c, b);
  if (round === "CONF") return left.filter((x) => halfOf(c, x) !== conf);
  const games = playoffGames(c).filter((g) => g.round === round && halfOf(c, g.home) === conf);
  const resting = left.filter((x) => halfOf(c, x) === conf && !games.some((g) => g.home === x || g.away === x));
  const out = new Set<number>();
  for (let bits = 0; bits < 1 << games.length; bits++) {
    const won = games.map((g, i) => winnerOf(g) ?? ((bits >> i) & 1 ? g.home : g.away));
    const alive = [...resting, ...won].sort((x, y) => b.seeds[x] - b.seeds[y]), at = alive.indexOf(id);
    if (at >= 0) out.add(alive[alive.length - 1 - at]);
  }
  out.delete(id);
  return [...out].sort((x, y) => b.seeds[x] - b.seeds[y]);
}

export interface Leg { round: Round; state: "bye" | "won" | "lost" | "next" | "later" | "never"; game?: ScheduledGame; could: number[] }
/** Every round for one club, in order, whether it got there or not. */
export function roadOf(c: Career, id: number): Leg[] {
  const b = bracketOf(c);
  if (!b?.seeds[id]) return [];
  const now = eventOf(c), nowAt = now ? ROUND_ORDER.indexOf(now) : 9, { state } = standingOf(c, id, b), conf = halfOf(c, id);
  return b.rounds.map((round): Leg => {
    const game = playoffGames(c).find((g) => g.round === round && (g.home === id || g.away === id)), at = ROUND_ORDER.indexOf(round);
    if (game) return { round, game, could: [], state: !game.result ? "next" : winnerOf(game) === id ? "won" : "lost" };
    if (round === "WC") return { round, state: "bye", could: [] };
    if (state === "out") return { round, state: "never", could: [] };
    return { round, state: "later", could: at === nowAt + 1 ? nextOpponents(c, id, b) : teamsLeft(c, b).filter((x) => x !== id && (round === "BOWL") === (halfOf(c, x) !== conf)) };
  });
}

/** Totals from playoff games only. Older saves kept no player lines for other clubs' games. */
export function playoffLeaders(c: Career, key: keyof StatLine, n = 5, games = playoffGames(c)): Array<{ p: Player; v: number; gp: number }> {
  const sum = new Map<number, { v: number; gp: number }>();
  for (const g of games) for (const [k, s] of Object.entries(g.result?.players ?? {})) {
    const at = sum.get(Number(k)) ?? { v: 0, gp: 0 };
    sum.set(Number(k), { v: at.v + (s[key] ?? 0), gp: at.gp + 1 });
  }
  return [...sum].flatMap(([id, x]) => (x.v > 0 && c.players[id] ? [{ p: c.players[id], ...x }] : [])).sort((a, b) => b.v - a.v || a.gp - b.gp || a.p.id - b.p.id).slice(0, n);
}
export const missingStats = (c: Career) => playoffGames(c).some((g) => g.result && !Object.keys(g.result.players).length);

/** The bracket on the ticker, ahead of everything else. */
export function playoffHeadlines(c: Career): Headline[] {
  const round = eventOf(c), b = bracketOf(c);
  if (!round || !b) return [];
  const tag = ROUND_TITLE[round], name = (id: number) => `(${b.seeds[id]}) ${c.teams[id].name}`;
  return playoffGames(c).filter((g) => g.round === round).map((g) => ({
    id: `po${g.id}`, tag, hot: true,
    text: g.result ? `${name(g.away)} ${g.result.score[1]}, ${name(g.home)} ${g.result.score[0]}, final` : `${name(g.away)} ${g.neutral ? "against" : "at"} ${name(g.home)}`,
  }));
}

/** Record going into the playoffs. */
export const regularRecord = (c: Career, id: number) => recordText(computeStandings(c.teams, c.schedule)[id]);
export const confName = (x: 0 | 1) => (LEVEL === "college" ? ["Top half", "Bottom half"][x] : CONF_NAMES[x].replace(" Conference", ""));
