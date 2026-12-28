/**
 * The director decides what goes on air and when. Pure: it is handed the game as the viewer knows it (`View` and
 * `Seen`, never the live GameState) and returns segments for the shared queue. A segment is only made when it has
 * something to say; quiet stretches are intentional.
 */
import { clamp } from "../gmRandom";
import { JOY_WORDS, pickJoy, pickRage, RAGE_WORDS } from "../field3d/touchdown";
import { CRUSHING, impactWord } from "../sim/log/impacts";
import { ritualOf } from "../nfl/rituals";
import { BOWL, groupName, LEVEL, speak } from "../gmWords";
import { conferenceOf } from "../ladder/names";
import { BITS, type Bit } from "../field3d/coachBits";
import type { Act } from "../field3d/life";
import { armToward, refereeWords, rideFor, sceneLength, signalFor, type SceneCue } from "../field3d/scenePlan";
import { clockAt, paces, rarePlay, tiles, type Fact, type Pace, type Tracking, headline, titleOf } from "../gmTracking";
import { taleOf } from "../gmPersona";
import { gameStories } from "../gmStories";
import { overtimeOf, overtimeSecs, validateRules } from "../gmRules";
import { clockText, finishGame, type GameState, type PlayRecord } from "../gmEngine";
import { CONF_NAMES, computeStandings, DIV_NAMES, divisionOrder, playoffSeeds, recordText, starters, teamRating } from "../gmLeague";
import { heightOf, weightOf } from "../gmPhysique";
import { fullName, ovr, shortName } from "../gmPlayers";
import type { AttrKey, Career, DepthSlot, Player, PlayScript, ScheduledGame, Standing, Team } from "../gmTypes";
import type { BugEvent } from "./bugEvents";
import type { Seen } from "./bugState";
import { RANK, type NewItem } from "./eventQueue";
import type { Man } from "../field3d/ceremonyPlan";
import { nextAround, type Around } from "./around";
import type { LeagueScore } from "./league";
import type { Entrance } from "../field3d/traditions";
import { isLive, party, podium, showMs, STARS, tradition, walkout } from "./playoffShow";
import type { Level } from "./settings";
import { COIN_MS, hookMs, hookStars, SHORT_FROM } from "./hook/plan";
import { STATION_IDS } from "./networks/stations";
import { mapMs } from "./segments/mapTime";
import { showOf } from "./themes";
import { ordinal, plural, spotText } from "./situation";
import { GREETING, airDate, dateText, roundName, type Conditions, type Theme } from "./themes";
import {
  bestPlays, greatest, currentDrive, howText, leaderIn, lineOf, other, passCalls, performers, playerRef, pointsOffTurnovers, quarterYards, redZone, SIDES, thirdDown, wpBefore,
  type DriveNow, type PlayerRef, type Rate, type View,
} from "./view";

/** Fixed for the whole game. */
export interface Show {
  c: Career;
  game: ScheduledGame;
  /** [home, away] */
  teams: [Team, Team];
  /** Records before kickoff. */
  records: [string, string];
  standings: Record<number, Standing>;
  theme: Theme;
  cond: Conditions;
  /** The side you coach, or null when watching. */
  coach: 0 | 1 | null;
  /** The one man this broadcast keeps coming back to: yours, in Road to Glory. */
  hero?: { id: number; title: string; text: string };
}

export type Lane = "show" | "card" | "replay" | "moment" | "unit";
interface Base {
  /** The one sentence a screen reader gets. */
  say: string;
}
export interface UnitRow { id: number; slot: string; num: number; name: string; rating: number }
export interface KeyRow { title: string; text: string; side: 0 | 1; a: { label: string; value: number }; b: { label: string; value: number } }
export interface RaceRow { seed: number; teamId: number; abbr: string; name: string; record: string; playing: 0 | 1 | null; note: string }
export interface TeamRow { label: string; home: string; away: string; h: number; a: number; lowWins?: boolean }

export type HallAct = "oath" | "saga" | "weigh" | "fire" | "turning" | "relic" | "gates" | "poll" | "clips" | "raid" | "rundown" | "signoff";
export type Segment =
  | (Base & { kind: "trophy"; lane: "show" })
  | (Base & { kind: "open"; lane: "show"; round: string; date: string; stadium: string; weather: string })
  /** The opening: two stars, home first, to the package's own music. `open` is the board that stands in for it when nothing may move. */
  | (Base & { kind: "hook"; lane: "show"; stars: [number, number]; rows: SegmentOf<"tape">["rows"]; open: SegmentOf<"open">; day: string; short: boolean })
  /** Five of a club on its own mark in the middle of the field. */
  | (Base & { kind: "five"; lane: "show"; side: 0 | 1; ids: number[] })
  | (Base & { kind: "booth"; lane: "card"; names: [string, string]; faces: [number, number] })
  | (Base & { kind: "ratings"; lane: "show"; side: 0 | 1; id: number; rows: Array<[label: string, value: number]> })
  | (Base & { kind: "draft-class"; lane: "show"; side: 0 | 1; year: number; /** No draft yet in this league: his age and number stand where the round and the pick would. */ young?: boolean; rows: Array<{ round: number; pick: number; name: string; pos: string; school: string }> })
  | (Base & { kind: "stakes"; lane: "show"; lines: string[]; ratings: [Rating, Rating]; seasons: [string, string] })
  | (Base & { kind: "stories"; lane: "show"; rows: Array<{ player: PlayerRef; title: string; text: string }> })
  | (Base & { kind: "keys"; lane: "show"; rows: KeyRow[] })
  | (Base & { kind: "lineup"; lane: "show"; side: 0 | 1; offense: UnitRow[]; defense: UnitRow[]; star: PlayerRef; coach: string })
  | (Base & { kind: "toss"; lane: "show"; winner: 0 | 1; receives: 0 | 1; captains: [PlayerRef[], PlayerRef[]]; named: boolean; overtime: boolean })
  | (Base & { kind: "quarter"; lane: "show"; quarter: number; scores: [number[], number[]]; total: [number, number]; yards: [number, number]; leaders: PlayerRef[]; next: string; wind: Conditions["wind"] })
  | (Base & { kind: "league"; lane: "show"; title: string; games: LeagueScore[] })
  | (Base & { kind: "two-minute"; lane: "show"; timeouts: [number, number]; wp: number; need: string; needSide: 0 | 1 | null; qbs: [PlayerRef | null, PlayerRef | null]; situation: string })
  | (Base & { kind: "half-score"; lane: "show"; scores: [number[], number[]]; total: [number, number]; plays: Array<{ quarter: number; clock: string; side: 0 | 1; text: string; score: [number, number] }> })
  | (Base & { kind: "team-stats"; lane: "show"; title: string; rows: TeamRow[] })
  | (Base & { kind: "performers"; lane: "show"; title: string; top: PlayerRef; rest: PlayerRef[] })
  | (Base & { kind: "race"; lane: "show"; conf: string; rows: RaceRow[] })
  | (Base & { kind: "overtime"; lane: "show"; rules: string[]; timeouts: number })
  /** The acts of the three guests: the poll, the clips and the raid of Twitch, the rundown and the sign-off of SportsCenter, and of Colossus: The Oath, the Saga, the Weighing, the Last Fire, the Turning, the Relic and the Closing of the Gates. */
  | (Base & { kind: "hall"; lane: "show"; act: HallAct; title: string; lines: Array<{ side: 0 | 1; big: string; text: string; sub?: string; weigh?: [number, number] }>; score?: [number, number]; id?: number })
  | (Base & { kind: "final-player"; lane: "show"; player: PlayerRef; stats: Array<[string, string]>; season: string; plays: string[] })
  /** The whole game as one line: who was ahead of whom, and the plays that moved it. `path` is the home side's chance, 0 to 1. */
  | (Base & { kind: "story"; lane: "show"; title: string; path: number[]; quarters: number[]; marks: Array<{ at: number; side: 0 | 1; text: string; clock: string; by: number }> })
  /** Every drive where it was on the field, from the offense's own goal line. */
  | (Base & { kind: "drives"; lane: "show"; title: string; rows: Array<{ side: 0 | 1; from: number; to: number; plays: number; result: string; quarter: number }> })
  /** How far a quarterback has been throwing it, and what came of it. */
  | (Base & { kind: "throws"; lane: "show"; title: string; player: PlayerRef; bands: Array<{ label: string; made: number; of: number; yards: number }> })
  /** Two men who will see a lot of each other. */
  | (Base & { kind: "tape"; lane: "show"; men: [PlayerRef, PlayerRef]; ids: [number, number]; rows: Array<{ label: string; away: string; home: string; up: 0 | 1 | null }> })
  | (Base & { kind: "standings"; lane: "show"; title: string; lines: string[]; rows: Array<{ teamId: number; abbr: string; name: string; record: string; side: 0 | 1 | null }> })
  // Playoff ceremonies. The 3D field plays them; the flat view and reduced motion show the board each one carries.
  | (Base & { kind: "walkout"; lane: "show"; side: 0 | 1; entrance: Entrance; tradition: { name: string; line: string }; names: Array<{ id: number; num: number; first: string; last: string; pos: string; rating: number }>; bodies: Man[]; card: SegmentOf<"lineup"> })
  | (Base & { kind: "coin"; lane: "show"; toss: SegmentOf<"toss">; bodies: [Man[], Man[]] })
  | (Base & { kind: "halfshow"; lane: "show" })
  /** The home crowd's own ritual, by the tunnel. */
  | (Base & { kind: "tradition"; lane: "show"; side: 0 | 1; title: string; line: string; bodies: Man[] })
  | (Base & { kind: "holiday"; lane: "show"; title: string; line: string })
  | (Base & { kind: "podium"; lane: "show"; side: 0 | 1; score: string; bowl: boolean; title: string; mvp: PlayerRef | null; bodies: Man[] })
  | (Base & { kind: "mvp"; lane: "show"; card: SegmentOf<"final-player">; bodies: Man[] })
  | (Base & { kind: "player"; lane: "card"; player: PlayerRef; note: string })
  | (Base & { kind: "drive"; lane: "card"; drive: DriveNow; text: string; dir: 1 | -1 })
  | (Base & { kind: "matchup"; lane: "card"; off: PlayerRef; def: PlayerRef; caught: Rate; yards: number })
  | (Base & { kind: "rates"; lane: "card"; title: string; side: 0 | 1; rows: Array<{ label: string; made: number; of: number }> })
  | (Base & { kind: "drive-start"; lane: "card"; side: 0 | 1; spot: string; text: string })
  | (Base & { kind: "turnovers"; lane: "card"; rows: Array<{ side: 0 | 1; won: number; points: number }> })
  | (Base & { kind: "win-prob"; lane: "card"; side: 0 | 1; from: number; to: number; path: number[] })
  | (Base & { kind: "timeout"; lane: "card"; side: 0 | 1; left: number; reason: string; score: [home: number, away: number] })
  | (Base & { kind: "adjust"; lane: "card"; side: 0 | 1; title: string; lines: string[] })
  | (Base & { kind: "ritual"; lane: "card"; side: 0 | 1; title: string; text: string })
  /** A minute with the rest of the league, true to this moment of the evening. */
  | (Base & { kind: "around"; lane: "card"; side: 0 | 1; around: Around })
  /** Somebody on the sideline with a microphone, and what she or he has found out. */
  | (Base & { kind: "report"; lane: "card"; side: 0 | 1; by: string; text: string })
  /** A word from somebody who paid for it. None of them exist. */
  | (Base & { kind: "sponsor"; lane: "card"; name: string; line: string; color: string; shape: number })
  | (Base & { kind: "receive"; lane: "card"; side: 0 | 1; text: string })
  /** A stoppage on the field itself: the referee explains a flag, or a man is helped off. */
  /** An offense comes on for the first time in a half: who they are, where they line up. */
  | (Base & { kind: "unit"; lane: "unit"; side: 0 | 1; qb: { id: number; /** "9th season", or where he plays when he is not a pro yet. */ season: string } })
  /** Every drive after that: they walk on over a word about the game, or about the rest of the league. */
  | (Base & { kind: "walkon"; lane: "unit"; side: 0 | 1; topic: string; title: string; note: string; facts: Array<{ value: string; label: string }> })
  | (Base & { kind: "moment"; lane: "moment"; scene: SceneCue; side: 0 | 1; title: string; who: string; words: string })
  | (Base & { kind: "replay"; lane: "replay"; /** One of a countdown: the rest of it can be skipped as well. */ reel?: boolean; title: string | null; /** The number worth stopping the film for. */ stamp: { label: string; value: string; unit: string } | null; rec: PlayRecord; script: PlayScript; pace: Pace[]; label: string; how: string; facts: string[]; /** What field tracking measured, in the order the film shows it. */ stats: Fact[] });
export type SegmentKind = Segment["kind"];
export type SegmentOf<K extends SegmentKind> = Extract<Segment, { kind: K }>;
interface Rating { off: number; def: number; ovr: number }

export type OnAir = BugEvent | Segment;
export const isSegment = (x: OnAir | null | undefined): x is Segment => !!x && "lane" in x;

/** The side of the picture a card goes on, away from the ball. `x` is the ball on the field, 0 to 120 yards. */
export const clearSide = (x: number): "left" | "right" => (x < 60 ? "right" : "left");

