/** Reads plans from files and saves: anything that is not a sound plan comes back as null, and numbers are kept on the field. */
import type { DefJob, DefPlan, DefPlanPlayer, DefRole, Exchange, MotionKind, OffJob, OffRole, PlanPlayer, PlayPlan, Pt } from "../sim/plan/types";
import type { OffCall, PlayType } from "../gmTypes";
import type { QbOrders } from "../sim/brain/pocket";

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v: unknown, lo: number, hi: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v)) * 100) / 100 : or);
const text = (v: unknown, max: number, or = "") => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : or);
const idx = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 10 ? v : null);
export const MAX_PTS = 8;

const pt = (v: unknown): Pt | null => (isRec(v) && typeof v.x === "number" && typeof v.y === "number" && Number.isFinite(v.x) && Number.isFinite(v.y) ? { x: num(v.x, -26, 26, 0), y: num(v.y, -20, 50, 0) } : null);
const pts = (v: unknown): Pt[] => (Array.isArray(v) ? v.slice(0, MAX_PTS).map(pt).filter((p): p is Pt => !!p) : []);
const sideOf = (v: unknown): -1 | 1 => (v === -1 ? -1 : 1);

const OFF_ROLES: OffRole[] = ["QB", "LT", "LG", "C", "RG", "RT", "RB", "FB", "WR", "TE"];
const MOTIONS: MotionKind[] = ["jet", "orbit", "short", "across", "return", "trade", "shift"];
const STYLES = ["pass", "run", "pull", "lead", "screen", "stalk"] as const;
const ROUTE_ROLES = ["primary", "clear", "checkdown", "screen"] as const;
const DEF_ROLES: DefRole[] = ["DE", "DT", "NT", "EDGE", "LB", "CB", "NB", "FS", "SS"];

function offJob(v: unknown): OffJob | null {
  if (!isRec(v)) return null;
  if (v.do === "pass") return { do: "pass", depth: num(v.depth, 2, 15, 7), ...(v.roll === 1 || v.roll === -1 ? { roll: v.roll } : {}) };
  if (v.do === "block") {
    const style = STYLES.find((s) => s === v.style);
    if (!style) return null;
    const to = pt(v.to);
    if (!to && (style === "pull" || style === "lead" || style === "screen")) return { do: "block", style: style === "screen" ? "pass" : "run" };
    const then = pts(v.then);
    return { do: "block", style, ...(to ? { to } : {}), ...(then.length ? { then } : {}) };
  }
  const p = pts(v.pts);
  if (!p.length) return null;
  if (v.do === "carry") return { do: "carry", pts: p };
  if (v.do === "fake") return { do: "fake", pts: p };
  if (v.do !== "route") return null;
  const role = ROUTE_ROLES.find((r) => r === v.role);
  const man = isRec(v.vs) ? pts(v.vs.man) : [];
  const zone = isRec(v.vs) ? pts(v.vs.zone) : [];
  return {
    do: "route", pts: p, ...(v.sit === true ? { sit: true } : {}), ...(role ? { role } : {}), ...(typeof v.delay === "number" ? { delay: num(v.delay, 0, 3, 0) } : {}),
    ...(v.release === "in" || v.release === "out" ? { release: v.release } : {}), ...(v.stem === "hard" || v.stem === "easy" ? { stem: v.stem } : {}), ...(v.hot === true ? { hot: true } : {}), ...(v.chip === true ? { chip: true } : {}),
    ...(man.length || zone.length ? { vs: { ...(man.length ? { man } : {}), ...(zone.length ? { zone } : {}) } } : {}),
  };
}

/** The quarterback's orders, or null when there are none worth keeping. */
export function readOrders(v: unknown): QbOrders | null {
  if (!isRec(v)) return null;
  const out: QbOrders = { ...(v.run === "stay" || v.run === "go" ? { run: v.run } : {}), ...(v.pump === true ? { pump: true } : {}), ...(v.slide === "early" || v.slide === "fight" ? { slide: v.slide } : {}) };
  return Object.keys(out).length ? out : null;
}

