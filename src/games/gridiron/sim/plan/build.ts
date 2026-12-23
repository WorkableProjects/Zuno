/** Turns a play call from the catalogue into a full plan: where all eleven line up and what each one does. */
import { CONCEPTS, ROUTES, type RouteName } from "../../gmRoutes";
import type { DefCallFull, OffCall } from "../../gmTypes";
import { namedDefense } from "./defense";
import type { DefJob, DefPlan, DefPlanPlayer, OffJob, OffRole, PlanIssue, PlanPlayer, PlayPlan, Pt } from "./types";

export const LINE_X = [-3.2, -1.6, 0, 1.6, 3.2];
const pt = (x: number, y: number): Pt => ({ x, y });
const SITS: RouteName[] = ["curl", "hitch"];

export function rolesFor(personnel: string): OffRole[] {
  const rb = Number(personnel[0]) || 1;
  const te = Number(personnel[1]) || 0;
  const wr = 5 - rb - te;
  return ["QB", "LT", "LG", "C", "RG", "RT", "RB", ...Array<OffRole>(wr).fill("WR"), ...Array<OffRole>(te).fill("TE"), ...(rb > 1 ? (["FB"] as OffRole[]) : [])];
}

/** Where everyone stands. `s` is the strong side: +1 right, -1 left. */
export function align(formation: string, personnel: string, s: -1 | 1): Pt[] {
  const roles = rolesFor(personnel);
  const gun = formation === "Shotgun" || formation === "Empty";
  const out: Pt[] = [];
  let wr = 0;
  let te = 0;
  const nTe = roles.filter((r) => r === "TE").length;
  roles.forEach((r, i) => {
    if (r === "QB") out.push(pt(0, gun ? -5 : formation === "Pistol" ? -4 : -1.15));
    else if (i <= 5) out.push(pt(LINE_X[i - 1], i === 3 ? -0.55 : -0.75));
    else if (r === "RB") out.push(formation === "Empty" ? pt(-s * 6.5, -1.6) : formation === "Shotgun" ? pt(-s * 1.7, -5.2) : formation === "Pistol" ? pt(0, -7) : formation === "I-Form" ? pt(0, -7.2) : formation === "Goal Line" ? pt(0, -5.4) : pt(0, -6.8));
    else if (r === "FB") out.push(pt(formation === "Goal Line" ? s * 0.9 : 0, formation === "Goal Line" ? -3.4 : -4.3));
    else if (r === "TE") {
      out.push(pt((te === 0 ? s : -s) * 4.9, -0.75));
      te++;
    } else {
      // Split end on the line away from the tight end; everyone else a step back.
      const goal = formation === "Goal Line";
      const end = nTe > 1 ? -1.7 : -0.75; // two tight ends already fill the line
      const spots = goal ? [pt(-s * 12, end), pt(s * 12, -1.7)] : [pt(-s * 15.5, end), pt(s * 15.5, nTe ? -1.7 : -0.75), pt(s * 8.5, -1.7), pt(-s * 8.5, -1.7)];
      out.push(spots[wr]);
      wr++;
    }
  });
  return out;
}

/** He carries a few yards through the cut, so he starts it early to be caught at the depth on the card. */
const breakAt = (g: number) => (g <= 2 ? g : g <= 6 ? 0.6 + g * 0.72 : 4.9 + (g - 6) * 0.64);
/** A library route from where he lines up. Points are absolute in the play's frame. */
export function routePts(name: RouteName, at: Pt, outside: -1 | 1): Pt[] {
  const side = Math.abs(at.x) > 2.5 ? (at.x > 0 ? 1 : -1) : outside;
  const back = at.y < -3;
  return ROUTES[name].slice(1).map(([g, inside]) => [breakAt(g), inside] as const).map(([f, inside]) => pt(at.x - side * inside, back ? Math.max(f, at.y + 1.5) : f));
}

const TIMING: Record<string, number> = { short: 1.2, medium: 2.05, deep: 2.65, screen: 1.35, playaction: 2.6 };
const GAP_X: Record<string, number> = { A: 0.85, B: 2.4, C: 4.3, D: 7.6 };

/** How soon a route opens up, for ordering reads. */
const DEPTH: Record<RouteName, number> = { slant: 6, go: 24, out: 9, curl: 11, post: 19, flat: 2, wheel: 20, dig: 13, corner: 17, drag: 4, bubble: -1, screen: -2, seam: 18, hitch: 5, block: 99 };
const WANT: Record<string, number> = { short: 5.5, medium: 12.5, deep: 21, playaction: 15, screen: -2 };

