/** Everything the play editor can do to a play, as plain functions: plan in, plan out. The screen only decides when. */
import type { RouteName } from "../gmRoutes";
import { align, checkPlan, routePts } from "../sim/plan/build";
import { MAX_SET, motionTime, movers, SET } from "../sim/plan/motion";
import type { DefPlan, DefPlanPlayer, Exchange, ExchangeKind, Motion, MotionKind, OffJob, PlanIssue, PlanPlayer, PlayPlan, Pt } from "../sim/plan/types";
import { schedule, spotAt, whereAt } from "./art";
import { MAX_PTS } from "./planData";

/** A handoff is really done about a second after the snap. A pitch before this leaves while the two men still touch. */
export const CLEAR = 1.4;
const pt = (x: number, y: number): Pt => ({ x, y });
const tenth = (v: number) => Math.round(v * 10) / 10;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const EDGE = 25;
export const onField = (p: Pt): Pt => pt(tenth(clamp(p.x, -EDGE, EDGE)), tenth(clamp(p.y, -16, 40)));
const sgn = (x: number): -1 | 1 => (x < 0 ? -1 : 1);
const withMan = (plan: PlayPlan, i: number, change: (p: PlanPlayer) => PlanPlayer): PlayPlan => ({ ...plan, players: plan.players.map((p, k) => (k === i ? change(p) : p)) });
export const isLine = (i: number) => i >= 1 && i <= 5;
const slide = (j: OffJob, dx: number): OffJob => (j.do !== "route" ? j : { ...j, pts: j.pts.map((p) => onField(pt(p.x + dx, p.y))), ...(j.vs ? { vs: { man: j.vs.man?.map((p) => onField(pt(p.x + dx, p.y))), zone: j.vs.zone?.map((p) => onField(pt(p.x + dx, p.y))) } } : {}) });

const byTime = (plan: PlayPlan) => plan.exchanges.filter((e) => e.kind !== "fake" && !e.afterCatch).sort((a, b) => a.at - b.at);
/** Who has the ball once every exchange before the throw is done. */
export function holderOf(plan: PlayPlan): number {
  const real = byTime(plan);
  return real.length ? real[real.length - 1].to : plan.snapTo;
}

/** What sort of play it has become. Keeps the card, the filters and the simulation honest after every change. */
export function settleKind(plan: PlayPlan): PlayPlan {
  const real = plan.exchanges.filter((e) => e.kind !== "fake");
  const first = plan.players[plan.reads[0]]?.job;
  const kind: PlayPlan["kind"] = plan.passer === null ? "run" : real.length || plan.passer !== 0 || plan.snapTo !== 0 ? "trick" : plan.exchanges.length ? "playaction" : first?.do === "route" && first.role === "screen" ? "screen" : "pass";
  const { trick: _t, ...rest } = plan;
  const swaps = byTime(plan).length;
  const lean = kind === "trick" ? 0.7 : swaps > 1 ? 0.6 : 0;
  const x = plan.players[holderOf(plan)].job;
  const end = kind === "run" && "pts" in x ? x.pts[x.pts.length - 1].x : (plan.players[plan.reads[0]]?.at.x ?? plan.side);
  return { ...rest, kind, side: Math.abs(end) < 0.4 ? plan.side : sgn(end), ...(lean ? { trick: lean } : {}) };
}

// ---------------------------------------------------------------------------
// Where they stand and where they run

/** Moves a man, and his route with him. Linemen stay on the line. */
export function moveMan(plan: PlayPlan, i: number, to: Pt): PlayPlan {
  const p = plan.players[i];
  const at = isLine(i) ? pt(tenth(clamp(to.x, -14, 14)), tenth(clamp(to.y, -1, -0.5))) : pt(tenth(clamp(to.x, -EDGE, EDGE)), tenth(clamp(to.y, -15, i === 0 ? -1 : -0.75)));
  const dx = p.motion ? 0 : at.x - p.at.x;
  return withMan(plan, i, (m) => ({ ...m, at, job: slide(m.job, dx), ...(m.next ? { next: slide(m.next, dx) } : {}) }));
}

/** Which of a man's jobs has the path you see and edit: his route after a fake, otherwise what he does first. */
export function pathKey(p: PlanPlayer): "job" | "next" | null {
  if (p.job.do === "fake" && p.next?.do === "route") return "next";
  if ("pts" in p.job) return "job";
  if (p.job.do === "block" && p.job.to && ["pull", "lead", "screen"].includes(p.job.style)) return "job";
  return p.next && "pts" in p.next ? "next" : null;
}
export function ptsOf(p: PlanPlayer): Pt[] {
  const k = pathKey(p);
  const j = k && p[k];
  if (!j) return [];
  return "pts" in j ? j.pts : j.do === "block" && j.to ? [j.to, ...(j.then ?? [])] : [];
}
export function setPts(plan: PlayPlan, i: number, pts: Pt[]): PlayPlan {
  const p = plan.players[i];
  const k = pathKey(p);
  const list = pts.slice(0, MAX_PTS).map(onField);
  if (!k) return plan;
  const j = p[k]!;
  if (!list.length) return setJob(plan, i, { do: "block", style: isLine(i) ? "pass" : p.role === "WR" ? "stalk" : "pass" });
  const job: OffJob = "pts" in j ? { ...j, pts: list } : j.do === "block" ? { ...j, to: list[0], then: list.slice(1) } : j;
  return withMan(plan, i, (m) => ({ ...m, [k]: job }));
}
export const canDraw = (plan: PlayPlan, i: number) => pathKey(plan.players[i]) !== null || (!isLine(i) && i !== plan.passer && plan.players[i].job.do === "block");
/** Adds a point. A man with nothing drawn yet starts a route. */
export function addPoint(plan: PlayPlan, i: number, to?: Pt): PlayPlan {
  const p = plan.players[i];
  if (!canDraw(plan, i)) return plan;
  const pts = ptsOf(p);
  const last = pts[pts.length - 1] ?? spotAt(p);
  const prev = pts[pts.length - 2] ?? spotAt(p);
  const l = Math.hypot(last.x - prev.x, last.y - prev.y);
  const next = onField(to ?? (l > 0.5 ? pt(last.x + ((last.x - prev.x) / l) * 5, last.y + ((last.y - prev.y) / l) * 5) : pt(last.x, last.y + 5)));
  if (pathKey(p)) return pts.length >= MAX_PTS ? plan : setPts(plan, i, [...pts, next]);
  return setJob(plan, i, { do: "route", pts: [next] });
}

