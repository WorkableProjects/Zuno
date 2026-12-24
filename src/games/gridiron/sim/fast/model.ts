/**
 * The fast model: what a call is worth against a defense, given who is on the field. Unwatched games resolve with it and
 * the coaches compare plays with it. It is meant to be fitted to physics plays (see fit.ts), so every number that shapes a
 * result is a named entry of COEF below; the code only holds geometry and structure.
 *
 * Passes: each receiver's route (gmRoutes) is laid on the field against where the coverage puts its defenders. How far the
 * route ends from the nearest defender, whether it breaks away from a man defender, rubs, crowds a zone, and the two
 * players' ratings give one number, `open`. Reads, completions, interceptions and yards after the catch all follow from it.
 * Runs: blockers against the box count at the point of attack, plus what the concept does to each front.
 */
import { PUSHES } from "../plan/league";
import type { PlayPlan } from "../plan/types";
import { CONCEPTS, ROUTES, type RouteName } from "../../gmRoutes";
import type { Coverage, DefBase, DefBlitz, DefCall, DefCallFull, DefCover, DefFront, DefPackage, DefStunt, Formation, OffCall, Personnel, Weather } from "../../gmTypes";
import { clamp } from "../math";
import { logistic } from "./fastmath";
import { quarterbackScore, quarterbackWeights, type QuarterbackContext, type QuarterbackOption } from "../brain/quarterback";

// ---------------------------------------------------------------------------
// Coefficients

/** What a run concept is by itself. `blitz`, `zone`, `light` are yards added against a blitz, zone behind it, or a dime box. */
export interface RunCoef { mean: number; sd: number; loss: number; breakaway: number; speed: number; power: number; blitz: number; zone: number; light: number }
/** Additive corrections learned from observed plays. All zero until fitted. */
export interface Fitted { yards: number; catch: number; pressure: number; sack: number; int: number; yac: number }
export const FIT_KEYS = ["yards", "catch", "pressure", "sack", "int", "yac"] as const;
export const noFit = (): Fitted => ({ yards: 0, catch: 0, pressure: 0, sack: 0, int: 0, yac: 0 });