/** How long somebody who has not seen it before needs to find it and read it: about 200 words a minute, and a moment to look over. */
export function readMs(p: Segment): number {
  const words = (x: string) => x.split(/\s+/).filter(Boolean).length, rows = p.kind === "around" ? p.around.rows.length : p.kind === "league" ? p.games.length : 0;
  const n = p.kind === "around" ? words(`${p.around.title} ${p.around.note} ${p.around.rows.map((r) => `${r.label} ${r.value} ${r.note ?? ""}`).join(" ")}`) : words(p.say ?? "") + Math.max(0, rows - 4) * 3;
  return Math.min(11_000, 1500 + n * 300);
}
export const item = (payload: Segment, ms: number, hold = true): NewItem<OnAir> => ({
  rank: RANK.segment, hold, payload,
  // A board waits for its transition, and everything on it stays up long enough to be read out loud. Ceremonies keep their own time.
  ms: isLive(payload) || payload.kind === "hook" || payload.lane === "replay" || payload.lane === "moment" || payload.lane === "unit" ? ms : Math.max(readMs(payload), payload.lane === "card" ? Math.round(ms * 1.4) : ms + 2300),
});
const shorten = (level: Level, full: number, short: number) => (level === "full" ? full : short);

export function makeShow(c: Career, game: ScheduledGame, theme: Theme, cond: Conditions, coach: 0 | 1 | null): Show {
  speak(c.mode, c.level, conferenceOf(c));
  const standings = computeStandings(c.teams, c.schedule);
  const teams: [Team, Team] = [c.teams[game.home], c.teams[game.away]];
  return { c, game, teams, standings, records: [recordText(standings[game.home]), recordText(standings[game.away])], theme, cond, coach };
}

// ---------------------------------------------------------------------------
// Before the game

const sameDivision = (a: Team, b: Team) => a.conf === b.conf && a.div === b.div;
const streakText = (n: number) => (n > 0 ? `won ${n} straight` : `lost ${-n} straight`);

/** Why this game matters, most important first. Only what the schedule and standings really say. */
export function stakes(s: Show): string[] {
  const { c, game, teams, standings } = s;
  const out: string[] = [];
  if (game.round === "BOWL") out.push(`The winner is the ${c.year} champion.`);
  else if (game.round === "CONF") out.push(`The winner goes to the ${BOWL}.`);
  else if (game.round === "DIV") out.push(LEVEL === "pro" ? "The winner plays for the conference championship." : "The winner goes to the semifinals.");
  else if (game.round === "WC") out.push("The loser's season ends today.");
  if (!game.round && sameDivision(teams[0], teams[1])) out.push(LEVEL === "college" ? (teams[0].conf === 0 ? `A game in the ${CONF_NAMES[0]}.` : "") : `${LEVEL === "hs" ? "District" : "Division"} game in the ${groupName(teams[0])}.`);
  if (out[out.length - 1] === "") out.pop();
  if (!game.round && !game.special && LEVEL !== "college" && game.week >= 10) {
    for (const i of SIDES) {
      const t = teams[i];
      const seeds = playoffSeeds(t.conf, c.teams, standings, c.schedule, c.seed);
      const at = seeds.indexOf(t.id);
      if (at >= 0) out.push(`${t.city} holds the No. ${at + 1} seed.`);
      else {
        const last = standings[seeds[6]];
        const me = standings[t.id];
        const back = (last.w - me.w + (me.l - last.l)) / 2;
        if (back <= 2) out.push(`${t.city} is ${back <= 0 ? "even with" : back === 0.5 ? "half a game behind" : `${plural(back, "game")} behind`} the last playoff spot.`);
      }
    }
  }
  const met = c.schedule.find((x) => x.result && x.id !== game.id && x.week < game.week && ((x.home === game.home && x.away === game.away) || (x.home === game.away && x.away === game.home)));
  if (met?.result) {
    const [h, a] = met.result.score;
    out.push(h === a ? `They tied ${h}-${a} in week ${met.week}.` : `${c.teams[h > a ? met.home : met.away].city} won the first meeting ${Math.max(h, a)}-${Math.min(h, a)} in week ${met.week}.`);
  }
  for (const i of SIDES) if (Math.abs(standings[teams[i].id].streak) >= 3) out.push(`${teams[i].city} has ${streakText(standings[teams[i].id].streak)}.`);
  if (game.week === 1) out.push("The first game of the season for both clubs.");
  return out.slice(0, 4);
}

function unit(t: Team, players: Record<number, Player>, slots: DepthSlot[], keys: AttrKey[]): number {
  const seen = new Set<number>();
  const ps = slots.flatMap((x) => starters(t, x, players)).filter((p) => !seen.has(p.id) && seen.add(p.id));
  return ps.length ? Math.round(ps.reduce((n, p) => n + keys.reduce((m, k) => m + p.attrs[k], 0) / keys.length, 0) / ps.length) : 50;
}
const OL: DepthSlot[] = ["LT", "LG", "C", "RG", "RT"];
const FRONT: DepthSlot[] = ["LE", "DT", "RE"];
/** The three widest gaps between a unit and the unit it lines up against. */
export function threeKeys(s: Show): KeyRow[] {
  const P = s.c.players;
  const rows: Array<KeyRow & { gap: number }> = [];
  for (const o of SIDES) {
    const off = s.teams[o];
    const def = s.teams[other(o)];
    const add = (offLabel: string, defLabel: string, x: number, y: number, offTitle: string, defTitle: string, offText: string, defText: string) =>
      rows.push({ gap: Math.abs(x - y), side: x >= y ? o : other(o), title: x >= y ? offTitle : defTitle, text: x >= y ? offText : defText, a: { label: `${off.abbr} ${offLabel}`, value: x }, b: { label: `${def.abbr} ${defLabel}`, value: y } });
    add("pass protection", "pass rush", unit(off, P, OL, ["pbk"]), unit(def, P, ["LE", "DT", "RE", "ROLB"], ["prs"]), "Time to throw", "Pressure up front", `${off.city} should keep the pocket clean.`, `${def.city} can reach the quarterback without blitzing.`);
    add("run blocking", "run front", unit(off, P, [...OL, "TE"], ["rbk"]), unit(def, P, [...FRONT, "MLB"], ["tak", "str"]), "Room to run", "Shut the run down", `${off.city} can lean on the ground game.`, `${def.city} can make them one-dimensional.`);
    add("receivers", "corners", unit(off, P, ["WR"], ["rte", "spd"]), unit(def, P, ["CB"], ["mcv", "spd"]), "Win outside", "Cover the outside", `${off.city} has the speed to win on the boundary.`, `${def.city} can leave their corners alone.`);
  }
  return rows.sort((a, b) => b.gap - a.gap).slice(0, 3).map(({ gap: _gap, ...r }) => r);
}

function lineup(s: Show, side: 0 | 1): SegmentOf<"lineup"> {
  const t = s.teams[side];
  const used = new Set<number>();
  const take = (slots: Array<[DepthSlot, number]>): UnitRow[] =>
    slots.flatMap(([slot, n]) => starters(t, slot, s.c.players, n + 2).filter((p) => !used.has(p.id)).slice(0, n).map((p) => (used.add(p.id), { id: p.id, slot, num: p.num, name: shortName(p), rating: ovr(p) })));
  const offense = take([["QB", 1], ["RB", 1], ["WR", 3], ["TE", 1], ...OL.map((x): [DepthSlot, number] => [x, 1])]);
  const three = t.defBase === "3-4";
  const defense = take([["LE", 1], ["DT", three ? 1 : 2], ["RE", 1], ["LOLB", 1], ["MLB", three ? 2 : 1], ["ROLB", 1], ["CB", 2], ["FS", 1], ["SS", 1]]);
  const best = [...offense, ...defense].reduce((a, b) => (b.rating > a.rating ? b : a));
  const p = s.c.players[best.id];
  const star: PlayerRef = { id: p.id, name: `${p.first} ${p.last}`, pos: p.pos, num: p.num, side, line: `Rated ${best.rating}` };
  const oc = s.c.userTeam === t.id && s.coach === side ? s.c.coachName : "";
  return { kind: "lineup", lane: "show", side, offense, defense, star, coach: oc, say: `${t.city} ${t.name} starting lineup. ${offense[0]?.name ?? ""} at quarterback.` };
}

/** Its quarterback, introduced: shown once a game for each side, when it is about to run its first real play. */
export function unitIntro(s: Show, side: 0 | 1, rows: UnitRow[]): NewItem<OnAir> {
  const t = s.teams[side], p = s.c.players[(rows.find((r) => r.slot === "QB") ?? rows[0])?.id ?? -1];
  const years = p ? p.yrs + 1 : 0, season = t.level ? "" : `${ordinal(Math.max(1, years))} NFL Season`;
  return item({ kind: "unit", lane: "unit", side, qb: { id: p?.id ?? -1, season }, say: p ? `At quarterback for the ${t.name}, ${p.first} ${p.last}, number ${p.num}. Age ${p.age}${season && `, ${season}`}.` : `The ${t.name} offense.` }, 7000);
}

/**
 * What is on screen while they walk on for a later drive. `turn` counts these: the subject changes every time, and one that
 * has nothing to say yet, or was told last time (`before`), is passed over. Everything comes from what the viewer has already seen.
 */
export function walkOn(s: Show, v: View, side: 0 | 1, at: Seen, league: LeagueScore[], turn: number, before = ""): NewItem<OnAir> {
  const t = s.teams[side], foe = other(side), them = s.teams[foe], [mine, theirs] = [v.team[side], v.team[foe]];
  const start = `${t.name} ball at ${spotText(s.teams, side, at.ballOn)}`;
  type Card = { topic: string; title: string; note: string; facts: Array<{ value: string; label: string }> };
  const f = (value: string | number, label: string) => ({ value: String(value), label });
  const topics: Array<() => Card | null> = [
    () => {
      const last = v.drives.filter((d) => d.team === side && d.result && d.plays > 0).slice(-3);
      return last.length ? { topic: "drives", title: `${t.name} drives`, note: start, facts: last.reverse().map((d, i) => f(d.result, `${i ? (i === 1 ? "Before that" : "Earlier") : "Last drive"}: ${d.plays} ${d.plays === 1 ? "play" : "plays"}, ${d.yards} yards`)) } : null;
    },
    // The scores change all evening, so it starts with a different game each time.
    () => {
      if (league.length < 2) return null;
      const from = (turn * 2) % league.length, list = league.slice(from).concat(league.slice(0, from)).slice(0, 4);
      return { topic: "league", title: "Around the league", note: start, facts: list.map((g) => f(`${g.away} ${g.score[1]}, ${g.home} ${g.score[0]}`, g.state)) };
    },
    () => {
      const qb = leaderIn(v, side, "pYds");
      const more = performers(v, 4, side).filter((p) => p.id !== qb?.id).slice(0, 2);
      const list = [...(qb ? [qb] : []), ...more].filter((p) => p.line);
      return list.length ? { topic: "leaders", title: `${t.city} leaders`, note: start, facts: list.map((p) => f(p.line, `${p.name}, ${p.pos}`)) } : null;
    },
    () => (mine.totalYds + theirs.totalYds > 60 ? { topic: "yards", title: "The game so far", note: `${t.abbr} first, then ${them.abbr}`, facts: [f(`${mine.totalYds} to ${theirs.totalYds}`, "Total yards"), f(`${mine.firstDowns} to ${theirs.firstDowns}`, "First downs"), f(`${clockText(mine.top)} to ${clockText(theirs.top)}`, "Possession"), f(`${mine.turnovers} to ${theirs.turnovers}`, "Turnovers")] } : null),
    () => (mine.thirdAtt >= 3 ? { topic: "third", title: `${t.city} on offense`, note: start, facts: [f(`${mine.thirdConv} of ${mine.thirdAtt}`, "Third downs"), f(mine.rushYds, "Rushing yards"), f(mine.passYds, "Passing yards"), f(mine.penalties, `Penalties for ${mine.penYds} yards`)] } : null),
    () => {
      const list = performers(v, 3, foe).filter((p) => p.line && !["QB", "RB", "FB", "WR", "TE"].includes(p.pos)).slice(0, 3);
      return list.length ? { topic: "defense", title: `Watch the ${them.name} defense`, note: start, facts: list.map((p) => f(p.line, `${p.name}, ${p.pos}`)) } : null;
    },
  ];
  let card: Card | null = null;
  for (let i = 0; i < topics.length && !card; i++) { const x = topics[(turn + i) % topics.length](); if (x && x.topic !== before) card = x; }
  // Nothing has happened yet that is worth a number: who they are this season.
  card ??= { topic: "season", title: `${t.city} ${t.name}`, note: start, facts: [f(s.records[side], `${t.abbr} this season`), f(s.records[foe], `${them.abbr} this season`)] };
  return item({ kind: "walkon", lane: "unit", side, ...card, say: `${card.title}. ${card.facts.map((x) => `${x.label}: ${x.value}`).join(". ")}.` }, 8200);
}

function toss(s: Show, v: View, winner: 0 | 1, overtime: boolean, takes = overtime): SegmentOf<"toss"> {
  const pick = (side: 0 | 1) => {
    const t = s.teams[side];
    const mine = Object.values(s.c.players).filter((p) => p.teamId === t.id && !p.ps && !p.injury && !p.retired && !["K", "P", "LS"].includes(p.pos));
    const flagged = mine.filter((p) => p.captain);
    return { flagged: flagged.length > 0, list: (flagged.length ? flagged : mine).sort((a, b) => ovr(b) - ovr(a) || a.id - b.id).slice(0, 3).map((p) => playerRef(v, p.id, "")) };
  };
  const [h, a] = [pick(0), pick(1)];
  // At kickoff the winner defers and kicks; in overtime the winner takes the ball.
  const receives = takes ? winner : other(winner);
  return { kind: "toss", lane: "show", winner, receives, captains: [h.list, a.list], named: h.flagged && a.flagged, overtime, say: `${s.teams[winner].name} win the toss${takes ? " and take the ball" : " and defer"}. ${s.teams[receives].name} receive.` };
}

