/**
 * Everything the scorebug shows, worked out only from what the viewer has already seen. The engine finishes a play
 * before the first frame of it is drawn, so nothing here may read the live GameState while a play is running:
 * `Seen` is moved forward by hand, once at the snap and once when the play has ended on screen.
 */
import { overtimeSecs, quarterSecs } from "../gmRules";
import { attackDir, clockText, quarterText, type GameState, type PlayRecord } from "../gmEngine";
import type { Team } from "../gmTypes";
import { afterSit, downText, ordinal, snapOfRecord, snapSit, spotText, type Sit } from "./situation";

export interface Seen extends Sit {
  timeouts: [number, number];
  challenges: [number, number];
  twoMinuteWarning?: boolean;
  /** Timeouts each side gets in a half. */
  perHalf?: number;
  /** The period has run out on screen, and the next one has not been introduced yet. */
  periodOver: boolean;
  /** College overtime: there is no clock to show. */
  untimed?: boolean;
}

/** The truth, for moments when nothing is waiting to be shown. */
export const seenLive = (g: GameState): Seen => ({ ...snapSit(g), timeouts: [g.timeouts[0], g.timeouts[1]], challenges: [g.challenges[0], g.challenges[1]], twoMinuteWarning: g.rules.twoMinuteWarning, perHalf: g.rules.timeoutsPerHalf, periodOver: false, untimed: !!g.ot?.college });

/** The ball is snapped: down, spot and clock from the record, the old score, and any timeout taken before the snap. */
export const seenAtSnap = (prev: Seen, r: PlayRecord, timeouts: [number, number] = prev.timeouts): Seen => ({ ...snapOfRecord(r, prev), timeouts, challenges: prev.challenges, twoMinuteWarning: prev.twoMinuteWarning, perHalf: prev.perHalf, periodOver: false, untimed: prev.untimed });

/** The play is over on screen. A period that ended with it stays on screen at 0:00 until its break has been shown. */
export function seenAfter(at: Seen, r: PlayRecord): Seen {
  const a = r.after;
  if (!a) return { ...at, score: [r.score[0], r.score[1]] };
  const s: Seen = { ...afterSit(a), timeouts: at.timeouts, challenges: at.challenges, twoMinuteWarning: at.twoMinuteWarning, perHalf: at.perHalf, periodOver: false, untimed: at.untimed };
  if (a.quarter === r.quarter) return s;
  return { ...s, quarter: r.quarter, clock: 0, periodOver: true };
}

/** The game quarter the next snap belongs to. The engine rolls the period over inside the next step when a score ended it. */
export function nextPeriod(g: Pick<GameState, "clock" | "quarter" | "phase" | "review" | "score" | "playoff">): number {
  if (g.phase === "final" || g.phase === "pat" || g.review || g.clock > 0) return g.quarter;
  if (g.quarter >= 4 && (g.score[0] !== g.score[1] || (g.quarter >= 5 && !g.playoff))) return g.quarter;
  return g.quarter + 1;
}

/** The start of a period, for the moment after its break. Uses the engine if it is already there, else the rules. */
export function seenAtPeriod(g: GameState, quarter: number): Seen {
  if (g.quarter >= quarter) return seenLive(g);
  const s = seenLive(g);
  s.quarter = quarter;
  s.clock = quarter > 4 ? overtimeSecs(g.rules, g.playoff) : quarterSecs(g.rules);
  if (quarter === 3) {
    s.timeouts = [g.rules.timeoutsPerHalf, g.rules.timeoutsPerHalf];
    s.poss = g.openingKick === 0 ? 1 : 0;
    s.phase = "kickoff";
  } else if (quarter > 4) s.timeouts = [Math.min(g.rules.timeoutsPerHalf, 2), Math.min(g.rules.timeoutsPerHalf, 2)];
  return s;
}

/** Seconds on the clock partway through a running play. Kickoffs hold still, so a touchback is not given away. */
export function liveClock(r: PlayRecord, sinceSnap: number): number {
  if (r.spec.special === "kickoff" || r.spec.special === "onside" || r.spec.special === "pat" || r.spec.special === "twopoint") return r.clock;
  const end = r.after && r.after.quarter === r.quarter ? r.after.clock : 0;
  return Math.max(end, r.clock - Math.max(0, Math.floor(sinceSnap)));
}