export function buildPlan(call: OffCall & { playId?: string; label?: string; plan?: PlayPlan }, drawn?: Array<Pt[] | null>): PlayPlan {
  if (call.plan) return call.plan;
  const side: -1 | 1 = call.side === -1 ? -1 : 1;
  const roles = rolesFor(call.personnel);
  const at = align(call.formation, call.personnel, side);
  const isRun = call.type === "run" || call.type === "kneel" || call.type === "spike";
  const players: PlanPlayer[] = roles.map((role, i) => ({ role, at: at[i], job: { do: "block", style: isRun ? "run" : "pass" } as OffJob }));
  const plan: PlayPlan = {
    id: call.playId ?? `${call.formation}-${call.concept}-${call.gap ?? ""}`, name: call.label ?? call.concept, formation: call.formation, personnel: call.personnel,
    kind: isRun ? "run" : call.type === "screen" ? "screen" : call.type === "playaction" ? "playaction" : "pass",
    players, exchanges: [], snapTo: 0, passer: isRun ? null : 0, reads: [], timing: TIMING[call.type] ?? 1.8, side,
  };
  const qb = at[0];
  const rbAt = at[6];
  const underCenter = qb.y > -3;

  if (isRun) {
    const hole = GAP_X[call.gap ?? "A"] * side;
    const c = call.concept;
    const pullIdx = side > 0 ? 2 : 4; // the guard away from the play
    for (let i = 1; i <= 5; i++) players[i].job = { do: "block", style: "run", to: pt(at[i].x + side * (c === "Outside Zone" || c === "Toss" ? 2.2 : c === "Inside Zone" ? 0.8 : 0.2), 3) };
    if (c === "Power" || c === "Counter" || c === "Trap") players[pullIdx].job = { do: "block", style: "pull", to: pt(hole, -1.4), then: [pt(hole + side * 0.4, 3)] };
    // Counter: the guard kicks out and a tight end or fullback follows him through. The backside tackle hinges on the gap they left.
    const wrap = c === "Counter" ? roles.findIndex((r, i) => (r === "TE" || r === "FB") && at[i].x * side <= 2) : -1;
    // Two men pull and get out in front; everyone else reaches.
    if (c === "Pin and Pull") for (const i of side > 0 ? [2, 3] : [4, 3]) players[i].job = { do: "block", style: "pull", to: pt(side * 5.4, -1.2), then: [pt(side * 7, 4)] };
    // Double teams straight ahead, then up to a linebacker.
    if (c === "Duo") for (let i = 1; i <= 5; i++) players[i].job = { do: "block", style: "run", to: pt(at[i].x * 0.55 + side * 0.4, 2.4) };
    roles.forEach((r, i) => {
      if (r === "TE") players[i].job = { do: "block", style: "run", to: pt(at[i].x + side * 0.4, 3) };
      // The tight end comes back across the line to seal the back side.
      if (r === "TE" && c === "Split Zone") players[i].job = { do: "block", style: "pull", to: pt(-side * 3.4, -1.5), then: [pt(-side * 4.8, 1)] };
      if (i === wrap) players[i].job = { do: "block", style: "lead", to: pt(hole - side * 0.6, -1.6), then: [pt(hole, 4)] };
      else if (r === "FB") players[i].job = { do: "block", style: "lead", to: pt(hole, 0.5), then: [pt(hole, 5)] };
      if (r === "WR") players[i].job = { do: "block", style: "stalk" };
    });
    if (c === "Sneak" || call.type === "kneel" || call.type === "spike") {
      players[0].job = { do: "carry", pts: [pt(side * 0.5, 2)] };
      players[6].job = { do: "block", style: "lead", to: pt(0, -1.5) };
    } else {
      const wide = c === "Toss" || c === "Outside Zone" || call.gap === "D";
      const aim = pt(hole, 0.8);
      const mesh = c === "Toss" ? pt(rbAt.x + side * 3.5, rbAt.y + 0.6) : pt(underCenter ? side * 0.8 : qb.x + side * 0.3, qb.y - (underCenter ? 2.6 : -0.35));
      const first = c === "Counter" ? [pt(rbAt.x - side * 0.55, rbAt.y + 0.5)] : [];
      players[6].job = { do: "carry", pts: [...first, mesh, ...(wide ? [pt(hole * 0.85, -2.6)] : []), aim, pt(aim.x + side * (wide ? 1.2 : 0.2), 5)] };
      players[0].job = c === "Draw" ? { do: "pass", depth: 6.2 } : { do: "fake", pts: [pt(mesh.x - side * (underCenter ? 0.74 : 0.6), Math.min(qb.y, mesh.y + (underCenter ? 0.75 : 0.35)))] };
      players[0].next = { do: "fake", pts: [pt(-side * 4, qb.y - 3)] };
      plan.exchanges.push({ kind: c === "Toss" ? "pitch" : "handoff", from: 0, to: 6, at: c === "Draw" ? 0.95 : c === "Toss" ? 0.45 : c === "Counter" ? 0.5 : 0.3 });
      plan.timing = 0;
    }
    return plan;
  }

  const names = CONCEPTS[call.concept] ?? CONCEPTS["Slant-Flat"];
  // The tree is written as outside man, other outside man, slot or tight end, back.
  const receivers = [...roles.keys()].filter((i) => roles[i] === "WR" || roles[i] === "TE").sort((a, b) => a - b);
  const opens: Array<{ i: number; score: number }> = [];
  receivers.forEach((i, n) => {
    const custom = drawn?.[n];
    let name = names[Math.min(n, 2)] ?? "go";
    if (n === 3) name = call.type === "deep" ? "seam" : call.concept === "Bubble" ? "block" : "hitch";
    if (custom?.length) {
      players[i].job = { do: "route", pts: custom.map((p) => pt(p.x, p.y)) };
      const depth = Math.max(...custom.map((p) => p.y));
      opens.push({ i, score: Math.abs(depth - WANT[call.type]) });
      return;
    }
    if (name === "block") players[i].job = { do: "block", style: "stalk" };
    else {
      players[i].job = { do: "route", pts: routePts(name, at[i], side), sit: SITS.includes(name) };
      opens.push({ i, score: Math.abs(DEPTH[name] - WANT[call.type]) + (roles[i] === "TE" ? 1 : 0) + n * 0.4 });
    }
  });
  const backName = names[3] ?? "flat";
  const deepDrop = call.type === "short" || call.type === "screen" ? 6.6 : 7.6;
  players[0].job = { do: "pass", depth: underCenter && call.type === "short" ? 5.4 : deepDrop };
  const out: -1 | 1 = call.formation === "Shotgun" ? (rbAt.x > 0 ? 1 : -1) : (-side as -1 | 1);
  if (call.type === "screen" && call.concept === "RB Screen") {
    players[6].job = { do: "route", pts: [pt(rbAt.x + side * 1.2, -4.4), pt(side * 6.2, -3)], sit: true, role: "screen", delay: 0.35 };
    for (const i of side > 0 ? [3, 4, 5] : [3, 2, 1]) players[i].job = { do: "block", style: "screen", to: pt(side * (5 + Math.abs(at[i].x) * 0.8), -0.4), then: [pt(side * 8, 5)] };
    opens.length = 0;
    opens.push({ i: 6, score: 0 });
  } else if (call.concept === "Bubble") {
    const i = receivers[2] ?? receivers[0];
    const s = at[i].x > 0 ? 1 : -1;
    for (const r of receivers) players[r].job = { do: "block", style: "stalk" };
    players[i].job = { do: "route", pts: [pt(at[i].x + s * 1.2, -2.6), pt(at[i].x + s * 4.2, -1.6)], role: "screen" };
    players[6].job = { do: "block", style: "pass" };
    opens.length = 0;
    opens.push({ i, score: 0 });
    plan.timing = 0.75;
  } else {
    // Five out from an empty set; otherwise the back helps first, then slips out as the last option.
    const empty = call.formation === "Empty";
    const n: RouteName = backName === "seam" ? "flat" : backName;
    const i6 = 6;
    players[i6].job = { do: "route", pts: empty ? routePts(n === "flat" ? "hitch" : n, rbAt, out) : routePts(n, rbAt, out), role: "checkdown", delay: empty ? 0 : call.type === "deep" ? 1.0 : call.type === "medium" ? 0.55 : 0.1 };
    opens.push({ i: i6, score: 50 });
    const fb = roles.indexOf("FB");
    if (fb > 0) players[fb].job = { do: "block", style: "pass" };
  }
  if (call.type === "playaction") {
    const mesh = pt(underCenter ? side * 0.8 : side * 0.3, qb.y - (underCenter ? 2.4 : -0.3));
    plan.exchanges.push({ kind: "fake", from: 0, to: 6, at: 0.35 });
    players[6].next = players[6].job;
    players[6].job = { do: "fake", pts: [mesh, pt(side * 1.5, -0.6)] };
    players[0].job = { do: "pass", depth: 8.2, roll: call.concept === "Bootleg" ? (-side as -1 | 1) : undefined };
  }
  plan.reads = opens.sort((a, b) => a.score - b.score).map((o) => o.i);
  return plan;
}