export const COEF = {
  /** Separation, in units where 1 is a full step. */
  open: {
    /** Receiver against defender: rating points per step. */
    rating: 31,
    /** Man coverage: start value, then per break type. `cross` is per 10 yards run toward the middle, `out` per 10 toward the sideline. */
    man: { base: -0.1, cross: 0.72, out: 0.18, settle: -0.18, vertical: -0.02, behind: 0.1 },
    /** Another route crossing within a few yards near the line picks the man defender. */
    rub: 0.42,
    /** Deep help in the middle of man coverage: cost at zero distance, and how far it reaches in yards. */
    help: 0.75, helpReach: 15,
    /** Zone: start value, gain per yard from the nearest defender (up to `far` yards), and the bonus for each other route in the same zone. */
    zone: { base: -0.86, yard: 0.13, far: 11, load: 0.3, settle: 0.2, cross: -0.1 },
    /** Run defense called: linebackers step up. Blitzed zones leave this much more room. */
    runD: 0.14, blitzZone: 0.1,
    /** Six defensive backs in zone: nothing gets behind them (routes deeper than 12 yards), and long gains after the catch are cut by this much. */
    prevent: -0.5, preventBreak: 0.45,
    /** Play action moves linebackers and safeties; more against run defense, and more when the run has been working (ctx.runThreat 0-1). */
    pa: 0.1, paRunD: 0.3, paThreat: 0.3,
    /** A fake sells better from under center with a back behind the passer. */
    paFormation: { Shotgun: -0.05, Singleback: 0.12, "I-Form": 0.08, Pistol: 0.05, Empty: -0.2, "Goal Line": 0.05 } as Record<Formation, number>,
    /** Third and fourth down with this many yards or more to go: defenders sit where the first down is, so routes that reach it are tighter. */
    sticks: -0.5, sticksFrom: 4,
    /** Third and fourth down with less than that: everybody is close, so the short throws are contested. */
    crowd: -0.3,
    /** Less field to defend near the goal line. */
    redZone: -2.2,
    /** The defense has seen this call too often (ctx.seen 0-1). */
    seen: -0.6,
  },
  /** What the spacing and timing of a concept add on top of its geometry, for every route in it. Chosen so that no concept is free money or useless on average. */
  design: {
    // Five in one crowd with everybody waiting for it: it comes down about one time in twelve.
    "Hail Mary": -0.85,
    "Slant-Flat": 0.70, "Quick Out": -0.12, Mesh: -0.35, Stick: 0.35, "Hitch-Seam": 0.16, "Curl-Flat": 0.04, Dig: -0.04, Smash: 0, Levels: -0.02, Flood: -0.05, "Y-Cross": 0.14,
    Verticals: 0.38, "Post-Wheel": 0.18, "Deep Cross": 0.26, Bootleg: -0.1, "Deep Shot": 0.14, "PA Cross": 0.12, "RB Screen": 0.5, Bubble: -0.1,
    Spacing: 0.22, Snag: 0.2, Fade: 0.06, Shallow: 0.18, Sail: 0.12, "Double Post": 0.2, Scissors: 0.22, Yankee: 0.24, "RPO Glance": 0.3, "RPO Stick": 0.24,
  } as Record<string, number>,
  /**
   * What a newer pass concept is like beyond its routes: seconds added to (or taken off) the time the ball is held, then
   * completion (logit), interception (share) and yards after the catch.
   */
  own: {
    Spacing: { time: -0.12, catch: 0.07, int: 0.88, yac: -0.8 }, Snag: { time: -0.05, catch: 0.03, int: 1, yac: -0.35 },
    Fade: { time: 0.05, catch: -0.16, int: 0.8, yac: -2 }, Shallow: { time: 0.08, catch: 0.05, int: 0.95, yac: 0.9 },
    Sail: { time: 0.12, catch: -0.02, int: 0.93, yac: -0.8 }, "Double Post": { time: 0.2, catch: -0.05, int: 1.2, yac: 0.8 },
    Scissors: { time: 0.25, catch: -0.02, int: 1.12, yac: -0.2 }, Yankee: { time: 0.3, catch: -0.03, int: 1.08, yac: 0.6 },
    Tunnel: { time: 0.15, catch: -0.05, int: 1.3, yac: 1.1 }, "RPO Glance": { time: -0.25, catch: 0, int: 1.2, yac: 0.4 },
    "RPO Stick": { time: -0.22, catch: 0.05, int: 0.92, yac: -0.6 },
  } as Record<string, { time: number; catch: number; int: number; yac: number }>,
  /**
   * Named defenses. Every entry is a trade. `short` and `deep` are added to how open a receiver is, `int` multiplies
   * interceptions, `run` is yards a carry, `inside` and `outside` are yards on runs through the A-B or C-D gaps,
   * `rush` is rushers gained or lost.
   */
  named: {
    cover: {
      "0": { short: 0.13, deep: 0.54, int: 1.26, run: -0.12 }, "1": { short: 0.19, deep: 0.19, int: 1.14, run: 0.06 },
      "1 Robber": { short: 0.08, deep: 0.31, int: 1.32, run: -0.02 }, "2": { short: 0.21, deep: 0.18, int: 1.14, run: 0.08 },
      "2 Man": { short: 0.29, deep: -0.11, int: 1.02, run: 0.24 }, "Tampa 2": { short: 0.26, deep: 0.04, int: 1.22, run: 0.14 },
      "3": { short: 0.18, deep: 0.22, int: 1.14, run: 0.06 }, "3 Match": { short: 0.11, deep: 0.29, int: 1.19, run: 0.01 },
      "4": { short: 0.33, deep: -0.01, int: 1.08, run: -0.1 }, "6": { short: 0.26, deep: 0.09, int: 1.12, run: 0.01 },
      "8": { short: 0.24, deep: 0.13, int: 1.11, run: -0.02 }, Prevent: { short: 0.46, deep: -0.32, int: 0.94, run: 0.81 },
    } as Record<DefCover, { short: number; deep: number; int: number; run: number }>,
    front: {
      "4-3": { box: 0, inside: 0.04, outside: -0.03, rush: 0, short: 0, deep: 0 },
      "3-4": { box: 0, inside: 0.14, outside: -0.14, rush: -0.1, short: -0.03, deep: 0 },
      Bear: { box: 1, inside: -0.2, outside: 0.25, rush: 0.5, short: 0.04, deep: 0.04 },
      "46": { box: 0.8, inside: -0.08, outside: 0.12, rush: 0.5, short: 0.02, deep: 0.07 },
      Tite: { box: 0.3, inside: -0.28, outside: 0.3, rush: -0.15, short: -0.02, deep: 0 },
      Quarter: { box: -1.2, inside: 0.2, outside: 0, rush: -1, short: -0.05, deep: -0.05 },
    } as Record<DefFront, { box: number; inside: number; outside: number; rush: number; short: number; deep: number }>,
    blitz: {
      "a-gap": { rush: 0.1, short: 0.02, deep: 0, inside: -0.3, outside: 0.15 },
      "double-a": { rush: 0.4, short: 0.08, deep: 0.04, inside: -0.55, outside: 0.35 },
      sam: { rush: 0, short: 0, deep: 0.02, inside: 0.1, outside: -0.25 },
      edge: { rush: 0.05, short: 0.03, deep: -0.02, inside: 0.18, outside: -0.3 },
      corner: { rush: 0.2, short: 0.11, deep: 0.07, inside: 0.22, outside: -0.38 },
      nickel: { rush: 0.2, short: 0.07, deep: 0.01, inside: 0.25, outside: -0.3 },
      safety: { rush: 0.1, short: 0.02, deep: 0.12, inside: -0.18, outside: 0.04 },
      overload: { rush: 0.5, short: 0.12, deep: 0.08, inside: 0.06, outside: -0.1 },
      fire: { rush: 0.3, short: -0.04, deep: 0.05, inside: -0.1, outside: -0.08 },
      sim: { rush: -0.4, short: -0.08, deep: 0, inside: 0.05, outside: 0 },
      run: { rush: 0.2, short: 0.1, deep: 0.09, inside: -0.45, outside: -0.2 },
    } as Record<DefBlitz, { rush: number; short: number; deep: number; inside: number; outside: number }>,
    /** A stunt takes time: it adds `rush` on a slow concept and much less on a quick one. It also gives up a lane. */
    stunt: {
      tex: { rush: 0.3, inside: 0.25, outside: -0.1 }, et: { rush: 0.36, inside: -0.1, outside: 0.3 },
      twist: { rush: 0.2, inside: 0.3, outside: -0.04 }, pinch: { rush: 0.05, inside: -0.5, outside: 0.5 },
      "slant-strong": { rush: 0.1, inside: 0.2, outside: -0.32 }, "slant-weak": { rush: 0.16, inside: -0.2, outside: -0.04 },
    } as Record<DefStunt, { rush: number; inside: number; outside: number }>,
    /** A spy gives up a rusher and stops the quarterback running: scrambles are multiplied by `scramble`, his runs lose `qbRun`. */
    spy: { rush: -0.4, box: 0.2, scramble: 0.35, qbRun: -0.7 },
    /** Press at the line: tighter short, beaten deep, and the routes come open later. */
    press: { short: -0.1, deep: 0.12, time: 0.08 },
    /** How long the ball has to be held, in seconds, before a stunt is worth its full rush. */
    stuntFrom: 2.2, quickStunt: 0.4, slowStunt: 1.4,
  },
  /** Completion, on the logit scale. */
  catch: { base: 0.68, depth: -0.076, deep: 0.012, deepFrom: 14, open: 0.82, acc: 0.017, hands: 0.012, pressured: -0.78, screen: 0.62, screenBlitz: 0.35, clutch: 0.004 },
  weather: {
    Clear: { catch: 0, deep: 0, run: 0, fumble: 1 }, Dome: { catch: 0.03, deep: 0, run: 0, fumble: 1 },
    Rain: { catch: -0.17, deep: -0.12, run: -0.05, fumble: 1.35 }, Snow: { catch: -0.21, deep: -0.2, run: -0.3, fumble: 1.25 },
    Wind: { catch: -0.05, deep: -0.42, run: 0, fumble: 1 },
  } as Record<Weather, { catch: number; deep: number; run: number; fumble: number }>,
  /** Interceptions per attempt: a base rate, more with depth, less with separation. */
  int: { base: 0.0302, depth: 0.045, open: -0.6, pressured: 1.6, awareness: 62, hands: 125, desperate: 1.6 },
  /** Yards after the catch. */
  yac: { base: 5.35, open: 0.62, cross: 0.9, deep: -0.02, screen: 4.6, screenBack: 2.4, screenBlitz: 2, agility: 0.025, tackle: -0.022, breakaway: 0.027, breakSpeed: 0.0016, breakYards: 19 },
  /** Chance that a rusher beats the protection before the throw. `time` is per second the concept holds the ball past 2.4. */
  pressure: { base: 0.305, rating: 0.0075, time: 0.17, rusher: 0.075, blocker: -0.035, empty: 0.05, boot: -0.06, runD: -0.03, paBlitz: 0.05, awareness: -0.0015, min: 0.04, max: 0.72,
    /** Rushers do not have to honor the run on third and long. */
    passDown: 0.035,
    /** The further back he starts, the longer he has. */
    formation: { Shotgun: -0.012, Singleback: 0.012, "I-Form": 0.012, Pistol: 0, Empty: 0, "Goal Line": 0.02 } as Record<Formation, number>,
  },
  /** Of pressures: how many become sacks, or a scramble. `cover` adds sacks when nobody is open. */
  sack: { base: 0.268, awareness: -0.0026, agility: -0.0017, cover: -0.055, mean: 7, sd: 2.5, fumble: 0.115, lost: 0.55 },
  scramble: { base: 0.1, speed: 0.004, man: 0.03, mean: 4.6, meanSpeed: 0.125, sd: 4, breakaway: 0.04 },
  /** Reading the field: how much a receiver must have to be thrown to, how sharply an average passer tells, and what awareness adds. */
  read: { need: 0.3, patience: 0.16, slope: 2.3, awareness: 0.035, order: 0.26, star: 0.016 },
  run: {
    /** Yards per rating point: line against front, runner against linebackers. */
    line: 0.066, runner: 0.046,
    /** Yards per extra defender in the box beyond the blockers. */
    box: -0.62, boxSd: -0.12, boxLoss: 0.012, boxBreak: 0.004,
    call: { "Run D": { mean: -0.55, sd: -0.2, loss: 0.015, breakaway: 0.006 }, Blitz: { mean: -0.15, sd: 0.75, loss: 0.035, breakaway: 0.018 }, Man: { mean: 0.12, sd: 0.1, loss: 0, breakaway: 0.007 }, Zone: { mean: 0.14, sd: -0.1, loss: -0.004, breakaway: -0.004 } } as Record<DefCall, { mean: number; sd: number; loss: number; breakaway: number }>,
    shell: { "Cover 1": 0, "Cover 2": 0.3, "Cover 3": 0, "Man Blitz": 0.1 } as Record<Coverage, number>,
    gap: { A: { mean: 0, sd: -0.25, loss: -0.01, out: 0.03 }, B: { mean: 0.05, sd: 0, loss: 0, out: 0.04 }, C: { mean: 0.02, sd: 0.3, loss: 0.012, out: 0.1 }, D: { mean: 0, sd: 0.65, loss: 0.025, out: 0.25 } } as Record<string, { mean: number; sd: number; loss: number; out: number }>,
    /** Odd fronts cover the center and give up the edge; goal-line fronts are packed inside. */
    odd: { A: -0.18, B: 0.06, C: 0.08, D: 0.12 } as Record<string, number>,
    goalLine: { A: -0.35, B: -0.3, C: 0.05, D: 0.3 } as Record<string, number>,
    formation: { Shotgun: -0.08, Singleback: 0, "I-Form": 0.08, Pistol: 0.05, Empty: -0.2, "Goal Line": -0.05 } as Record<Formation, number>,
    concept: {
      "Inside Zone": { mean: 4.12, sd: 2.9, loss: 0.07, breakaway: 0.028, speed: 0, power: 0.01, blitz: -0.1, zone: 0.1, light: 0.1 },
      "Outside Zone": { mean: 4.07, sd: 3.4, loss: 0.095, breakaway: 0.036, speed: 0.022, power: 0, blitz: 0.25, zone: -0.2, light: -0.1 },
      Counter: { mean: 4.27, sd: 3.6, loss: 0.1, breakaway: 0.036, speed: 0.01, power: 0.008, blitz: -0.5, zone: 0.25, light: 0 },
      Power: { mean: 3.97, sd: 2.9, loss: 0.07, breakaway: 0.024, speed: 0, power: 0.024, blitz: -0.3, zone: 0.15, light: 0.35 },
      Toss: { mean: 3.87, sd: 4.1, loss: 0.125, breakaway: 0.046, speed: 0.035, power: -0.005, blitz: 0.7, zone: -0.35, light: -0.2 },
      Draw: { mean: 3.87, sd: 3.7, loss: 0.105, breakaway: 0.034, speed: 0.008, power: 0, blitz: 1.35, zone: -0.1, light: 0.25 },
      Sneak: { mean: 1.7, sd: 1.15, loss: 0.02, breakaway: 0.002, speed: 0, power: 0.02, blitz: 0, zone: 0.1, light: 0.2 },
      // Two men shoving: a little more than a plain sneak, and nearly never stopped for nothing.
      "Tush Push": { mean: 2.35, sd: 1.05, loss: 0.012, breakaway: 0.001, speed: 0, power: 0.024, blitz: 0, zone: 0.05, light: 0.15 },
      "QB Power": { mean: 3.85, sd: 2.8, loss: 0.075, breakaway: 0.022, speed: 0.004, power: 0.02, blitz: -0.2, zone: 0.15, light: 0.4 },
      "QB Counter": { mean: 4.1, sd: 3.5, loss: 0.1, breakaway: 0.034, speed: 0.014, power: 0.004, blitz: -0.4, zone: 0.25, light: 0.1 },
      Dive: { mean: 3.67, sd: 2.2, loss: 0.045, breakaway: 0.016, speed: 0, power: 0.03, blitz: 0.2, zone: 0.05, light: 0.3 },
      // Two double teams: safe and heavy, punishes a light box, rarely breaks.
      Duo: { mean: 3.96, sd: 2.55, loss: 0.058, breakaway: 0.021, speed: 0, power: 0.032, blitz: -0.15, zone: 0.2, light: 0.48 },
      // The cut-back seal: steadier than inside zone, better against a blitz off the edge, fewer long ones.
      "Split Zone": { mean: 4.14, sd: 3.0, loss: 0.064, breakaway: 0.026, speed: 0.006, power: 0.006, blitz: -0.35, zone: 0.12, light: 0.05 },
      // Pullers in space: long ones, and negatives when a man comes through the gap they leave.
      "Pin and Pull": { mean: 4.1, sd: 3.85, loss: 0.112, breakaway: 0.043, speed: 0.028, power: 0.008, blitz: 0.4, zone: -0.3, light: 0.1 },
      // The pitch phase: the most boom or bust run in the book.
      "Speed Option": { mean: 3.75, sd: 4.45, loss: 0.122, breakaway: 0.05, speed: 0.04, power: -0.006, blitz: 0.9, zone: -0.45, light: -0.15 },
      "Read Keep": { mean: 4.32, sd: 3.45, loss: 0.084, breakaway: 0.032, speed: 0.014, power: 0, blitz: -0.4, zone: 0.3, light: 0.05 },
      "QB Draw": { mean: 3.8, sd: 3.3, loss: 0.092, breakaway: 0.027, speed: 0.006, power: 0.008, blitz: 1.1, zone: 0.05, light: 0.35 },
      Trap: { mean: 4.07, sd: 3.3, loss: 0.09, breakaway: 0.034, speed: 0.008, power: 0, blitz: 0.85, zone: -0.15, light: 0.05 },
    } as Record<string, RunCoef>,
    /** How much run gains shrink near the goal line, and how much a familiar call costs. */
    /** What the deeper books add to an ordinary carry. */
    lift: 0.17,
    redZone: -2, short: -0.55, seen: -1.6, breakYards: 15, fumble: 0.011, fumbleLost: 0.5,
  },
  /** Flags per snap, except where noted. `interference` is per incompletion and grows with depth; the rest of the contact fouls too. */
  flags: { falseStart: 0.022, awayNoise: 0.006, offside: 0.0128, holding: 0.037, interference: 0.0185, interferenceDepth: 0.0035, contact: 0.051, roughing: 0.0075, facemask: 0.013, kicker: 0.012, fairCatch: 0.008, returnBlock: 0.075 },
  /** Small print: what an incompletion looks like, and plays that end out of bounds. */
  detail: { dropped: 0.13, broken: 0.45, catchFumble: 0.0085, outShort: 0.2, outDeep: 0.32, closeCall: 0.016 },
  /** Fitted corrections: overall, per concept, and per "concept|shell". */
  fit: { all: noFit(), concept: {} as Record<string, Fitted>, cell: {} as Record<string, Fitted> },
};
export type Coef = typeof COEF;