const DAYS = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
/** Two men in numbers, the visitor on the left. */
function headToHead(away: Player, home: Player): SegmentOf<"tape">["rows"] {
  const row = (label: string, a: number, h: number): SegmentOf<"tape">["rows"][number] => ({ label, away: String(a), home: String(h), up: a === h ? null : a > h ? 1 : 0 }), at = (k: AttrKey, label: string) => row(label, away.attrs[k], home.attrs[k]);
  return [row("Overall", ovr(away), ovr(home)), ...(away.pos === "QB" && home.pos === "QB" ? [at("thp", "Arm"), at("awr", "Awareness"), at("spd", "Speed")] : [at("spd", "Speed"), at("str", "Strength"), at("awr", "Awareness")])];
}
export function pregame(s: Show, v: View, level: Level): NewItem<OnAir>[] {
  if (level === "off") return [];
  const { game, teams, theme, cond } = s;
  const bowl = game.round === "BOWL";
  const round = roundName(game, teams[0].conf);
  const date = dateText(airDate(s.c.year, game.week));
  const open: SegmentOf<"open"> = { kind: "open", lane: "show", round, date, stadium: game.neutral ? "Neutral site" : teams[0].stadium, weather: cond.text, say: `${round}. ${teams[1].city} ${teams[1].name} at ${teams[0].city} ${teams[0].name}. ${cond.text}.` };
  const out: NewItem<OnAir>[] = [];
  if (bowl) out.push(item({ kind: "trophy", lane: "show", say: `${theme.name}. The trophy is in the building.` }, shorten(level, 5200, 3600)));
  const hello = GREETING[theme.id], men = hookStars(s.c, teams, game.id, s.hero?.id);
  if (men) {
    // The season is in the opening itself: in its picture and in its music.
    const day = DAYS[airDate(s.c.year, game.week).getUTCDay()], short = level !== "full", rows = headToHead(men[1], men[0]).slice(0, 4);
    out.push(item({ kind: "hook", lane: "show", stars: [men[0].id, men[1].id], rows, open, day, short, say: `${hello ? `${hello[0]}. ` : ""}${open.say} ${fullName(men[1])} against ${fullName(men[0])}.` }, hookMs(showOf(theme), short ? SHORT_FROM : 0)));
  } else out.push(item(open, shorten(level, 5200, 3800)));
  const stars = STARS[game.round ?? "REG"];
  if (level !== "full") {
    // The Zuno Bowl keeps its walkouts even in the short broadcast.
    if (bowl) out.push(item(walkout(s, 1, 1, lineup(s, 1)), showMs("walkout", 1)), item(walkout(s, 0, 1, lineup(s, 0)), showMs("walkout", 1)));
    return out;
  }
  const lines = stakes(s);
  const rate = (t: Team): Rating => teamRating(t, s.c.players);
  if (lines.length) out.push(item({ kind: "stakes", lane: "show", lines, ratings: [rate(teams[0]), rate(teams[1])], seasons: s.records, say: lines.join(" ") }, 4400));
  // Who to watch, and why: what these men are carrying into the game.
  const hero = s.hero && s.c.players[s.hero.id], told = [...(hero ? [{ player: hero, side: (hero.teamId === teams[0].id ? 0 : 1) as 0 | 1, title: s.hero!.title, text: s.hero!.text }] : []), ...gameStories(s.c, game).filter((x) => x.player.id !== hero?.id)].slice(0, 3);
  if (told.length >= (hero ? 1 : 2)) out.push(item({ kind: "stories", lane: "show", rows: told.map((x) => ({ player: playerRef(v, x.player.id), title: x.title, text: x.text })), say: told.map((x) => `${fullName(x.player)}: ${x.text}`).join(" ") }, 5400));
  // On a real station five of each side take the middle of the field; everywhere else there are three keys to talk about.
  if (inHall(s)) out.push(item(oath(s), 5600));
  if (onStation(s)) out.push(five(s, 1), five(s, 0));
  else out.push(item({ kind: "keys", lane: "show", rows: threeKeys(s), say: "Three keys to the game." }, 4800));
  // The opening has already set two men against each other.
  if (!men && (game.round || told.length < (hero ? 1 : 2))) out.push(item(tale(s, v), 3600));
  const t = toss(s, v, v.toss?.winner ?? v.openingKick, false, v.toss?.takes ?? false);
  // Three captains a side walk out for the coin: the ones who wear the C, or the best men they have.
  const caps = SIDES.map((x) => party(s, x, null).slice(0, 3)) as [Man[], Man[]];
  t.captains.forEach((list, x) => list.forEach((p, n) => { const q = s.c.players[p.id]; if (q) caps[x][n] = { num: q.num, heightIn: heightOf(q), weightLb: weightOf(q) }; }));
  const coin = item({ kind: "coin", lane: "show", toss: t, bodies: caps, say: t.say }, onStation(s) ? COIN_MS : showMs("coin"));
  if (!game.round) {
    // Every game has its walkouts: the visitors first, then the home side the way that club has always done it.
    out.push(item(walkout(s, 1, stars, lineup(s, 1)), showMs("walkout", stars)), item(walkout(s, 0, stars, lineup(s, 0)), showMs("walkout", stars)), coin);
    return out;
  }
  // Wild Card weekend belongs to the home crowd. From the Divisional round on, both teams come out of the tunnel.
  out.push(game.round === "WC" ? item(lineup(s, 1), 5200) : item(walkout(s, 1, stars, lineup(s, 1)), showMs("walkout", stars)));
  out.push(item(walkout(s, 0, stars, lineup(s, 0)), showMs("walkout", stars)));
  out.push(coin);
  return out;
}

/** A small card once the show is over: who is about to get the ball. */
export function kickoffCard(s: Show, receives: 0 | 1, level: Level): NewItem<OnAir>[] {
  if (level !== "full") return [];
  const t = s.teams[receives];
  const w = s.cond.wind && s.cond.kind === "Wind" ? ` Wind at ${s.cond.wind.mph} mph.` : "";
  return [...(onStation(s) ? [booth(s)] : []), item({ kind: "receive", lane: "card", side: receives, text: `${t.city} receives.${w}`, say: `${t.city} receives the kickoff.${w}` }, 1800)];
}

// ---------------------------------------------------------------------------
// Between plays

/** What has been shown, so the director does not repeat itself. */
export interface Memory {
  /** Play number of the last card. */
  card: number;
  /** Facts already told, by key. */
  told: Record<string, number>;
  /** A scorer's card waits for the extra point. */
  scorer: { rec: PlayRecord; wpFrom: number } | null;
  /** Replays shown so far. A wild game gets choosier, so the show never eats into it. */
  replays: number;
  /** Milliseconds of cards and replays so far. Left out, none. */
  air?: number;
  /** The play the last one showed. */
  replayed: number;
  /** Around the league: the play of the last one, how many there have been, and what it was about. */
  around: { last: number; n: number; topic: string };
  /** The play of the last word from the sideline. */
  report: number;
}
export const newMemory = (): Memory => ({ card: -9, told: {}, scorer: null, replays: 0, replayed: -9, around: { last: 0, n: 0, topic: "" }, report: 0 });

export interface After {
  show: Show;
  level: Level;
  quick: boolean;
  /** The game including the play just seen. */
  view: View;
  rec: PlayRecord;
  at: Seen;
  to: Seen;
  memory: Memory;
  /** The call may still be challenged: say nothing about it yet. */
  inDoubt: boolean;
  script: (r: PlayRecord) => PlayScript;
  /** Measurements a physics play adds (throw speed, separation). Shown only when present. */
  facts?: string[];
  /** The other games at this moment, and how much of the rest of the league he wants to see. */
  league?: LeagueScore[];
  aroundLevel?: "all" | "less" | "off";
  /** Field tracking for a play there is film of. */
  track?: (r: PlayRecord) => Tracking | null;
}


/** What a side needs from here, or null when the score does not press it yet. */
export function needText(diff: number): string | null {
  if (diff === 0) return "Any score takes the lead";
  if (diff > 0) return null;
  const d = -diff;
  if (d <= 2) return "A field goal takes the lead";
  if (d === 3) return "A field goal ties it";
  if (d <= 5) return "Needs a touchdown";
  if (d === 6) return "A touchdown and the extra point win it";
  if (d === 7) return "A touchdown and the extra point tie it";
  if (d === 8) return "A touchdown and a two-point try tie it";
  return d <= 16 ? "Needs two scores" : d <= 24 ? "Needs three scores" : `Trails by ${d}`;
}

const keyMoment = (s: PlayScript): number => {
  for (const k of ["interception", "touchdown", "fumble", "sack", "catch", "kick", "handoff"] as const) {
    const e = s.events.find((x) => x.kind === k);
    if (e) return e.t;
  }
  return 0;
};
/** Milliseconds of transition at each end of a replay. */
const REPLAY_OUT = 700;
/** The whole play from the snap to the whistle, slow around the moment that decided it, with what field tracking measured. */
export function replayOf(r: PlayRecord, script: PlayScript, label: string, facts: string[] = [], track: Tracking | null = null): NewItem<OnAir> {
  const end = (script.frames.length - 1) * script.dt;
  const at = (kinds: string[]) => script.events.filter((e) => kinds.includes(e.kind)).at(-1)?.t;
  const pace = paces(track ?? { snap: script.events.find((e) => e.kind === "snap" || e.kind === "kick")?.t ?? 0, over: at(["whistle", "tackle", "touchdown", "incomplete", "sack"]) ?? end, key: keyMoment(script) }, end);
  const o = r.spec.outcome;
  const stats = track ? tiles(track) : [];
  const own = !stats.length && o.kind === "complete" && o.airYards !== undefined ? [`${o.airYards} yards in the air`, ...(o.yards > o.airYards ? [`${o.yards - o.airYards} after the catch`] : [])] : [];
  const how = howText(r);
  const title = track ? titleOf(track) : null;
  const star = track ? headline(track) : null;
  const told = stats.map((f) => `${f.label} ${f.value}${f.unit === "%" ? "%" : f.unit ? ` ${f.unit}` : ""}`).join(", ");
  return item({ kind: "replay", lane: "replay", rec: r, script, pace, label, how, title, stamp: star && star.rare >= 0.3 ? { label: star.label, value: star.value, unit: star.unit } : null, facts: [...own, ...facts].slice(0, 3), stats, say: `Replay. ${title ? `${title}. ` : ""}${how}.${told ? ` ${told}.` : ""}` }, Math.round(clockAt(pace, end)) + REPLAY_OUT);
}

/** The flag and the injury of a play as they are seen on the field. Null when there is neither. */
export function momentOf(r: PlayRecord, v: View, hurt: Array<{ playerId: number; name: string; weeks: number }>, down: number, key: number): NewItem<OnAir> | null {
  const men = [...r.spec.offPlayers, ...r.spec.defPlayers];
  const side = (off: boolean): 0 | 1 => (off ? r.poss : r.poss ? 0 : 1);
  const worst = [...hurt].sort((a, b) => b.weeks - a.weeks).find((h) => men.some((m) => m.id === h.playerId));
  if (worst) {
    const who = men.findIndex((m) => m.id === worst.playerId);
    const p = men[who];
    const ride = rideFor(worst.weeks);
    const out = worst.weeks <= 1 ? "Out for the rest of the game" : worst.weeks >= 8 ? "Likely out for the season" : `Out about ${worst.weeks} weeks`;
    const scene: SceneCue = { key, kind: "injury", who, ride };
    return item({ kind: "moment", lane: "moment", scene, side: side(who < 11), title: "Injury timeout", who: `${p.pos} ${p.name}`, words: `${worst.name}. ${out}.`, say: `Injury timeout. ${p.name}, ${worst.name.toLowerCase()}. ${out}.` }, Math.round(sceneLength(scene) * 1000));
  }
  const o = r.spec.outcome;
  const flag = o.penalty ?? o.declined;
  if (!flag) return null;
  const by = "by" in flag && flag.by !== undefined ? men.find((m) => m.id === flag.by) : undefined;
  const pen = o.penalty?.waved ? undefined : o.penalty;
  const other = pen?.offset, also = other ? men.find((m) => m.id === other.by) : undefined;
  // Marked off short of the usual five, ten or fifteen: the goal line was too close.
  const half = !!pen && !other && pen.name !== "Defensive pass interference" && pen.yards % 5 !== 0;
  const words = refereeWords({ half, ...(other ? { offset: { ...other, num: also?.num } } : {}), name: flag.name, on: flag.on, yards: pen?.yards ?? 0, autoFirst: pen?.autoFirst, lossOfDown: pen?.lossOfDown, after: pen?.after, later: pen?.later, num: by?.num, declined: !pen, down });
  const scene: SceneCue = { key, kind: "flag", signal: signalFor(flag.name), against: flag.on === "off" ? 0 : 1, first: !!pen?.autoFirst, declined: !pen || !!other, dir: r.spec.dir, words: words.split(" ").length };
  return { firm: true, ...item({ kind: "moment", lane: "moment", scene, side: side(flag.on === "off"), title: "Referee", who: v.teams[side(flag.on === "off")].name, words, say: words }, Math.round(sceneLength(scene) * 1000)) };
}

/**
 * So close that they bring the chains out: he needed exactly what he got, or came up a yard short on third or fourth down. The ruling
 * is the one that already counts; this only shows how near it was.
 */
export function measureOf(r: PlayRecord, v: View, to: Seen, key: number, roll: number): NewItem<OnAir> | null {
  const o = r.spec.outcome;
  if (r.down < 3 || r.dist < 2 || r.spec.special || !["run", "complete", "scramble"].includes(o.kind) || o.penalty || o.declined || o.touchdown || to.phase !== "play" || (to.quarter % 2 === 0 && to.clock < 40)) return null;
  const made = o.yards === r.dist, short = o.yards === r.dist - 1;
  if ((!made && !short) || roll > 0.4) return null;
  const words = made ? "First down, by the nose of the ball." : r.down === 4 ? "Short, by less than a yard. The ball goes over." : "Short, by less than a yard. Fourth down.";
  const scene: SceneCue = { key, kind: "measure", made, dir: r.spec.dir };
  return { firm: true, ...item({ kind: "moment", lane: "moment", scene, side: r.poss, title: "Measurement", who: v.teams[r.poss].name, words, say: `They are bringing the chains out. ${words}` }, Math.round(sceneLength(scene) * 1000)) };
}