/** Everyone mirrored left to right. */
export function flip(plan: PlayPlan): PlayPlan {
  const m = (p: Pt): Pt => pt(-p.x, p.y);
  const job = (j: OffJob): OffJob => {
    if (j.do === "pass") return { ...j, roll: j.roll ? ((-j.roll) as -1 | 1) : undefined };
    if (j.do === "block") return { ...j, to: j.to && m(j.to), then: j.then?.map(m) };
    if (j.do === "route" && j.vs) return { ...j, pts: j.pts.map(m), vs: { man: j.vs.man?.map(m), zone: j.vs.zone?.map(m) } };
    return { ...j, pts: j.pts.map(m) };
  };
  // Linemen trade places so the left tackle still lines up on the left.
  const swap = [0, 5, 4, 3, 2, 1, 6, 7, 8, 9, 10];
  const src = plan.players;
  const players = src.map((p, i) => {
    const from = i >= 1 && i <= 5 ? src[swap[i]] : p;
    return { role: p.role, at: m(from.at), motion: from.motion && { ...from.motion, path: from.motion.path.map(m) }, job: job(from.job), next: from.next && job(from.next) };
  });
  const id = (i: number) => (i >= 1 && i <= 5 ? swap[i] : i);
  return { ...plan, players, side: (-plan.side) as -1 | 1, ...(plan.slide ? { slide: (-plan.slide) as -1 | 1 } : {}), exchanges: plan.exchanges.map((e) => ({ ...e, from: id(e.from), to: id(e.to) })), reads: plan.reads.map(id) };
}