// ---------------------------------------------------------------------------
// Who is on the field

export interface RecvRating { /** index into the offense's eleven */ idx: number; score: number; hands: number; agi: number; spd: number }
export interface OffRatings {
  personnel: Personnel;
  pass: number; // pass protection of the line
  run: number; // run blocking of the line, with tight ends and a fullback at a smaller weight
  qb: { awr: number; agi: number; spd: number; str: number; short: number; medium: number; deep: number; clutch: number };
  runner: { overall: number; spd: number; str: number };
  recv: RecvRating[]; // wide receivers, tight ends, fullback, then the back
}
export interface DefRatings {
  pkg: DefPackage;
  base: DefBase;
  rush: number;
  stop: number; // front against the run
  backers: number; // tackling behind the front
  man: number[]; // per defender, 0-10
  zone: number[];
  hands: number[];
  spd: number[];
  tak: number[];
}
export interface Matchup { off: OffRatings; def: DefRatings }

type Rated = { spd: number; str: number; agi: number; awr: number; cat: number; rte: number; tas: number; tam: number; tad: number; rbk: number; pbk: number; prs: number; tak: number; mcv: number; zcv: number; bcv: number };
const FALLBACK = 40;

const FRESH = new Array<number>(11).fill(0);
/** Ratings of an offensive eleven: quarterback, five linemen, back, then the other receivers in route order. `up` is added to each player's attributes. */
export function offRatings(personnel: Personnel, eleven: Rated[], clutch = 50, up: number[] = FRESH): OffRatings {
  const q = eleven[0];
  const u = up[0];
  const rb = eleven[6] ?? eleven[eleven.length - 1];
  const b = up[6] ?? 0;
  let pass = 0;
  let run = 0;
  for (let i = 1; i <= 5; i++) { pass += (eleven[i]?.pbk ?? FALLBACK) + up[i]; run += (eleven[i]?.rbk ?? FALLBACK) + up[i]; }
  const wr = WR_COUNT[personnel];
  let extra = 0;
  let n = 0;
  const recv: RecvRating[] = [];
  for (let i = 7; i < 11; i++) {
    const p = eleven[i];
    if (!p) continue;
    recv.push(rec(p, i, up[i]));
    if (i - 7 >= wr) { extra += p.rbk + up[i]; n++; }
  }
  recv.push(rec(rb, 6, b));
  return {
    personnel, pass: pass / 5, run: (run + extra * 0.4) / (5 + n * 0.4),
    qb: { awr: q.awr + u, agi: q.agi + u, spd: q.spd + u, str: q.str + u, short: q.tas + u, medium: q.tam + u, deep: q.tad + u, clutch },
    runner: { overall: (rb.bcv + rb.agi + rb.spd + rb.str) / 4 + b, spd: rb.spd + b, str: rb.str + b },
    recv,
  };
}
const rec = (p: Rated, idx: number, u: number): RecvRating => ({ idx, score: p.rte * 0.5 + p.spd * 0.3 + p.agi * 0.2 + u, hands: p.cat + u, agi: p.agi + u, spd: p.spd + u });