export function readPlan(v: unknown): PlayPlan | null {
  if (!isRec(v) || !Array.isArray(v.players) || v.players.length !== 11 || !Array.isArray(v.exchanges) || !Array.isArray(v.reads)) return null;
  const players: PlanPlayer[] = [];
  for (const [i, raw] of v.players.entries()) {
    if (!isRec(raw)) return null;
    const role = OFF_ROLES.find((r) => r === raw.role);
    const at = pt(raw.at);
    const job = offJob(raw.job);
    if (!role || !at || !job || (i <= 5 ? role !== OFF_ROLES[i] : OFF_ROLES.indexOf(role) <= 5)) return null;
    const next = raw.next === undefined ? null : offJob(raw.next);
    const path = isRec(raw.motion) ? pts(raw.motion.path) : [];
    const kind = isRec(raw.motion) ? MOTIONS.find((k) => k === (raw.motion as Rec).kind) : undefined;
    players.push({ role, at, ...(kind && path.length ? { motion: { kind, path, ...((raw.motion as Rec).live === true ? { live: true } : {}), ...((raw.motion as Rec).pace === "easy" || (raw.motion as Rec).pace === "fast" ? { pace: (raw.motion as Rec).pace as "easy" | "fast" } : {}), ...(typeof (raw.motion as Rec).set === "number" ? { set: num((raw.motion as Rec).set, 1, 5, 1) } : {}) } } : {}), job, ...(next ? { next } : {}) });
  }
  const exchanges: Exchange[] = [];
  for (const raw of v.exchanges.slice(0, 8)) {
    if (!isRec(raw)) return null;
    const from = idx(raw.from);
    const to = idx(raw.to);
    const kind = (["handoff", "pitch", "lateral", "fake"] as const).find((k) => k === raw.kind);
    if (from === null || to === null || !kind) return null;
    exchanges.push({ kind, from, to, at: num(raw.at, 0, 6, 0.5), ...(raw.afterCatch === true ? { afterCatch: true } : {}), ...(raw.read === "end" || raw.read === "box" || raw.read === "pitch" ? { read: raw.read } : {}) });
  }
  const kind = (["run", "pass", "screen", "playaction", "trick"] as const).find((k) => k === v.kind);
  const personnel = text(v.personnel, 2);
  const tempo = (["hurry", "normal", "slow"] as const).find((t) => t === v.tempo);
  if (!kind || !/^\d\d$/.test(personnel)) return null;
  return {
    id: text(v.id, 64, "play"), name: text(v.name, 40, "Play"), formation: text(v.formation, 20, "Shotgun"), personnel, kind, players, exchanges,
    snapTo: idx(v.snapTo) ?? 0, passer: v.passer === null ? null : idx(v.passer), reads: [...new Set(v.reads.map(idx).filter((i): i is number => i !== null))],
    timing: num(v.timing, 0, 5, 1.8), ...(typeof v.trick === "number" ? { trick: num(v.trick, 0, 1, 0.5) } : {}), side: sideOf(v.side), ...(tempo && tempo !== "normal" ? { tempo } : {}), ...(v.count === "first" || v.count === "hard" ? { count: v.count } : {}), ...(v.slide === 1 || v.slide === -1 ? { slide: v.slide } : {}), ...(readOrders(v.qb) ? { qb: readOrders(v.qb)! } : {}),
  };
}

function defJob(v: unknown): DefJob | null {
  if (!isRec(v)) return null;
  if (v.do === "rush") return { do: "rush", lane: pt(v.lane) ?? { x: 0, y: -2 }, ...(v.contain === true ? { contain: true } : {}), ...(typeof v.delay === "number" ? { delay: num(v.delay, 0, 3, 0) } : {}), ...(v.move === "speed" || v.move === "power" || v.move === "spin" ? { move: v.move } : {}) };
  if (v.do === "zone") {
    const at = pt(v.at);
    return at && { do: "zone", at, w: num(v.w, 3, 53, 9), h: num(v.h, 3, 40, 8), ...(v.deep === true ? { deep: true } : {}), ...(v.eyes === "qb" || v.eyes === "men" ? { eyes: v.eyes } : {}) };
  }
  const on = idx(v.on);
  if (on === null) return null;
  if (v.do === "man") return { do: "man", on, ...(v.press === true ? { press: true } : {}), ...(v.shade === "in" || v.shade === "out" ? { shade: v.shade } : {}) };
  return v.do === "spy" ? { do: "spy", on } : null;
}

export function readDefPlan(v: unknown): DefPlan | null {
  if (!isRec(v) || !Array.isArray(v.players) || v.players.length !== 11) return null;
  const players: DefPlanPlayer[] = [];
  for (const raw of v.players) {
    if (!isRec(raw)) return null;
    const role = DEF_ROLES.find((r) => r === raw.role);
    const at = pt(raw.at);
    const job = defJob(raw.job);
    if (!role || !at || !job) return null;
    const show = pt(raw.show);
    players.push({ role, at, ...(show ? { show } : {}), job });
  }
  const a = isRec(v.against) && /^\d\d$/.test(text(v.against.personnel, 2)) ? { against: { formation: text(v.against.formation, 20, "Shotgun"), personnel: text(v.against.personnel, 2), side: sideOf(v.against.side) } } : {};
  return { name: text(v.name, 40, "Defense"), pkg: text(v.pkg, 12), call: text(v.call, 12), shell: text(v.shell, 12), players, ...(v.tackle === "strip" ? { tackle: "strip" as const } : {}), ...(v.keys === "run" || v.keys === "pass" ? { keys: v.keys } : {}), ...a };
}

/** Who ends up with the ball if nothing goes wrong: the first read on a pass, the last man handed it on a run. */
export function ballTo(plan: PlayPlan): number {
  if (plan.passer !== null && plan.reads.length) return plan.reads[0];
  const real = plan.exchanges.filter((e) => e.kind !== "fake" && !e.afterCatch).sort((a, b) => a.at - b.at);
  return real.length ? real[real.length - 1].to : plan.snapTo;
}

/** The furthest downfield a job goes. */
const reach = (j: OffJob | undefined) => (j && "pts" in j ? Math.max(...j.pts.map((p) => p.y)) : 0);

/** The call fields that match a drawn plan. The quick engine for unwatched games, the filters and the text all read these. */
export function describePlan(plan: PlayPlan): Pick<OffCall, "type" | "gap" | "side"> {
  const who = ballTo(plan);
  const man = plan.players[who];
  if (plan.passer === null) {
    const path = "pts" in man.job ? man.job.pts : [man.at];
    const hole = path.reduce((a, b) => (Math.abs(b.y - 0.8) < Math.abs(a.y - 0.8) ? b : a));
    const x = Math.abs(hole.x);
    return { type: "run", gap: x < 1.6 ? "A" : x < 3.4 ? "B" : x < 6 ? "C" : "D", side: hole.x < 0 ? -1 : 1 };
  }
  const depth = Math.max(reach(man.job), reach(man.next));
  const type: PlayType = plan.kind === "screen" || depth < 0.5 ? "screen" : plan.exchanges.length ? "playaction" : depth < 9 ? "short" : depth < 18 ? "medium" : "deep";
  return { type, side: man.at.x < 0 ? -1 : 1 };
}