/** Receivers with an option route run the branch that fits the coverage on them. */
export function readOptions(plan: PlayPlan, def: DefPlan): PlayPlan {
  if (!plan.players.some((p) => p.job.do === "route" && (p.job.vs || p.job.hot || p.job.release))) return plan;
  const blitz = def.players.filter((p) => p.job.do === "rush").length >= 5;
  const hot: number[] = [];
  const players = plan.players.map((p, i): PlanPlayer => {
    if (p.job.do !== "route") return p;
    const at = p.motion?.path.at(-1) ?? p.at;
    const inward = at.x > 0 ? -1 : 1;
    if (p.job.hot && blitz) {
      hot.push(i);
      return { ...p, job: { do: "route", pts: Math.abs(at.x) < 3 && at.y < -2 ? [pt(at.x - inward * 4, -0.5), pt(at.x - inward * 8, 2.5)] : [pt(at.x, 2.5), pt(at.x + inward * 6, 6.5)] } };
    }
    /** Around one shoulder of the man over him, then on with the route. */
    const past = (q: Pt[]): Pt[] => (p.job.do === "route" && p.job.release && at.y > -3 ? [pt(at.x + (p.job.release === "in" ? inward : -inward) * 1.2, 1.4), ...q] : q);
    if (!p.job.vs) return p.job.release ? { ...p, job: { ...p.job, pts: past(p.job.pts) } } : p;
    const man = def.players.some((d) => d.job.do === "man" && d.job.on === i);
    const pts = man ? p.job.vs.man : p.job.vs.zone;
    return { ...p, job: { ...p.job, pts: past(pts?.length ? pts : p.job.pts) } };
  });
  // Five are coming: the hot man first, and right now.
  return hot.length ? { ...plan, players, reads: [...hot, ...plan.reads.filter((r) => !hot.includes(r))], timing: Math.min(plan.timing, 0.7) } : { ...plan, players };
}

const REACH = 26.67 - 1.4;
/** Keep the split men inside the field when the ball is on a hash. `ballY` is yards from the offense's left sideline. */
export function fitToField(plan: PlayPlan, ballY: number): PlayPlan {
  const lo = 1.4 - ballY;
  const hi = 53.33 - 1.4 - ballY;
  if (lo <= -REACH + 0.01 && hi >= REACH - 0.01) return plan;
  const fix = (p: Pt): Pt => (p.x < lo || p.x > hi ? pt(Math.min(hi, Math.max(lo, p.x)), p.y) : p);
  const shift = (p: PlanPlayer): PlanPlayer => {
    const a = fix(p.at);
    const by = a.x - p.at.x;
    const mv = (q: Pt) => fix(pt(q.x + by, q.y));
    const j = p.job;
    const vs = j.do === "route" && j.vs ? { vs: { man: j.vs.man?.map(mv), zone: j.vs.zone?.map(mv) } } : {};
    return { ...p, at: a, job: j.do === "route" ? { ...j, pts: j.pts.map(mv), ...vs } : j };
  };
  return { ...plan, players: plan.players.map(shift) };
}

// ---------------------------------------------------------------------------
// Defense

type UnitRole = "DL" | "EDGE" | "LB" | "CB" | "NB" | "FS" | "SS";

const endSpot = (p: PlanPlayer) => (p.motion?.path.length ? p.motion.path[p.motion.path.length - 1] : p.at);
const strongSide = (at: Pt[]): -1 | 1 => {
  const out = [6, 7, 8, 9, 10].map((i) => at[i]).filter(Boolean);
  const tight = out.filter((p) => Math.abs(p.x) <= 6 && p.y > -2.2);
  return (Math.sign(tight.reduce((s, p) => s + p.x, 0) || out.filter((p) => Math.abs(p.x) > 6).reduce((s, p) => s + Math.sign(p.x), 0) || 1)) as -1 | 1;
};

