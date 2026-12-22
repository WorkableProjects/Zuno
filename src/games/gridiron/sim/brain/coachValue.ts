/**
 * What a situation is worth, in points and in win probability. Both come from one small model of a drive: from any first
 * down, how often the offense earns another one, how far that takes it, and what fourth down offers when it does not.
 * Solving that backwards from the final whistle gives a table for every score, clock and field position. It is solved once,
 * the first time a coach needs it (about 20 ms).
 */
import { clamp } from "../math";
import { logistic } from "../fast/fastmath";

/** Measured from games played with the fast model. Retune with it. */
export const DRIVE = {
  /** Chance of a new first down (or a score) before fourth down, by down, at these distances. The last row is fourth down itself. */
  dist: [1, 2, 3, 5, 7, 10, 15, 20, 30],
  conv: [
    [0.95, 0.93, 0.91, 0.87, 0.8, 0.715, 0.6, 0.48, 0.2],
    [0.88, 0.85, 0.81, 0.72, 0.64, 0.525, 0.42, 0.31, 0.16],
    [0.74, 0.66, 0.6, 0.42, 0.31, 0.22, 0.16, 0.1, 0.05],
    [0.74, 0.66, 0.58, 0.45, 0.37, 0.24, 0.15, 0.09, 0.03],
  ],
  /** Goal to go: there is no long gain to bail a series out. */
  goalToGo: 0.94,
  /** Yards gained by a series that earns a first down: size and share. */
  gains: [[12, 0.5], [20, 0.32], [38, 0.18]] as ReadonlyArray<readonly [number, number]>,
  turnover: 0.04,
  /** Seconds a series takes when it works and when it does not. */
  normal: [70, 90], hurry: [30, 40], slow: [90, 110],
  kickoff: 30, // where a drive starts after a kickoff
  tryPoints: 0.95,
  twoPoint: 0.47,
};

const X = [1, 5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99];
const NX = X.length;
const LEAD = 28;
const xi = new Uint8Array(101);
const xf = new Float64Array(101);
for (let x = 0; x <= 100; x++) {
  const v = clamp(x, X[0], X[NX - 1]);
  let i = 0;
  while (i < NX - 2 && v >= X[i + 1]) i++;
  xi[x] = i;
  xf[x] = (v - X[i]) / (X[i + 1] - X[i]);
}
/** Clock rows: every 10 seconds for the last ten minutes, then every 30. */
const FINE = 60;
const ROWS = FINE + 100 + 1;
const rowTime = (r: number) => (r <= FINE ? r * 10 : 600 + (r - FINE) * 30);
const rowFloor = (t: number) => (t <= 0 ? 0 : t <= 600 ? Math.floor(t / 10) : Math.min(ROWS - 1, FINE + Math.floor((t - 600) / 30)));

export function convert(down: number, dist: number, ballOn: number): number {
  const row = DRIVE.conv[clamp(down, 1, 4) - 1];
  const k = DRIVE.dist;
  const d = clamp(dist, 1, 30);
  let i = 0;
  while (i < k.length - 2 && d > k[i + 1]) i++;
  const p = row[i] + ((row[i + 1] - row[i]) * (d - k[i])) / (k[i + 1] - k[i]);
  return ballOn + dist >= 100 ? p * DRIVE.goalToGo : p;
}

/** Chance of a field goal from here. `mid` is the distance the kicker makes half the time. */
export const fieldGoal = (ballOn: number, mid = 59): number => (ballOn < 40 ? 0 : logistic((mid - (117 - ballOn)) / 4.6));
/** Where the other team starts after a punt, from its own goal. */
export const puntTo = (ballOn: number): number => clamp(Math.round(ballOn < 50 ? 60 - ballOn : 17), 8, 65);

let win: Float64Array | null = null; // [lead + LEAD][row][x], the offense's win probability
let pts: Float64Array | null = null; // [row][x], net points until the half ends

const at = (table: Float64Array, base: number, x: number) => {
  const v = x < 1 ? 1 : x > 99 ? 99 : x;
  const i = base + xi[v];
  return table[i] + (table[i + 1] - table[i]) * xf[v];
};

