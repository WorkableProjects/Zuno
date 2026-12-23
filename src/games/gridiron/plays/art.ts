/** What a play card draws, worked out from the plan alone. PlayArt turns this into SVG; the editor draws the same lines. */
import { motionTime } from "../sim/plan/motion";
import type { DefPlan, Exchange, OffJob, PlayPlan, Pt } from "../sim/plan/types";
import { ballTo } from "./planData";

export type Tone = "primary" | "route" | "clear" | "checkdown" | "carry" | "handled" | "block" | "fake" | "motion" | "drop";
export interface ArtLine {
  who: number;
  tone: Tone;
  /** Everything he runs through, starting where he stands. */
  pts: Pt[];
  end: "arrow" | "tee" | "stop" | "none";
}
export interface ArtSwap {
  at: Pt;
  kind: Exchange["kind"];
  from: number;
  to: number;
  t: number;
  /** Where the ball leaves, for pitches. */
  start: Pt;
}
export interface ArtModel {
  spots: Pt[];
  lines: ArtLine[];
  swaps: ArtSwap[];
  /** The man meant to end up with the ball. */
  star: number;
}

export const spotAt = (p: PlayPlan["players"][number]): Pt => (p.motion?.path.length ? p.motion.path[p.motion.path.length - 1] : p.at);
const d2 = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const lengthOf = (p: Pt[]) => p.slice(1).reduce((s, q, i) => s + d2(q, p[i]), 0);

/** The point `d` yards along a path. */
export function along(path: Pt[], d: number): Pt {
  let left = Math.max(0, d);
  for (let i = 1; i < path.length; i++) {
    const l = d2(path[i], path[i - 1]);
    if (left <= l && l > 0) return { x: path[i - 1].x + ((path[i].x - path[i - 1].x) * left) / l, y: path[i - 1].y + ((path[i].y - path[i - 1].y) * left) / l };
    left -= l;
  }
  return path[path.length - 1];
}

/** A block stops after a couple of yards; the arrow shows the direction, not the whole drive. */
function blockEnd(at: Pt, to: Pt | undefined, far: number, dir: 1 | -1): Pt {
  const t = to ?? { x: at.x, y: at.y + dir };
  const l = d2(at, t) || 1;
  const k = Math.min(1, far / l);
  return { x: at.x + (t.x - at.x) * k, y: at.y + (t.y - at.y) * k };
}

function jobLine(who: number, from: Pt, job: OffJob, tone: Tone | null): ArtLine | null {
  switch (job.do) {
    case "pass": {
      const to = { x: job.roll ? job.roll * 6.5 : from.x, y: -job.depth };
      return d2(from, to) < 0.5 ? null : { who, tone: "drop", pts: [from, to], end: "none" };
    }
    case "route": return { who, tone: tone ?? (job.role === "checkdown" ? "checkdown" : job.role === "clear" ? "clear" : "route"), pts: [from, ...job.pts], end: job.sit ? "stop" : "arrow" };
    case "carry": return { who, tone: tone ?? "handled", pts: [from, ...job.pts], end: "arrow" };
    case "fake": return { who, tone: "fake", pts: [from, ...job.pts], end: "none" };
    default: {
      if (job.style === "pass") return { who, tone: "block", pts: [from, blockEnd(from, undefined, 1.1, -1)], end: "tee" };
      if (job.style === "run") return { who, tone: "block", pts: [from, blockEnd(from, job.to, 1.9, 1)], end: "tee" };
      if (job.style === "stalk") return { who, tone: "block", pts: [from, blockEnd(from, { x: from.x * 0.94, y: from.y + 3.4 }, 3.4, 1)], end: "tee" };
      return { who, tone: "block", pts: [from, ...(job.to ? [job.to] : []), ...(job.then ?? [])], end: "tee" };
    }
  }
}

/** The closest two paths come, and how far along each one that is. */
function meeting(a: Pt[], b: Pt[]): { a: number; b: number; at: Pt; gap: number } {
  let best = { a: 0, b: 0, at: a[0], gap: Infinity };
  const la = lengthOf(a);
  const lb = lengthOf(b);
  for (let i = 0; i <= 24; i++) for (let k = 0; k <= 24; k++) {
    const p = along(a, (la * i) / 24);
    const q = along(b, (lb * k) / 24);
    const gap = d2(p, q);
    if (gap < best.gap - 0.02) best = { a: (la * i) / 24, b: (lb * k) / 24, at: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, gap };
  }
  return best;
}

const pathOf = (from: Pt, job: OffJob | undefined): Pt[] => (!job ? [from] : "pts" in job ? [from, ...job.pts] : job.do === "pass" ? [from, { x: job.roll ? job.roll * 6.5 : from.x, y: -job.depth }] : job.to ? [from, job.to, ...(job.then ?? [])] : [from]);