/** Gives a man a job. Receivers join or leave the reads as they gain or lose a route. */
export function setJob(plan: PlayPlan, i: number, job: OffJob): PlayPlan {
  const p = plan.players[i];
  const involved = plan.exchanges.some((e) => !e.afterCatch && (e.to === i || e.from === i));
  const faking = p.job.do === "fake" && plan.exchanges.some((e) => e.kind === "fake" && e.to === i);
  let out = withMan(plan, i, (m) => (faking || (involved && job.do === "route") ? { ...m, next: job } : involved ? { ...m, job } : { ...m, job, next: undefined }));
  if (job.do === "route" && plan.passer !== null && plan.passer !== i && !plan.reads.includes(i)) out = { ...out, reads: [...plan.reads, i] };
  if (job.do === "block") out = { ...out, reads: plan.reads.filter((r) => r !== i) };
  return settleKind(out);
}
export function setRoute(plan: PlayPlan, i: number, name: RouteName): PlayPlan {
  const from = spotAt(plan.players[i]);
  const side = Math.abs(from.x) > 2.5 ? sgn(from.x) : plan.side;
  return setJob(plan, i, { do: "route", pts: routePts(name, from, side).map(onField), ...(name === "curl" || name === "hitch" ? { sit: true } : {}) });
}

/** Blocks with a sensible path for whoever gets them. */
export function blockJob(plan: PlayPlan, i: number, style: Extract<OffJob, { do: "block" }>["style"]): OffJob {
  const from = spotAt(plan.players[i]);
  const s = plan.side;
  if (style === "pull") return { do: "block", style, to: pt(s * 4.2, -2), then: [pt(s * 5, 3)] };
  if (style === "lead") return { do: "block", style, to: pt(from.x + s * 2, -0.5), then: [pt(from.x + s * 2.4, 5)] };
  if (style === "screen") return { do: "block", style, to: pt(s * 6.5, -0.4), then: [pt(s * 8, 5)] };
  if (style === "run") return { do: "block", style, to: pt(tenth(from.x + s * 0.8), 3) };
  return { do: "block", style };
}

export const MOTION_NAMES: Array<[MotionKind, string]> = [["jet", "Jet"], ["orbit", "Orbit"], ["short", "Short"], ["across", "Across"], ["return", "Return"], ["trade", "Trade"], ["shift", "Shift"]];
/** Nobody can walk through his own line: a man who crosses the ball that close to it goes behind it, and steps back up at the end. */
function around(plan: PlayPlan, i: number, path: Pt[], deep = -2.7): Pt[] {
  const { x, y } = plan.players[i].at;
  const end = path[path.length - 1];
  if (path.length > 1 || y < -2.2 || end.y < -2.2 || x * end.x > 0) return path;
  return [pt(x - sgn(x) * 1.2, deep), pt(end.x - sgn(end.x) * 1.2, deep), end];
}
/** Puts a man in motion. His route starts where the motion ends. */
export function setMotion(plan: PlayPlan, i: number, kind: MotionKind | null): PlayPlan {
  const p = plan.players[i];
  const was = spotAt(p);
  if (!kind) return withMan(plan, i, (m) => ({ ...m, motion: undefined, job: slide(m.job, m.at.x - was.x) }));
  const { x, y } = p.at;
  const s = sgn(x);
  const back = plan.players[plan.snapTo].at.y;
  const paths: Record<MotionKind, Pt[]> = {
    jet: [pt(s * 3.6, Math.min(-2.6, back + 1.1))], orbit: [pt(s * 4, back - 1.4), pt(-s * 1, back - 2.4)], short: [pt(x - s * 4, y)], across: [pt(-x, y)], return: [pt(x - s * 6, y), pt(x - s * 1, y)], trade: [pt(-x, y)], shift: [pt(x - s * 6, y)],
  };
  const live = kind === "jet" || kind === "orbit" || kind === "short" || kind === "return";
  const path = around(plan, i, paths[kind]).map(onField);
  const dx = path[path.length - 1].x - was.x;
  // His pace is his own; whether he is still moving goes with the kind.
  let out = withMan(plan, i, (m) => ({ ...m, motion: { kind, path, ...(live ? { live } : {}), ...(m.motion?.pace ? { pace: m.motion.pace } : {}), ...(!live && m.motion?.set ? { set: m.motion.set } : {}) }, job: slide(m.job, dx) }));
  // Only one man may still be moving at the snap: the others get there early.
  if (live) out = { ...out, players: out.players.map((m, k) => (k !== i && m.motion?.live ? { ...m, motion: { ...m.motion, live: undefined } } : m)) };
  return stagger(out);
}
/** When one man will still be moving at the snap, the others have to be done, and set for a second, before he leaves. */
export function stagger(plan: PlayPlan): PlayPlan {
  const last = movers(plan).find((m) => m.live);
  if (!last) return plan;
  const need = tenth(Math.min(MAX_SET, last.start + SET + 0.05));
  return { ...plan, players: plan.players.map((p) => (p.motion && !p.motion.live && motionTime(p.motion, p.at).end < need ? { ...p, motion: { ...p.motion, set: need } } : p)) };
}
/** How fast he goes, how early, and whether he is still going when the ball is snapped. */
export function setMotionTiming(plan: PlayPlan, i: number, change: { pace?: Motion["pace"]; set?: number; live?: boolean }): PlayPlan {
  const m = plan.players[i].motion;
  if (!m) return plan;
  const next: Motion = { ...m, ...change, live: (change.live ?? m.live) || undefined, ...(change.set !== undefined ? { set: tenth(clamp(change.set, SET, MAX_SET)) } : {}) };
  let out = withMan(plan, i, (p) => ({ ...p, motion: next }));
  if (change.live) out = { ...out, players: out.players.map((p, k) => (k !== i && p.motion?.live ? { ...p, motion: { ...p.motion, live: undefined } } : p)) };
  return stagger(out);
}