/** Ratings of a defensive eleven: four up front, linebackers, corners, free safety, strong safety. */
export function defRatings(pkg: DefPackage, base: DefBase, eleven: Rated[], up: number[] = FRESH): DefRatings {
  const d: DefRatings = { pkg, base, rush: 0, stop: 0, backers: 0, man: [], zone: [], hands: [], spd: [], tak: [] };
  for (let i = 0; i < 11; i++) {
    const p = eleven[i];
    const u = up[i];
    if (i < 4) { d.rush += ((p?.prs ?? FALLBACK) + u) / 4; d.stop += (((p?.str ?? FALLBACK) + (p?.tak ?? FALLBACK)) / 2 + u) / 4; }
    else if (i < 7) d.backers += ((p?.tak ?? FALLBACK) + u) / 3;
    d.man.push(p ? p.mcv * 0.6 + p.spd * 0.4 + u : FALLBACK);
    d.zone.push(p ? p.zcv * 0.6 + p.spd * 0.2 + p.awr * 0.2 + u : FALLBACK);
    d.hands.push(p ? p.cat + u : FALLBACK);
    d.spd.push(p ? p.spd + u : FALLBACK);
    d.tak.push(p ? p.tak + u : FALLBACK);
  }
  return d;
}

/** Everything the model needs to know about two elevens. `off` and `def` list players in the engine's order. */
export function matchupOf(off: { personnel: Personnel; players: Rated[]; clutch?: number }, def: { pkg: DefPackage; base: DefBase; players: Rated[] }): Matchup {
  return { off: offRatings(off.personnel, off.players, off.clutch), def: defRatings(def.pkg, def.base, def.players) };
}

const typical: Rated = { spd: 70, str: 70, agi: 60, awr: 70, cat: 60, rte: 60, tas: 80, tam: 80, tad: 78, rbk: 78, pbk: 78, prs: 75, tak: 74, mcv: 62, zcv: 72, bcv: 78 };
const like = (o: Partial<Rated>): Rated => ({ ...typical, ...o });
const T_WR = like({ spd: 87, agi: 84, cat: 88, rte: 86, rbk: 34 }), T_TE = like({ spd: 71, agi: 40, cat: 78, rte: 70, rbk: 70, str: 74 }), T_FB = like({ spd: 73, agi: 56, cat: 70, rte: 36, rbk: 64, str: 80 }), T_RB = like({ spd: 85, agi: 87, cat: 70, rte: 38, bcv: 84, str: 70 });
const T_LB = like({ spd: 71, mcv: 52, zcv: 68, tak: 78, cat: 34 }), T_CB = like({ spd: 89, agi: 84, mcv: 84, zcv: 82, tak: 56, cat: 60 }), T_FS = like({ spd: 82, mcv: 67, zcv: 83, tak: 70 }), T_SS = like({ spd: 74, mcv: 65, zcv: 75, tak: 79, cat: 34 });
/** League-average players, for judging a call without rosters. */
export function averageMatchup(personnel: Personnel, pkg: DefPackage, base: DefBase = "4-3"): Matchup {
  const wr = WR_COUNT[personnel];
  const te = Number(personnel[1]);
  const qb = like({ awr: 80, agi: 64, spd: 59, str: 57, tas: 85, tam: 82, tad: 78 });
  const off = [qb, typical, typical, typical, typical, typical, T_RB, ...Array.from({ length: 4 }, (_, i) => (i < wr ? T_WR : i < wr + te ? T_TE : T_FB))];
  const lb = LB_COUNT[pkg];
  const front = like({ prs: 80, str: 82, tak: 74 });
  const def = [front, front, front, front, ...Array.from({ length: 5 }, (_, i) => (i < lb ? T_LB : T_CB)), T_FS, T_SS];
  return matchupOf({ personnel, players: off }, { pkg, base, players: def });
}

export const WR_COUNT: Record<Personnel, number> = { "10": 4, "11": 3, "12": 2, "21": 2, "22": 1 };
export const LB_COUNT: Record<DefPackage, number> = { Base: 3, "Goal Line": 3, Nickel: 2, Dime: 1 };
const FS = 9;
const SS = 10;

// ---------------------------------------------------------------------------
// Situation

export interface ModelCtx {
  weather?: Weather;
  /** Yards to the goal line. */
  toGoal?: number;
  /** 0-1: how much this offense's runs have hurt the defense today. */
  runThreat?: number;
  /** 0-1: how familiar the defense is with this exact call today. */
  seen?: number;
  /** Close game in the fourth quarter. */
  clutch?: boolean;
  /** Yards needed, on third and fourth down only. */
  mustGain?: number;
  /** Trailing in the final two minutes: riskier throws. */
  desperate?: boolean;
}

// ---------------------------------------------------------------------------
// Geometry: fixed for a call against a call, so it is worked out once and kept.

export interface TargetGeo {
  slot: number; // index into OffRatings.recv
  route: RouteName;
  depth: number; // where the ball meets him, yards downfield
  spread: number; // half-width of the depth range
  open: number; // before ratings and situation
  cross: number; // 0-1: running across the field at the catch
  cover: number; // defender index
  man: boolean;
  nominal: number; // place in the concept's own reading order
}
interface PassGeo {
  kind: "pass";
  targets: TargetGeo[];
  time: number; // seconds until the ball should be out
  pressure: number; // everything about pressure except ratings
  catch: number; // logit
  intMul: number;
  yac: number; // added to the mean after the catch
  scrambleMul: number;
  man: boolean;
  screen: boolean;
  blitz: boolean;
  pa: boolean;
  prevent: boolean;
  fit: Fitted;
}
interface RunGeo { kind: "run"; mean: number; oddMean: number; sd: number; loss: number; breakaway: number; out: number; speed: number; power: number; sneak: boolean; qb: boolean; fit: Fitted }
export type Geo = PassGeo | RunGeo;

/** Runs the quarterback keeps: his legs, not the back's, and a spy is waiting for them. */
const QB_RUNS = ["Read Keep", "QB Draw", "QB Power", "QB Counter"];
/** Rushers a pressure, stunt, spy or front adds to what the call already sends. `time` is how long the ball is held. */
function rushShift(d: DefCallFull, time: number, c: Coef): number {
  const n = c.named;
  // A named pressure on a call that is not a blitz by family still sends one more.
  const blitz = d.blitz ? n.blitz[d.blitz].rush + (d.blitz === "sim" || d.call === "Blitz" ? 0 : 1) : 0;
  const stunt = d.stunt ? n.stunt[d.stunt].rush * (time > n.stuntFrom ? n.slowStunt : n.quickStunt) : 0;
  const front = d.front ? n.front[d.front].rush : 0;
  return blitz + stunt + front + (d.spy ? n.spy.rush : 0) - (d.cover === "Prevent" && d.front !== "Quarter" ? 1 : 0);
}

const isMan = (d: DefCallFull) => d.call === "Man" || d.shell === "Cover 1" || d.shell === "Man Blitz";
export const isManCall = isMan;

/** Where the ball meets a route: short breaks are thrown before the end, long ones are thrown to a point, not to the end of the line. */
function throwDepth(last: number): number {
  if (last <= 0) return -1;
  if (last < 5) return last;
  if (last < 9) return last * 0.8;
  return last <= 16 ? last - 0.5 : 16 + (last - 16) * 0.5;
}