/** A defense mirrored left to right. Receivers keep their numbers, so man coverage stays on the same people. */
export function flipDefense(d: DefPlan): DefPlan {
  const m = (p: Pt): Pt => pt(-p.x, p.y);
  return {
    ...d,
    against: d.against && { ...d.against, side: (-d.against.side) as -1 | 1 },
    players: d.players.map((p) => ({ ...p, at: m(p.at), show: p.show && m(p.show), job: p.job.do === "rush" ? { ...p.job, lane: m(p.job.lane) } : p.job.do === "zone" ? { ...p.job, at: m(p.job.at) } : p.job })),
  };
}

const LIKE: Record<string, string[]> = { DL: ["DT", "NT", "DE", "EDGE"], EDGE: ["EDGE", "DE", "LB"], LB: ["LB", "EDGE", "NB", "SS"], CB: ["CB", "NB"], NB: ["NB", "CB", "SS"], FS: ["FS", "SS"], SS: ["SS", "FS", "NB"] };

/** A hand-drawn defense against the offense that actually lines up: same jobs, moved with the men it covers. */
export function fitDefense(saved: DefPlan, off: PlayPlan, roles: string[]): DefPlan {
  const at = off.players.map(endSpot);
  const drawn = saved.against ? align(saved.against.formation, saved.against.personnel, saved.against.side) : at;
  const turn = strongSide(drawn) !== strongSide(at);
  const src = turn ? flipDefense(saved) : saved;
  const from = turn ? drawn.map((p) => pt(-p.x, p.y)) : drawn;
  const moved = src.players.map((p): DefPlanPlayer => {
    if (p.job.do !== "man" || !at[p.job.on] || !from[p.job.on]) return p;
    const by = at[p.job.on].x - from[p.job.on].x;
    return Math.abs(by) < 0.05 ? p : { ...p, at: pt(p.at.x + by, p.at.y), show: p.show && pt(p.show.x + by, p.show.y) };
  });
  // The men on the field come in the team's own order: give each one the job closest to his position.
  const rank = (r: string, i: number) => { const k = (LIKE[r] ?? []).indexOf(moved[i].role); return k < 0 ? 9 : k; };
  const pick = roles.map((r, i) => (moved[i] && rank(r, i) < 9 ? i : -1));
  const left = moved.map((_, i) => i).filter((i) => !pick.includes(i));
  const players = roles.map((r, n) => {
    if (pick[n] >= 0) return moved[pick[n]];
    const best = left.reduce((a, b) => (rank(r, b) < rank(r, a) ? b : a), left[0]);
    left.splice(left.indexOf(best), 1);
    return moved[best];
  });
  return { ...src, players };
}