export const GROUP_MOTIONS = [
  { id: "swap", name: "Trade sides", note: "Two inside men cross the ball and change places." },
  { id: "bunch", name: "Shift to a bunch", note: "Everybody out wide squeezes in together." },
  { id: "spread", name: "Shift to spread", note: "The backs, and tight ends off the line, run out wide." },
  { id: "shift-jet", name: "Shift, then jet", note: "Two men move and set. Then one goes across at the snap." },
  { id: "windmill", name: "Windmill", note: "One man goes around the back while another crosses in front." },
  { id: "still", name: "Nobody moves", note: "Takes out every motion." },
] as const;
export type GroupMotion = (typeof GROUP_MOTIONS)[number]["id"];
/** Puts several men in motion at once, with times that keep it legal. Nobody changes whether he is on the line. */
export function groupMotion(plan: PlayPlan, id: GroupMotion): PlayPlan {
  let out = plan;
  for (let i = 6; i <= 10; i++) if (out.players[i].motion) out = setMotion(out, i, null);
  if (id === "still") return out;
  const men = [6, 7, 8, 9, 10].filter((i) => i !== plan.snapTo && i !== plan.passer && !plan.exchanges.some((e) => !e.afterCatch && e.to === i));
  const at = (i: number) => out.players[i].at;
  const wide = men.filter((i) => Math.abs(at(i).x) > 4).sort((a, b) => Math.abs(at(a).x) - Math.abs(at(b).x));
  const s = plan.side;
  // A man who ends up inside another on the line would no longer be allowed to catch a pass.
  const send = (i: number | undefined, x: number, more: Partial<Motion> = {}, y?: number) => {
    if (i === undefined) return;
    out = setMotion(out, i, more.kind ?? "shift");
    out = setMotionPts(out, i, around(out, i, [pt(clamp(x, -23, 23), y ?? at(i).y)], more.live === undefined && more.set ? -3.7 : -2.7));
    out = setMotionTiming(out, i, { live: !!more.live, pace: more.pace, set: more.set ?? SET });
  };
  if (id === "swap") {
    const l = wide.find((i) => at(i).x < 0), r = wide.find((i) => at(i).x > 0);
    if (l !== undefined && r !== undefined) {
      const [a, b] = [at(l).x, at(r).x];
      send(l, b);
      send(r, a, { set: 1.3 });
    } else send(wide[0], -(wide[0] === undefined ? 0 : at(wide[0]).x));
  } else if (id === "bunch") for (const side of [-1, 1]) wide.filter((i) => at(i).x * side > 0).forEach((i, n) => send(i, side * (6.6 + n * 1.7)));
  else if (id === "spread") men.filter((i) => ["RB", "FB", "TE"].includes(plan.players[i].role) && at(i).y <= -1.1).forEach((i, n) => send(i, (n % 2 ? -s : s) * (13 + n), { pace: "fast", set: 1 + n * 0.4 }));
  else if (id === "shift-jet") {
    const jet = wide.find((i) => at(i).y < -1.1) ?? wide[0];
    wide.filter((i) => i !== jet).slice(0, 2).forEach((i) => send(i, at(i).x - Math.sign(at(i).x) * 4));
    if (jet !== undefined) out = setMotion(out, jet, "jet");
  } else {
    const [a, b] = [...wide].sort((x, y) => at(x).y - at(y).y);
    if (b !== undefined) send(b, -at(b).x, { set: 1 });
    if (a !== undefined) out = setMotion(out, a, "orbit");
  }
  // Whoever would leave the formation illegal stays where he is.
  // The fewest men are held back, and the one in motion at the snap goes last.
  const base = checkPlan(plan).length;
  for (let n = 0; n < 5 && checkPlan(out).length > base; n++) {
    const tries = movers(out).map((m) => { const next = setMotion(out, m.who, null); return { next, cost: checkPlan(next).length * 10 + (m.live ? 5 : 0) }; });
    if (!tries.length) break;
    out = tries.reduce((x, y) => (y.cost < x.cost ? y : x)).next;
  }
  return stagger(out);
}
export const setMotionPts = (plan: PlayPlan, i: number, path: Pt[]): PlayPlan => {
  const m = plan.players[i].motion;
  if (!m || !path.length) return plan;
  const end = onField(path[path.length - 1]);
  const dx = end.x - spotAt(plan.players[i]).x;
  return withMan(plan, i, (p) => ({ ...p, motion: { ...m, path: path.slice(0, 6).map(onField) }, job: slide(p.job, dx) }));
};