function solveTables() {
  const NL = LEAD * 2 + 1;
  win = new Float64Array(NL * ROWS * NX);
  pts = new Float64Array(ROWS * NX);
  const w = win;
  const e = pts;
  for (let l = 0; l < NL; l++) for (let x = 0; x < NX; x++) w[(l * ROWS + 0) * NX + x] = l > LEAD ? 1 : l === LEAD ? 0.5 : 0;
  const conv = X.map((x) => convert(1, Math.min(10, 100 - x), x));
  const kick = X.map((x) => fieldGoal(Math.min(99, x + 3)));
  for (let r = 1; r < ROWS; r++) {
    const t = rowTime(r);
    const step = r <= FINE ? 10 : 30;
    const back = (s: number) => rowFloor(t - Math.max(step, Math.round(s / step) * step));
    // mode -1 is points; 0..NL-1 are scores
    for (let l = -1; l < NL; l++) {
      const points = l < 0;
      const lead = l - LEAD;
      const tempo = points ? (t <= 120 ? DRIVE.hurry : DRIVE.normal) : (lead < 0 && t <= 900) || (lead === 0 && t <= 120) ? DRIVE.hurry : lead > 0 && t <= 420 ? DRIVE.slow : DRIVE.normal;
      const rs = back(tempo[0]);
      const rf = back(tempo[1]);
      const rk = back(5);
      const hold = (row: number, dl: number, x: number) => (points ? dl + at(e, row * NX, x) : at(w, (clamp(l + dl, 0, NL - 1) * ROWS + row) * NX, x));
      const lose = (row: number, dl: number, x: number) => (points ? dl - at(e, row * NX, x) : 1 - at(w, (clamp(NL - 1 - l - dl, 0, NL - 1) * ROWS + row) * NX, x));
      const td = lose(rs, 7, DRIVE.kickoff);
      const fgNow = lose(rk, 3, DRIVE.kickoff);
      const fgLate = lose(rf, 3, DRIVE.kickoff);
      for (let k = 0; k < NX; k++) {
        const x = X[k];
        let good = 0;
        for (const [g, p] of DRIVE.gains) good += p * (x + g >= 100 ? td : hold(rs, 0, x + g));
        // Near the goal line a successful series is a touchdown.
        if (x >= 90) good = td;
        const spot = Math.min(99, x + 3);
        const opp = lose(rf, 0, 100 - spot);
        const punt = lose(rf, 0, puntTo(spot));
        const fg = kick[k] * fgLate + (1 - kick[k]) * lose(rf, 0, Math.max(20, 107 - spot));
        const go = 0.42 * (spot + 9 >= 100 ? td : hold(rf, 0, spot + 9)) + 0.58 * opp;
        const fail = Math.max(punt, fg, go);
        const c = conv[k] * (1 - DRIVE.turnover * 0.6);
        let v = c * good + DRIVE.turnover * lose(rf, 0, clamp(95 - x, 5, 90)) + (1 - c - DRIVE.turnover) * fail;
        const now = kick[k] * fgNow + (1 - kick[k]) * lose(rk, 0, Math.max(20, 107 - x));
        if (now > v) v = now;
        if (points) e[r * NX + k] = v;
        else w[(l * ROWS + r) * NX + k] = v;
      }
    }
  }
}

/** Everything about the moment that decides what a result is worth, from the offense's side. */
export interface Stage {
  /** "points" counts net points until the half ends; "win" is win probability. */
  mode: "points" | "win";
  lead: number;
  /** Seconds left: in the half for points, in the game for win probability. */
  secs: number;
  timeouts?: [offense: number, defense: number];
  /** Overtime once both teams have had the ball: any score ends it. */
  sudden?: boolean;
  /** The kicker's fifty-fifty distance. */
  fgMid?: number;
}

/** A trailing team's timeouts buy it clock; a leading team would rather have less of it. */
function clock(s: Stage, secs: number, offenseLead: number, off: number, def: number): number {
  if (s.mode === "points" || secs > 360 || !s.timeouts) return secs;
  if (offenseLead > 0) return secs + (def - 1.5) * 28 * Math.min(1, secs / 60);
  if (offenseLead < 0) return secs + (off - 1.5) * 9 * Math.min(1, secs / 60);
  return secs;
}
function read(s: Stage, lead: number, secs: number, x: number, off: number, def: number): number {
  if (!win) solveTables();
  const v = Math.round(x);
  if (s.mode === "points") {
    if (secs <= 0) return 0;
    const t = Math.min(1800, secs);
    const r = Math.min(ROWS - 2, rowFloor(t));
    const f = (t - rowTime(r)) / (rowTime(r + 1) - rowTime(r));
    return at(pts!, r * NX, v) * (1 - f) + at(pts!, (r + 1) * NX, v) * f;
  }
  if (secs <= 0) return lead > 0 ? 1 : lead < 0 ? 0 : 0.5;
  const t = clamp(clock(s, secs, lead, off, def), 1, 3600);
  const r = Math.min(ROWS - 2, rowFloor(t));
  const f = (t - rowTime(r)) / (rowTime(r + 1) - rowTime(r));
  const base = (clamp(lead, -LEAD, LEAD) + LEAD) * ROWS;
  return at(win!, (base + r) * NX, v) * (1 - f) + at(win!, (base + r + 1) * NX, v) * f;
}

