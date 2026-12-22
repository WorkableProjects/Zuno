/** Draws any play plan as a card: the true alignment on the real yard line, and what everyone does. */
import { memo, useEffect, useId, useMemo, useRef } from "react";
import type { DefPlan, PlayPlan, Pt } from "../sim/plan/types";
import { artOf, frameOf, showOf, trim, whereAt, type ArtLine, type ArtModel, type ArtSwap, type Frame } from "./art";
import { planText, defText } from "./words";

export const INK = "#0C0F0D";
export const TURF = "#2F6B3A";
export const PASS = "#2F6BFF";
export const RUN = "#D6303F";
export const YELLOW = "#FAD63C";
const CHALK = "#F4F6F1";
const HALF = 160 / 6;

/** Screen coordinates: yards, with downfield up. */
export const path = (pts: Pt[]) => pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(2)} ${(-p.y).toFixed(2)}`).join("");
export const viewBox = (f: Frame) => `${f.x.toFixed(2)} ${(-(f.y + f.h)).toFixed(2)} ${f.w.toFixed(2)} ${f.h.toFixed(2)}`;

export interface OnField {
  /** Yards from the offense's own goal line. */
  los: number;
  toGo: number;
  /** Yards from the offense's left sideline. */
  ballY?: number;
}

/** Turf, yard lines, numbers, hash marks, the line of scrimmage and the line to gain. */
export const Turf = memo(function Turf({ f, on }: { f: Frame; on?: OnField }) {
  const los = on?.los ?? 35;
  const mid = HALF - (on?.ballY ?? HALF);
  const left = mid - HALF;
  const right = mid + HALF;
  const lines = [];
  for (let y = Math.ceil((los + f.y) / 5) * 5; y <= los + f.y + f.h; y += 5) {
    if (y < 0 || y > 100) continue;
    const at = -(y - los);
    lines.push(<line key={y} x1={Math.max(left, f.x)} x2={Math.min(right, f.x + f.w)} y1={at} y2={at} stroke={CHALK} strokeOpacity={y === 0 || y === 100 ? 0.9 : 0.3} strokeWidth={y === 0 || y === 100 ? 0.4 : 0.14} />);
    if (y % 10 === 0 && y > 0 && y < 100 && at - 1.2 > -(f.y + f.h) && at + 1.2 < -f.y) {
      const n = String(y > 50 ? 100 - y : y);
      for (const s of [-1, 1] as const) {
        const x = s < 0 ? Math.max(left + 1, f.x) + 1.1 : Math.min(right - 1, f.x + f.w) - 1.1;
        lines.push(<text key={`${y}${s}`} x={x} y={at} transform={`rotate(${s * -90} ${x} ${at})`} textAnchor="middle" dominantBaseline="central" className="gp-yard">{n}</text>);
      }
    }
  }
  const hash = [];
  for (let y = Math.ceil(los + f.y); y <= los + f.y + f.h; y++) if (y % 5 && y > 0 && y < 100) for (const h of [left + 23.58, right - 23.58]) hash.push(`M${h - 0.35} ${los - y}h.7`);
  const goal = los + (on?.toGo ?? 10);
  const gain = -(Math.min(100, goal) - los);
  return (
    <g>
      <rect x={f.x} y={-(f.y + f.h)} width={f.w} height={f.h} fill={TURF} />
      {/* Mown bands, five yards each. */}
      {Array.from({ length: Math.ceil(f.h / 5) + 2 }, (_, i) => Math.floor((los + f.y) / 5) + i).filter((b) => b % 2 && b >= 0 && b < 20).map((b) => <rect key={b} x={f.x} y={-(b * 5 + 5 - los)} width={f.w} height={5} fill="#000" opacity={0.07} />)}
      {los + f.y + f.h > 100 && <rect x={f.x} y={-(f.y + f.h)} width={f.w} height={los + f.y + f.h - 100} fill={INK} opacity={0.35} />}
      {los + f.y < 0 && <rect x={f.x} y={los} width={f.w} height={-(los + f.y)} fill={INK} opacity={0.35} />}
      {lines}
      <path d={hash.join("")} stroke={CHALK} strokeOpacity={0.35} strokeWidth={0.12} />
      {left > f.x && <><rect x={f.x} y={-(f.y + f.h)} width={left - f.x} height={f.h} fill={INK} opacity={0.4} /><line x1={left} x2={left} y1={-(f.y + f.h)} y2={-f.y} stroke={CHALK} strokeWidth={0.35} /></>}
      {right < f.x + f.w && <><rect x={right} y={-(f.y + f.h)} width={f.x + f.w - right} height={f.h} fill={INK} opacity={0.4} /><line x1={right} x2={right} y1={-(f.y + f.h)} y2={-f.y} stroke={CHALK} strokeWidth={0.35} /></>}
      <line x1={Math.max(left, f.x)} x2={Math.min(right, f.x + f.w)} y1={0} y2={0} stroke={CHALK} strokeWidth={0.28} data-line="scrimmage" />
      {on && goal < 100 && <line x1={Math.max(left, f.x)} x2={Math.min(right, f.x + f.w)} y1={gain} y2={gain} stroke={YELLOW} strokeWidth={0.36} data-line="gain" />}
    </g>
  );
});

const STYLE: Record<ArtLine["tone"], { color: string; w: number; dash?: string; fade?: number; cased?: boolean }> = {
  primary: { color: PASS, w: 0.44, cased: true },
  carry: { color: RUN, w: 0.44, cased: true },
  route: { color: CHALK, w: 0.3 },
  clear: { color: CHALK, w: 0.26, fade: 0.6 },
  checkdown: { color: CHALK, w: 0.28, dash: "0.9 0.55" },
  handled: { color: CHALK, w: 0.42 },
  block: { color: CHALK, w: 0.26, fade: 0.92 },
  fake: { color: CHALK, w: 0.24, dash: "0.02 0.5", fade: 0.9 },
  motion: { color: CHALK, w: 0.24, dash: "0.45 0.4" },
  drop: { color: CHALK, w: 0.2, fade: 0.55 },
};

function Tip({ pts, end, color, size = 1 }: { pts: Pt[]; end: ArtLine["end"]; color: string; size?: number }) {
  const b = pts[pts.length - 1];
  let a = pts[pts.length - 2] ?? { x: b.x, y: b.y - 1 };
  for (let k = pts.length - 2; k >= 0 && Math.hypot(b.x - a.x, b.y - a.y) < 0.1; k--) a = pts[k];
  const deg = (Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI;
  const at = `translate(${b.x.toFixed(2)} ${(-b.y).toFixed(2)}) rotate(${deg.toFixed(1)}) scale(${size})`;
  if (end === "arrow") return <path d="M0 -.75L.72 .5L0 .22L-.72 .5Z" transform={at} fill={color} stroke="none" />;
  if (end === "tee") return <path d="M-.62 0H.62" transform={at} stroke={color} strokeWidth={0.3} strokeLinecap="round" />;
  if (end === "stop") return <circle r={0.34} transform={at} fill={color} stroke="none" />;
  return null;
}

export function Lines({ model, f }: { model: ArtModel; f: Frame }) {
  // The man the play is for goes on top.
  const order = ["drop", "clear", "fake", "block", "motion", "checkdown", "route", "handled", "carry", "primary"];
  const sorted = [...model.lines].sort((a, b) => order.indexOf(a.tone) - order.indexOf(b.tone));
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {sorted.map((l, i) => {
        const s = STYLE[l.tone];
        const pts = trim(l.pts, f, s.cased ? 1.5 : 1);
        const d = path(pts);
        return (
          <g key={i} opacity={s.fade} data-who={l.who} data-tone={l.tone}>
            {s.cased && <path d={d} stroke={CHALK} strokeWidth={s.w + 0.34} />}
            <path d={d} stroke={s.color} strokeWidth={s.w} strokeDasharray={s.dash} />
            {s.cased && l.end === "arrow" && <Tip pts={pts} end="arrow" color={CHALK} size={1.55} />}
            <Tip pts={pts} end={l.end} color={s.color} size={s.cased ? 1.05 : 1} />
          </g>
        );
      })}
    </g>
  );
}

export const Football = ({ r = 0.62 }: { r?: number }) => <><ellipse rx={r} ry={r * 0.62} fill="#7B4526" stroke="#fff" strokeWidth={r * 0.24} /><path d={`M${-r * 0.35} 0H${r * 0.35}`} stroke="#fff" strokeWidth={r * 0.18} /></>;

export function Swaps({ swaps }: { swaps: ArtSwap[] }) {
  return (
    <g>
      {swaps.map((s, i) => {
        const far = s.kind === "pitch" || s.kind === "lateral";
        const mid = { x: (s.start.x + s.at.x) / 2 + (s.at.y - s.start.y) * 0.18, y: (s.start.y + s.at.y) / 2 + 0.5 };
        return (
          <g key={i} data-swap={s.kind}>
            {far && <path d={`M${s.start.x.toFixed(2)} ${(-s.start.y).toFixed(2)}Q${mid.x.toFixed(2)} ${(-mid.y).toFixed(2)} ${s.at.x.toFixed(2)} ${(-s.at.y).toFixed(2)}`} fill="none" stroke="#fff" strokeWidth={0.3} strokeDasharray="0.02 0.6" strokeLinecap="round" />}
            <g transform={`translate(${s.at.x.toFixed(2)} ${(-s.at.y).toFixed(2)})`}>{s.kind === "fake" ? <ellipse rx={0.6} ry={0.38} fill="none" stroke="#fff" strokeWidth={0.16} strokeDasharray="0.3 0.2" /> : <Football r={0.56} />}</g>
          </g>
        );
      })}
    </g>
  );
}

function Men({ plan, spots, star, mark, faint }: { plan: PlayPlan; spots: Pt[]; star?: number; mark?: number; faint?: boolean }) {
  return (
    <>
      {plan.players.map((p, i) => (
        <g key={i} data-man={i} transform={`translate(${spots[i].x.toFixed(2)} ${(-spots[i].y).toFixed(2)})`}>
          {mark === i && <circle r={1.35} fill="none" stroke="#fff" strokeWidth={0.22} strokeDasharray="0.5 0.3" />}
          {p.role === "C"
            ? <rect x={-0.66} y={-0.66} width={1.32} height={1.32} fill={faint ? "none" : CHALK} stroke={faint ? CHALK : INK} strokeWidth={0.16} />
            : <circle r={0.74} fill={faint ? "none" : i === star ? (plan.passer === null ? RUN : PASS) : CHALK} stroke={faint || i === star ? "#fff" : INK} strokeWidth={i === star && !faint ? 0.26 : 0.16} />}
        </g>
      ))}
    </>
  );
}

/** Zones, man lines, rushes and disguises. */
export function DefenseArt({ def, off, mark }: { def: DefPlan; off: Pt[]; mark?: number }) {
  return (
    <g>
      {def.players.map((p, i) => p.job.do === "zone" && (
        <rect key={i} data-zone={p.job.deep ? "deep" : "under"} x={p.job.at.x - p.job.w / 2} y={-p.job.at.y - p.job.h / 2} width={p.job.w} height={p.job.h} rx={Math.min(p.job.w, p.job.h) * 0.4} fill={p.job.deep ? PASS : CHALK} fillOpacity={p.job.deep ? 0.36 : 0.17} stroke={CHALK} strokeOpacity={0.55} strokeWidth={0.16} />
      ))}
      <g fill="none" strokeLinecap="round" stroke={CHALK}>
        {def.players.map((p, i) => {
          const j = p.job;
          if (j.do === "man" || j.do === "spy") {
            const to = off[j.on];
            return to && <path key={i} data-cover={j.on} d={path([p.at, to])} strokeWidth={0.22} strokeDasharray={j.do === "spy" ? "0.02 0.5" : "0.7 0.45"} />;
          }
          if (j.do === "zone") return <path key={i} d={path([p.at, j.at])} strokeWidth={0.18} opacity={0.55} />;
          const end = { x: j.lane.x, y: Math.min(-1.6, j.lane.y) };
          return (
            <g key={i} data-rush={i}>
              <path d={path([p.at, end])} strokeWidth={0.5} />
              <Tip pts={[p.at, end]} end="arrow" color={CHALK} size={1.05} />
              <path d={path([p.at, end])} stroke={RUN} strokeWidth={0.26} />
              <Tip pts={[p.at, end]} end="arrow" color={RUN} size={0.68} />
            </g>
          );
        })}
      </g>
      {def.players.map((p, i) => (
        <g key={i} data-defender={i}>
          {p.show && <><path d={path([p.show, p.at])} stroke={CHALK} strokeWidth={0.18} strokeDasharray="0.3 0.35" /><circle cx={p.show.x} cy={-p.show.y} r={0.7} fill="none" stroke={CHALK} strokeWidth={0.16} strokeDasharray="0.35 0.25" /></>}
          {mark === i && <circle cx={p.at.x} cy={-p.at.y} r={1.35} fill="none" stroke="#fff" strokeWidth={0.22} strokeDasharray="0.5 0.3" />}
          <path d={`M${p.at.x - 0.82} ${-p.at.y - 0.62}h1.64l-.82 1.5z`} fill={INK} stroke="#fff" strokeWidth={0.17} strokeLinejoin="round" />
        </g>
      ))}
    </g>
  );
}

const still = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Moves the men and the ball on a drawn card, by hand, so nothing re-renders. */
export function usePlayback(root: React.RefObject<SVGSVGElement | null>, plan: PlayPlan, on: boolean) {
  useEffect(() => {
    const svg = root.current;
    if (!on || !svg || still()) return;
    const show = showOf(plan);
    const men = Array.from(svg.querySelectorAll<SVGGElement>("[data-man]"));
    const ball = svg.querySelector<SVGGElement>("[data-ball]");
    const home = men.map((m) => m.getAttribute("transform") ?? "");
    let raf = 0;
    let begin = -1;
    const place = (el: SVGGElement, x: number, y: number) => el.setAttribute("transform", `translate(${x.toFixed(2)} ${(-y).toFixed(2)})`);
    const frame = (now: number) => {
      if (begin < 0) begin = now;
      const t = show.from + (((now - begin) / 1000) % (show.to - show.from + 0.9));
      men.forEach((m, i) => { const p = whereAt(show.men[i], Math.min(t, show.to)); place(m, p.x, p.y); });
      if (ball) {
        const b = show.ball(Math.min(t, show.to));
        place(ball, b.x + 0.5, b.y + b.up + 0.3);
      }
      raf = requestAnimationFrame(frame);
    };
    if (ball) ball.style.display = "";
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      men.forEach((m, i) => m.setAttribute("transform", home[i]));
      if (ball) ball.style.display = "none";
    };
  }, [root, plan, on]);
}

export interface PlayArtProps {
  plan: PlayPlan;
  /** Show this defense over a faint offense instead of the play itself. */
  def?: DefPlan;
  on?: OnField;
  aspect?: number;
  /** Run the motion, the exchanges and the throw. Does nothing for people who asked for less motion. */
  animate?: boolean;
  /** Ring round a player worth noticing. */
  mark?: number;
  /** Read aloud. Leave out where the text next to the art already says it. */
  label?: boolean;
}

export const PlayArt = memo(function PlayArt({ plan, def, on, aspect = 1.8, animate = false, mark, label = false }: PlayArtProps) {
  const ref = useRef<SVGSVGElement>(null);
  const id = useId();
  const model = useMemo(() => artOf(plan), [plan]);
  const f = useMemo(() => frameOf(plan, aspect, def), [plan, aspect, def]);
  usePlayback(ref, plan, animate && !def);
  return (
    <svg ref={ref} className="gp-art" viewBox={viewBox(f)} preserveAspectRatio="xMidYMid slice" role={label ? "img" : undefined} aria-labelledby={label ? id : undefined} aria-hidden={label ? undefined : true} data-plan={plan.id}>
      {label && <title id={id}>{def ? defText(def) : planText(plan)}</title>}
      <Turf f={f} on={on} />
      {def ? (
        <><g opacity={0.6}><Men plan={plan} spots={model.spots} faint /></g><DefenseArt def={def} off={model.spots} mark={mark} /></>
      ) : (
        <>
          <Lines model={model} f={f} />
          <Swaps swaps={model.swaps} />
          <Men plan={plan} spots={model.spots} star={model.star} mark={mark} />
          <g data-ball="" style={{ display: "none" }}><Football r={0.7} /></g>
        </>
      )}
    </svg>
  );
});