// ---------------------------------------------------------------------------
// The ball

/** A runner's way upfield from a point behind the line. */
function upfield(from: Pt, dir: -1 | 1, wide: boolean): Pt[] {
  return wide ? [pt(clamp(from.x + dir * 6, -20, 20), -2.4), pt(clamp(from.x + dir * 9.5, -21.5, 21.5), 0.8), pt(clamp(from.x + dir * 11, -22, 22), 7)] : [pt(from.x + dir * 0.9, 0.8), pt(from.x + dir * 1.2, 6)];
}

/** Hands the ball to another man: when, where, and what both of them have to do to get there. */
export function addExchange(plan: PlayPlan, to: number, kind?: ExchangeKind): PlayPlan {
  const from = holderOf(plan);
  if (to === from || plan.exchanges.length >= 8 || isLine(to)) return plan;
  const real = byTime(plan);
  const prev = real[real.length - 1];
  const giver = plan.players[from];
  const taker = plan.players[to];
  const start = spotAt(taker);
  const wasPassing = plan.passer !== null;
  const how: ExchangeKind = kind ?? (prev && (to === plan.snapTo || start.y <= -3) ? "pitch" : "handoff");
  const players = [...plan.players];
  let at: number;

  if (!prev) {
    // From the quarterback, or whoever took the snap.
    const g = spotAt(giver);
    const under = g.y > -3;
    const s = sgn(start.x - g.x || plan.side);
    const wide = Math.abs(start.x) > 6;
    if (how === "pitch") {
      at = 0.45;
      const m = pt(start.x + s * (wide ? -1.5 : 3.6), Math.min(start.y, g.y - 1.2));
      players[from] = { ...giver, job: { do: "fake", pts: [pt(tenth(g.x + s * 0.4), under ? -2.8 : g.y)] }, next: { do: "fake", pts: [pt(-s * 3, g.y - 3)] } };
      players[to] = { ...taker, job: { do: "carry", pts: [m, ...upfield(m, wide ? ((-s) as -1 | 1) : s, true)].map(onField) }, next: undefined };
    } else {
      const m = wide ? pt(g.x + s * 0.8, under ? -4.6 : g.y - 0.9) : pt(g.x + s * 0.8, under ? -3.6 : g.y + 0.35);
      at = tenth(clamp(wide ? Math.hypot(start.x - m.x, start.y - m.y) / 6.3 : under ? 0.45 : 0.35, 0.3, 2.2));
      players[from] = { ...giver, job: { do: "fake", pts: [pt(tenth(g.x + s * 0.2), under ? -3.4 : g.y)] }, next: { do: "fake", pts: [pt(-s * 4, g.y - 3)] } };
      players[to] = { ...taker, job: { do: "carry", pts: [m, ...upfield(m, wide ? ((-s) as -1 | 1) : s, wide)].map(onField) }, next: undefined };
    }
  } else {
    // From a man already running with it.
    const g0 = ("pts" in giver.job && giver.job.pts[0]) || spotAt(giver);
    const s = sgn(start.x - g0.x || plan.side);
    if (to === plan.snapTo) {
      // Back to the man who started it: he waits deep, the runner stops short of the line and tosses it back.
      at = tenth(Math.max(prev.at + 0.7, CLEAR));
      players[from] = { ...giver, job: { do: "carry", pts: [g0, pt(tenth(g0.x + 0.5), Math.min(-2.4, tenth(g0.y + 1)))] }, next: { do: "block", style: "pass" } };
      const q = plan.players[to];
      players[to] = { ...q, next: wasPassing || to === 0 ? { do: "pass", depth: 7.2 } : { do: "carry", pts: upfield(pt(0, -5), (-s) as -1 | 1, true).map(onField) } };
    } else {
      // Two men crossing: the runner goes to meet him, he comes the other way behind him.
      const wide = Math.abs(start.x) > 6;
      const meet = wide ? pt(clamp(g0.x + s * 4.5, -14, 14), g0.y - 0.6) : pt(g0.x + s * 2.4, g0.y - 0.4);
      at = tenth(Math.max(prev.at + 0.5, (Math.hypot(start.x - meet.x, start.y - meet.y) + 0.6) / 6.6));
      players[from] = { ...giver, job: { do: "carry", pts: [g0, meet] }, next: { do: "fake", pts: [pt(clamp(meet.x + s * 6, -22, 22), -3)] } };
      const m = pt(meet.x + s * 0.8, meet.y - 0.9);
      players[to] = { ...taker, job: { do: "carry", pts: [m, pt(m.x - s * 5, m.y + 0.2), ...upfield(pt(m.x - s * 5, m.y), (-s) as -1 | 1, true)].map(onField) }, next: undefined };
    }
  }
  const e: Exchange = { kind: how, from, to, at };
  const next: PlayPlan = { ...plan, players, exchanges: [...plan.exchanges, e].sort((a, b) => a.at - b.at), reads: plan.reads.filter((r) => r !== to) };
  // Whoever had it before was going to throw or run; the new man takes that over. A quarterback who gets it back throws.
  return wasPassing || (prev && to === plan.snapTo && to === 0) ? endWith(next, "throw") : endWith(next, "run");
}

