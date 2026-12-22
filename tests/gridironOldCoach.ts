/**
 * The coordinators and game management as they were before sim/brain/coach.ts, kept word for word so tests can play the new
 * staff against them on the same engine.
 */
import { createGame, fgDistance, step, type GameState, type PlayRecord, type StepInput } from "../src/games/gridiron/gmEngine";
import { DEF_CATALOG, OFF_CATALOG, type DefPlayDef, type OffPlayDef } from "../src/games/gridiron/gmPlayCatalog";
import type { Situation } from "../src/games/gridiron/gmPlaybook";
import { mulberry32, type Rng } from "../src/games/gridiron/gmRandom";
import type { Coverage, DefCallFull, GamePlan, OffCall, OffScheme, Player, Team } from "../src/games/gridiron/gmTypes";

type OffCallEx = OffCall;
type DefCallEx = DefCallFull;

const SCHEME_PASS_BIAS: Record<OffScheme, number> = { "West Coast": 4, "Air Raid": 12, "Power Run": -10, Spread: 6, "Pro-Style": 0 };

function weightedPick<T>(r: Rng, items: readonly T[], weight: (t: T) => number): T {
  let total = 0;
  const ws = items.map((it) => {
    const w = Math.max(0, weight(it));
    total += w;
    return w;
  });
  if (total <= 0) return items[Math.floor(r() * items.length)];
  let roll = r() * total;
  for (let i = 0; i < items.length; i++) {
    roll -= ws[i];
    if (roll < 0) return items[i];
  }
  return items[items.length - 1];
}

/** How well a play suits an offensive scheme (1 = neutral). */
function schemeFit(p: OffPlayDef, scheme: OffScheme): number {
  const f = p.call.formation;
  const g = p.group;
  switch (scheme) {
    case "Power Run":
      return (g === "Gap Run" || g === "Inside Run" ? 1.6 : 1) * (f === "I-Form" || f === "Goal Line" ? 1.4 : 1) * (g === "Play Action" ? 1.5 : 1) * (g === "Deep Shots" ? 0.7 : 1);
    case "Air Raid":
      return (g === "Deep Shots" ? 1.7 : g === "Intermediate" ? 1.2 : 1) * (f === "Empty" ? 1.5 : f === "Shotgun" ? 1.2 : 1) * (f === "I-Form" ? 0.5 : 1);
    case "West Coast":
      return (g === "Quick Game" ? 1.5 : g === "Intermediate" ? 1.3 : g === "Screens" ? 1.3 : 1) * (g === "Deep Shots" ? 0.7 : 1);
    case "Spread":
      return (f === "Shotgun" || f === "Pistol" || f === "Empty" ? 1.5 : 1) * (g === "Draw" ? 1.3 : 1) * (f === "I-Form" ? 0.5 : 1);
    default:
      return (f === "Singleback" || f === "I-Form" ? 1.3 : 1) * (g === "Play Action" ? 1.4 : 1);
  }
}

