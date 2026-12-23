/** The kick itself, by hand: how steeply it leaves, how it bends, and what that looks like from the side. */
import { useMemo } from "react";
import type { SpecialPlan } from "../sim/plan/special";
import { drawnKick, kickTrack, LOFT } from "../sim/play/flight";
import { drawKick } from "./editSpecial";

const bendText = (c: number) => (Math.abs(c) < 0.05 ? "Straight" : `${Math.abs(c) > 0.66 ? "Hard" : Math.abs(c) > 0.33 ? "Some" : "Slight"} ${c < 0 ? "left" : "right"}`);
const yards = (v: number) => `${Math.round(v)} yd${Math.round(v) === 1 ? "" : "s"}`;

export function KickEditor({ plan, pow, preview, drop }: { plan: SpecialPlan; /** The leg of the man who will kick it, 0 to 1. */ pow: number; preview: (p: SpecialPlan) => void; drop: () => void }) {
  const k = drawnKick(plan);
  const track = useMemo(() => kickTrack(plan, pow), [plan, pow]);
  if (!k || !track) return null;
  const slide = { onPointerUp: drop, onKeyUp: drop, onBlur: drop };
  const long = plan.use === "punt" ? 78 : 78;
  const start = track.pts[0].y;
  const X = (y: number) => ((y - start) / long) * 100;
  const line = track.pts.map((q, i) => `${i ? "L" : "M"}${X(q.y).toFixed(2)} ${(34 - q.h * (100 / long)).toFixed(2)}`).join("");
  const marks = [0, 10, 20, 30, 40, 50, 60].filter((y) => X(y) >= 0 && X(y) <= 99);
  const who = plan.use === "punt" ? "past the line" : "down the field";
  return (
    <div className="gp-kick">
      <svg viewBox="0 0 100 41" role="img" aria-label={`From the side: up to ${yards(track.top)} high, ${track.hang.toFixed(1)} seconds in the air, down ${yards(track.land.y)} ${who}.`}>
        <path d="M0 34h100" className="gp-kick-turf" />
        {marks.map((y) => <g key={y}><path d={`M${X(y)} 34v1.4`} className="gp-kick-turf" /><text x={X(y)} y={39.4} textAnchor="middle">{y}</text></g>)}
        <path d={line} className="gp-kick-arc" />
        <circle cx={X(track.land.y)} cy={34} r={1.3} className="gp-kick-land" />
      </svg>
      <dl><div><dt>Comes down</dt><dd>{yards(track.land.y)}</dd></div><div><dt>In the air</dt><dd>{track.hang.toFixed(1)} s</dd></div><div><dt>Highest point</dt><dd>{yards(track.top)}</dd></div></dl>
      {!track.reached && <p className="gp-kick-short" role="status">Your kicker’s leg only gets it {yards(track.land.y)} at this angle. {k.loft > 50 ? "Lower it to reach the mark." : "Bring the mark closer."}</p>}
      <div className="gp-form">
        <label>How steeply it leaves<span className="gp-range"><input type="range" min={LOFT.min} max={LOFT.max} step={1} value={k.loft} aria-valuetext={`${k.loft} degrees`} onChange={(e) => preview(drawKick(plan, { loft: Number(e.target.value) }))} {...slide} /><b>{k.loft}°</b></span></label>
        <label>How it bends<span className="gp-range"><input type="range" min={-1} max={1} step={0.1} value={k.curve} aria-valuetext={bendText(k.curve)} onChange={(e) => preview(drawKick(plan, { curve: Number(e.target.value) }))} {...slide} /><b>{bendText(k.curve)}</b></span></label>
      </div>
      <p className="gp-tip">Drag the mark on the field to move where it lands. A steep kick gives your coverage time. A low one is hard to catch cleanly but comes back faster.</p>
    </div>
  );
}