export function artOf(plan: PlayPlan): ArtModel {
  const spots = plan.players.map(spotAt);
  const star = ballTo(plan);
  const lines: ArtLine[] = [];
  plan.players.forEach((p, i) => {
    if (p.motion?.path.length) lines.push({ who: i, tone: "motion", pts: [p.at, ...p.motion.path], end: p.motion.live ? "arrow" : "stop" });
    const main = jobLine(i, spots[i], p.job, i === star ? (p.job.do === "route" ? "primary" : p.job.do === "carry" ? "carry" : null) : null);
    if (main) lines.push(main);
    // What he does after an exchange matters when it is part of the play: a route, a throw, a lead block or another run.
    const n = p.next;
    if (n && n.do !== "fake" && !(n.do === "block" && n.style === "pass")) {
      const from = main?.pts[main.pts.length - 1] ?? spots[i];
      const more = jobLine(i, from, n, i === star ? (n.do === "route" ? "primary" : n.do === "carry" ? "carry" : null) : null);
      if (more) lines.push(more);
    }
  });
  const swaps = plan.exchanges.map((e): ArtSwap => {
    if (e.afterCatch) {
      const a = pathOf(spots[e.from], plan.players[e.from].job);
      const b = pathOf(spots[e.to], plan.players[e.to].job);
      const start = a[a.length - 1];
      const at = b.length > 1 ? b.reduce((x, y) => (d2(y, start) < d2(x, start) ? y : x)) : b[0];
      return { at, start, kind: e.kind, from: e.from, to: e.to, t: e.at };
    }
    const m = meeting(pathOf(spots[e.from], plan.players[e.from].job), pathOf(spots[e.to], plan.players[e.to].job));
    if (e.kind === "handoff" || e.kind === "fake") return { at: m.at, start: m.at, kind: e.kind, from: e.from, to: e.to, t: e.at };
    const t = schedule(plan);
    return { start: whereAt(t[e.from], e.at), at: whereAt(t[e.to], e.at + 0.45), kind: e.kind, from: e.from, to: e.to, t: e.at };
  });
  return { spots, lines, swaps, star };
}

// ---------------------------------------------------------------------------
// The play over time, for the moving card. A sketch at walking-tape speeds, not a prediction.

export type Track = Array<[t: number, at: Pt]>;
const PACE: Record<OffJob["do"], number> = { route: 6.2, carry: 6, fake: 4.6, pass: 4.2, block: 2.6 };

/** Where every man is at each moment, 0 being the snap. Whoever takes part in an exchange is on time for it. */
export function schedule(plan: PlayPlan): Track[] {
  return plan.players.map((p, i) => {
    const from = spotAt(p);
    const track: Track = [];
    if (p.motion?.path.length) {
      const path = [p.at, ...p.motion.path];
      const time = motionTime(p.motion, p.at);
      const secs = time.start - time.end;
      const end = -time.end;
      let d = 0;
      path.forEach((q, k) => {
        d += k ? d2(q, path[k - 1]) : 0;
        track.push([end - secs + (secs * d) / Math.max(0.01, lengthOf(path)), q]);
      });
    }
    let t = 0;
    let at = from;
    track.push([0, from]);
    const walk = (job: OffJob, meet?: { t: number; d: number }) => {
      const line = jobLine(i, at, job, null);
      if (!line) return;
      const wait = job.do === "route" ? (job.delay ?? 0) : job.do === "block" && job.style === "screen" ? 0.9 : 0;
      if (wait) track.push([(t += wait), at]);
      const start = t;
      let d = 0;
      line.pts.slice(1).forEach((q, k) => {
        d += d2(q, line.pts[k]);
        const pace = PACE[job.do];
        t = meet && meet.d > 0.05 && d <= meet.d ? start + (d / meet.d) * Math.max(0.1, meet.t - start) : meet ? Math.max(start, meet.t) + (d - meet.d) / pace : start + d / pace;
        track.push([t, q]);
      });
      at = line.pts[line.pts.length - 1];
    };
    const swap = plan.exchanges.filter((e) => !e.afterCatch && (e.to === i || e.from === i)).sort((a, b) => a.at - b.at)[0];
    if (swap) {
      const other = plan.players[swap.to === i ? swap.from : swap.to];
      const m = meeting(pathOf(from, p.job), pathOf(spotAt(other), other.job));
      walk(p.job, { t: swap.at, d: m.a });
      const last = plan.exchanges.filter((e) => !e.afterCatch && (e.from === i || (e.kind === "fake" && e.to === i))).sort((a, b) => b.at - a.at)[0];
      if (p.next && (last || plan.passer === i)) {
        t = Math.max(t, last?.at ?? t);
        track.push([t, at]);
        walk(p.next);
      }
    } else {
      walk(p.job);
      if (p.next) walk(p.next);
    }
    return track;
  });
}