/** The offensive coordinator's call. Deterministic for a given Rng. Never returns an invalid play. */
export function oldOffCall(r: Rng, s: Situation, plan: GamePlan, scheme: OffScheme): OffCallEx {
  const pool = [...OFF_CATALOG];
  const weather = s.weather;
  const bad = weather === "Rain" || weather === "Snow" || weather === "Wind";
  const overtime = s.quarter >= 5;
  const late = s.quarter >= 4 && s.clock < 300 && !overtime;
  const twoMin = (s.quarter === 2 || s.quarter === 4) && s.clock < 120;
  const shortNeed = s.dist <= 2;
  const redZone = s.ballOn >= 80;
  const backedUp = s.ballOn < 8;
  const goalLine = s.ballOn >= 97 && s.dist <= 2;

  let passPct = plan.passRatio + SCHEME_PASS_BIAS[scheme];
  if (s.down === 3 && s.dist >= 7) passPct = 88;
  else if (s.down === 3 && s.dist >= 4) passPct = 70;
  else if (s.dist <= 2 && s.down >= 3) passPct = 35;
  else if (s.down === 4 && s.dist <= 2) passPct = 30;
  else if (s.down === 4) passPct = Math.max(passPct, 75);
  else if (s.down === 2 && s.dist >= 8) passPct += 12;
  else if (s.down === 1 && s.dist >= 15) passPct += 8;
  if (late && s.scoreDiff < 0) passPct = 85;
  if (late && s.scoreDiff > 0) passPct = 22;
  if (late && s.scoreDiff > 8) passPct = 12;
  if (s.quarter === 2 && s.clock < 120) passPct += 20;
  if (twoMin && s.scoreDiff < 0 && !late) passPct = Math.max(passPct, 80);
  if (plan.tempo > 70 && twoMin && s.scoreDiff <= 0) passPct += 5;
  if (bad) passPct -= 8;
  if (redZone && !goalLine) passPct -= 4;
  if (backedUp) passPct -= 8;
  passPct = Math.min(95, Math.max(5, passPct));

  const fits = (p: OffPlayDef): number => {
    let w = schemeFit(p, scheme);
    const t = p.call.type;
    const heavy = p.call.formation === "Goal Line";
    if (heavy && s.ballOn < 88) return 0.01;
    if (heavy && !(shortNeed || s.ballOn >= 95)) w *= 0.3;
    if (p.call.personnel === "22" && !(shortNeed || redZone)) w *= 0.4;
    if (shortNeed || (s.down === 4 && s.dist <= 3)) w *= p.tags.includes("short-yardage") ? 3 : 0.5;
    if (redZone) w *= p.tags.includes("red-zone") ? 2 : 0.3;
    if (twoMin && s.scoreDiff < 0 && t !== "run") w *= p.tags.includes("two-minute") ? 2.5 : 0.3;
    if (s.dist >= 8 && s.down >= 2) {
      w *= p.tags.includes("long-yardage") ? 2.2 : 0.4;
      if (p.call.concept === "Draw") w *= 0.5;
    }
    if (backedUp && (t === "deep" || t === "screen" || p.call.concept === "Deep Shot")) w *= 0.3;
    if (late && s.scoreDiff > 0 && t === "run") w *= p.group === "Inside Run" || p.group === "Gap Run" ? 1.4 : 0.8;
    if (bad && (t === "deep" || p.call.concept === "Deep Shot")) w *= 0.5;
    return w;
  };
  const choose = (cands: OffPlayDef[], side: -1 | 1): OffCallEx => {
    const list = cands.length ? cands : pool;
    const p = weightedPick(r, list, fits);
    return { ...p.call, side: p.call.side ?? side };
  };

  if (goalLine) {
    const gl = pool.filter((p) => p.tags.includes("goal-line"));
    const wGl = (p: OffPlayDef) => (p.call.concept === "Sneak" ? 3 : p.call.concept === "Dive" ? 2.5 : p.call.type === "run" ? 2 : 0.8 * (passPct > 50 ? 1.5 : 1));
    const p = weightedPick(r, gl.length ? gl : pool, wGl);
    return { ...p.call, side: p.call.side ?? (r() < 0.5 ? -1 : 1) };
  }

  const isPass = r() * 100 < passPct;
  const side: -1 | 1 = r() < 0.5 ? -1 : 1;
  if (!isPass) return choose(pool.filter((p) => p.call.type === "run" && p.call.concept !== "Sneak"), side);

  const longNeed = s.dist >= 12 || (late && s.scoreDiff < -3);
  const roll = r();
  let type: OffPlayDef["call"]["type"];
  if (longNeed) type = roll < 0.35 ? "deep" : roll < 0.8 ? "medium" : "short";
  else if (twoMin && s.scoreDiff < 0) type = roll < 0.55 ? "short" : roll < 0.9 ? "medium" : "deep";
  else if (shortNeed) type = roll < 0.55 ? "short" : roll < 0.8 ? "playaction" : "medium";
  else if (s.down === 1 && roll < 0.18) type = "playaction";
  else if (roll < 0.09) type = "screen";
  else if (roll < (scheme === "Air Raid" ? 0.3 : 0.22)) type = "deep";
  else if (roll < 0.62) type = "short";
  else type = "medium";
  if (s.ballOn > 80 && type === "deep") type = s.ballOn > 90 ? "short" : "medium";
  if (bad && type === "deep" && roll < 0.5) type = "medium";
  let cands = pool.filter((p) => p.call.type === type);
  if (!cands.length) cands = pool.filter((p) => p.call.type !== "run");
  return choose(cands, side);
}