/** Somebody has been thrown out of the game. */
export function ejectionOf(r: PlayRecord, v: View, key: number): NewItem<OnAir> | null {
  if (r.ejected === undefined) return null;
  const who = [...r.spec.offPlayers, ...r.spec.defPlayers].findIndex((m) => m.id === r.ejected), p = v.players[r.ejected];
  if (who < 0 || !p) return null;
  const side: 0 | 1 = who < 11 ? r.poss : r.poss ? 0 : 1, words = `Number ${p.num} has been ejected. He is done for the day.`;
  const scene: SceneCue = { key, kind: "eject", who };
  return { firm: true, ...item({ kind: "moment", lane: "moment", scene, side, title: "Ejected", who: `${p.pos} ${fullName(p)}`, words, say: `${fullName(p)} has been thrown out of the game. ${v.teams[side].name} have to go on without him.` }, Math.round(sceneLength(scene) * 1000)) };
}

/** The referee goes to the screen, comes back out and tells everybody what it is now. `after` is the play as it counts. */
export function reviewOf(words: string, changed: boolean, after: PlayRecord, v: View, side: 0 | 1, key: number): NewItem<OnAir> {
  const o = after.spec.outcome, signal: Act = o.touchdown || o.defTouchdown ? "score" : o.kind === "incomplete" ? "wave" : armToward(after.spec.dir);
  const scene: SceneCue = { key, kind: "review", changed, signal, dir: after.spec.dir, words: words.split(" ").length };
  return { firm: true, ...item({ kind: "moment", lane: "moment", scene, side, title: "Referee", who: changed ? "Call overturned" : v.teams[side].name, words, say: words }, Math.round(sceneLength(scene) * 1000)) };
}

/** How often it has boiled over already: nobody fights on every play. */
export interface Tempers { fights: number; rants: number; last: number }
const HOT = /roughing|personal|unnecessary|facemask|horse/i;
/**
 * Whether somebody loses his temper after this play, and who. Rough fouls and big hits start fights, more so late in a close
 * game. A flag that costs a coach a lot, or a ball given away, brings him down the sideline to an official.
 */
export function temperOf(r: PlayRecord, v: View, film: PlayScript | null, t: Tempers, close: boolean, key: number, roll: number, second: number): NewItem<OnAir> | null {
  if (r.spec.special || key - t.last < 9) return null;
  const o = r.spec.outcome, pen = o.penalty, edge = close ? 1.6 : 1;
  const hit = film?.events.some((e) => e.kind === "move" && (e.move === "bighit" || e.move === "pancakeblock") && e.clean) ?? false;
  if (t.fights < 2 && roll < ((pen && HOT.test(pen.name) ? 0.5 : hit ? 0.09 : 0.006) * edge)) {
    const men = [...r.spec.offPlayers, ...r.spec.defPlayers], who = pen?.by !== undefined ? men.findIndex((m) => m.id === pen.by) : 1 + Math.floor(second * 5), man = men[Math.max(0, who)], pile = Math.floor(second * 100) % 2 === 0;
    const scene: SceneCue = { key, kind: "scuffle", who: Math.max(0, who), ...(pile ? { pile } : {}) }, side: 0 | 1 = who < 11 ? r.poss : r.poss ? 0 : 1;
    const words = pile ? "It goes to the ground, everybody jumps on, and the officials have to dig them out." : ["They have to be pulled apart.", "Both sides come running.", "The officials step in between them.", "That one kept going after the whistle."][Math.floor(second * 4)];
    return item({ kind: "moment", lane: "moment", scene, side, title: "Tempers flare", who: v.teams[side].name, words, say: `${man.name} is in the middle of it. ${words}` }, Math.round(sceneLength(scene) * 1000));
  }
  const mad: 0 | 1 = pen ? (pen.on === "off" ? r.poss : r.poss ? 0 : 1) : r.poss, gave = o.kind === "interception" || (o.kind === "fumble" && !!o.recoveredByDefense);
  if (t.rants < 3 && roll < ((pen && (pen.yards >= 10 || pen.autoFirst) ? 0.34 : gave ? 0.1 : 0) * edge)) {
    const scene: SceneCue = { key, kind: "tirade", side: mad, color: v.teams[mad].colors[0] };
    const words = pen ? [`He wants to know who saw ${pen.name.toLowerCase()}.`, "He has not stopped talking since the flag.", "He would like a word about that one."][Math.floor(second * 3)] : ["He thinks he was fouled before the ball came loose.", "He wanted a flag, and he is telling them so."][Math.floor(second * 2)];
    return item({ kind: "moment", lane: "moment", scene, side: mad, title: `${v.teams[mad].name} head coach`, who: "Not happy", words, say: `The ${v.teams[mad].name} head coach is letting the official have it. ${words}` }, Math.round(sceneLength(scene) * 1000));
  }
  return null;
}

/** After a touchdown: the head coach meets the men who scored it on their way off. */
export function greetingOf(r: PlayRecord, v: View, key: number, roll: number): NewItem<OnAir> | null {
  const o = r.spec.outcome;
  if (!o.touchdown && !o.defTouchdown) return null;
  const side: 0 | 1 = o.defTouchdown ? (r.poss ? 0 : 1) : r.poss, drive = v.drives.at(-1);
  const who = o.defTouchdown ? 11 + (o.defenderIdx ?? 0) : o.kind === "complete" ? o.targetIdx ?? 7 : o.carrierIdx ?? 6;
  const other = side ? 0 : 1, n = v.plays.filter((p) => p.spec.outcome.touchdown || p.spec.outcome.defTouchdown).length, seed = Math.floor(roll * 1000);
  const scene: SceneCue = { key, kind: "score", side, color: v.teams[side].colors[0], foe: v.teams[other].colors[0], who, joy: pickJoy(n, seed), rage: pickRage(n, seed) };
  const pick = (l: string[]) => l[(seed + n) % l.length];
  const words = `${scene.joy === "tap" && drive && drive.team === side && drive.plays > 5 && !o.defTouchdown ? `${drive.plays} plays, and every man of them gets a hand on the helmet.` : pick(JOY_WORDS[scene.joy!])} ${pick(RAGE_WORDS[scene.rage!])}`;
  return item({ kind: "moment", lane: "moment", scene, side, title: v.teams[side].name, who: "Touchdown", words, say: words }, Math.round(sceneLength(scene) * 1000));
}

const BIT_WORDS: Record<Bit, string[]> = {
  slam: ["That headset will not work again.", "He did not like that. The headset paid for it."], qbtalk: ["He wants the next one done a certain way.", "A quick word with the quarterback before they go again."], signal: ["The next one is coming in by hand.", "He is sending it in himself."],
  rookie: ["A hand on the shoulder, and something quiet.", "He has a word for him, and nobody else gets to hear it."], pace: ["He has been up and down that sideline all night.", "Somebody upstairs is getting an earful."], hug: ["That one meant something to both of them.", "He came all the way over for that."],
  huddle: ["He has their attention.", "This is where he earns his money."], stare: ["He has seen enough of that.", "He is not saying anything, and everybody can hear it."], bath: ["He never saw it coming. It is cold in there.", "The best cold shower of his life."],
};
/**
 * A short scene with a head coach after a play that deserves one. `n` counts them in this game: each game walks through the list
 * from its own place, so the same one is never seen twice in a night, and not again for games after that.
 */
export function coachBit(r: PlayRecord, v: View, key: number, n: number, seed: number, roll: number, home: { over: boolean; margin: number; late: boolean; big: boolean }): NewItem<OnAir> | null {
  const o = r.spec.outcome, them: 0 | 1 = r.poss ? 0 : 1, poss = r.poss;
  const say = (bit: Bit, side: 0 | 1, who?: number) => {
    const scene: SceneCue = { key, kind: "bit", bit, side, color: v.teams[side].colors[0], ...(who !== undefined ? { who } : {}) }, words = BIT_WORDS[bit][(seed + n) % 2];
    return item({ kind: "moment", lane: "moment", scene, side, title: `${v.teams[side].name} head coach`, who: home.over ? "Winner" : "", words, say: words }, Math.round(sceneLength(scene) * 1000));
  };
  if (home.over) return home.big && home.margin !== 0 ? say("bath", home.margin > 0 ? 0 : 1) : null;
  if (r.spec.special || n >= 6) return null;
  const gave = o.kind === "interception" || (o.kind === "fumble" && !!o.recoveredByDefense), fit: Array<[Bit, 0 | 1, number?]> = [];
  if (gave) fit.push(["slam", poss], ["stare", poss], ["hug", them, 11 + (o.defenderIdx ?? 0)]);
  if (o.kind === "sack") fit.push(["stare", poss], ["qbtalk", poss], ["huddle", them, 11 + (o.defenderIdx ?? 0)]);
  if (r.down === 3 && !gave && o.yards >= r.dist) fit.push(["huddle", them], ["signal", poss]);
  if (r.down === 2 && o.kind === "incomplete") fit.push(["qbtalk", poss], ["signal", poss], ["pace", poss]);
  if ((o.kind === "complete" || o.kind === "run") && o.yards >= 22) fit.push(["rookie", poss, o.kind === "complete" ? o.targetIdx ?? 6 : o.carrierIdx ?? 6], ["pace", them], ["hug", poss, o.kind === "complete" ? o.targetIdx ?? 6 : o.carrierIdx ?? 6]);
  if (!fit.length || roll > (home.late ? 0.62 : 0.4)) return null;
  // The one whose turn it is, or the next that fits.
  const from = (seed * 3 + n * 2) % BITS.length, best = [...fit].sort((a, b) => ((BITS.indexOf(a[0]) - from + 9) % 9) - ((BITS.indexOf(b[0]) - from + 9) % 9))[0];
  return say(...best);
}

function seasonNote(s: Show, id: number, v: View, role: "pass" | "rush" | "rec" | "def"): string {
  const before = s.c.seasonStats[id];
  const now = v.stats[id];
  if (!now) return "";
  const sum = (k: "pTd" | "rTd" | "recTd" | "sck" | "dInt" | "defTd") => (before?.[k] ?? 0) + now[k];
  if (role === "def" && now.sck) return `${ordinalAny(sum("sck"))} sack of the season`;
  if (role === "def" && now.dInt) return `${ordinalAny(sum("dInt"))} interception of the season`;
  const tds = sum("rTd") + sum("recTd");
  if ((role === "rush" || role === "rec") && now.rTd + now.recTd) return `${ordinalAny(tds)} touchdown of the season`;
  return "";
}
const ordinalAny = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

const MILESTONES: Array<["pYds" | "rYds" | "recYds", number[], string]> = [["pYds", [200, 300, 400], "passing yards"], ["rYds", [100, 150, 200], "rushing yards"], ["recYds", [100, 150, 200], "receiving yards"]];

interface Idea { score: number; key: string; make: () => Segment | null; ms?: number; again?: number }