/** Who the passer looks at first, second and so on, as places in the concept's route list. The back is always the last resort. */
export const READS: Record<string, number[]> = {
  "Slant-Flat": [0, 2, 1, 3], "Quick Out": [1, 0, 2, 3], Mesh: [2, 0, 3, 1], Stick: [2, 3, 1, 0], "Hitch-Seam": [2, 1, 0, 3], "Curl-Flat": [1, 0, 2, 3], Dig: [0, 2, 1, 3], Smash: [1, 2, 0, 3],
  Levels: [2, 0, 1, 3], Flood: [1, 2, 0, 3], "Y-Cross": [2, 1, 3, 0], Spacing: [2, 0, 1, 3], Snag: [1, 2, 0, 3], Fade: [0, 1, 2, 3], Shallow: [1, 0, 2, 3], Sail: [1, 2, 0, 3], "Double Post": [1, 0, 2, 3], Scissors: [1, 0, 2, 3], Yankee: [0, 1, 2, 3], Tunnel: [0, 1, 2, 3], Verticals: [2, 3, 0, 1], "Post-Wheel": [3, 0, 1, 2], "Deep Cross": [1, 0, 2, 3], Bootleg: [2, 1, 3, 0], "Deep Shot": [0, 1, 2, 3], "PA Cross": [2, 1, 0, 3],
};

interface Runner { slot: number; route: RouteName; x: number; y: number; depth: number; cross: number; out: number; settle: boolean; vertical: boolean; x0: number }

/** A drawn play the model has no table for is treated like a common one of its kind. */
const LIKE: Record<string, string> = { screen: "Bubble", short: "Slant-Flat", medium: "Curl-Flat", deep: "Verticals", playaction: "Deep Shot" };
/** A play from the deep end of the book, whose own drawing says more than its concept's name does. */
const drawnOf = (off: OffCall): PlayPlan | null => { const p = (off as OffCall & { plan?: PlayPlan }).plan; return p && p.id.startsWith("bk-") ? p : null; };
/** The library route nearest to a drawn one. */
function nearestRoute(depth: number, inside: number): RouteName {
  let best: RouteName = "hitch";
  let d = 1e9;
  for (const k in ROUTES) {
    const [g, i] = ROUTES[k as RouteName][ROUTES[k as RouteName].length - 1];
    const q = (g - depth) ** 2 + (i - inside) ** 2 * 1.6;
    if (k !== "block" && q < d) { d = q; best = k as RouteName; }
  }
  return best;
}
/** The same reading of a play as `routesOf`, taken from where its men line up and run. */
function drawnRoutes(plan: PlayPlan): Runner[] {
  const out: Runner[] = [];
  [7, 8, 9, 10, 6].forEach((i, n) => {
    const man = plan.players[i];
    const job = man.job.do === "route" ? man.job : man.next?.do === "route" ? man.next : null;
    if (!job?.pts.length || !plan.reads.includes(i)) return;
    const x0 = man.at.x * plan.side;
    const end = job.pts[job.pts.length - 1];
    const prev = job.pts.length > 1 ? job.pts[job.pts.length - 2] : man.at;
    const depth = throwDepth(end.y);
    const inside = (x0 - end.x * plan.side) * (x0 < 0 ? -1 : 1) * Math.min(1, end.y > 0 ? Math.max(0.6, depth / end.y) : 1);
    out.push({
      slot: n, route: nearestRoute(end.y, inside), x0, x: x0 - (x0 < 0 ? -1 : 1) * inside, y: depth, depth,
      cross: clamp(inside, 0, 12), out: clamp(-inside, 0, 9), settle: end.y < prev.y && end.y > 0, vertical: end.y > 18,
    });
  });
  return out;
}
/** Blockers near the man a screen goes to, the closer the better, in yards after the catch. */
function escortOf(plan: PlayPlan): number {
  const man = plan.players[plan.reads[0]];
  if (!man) return 0;
  return plan.players.slice(7).reduce((n, p) => { const d = Math.sqrt((p.at.x - man.at.x) ** 2 + (p.at.y - man.at.y) ** 2); return p !== man && p.job.do === "block" ? n + Math.max(0, 1 - d / 18) * 0.5 : n; }, -0.3);
}
/** What the look does for a run: men split wide empty the box, tight ones fill it, and motion makes somebody hesitate. */
function lookOf(plan: PlayPlan | null): { box: number; mean: number } {
  if (!plan) return { box: 0, mean: 0 };
  let [wide, off, motion] = [0, 0, 0];
  for (let i = 7; i <= 10; i++) { const m = plan.players[i]; wide += Math.min(16, Math.abs(m.at.x)); off += m.at.y < -1 ? 1 : 0; if (m.motion) motion = 1; }
  const pulled = plan.players.slice(7).some((m) => m.job.do === "block" && (m.job.style === "pull" || (m.role === "WR" && m.job.style === "run")));
  return { box: (42 - wide) * 0.012, mean: 0.18 * motion + (pulled ? 0.12 : 0) + off * 0.02 };
}
/** Every route of the concept on the field, x across from the ball, y downfield. Matches the order the animation uses. */
function routesOf(off: OffCall): Runner[] {
  const drawn = drawnOf(off);
  if (drawn && drawn.passer !== null) return drawnRoutes(drawn);
  const names = CONCEPTS[off.concept] ?? CONCEPTS[LIKE[off.type] ?? "Curl-Flat"];
  const wr = WR_COUNT[off.personnel];
  const te = Number(off.personnel[1]);
  const screenBack = off.concept === "RB Screen";
  const out: Runner[] = [];
  const wrX = [-22, 22, 9, -9];
  for (let n = 0; n < 5; n++) {
    let route: RouteName;
    let x0: number;
    if (n === 4) { route = screenBack ? "screen" : off.type === "screen" ? "block" : "flat"; x0 = off.formation === "Empty" ? -6 : 1; }
    else {
      route = names[Math.min(n, names.length - 1)];
      if (screenBack && route === "screen") route = "block";
      x0 = n < wr ? wrX[n] : n < wr + te ? (n - wr === 0 ? 5 : -5) : 2;
    }
    if (route === "block" || (off.type === "screen" && route !== "screen" && route !== "bubble")) continue; // decoys are never thrown to
    const pts = ROUTES[route];
    const end = pts[pts.length - 1];
    const prev = pts[pts.length - 2];
    const depth = throwDepth(end[0]);
    const inside = end[1] * Math.min(1, end[0] > 0 ? Math.max(0.6, depth / end[0]) : 1);
    out.push({
      slot: n, route, x0, x: x0 - (x0 < 0 ? -1 : 1) * inside, y: depth, depth,
      cross: Math.max(0, inside), out: Math.max(0, -inside), settle: end[0] < prev[0] && end[0] > 0, vertical: end[0] > 18,
    });
  }
  return out;
}

interface Zone { x: number; y: number; who: number; deep: boolean }
/** Where each coverage puts its zone defenders, and which player stands there in this package. */
function zonesOf(def: DefCallFull): Zone[] {
  const lb = LB_COUNT[def.pkg];
  const cb1 = 4 + lb;
  const cb2 = cb1 + 1;
  const free: number[] = []; // underneath defenders besides the corners and safeties, inside out
  for (let i = 0; i < lb; i++) free.push(4 + i);
  for (let i = cb2 + 1; i < FS; i++) free.push(i);
  const blitz = def.call === "Blitz";
  if (def.shell === "Cover 2") {
    const z: Zone[] = [{ x: -12, y: 20, who: FS, deep: true }, { x: 12, y: 20, who: SS, deep: true }, { x: -18, y: 6, who: cb1, deep: false }, { x: 18, y: 6, who: cb2, deep: false }, { x: -8, y: 9, who: free[1] ?? 4, deep: false }, { x: 8, y: 9, who: free[2] ?? 4, deep: false }];
    if (!blitz) z.push({ x: 0, y: 11, who: free[0], deep: false });
    return z;
  }
  const z: Zone[] = [{ x: -17, y: 18, who: cb1, deep: true }, { x: 0, y: 21, who: FS, deep: true }, { x: 17, y: 18, who: cb2, deep: true }, { x: 14, y: 7, who: SS, deep: false }, { x: -14, y: 7, who: free[2] ?? 4, deep: false }, { x: -4, y: 9, who: free[0], deep: false }];
  if (!blitz) z.push({ x: 5, y: 9, who: free[1] ?? 4, deep: false });
  if (def.call === "Run D") for (const q of z) if (!q.deep) q.y -= 1.5;
  return z;
}