/** The defensive coordinator's call. Deterministic for a given Rng. Never returns an invalid call. */
export function oldDefCall(r: Rng, s: Situation, plan: GamePlan, coverage: Coverage): DefCallEx {
  const pool: DefPlayDef[] = [...DEF_CATALOG];
  const blitz = plan.blitz / 100;
  const goalLine = s.ballOn >= 96;
  const redZone = s.ballOn >= 88;
  const shortNeed = s.dist <= 2;
  const longNeed = s.dist >= 8;
  const thirdLong = s.down === 3 && s.dist >= 7;
  const lateLead = s.quarter >= 4 && s.quarter < 5 && s.clock < 180 && s.scoreDiff < 0 && s.scoreDiff >= -16; // offense trailing
  const prevent = lateLead && s.dist > 5 && (s.clock < 120 || s.ballOn < 55);
  const halfEnd = s.quarter === 2 && s.clock < 30 && s.ballOn < 60;
  const clockBurn = s.quarter >= 4 && s.quarter < 5 && s.clock < 300 && s.scoreDiff > 0; // offense leading, will run
  const oppPass = 50;

  const w = (p: DefPlayDef): number => {
    const c = p.call;
    let x = 1;
    const gl = c.pkg === "Goal Line";
    const dime = c.pkg === "Dime";
    const zoneDime = dime && c.call === "Zone";
    if (c.shell === coverage) x *= 2.2;
    if (coverage === "Man Blitz" && c.call === "Blitz") x *= 1.8;
    if (c.call === "Blitz") {
      x *= 0.15 + blitz * 2.2;
      if (s.down === 3) x *= 1.5;
      if (s.down === 1) x *= 0.6;
      if (c.shell === "Man Blitz" && blitz < 0.6) x *= 0.5;
    }
    if (c.call === "Run D") x *= s.down === 1 && s.dist >= 10 ? 0.9 : 0.5 + (oppPass < 45 ? 0.8 : 0);
    if (oppPass >= 60 && (c.pkg === "Nickel" || dime)) x *= 1.3;
    if (oppPass <= 40 && c.call === "Run D") x *= 1.4;
    if (gl) x *= goalLine ? 30 : 0.05;
    if (shortNeed) {
      x *= c.call === "Run D" ? 9 : dime ? 0.1 : 0.6;
      if (s.down >= 3 && c.call === "Blitz") x *= 1.2;
    }
    if (redZone && !goalLine) {
      if (dime) x *= 0.3;
      if (c.call === "Man" || c.call === "Blitz") x *= 1.3;
    }
    if (longNeed && s.down >= 2) {
      x *= c.call === "Run D" ? 0.15 : c.pkg === "Nickel" || dime ? 2 : 1;
    }
    if (thirdLong) x *= dime ? 2.5 : c.pkg === "Nickel" ? 1.3 : 0.7;
    if (prevent) x *= zoneDime ? 14 : dime ? 2 : 0.4;
    if (halfEnd) x *= zoneDime ? 5 : 0.7;
    if (clockBurn && c.call === "Run D") x *= 2.2;
    if (s.ballOn < 10 && c.call === "Blitz") x *= 1.3;
    return x;
  };
  const p = weightedPick(r, pool, w);
  return { ...p.call };
}

// ---------------------------------------------------------------------------
// Game management as it was in gmEngine

const other = (s: 0 | 1): 0 | 1 => (s === 0 ? 1 : 0);
const teamOf = (g: GameState, s: 0 | 1) => (s === 0 ? g.home : g.away);
const oldSituation = (g: GameState): Situation => ({ down: g.down, dist: g.dist, ballOn: g.ballOn, quarter: g.quarter, clock: g.clock, scoreDiff: g.score[g.poss] - g.score[other(g.poss)] });