/** Lines the defense up on what it can see (formation, not the call) and hands out jobs for the coverage. */
export function buildDefense(call: DefCallFull & { plan?: DefPlan }, off: PlayPlan, roles: string[], rand: () => number): DefPlan {
  if (call.plan) return fitDefense(call.plan, off, roles);
  if (call.cover) return namedDefense(call, off, roles);
  const at = off.players.map((p) => (p.motion ? p.motion.path[p.motion.path.length - 1] : p.at));
  const elig = [6, 7, 8, 9, 10].filter((i) => i < off.players.length);
  const wide = elig.filter((i) => Math.abs(at[i].x) > 6).sort((a, b) => at[a].x - at[b].x);
  const tight = elig.filter((i) => Math.abs(at[i].x) <= 6 && at[i].y > -2.2);
  const backs = elig.filter((i) => Math.abs(at[i].x) <= 6 && at[i].y <= -2.2);
  const strong = Math.sign(tight.reduce((s, i) => s + at[i].x, 0) || wide.reduce((s, i) => s + Math.sign(at[i].x), 0) || 1) as -1 | 1;
  const three = roles.includes("EDGE");
  const runLook = call.call === "Run D" || call.pkg === "Goal Line";
  const man = call.call === "Man" || call.shell === "Cover 1" || call.shell === "Man Blitz";
  const blitz = call.call === "Blitz";
  const ps: DefPlanPlayer[] = roles.map(() => ({ role: "LB", at: pt(0, 5), job: { do: "zone", at: pt(0, 8), w: 8, h: 6 } }));
  const idx = (r: UnitRole) => roles.map((x, i) => (x === r ? i : -1)).filter((i) => i >= 0);
  const dl = idx("DL");
  const edge = idx("EDGE");
  const lbs = idx("LB");
  const cbs = [...idx("CB"), ...idx("NB")];
  const fs = idx("FS")[0];
  const ss = idx("SS")[0];
  const teX = tight.length ? Math.max(...tight.map((i) => Math.abs(at[i].x))) : 3.2;
  const edgeX = Math.max(4.2, Math.min(teX + 0.9, 6));

  // Front.
  const front = three ? [-2.9, 0, 2.9] : [-4.2, -1.0, 2.3 * 1, 4.2];
  if (!three && strong < 0) front.splice(0, 4, -4.2, -2.3, 1.0, 4.2);
  dl.forEach((i, n) => {
    const x = front[n] ?? 0;
    const end = !three && (n === 0 || n === 3);
    const ax = end && Math.sign(x) === strong && tight.length ? strong * Math.min(edgeX, 5.7) : x;
    ps[i] = { role: end ? "DE" : three && n === 1 ? "NT" : "DT", at: pt(ax, 0.85), job: { do: "rush", lane: pt(ax * 0.8, -2), contain: end } };
  });
  edge.forEach((i) => (ps[i] = { role: "EDGE", at: pt(strong * edgeX, 0.95), job: { do: "rush", lane: pt(strong * 3.4, -2), contain: true } }));

  // Linebackers.
  const lbY = runLook ? (call.pkg === "Goal Line" ? 2.4 : 3.7) : 4.7;
  const lbX = lbs.length === 3 ? [-4.2, 0, 4.2] : lbs.length === 2 ? [-2.2, 2.2] : [0];
  lbs.forEach((i, n) => (ps[i] = { role: "LB", at: pt(lbX[n] ?? 0, lbY), job: { do: "zone", at: pt((lbX[n] ?? 0) * 1.8, 9.5), w: 9, h: 8 } }));
  if (three && lbs.length) ps[lbs[0]] = { role: "EDGE", at: pt(-strong * 4.6, 1.1), job: { do: "rush", lane: pt(-strong * 3.4, -2), contain: true } };
  const free = three ? lbs.slice(1) : lbs;
  if (free.length === 1) ps[free[0]].at = pt(strong * 0.5, lbY);
  // A 3-4 rushes five when both outside men come; send one of them to cover unless it is a blitz or run look.
  const dropper = three && !blitz && !runLook && edge.length ? edge[0] : -1;

  // Cover men, matched to the receivers they face.
  const cover = new Map<number, number>();
  const left = [...cbs];
  const order = [...wide].sort((a, b) => Math.abs(at[b].x) - Math.abs(at[a].x));
  for (const r of order) {
    const d = left.shift();
    if (d === undefined) break;
    cover.set(r, d);
  }
  const press = man && !blitz ? rand() < 0.6 : false;
  for (const [r, d] of cover) ps[d] = { role: roles[d] === "NB" ? "NB" : "CB", at: pt(at[r].x - Math.sign(at[r].x) * 0.5, press ? 1.6 : man ? 4.6 : call.shell === "Cover 2" ? 4.2 : 6), job: { do: "man", on: r, press } };
  // Corners with nobody split out play the edge or a short zone.
  left.forEach((d, n) => {
    const s = n % 2 ? strong : (-strong as number);
    ps[d] = { role: "CB", at: pt(s * 7, 3.4), job: { do: "zone", at: pt(s * 9, 5), w: 8, h: 6 } };
  });

  const deepY = 12.5;
  const uncovered = [...wide.filter((r) => !cover.has(r)), ...tight, ...backs];
  if (man) {
    // Safety on the tight end or slot, linebackers on the backs, one man free in the middle.
    const pool = [ss, ...(dropper >= 0 ? [dropper] : []), ...free].filter((i) => i !== undefined);
    const sent: number[] = [];
    if (blitz) {
      const n = call.shell === "Man Blitz" ? 2 : 1;
      const order2 = [...free].sort(() => rand() - 0.5);
      for (const i of order2.slice(0, Math.min(n, free.length))) sent.push(i);
      if (call.shell === "Man Blitz" && sent.length < 2 && ss !== undefined) sent.push(ss);
    }
    for (const r of uncovered) {
      const can = pool.filter((i) => !sent.includes(i));
      if (!can.length) break;
      const best = can.reduce((a, b) => (Math.abs(ps[b].at.x - at[r].x) + (b === ss ? -3 : 0) < Math.abs(ps[a].at.x - at[r].x) + (a === ss ? -3 : 0) ? b : a));
      pool.splice(pool.indexOf(best), 1);
      if (best === ss) ps[best] = { role: "SS", at: pt(at[r].x, runLook ? 5 : 7), job: { do: "man", on: r } };
      else ps[best].job = { do: "man", on: r };
    }
    for (const i of pool) if (!sent.includes(i) && i !== ss) ps[i].job = { do: "zone", at: pt(ps[i].at.x * 0.5, 7), w: 9, h: 6 };
    sendRush(ps, sent, rand);
    if (ss !== undefined && !sent.includes(ss) && pool.includes(ss)) ps[ss] = { role: "SS", at: pt(strong * 5, 8), job: { do: "zone", at: pt(strong * 4, 9), w: 10, h: 7 } };
    if (fs !== undefined) {
      const zero = call.shell === "Man Blitz";
      const extra = uncovered.find((r) => !ps.some((p) => p.job.do === "man" && p.job.on === r));
      ps[fs] = zero && extra !== undefined ? { role: "FS", at: pt(at[extra].x * 0.8, 7), job: { do: "man", on: extra } } : { role: "FS", at: pt(0, deepY), job: { do: "zone", at: pt(0, 16), w: 30, h: 16, deep: true } };
    }
  } else {
    const sent: number[] = [];
    if (blitz) sent.push(free[Math.floor(rand() * free.length)] ?? free[0]);
    if (blitz && call.shell !== "Cover 2" && rand() < 0.3 && ss !== undefined) sent.push(ss);
    const two = call.shell === "Cover 2";
    const outer = [...cover.entries()].filter(([r]) => Math.abs(at[r].x) > 12);
    for (const [r, d] of cover) {
      const s = Math.sign(at[r].x);
      const isOuter = outer.some(([q]) => q === r);
      if (isOuter) ps[d].job = two ? { do: "zone", at: pt(s * 18, 5), w: 9, h: 8 } : { do: "zone", at: pt(s * 16, 16), w: 16, h: 18, deep: true };
      else ps[d].job = { do: "zone", at: pt(s * 9, 7), w: 9, h: 8 };
    }
    if (two) {
      if (fs !== undefined) ps[fs] = { role: "FS", at: pt(-strong * 10, deepY + 1), job: { do: "zone", at: pt(-strong * 12, 18), w: 24, h: 18, deep: true } };
      if (ss !== undefined) ps[ss] = { role: "SS", at: pt(strong * 10, deepY + 1), job: { do: "zone", at: pt(strong * 12, 18), w: 24, h: 18, deep: true } };
    } else {
      if (fs !== undefined) ps[fs] = { role: "FS", at: pt(0, deepY + 1), job: { do: "zone", at: pt(0, 18), w: 18, h: 18, deep: true } };
      if (ss !== undefined) ps[ss] = { role: "SS", at: pt(strong * 7, runLook ? 5.5 : 8), job: { do: "zone", at: pt(strong * 11, 6), w: 10, h: 8 } };
    }
    const under = [...free, ...(dropper >= 0 ? [dropper] : [])].filter((i) => !sent.includes(i)).sort((a, b) => ps[a].at.x - ps[b].at.x);
    const spots = under.length >= 3 ? [-8, 0, 8] : under.length === 2 ? [-5, 5] : [0];
    under.forEach((i, n) => (ps[i].job = { do: "zone", at: pt(spots[n] ?? 0, spots[n] === 0 ? 12 : 10.5), w: 10, h: 9 }));
    sendRush(ps, sent, rand);
  }
  if (dropper >= 0 && man && ps[dropper].job.do === "rush" && !blitz) ps[dropper].job = { do: "zone", at: pt(strong * 6, 6), w: 8, h: 6 };
  // Safeties do not show what they are playing until the snap.
  if (call.shell === "Cover 1" || call.shell === "Cover 3") if (fs !== undefined && ss !== undefined && !runLook && ps[ss].job.do === "zone" && rand() < 0.4) ps[ss].show = pt(strong * 9, 12);
  return { name: `${call.pkg} ${call.shell}`, pkg: call.pkg, call: call.call, shell: call.shell, players: ps };
}