/** Who has each receiver man to man: corners on the first receivers, then nickel backs, the strong safety and linebackers. */
function manOn(off: OffCall, def: DefCallFull): number[] {
  const wr = WR_COUNT[off.personnel];
  const lb = LB_COUNT[def.pkg];
  const corners: number[] = [];
  for (let i = 4 + lb; i < FS; i++) corners.push(i);
  const rest = [SS, ...Array.from({ length: lb }, (_, i) => 4 + lb - 1 - i)];
  const out: number[] = [];
  for (let n = 0; n < 4; n++) out.push((n < wr ? corners.shift() ?? rest.shift() : rest.shift() ?? corners.shift()) ?? 4);
  out.push(rest.pop() ?? corners.shift() ?? 4);
  return out;
}

/** Defenders near the line: the front, linebackers, and the safety who walks up. */
export function boxCount(def: DefCallFull): number {
  let n = 4 + LB_COUNT[def.pkg];
  if (def.pkg === "Goal Line") n += 1.5;
  if (def.call === "Run D") n += 1;
  if (def.shell !== "Cover 2") n += 0.35;
  if (def.shell === "Man Blitz") n += 0.5;
  return n;
}

function fitOf(c: Coef, concept: string, shell: string): Fitted {
  const a = c.fit.all;
  const b = c.fit.concept[concept];
  const d = c.fit.cell[`${concept}|${shell}`];
  const out = noFit();
  for (const k of FIT_KEYS) out[k] = a[k] + (b?.[k] ?? 0) + (d?.[k] ?? 0);
  return out;
}

function buildGeo(off: OffCall, def: DefCallFull, c: Coef): Geo {
  const fit = fitOf(c, off.concept, def.shell);
  const te = Number(off.personnel[1]);
  const fb = off.personnel[0] === "2" ? 1 : 0;
  if (off.type === "run") {
    const r = c.run;
    const k = r.concept[off.concept] ?? r.concept["Inside Zone"];
    const call = r.call[def.call];
    const gap = r.gap[off.gap ?? "A"] ?? r.gap.A;
    const n = c.named;
    const front = def.front ? n.front[def.front] : undefined;
    const qb = QB_RUNS.includes(off.concept);
    const look = lookOf(drawnOf(off));
    const extra = look.box + boxCount(def) + (front?.box ?? 0) + (def.blitz === "run" ? 0.5 : 0) + (def.spy ? n.spy.box : 0) - (5 + te + fb * 0.85) - 1; // one more defender than blockers is normal
    const zone = isMan(def) ? 0 : k.zone;
    const sneak = PUSHES.has(off.concept);
    const w = sneak ? 0.3 : 1; // a sneak is over before most of this matters
    const outsideRun = off.gap === "C" || off.gap === "D";
    // Where the front, pressure and stunt leave the lanes, and what the coverage gives a runner.
    const lane = outsideRun ? "outside" : "inside";
    const named = (front?.[lane] ?? 0) + (def.blitz ? n.blitz[def.blitz][lane] : 0) + (def.stunt ? n.stunt[def.stunt][lane] : 0)
      + (def.cover ? n.cover[def.cover].run : 0) + (def.spy && qb ? n.spy.qbRun : 0) + (def.press && outsideRun ? -0.08 : def.press ? 0.04 : 0);
    return {
      kind: "run", sneak, qb,
      mean: look.mean + k.mean + w * (r.box * extra + call.mean + r.shell[def.shell] + gap.mean + r.formation[off.formation] + zone + (def.call === "Blitz" ? k.blitz : 0) + (def.pkg === "Dime" ? k.light : 0) + (def.pkg === "Goal Line" ? r.goalLine[off.gap ?? "A"] : 0)) + fit.yards + w * named,
      oddMean: w * (r.odd[off.gap ?? "A"] ?? 0),
      sd: Math.max(0.8, k.sd + w * (call.sd + gap.sd + r.boxSd * extra)),
      loss: clamp(k.loss + w * (call.loss + gap.loss + r.boxLoss * extra), 0.01, 0.3),
      breakaway: Math.max(0.001, k.breakaway + w * (call.breakaway + r.boxBreak * extra)),
      out: gap.out, speed: k.speed, power: k.power, fit,
    };
  }
  const o = c.open;
  const man = isMan(def);
  const screen = off.type === "screen";
  const blitz = def.call === "Blitz";
  const pa = off.type === "playaction";
  const runners = routesOf(off);
  const zones = man ? [] : zonesOf(def);
  const on = manOn(off, def);
  const plan = drawnOf(off);
  const nearest = runners.map((r) => {
    let best = 0;
    let d = 1e9;
    zones.forEach((z, i) => {
      // A deep defender gives ground, so a route under him counts as further away than one behind him.
      const dy = r.y - z.y;
      const w = z.deep ? (dy < 0 ? 1.15 : 0.35) : dy > 0 ? 1 : 0.7;
      const q = Math.sqrt((r.x - z.x) * (r.x - z.x) + dy * dy * w * w);
      if (q < d) { d = q; best = i; }
    });
    return { zone: best, d };
  });
  const targets: TargetGeo[] = runners.map((r, i) => {
    let open: number;
    let cover: number;
    if (man) {
      cover = on[r.slot];
      open = o.man.base + (o.man.cross * r.cross) / 10 + (o.man.out * r.out) / 10 + (r.settle ? o.man.settle : 0) + (r.vertical ? o.man.vertical : 0) + (r.depth < 0 ? o.man.behind : 0);
      for (const q of runners) {
        // Two receivers whose paths swap sides close to the line get in each other's defenders' way.
        if (q !== r && q.depth < 9 && r.depth < 9 && r.depth > 0 && q.depth > 0 && (r.x0 - q.x0) * (r.x - q.x) < 0) open += o.rub;
      }
      if (def.shell === "Cover 1" && r.depth > 10) {
        const dx = r.x;
        const dy = r.y - 21;
        open -= o.help * Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy * 0.4) / o.helpReach);
      }
    } else {
      const z = nearest[i];
      cover = zones[z.zone].who;
      let load = 0;
      nearest.forEach((q, j) => { if (j !== i && q.zone === z.zone) load++; });
      open = o.zone.base + o.zone.yard * Math.min(o.zone.far, z.d) + o.zone.load * Math.min(2, load) + (r.settle ? o.zone.settle : 0) + (o.zone.cross * r.cross) / 10;
      if (blitz) open += o.blitzZone;
      if (def.pkg === "Dime" && !blitz && r.depth > 12) open += o.prevent;
    }
    if (def.call === "Run D") open += o.runD;
    const band = r.depth > 12 ? "deep" : "short";
    const n = c.named;
    open += (def.cover ? n.cover[def.cover][band] : 0) + (def.front ? n.front[def.front][band] : 0) + (def.blitz ? n.blitz[def.blitz][band] : 0) + (def.press && r.depth >= 0 ? n.press[band] : 0);
    if (pa) open += o.pa + o.paFormation[off.formation] + (def.call === "Run D" ? o.paRunD : 0);
    if (screen) open = 0;
    open += (c.design[off.concept] ?? (plan ? 0.04 : 0)) + (off.concept === "Fade" && off.type === "deep" ? 0.06 : 0);
    return { slot: r.slot, route: r.route, depth: r.depth, spread: r.depth < 0 ? 1.5 : r.depth < 6 ? 2.2 : 3, open, cross: Math.min(1, r.cross / 10), cover, man, nominal: r.slot === 4 ? 5 : (plan ? plan.reads.map((i) => i - 7) : READS[off.concept] ?? [0, 1, 2, 3]).indexOf(r.slot) };
  });
  // The concept's own clock: how long its first two routes need.
  const first = targets.filter((t) => t.slot < 4).slice(0, 2);
  const depth = first.length ? first.reduce((s, t) => s + Math.max(0, t.depth), 0) / first.length : 0;
  const own = c.own[off.concept];
  const time = (screen ? 1.7 : 1.75 + depth * 0.055 + (pa ? 0.35 : 0)) + (own?.time ?? 0);
  const p = c.pressure;
  const rushers = (!blitz ? 0 : def.shell === "Man Blitz" ? 2.1 : def.pkg === "Dime" ? 0.9 : 1.2) + rushShift(def, time + (def.press ? c.named.press.time : 0), c);
  const held = off.formation === "Empty" ? 0 : (te > 1 ? 1 : 0) + fb * 0.7; // extra men who can stay in
  const pressure = p.base + p.time * (time + (def.press ? c.named.press.time : 0) - 2.4) + p.rusher * rushers + p.blocker * held + p.formation[off.formation] + (off.formation === "Empty" ? p.empty : 0) + (off.concept === "Bootleg" ? p.boot : 0) + (def.call === "Run D" ? p.runD : 0) + (pa && blitz ? p.paBlitz : 0) + fit.pressure;
  return {
    kind: "pass", targets, time, pressure, man, screen, blitz, pa, prevent: def.cover ? def.cover === "Prevent" : def.pkg === "Dime" && def.call === "Zone", fit,
    yac: own?.yac ?? (plan && screen ? escortOf(plan) : 0), scrambleMul: def.spy ? c.named.spy.scramble : 1,
    catch: c.catch.base + fit.catch + (own?.catch ?? 0) + (screen ? c.catch.screen + (blitz ? c.catch.screenBlitz : 0) : 0),
    intMul: (screen ? 0.25 : 1) * (own?.int ?? 1) * (def.cover ? c.named.cover[def.cover].int : 1),
  };
}

