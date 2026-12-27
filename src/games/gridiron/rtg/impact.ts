/**
 * Impact: what you did to the chance of winning, before what the box score says. A drive that won the game is worth more than 320 yards
 * in one that was over at halftime. The right throw that was dropped counts for you, and a wrong one that was caught counts a little
 * against you. Every number comes from a play that happened and says why.
 */
import type { GameState, PlayRecord } from "../gmEngine";
import { passerRating } from "../gmPlayers";
import { clamp } from "../gmRandom";
import type { StatLine } from "../gmTypes";
import { NO_FEATS, type GameFeats } from "./growth";

export const SITUATIONS = { third: "Third down", red: "Red zone", two: "Two minutes", behind: "Behind by a score", heat: "Under pressure", road: "On the road", big: "The big game" } as const;
export type Situation = keyof typeof SITUATIONS;

export interface PlayImpact {
  /** Which play of the game. */
  n: number;
  /** Points of impact: about -20 to 20. */
  worth: number;
  /** What it did to the chance of winning, in points of a hundred. */
  swing: number;
  why: string;
  when: string;
  situations: Situation[];
  good: boolean;
}
/** Things done, counted over a whole life. They are what abilities are found by. */
export interface Deeds { quick: number; mid: number; deep: number; third: number; fourth: number; red: number; two: number; behind: number; ahead: number; opening: number; late: number; backed: number; fake: number; wet: number; run: number; won: number }
export interface GameGrade {
  deeds: Partial<Deeds>;
  grade: number;
  impact: number;
  stats: number;
  /** The five plays that made it, best and worst alike. */
  plays: PlayImpact[];
  situations: Partial<Record<Situation, { plays: number; worth: number }>>;
  feats: GameFeats;
  won: boolean;
  tied: boolean;
  line: StatLine | null;
  snaps: number;
  /** One sentence for the whole of it. */
  word: string;
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const ord = (n: number) => ["1st", "2nd", "3rd", "4th"][n - 1] ?? `${n}th`;

/** Did he do this play: throw it, run it, or get taken down with it? */
export function doneBy(r: PlayRecord, man: number): "pass" | "run" | null {
  const { outcome: o, off, special, offPlayers, fake } = r.spec;
  if ((special && special !== "twopoint" && !fake) || !off || o.kind === "penalty" || o.kind === "kneel" || o.kind === "spike") return null;
  const at = offPlayers.findIndex((p) => p.id === man);
  if (at < 0) return null;
  if (["complete", "incomplete", "interception", "sack", "scramble"].includes(o.kind)) return (o.passerIdx ?? 0) === at ? (o.kind === "scramble" ? "run" : "pass") : null;
  return (o.kind === "run" || o.kind === "fumble") && o.carrierIdx === at ? "run" : null;
}

export function gradeGame(g: GameState, man: number, side: 0 | 1, big = false): GameGrade {
  const mine = (wp: number) => (side === 0 ? wp : 1 - wp), all: PlayImpact[] = [], f: GameFeats = { ...NO_FEATS };
  let before = 0.5, sum = 0, worst = 0, drive = -1, clean = true, last: { won: boolean; clean: boolean } | null = null;
  const situations: GameGrade["situations"] = {}, deeds: Partial<Deeds> = {}, did1 = (...k: Array<keyof Deeds | false>) => { for (const x of k) if (x) deeds[x] = (deeds[x] ?? 0) + 1; }, wetDay = g.weather === "Rain" || g.weather === "Snow" || g.weather === "Wind";
  const [us, them] = [side, (1 - side) as 0 | 1];
  let score: [number, number] = [0, 0];
  for (const r of g.plays) {
    const was = before, wp = mine(r.wp), lead = score[us] - score[them];
    before = wp;
    worst = Math.min(worst, lead);
    const did = r.poss === side ? doneBy(r, man) : null, o = r.spec.outcome;
    score = r.score;
    if (r.drive !== drive) { drive = r.drive; clean = true; }
    if (!did) continue;
    const swing = (wp - was) * 100, gained = o.yards >= r.dist, half = r.quarter >= 5 || (r.clock <= 120 && (r.quarter === 2 || r.quarter === 4)), at: Situation[] = [];
    if (r.down >= 3) at.push("third");
    if (r.ballOn >= 80) at.push("red");
    if (half) at.push("two");
    if (lead < 0 && lead >= -8 && r.quarter >= 3) at.push("behind");
    if (o.kind === "sack" || o.kind === "scramble" || r.blows?.some((b) => b.id === man)) at.push("heat");
    if (side === 1 && !g.neutral) at.push("road");
    if (big) at.push("big");
    // What came of it counts. What he meant counts too, and so does whose fault it was.
    let worth = swing, why = "";
    const air = o.airYards ?? 0;
    if (o.kind === "complete") {
      worth += 0.7 + (gained ? 1.1 : 0) + clamp(air - 12, 0, 25) * 0.05;
      why = o.touchdown ? `Touchdown, ${o.yards} yards` : gained ? `${o.yards} yards and the first down` : `${o.yards} yards`;
      if (air < 0 && o.yards > 15) worth *= 0.7;
    } else if (o.kind === "incomplete" && o.dropped) { worth = Math.abs(swing) * 0.5 + 0.8; why = "The right throw, on his hands. He dropped it"; }
    else if (o.kind === "incomplete") { worth = swing * 0.8 - (r.down >= 3 ? 0.4 : 0); why = o.deflected ? "Into coverage, knocked down" : "Off the mark"; }
    else if (o.kind === "interception") { worth = swing * (o.deflected ? 0.6 : 1) - (o.deflected ? 0.5 : 2.5); why = o.deflected ? "Tipped and picked off" : "Picked off"; }
    else if (o.kind === "sack") { const range = r.ballOn >= 60 && r.ballOn - Math.abs(o.yards) < 63; worth = swing - (range ? 2 : 0.5); why = range ? "Sacked out of field goal range" : "Held it too long, sacked"; }
    else if (o.kind === "fumble") { worth = swing - (o.recoveredByDefense ? 2 : 0.3); why = o.recoveredByDefense ? "Fumbled it away" : "Lost the handle and got it back"; }
    else { worth += 0.4 + (gained ? 1 : 0); why = o.touchdown ? `Ran it in from ${o.yards}` : gained ? `Moved the chains with his legs, ${o.yards} yards` : `Ran for ${o.yards}`; }
    // A game that is over cannot be won again.
    const alive = was > 0.985 || was < 0.015 ? 0.35 : 1;
    worth = clamp(worth * alive, -24, 24);
    sum += worth;
    for (const s of at) { const x = (situations[s] ??= { plays: 0, worth: 0 }); x.plays++; x.worth += worth; }
    all.push({ n: r.n, worth: Math.round(worth * 10) / 10, swing: Math.round(swing * 10) / 10, why, situations: at, good: worth >= 0, when: `Q${Math.min(5, r.quarter) === 5 ? "OT" : r.quarter} ${clock(r.clock)}, ${ord(r.down)} and ${r.dist}` });
    if (o.kind === "complete") { f.longAir = Math.max(f.longAir, air); if (r.down >= 3 && gained) f.thirds++; if (o.touchdown && o.yards >= 30) f.bombs++; if (o.touchdown && (r.spec.move === "extend" || r.spec.move === "sidearm")) f.onTheMove = true; }
    else if (o.kind === "incomplete" || o.kind === "interception") clean = false;
    if (o.kind === "interception" || (o.kind === "fumble" && o.recoveredByDefense)) f.turnovers++;
    if (did === "run") { f.longRun = Math.max(f.longRun, o.yards); if (o.touchdown && r.quarter >= 4 && Math.abs(lead) <= 8) f.toughScore = true; }
    if (o.kind === "complete") did1(air <= 6 && "quick", air >= 12 && "mid", air >= 20 && "deep", r.spec.off?.type === "playaction" && "fake", wetDay && "wet", !!o.touchdown && r.ballOn >= 80 && "red");
    if ((o.kind === "scramble" || o.kind === "run") && o.yards >= 10) did1("run");
    if (gained && o.kind !== "fumble" && o.kind !== "interception") did1(r.down === 3 && "third", r.down === 4 && "fourth", half && "two", lead < 0 && "behind", lead > 0 && "ahead", r.quarter === 1 && "opening", r.quarter >= 4 && "late", r.ballOn <= 10 && "backed");
    if (r.quarter >= 4 && r.clock <= 120) last = { won: lead <= 0 && r.score[us] > r.score[them], clean };
  }
  const line = g.stats[man] ?? null, won = g.score[us] > g.score[them], tied = g.score[0] === g.score[1];
  f.won = won;
  if (won && all.length) did1("won");
  f.behind = -worst;
  f.perfectDrive = won && !!last?.won && last.clean;
  // Seven parts what he did to the game, three parts what the numbers say.
  const impact = clamp(57 + sum * 0.5 + (won ? 5 : tied ? 0 : -3), 5, 99), rate = line ? passerRating(line) : 70;
  const stats = clamp(38 + rate * 0.42 + (line ? (line.pYds + line.rYds) / 22 + (line.pTd + line.rTd) * 2 - line.pInt * 3 : 0), 5, 99);
  const grade = Math.round(0.7 * impact + 0.3 * stats);
  const plays = [...all].sort((a, b) => Math.abs(b.worth) - Math.abs(a.worth)).slice(0, 5).sort((a, b) => a.n - b.n);
  return { deeds, grade, impact: Math.round(impact), stats: Math.round(stats), plays, situations, feats: f, won, tied, line, snaps: all.length, word: wordFor(grade, impact, stats, won, f) };
}
function wordFor(grade: number, impact: number, stats: number, won: boolean, f: GameFeats): string {
  if (f.perfectDrive) return "The ball was in your hands at the end and you did not miss.";
  if (won && f.behind >= 10) return "You were down and never looked it.";
  if (stats - impact > 16) return "Big numbers. Most of them came when it no longer mattered.";
  if (impact - stats > 14) return "The numbers are plain. The plays that decided it were yours.";
  if (grade >= 88) return "They will show this one to the young ones.";
  if (grade >= 76) return won ? "You won it the right way." : "It was not your fault that you lost.";
  if (grade >= 62) return won ? "Enough to win, and there is more in you." : "Close. A play or two short.";
  return won ? "Your team carried you today. Say thank you." : "A day to learn from.";
}
