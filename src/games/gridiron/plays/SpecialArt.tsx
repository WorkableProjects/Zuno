/** Draws a special teams play: who blocks, who covers, where the return goes, and where the kick is meant to land. */
import { memo, useId, useMemo } from "react";
import { BASE, kicks, manMark, placed, specialText, type SpecialPlan, type SpecialUse } from "../sim/plan/special";
import type { Pt } from "../sim/plan/types";
import { kickTrack } from "../sim/play/flight";
import type { ArtLine, ArtModel, Frame } from "./art";
import { Football, Lines, PASS, path, RUN, Turf, viewBox, type OnField } from "./PlayArt";

const CHALK = "#F4F6F1";
const INK = "#0C0F0D";
const last = <T,>(a: T[]) => a[a.length - 1];

/** The points a man runs through, for drawing and for dragging. */
export function wayOf(p: SpecialPlan, i: number): Pt[] {
  const j = p.players[i].job;
  return j.do === "return" || j.do === "route" || j.do === "carry" ? j.pts : j.do === "cover" ? (j.pts ?? []) : [];
}
/** The spots a job is about that are not on a path: a place in the wall, the gap a rusher goes for. */
export function spotOf(p: SpecialPlan, i: number): Pt | null {
  const j = p.players[i].job;
  return j.do === "wall" ? j.at : j.do === "rush" ? j.lane : null;
}

/** Who is supposed to end up with the ball. */
export function starOf(p: SpecialPlan): number {
  if (p.fake) return p.fake.passer !== null ? (p.fake.reads[0] ?? p.fake.passer) : (p.fake.give?.to ?? p.fake.snapTo);
  if (kicks(p.use)) return 0;
  if (p.swap && p.swap.kind !== "fake") return p.swap.to;
  return Math.max(0, p.players.findIndex((m) => m.job.do === "return"));
}

/** The men across from a play, lined up as they usually are, for jams and for company. */
export const facing = (use: SpecialUse): Pt[] => BASE[use === "puntret" ? "punt" : use === "kickret" ? "kickoff" : use === "fgblock" ? "fg" : use === "punt" ? "puntret" : use === "kickoff" ? "kickret" : "fgblock"].map((m) => m.at);

export function specialModel(p: SpecialPlan): ArtModel {
  const spots = p.players.map((m) => m.at);
  const star = starOf(p);
  const lines: ArtLine[] = [];
  const across = facing(p.use);
  const free = p.use === "kickoff";
  p.players.forEach((m, who) => {
    const at = m.at;
    const j = m.job;
    const line = (tone: ArtLine["tone"], pts: Pt[], end: ArtLine["end"]) => lines.push({ who, tone, pts: [at, ...pts], end });
    if (j.do === "protect") line("block", [{ x: at.x, y: at.y - 1.1 }], "tee");
    else if (j.do === "cover") line("route", j.pts?.length ? j.pts : [{ x: at.x + (j.lane !== undefined ? (j.lane - at.x * 0.45) * 0.4 : -at.x * 0.06), y: at.y + (free ? 6 : 6.5) }], "arrow");
    else if (j.do === "rush") line("carry", [j.lane], "arrow");
    else if (j.do === "jam") line("fake", [across[j.on] ?? at], "none");
    else if (j.do === "wall") line("block", [j.at], "tee");
    else if (j.do === "return" || j.do === "carry") line(who === star ? (p.fake ? "carry" : "primary") : "handled", j.pts, "arrow");
    else if (j.do === "route") line(who === star ? "primary" : "route", j.pts, "arrow");
    else if (j.do === "throw") line("drop", [{ x: j.roll ? j.roll * 6 : at.x, y: -Math.min(j.depth, -at.y + 2) }], "none");
    else if (j.do === "kick" && !p.fake) line("drop", [placed(p.use) ? { x: -0.2, y: -7.2 } : free ? { x: 0, y: 0 } : { x: at.x, y: at.y + 2.4 }], "none");
  });
  return { spots, lines, swaps: [], star };
}

/** Where the kick is aimed, as far as the picture reaches. */
export function KickPath({ p, f, pow }: { p: SpecialPlan; f: Frame; pow?: number }) {
  const track = useMemo(() => (p.aim?.to ? kickTrack(p, pow) : null), [p, pow]);
  if (!kicks(p.use) || p.fake) return null;
  if (track) return <path d={path(track.pts)} fill="none" stroke="#FAD63C" strokeWidth={0.34} strokeDasharray="1.3 0.7" strokeLinecap="round" data-kick="drawn" />;
  const from: Pt = placed(p.use) ? { x: 0, y: -7 } : p.use === "kickoff" ? { x: 0, y: 0 } : { x: p.players[0].at.x, y: p.players[0].at.y + 2.4 };
  const kind = p.aim?.kind ?? "deep";
  const way = p.aim?.way ?? 0;
  const top = f.y + f.h - 1.4;
  const full = placed(p.use) ? 40 : p.use === "punt" ? (kind === "high" ? 36 : 42) : kind === "onside" ? 11 : kind === "squib" ? 45 : kind === "short" ? 56 : 62;
  const side = way * (kind === "corner" ? 25 : kind === "onside" ? 9 : 15);
  const u = Math.min(1, (top - from.y) / (full - from.y));
  const to = { x: from.x + (side - from.x) * u, y: from.y + (full - from.y) * u };
  return <path d={path([from, to])} fill="none" stroke="#FAD63C" strokeWidth={0.34} strokeDasharray={kind === "squib" || kind === "onside" ? "0.3 0.7" : "1.3 0.7"} strokeLinecap="round" data-kick={kind} />;
}