let geoCache = new Map<string, Geo>();
let geoFor: Coef = COEF;
/** Fixed part of a call against a call. Call `forgetGeometry` after changing coefficients in place. */
export function geometry(off: OffCall, def: DefCallFull, c: Coef = COEF): Geo {
  if (c !== geoFor) { geoCache = new Map(); geoFor = c; }
  const key = `${off.concept}|${off.type}|${off.personnel}|${off.formation}|${off.gap ?? ""}|${def.pkg}|${def.call}|${def.shell}|${def.front ?? ""}|${def.cover ?? ""}|${def.blitz ?? ""}|${def.stunt ?? ""}|${def.spy ? 1 : ""}${def.press ? "p" : ""}|${drawnOf(off)?.id ?? ""}`;
  let g = geoCache.get(key);
  if (!g) { if (geoCache.size > 20000) geoCache.clear(); geoCache.set(key, (g = buildGeo(off, def, c))); }
  return g;
}
export const forgetGeometry = () => geoCache.clear();

// ---------------------------------------------------------------------------
// Expectations

export interface Target {
  /** Index into the offense's eleven, and of the defender who has him. */
  player: number;
  cover: number;
  route: RouteName;
  depth: number;
  spread: number;
  open: number;
  /** Chance the ball goes his way, given a throw. */
  weight: number;
  /** Chance that he is thrown to once the quarterback looks at him. Targets are listed in reading order. */
  take: number;
  /** Completion and interception chances, thrown without pressure. */
  catchP: number;
  intP: number;
  yac: number; // mean
  breakaway: number;
}
export interface RunExpectation { mean: number; sd: number; breakaway: number; lossP: number; fumbleP: number; outP: number }
export interface Expected {
  kind: "pass" | "run";
  /** Per dropback. Sacks and scrambles are already multiplied by the chance of pressure. */
  pressure: number;
  sackP: number;
  scrambleP: number;
  targets: Target[];
  /** Over all targets and both clean and pressured throws. */
  catchP: number;
  intP: number;
  air: number;
  yac: number;
  run: RunExpectation | null;
  /** Average yards, all outcomes counted. */
  yards: number;
}

/** Reused by `solve`, so tables of thousands of calls make no garbage. */
export interface Scratch {
  n: number;
  pressure: number; sackP: number; scrambleP: number;
  geo: TargetGeo[]; order: number[];
  open: number[]; weight: number[]; take: number[]; catchP: number[]; intP: number[]; yac: number[]; breakaway: number[];
  mean: number; sd: number; breakP: number; lossP: number; fumbleP: number; outP: number;
}
export const scratch = (): Scratch => ({ n: 0, pressure: 0, sackP: 0, scrambleP: 0, geo: [], order: [0, 0, 0, 0, 0], open: [0, 0, 0, 0, 0], weight: [0, 0, 0, 0, 0], take: [0, 0, 0, 0, 0], catchP: [0, 0, 0, 0, 0], intP: [0, 0, 0, 0, 0], yac: [0, 0, 0, 0, 0], breakaway: [0, 0, 0, 0, 0], mean: 0, sd: 0, breakP: 0, lossP: 0, fumbleP: 0, outP: 0 });

/** Logit cost of throwing under pressure, turned into a completion chance. */
export const pressuredCatch = (p: number, c: Coef = COEF): number => { const o = (p / (1 - p)) * PRESS(c); return o / (1 + o); };
let pressKey = NaN;
let pressVal = 1;
const PRESS = (c: Coef) => { if (pressKey !== c.catch.pressured) { pressKey = c.catch.pressured; const q = logistic(pressKey); pressVal = q / (1 - q); } return pressVal; };