function ideas(a: After): Idea[] {
  const { show, view: v, rec, at, to, memory } = a;
  const o = rec.spec.outcome;
  const list: Idea[] = [];
  const i = v.plays.length - 1;
  /** He is in the box score with something worth a line. */
  const own = (id: number | undefined) => id !== undefined && v.stats[id] !== undefined && playerRef(v, id).line !== "";

  // A swing in win probability, told after the extra point if it came on a touchdown.
  const told = memory.scorer && rec.spec.special ? memory.scorer : null;
  const wpFrom = told ? told.wpFrom : wpBefore(v, i);
  if (to.phase !== "final" && to.phase !== "pat" && Math.abs(rec.wp - wpFrom) >= 0.15) {
    const up: 0 | 1 = rec.wp > wpFrom ? 0 : 1;
    const f = (x: number) => Math.round((up === 0 ? x : 1 - x) * 100);
    list.push({ score: 82, key: `wp-${i}`, make: () => ({ kind: "win-prob", lane: "card", side: up, from: f(wpFrom), to: f(rec.wp), path: v.plays.map((r) => (up === 0 ? r.wp : 1 - r.wp)), say: `${v.teams[up].name} win probability goes from ${f(wpFrom)} to ${f(rec.wp)} percent.` }) });
  }

  // The first touchdown at home belongs to the people who came: what they do is told once, and again late if they get another.
  if (!show.game.neutral && rec.spec.outcome.touchdown && rec.poss === 0 && to.poss === 0 && !rec.spec.special) {
    const n = v.plays.filter((r) => r.poss === 0 && r.spec.outcome.touchdown && !r.spec.special).length, own = ritualOf(v.teams[0], n);
    if (n === 1 || n === 4) list.push({ score: 90, key: `ritual-${n}`, make: () => ({ kind: "ritual", lane: "card", side: 0, title: own.score.name, text: own.score.words, say: `${own.score.name}. ${own.score.words}` }) });
  }

  // The man of the play. A scorer waits for the extra point, so his card does not hold it up.
  const main = told ? told.rec : rec;
  const mo = main.spec.outcome;
  const def = main.spec.defPlayers;
  const off = main.spec.offPlayers;
  const defId = mo.defenderIdx !== undefined ? def[mo.defenderIdx]?.id : undefined;
  const ballId = (mo.kind === "complete" ? off[mo.targetIdx ?? -1] : off[mo.carrierIdx ?? 6])?.id;
  const player = (id: number, note: string): Segment => {
    const ref = playerRef(v, id);
    return { kind: "player", lane: "card", player: ref, note, say: `${ref.name}, ${ref.line}. ${note}` };
  };
  if (to.phase !== "pat" && !main.spec.special) {
    if ((mo.kind === "sack" || (mo.kind === "interception" && !mo.defTouchdown)) && own(defId)) {
      const s = v.stats[defId!];
      const n = mo.kind === "sack" ? s.sck : s.dInt;
      list.push({ score: mo.kind === "interception" ? 74 : n >= 2 ? 72 : 44, key: `def-${defId}-${n}`, make: () => player(defId!, seasonNote(show, defId!, v, "def")) });
    } else if ((mo.touchdown || mo.defTouchdown) && own(mo.defTouchdown ? defId : ballId)) {
      const id = (mo.defTouchdown ? defId : ballId)!;
      list.push({ score: 76, key: `td-${id}-${main.n}`, make: () => player(id, seasonNote(show, id, v, mo.defTouchdown ? "def" : mo.kind === "complete" ? "rec" : "rush")) });
    } else if (own(ballId) && (mo.kind === "complete" || mo.kind === "run" || mo.kind === "scramble")) {
      for (const [k, marks, label] of MILESTONES) {
        const id = k === "pYds" ? off[0].id : ballId!;
        if ((k === "pYds" || k === "recYds") !== (mo.kind === "complete") || !v.stats[id]) continue;
        const has = v.stats[id][k];
        const mark = marks.filter((m) => has >= m && has - mo.yards < m).pop();
        if (mark) list.push({ score: 78, key: `ms-${id}-${k}-${mark}`, make: () => player(id, `Past ${mark} ${label} today`) });
      }
      if (mo.yards >= 20) list.push({ score: 58, key: `big-${main.n}`, make: () => player(ballId!, `${mo.yards} yards on that one`) });
    }
  }

  // A man with something on his mind has just done something.
  const doer = mo.kind === "sack" || mo.kind === "interception" ? defId : ballId;
  if (doer !== undefined && own(doer) && !main.spec.special && to.phase === "play") {
    const him = v.players[doer];
    const tale = him && taleOf(him, him.teamId === show.teams[0].id ? show.teams[1].id : show.teams[0].id);
    if (tale && tale.weight > 1 && show.c.rules?.personas !== "off") list.push({ score: 63, key: `tale-${doer}`, make: () => player(doer, tale.text) });
  }

  // Points off turnovers, when the side that just scored owes some of them to a takeaway.
  const scorer = main.score[0] > (told ? (v.plays[main.n - 1]?.score[0] ?? 0) : at.score[0]) ? 0 : main.score[1] > (told ? (v.plays[main.n - 1]?.score[1] ?? 0) : at.score[1]) ? 1 : null;
  if (scorer !== null && to.phase === "kickoff") {
    const rows = SIDES.map((side) => ({ side, ...pointsOffTurnovers(v, side) }));
    const mine = rows[scorer].points;
    if (mine > (memory.told[`pot-${scorer}`] ?? 0)) list.push({ score: 80, key: `pot-${scorer}`, again: mine, make: () => ({ kind: "turnovers", lane: "card", rows, say: `Points off turnovers: ${rows.map((r) => `${v.teams[r.side].name} ${r.points}`).join(", ")}.` }) });
  }

  if (to.phase === "play" && !to.periodOver) {
    const d = currentDrive(v, to);
    const same = to.poss === at.poss && !rec.spec.special;
    if (d && same && d.plays >= 6 && !d.result) {
      const text = `${plural(d.plays, "play")}, ${plural(d.yards, "yard")}, ${clockText(d.seconds)}`;
      list.push({ score: 50, key: `drive-${d.index}`, make: () => ({ kind: "drive", lane: "card", drive: d, text, dir: 1, say: `${v.teams[d.side].name} drive: ${text}.` }) });
    }
    if (same && to.ballOn >= 80 && at.ballOn < 80) {
      const rz = SIDES.map((x) => redZone(v, x));
      if (rz[to.poss].of >= 2) list.push({ score: 62, key: `rz-${rz[to.poss].of}-${to.poss}`, make: () => ({ kind: "rates", lane: "card", title: "Red zone today", side: to.poss, rows: [{ label: "Touchdowns", ...rz[to.poss] }, { label: `${v.teams[other(to.poss)].abbr} allowed`, ...rz[to.poss] }].slice(0, 1), say: `${v.teams[to.poss].name} have ${rz[to.poss].made} touchdowns on ${rz[to.poss].of} trips inside the 20.` }) });
    }
    if (same && to.down === 3) {
      const t = thirdDown(v, to.poss);
      const third = passCalls(v, to.poss, (r) => r.down === 3);
      const rows = [{ label: "Converted", ...t }];
      if (third.of >= 4) rows.push({ label: "Passes called", ...third });
      if (t.of >= 4 && (t.made / t.of >= 0.6 || t.made / t.of <= 0.25 || (third.of >= 4 && third.made / third.of >= 0.85))) list.push({ score: 46, key: `third-${to.poss}-${Math.floor(t.of / 4)}`, make: () => ({ kind: "rates", lane: "card", title: `${ordinal(3)} down today`, side: to.poss, rows, say: `${v.teams[to.poss].name} have converted ${t.made} of ${t.of} third downs.` }) });
    }
    // One receiver against one defender, once they have met often enough to mean something.
    if (o.kind === "complete" || o.kind === "incomplete" || o.kind === "interception") {
      const rid = off[o.targetIdx ?? -1]?.id;
      const did = def[o.defenderIdx ?? -1]?.id;
      const met = v.plays.filter((r) => !r.spec.special && ["complete", "incomplete", "interception"].includes(r.spec.outcome.kind) && r.spec.offPlayers[r.spec.outcome.targetIdx ?? -1]?.id === rid && r.spec.defPlayers[r.spec.outcome.defenderIdx ?? -1]?.id === did);
      const caught = met.filter((r) => r.spec.outcome.kind === "complete");
      if (rid !== undefined && did !== undefined && met.length >= 4) {
        const yards = caught.reduce((n, r) => n + r.spec.outcome.yards, 0);
        list.push({ score: 60, key: `mu-${rid}-${did}`, make: () => ({ kind: "matchup", lane: "card", off: playerRef(v, rid), def: playerRef(v, did), caught: { made: caught.length, of: met.length }, yards, say: `${playerRef(v, rid).name} against ${playerRef(v, did).name}: ${caught.length} catches on ${met.length} targets, ${yards} yards.` }) });
      }
    }
    // A new drive: only when the side has something hanging over it.
    if (to.poss !== at.poss || rec.spec.special === "kickoff") {
      const diff = to.score[to.poss] - to.score[other(to.poss)];
      const mine = v.drives.slice(0, -1).filter((x) => x.team === to.poss && x.result && x.plays > 0);
      const dry = [...mine].reverse().findIndex((x) => x.result === "Touchdown" || x.result === "Field goal");
      const drought = dry < 0 ? mine.length : dry;
      const need = to.quarter >= 4 && diff <= 0 ? needText(diff) : null;
      const last = [...mine].reverse()[0];
      const text = need ? `${need}. ${clockText(to.clock)} left.` : drought >= 3 ? `No points on their last ${drought} drives.` : last?.result === "Touchdown" ? `Touchdown last time out: ${plural(last.plays, "play")}, ${last.yards} yards.` : "";
      if (text) list.push({ score: need ? 66 : drought >= 3 ? 52 : 45, key: need ? `need-${v.drives.length}` : drought >= 3 ? `dry-${to.poss}-${drought}` : `last-${v.drives.length}`, make: () => ({ kind: "drive-start", lane: "card", side: to.poss, spot: spotText(v.teams, to.poss, to.ballOn), text, say: `${v.teams[to.poss].name} ball at ${spotText(v.teams, to.poss, to.ballOn)}. ${text}` }) });
    }
  }
  return list;
}

const CARD_MS = 3000;
/** What cards and replays may take of one game, however much happens in it. After that only points and turnovers are shown again. */
const AIR_MS = 330_000;
/** Cards and replays after a play. At most one of each, and usually neither. */
export function afterPlay(a: After): { items: NewItem<OnAir>[]; memory: Memory } {
  const { rec, view: v, level, quick, to } = a;
  const o = rec.spec.outcome;
  const memory: Memory = { ...a.memory, told: { ...a.memory.told } };
  const scored = to.phase === "pat";
  const next = () => {
    memory.scorer = scored ? { rec, wpFrom: wpBefore(v, v.plays.length - 1) } : null;
    return memory;
  };
  if (level === "off" || a.inDoubt || to.phase === "final") return { items: [], memory: next() };
  const items: NewItem<OnAir>[] = [], full = (memory.air ?? 0) > AIR_MS;
  const turnover = o.kind === "interception" || (o.kind === "fumble" && !!o.recoveredByDefense);
  // Points and turnovers, long gains, and plays field tracking says you do not see every day.
  const track = o.kind === "penalty" || rec.spec.special ? null : a.track?.(rec) ?? null;
  const rare = track && rec.n - memory.replayed > 3 ? rarePlay(track) : null;
  // A hit like that is one they always show again.
  const crush = o.kind !== "penalty" && !rec.spec.special && rec.n - memory.replayed > 2 ? a.script(rec).impacts?.find((x) => x.power >= CRUSHING && ["hit", "truck", "decleat", "jar", "blind"].includes(x.kind)) : undefined;
  if (level === "full" && !quick && o.kind !== "penalty" && ((scored || turnover) ? memory.replays < 12 : ((o.yards >= 25 && !rec.spec.special) || rare !== null || crush) && memory.replays < 9 && !full)) {
    memory.replays++;
    memory.replayed = rec.n;
    const script = a.script(rec);
    items.push(replayOf(rec, script, scored ? "Touchdown" : turnover ? "Turnover" : crush ? impactWord(crush) : rare ?? `${o.yards}-yard gain`, a.facts, track ?? a.track?.(rec) ?? null));
  }
  const gap = rec.n - memory.card;
  const best = ideas(a)
    .filter((x) => (x.again ?? 1) > (memory.told[x.key] ?? 0) && (level === "full" ? x.score >= 74 || gap >= 4 || (x.score >= 58 && gap >= 2) : x.score >= 90))
    .sort((x, y) => y.score - x.score)[0];
  // A replay already fills the gap unless the card is news in itself.
  const seg = best && !scored && !full && (!items.length || best.score >= 78) ? best.make() : null;
  if (seg && best) {
    memory.card = rec.n;
    memory.told[best.key] = best.again ?? 1;
    items.push(item(seg, CARD_MS, !quick));
  }
  // A quiet moment. Somebody has a microphone, or there is a whole league out there.
  if (!full && !items.length && level === "full" && !quick && !scored && to.phase === "play" && !to.periodOver && rec.n - memory.card >= 3) {
    const word = rec.n - memory.report >= 26 ? reportOf(a.show, v, to) : null, calm = a.aroundLevel === "off" ? Infinity : a.aroundLevel === "less" ? 22 : 9;
    if (word && !memory.told[`rep-${word.text}`]) {
      memory.report = memory.card = rec.n;
      memory.told[`rep-${word.text}`] = 1;
      items.push(item(word, 4200));
    } else if (rec.n - memory.around.last >= calm && memory.around.n < 7 && to.quarter < 5 && !(to.quarter >= 4 && to.clock < 120)) {
      const x = nextAround(a.show, v, to.score, a.league ?? [], memory.around.n, memory.around.topic);
      if (x) { memory.around = { last: rec.n, n: memory.around.n + 1, topic: x.topic }; memory.card = rec.n; items.push(item({ kind: "around", lane: "card", side: x.rows.find((r) => r.here !== undefined)?.here ?? to.poss, around: x, say: x.say }, 5200)); }
    }
  }
  memory.air = (memory.air ?? 0) + items.reduce((n, i) => n + (i.hold ? i.ms : 0), 0);
  return { items, memory: next() };
}
const REPORTERS = ["Kayla Brandt", "Owen Pritchard", "Simone Reyes", "Dev Malhotra", "Tess Holloway", "Andre Whitlock"];
export const reporterOf = (s: Show) => REPORTERS[(s.c.seed + s.game.id) % REPORTERS.length];
/** What the sideline reporter knows: who is hurt, who has cooled off, who is worn out. All of it is in the game already. */
function reportOf(s: Show, v: View, at: Seen): SegmentOf<"report"> | null {
  const by = reporterOf(s), say = (side: 0 | 1, text: string): SegmentOf<"report"> => ({ kind: "report", lane: "card", side, by, text, say: `${by} on the sideline. ${text}` });
  const hurt = v.injuries?.at(-1);
  if (hurt && v.players[hurt.playerId]) { const p = v.players[hurt.playerId], side = (p.teamId === v.teams[0].id ? 0 : 1) as 0 | 1; return say(side, `${shortName(p)} left with a ${hurt.name.toLowerCase()}. ${hurt.weeks <= 1 ? "He is done for today." : `The first word is about ${hurt.weeks} weeks.`}`); }
  for (const side of SIDES) {
    const t = v.team[side], star = performers(v, 1, side)[0];
    if (t.thirdAtt >= 5 && t.thirdConv <= 1) return say(side, `The ${v.teams[side].name} offense has been around the tablet the whole last series. ${t.thirdConv} of ${t.thirdAtt} on third down.`);
    if (at.quarter >= 3 && star?.line) return say(side, `I walked past ${star.name} a minute ago and he never stopped talking. ${star.line} so far.`);
    if (t.penalties >= 5) return say(side, `${v.teams[side].name} coaches want the flags to stop: ${t.penalties} of them, ${t.penYds} yards.`);
  }
  return null;
}
/** Two answers on his way to the tunnel, from the numbers on the board behind him. */
export function halfInterview(s: Show, v: View, seen: Seen): SegmentOf<"report"> {
  const side: 0 | 1 = s.coach !== null ? (s.coach ? 0 : 1) : seen.score[0] >= seen.score[1] ? 1 : 0, t = v.team[side], diff = seen.score[side] - seen.score[side ? 0 : 1], name = v.teams[side].name, by = reporterOf(s);
  const first = diff > 0 ? "We like where we are." : diff < 0 ? "We have to be better than that." : "It is even, and it feels like it.";
  const why = t.thirdAtt >= 4 && t.thirdConv / t.thirdAtt < 0.3 ? `We cannot stay on the field: ${t.thirdConv} of ${t.thirdAtt} on third down.` : t.penalties >= 4 ? `${t.penalties} flags. That is on us, not on them.` : t.rushYds >= 70 ? `We are running it for ${t.rushYds} yards, and we will keep going there.` : t.passYds >= 140 ? `${t.passYds} yards through the air. They have to cover us.` : "Whoever wins up front in the third quarter wins this game.";
  return { kind: "report", lane: "card", side, by: `${name} coach, to ${by}`, text: `"${first} ${why}"`, say: `The ${name} coach at the half: ${first} ${why}` };
}