/** A run fake: the back goes through the motions, the passer keeps it. */
export function addFake(plan: PlayPlan, to: number): PlayPlan {
  const from = plan.snapTo;
  if (to === from || isLine(to) || plan.exchanges.some((e) => e.to === to)) return plan;
  const g = spotAt(plan.players[from]);
  const t = plan.players[to];
  const s = sgn(spotAt(t).x - g.x || plan.side);
  const mesh = pt(g.x + s * 0.7, g.y > -3 ? -3.5 : g.y + 0.3);
  const players = plan.players.map((p, i) => (i === to ? { ...p, job: { do: "fake", pts: [mesh, pt(s * 1.6, -0.6)] } as OffJob, next: p.job.do === "route" ? p.job : ({ do: "block", style: "pass" } as OffJob) } : p));
  return settleKind({ ...plan, players, exchanges: [...plan.exchanges, { kind: "fake" as const, from, to, at: 0.35 }].sort((a, b) => a.at - b.at), timing: Math.max(plan.timing, 2.1) });
}

/** A lateral once the catch is made. */
export function addLateral(plan: PlayPlan, to: number): PlayPlan {
  const after = plan.exchanges.filter((e) => e.afterCatch);
  const from = after.length ? after[after.length - 1].to : plan.reads[0];
  if (from === undefined || from === to || isLine(to)) return plan;
  const spot = ptsOf(plan.players[from]).at(-1) ?? spotAt(plan.players[from]);
  // The trailing man has to be close, and behind the ball.
  const s = sgn(spotAt(plan.players[to]).x - spot.x);
  const path = [pt(spot.x + s * 5, spot.y - 5), pt(spot.x + s * 2.5, spot.y - 2.2), pt(spot.x - s * 4, spot.y - 0.4)];
  const out = after.some((e) => e.to === to) ? plan : setJob(plan, to, { do: "route", pts: path.map(onField), delay: 0.3 });
  return settleKind({ ...out, reads: out.reads.filter((r) => r !== to), exchanges: [...out.exchanges, { kind: "lateral", from, to, at: 0.2, afterCatch: true }] });
}

export function removeExchange(plan: PlayPlan, n: number): PlayPlan {
  const gone = plan.exchanges[n];
  if (!gone) return plan;
  // Everything after it in the same chain depended on it.
  const real = byTime(plan);
  const cut = gone.kind === "fake" || gone.afterCatch ? [gone] : real.slice(real.indexOf(gone));
  const wasPassing = plan.passer !== null;
  let players = plan.players;
  for (const e of cut) players = players.map((p, i) => (i !== e.to || e.afterCatch ? p : gone.kind === "fake" ? { ...p, job: p.next ?? ({ do: "block", style: "pass" } as OffJob), next: undefined } : { ...p, job: { do: "block", style: p.role === "WR" ? "stalk" : wasPassing ? "pass" : "run" } as OffJob, next: undefined }));
  const out: PlayPlan = { ...plan, players, exchanges: plan.exchanges.filter((e) => !cut.includes(e)), passer: gone.kind === "fake" || gone.afterCatch ? plan.passer : null };
  if (gone.kind === "fake" || gone.afterCatch) return settleKind(out);
  return endWith({ ...out, players: out.players.map((p, i) => (i === holderOf(out) ? { ...p, next: undefined, job: out.exchanges.some((e) => e.to === i) ? p.job : ({ do: "pass", depth: 7 } as OffJob) } : p)) }, wasPassing ? "throw" : "run");
}
export const setExchange = (plan: PlayPlan, n: number, change: Partial<Pick<Exchange, "at" | "kind">>): PlayPlan => settleKind({ ...plan, exchanges: plan.exchanges.map((e, k) => (k === n ? { ...e, ...change, at: Math.round(clamp(change.at ?? e.at, 0, 4) * 20) / 20 } : e)) });

/** Whether an exchange is decided on the field, and by whom. */
export function setRead(plan: PlayPlan, n: number, live: boolean): PlayPlan {
  return { ...plan, exchanges: plan.exchanges.map((e, k) => {
    if (k !== n) return e;
    const { read: _r, ...rest } = e;
    return live ? { ...rest, read: e.kind === "pitch" ? "pitch" as const : plan.passer === null ? "end" as const : "box" as const } : rest;
  }) };
}
/** Only the man who takes the snap has a read, and only off a fake to a back or a pitch. */
export const canRead = (plan: PlayPlan, e: Exchange): boolean => !e.afterCatch && e.from === plan.snapTo && plan.snapTo === 0 && ((e.kind === "fake" && plan.players[e.to].job.do === "fake") || (e.kind === "pitch" && plan.passer === null && plan.exchanges.length === 1));

/** One man's route on another, turned around when they line up on opposite sides of the ball. */
export function copyRoute(plan: PlayPlan, from: number, to: number): PlayPlan {
  const k = pathKey(plan.players[from]);
  const j = k && plan.players[from][k];
  if (!j || j.do !== "route" || isLine(to) || to === from || to === plan.passer) return plan;
  const a = spotAt(plan.players[from]);
  const b = spotAt(plan.players[to]);
  const m = a.x * b.x < 0 ? -1 : 1;
  const over = (p: Pt) => onField(pt(b.x + (p.x - a.x) * m, p.y));
  return setJob(plan, to, { ...j, pts: j.pts.map(over), ...(j.vs ? { vs: { man: j.vs.man?.map(over), zone: j.vs.zone?.map(over) } } : {}) });
}