export function whereAt(track: Track, t: number): Pt {
  if (t <= track[0][0]) return track[0][1];
  for (let k = 1; k < track.length; k++) {
    if (t > track[k][0]) continue;
    const [t0, a] = track[k - 1];
    const [t1, b] = track[k];
    const u = t1 > t0 ? (t - t0) / (t1 - t0) : 1;
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
  }
  return track[track.length - 1][1];
}

export interface Show {
  men: Track[];
  /** From the first man in motion to a beat after the ball arrives. */
  from: number;
  to: number;
  ball(t: number): Pt & { up: number };
}
export function showOf(plan: PlayPlan): Show {
  const men = schedule(plan);
  const from = Math.min(-0.6, ...men.map((m) => m[0][0] - 0.3));
  const real = plan.exchanges.filter((e) => e.kind !== "fake" && !e.afterCatch).sort((a, b) => a.at - b.at);
  const hops: Array<{ t: number; secs: number; who: number }> = [];
  for (const e of real) hops.push({ t: e.at, secs: e.kind === "handoff" ? 0.08 : 0.45, who: e.to });
  let end = (real[real.length - 1]?.at ?? 0) + 2;
  if (plan.passer !== null && plan.reads.length) {
    const t = Math.max(plan.timing, (real[real.length - 1]?.at ?? 0) + 0.6);
    const a = whereAt(men[plan.passer], t);
    const secs = Math.max(0.3, d2(a, whereAt(men[plan.reads[0]], t + 0.8)) / 20);
    hops.push({ t, secs, who: plan.reads[0] });
    end = t + secs;
    for (const e of plan.exchanges.filter((x) => x.afterCatch)) hops.push({ t: (end += e.at + 0.3), secs: 0.35, who: e.to });
    end += 1.1;
  }
  const snap = Math.min(0.45, 0.1 + Math.abs(spotAt(plan.players[plan.snapTo]).y) * 0.04);
  const ball = (t: number) => {
    if (t <= 0) return { x: 0, y: 0, up: 0 };
    let at = whereAt(men[plan.snapTo], t);
    if (t < snap) return { x: at.x * (t / snap), y: at.y * (t / snap), up: 0 };
    for (const h of hops) {
      if (t < h.t) break;
      const to = whereAt(men[h.who], t);
      const u = Math.min(1, (t - h.t) / h.secs);
      const a = u < 1 ? at : to;
      at = { x: a.x + (to.x - a.x) * u, y: a.y + (to.y - a.y) * u };
      if (u < 1) return { ...at, up: 4 * u * (1 - u) * h.secs };
    }
    return { ...at, up: 0 };
  };
  return { men, from, to: end, ball };
}

// ---------------------------------------------------------------------------
// The window onto the field

export interface Frame { x: number; y: number; w: number; h: number }

/** The part of the field a card shows: everybody, and as much of the routes as fits at a readable size. */
export function frameOf(plan: PlayPlan, aspect: number, def?: DefPlan): Frame {
  const model = artOf(plan);
  const xs = [...model.spots, ...plan.players.map((p) => p.at)].map((p) => p.x);
  const back = def ? -5.6 : Math.min(-7.6, ...model.spots.map((p) => p.y - 1.4), ...model.lines.flatMap((l) => l.pts.map((p) => p.y - 1)));
  const far = Math.max(13, def ? 20 : 0, ...model.lines.map((l) => Math.min(22, Math.max(...l.pts.map((p) => p.y)) + 1.5)));
  let left = Math.min(-17.5, ...xs.map((x) => x - 1.6));
  let right = Math.max(17.5, ...xs.map((x) => x + 1.6));
  for (const l of model.lines) if (l.tone === "carry" || l.tone === "primary") for (const p of l.pts) { left = Math.min(left, Math.max(-22, p.x - 1.5)); right = Math.max(right, Math.min(22, p.x + 1.5)); }
  let h = far - back;
  let w = right - left;
  if (w / h > aspect) h = w / aspect;
  else w = h * aspect;
  return { x: (left + right) / 2 - w / 2, y: back, w, h };
}

/** Cuts a path where it leaves the frame, so its arrow still shows. */
export function trim(pts: Pt[], f: Frame, edge = 1): Pt[] {
  const inside = (p: Pt) => p.x >= f.x + edge && p.x <= f.x + f.w - edge && p.y >= f.y + edge && p.y <= f.y + f.h - edge;
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    if (inside(pts[i])) { out.push(pts[i]); continue; }
    let lo = 0;
    let hi = 1;
    const a = pts[i - 1];
    const b = pts[i];
    for (let k = 0; k < 18; k++) {
      const m = (lo + hi) / 2;
      if (inside({ x: a.x + (b.x - a.x) * m, y: a.y + (b.y - a.y) * m })) lo = m; else hi = m;
    }
    if (lo > 0.02) out.push({ x: a.x + (b.x - a.x) * lo, y: a.y + (b.y - a.y) * lo });
    break;
  }
  return out;
}