/** A timeout is worth a card only late in a half, when it says something about the clock. */
export function timeoutCard(s: Show, seen: Seen, side: 0 | 1, left: number, level: Level): NewItem<OnAir>[] {
  const late = (seen.quarter === 2 || seen.quarter >= 4) && seen.clock <= 150;
  if (level !== "full" || !late) return [];
  const diff = seen.score[side] - seen.score[other(side)];
  const reason = `Stops the clock at ${clockText(seen.clock)}${diff < 0 ? `, trailing by ${-diff}` : diff > 0 ? `, leading by ${diff}` : ", tied"}.`;
  return [item({ kind: "timeout", lane: "card", side, left, reason, score: seen.score, say: `Timeout, ${s.teams[side].name}. ${reason} ${left} left.` }, 2400)];
}

// ---------------------------------------------------------------------------
// Breaks

const wpNow = (v: View) => (v.plays.length ? v.plays[v.plays.length - 1].wp : 0.5);
const lineScore = (v: View, upTo: number): [number[], number[]] => [0, 1].map((s) => Array.from({ length: Math.max(4, upTo) }, (_, i) => v.qScores[s as 0 | 1][i] ?? 0)) as [number[], number[]];

function leagueSegment(title: string, games: LeagueScore[], ms: number, map = false): NewItem<OnAir>[] {
  if (games.length < 2) return [];
  // On a real station it is a map, and the camera goes to each of them.
  const made = item({ kind: "league", lane: "show", title, games, say: `${title}. ${games.slice(0, 4).map((g) => `${g.away} ${g.score[1]}, ${g.home} ${g.score[0]}, ${g.state}`).join(". ")}.` }, ms);
  // On a board they all stand there together: long enough to go through every one of them.
  return [map ? { ...made, ms: mapMs(games.length) } : { ...made, ms: Math.max(made.ms, Math.min(15_000, 4000 + games.length * 750)) }];
}

const SPONSORS: Record<"pro" | "college" | "hs", Array<[name: string, line: string, color: string]>> = {
  pro: [["Ironbark Trucks", "Built for the fourth quarter.", "#8C3B1B"], ["Coldwater Soda", "Colder than January.", "#0F6FB5"], ["Northgate Insurance", "Because somebody always fumbles.", "#2B4A7A"], ["Bigfoot Pizza", "Eight slices, no sharing.", "#B3261E"], ["Halo Wireless", "Heard in the last row.", "#5B3FA6"]],
  college: [["Campus Diner", "Open until the band goes home.", "#A8322A"], ["Old Main Books", "Yes, you still have a test on Monday.", "#3A5A40"], ["Quad Bikes", "Late to class, faster.", "#1F6F8B"], ["Sunday Laundry", "Gets the paint out of everything.", "#4B5FA8"]],
  hs: [["Hal's Feed and Tire", "On Route 9 since 1961.", "#7A4322"], ["Dottie's Diner", "Free pie if we win.", "#B0413E"], ["Miller Family Dental", "Wear your mouthguard.", "#2F7F86"], ["Booster Club", "Bake sale at the north gate.", "#3F6B35"]],
};
/** Once in a game, after the first quarter. Each game has its own. */
export function sponsorRead(s: Show): SegmentOf<"sponsor"> {
  const list = SPONSORS[s.teams[0].level ?? "pro"], n = (s.c.seed + s.game.id * 7 + s.game.week * 3) % list.length, [name, line, color] = list[n];
  return { kind: "sponsor", lane: "card", name, line, color, shape: n, say: `This quarter is brought to you by ${name}. ${line}` };
}

/** Whether a real game is on a real station: those have the boards that stand in the stadium. */
const onStation = (s: Show) => !!s.theme.tv && (STATION_IDS as readonly string[]).includes(s.theme.tv);
const FIVE: DepthSlot[] = ["WR", "RB", "QB", "TE", "WR"], STOP: DepthSlot[] = ["CB", "ROLB", "MLB", "RE", "CB"];
/** The faces of a club: its attack at home, its defense on the road. */
function five(s: Show, side: 0 | 1): NewItem<OnAir> {
  const t = s.teams[side], used = new Set<number>(), ids = (side ? STOP : FIVE).flatMap((slot) => { const p = (t.depth[slot] ?? []).map((id) => s.c.players[id]).find((x) => x && !x.injury && !used.has(x.id)); if (!p) return []; used.add(p.id); return [p.id]; });
  return { ...item({ kind: "five", lane: "show", side, ids, say: `For the ${t.name}: ${ids.map((id) => fullName(s.c.players[id])).join(", ")}.` }, 0), ms: 6200 };
}
/** Who calls the game: invented people, and the same two on a station all season. */
const VOICES = ["Walt Brannigan", "Dale Okafor", "Marv Tillman", "Curtis Bellweather", "Hank Dorsey", "Ray Castellano", "Theo Marchetti", "Gus Lindqvist", "Nate Abernathy"], MINDS = ["Terrence Boone", "Kurt Vasquez", "Darnell Pike", "Rich Sorensen", "Andre Whitlock", "Moe Kaminski", "Lonnie Graves", "Jules Fontaine", "Bo Hargrove"];
function booth(s: Show): NewItem<OnAir> {
  const n = Math.max(0, (STATION_IDS as readonly string[]).indexOf(s.theme.tv ?? "")), names: [string, string] = [VOICES[n % VOICES.length], MINDS[(n * 4 + s.c.year) % MINDS.length]];
  return item({ kind: "booth", lane: "card", names, faces: [900_100 + n, 900_200 + ((n * 4 + s.c.year) % MINDS.length)], say: `${names[0]} and ${names[1]} have the call.` }, 3000, false);
}
const RATED: Partial<Record<string, Array<[string, AttrKey]>>> = { QB: [["THP", "thp"], ["AWR", "awr"], ["SPD", "spd"]] };
/** One man and what he is rated: the best of the quarter, or the best on the field. */
function rated(s: Show, id?: number): NewItem<OnAir> {
  const best = SIDES.flatMap((x) => Object.values(s.c.players).filter((p) => p.teamId === s.teams[x].id && !p.ps && !p.injury)).sort((a, b) => ovr(b) - ovr(a) || a.id - b.id)[0], p = s.c.players[id ?? -1] ?? best;
  const rows: Array<[string, number]> = [["OVR", ovr(p)], ...(RATED[p.pos] ?? [["SPD", "spd"], ["STR", "str"], ["AWR", "awr"]] as Array<[string, AttrKey]>).map(([k, a]): [string, number] => [k, p.attrs[a]])];
  return { ...item({ kind: "ratings", lane: "show", side: p.teamId === s.teams[0].id ? 0 : 1, id: p.id, rows, say: `${fullName(p)}, rated ${ovr(p)}.` }, 0), ms: 6400 };
}
/** This year's rookies of the home club, or of the visitors, when there are enough of them to call it a class. */
function draftClass(s: Show): NewItem<OnAir>[] {
  for (const side of SIDES) {
    const rows = Object.values(s.c.players).filter((p) => p.teamId === s.teams[side].id && p.draft?.year === s.c.year && p.draft.round > 0).sort((a, b) => a.draft!.pick - b.draft!.pick).slice(0, 7).map((p) => ({ round: p.draft!.round, pick: p.draft!.pick, name: fullName(p), pos: p.pos, school: p.college }));
    if (rows.length >= 3) return [{ ...item({ kind: "draft-class", lane: "show", side, year: s.c.year, rows, say: `The ${s.teams[side].name} draft class of ${s.c.year}. ${rows.slice(0, 3).map((r) => `Round ${r.round}, ${r.name}`).join(". ")}.` }, 0), ms: 7400 }];
  }
  // A league in its first season has not held a draft: the best of the men who are 23 or younger.
  for (const side of SIDES) {
    const men = Object.values(s.c.players).filter((p) => p.teamId === s.teams[side].id && !p.ps && !p.draft && p.age <= 23).sort((a, b) => ovr(b) - ovr(a) || a.id - b.id).slice(0, 7);
    if (men.length >= 3) return [{ ...item({ kind: "draft-class", lane: "show", side, year: s.c.year, young: true, rows: men.map((p) => ({ round: p.age, pick: p.num, name: fullName(p), pos: p.pos, school: p.college })), say: `The young ${s.teams[side].name}: ${men.slice(0, 3).map(fullName).join(", ")}.` }, 0), ms: 7400 }];
  }
  return [];
}
export function quarterBreak(s: Show, v: View, seen: Seen, ended: number, level: Level, league: LeagueScore[]): NewItem<OnAir>[] {
  if (level === "off") return [];
  const leaders = performers(v, 3);
  const next = seen.phase === "play" ? `${v.teams[seen.poss].city} opens the ${ordinal(ended + 1)} with ${ordinal(seen.down)} & ${seen.ballOn + seen.dist >= 100 ? "goal" : seen.dist} at ${spotText(v.teams, seen.poss, seen.ballOn)}.` : `The ${ordinal(ended + 1)} opens with a kick.`;
  const yards: [number, number] = [quarterYards(v, 0, ended), quarterYards(v, 1, ended)];
  return [
    item({ kind: "quarter", lane: "show", quarter: ended, scores: lineScore(v, 4), total: seen.score, yards, leaders, next, wind: s.cond.wind, say: `End of the ${ordinal(ended)} quarter. ${v.teams[1].name} ${seen.score[1]}, ${v.teams[0].name} ${seen.score[0]}. ${next}` }, shorten(level, 6400, 4600)),
    ...(level === "full" ? leagueSegment("Around the league", league, 4800, onStation(s)) : []),
    ...(ended === 1 && level === "full" ? (onStation(s) ? [rated(s, leaders[0]?.id)] : [item(sponsorRead(s), 4200)]) : []),
    ...(ended === 3 && level === "full" && onStation(s) ? draftClass(s) : []),
    ...(ended === 3 && level === "full" && inHall(s) ? [item(lastFire(seen), 4600)] : []),
    // The fourth quarter belongs to the home crowd.
    ...(ended === 3 && level === "full" && !s.game.neutral ? [item(tradition(s), showMs("tradition"))] : []),
  ];
}

export function twoMinute(s: Show, v: View, seen: Seen, level: Level): NewItem<OnAir>[] {
  if (level === "off") return [];
  const diff = seen.score[0] - seen.score[1];
  const behind: 0 | 1 | null = diff < 0 ? 0 : diff > 0 ? 1 : null;
  const need = seen.quarter === 2 ? "" : behind === null ? "Tied. The next score could win it" : needText(-Math.abs(diff)) ?? "";
  const wp = Math.round(wpNow(v) * 100);
  const situation = seen.phase === "play" ? `${v.teams[seen.poss].name} ball, ${ordinal(seen.down)} & ${seen.ballOn + seen.dist >= 100 ? "goal" : seen.dist} at ${spotText(v.teams, seen.poss, seen.ballOn)}` : "";
  return [item({ kind: "two-minute", lane: "show", timeouts: seen.timeouts, wp, need, needSide: seen.quarter === 2 ? null : behind, qbs: [leaderIn(v, 0, "pAtt"), leaderIn(v, 1, "pAtt")], situation, say: `Two-minute warning. ${need ? `${need}. ` : ""}${s.teams[1].name} have ${plural(seen.timeouts[1], "timeout")}, ${s.teams[0].name} have ${plural(seen.timeouts[0], "timeout")}.` }, shorten(level, 6400, 4400))];
}