const DEEP: RouteName[] = ["go", "post", "dig", "drag"];
/** Routes for every receiver who has nothing to do. */
export function giveRoutes(plan: PlayPlan): PlayPlan {
  const busy = new Set(plan.exchanges.flatMap((e) => (e.afterCatch ? [] : [e.from, e.to])));
  let out = plan;
  let n = 0;
  plan.players.forEach((p, i) => {
    if (i < 7 || i === plan.passer || busy.has(i) || p.role === "FB" || p.job.do === "route") return;
    if (p.role === "TE" && n >= 2) return;
    out = setRoute(out, i, DEEP[n++ % DEEP.length]);
  });
  if (!out.reads.length) out = { ...out, reads: out.players.map((p, i) => (p.job.do === "route" && i !== out.passer ? i : -1)).filter((i) => i >= 0) };
  return settleKind(out);
}

/** The last man with the ball either throws it or runs with it. Everyone else falls in line. */
export function endWith(plan: PlayPlan, how: "throw" | "run"): PlayPlan {
  const h = holderOf(plan);
  const swaps = byTime(plan);
  const last = swaps[swaps.length - 1];
  const line = (p: PlanPlayer, i: number): PlanPlayer => {
    if (!isLine(i)) return p;
    const pull = p.job.do === "block" && (p.job.style === "pull" || p.job.style === "screen");
    if (how === "throw") return pull && plan.passer !== null ? p : { ...p, job: { do: "block", style: "pass" } };
    return p.job.do === "block" && p.job.style !== "pass" ? p : { ...p, job: { do: "block", style: "run", to: pt(tenth(p.at.x + plan.side * 0.6), 3) } };
  };
  let players = plan.players.map(line);
  const man = players[h];
  if (how === "throw") {
    const depth = { do: "pass", depth: h === 0 ? 7.2 : tenth(clamp(-(ptsOf(man)[0]?.y ?? man.at.y) + 1, 5, 9)) } as OffJob;
    if (!last) players = players.map((p, i) => (i === h ? { ...p, job: p.job.do === "pass" ? p.job : { do: "pass", depth: p.at.y > -3 ? 7 : 7.4 }, next: undefined } : p));
    else players = players.map((p, i) => {
      if (i !== h) return i > 5 && p.job.do === "block" && p.job.style === "run" ? { ...p, job: { do: "block", style: "pass" } } : p;
      // He has to pull up behind the line to throw.
      const job = p.job.do === "carry" ? { ...p.job, pts: p.job.pts.filter((q, k) => k === 0 || q.y < -3).slice(0, 2) } : p.job;
      return { ...p, job, next: p.next?.do === "pass" ? p.next : depth };
    });
    const out = giveRoutes({ ...plan, players, passer: h, reads: plan.reads.filter((r) => r !== h) });
    return settleKind({ ...out, timing: last ? tenth(Math.max(plan.timing, last.at + 1.5)) : plan.timing || 1.8 });
  }
  players = players.map((p, i) => {
    if (i === h) {
      if (h === 0 && !last) return { ...p, job: { do: "carry", pts: upfield(pt(p.at.x, p.at.y), plan.side, false).map(onField) }, next: undefined };
      if (p.job.do === "carry") {
        const end = p.job.pts[p.job.pts.length - 1];
        const from = p.job.pts[0];
        return { ...p, next: undefined, job: end.y > 1 ? p.job : { do: "carry", pts: [...p.job.pts, ...upfield(end, sgn(end.x - from.x || plan.side), Math.abs(end.x) > 3)].slice(0, MAX_PTS).map(onField) } };
      }
      return { ...p, next: { do: "carry", pts: upfield(pt(p.at.x, -5), plan.side, true).map(onField) } };
    }
    if (i > 5 && p.job.do === "block" && p.job.style === "pass") return { ...p, job: blockJob(plan, i, p.role === "WR" ? "stalk" : p.role === "TE" ? "run" : "lead") };
    return p;
  });
  return settleKind({ ...plan, players, passer: null, reads: [], timing: 0, exchanges: plan.exchanges.filter((e) => !e.afterCatch) });
}

/** Who takes the snap. The exchanges start over from him. */
export function setSnap(plan: PlayPlan, i: number): PlayPlan {
  if (isLine(i) || i === plan.snapTo) return plan;
  const wasPassing = plan.passer !== null;
  const players = plan.players.map((p, k): PlanPlayer => {
    if (k === i) return { ...p, at: pt(0, -5), motion: undefined, job: wasPassing ? { do: "pass", depth: 6.5 } : { do: "carry", pts: upfield(pt(0, -5), plan.side, false) }, next: undefined };
    if (k === 0) return { ...p, at: i === 0 ? pt(0, -5) : pt(4.4, -4.6), job: { do: "block", style: "pass" }, next: undefined };
    return p;
  });
  return endWith({ ...plan, formation: plan.formation === "Empty" ? "Empty" : "Shotgun", players, snapTo: i, passer: wasPassing ? i : null, exchanges: [], reads: plan.reads.filter((r) => r !== i) }, wasPassing ? "throw" : "run");
}