function oldFourth(g: GameState, r: Rng): "go" | "punt" | "fg" {
  const t = teamOf(g, g.poss);
  const k = (t.depth.K ?? []).map((id) => g.players[id]).find((p) => p && !p.injury && !g.out.includes(p.id));
  const dist = fgDistance(g.ballOn);
  const range = 50 + ((k?.attrs.kpw ?? 70) - 70) / 4 - (g.weather === "Wind" ? 4 : g.weather === "Snow" ? 3 : 0);
  const diff = g.score[g.poss] - g.score[other(g.poss)];
  const secsLeft = g.quarter >= 4 ? g.clock : 900 * (4 - g.quarter) + g.clock;
  const agg = t.plan.aggression / 100;
  if (g.quarter >= 4 && diff < 0 && secsLeft < 300) {
    if (diff >= -3 && dist <= range) return g.dist > 3 || secsLeft < 15 ? "fg" : "go";
    return "go";
  }
  if (g.quarter >= 4 && diff > 0 && dist <= range) return "fg";
  if (g.dist <= 1 && g.ballOn >= 40 && r() < 0.35 + agg * 0.5) return "go";
  if (g.dist <= 3 && g.ballOn >= 55 && g.ballOn < 66 && r() < agg * 0.6) return "go";
  if (dist <= range) return "fg";
  if (g.ballOn >= 62 && g.dist <= 4 && r() < 0.3 + agg * 0.4) return "go";
  return "punt";
}

function oldPat(g: GameState): "kick" | "two" {
  const t = teamOf(g, g.poss);
  if (t.plan.twoPoint === "Always") return "two";
  if (t.plan.twoPoint === "Never") return "kick";
  const diff = g.score[g.poss] - g.score[other(g.poss)];
  return g.quarter >= 4 && g.clock < 600 && [-2, -5, -10, 1, 5, -13].includes(diff) ? "two" : "kick";
}

function oldTimeout(g: GameState, me: 0 | 1): boolean {
  if (!g.running || g.timeouts[me] <= 0) return false;
  if (!((g.quarter === 4 || g.quarter === 2) && g.clock <= 150)) return false;
  const off = g.poss;
  const diffOff = g.score[off] - g.score[other(off)];
  if (me !== off) return g.quarter === 4 && diffOff >= 0 && diffOff <= 16;
  return (diffOff <= 0 && g.clock <= 60) || (g.quarter === 2 && g.ballOn >= 50 && g.clock <= 40);
}

function oldOnside(g: GameState): boolean {
  const diff = g.score[g.poss] - g.score[other(g.poss)];
  return g.quarter >= 4 && diff < 0 && diff >= -16 && g.clock < 150 && !g.safetyKick;
}

/** What the old staff would answer for its side on this step. The other side is left to the engine. */
export function oldStaffInput(g: GameState, me: 0 | 1, r: Rng): StepInput {
  const input: StepInput = {};
  if (g.review) return g.review.team === me ? { challenge: g.challenges[me] > 0 && g.timeouts[me] > 0 && r() < 0.7 } : input;
  if (g.phase === "kickoff") return g.poss === me ? { onside: oldOnside(g) } : input;
  if (g.phase === "pat") return g.poss === me ? { pat: oldPat(g) } : input;
  if (oldTimeout(g, me)) input.timeout = me;
  const t = teamOf(g, me);
  if (g.poss === me) {
    if (g.down === 4) input.fourth = oldFourth(g, r);
    input.off = oldOffCall(r, oldSituation(g), t.plan, t.offScheme);
  } else input.def = oldDefCall(r, oldSituation(g), t.plan, t.coverage);
  return input;
}

/** The same roster twice, so only the calls differ. */
export function mirror(team: Team, players: Record<number, Player>): { home: Team; away: Team; players: Record<number, Player> } {
  const shift = 1_000_000;
  const copy: Team = { ...team, id: team.id + 500, name: `${team.name} II`, depth: Object.fromEntries(Object.entries(team.depth).map(([k, ids]) => [k, (ids as number[]).map((id) => id + shift)])) };
  const all: Record<number, Player> = {};
  for (const p of Object.values(players)) if (p.teamId === team.id) {
    all[p.id] = p;
    all[p.id + shift] = { ...p, id: p.id + shift, teamId: copy.id };
  }
  return { home: team, away: copy, players: all };
}

/** One game with the old staff on one side. Returns the new staff's margin. */
export function versusOld(team: Team, players: Record<number, Player>, seed: number, oldSide: 0 | 1, watch?: (g: GameState, rec: PlayRecord | null) => void): number {
  const g = createGame({ ...mirror(team, players), seed, neutral: true });
  g.userTeam = oldSide; // the engine leaves this side's timeouts to us
  const r = mulberry32(seed ^ 0x51ed27);
  let guard = 0;
  while (g.phase !== "final" && guard++ < 2500) {
    const rec = step(g, oldStaffInput(g, oldSide, r));
    watch?.(g, rec);
  }
  return g.score[other(oldSide)] - g.score[oldSide];
}