/** The game in one line. Null until enough has happened to be worth drawing. */
export function gameStory(v: View, title: string): SegmentOf<"story"> | null {
  const plays = v.plays.filter((r) => !r.spec.special || r.scoring || r.spec.special === "punt");
  if (plays.length < 24) return null;
  const path = [0.5, ...plays.map((r) => clamp(r.wp, 0, 1))], quarters: number[] = [];
  plays.forEach((r, i) => { if (r.quarter > quarters.length) quarters.push(i); });
  // The plays that moved it most, no two of them on top of each other.
  const swings = plays.map((r, i) => ({ r, at: i + 1, by: path[i + 1] - path[i] })).sort((a, b) => Math.abs(b.by) - Math.abs(a.by)), marks: SegmentOf<"story">["marks"] = [];
  for (const x of swings) if (marks.length < 3 && Math.abs(x.by) >= 0.07 && marks.every((m) => Math.abs(m.at - x.at) > path.length * 0.1)) marks.push({ at: x.at, side: x.by > 0 ? 0 : 1, text: howText(x.r), clock: `${ordinal(x.r.quarter)}, ${clockText(x.r.clock)}`, by: Math.round(Math.abs(x.by) * 100) });
  marks.sort((a, b) => a.at - b.at);
  return { kind: "story", lane: "show", title, path, quarters, marks, say: `${title}. ${marks.map((m) => `${m.text}, ${m.clock}: ${m.by} points toward ${v.teams[m.side].name}`).join(". ")}.` };
}
export function driveChart(v: View, title: string, upTo = 9): SegmentOf<"drives"> | null {
  const rows = v.drives.filter((d) => d.result && d.plays > 0 && d.quarter <= upTo).slice(-9).map((d) => ({ side: d.team, from: clamp(d.start, 0, 100), to: clamp(d.start + d.yards, 0, 100), plays: d.plays, result: d.result, quarter: d.quarter }));
  return rows.length < 4 ? null : { kind: "drives", lane: "show", title, rows, say: `${title}: ${rows.map((r) => `${v.teams[r.side].abbr} ${r.result.toLowerCase()}`).join(", ")}.` };
}
const BANDS: Array<[string, number, number]> = [["20 yards and over", 20, 99], ["10 to 19", 10, 20], ["1 to 9", 1, 10], ["Behind the line", -99, 1]];
/** The quarterback who has thrown it the most, by how far it flew. */
export function throwChart(v: View, side?: 0 | 1): SegmentOf<"throws"> | null {
  const by = new Map<number, Array<{ air: number; made: boolean; yards: number }>>();
  for (const r of v.plays) {
    const o = r.spec.outcome, p = r.spec.offPlayers[0];
    if (r.spec.special || o.airYards === undefined || !["complete", "incomplete", "interception"].includes(o.kind) || v.players[p?.id]?.pos !== "QB" || (side !== undefined && sideOf(v, r.spec.offTeam) !== side)) continue;
    by.set(p.id, [...(by.get(p.id) ?? []), { air: o.airYards, made: o.kind === "complete", yards: o.kind === "complete" ? o.yards : 0 }]);
  }
  const [id, all] = [...by].sort((a, b) => b[1].length - a[1].length)[0] ?? [];
  if (id === undefined || !all || all.length < 9) return null;
  const bands = BANDS.map(([label, lo, hi]) => { const l = all.filter((x) => x.air >= lo && x.air < hi); return { label, made: l.filter((x) => x.made).length, of: l.length, yards: l.reduce((n, x) => n + x.yards, 0) }; });
  const player = playerRef(v, id);
  return { kind: "throws", lane: "show", title: "Where he is throwing it", player, bands, say: `${player.name}: ${bands.map((b) => `${b.label}, ${b.made} of ${b.of}`).join(". ")}.` };
}
const sideOf = (v: View, team: number): 0 | 1 => (v.teams[0].id === team ? 0 : 1);
/** The best receiver of one side and the man who has to cover him, or the two quarterbacks when neither is anybody. */
export function tale(s: Show, v: View): SegmentOf<"tape"> {
  const { players } = s.c, top = (x: 0 | 1, slot: "WR" | "CB" | "QB") => (s.teams[x].depth[slot] ?? []).map((id) => players[id]).filter(Boolean).sort((a, b) => ovr(b) - ovr(a))[0];
  const pairs = SIDES.map((x) => ({ wr: top(x, "WR"), cb: top(other(x), "CB"), x })).filter((p) => p.wr && p.cb).sort((a, b) => ovr(b.wr) + ovr(b.cb) - ovr(a.wr) - ovr(a.cb))[0], good = pairs && ovr(pairs.wr) >= 82 && ovr(pairs.cb) >= 80;
  const [home, away] = good ? (pairs.x === 0 ? [pairs.wr, pairs.cb] : [pairs.cb, pairs.wr]) : [top(0, "QB"), top(1, "QB")];
  const feet = (p: Player) => { const n = heightOf(p); return `${Math.floor(n / 12)}'${n % 12}"`; }, row = (label: string, a: number, h: number, show = String as (n: number) => string, low = false): SegmentOf<"tape">["rows"][number] => ({ label, away: show(a), home: show(h), up: a === h ? null : a > h !== low ? 1 : 0 });
  const rows = [row("Rating", ovr(away), ovr(home)), { label: "Height", away: feet(away), home: feet(home), up: null }, { label: "Weight", away: `${weightOf(away)} lb`, home: `${weightOf(home)} lb`, up: null }, row("Speed", away.attrs.spd, home.attrs.spd), good ? row("Agility", away.attrs.agi, home.attrs.agi) : row("Arm", away.attrs.thp, home.attrs.thp), row("Awareness", away.attrs.awr, home.attrs.awr), { label: "Season", away: away.yrs ? ordinal(away.yrs + 1) : "Rookie", home: home.yrs ? ordinal(home.yrs + 1) : "Rookie", up: null }];
  return { kind: "tape", lane: "show", men: [playerRef(v, home.id, " "), playerRef(v, away.id, " ")], ids: [home.id, away.id], rows, say: `Head to head: ${fullName(away)} and ${fullName(home)}.` };
}

export function teamRows(v: View): TeamRow[] {
  const [h, a] = v.team;
  const row = (label: string, x: number, y: number, xs = String(x), ys = String(y), lowWins = false): TeamRow => ({ label, h: x, a: y, home: xs, away: ys, lowWins });
  return [
    row("Total yards", h.totalYds, a.totalYds),
    row("Passing", h.passYds, a.passYds),
    row("Rushing", h.rushYds, a.rushYds),
    row("First downs", h.firstDowns, a.firstDowns),
    row("3rd down", h.thirdAtt ? h.thirdConv / h.thirdAtt : 0, a.thirdAtt ? a.thirdConv / a.thirdAtt : 0, `${h.thirdConv} of ${h.thirdAtt}`, `${a.thirdConv} of ${a.thirdAtt}`),
    row("Turnovers", h.turnovers, a.turnovers, undefined, undefined, true),
    row("Possession", h.top, a.top, clockText(h.top), clockText(a.top)),
  ];
}

/** The top seven in a conference, with this game's clubs marked. Null until the race means something. */
export function playoffRace(s: Show): SegmentOf<"race"> | null {
  const { c, game, teams, standings } = s;
  if (game.round || game.special || game.week < 9 || LEVEL === "college") return null;
  const conf = s.coach !== null ? teams[s.coach].conf : teams[0].conf;
  const seeds = playoffSeeds(conf, c.teams, standings, c.schedule, c.seed);
  const st = (id: number) => standings[id];
  const last = st(seeds[6]);
  const rows: RaceRow[] = seeds.map((id, i) => ({ seed: i + 1, teamId: id, abbr: c.teams[id].abbr, name: c.teams[id].name, record: recordText(st(id)), playing: id === teams[0].id ? 0 : id === teams[1].id ? 1 : null, note: i < 4 ? `${DIV_NAMES[c.teams[id].div]} leader` : "Wild card" }));
  for (const i of SIDES) {
    if (teams[i].conf !== conf || seeds.includes(teams[i].id)) continue;
    const me = st(teams[i].id);
    const back = (last.w - me.w + (me.l - last.l)) / 2;
    rows.push({ seed: 0, teamId: teams[i].id, abbr: teams[i].abbr, name: teams[i].name, record: recordText(me), playing: i, note: back > 0 ? `${plural(back, "game")} back` : "Out on tiebreak" });
  }
  return { kind: "race", lane: "show", conf: CONF_NAMES[conf], rows, say: `${CONF_NAMES[conf]} playoff race. ${rows.slice(0, 3).map((r) => `${r.seed}, ${r.name}`).join(". ")}.` };
}

// ---------------------------------------------------------------------------
// The hall of Colossus. Each act is a fact of this game told in its own way, and only Colossus has them.

const inHall = (s: Show) => s.theme.tv === "colossus";
const act = (which: HallAct, title: string, lines: SegmentOf<"hall">["lines"], say: string, more: Partial<SegmentOf<"hall">> = {}): SegmentOf<"hall"> => ({ kind: "hall", lane: "show", act: which, title, lines, say, ...more });
/** Before the coin: what each side brings to the hall. */
export function oath(s: Show): SegmentOf<"hall"> {
  const lines = ([1, 0] as const).map((x) => { const t = s.teams[x], r = teamRating(t, s.c.players); return { side: x, big: t.name, text: `${s.records[x]} this season`, sub: `Offense ${r.off}, defense ${r.def}` }; });
  return act("oath", "The Oath", lines, `${s.teams[1].name} and ${s.teams[0].name} take the oath.`);
}
/** Every score so far, carved one beside the other. */
export function saga(v: View, seen: Seen, whole: boolean): SegmentOf<"hall"> | null {
  const lines = v.plays.flatMap((r, i) => { const b = i ? v.plays[i - 1].score : ([0, 0] as [number, number]); return r.scoring && r.spec.special !== "pat" && r.spec.special !== "twopoint" ? [{ side: (r.score[0] > b[0] ? 0 : 1) as 0 | 1, big: `${r.score[1]}-${r.score[0]}`, text: howText(r), sub: `${ordinal(r.quarter)}, ${clockText(r.clock)}` }] : []; });
  return lines.length ? act("saga", whole ? "The Saga" : "The Saga so far", lines.slice(-6), `The scoring: ${lines.slice(-6).map((l) => l.text).join(". ")}.`, { score: seen.score }) : null;
}
export function weighing(s: Show, v: View): SegmentOf<"hall"> | null {
  const rows: Array<[string, (x: 0 | 1) => number, string?]> = [["Total yards", (x) => v.team[x].totalYds], ["Third downs", (x) => thirdDown(v, x).made], ["Points off turnovers", (x) => pointsOffTurnovers(v, x).points]];
  const lines = rows.map(([big, of]) => ({ big, w: [of(0), of(1)] as [number, number] })).filter((x) => x.w[0] + x.w[1] > 0).map(({ big, w }) => ({ side: (w[0] >= w[1] ? 0 : 1) as 0 | 1, big, text: `${s.teams[1].abbr} ${w[1]}, ${s.teams[0].abbr} ${w[0]}`, weigh: w }));
  return lines.length ? act("weigh", "The Weighing", lines, lines.map((l) => `${l.big}: ${l.text}`).join(". ")) : null;
}
/** One quarter left, and what each side needs from it. */
export function lastFire(seen: Seen): SegmentOf<"hall"> {
  const [h, a] = seen.score, gap = Math.abs(h - a), up: 0 | 1 = h >= a ? 0 : 1, word = gap === 0 ? "All square" : gap <= 8 ? "One score" : gap <= 16 ? "Two scores" : gap <= 24 ? "Three scores" : `${gap} points`;
  return act("fire", "The Last Fire", ([1, 0] as const).map((x) => ({ side: x, big: String(seen.score[x]), text: gap === 0 ? "The next score leads" : x === up ? `Hold on to ${plural(gap, "point")}` : `Make up ${plural(gap, "point")}` })), `The last quarter. ${word} between them.`, { score: seen.score });
}
/** The play that moved the game more than any other. */
export function turning(v: View): SegmentOf<"hall"> | null {
  let at = -1, most = 0.08;
  v.plays.forEach((r, i) => { const d = Math.abs(r.wp - wpBefore(v, i)); if (d > most) { most = d; at = i; } });
  if (at < 0) return null;
  const r = v.plays[at], side: 0 | 1 = r.wp > wpBefore(v, at) ? 0 : 1, chance = (p: number) => Math.round((side === 0 ? p : 1 - p) * 100), from = chance(wpBefore(v, at)), to = chance(r.wp);
  return act("turning", "The Turning", [{ side, big: `${from}% to ${to}%`, text: howText(r), sub: `${ordinal(r.quarter)}, ${clockText(r.clock)}. Chance to win, ${v.teams[side].name}`, weigh: [from, to] }], `The play that turned it: ${howText(r)}.`);
}
/** The result goes on the doors, and so does where each of them has to go next. */
export function gates(s: Show, seen: Seen): SegmentOf<"hall"> {
  const next = (id: number) => { const g = s.c.schedule.filter((x) => x.week > s.game.week && !x.result && (x.home === id || x.away === id)).sort((a, b) => a.week - b.week)[0]; return g && !s.game.round ? `Next: week ${g.week} ${g.home === id ? "against" : "at"} ${s.c.teams[g.home === id ? g.away : g.home].city}` : s.game.round ? "The road ends or goes on from here" : "The season's last page"; };
  const [h, a] = seen.score;
  return act("gates", "The Closing of the Gates", ([1, 0] as const).map((x) => ({ side: x, big: String(seen.score[x]), text: s.teams[x].name, sub: next(s.teams[x].id) })), h === a ? "The gates close on a tie." : `The gates close. ${s.teams[h > a ? 0 : 1].name} win it.`, { score: seen.score });
}