/** Value to the offense of a first down at `x`, having added `gain` points, with `used` seconds gone. */
export function firstDown(s: Stage, x: number, gain = 0, used = 0): number {
  const v = read(s, s.lead + gain, s.secs - used, x, s.timeouts?.[0] ?? 2, s.timeouts?.[1] ?? 2);
  return s.mode === "points" ? gain + v : v;
}
/** Value to the offense when the other team has a first down at `x` from its own goal. */
export function theirBall(s: Stage, x: number, gain = 0, used = 0): number {
  const v = read(s, -(s.lead + gain), s.secs - used, x, s.timeouts?.[1] ?? 2, s.timeouts?.[0] ?? 2);
  return s.mode === "points" ? gain - v : 1 - v;
}
/** After a score by the offense. Points may be a touchdown with the try still to come. */
export function scored(s: Stage, points: number, used = 0): number {
  if (s.sudden && s.mode === "win") return 1;
  if (points === 6) return DRIVE.tryPoints * theirBall(s, DRIVE.kickoff, 7, used) + (1 - DRIVE.tryPoints) * theirBall(s, DRIVE.kickoff, 6, used);
  return theirBall(s, DRIVE.kickoff, points, used);
}
export function conceded(s: Stage, points: number, used = 0): number {
  if (s.sudden && s.mode === "win") return 0;
  return firstDown(s, DRIVE.kickoff, -points, used);
}

export interface FourthValues { go: number; fg: number; punt: number }
/** What each fourth-down choice is worth. `go` uses the league's conversion rate unless one is given. */
export function fourthValues(s: Stage, dist: number, x: number, used = 0, conv = convert(4, dist, x)): FourthValues {
  const to = x + dist + 3;
  const made = to >= 100 || x + dist >= 100 ? scored(s, 6, used + 6) : firstDown(s, to, 0, used + 25);
  const kick = fieldGoal(x, s.fgMid);
  return {
    go: conv * made + (1 - conv) * theirBall(s, 100 - x, 0, used + 6),
    fg: kick * scored(s, 3, used + 5) + (1 - kick) * theirBall(s, Math.max(20, 107 - x), 0, used + 5),
    punt: theirBall(s, puntTo(x), 0, used + 8),
  };
}

/** Value of any down and distance. */
export function stateValue(s: Stage, down: number, dist: number, x: number, used = 0): number {
  if (x >= 100) return scored(s, 6, used);
  if (x <= 0) return s.mode === "win" && s.sudden ? 0 : theirBall(s, 40, -2, used);
  if (down > 4) return theirBall(s, 100 - x, 0, used);
  if (down === 4) {
    const f = fourthValues(s, dist, x, used);
    return Math.max(f.go, f.fg, f.punt);
  }
  if (down === 1 && dist === 10) return firstDown(s, x, 0, used);
  const c = convert(down, dist, x);
  const late = s.mode === "win" ? s.secs < 420 : s.secs < 120;
  const per = late ? (s.lead > 0 && s.mode === "win" ? 34 : 14) : 27;
  const left = 4 - down;
  const to = x + dist + (dist > 5 ? 5 : 7);
  const made = to >= 100 ? 0.75 * scored(s, 6, used + per * left) + 0.25 * firstDown(s, 97, 0, used + per * left) : firstDown(s, to, 0, used + per * 0.7 * left);
  const at4 = clamp(x + (down === 1 ? 5 : down === 2 ? 3 : 1), 1, 99);
  const f = fourthValues(s, Math.max(1, dist - (at4 - x)), at4, used + per * left);
  return c * (x + dist >= 100 ? scored(s, 6, used + per * left) : made) + (1 - c) * Math.max(f.go, f.fg, f.punt);
}

/** Net points the offense can expect from here until the half ends. */
export const ep = (down: number, dist: number, ballOn: number, secsInHalf = 1800): number => stateValue({ mode: "points", lead: 0, secs: secsInHalf }, down, dist, ballOn);
/** The offense's chance to win from here. */
export const wp = (lead: number, secs: number, down: number, dist: number, ballOn: number, timeouts: [number, number] = [2, 2], opts: { sudden?: boolean; fgMid?: number } = {}): number =>
  stateValue({ mode: "win", lead, secs, timeouts, ...opts }, down, dist, ballOn);