export function specialFrame(p: SpecialPlan, aspect: number, close = false): Frame {
  const model = specialModel(p);
  const pts = [...model.spots, ...model.lines.flatMap((l) => l.pts)];
  const ys = pts.map((q) => q.y);
  const xs = pts.map((q) => q.x);
  const kicking = kicks(p.use);
  const y0 = Math.min(...ys) - 1.8;
  const y1 = Math.max(...ys) + (kicking ? (placed(p.use) ? 4 : 5) : 4);
  const [lo, hi] = [close ? y0 : kicking ? y0 : p.use === "fgblock" ? -8.6 : Math.min(y0, -2.4), p.use === "fgblock" ? Math.max(y1, 9) : y1];
  const wide = Math.max(placed(p.use) || p.use === "fgblock" ? 13 : 19, ...xs.map((x) => Math.abs(x) + 1.6));
  const [w, h] = [wide * 2, hi - lo];
  return w / h > aspect ? { x: -wide, y: lo - (w / aspect - h) / 2, w, h: w / aspect } : { x: (-h * aspect) / 2, y: lo, w: h * aspect, h };
}

/** One man: round for the side that kicks, pointed for the side that answers, as on every other card. */
export function Man({ p, i, at, star, size = 1, label = true }: { p: SpecialPlan; i: number; at: Pt; star: boolean; size?: number; label?: boolean }) {
  const side = kicks(p.use);
  const mark = label ? manMark(p, i) : "";
  const snapper = side && p.use !== "kickoff" && i === 3;
  return (
    <g data-man={i} transform={`translate(${at.x.toFixed(2)} ${(-at.y).toFixed(2)}) scale(${size})`}>
      {snapper ? <rect x={-0.66} y={-0.66} width={1.32} height={1.32} fill={CHALK} stroke={INK} strokeWidth={0.16} />
        : side ? <circle r={0.78} fill={star && p.fake ? (p.fake.passer === null ? RUN : PASS) : CHALK} stroke={star && p.fake ? "#fff" : INK} strokeWidth={0.18} />
        : <path d="M-.9 -.68h1.8l-.9 1.6z" fill={star ? PASS : INK} stroke="#fff" strokeWidth={0.2} strokeLinejoin="round" />}
      {mark && side && <text className="gp-spmark" textAnchor="middle" dominantBaseline="central" fill={star && p.fake ? "#fff" : INK}>{mark}</text>}
    </g>
  );
}

export function SwapMark({ p }: { p: SpecialPlan }) {
  if (!p.swap) return null;
  const from = Math.max(0, p.players.findIndex((m) => m.job.do === "return"));
  const [a, b] = [last(wayOf(p, from)) ?? p.players[from].at, wayOf(p, p.swap.to)[0] ?? p.players[p.swap.to].at];
  const at = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  return (
    <g>
      {p.swap.kind === "lateral" && <path d={path([a, b])} stroke="#fff" strokeWidth={0.3} strokeDasharray="0.02 0.6" strokeLinecap="round" />}
      <g transform={`translate(${at.x.toFixed(2)} ${(-at.y).toFixed(2)})`}>{p.swap.kind === "fake" ? <ellipse rx={0.9} ry={0.56} fill="none" stroke="#fff" strokeWidth={0.2} strokeDasharray="0.3 0.2" /> : <Football r={0.85} />}</g>
    </g>
  );
}

export const SpecialArt = memo(function SpecialArt({ plan, aspect = 1.8, on, label = false }: { plan: SpecialPlan; aspect?: number; on?: OnField; label?: boolean }) {
  const id = useId();
  const model = useMemo(() => specialModel(plan), [plan]);
  // Sixty yards of field do not fit an upright card, so the long ones lie on their side: the kick goes left to right.
  const lying = plan.use === "puntret" || plan.use === "kickret" || plan.use === "kickoff";
  const f = useMemo(() => specialFrame(plan, lying ? 1 / aspect : aspect), [plan, aspect, lying]);
  const size = Math.max(1, (lying ? f.w : f.h) / 26);
  const los = on?.los ?? (plan.use === "kickoff" || plan.use === "kickret" ? 35 : placed(plan.use) || plan.use === "fgblock" ? 70 : 35);
  return (
    <svg className="gp-art" viewBox={lying ? `${f.y.toFixed(2)} ${f.x.toFixed(2)} ${f.h.toFixed(2)} ${f.w.toFixed(2)}` : viewBox(f)} preserveAspectRatio="xMidYMid slice" role={label ? "img" : undefined} aria-labelledby={label ? id : undefined} aria-hidden={label ? undefined : true} data-plan={plan.id}>
      {label && <title id={id}>{specialText(plan)}</title>}
      <g transform={lying ? "rotate(90)" : undefined}>
      <Turf f={f} on={{ los, toGo: on?.toGo ?? 100, ballY: on?.ballY }} />
      {!kicks(plan.use) && <g opacity={0.45}>{facing(plan.use).map((q, i) => <circle key={i} cx={q.x} cy={-q.y} r={0.7 * size} fill="none" stroke={CHALK} strokeWidth={0.18 * size} />)}</g>}
      <KickPath p={plan} f={f} />
      <Lines model={model} f={f} />
      <SwapMark p={plan} />
      {plan.players.map((m, i) => <Man key={i} p={plan} i={i} at={m.at} star={i === model.star} size={size} />)}
      </g>
    </svg>
  );
});
