/** The situation as the viewer sees it, play results in words, and team colours that stay readable. Pure. */
import type { GameState, PlayAfter, PlayRecord } from "../gmEngine";
import type { Team } from "../gmTypes";

export const ordinal = (n: number) => ["", "1st", "2nd", "3rd", "4th"][n] ?? `${n}th`;

/** Separate from the engine, which is always one play ahead of the animation. */
export interface Sit {
  down: number;
  dist: number;
  ballOn: number;
  poss: 0 | 1;
  quarter: number;
  clock: number;
  score: [number, number];
  phase: GameState["phase"];
}
export const snapSit = (g: GameState): Sit => ({ down: g.down, dist: g.dist, ballOn: g.ballOn, poss: g.poss, quarter: g.quarter, clock: g.clock, score: [g.score[0], g.score[1]], phase: g.phase });
/** While a play animates: the snap situation the record carries, with the score from before the play. */
export const snapOfRecord = (r: PlayRecord, before: Sit): Sit => ({
  down: r.down,
  dist: r.dist,
  ballOn: r.ballOn,
  poss: r.poss,
  quarter: r.quarter,
  clock: r.clock,
  score: before.score,
  phase: r.spec.special === "kickoff" || r.spec.special === "onside" ? "kickoff" : r.spec.special === "pat" || r.spec.special === "twopoint" ? "pat" : "play",
});
/** Once the play is over: the engine's own after-play snapshot. */
export const afterSit = (a: PlayAfter): Sit => ({ down: a.down, dist: a.dist, ballOn: a.ballOn, poss: a.poss, quarter: a.quarter, clock: a.clock, score: [a.score[0], a.score[1]], phase: a.phase });

export const downText = (s: Sit): string => (s.phase === "play" ? `${ordinal(s.down)} & ${s.ballOn + s.dist >= 100 ? "Goal" : s.dist}` : s.phase === "kickoff" ? "Kickoff" : s.phase === "pat" ? "Try" : "");

export type Tone = "score" | "turnover" | "gain" | "neutral";
/** A short label for a finished play, from the engine's outcome flags (never parsed from text). */
export function resultOf(r: PlayRecord): { label: string; tone: Tone } {
  const o = r.spec.outcome;
  if (o.kind === "pat") return o.good ? { label: "Extra point good", tone: "score" } : { label: "Extra point missed", tone: "turnover" };
  if (o.kind === "twopoint") return o.good ? { label: "Two-point good", tone: "score" } : { label: "Two-point stopped", tone: "turnover" };
  if (o.kind === "fg") return o.good ? { label: "Field goal good", tone: "score" } : { label: "Field goal missed", tone: "turnover" };
  if (o.kind === "safety" || o.safety) return { label: "Safety", tone: "score" };
  if (o.defTouchdown) return { label: o.kind === "interception" ? "Pick-six" : "Defensive touchdown", tone: "score" };
  if (o.touchdown) return { label: "Touchdown", tone: "score" };
  if (o.turnoverOnDowns) return { label: "Turnover on downs", tone: "turnover" };
  if (o.kind === "interception") return { label: "Interception", tone: "turnover" };
  if (o.kind === "fumble" && o.recoveredByDefense) return { label: "Fumble lost", tone: "turnover" };
  if (o.kind === "penalty" || o.penalty) return { label: o.penalty ? `Penalty: ${o.penalty.name}` : "Penalty", tone: "neutral" };
  if (o.kind === "sack") return { label: "Sack", tone: "turnover" };
  if (o.kind === "incomplete") return { label: o.dropped ? "Incomplete, dropped" : o.deflected ? "Incomplete, broken up" : "Incomplete", tone: "neutral" };
  if (o.firstDown) return { label: "First down", tone: "gain" };
  if (o.kind === "punt") return { label: o.touchback ? "Punt, touchback" : "Punt", tone: "neutral" };
  if (o.kind === "kickoff") return { label: o.touchback ? "Touchback" : "Kickoff", tone: "neutral" };
  if (o.kind === "kneel") return { label: "Kneel down", tone: "neutral" };
  if (o.kind === "spike") return { label: "Spike", tone: "neutral" };
  return { label: o.yards === 0 ? "No gain" : `${o.yards > 0 ? "+" : ""}${o.yards} yds`, tone: "neutral" };
}

// ---------------------------------------------------------------------------
// Colour

const rgb = (hex: string): [number, number, number] | null => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const v = parseInt(m[1], 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};
const lum = (hex: string): number => {
  const c = rgb(hex);
  if (!c) return 0.2;
  const f = (x: number) => {
    const s = x / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
};
/** WCAG contrast ratio of two #rrggbb colours. */
export const contrast = (a: string, b: string): number => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const BUG_BG = "#0f1310";
/** The team colour to use as an accent or line on a dark surface: primary, else secondary, else a neutral light grey. */
export const accentOn = (colors: [string, string], bg = BUG_BG): string => (contrast(colors[0], bg) >= 3 ? colors[0] : contrast(colors[1], bg) >= 3 ? colors[1] : "#d4d8d0");
/** Black or white, whichever reads on the colour. */
export const inkOn = (bg: string): string => (contrast("#ffffff", bg) >= contrast("#101410", bg) ? "#ffffff" : "#101410");

const apart = (a: string, b: string): number => {
  const [x, y] = [rgb(a), rgb(b)];
  if (!x || !y) return 999;
  // Weighted distance: the eye separates greens best and blues worst.
  return Math.sqrt(2 * (x[0] - y[0]) ** 2 + 4 * (x[1] - y[1]) ** 2 + 3 * (x[2] - y[2]) ** 2);
};
export interface PanelColors {
  bg: string;
  ink: string;
  /** The team's other colour, for trim. Never carries text. */
  trim: string;
}
/**
 * Panel colours for [home, away]. Two clubs in the same colour would read as one block, so the visitors then
 * switch to their second colour (as they would switch jerseys).
 */
export function matchupColors(home: Pick<Team, "colors">, away: Pick<Team, "colors">): [PanelColors, PanelColors] {
  const panel = (bg: string, trim: string): PanelColors => ({ bg, ink: inkOn(bg), trim });
  const clash = apart(home.colors[0], away.colors[0]) < 90 && apart(home.colors[0], away.colors[1]) >= 90;
  return [panel(home.colors[0], home.colors[1]), clash ? panel(away.colors[1], away.colors[0]) : panel(away.colors[0], away.colors[1])];
}

export const teamName = (t: Team) => `${t.city} ${t.name}`;
/** "BUF 34", from the offense's own frame. */
export function spotText(teams: [Team, Team], poss: 0 | 1, ballOn: number): string {
  if (ballOn === 50) return "50";
  const own = teams[poss].abbr;
  const opp = teams[poss === 0 ? 1 : 0].abbr;
  return ballOn < 50 ? `${own} ${ballOn}` : `${opp} ${100 - ballOn}`;
}
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