function sendRush(ps: DefPlanPlayer[], who: number[], rand: () => number) {
  for (const i of who) {
    if (i === undefined || i < 0) continue;
    const x = ps[i].at.x;
    const gap = Math.abs(x) > 3 ? Math.sign(x) * 5.6 : (rand() < 0.5 ? -1 : 1) * (rand() < 0.5 ? 0.9 : 2.5);
    ps[i].at = pt(x * 0.7 + gap * 0.3, 3.4);
    ps[i].job = { do: "rush", lane: pt(gap * 0.8, -2) } satisfies DefJob;
  }
}

// ---------------------------------------------------------------------------
// Legality, in plain words

export function checkPlan(plan: PlayPlan): PlanIssue[] {
  const out: PlanIssue[] = [];
  const say = (code: string, message: string, who?: number, fix?: string) => out.push({ code, message, who, fix });
  const ps = plan.players;
  if (ps.length !== 11) say("count", `You need 11 players. This play has ${ps.length}.`);
  const spot = (p: PlanPlayer) => (p.motion ? p.motion.path[p.motion.path.length - 1] : p.at);
  const onLine = ps.filter((p, i) => i !== 0 && spot(p).y > -1.1);
  if (onLine.length < 7) say("line", `Only ${onLine.length} players are on the line. The rules ask for at least seven.`, undefined, "Move a receiver or tight end up to the line.");
  ps.forEach((p, i) => {
    if (spot(p).y > -0.3) say("over", `${p.role} is lined up over the ball.`, i, "Move him back behind the line.");
  });
  const live = ps.filter((p) => p.motion?.live);
  if (live.length > 1) say("live", "Only one player may be moving when the ball is snapped.", undefined, "Let the others set for a second first.");
  ps.forEach((p, i) => {
    if (!p.motion?.live) return;
    const path = [p.at, ...p.motion.path];
    const a = path[path.length - 2];
    const b = path[path.length - 1];
    if (b.y > a.y + 0.15) say("forward", `${p.role} is moving toward the line at the snap.`, i, "Motion at the snap must go sideways or backward.");
    if (i >= 1 && i <= 5) say("linemotion", "Linemen cannot be in motion.", i);
  });
  // Ends and backs may catch a pass; the five linemen may not.
  const edgeL = onLine.reduce((a, b) => (spot(b).x < spot(a).x ? b : a), onLine[0]);
  const edgeR = onLine.reduce((a, b) => (spot(b).x > spot(a).x ? b : a), onLine[0]);
  const forward = plan.passer !== null;
  for (const r of plan.reads) {
    const p = ps[r];
    if (!p) continue;
    if (r >= 1 && r <= 5) say("lineman", `${p.role} is a lineman and cannot catch a forward pass.`, r, "Throw to someone else.");
    else if (r !== 0 && spot(p).y > -1.1 && p !== edgeL && p !== edgeR) say("covered", `${p.role} is covered up: another man is outside him on the line, so he is not eligible.`, r, "Move him a step off the line.");
    if (r === 0 && ps[0].at.y > -3) say("undercenter", "A quarterback who lines up under center cannot catch a pass.", 0, "Use Shotgun or Pistol for this play.");
    if (r === plan.passer) say("selfthrow", "The passer cannot throw to himself.", r);
  }
  if (forward && !plan.reads.length) say("noreads", "Someone has to be open for the pass. Add at least one read.");
  for (const e of plan.exchanges) {
    if (e.from === e.to) say("selfhand", "A player cannot hand the ball to himself.", e.from);
    if (e.to >= 1 && e.to <= 5 && e.kind !== "fake") say("linehand", "Linemen may not take a handoff in front of them.", e.to);
  }
  // One forward pass, from behind the line.
  const thrower = plan.passer === null ? undefined : ps[plan.passer];
  if (thrower) {
    const last = thrower.next?.do === "pass" ? null : thrower.job.do === "carry" || thrower.job.do === "fake" ? thrower.job.pts[thrower.job.pts.length - 1] : null;
    if (last && last.y > 0) say("passline", `The ${thrower.role} is past the line when he throws. A forward pass has to come from behind it.`, plan.passer!, "Stop him behind the line first.");
  }
  // Follow the ball through the exchanges.
  let has = plan.snapTo;
  for (const e of [...plan.exchanges].filter((x) => x.kind !== "fake" && !x.afterCatch).sort((a, b) => a.at - b.at)) {
    if (e.from !== has) say("noball", `${ps[e.from]?.role ?? "That player"} does not have the ball at ${e.at.toFixed(1)} seconds.`, e.from, `The ball is with the ${ps[has]?.role ?? "snapper"} then.`);
    has = e.to;
  }
  if (forward && plan.passer !== has) say("nothrow", `The ${ps[plan.passer!]?.role ?? "passer"} never gets the ball to throw it.`, plan.passer!, "Add an exchange that ends with him.");
  return out;
}

/** The same for a hand-drawn defense. */
export function checkDefense(plan: DefPlan, off?: PlayPlan): PlanIssue[] {
  const out: PlanIssue[] = [];
  const say = (code: string, message: string, who?: number, fix?: string) => out.push({ code, message, who, fix });
  if (plan.players.length !== 11) say("count", `You need 11 defenders. This call has ${plan.players.length}.`);
  plan.players.forEach((p, i) => {
    if (p.at.y < 0.4) say("offside", `${p.role} is over the line of scrimmage.`, i, "Move him back to his own side.");
  });
  if (!plan.players.some((p) => p.job.do === "rush")) say("norush", "Nobody is rushing the passer.", undefined, "Give at least one lineman a rush.");
  if (off && !plan.players.some((p) => p.job.do === "zone")) {
    const open = [6, 7, 8, 9, 10].find((i) => off.players[i] && !plan.players.some((p) => (p.job.do === "man" || p.job.do === "spy") && p.job.on === i));
    if (open !== undefined) say("open", `Nobody covers the ${off.players[open].role}, and there is no zone behind him.`, undefined, "Drop a safety into a deep zone.");
  }
  return out;
}