export interface BugSide {
  abbr: string;
  city: string;
  name: string;
  record: string;
  score: number;
  timeouts: number;
  hasBall: boolean;
}
export interface BugState {
  /** [home, away], like every pair in the engine. */
  teams: [BugSide, BugSide];
  period: string;
  clock: string;
  playClock: number | null;
  playClockLow: boolean;
  /** "2nd & 8", or what stands in for it: "Kickoff", "Try", "End of 1st", "Halftime". */
  down: string;
  /** "BUF 34", empty when there is no spot to give. */
  spot: string;
  /** +1 when the team with the ball drives to the right on screen. */
  dir: 1 | -1;
  /** 0 to 120 across the field as drawn (end zones 0-10 and 110-120). */
  ballX: number | null;
  gainX: number | null;
  redZone: boolean;
  twoMinute: boolean;
  timeoutMarks: number;
  /** The home side is driving to the right this period. */
  rightToHome: boolean;
  final: boolean;
  /** One sentence for screen readers. */
  say: string;
}

export interface BugInput {
  seen: Seen;
  /** [home, away] */
  teams: [Team, Team];
  records: [string, string];
  /** Seconds left in the running play's clock, from liveClock(). */
  clock?: number;
  playClock?: number | null;
}

export const periodName = (q: number) => (q <= 4 ? ordinal(q) : quarterText(q));
export const periodOverText = (q: number) => (q === 2 ? "Halftime" : q === 4 ? "End of regulation" : `End of ${periodName(q)}`);

export function bugState({ seen, teams, records, clock, playClock }: BugInput): BugState {
  const final = seen.phase === "final";
  const live = seen.phase === "play" && !seen.periodOver;
  const secs = clock ?? seen.clock;
  const dir = attackDir({ quarter: seen.quarter }, seen.poss);
  const x = (yards: number) => (dir > 0 ? 10 + yards : 110 - yards);
  const side = (s: 0 | 1): BugSide => ({
    abbr: teams[s].abbr,
    city: teams[s].city,
    name: teams[s].name,
    record: records[s],
    score: seen.score[s],
    timeouts: seen.timeouts[s],
    hasBall: !final && !seen.periodOver && seen.poss === s && seen.phase !== "kickoff",
  });
  const down = final ? "" : seen.periodOver ? periodOverText(seen.quarter) : downText(seen);
  const spot = live ? spotText(teams, seen.poss, seen.ballOn) : "";
  const period = final ? (seen.quarter > 4 ? `Final/${quarterText(seen.quarter)}` : "Final") : periodName(seen.quarter);
  const pc = live && !final && playClock !== undefined && playClock !== null ? Math.max(0, playClock) : null;
  const score = `${teams[1].name} ${seen.score[1]}, ${teams[0].name} ${seen.score[0]}`;
  return {
    teams: [side(0), side(1)],
    period,
    clock: final || seen.untimed ? "" : clockText(secs),
    playClock: pc,
    playClockLow: pc !== null && pc < 5,
    down,
    spot,
    dir,
    ballX: live ? x(seen.ballOn) : null,
    gainX: live ? x(Math.min(100, seen.ballOn + seen.dist)) : null,
    redZone: live && seen.ballOn >= 80,
    twoMinute: !seen.untimed && seen.twoMinuteWarning !== false && !final && (seen.quarter === 2 || seen.quarter >= 4) && secs <= 120,
    timeoutMarks: seen.quarter > 4 ? Math.min(seen.perHalf ?? 3, 2) : seen.perHalf ?? 3,
    rightToHome: attackDir({ quarter: seen.quarter }, 0) > 0,
    final,
    say: final ? `${period}. ${score}.` : `${score}. ${period}, ${seen.untimed ? "no clock" : `${clockText(secs)} left`}. ${down}${spot ? ` at ${spot}` : ""}.${live ? ` ${teams[seen.poss].name} ball.` : ""}`,
  };
}