/** The arithmetic behind `expected`, into a reused object. */
export function solve(g: Geo, m: Matchup, x: ModelCtx, s: Scratch, c: Coef = COEF): void {
  const o = m.off;
  const d = m.def;
  const w = c.weather[x.weather ?? "Clear"];
  const toGoal = x.toGoal ?? 60;
  const near = toGoal < 22 ? (22 - toGoal) / 22 : 0;
  const seen = x.seen ?? 0;
  if (g.kind === "run") {
    const r = c.run;
    const runner = g.sneak ? (o.qb.str + o.qb.agi) / 2 + 14 : g.qb ? (o.qb.spd + o.qb.agi) / 2 + 18 : o.runner.overall;
    const k = g.sneak ? 0.35 : 1;
    const edge = (o.run - d.stop) * r.line + (runner - d.backers) * r.runner;
    s.n = 0;
    s.mean = g.mean + r.lift + (d.base === "3-4" ? g.oddMean : 0) + k * edge + g.speed * (o.runner.spd - 85) + g.power * (o.runner.str - 70) + w.run + r.redZone * near * k + (x.mustGain && x.mustGain <= 2 ? r.short * k : 0) + r.seen * seen * k;
    s.sd = g.sd;
    s.lossP = clamp(g.loss - 0.004 * edge + 0.03 * seen, 0.005, 0.35);
    s.breakP = Math.max(0.0005, g.breakaway + (g.sneak ? 0 : (o.runner.spd - 85) * 0.0012) - 0.012 * seen);
    s.fumbleP = r.fumble * (1 + (60 - (g.sneak ? o.qb.str : o.runner.str)) / 120) * w.fumble;
    s.outP = g.out;
    s.pressure = s.sackP = s.scrambleP = 0;
    return;
  }
  const oc = c.open;
  const cc = c.catch;
  const q = o.qb;
  const list = g.targets;
  const n = list.length;
  s.n = n;
  const shared = near * oc.redZone + seen * oc.seen + (g.pa && x.runThreat ? oc.paThreat * x.runThreat : 0);
  const need = x.mustGain ?? 0;
  const long = need >= oc.sticksFrom && !g.screen;
  const crowd = need > 0 && need < oc.sticksFrom && !g.screen;
  let best = -9;
  for (let i = 0; i < n; i++) {
    const t = list[i];
    const r = o.recv[t.slot] ?? o.recv[o.recv.length - 1];
    const open = t.open + (g.screen ? seen * oc.seen : shared * (t.depth > 14 ? 1.4 : 1)) + (long && t.depth >= need - 2.5 ? oc.sticks : 0) + (crowd && t.depth < 8 ? oc.crowd : 0) + (r.score - (t.man ? d.man[t.cover] : d.zone[t.cover]) - 4) / oc.rating;
    s.open[i] = open;
    if (open > best) best = open;
    s.order[i] = i;
  }
  // Every route is a real option. The concept's nominal order is only a mild bias.
  const p = c.pressure;
  const pr = clamp(g.pressure + (long && need >= 6 ? p.passDown : 0) + p.rating * (d.rush - o.pass) + p.awareness * (q.awr - 78), p.min, p.max);
  s.pressure = pr;
  const baseLogit = g.catch + w.catch + (x.clutch ? cc.clutch * (q.clutch - 50) : 0);
  const qbOptions: QuarterbackOption[] = [];
  for (let i = 0; i < n; i++) {
    const t = list[i];
    const r = o.recv[t.slot] ?? o.recv[o.recv.length - 1];
    const open = s.open[i];
    const depth = t.depth;
    const deep = depth > cc.deepFrom ? depth - cc.deepFrom : 0;
    const acc = depth >= 15 ? q.deep : depth >= 7 ? q.medium : q.short;
    const drop = depth > 0 ? depth : 0;
    const p = logistic(baseLogit + cc.depth * drop + cc.deep * deep + cc.open * open + cc.acc * (acc - 82) + cc.hands * (r.hands - 80) + (deep > 0 ? w.deep : 0));
    s.catchP[i] = p > 0.95 ? 0.95 : p < 0.05 ? 0.05 : p;
    let ip = c.int.base * (1 + c.int.depth * drop) * Math.max(0.25, 1 + c.int.open * open) * Math.max(0.3, 1 + (75 - q.awr) / c.int.awareness) * (1 + (d.hands[t.cover] - 50) / c.int.hands) * g.intMul * (1 + g.fit.int);
    if (x.desperate) ip *= c.int.desperate;
    s.intP[i] = ip > 0.3 ? 0.3 : ip;
    const y = c.yac;
    const yac = g.screen ? y.screen + (t.slot === 4 ? y.screenBack : 0) + (g.blitz ? y.screenBlitz : 0) - 3 * seen : y.base + y.open * open + y.cross * t.cross + y.deep * drop;
    s.yac[i] = Math.max(0.6, yac + g.yac + y.agility * (r.agi - 80) + y.tackle * (d.tak[t.cover] - 65) + g.fit.yac);
    s.breakaway[i] = (g.prevent ? oc.preventBreak : 1) * clamp(y.breakaway + y.breakSpeed * (r.spd - d.spd[t.cover]) * 0.5 + 0.006 * open, 0.002, 0.07);
    qbOptions.push({
      id: i,
      separation: open,
      lane: 1 - clamp(s.intP[i] * 4, 0, 1),
      catchChance: s.catchP[i],
      yardsAfterCatch: s.yac[i],
      depth,
      toGo: need,
      toGoal,
      receiver: r.score,
      defender: t.man ? d.man[t.cover] : d.zone[t.cover],
      arm: (q.short + q.medium + q.deep) / 300,
      moving: 0,
      pressure: pr,
      routeTiming: t.depth < 6 ? 0.7 : t.depth < 16 ? 0.45 : 0.25,
      sideline: Math.abs(t.slot === 0 ? 1 : t.slot === 1 ? 1 : 0),
      interception: s.intP[i],
      help: t.man ? Math.max(0, d.zone[t.cover] - d.man[t.cover]) / 100 : 0,
      readIndex: t.nominal < 0 ? n : t.nominal,
      screen: g.screen,
      trick: false,
      eligible: true,
    });
  }
  const qbContext: QuarterbackContext = {
    awareness: clamp(q.awr / 100, 0.35, 1),
    clock: x.desperate ? 90 : 300,
    score: x.clutch ? -1 : 1,
    fourth: false,
    sidelineBias: 0,
    focusNoise: 0.08,
  };
  const weights = quarterbackWeights(qbOptions, qbContext);
  const ranked = weights.slice().sort((a, b) => {
    const ai = qbOptions.find((x) => x.id === a.id)!;
    const bi = qbOptions.find((x) => x.id === b.id)!;
    return quarterbackScore(bi, qbContext) - quarterbackScore(ai, qbContext);
  });
  for (let j = 0; j < n; j++) s.order[j] = ranked[j]?.id ?? j;
  for (const w of weights) {
    s.weight[w.id] = w.weight;
    s.take[w.id] = w.weight;
  }
  const manScr = g.man ? c.scramble.man : 0;
  s.sackP = g.screen ? 0 : pr * clamp(c.sack.base + c.sack.awareness * (q.awr - 78) + c.sack.agility * (q.agi - 62) + c.sack.cover * best + g.fit.sack, 0.03, 0.6);
  s.scrambleP = g.screen ? 0 : pr * clamp(c.scramble.base + c.scramble.speed * (q.spd - 60) + manScr, 0.01, 0.5) * g.scrambleMul;
}

/** Mean of the extra yards a broken play adds. */
export const breakGain = (c: Coef, kind: "run" | "catch") => (kind === "run" ? 8 + c.run.breakYards : 8 + c.yac.breakYards);

/** What a call should produce against another call, for these players. */
export function expected(off: OffCall, def: DefCallFull, m: Matchup, ctx: ModelCtx = {}, c: Coef = COEF): Expected {
  const g = geometry(off, def, c);
  const s = scratch();
  solve(g, m, ctx, s, c);
  if (g.kind === "run") {
    const run: RunExpectation = { mean: s.mean, sd: s.sd, breakaway: s.breakP, lossP: s.lossP, fumbleP: s.fumbleP, outP: s.outP };
    return { kind: "run", pressure: 0, sackP: 0, scrambleP: 0, targets: [], catchP: 0, intP: 0, air: 0, yac: 0, run, yards: (1 - s.lossP) * s.mean - 2 * s.lossP + s.breakP * breakGain(c, "run") };
  }
  const targets: Target[] = [];
  let catchP = 0, intP = 0, air = 0, yac = 0, gain = 0;
  // Throws that get away under pressure, as a share of all throws.
  const thrown = 1 - s.sackP - s.scrambleP;
  const hot = thrown > 0 ? Math.max(0, s.pressure - s.sackP - s.scrambleP) / thrown : 0;
  for (let j = 0; j < s.n; j++) {
    const i = s.order[j];
    const t = g.targets[i];
    const cp = (1 - hot) * s.catchP[i] + hot * pressuredCatch(s.catchP[i], c);
    targets.push({ player: m.off.recv[t.slot]?.idx ?? 6, cover: t.cover, route: t.route, depth: t.depth, spread: t.spread, open: s.open[i], weight: s.weight[i], take: s.take[i], catchP: s.catchP[i], intP: s.intP[i], yac: s.yac[i], breakaway: s.breakaway[i] });
    const w = s.weight[i];
    catchP += w * cp;
    intP += w * s.intP[i] * (1 + hot * (c.int.pressured - 1));
    air += w * t.depth;
    yac += w * s.yac[i];
    gain += w * cp * (t.depth + s.yac[i] + s.breakaway[i] * breakGain(c, "catch"));
  }
  const scr = c.scramble.mean + c.scramble.meanSpeed * (m.off.qb.spd - 70);
  return { kind: "pass", pressure: s.pressure, sackP: s.sackP, scrambleP: s.scrambleP, targets, catchP, intP, air, yac, run: null, yards: thrown * gain - s.sackP * c.sack.mean + s.scrambleP * scr };
}