/** Twitch: who is ahead right now, as the chance to win after the last play that was seen. */
export function poll(s: Show, v: View): SegmentOf<"hall"> | null {
  const last = v.plays[v.plays.length - 1];
  if (!last) return null;
  const home = Math.round(Math.min(0.99, Math.max(0.01, last.wp)) * 100), w: [number, number] = [home, 100 - home];
  return act("poll", "Who wins this?", ([1, 0] as const).map((x) => ({ side: x, big: `${w[x]}%`, text: s.teams[x].name, weigh: w })), `Chance to win: ${s.teams[1].name} ${w[1]} percent, ${s.teams[0].name} ${w[0]} percent.`);
}
/** The best plays so far, first the smallest of them. `who`: Twitch cuts them as clips, SportsCenter counts them down. */
export function countdown(v: View, who: "clips" | "rundown", half: boolean): SegmentOf<"hall"> | null {
  const best = bestPlays(v, who === "clips" ? 4 : 5), n = best.length;
  if (n < 2) return null;
  const lines = best.map((r, i) => { const at = v.plays.indexOf(r), up = r.wp - wpBefore(v, at); return { side: (up >= 0 ? 0 : 1) as 0 | 1, big: String(i + 1), text: howText(r), sub: `${ordinal(r.quarter)}, ${clockText(r.clock)}` }; });
  return act(who, who === "clips" ? (half ? "Clips of the half" : "Clips of the stream") : half ? "Top plays so far" : "Top plays tonight", who === "clips" ? lines : lines.reverse(), lines.map((l) => l.text).join(". "));
}
/** The last page: where everybody goes from here. */
const leaving = (s: Show, seen: Seen, which: "raid" | "signoff"): SegmentOf<"hall"> => { const g = gates(s, seen); return { ...g, act: which, title: which === "raid" ? "Raid" : "That is the show" }; };
export function halftime(s: Show, v: View, seen: Seen, level: Level, league: LeagueScore[], script: (r: PlayRecord) => PlayScript, track?: (r: PlayRecord) => Tracking | null): NewItem<OnAir>[] {
  if (level === "off") return [];
  const plays = v.plays.map((r, i) => ({ r, before: i ? v.plays[i - 1].score : ([0, 0] as [number, number]) })).filter((x) => x.r.scoring && x.r.spec.special !== "pat" && x.r.spec.special !== "twopoint").map(({ r, before }) => {
    const side: 0 | 1 = r.score[0] > before[0] ? 0 : 1;
    return { quarter: r.quarter, clock: clockText(r.clock), side, text: howText(r), score: r.score };
  });
  const out: NewItem<OnAir>[] = [
    item({ kind: "half-score", lane: "show", scores: lineScore(v, 4), total: seen.score, plays: plays.slice(-7), say: `Halftime. ${v.teams[1].name} ${seen.score[1]}, ${v.teams[0].name} ${seen.score[0]}.` }, shorten(level, 5800, 4600)),
    item({ kind: "team-stats", lane: "show", title: "First half", rows: teamRows(v), say: `Total yards: ${v.teams[1].name} ${v.team[1].totalYds}, ${v.teams[0].name} ${v.team[0].totalYds}.` }, shorten(level, 6200, 4400)),
  ];
  if (inHall(s)) {
    const told = saga(v, seen, false), scales = weighing(s, v);
    if (told) out.push(item(told, shorten(level, 3200 + told.lines.length * 900, 5200)));
    // The scales say what the table says, so they take its place.
    if (scales) out[1] = item(scales, shorten(level, 6400, 4600));
  }
  if (s.theme.tv === "tw") { const p = poll(s, v), k = countdown(v, "clips", true); if (p) out.push(item(p, shorten(level, 5600, 4200))); if (k && level === "full") out.push(item(k, 6200)); }
  if (s.theme.tv === "sc" && level === "full") { const k = countdown(v, "rundown", true); if (k) out.push(item(k, 2600 + k.lines.length * 1100)); }
  if (s.game.round === "BOWL") out.push(item({ kind: "halfshow", lane: "show", say: `The ${BOWL} halftime show.` }, showMs("halfshow")));
  if (level !== "full") return out;
  out.push(item(halfInterview(s, v, seen), 4600));
  const chart = s.game.id % 2 ? throwChart(v) ?? driveChart(v, "First half drives", 2) : driveChart(v, "First half drives", 2) ?? throwChart(v);
  if (chart) out.push(item(chart, 3400));
  const best = performers(v, 4);
  if (best.length > 1) out.push(item({ kind: "performers", lane: "show", title: "First half performers", top: best[0], rest: best.slice(1), say: `Player of the half: ${best[0].name}, ${best[0].line}.` }, 5600));
  for (const [i, r] of bestPlays(v, 3).entries()) out.push(replayOf(r, script(r), `Best plays, ${i + 1}`, [], track?.(r) ?? null));
  const race = playoffRace(s);
  if (race) out.push(item(race, 5600));
  out.push(...leagueSegment("Halftime scores", league, 5200, onStation(s)));
  return out;
}

/** After the break: what a coach really changed, or how a side has been playing when nobody did. */
export function secondHalf(s: Show, v: View, changes: string[], level: Level): NewItem<OnAir>[] {
  if (level !== "full") return [];
  if (s.coach !== null) return changes.length ? [item({ kind: "adjust", lane: "card", side: s.coach, title: "Second half adjustments", lines: changes.slice(0, 3), say: `Second half adjustments: ${changes.join(", ")}.` }, 3600)] : [];
  const share = SIDES.map((x) => passCalls(v, x));
  const side: 0 | 1 = Math.abs(share[0].made / Math.max(1, share[0].of) - 0.5) >= Math.abs(share[1].made / Math.max(1, share[1].of) - 0.5) ? 0 : 1;
  const x = share[side];
  if (x.of < 12) return [];
  const pct = Math.round((x.made / x.of) * 100);
  return [item({ kind: "adjust", lane: "card", side, title: "First half calls", lines: [`${pct}% passes, ${100 - pct}% runs`, `${(v.team[side].totalYds / x.of).toFixed(1)} yards a play`], say: `${v.teams[side].name} passed on ${pct} percent of first half plays.` }, 3400)];
}

export function overtime(s: Show, v: View, period: number, receives: 0 | 1 | null, level: Level, gameRules?: import("../gmRules").GameRules): NewItem<OnAir>[] {
  if (level === "off") return [];
  const r = validateRules(gameRules);
  const mins = Math.round((overtimeSecs(r, v.playoff) / 60) * 10) / 10;
  const college = overtimeOf(r, v.playoff) === "college";
  const round = period - 4;
  const rules = college ? (round >= 3 ? ["One play each from the 2, for two points.", "Still level? They go again."] : ["Each side gets the ball at the 25. No clock.", round === 2 ? "A touchdown has to be followed by a two-point try." : "Still tied? Play another round.", "The lead after both turns wins."]) : [
    `${mins} ${mins === 1 ? "minute" : "minutes"} on the clock.`,
    ...(overtimeOf(r, v.playoff) === "sudden-death" ? ["The first score wins."] : ["Both sides get the ball at least once.", "After that, the lead wins."]),
    v.playoff ? "Still tied? Play another period." : "Still tied? The game ends in a tie.",
  ];
  const out = [item({ kind: "overtime", lane: "show", rules, timeouts: Math.min(r.timeoutsPerHalf, 2), say: `Overtime. ${rules.join(" ")}` }, shorten(level, 6400, 4800))];
  if (period === 5 && !college && receives !== null) out.push(item(toss(s, v, receives, true), shorten(level, 4200, 3200)));
  return out;
}

// ---------------------------------------------------------------------------
// Final

/** The engine's own player of the game, read from a copy so the game itself is not touched. */
export function playerOfTheGame(g: GameState): number | null {
  return finishGame({ ...g, stats: Object.fromEntries(Object.entries(g.stats).map(([k, x]) => [k, { ...x }])) }).mvp;
}

/** What there is to show of a play afterwards. `power` is null when nobody filmed it. */
export interface Footage { power: (r: PlayRecord) => number | null; script: (r: PlayRecord) => PlayScript; track?: (r: PlayRecord) => Tracking | null }
/** The countdown after the final whistle: third, second, and the play of the game. */
export function playsOfTheGame(v: View, f: Footage): NewItem<OnAir>[] {
  const best = greatest(v, 3, f.power);
  return best.map((r, i) => {
    const x = replayOf(r, f.script(r), i === 0 ? "Play of the game" : `No. ${i + 1} play of the game`, [`${ordinal(r.quarter)} quarter`], f.track?.(r) ?? null);
    return { ...x, payload: { ...(x.payload as SegmentOf<"replay">), reel: true } };
  }).reverse();
}

export function finalShow(s: Show, v: View, seen: Seen, mvp: number | null, level: Level, footage?: Footage): NewItem<OnAir>[] {
  if (level === "off") return [];
  const { c, game } = s;
  const [h, a] = seen.score;
  const winner: 0 | 1 | null = h > a ? 0 : a > h ? 1 : null;
  const out: NewItem<OnAir>[] = [];
  const mvpRef = mvp !== null ? playerRef(v, mvp) : null;
  const bowl = game.round === "BOWL";
  if ((bowl || (game.round === "CONF" && level === "full")) && winner !== null) out.push(item(podium(s, winner, `${Math.max(h, a)}-${Math.min(h, a)}`, mvpRef), shorten(level, showMs("podium"), 6500)));
  const hall = inHall(s) && level === "full", told = hall ? saga(v, seen, true) : null, turned = hall ? turning(v) : null;
  if (told) out.push(item(told, 3200 + told.lines.length * 900));
  if (footage && level === "full") out.push(...playsOfTheGame(v, footage));
  if (turned) out.push(item(turned, 5600));
  if (mvp !== null && mvpRef && v.stats[mvp]) {
    const x = v.stats[mvp];
    const p = v.players[mvp];
    const all: Array<[string, number]> = [["Passing yards", x.pYds], ["Touchdowns", x.pTd + x.rTd + x.recTd + x.defTd], ["Rushing yards", x.rYds], ["Receiving yards", x.recYds], ["Catches", x.rec], ["Sacks", x.sck], ["Interceptions", x.dInt], ["Tackles", x.tkl], ["Field goals", x.fgm], ["Forced fumbles", x.ff]];
    const plays = bestPlays(v, 40).filter((r) => [...r.spec.offPlayers, ...r.spec.defPlayers].some((q, i) => q.id === mvp && [r.spec.outcome.targetIdx, r.spec.outcome.carrierIdx].includes(i) && i < 11) || r.spec.defPlayers[r.spec.outcome.defenderIdx ?? -1]?.id === mvp || (r.spec.offPlayers[0]?.id === mvp && r.spec.outcome.kind === "complete")).slice(0, 2);
    const before = c.seasonStats[mvp];
    const card: SegmentOf<"final-player"> = { kind: "final-player", lane: "show", player: { ...mvpRef, name: `${p.first} ${p.last}` }, stats: all.filter(([, n]) => n > 0).slice(0, 4).map(([l, n]) => [l, String(n)]), season: before && !game.round ? lineOf({ ...before }) : "", plays: plays.map(howText), say: `Player of the game: ${p.first} ${p.last}. ${mvpRef.line}.` };
    out.push(bowl && s.c.players[mvp] ? item({ kind: "mvp", lane: "show", card, bodies: [{ num: p.num, heightIn: heightOf(s.c.players[mvp]), weightLb: weightOf(s.c.players[mvp]) }], say: `Most valuable player: ${p.first} ${p.last}. ${mvpRef.line}.` }, shorten(level, showMs("mvp"), 4600)) : item(card, shorten(level, 6400, 4600)));
  }
  if (hall && mvp !== null && mvpRef) out.push(item(act("relic", "The Relic", [{ side: mvpRef.side, big: String(mvpRef.num), text: mvpRef.name, sub: mvpRef.line }], `${mvpRef.name}: his number is forged into the wall.`, { id: mvp }), 5600));
  if (level === "full") {
    const story = gameStory(v, "The story of the game");
    // A game that swung is told by its line; one that never did, by its numbers.
    if (story && story.marks.length > 1) out.push(item(story, 4600));
    else out.push(item({ kind: "team-stats", lane: "show", title: "Final stats", rows: teamRows(v), say: "Final team stats." }, 5400));
    const after = standingsAfter(s, seen);
    if (after) out.push(item(after, 5400));
  }
  if (level === "full" && s.theme.tv === "tw") { const k = countdown(v, "clips", false); if (k) out.push(item(k, 6200)); out.push(item(leaving(s, seen, "raid"), 6000)); }
  if (level === "full" && s.theme.tv === "sc") { const k = countdown(v, "rundown", false); if (k) out.push(item(k, 2600 + k.lines.length * 1100)); out.push(item(leaving(s, seen, "signoff"), 5800)); }
  if (hall) out.push(item(gates(s, seen), 6200));
  return out;
}

/** What the result does to the table. */
export function standingsAfter(s: Show, seen: Seen): SegmentOf<"standings"> | null {
  const { c, game, teams } = s;
  const [h, a] = seen.score;
  if (game.round) {
    if (h === a) return null;
    const [w, l] = h > a ? [teams[0], teams[1]] : [teams[1], teams[0]];
    const where = { WC: LEVEL === "pro" ? "the Divisional round" : "the quarterfinals", DIV: LEVEL === "pro" ? `the ${CONF_NAMES[w.conf]} championship` : "the semifinals", CONF: `the ${BOWL}`, BOWL: "" }[game.round];
    if (!where) return null;
    const lines = [`${w.city} advances to ${where}.`, `${l.city} finishes ${recordText(s.standings[l.id])}.`];
    return { kind: "standings", lane: "show", title: roundName(game, teams[0].conf), lines, rows: [], say: lines.join(" ") };
  }
  const played = { ...game, result: { ...(game.result ?? {}), score: seen.score } } as ScheduledGame;
  const schedule = c.schedule.map((x) => (x.id === game.id ? played : x));
  const st = computeStandings(c.teams, schedule);
  const main = s.coach ?? (h >= a ? 0 : 1);
  const t = teams[main];
  const order = divisionOrder(t.conf, t.div, c.teams, st, schedule, c.seed);
  const old = divisionOrder(t.conf, t.div, c.teams, s.standings, c.schedule, c.seed).indexOf(t.id);
  const pos = order.indexOf(t.id);
  const move = old < 0 || old === pos ? `stays ${ordinal(pos + 1)}` : pos < old ? `climbs to ${ordinal(pos + 1)}` : `drops to ${ordinal(pos + 1)}`;
  const lines = [`${t.city} is ${recordText(st[t.id])} and ${move} in the ${LEVEL === "pro" ? DIV_NAMES[t.div] : groupName(t)}.`];
  const o = teams[other(main)];
  lines.push(`${o.city} is ${recordText(st[o.id])}.`);
  return { kind: "standings", lane: "show", title: groupName(t), lines, rows: order.map((id) => ({ teamId: id, abbr: c.teams[id].abbr, name: c.teams[id].name, record: recordText(st[id]), side: id === teams[0].id ? 0 : id === teams[1].id ? 1 : null })), say: lines.join(" ") };
}