/** Another formation or group of players. Everyone keeps his job and slides to his new spot. */
export function reform(plan: PlayPlan, formation: string, personnel: string): PlayPlan {
  const at = align(formation, personnel, 1);
  const roles = ["QB", "LT", "LG", "C", "RG", "RT", "RB"];
  const rb = Number(personnel[0]);
  const te = Number(personnel[1]);
  for (let k = 0; k < 5 - rb - te; k++) roles.push("WR");
  for (let k = 0; k < te; k++) roles.push("TE");
  if (rb > 1) roles.push("FB");
  const under = (p: Pt) => p.y > -3;
  const swapGun = under(plan.players[0].at) !== under(at[0]);
  const players = plan.players.map((p, i): PlanPlayer => ({ ...p, role: roles[i] as PlanPlayer["role"], at: at[i], motion: undefined, job: slide(p.job, at[i].x - spotAt(p).x), ...(p.next ? { next: slide(p.next, at[i].x - spotAt(p).x) } : {}) }));
  let out: PlayPlan = { ...plan, formation, personnel, players };
  // The first exchange happens where the quarterback is, so it moves with him.
  if (swapGun && plan.exchanges.length) {
    const chain = byTime(plan);
    const fakes = plan.exchanges.filter((e) => e.kind === "fake");
    const throws = plan.passer !== null;
    out = { ...out, exchanges: [], passer: throws ? plan.snapTo : null, players: out.players.map((p, i) => (i === plan.snapTo ? { ...p, job: { do: "pass", depth: 7 }, next: undefined } : fakes.some((e) => e.to === i) && p.next ? { ...p, job: p.next, next: undefined } : p)) };
    for (const e of chain) out = addExchange(out, e.to, e.kind);
    for (const e of fakes) out = addFake(out, e.to);
  }
  return settleKind(out);
}

/** Reads in order. A man without a route gets one when he becomes a read. */
export function setReads(plan: PlayPlan, reads: number[]): PlayPlan {
  const out = { ...plan, reads };
  const lacking = reads.find((i) => plan.players[i].job.do !== "route" && plan.players[i].next?.do !== "route");
  return settleKind(lacking === undefined ? out : { ...setRoute(out, lacking, plan.players[lacking].role === "WR" ? "go" : "flat"), reads });
}

/** A one-tap repair for a legality problem, where there is an obvious one. */
export function repair(plan: PlayPlan, issue: PlanIssue): { label: string; plan: PlayPlan } | null {
  const i = issue.who ?? -1;
  const p = plan.players[i];
  const put = (y: number) => withMan(plan, i, (m) => (m.motion ? { ...m, motion: { ...m.motion, path: [...m.motion.path.slice(0, -1), pt(spotAt(m).x, y)] } } : { ...m, at: pt(m.at.x, y) }));
  const dropRead = () => settleKind({ ...plan, reads: plan.reads.filter((r) => r !== i) });
  switch (issue.code) {
    case "line": {
      // Try each man who is off the line and keep the one that leaves the fewest problems, moving him as little as possible.
      const tries = [6, 7, 8, 9, 10].filter((k) => spotAt(plan.players[k]).y <= -1.1).map((k) => {
        const at = spotAt(plan.players[k]);
        const x = Math.abs(at.x) < 4 ? plan.side * 4.9 : at.x;
        const next = withMan(plan, k, (m) => ({ ...m, motion: undefined, at: pt(x, -0.75) }));
        return { next, score: checkPlan(next).length * 100 + Math.abs(at.y) + Math.abs(at.x - x) * 2 };
      });
      if (!tries.length) return null;
      return { label: "Put a man on the line", plan: tries.reduce((a, b) => (b.score < a.score ? b : a)).next };
    }
    case "over": return p ? { label: "Move him back", plan: put(-0.75) } : null;
    case "covered": return p ? { label: "Step him off the line", plan: put(-1.7) } : null;
    case "live": {
      let first = true;
      return { label: "Let the others get set", plan: { ...plan, players: plan.players.map((m) => { if (!m.motion?.live) return m; if (first) { first = false; return m; } return { ...m, motion: { ...m.motion, live: undefined } }; }) } };
    }
    case "forward": {
      if (!p?.motion) return null;
      const path = [p.at, ...p.motion.path];
      return { label: "Flatten the motion", plan: withMan(plan, i, (m) => ({ ...m, motion: { ...m.motion!, path: [...m.motion!.path.slice(0, -1), pt(path[path.length - 1].x, path[path.length - 2].y)] } })) };
    }
    case "reset": return { label: "Send the others earlier", plan: stagger(plan) };
    case "linemotion": return p ? { label: "Keep him still", plan: withMan(plan, i, (m) => ({ ...m, motion: undefined })) } : null;
    case "lineman":
    case "selfthrow": return { label: "Take him out of the reads", plan: dropRead() };
    case "undercenter": return { label: "Switch to Shotgun", plan: reform(plan, "Shotgun", ["10", "11", "12"].includes(plan.personnel) ? plan.personnel : "11") };
    case "noreads": return { label: "Give the receivers routes", plan: giveRoutes(plan) };
    case "passline": return p && "pts" in p.job ? { label: "Stop him behind the line", plan: withMan(plan, i, (m) => ({ ...m, job: { ...(m.job as Extract<OffJob, { do: "carry" }>), pts: ptsOf(m).filter((q, k) => k === 0 || q.y < -1) } })) } : null;
    case "selfhand":
    case "linehand":
    case "noball": {
      const n = plan.exchanges.findIndex((e) => (issue.code === "noball" ? e.from === i : issue.code === "linehand" ? e.to === i : e.from === e.to));
      return n >= 0 ? { label: "Remove that exchange", plan: endWith({ ...plan, exchanges: plan.exchanges.filter((_, k) => k !== n) }, plan.passer === null ? "run" : "throw") } : null;
    }
    case "early": {
      const n = plan.exchanges.findIndex((e) => e.kind === "pitch" && e.to === i && e.at < CLEAR);
      return n >= 0 ? { label: "Give them time", plan: { ...setExchange(plan, n, { at: CLEAR }), timing: Math.max(plan.timing, CLEAR + 1.3) } } : null;
    }
    case "nothrow": return { label: `Let the man with the ball throw`, plan: endWith(plan, "throw") };
    default: return null;
  }
}

/** Legality, plus the things that are legal but cannot work. */
export function adviceFor(plan: PlayPlan): PlanIssue[] {
  const out = checkPlan(plan);
  const t = schedule(plan);
  const last = movers(plan).find((m) => m.live);
  const late = last && movers(plan).find((m) => !m.live && m.end < last.start + SET - 0.05);
  if (late) out.push({ code: "reset", who: late.who, message: "Everyone else has to be set for a second before the man in motion leaves." });
  for (const e of plan.exchanges) {
    if (e.afterCatch || e.kind === "fake") continue;
    const a = whereAt(t[e.from], e.at);
    const b = whereAt(t[e.to], e.at);
    const far = Math.hypot(a.x - b.x, a.y - b.y);
    if (e.kind === "pitch" && e.at < CLEAR - 0.15 && byTime(plan).some((x) => x.to === e.from && x.kind === "handoff")) out.push({ code: "early", who: e.to, message: "The pitch comes before the handoff is done, so it will often be dropped." });
    if ((e.kind === "handoff" && far > 2) || far > 10) out.push({ code: "far", who: e.to, message: `They are ${Math.round(far)} yards apart for the ${e.kind}.`, fix: "Move their paths together, or make it a pitch." });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Defense

const withDef = (d: DefPlan, i: number, change: (p: DefPlanPlayer) => DefPlanPlayer): DefPlan => ({ ...d, players: d.players.map((p, k) => (k === i ? change(p) : p)) });
export function moveDef(d: DefPlan, i: number, to: Pt): DefPlan {
  const at = pt(tenth(clamp(to.x, -EDGE, EDGE)), tenth(clamp(to.y, 0.7, 28)));
  return withDef(d, i, (p) => ({ ...p, at }));
}
export function moveJob(d: DefPlan, i: number, to: Pt): DefPlan {
  return withDef(d, i, (p) => (p.job.do === "zone" ? { ...p, job: { ...p.job, at: pt(tenth(clamp(to.x, -EDGE, EDGE)), tenth(clamp(to.y, 1, 34))) } } : p.job.do === "rush" ? { ...p, job: { ...p.job, lane: pt(tenth(clamp(to.x, -14, 14)), tenth(clamp(to.y, -8, 0))) } } : p));
}
export const moveShow = (d: DefPlan, i: number, to: Pt): DefPlan => withDef(d, i, (p) => ({ ...p, show: pt(tenth(clamp(to.x, -EDGE, EDGE)), tenth(clamp(to.y, 0.7, 28))) }));
export function setDefJob(d: DefPlan, i: number, kind: "rush" | "man" | "zone" | "deep" | "spy", off: PlayPlan): DefPlan {
  const at = d.players[i].at;
  const spots = off.players.map(spotAt);
  const taken = new Set(d.players.flatMap((p, k) => (k !== i && p.job.do === "man" ? [p.job.on] : [])));
  const nearest = [6, 7, 8, 9, 10].filter((k) => spots[k]).sort((a, b) => Number(taken.has(a)) - Number(taken.has(b)) || Math.hypot(spots[a].x - at.x, spots[a].y - at.y) - Math.hypot(spots[b].x - at.x, spots[b].y - at.y))[0] ?? 6;
  const job: DefPlanPlayer["job"] = kind === "rush" ? { do: "rush", lane: pt(tenth(at.x * 0.7), -2) } : kind === "man" ? { do: "man", on: nearest } : kind === "spy" ? { do: "spy", on: 0 } : kind === "deep" ? { do: "zone", at: pt(tenth(at.x), 17), w: 18, h: 17, deep: true } : { do: "zone", at: pt(tenth(at.x), Math.max(7, tenth(at.y + 2))), w: 9, h: 8 };
  return withDef(d, i, (p) => ({ ...p, job }));
}
export const changeDef = (d: DefPlan, i: number, change: Partial<DefPlanPlayer>): DefPlan => withDef(d, i, (p) => ({ ...p, ...change }));

/** The list fields that match a drawn defense. */
export function describeDef(d: DefPlan): { call: "Run D" | "Blitz" | "Man" | "Zone"; shell: "Cover 1" | "Cover 2" | "Cover 3" | "Man Blitz" } {
  const n = (f: (p: DefPlanPlayer) => boolean) => d.players.filter(f).length;
  const rush = n((p) => p.job.do === "rush");
  const man = n((p) => p.job.do === "man");
  const deep = n((p) => p.job.do === "zone" && !!p.job.deep);
  const shell = deep >= 3 ? "Cover 3" : deep === 2 ? "Cover 2" : deep === 1 ? "Cover 1" : "Man Blitz";
  return { call: rush >= 5 ? "Blitz" : man >= 4 ? "Man" : "Zone", shell: shell === "Man Blitz" && rush < 5 ? "Cover 1" : shell };
}
export function repairDef(d: DefPlan, issue: PlanIssue, off: PlayPlan): { label: string; plan: DefPlan } | null {
  if (issue.code === "offside") return { label: "Move him back", plan: moveDef(d, issue.who!, { ...d.players[issue.who!].at, y: 0.9 }) };
  if (issue.code === "norush") {
    const near = d.players.map((p, i) => [p.at.y, i]).sort((a, b) => a[0] - b[0]).slice(0, 4);
    return { label: "Send the front four", plan: near.reduce((x, [, i]) => setDefJob(x, i, "rush", off), d) };
  }
  if (issue.code === "open") {
    const spare = d.players.findIndex((p) => p.role === "FS");
    return { label: "Drop a safety deep", plan: setDefJob(d, spare < 0 ? 10 : spare, "deep", off) };
  }
  return null;
}
