/**
 * Everything about a punt or a kickoff, by hand. The same control in the play maker and on game day: named kicks to start
 * from, the flight from the side with its top and its landing spot to drag, and a slider for each part of the strike.
 */
import { useMemo, useRef } from "react";
import { FlipHorizontal2 } from "lucide-react";
import type { SpecialPlan, Spin } from "../sim/plan/special";
import { drawnKick, kickSpread, kickTrack, LOFT } from "../sim/play/flight";
import { drawKick } from "./editSpecial";
import type { Handle } from "./FieldCanvas";
import { applyShot, SHOTS, shotOf } from "./kickShots";

export interface Leg { /** 0 to 1, and more for a leg past 99. */ pow: number; /** The furthest he may aim, yards. */ far?: number; acc: number; name?: string }
const bendText = (c: number) => (Math.abs(c) < 0.05 ? "Straight" : `${Math.abs(c) > 0.66 ? "Hard" : Math.abs(c) > 0.33 ? "Some" : "Slight"} ${c < 0 ? "left" : "right"}`);
const yards = (v: number) => `${Math.round(v)} yd${Math.round(v) === 1 ? "" : "s"}`;
const sideText = (x: number) => (Math.abs(x) < 1 ? "Middle" : `${Math.abs(Math.round(x))} ${x < 0 ? "left" : "right"}`);
const SPINS: Array<[Spin, string, string]> = [
  ["spiral", "Spiral", "Bores through the air and goes furthest."],
  ["back", "Backspin", "Sits down where it lands. Best for pinning them deep."],
  ["roll", "Topspin", "Keeps running after the bounce."],
  ["knuckle", "Knuckleball", "Wobbles late. Hard to catch, and hard to aim."],
];
/** Where it is caught, the way the players would say it. */
export const spotText = (los: number, y: number): string => {
  const at = los + y;
  return at >= 110 ? "Out of the back" : at >= 100 ? `${Math.round(at - 100)} deep in the end zone` : at > 50 ? `Their ${Math.max(1, Math.round(100 - at))}` : `Your ${Math.round(at)}`;
};
const BEND = 3.2;
/** The marks to drag on the field: where it lands, and how far its path bows out on the way. */
export function kickHandles(p: SpecialPlan, sel: string): Handle[] {
  const k = drawnKick(p);
  if (!k || !p.aim?.to) return [];
  const y0 = p.use === "punt" ? -11.5 : 0;
  const x0 = p.use === "punt" ? k.run * 6 : 0;
  return [
    { id: "land", at: k.to, shape: "zone", selected: sel === "land", label: `Where it lands: ${Math.round(k.to.y)} yards out, ${sideText(k.to.x)}` },
    { id: "bend", at: { x: (x0 + k.to.x) / 2 - k.curve * BEND, y: (y0 + k.to.y) / 2 }, shape: "point", selected: sel === "bend", label: `How it bends: ${bendText(k.curve)}` },
  ];
}
export function moveKick(p: SpecialPlan, id: string, to: { x: number; y: number }, far?: number): SpecialPlan {
  if (id === "land") return drawKick(p, { to }, far);
  const k = drawnKick(p)!;
  const mid = ((p.use === "punt" ? k.run * 6 : 0) + k.to.x) / 2;
  const c = Math.max(-1, Math.min(1, (mid - to.x) / BEND));
  return drawKick(p, { curve: Math.abs(c) < 0.06 ? 0 : Math.round(c * 20) / 20 }, far);
}

export function KickEditor({ plan, leg, los, preview, drop, change }: { plan: SpecialPlan; leg: Leg; /** The real line of scrimmage, on game day. */ los?: number; preview: (p: SpecialPlan) => void; drop: () => void; change: (p: SpecialPlan) => void }) {
  const k = drawnKick(plan);
  const track = useMemo(() => kickTrack(plan, leg.pow), [plan, leg.pow]);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<"top" | "land" | null>(null);
  if (!k || !track || (plan.use !== "punt" && plan.use !== "kickoff")) return null;
  const slide = { onPointerUp: drop, onKeyUp: drop, onBlur: drop };
  const long = 14 + (leg.far ?? 72), start = -13;
  const X = (y: number) => ((y - start) / long) * 100;
  const Y = (h: number) => 40 - h * (100 / long);
  const line = track.pts.map((q, i) => `${i ? "L" : "M"}${X(q.y).toFixed(2)} ${Y(q.h).toFixed(2)}`).join("");
  const marks = Array.from({ length: 24 }, (_, i) => i * (long > 400 ? 50 : long > 130 ? 20 : 10)).filter((y) => X(y) >= 0 && X(y) <= 99);
  const peak = track.pts.reduce((a, b) => (b.h > a.h ? b : a));
  const shot = shotOf(plan);
  const spread = kickSpread(k, leg.acc);
  const put = (more: Parameters<typeof drawKick>[1]) => drawKick(plan, more, leg.far);
  const at = (e: React.PointerEvent) => { const m = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse()); return { y: (m.x / 100) * long + start, h: Math.max(0.5, ((40 - m.y) * long) / 100) }; };
  const pull = (e: React.PointerEvent) => {
    const q = at(e);
    if (drag.current === "land") preview(put({ to: { x: k.to.x, y: q.y } }));
    // The top of the arc sets the angle: a height over a distance.
    else preview(put({ loft: (Math.atan((4 * q.h) / Math.max(10, track.land.y - track.pts[0].y)) * 180) / Math.PI }));
  };
  const Range = ({ label, value, min, max, step, text, set }: { label: string; value: number; min: number; max: number; step: number; text: string; set: (v: number) => Parameters<typeof drawKick>[1] }) => (
    <label>{label}<span className="gp-range"><input type="range" min={min} max={max} step={step} value={value} aria-valuetext={text} onChange={(e) => preview(put(set(Number(e.target.value))))} {...slide} /><b>{text}</b></span></label>
  );
  return (
    <div className="gp-kick">
      <div className="gp-shots" role="group" aria-label="Start from a kick with a name">
        {SHOTS[plan.use].map((s) => <button key={s.id} type="button" aria-pressed={shot === s.id} onClick={() => change(applyShot(plan, s))}><b>{s.name}</b><span>{s.what}</span></button>)}
      </div>
      <div className="gp-kick-side">
        <svg ref={svg} viewBox="0 0 100 47" role="img" aria-label={`From the side: up to ${yards(track.top)} high, ${track.hang.toFixed(1)} seconds in the air, down after ${yards(track.land.y)}.`}
          onPointerDown={(e) => { const q = at(e); drag.current = Math.hypot(q.y - track.land.y, q.h) < 8 ? "land" : "top"; svg.current!.setPointerCapture(e.pointerId); pull(e); e.preventDefault(); }}
          onPointerMove={(e) => { if (drag.current) pull(e); }} onPointerUp={() => { drag.current = null; drop(); }} onPointerCancel={() => { drag.current = null; drop(); }}>
          <path d="M0 40h100" className="gp-kick-turf" />
          {marks.map((y) => <g key={y}><path d={`M${X(y)} 40v1.4`} className="gp-kick-turf" /><text x={X(y)} y={45.4} textAnchor="middle">{y}</text></g>)}
          {plan.use === "punt" && <path d={`M${X(0)} 40V${Y(3)}`} className="gp-kick-line" />}
          <path d={line} className="gp-kick-arc" />
          <circle cx={X(peak.y)} cy={Y(peak.h)} r={2} className="gp-kick-top" /><circle cx={X(track.land.y)} cy={40} r={2} className="gp-kick-land" />
        </svg>
        <dl>
          <div><dt>Lands</dt><dd>{los === undefined ? yards(track.land.y) : spotText(los, track.land.y)}</dd></div>
          <div><dt>In the air</dt><dd>{track.hang.toFixed(1)} s</dd></div>
          <div><dt>Height</dt><dd>{yards(track.top)}</dd></div>
          <div><dt>Give or take</dt><dd>{yards(spread)}</dd></div>
        </dl>
      </div>
      {!track.reached && <p className="gp-kick-short" role="status">{leg.name ?? "Your kicker"} can only get it {yards(track.land.y)} like this. {k.loft > 50 ? "Lower it to reach the mark." : "Bring the mark closer."}</p>}
      <div className="gp-form gp-kick-sliders">
        {Range({ label: "How far", value: k.to.y, min: plan.use === "punt" ? 15 : 20, max: leg.far ?? 72, step: 1, text: yards(k.to.y), set: (y) => ({ to: { x: k.to.x, y } }) })}
        {Range({ label: "Which side", value: k.to.x, min: -26, max: 26, step: 1, text: sideText(k.to.x), set: (x) => ({ to: { x, y: k.to.y } }) })}
        {Range({ label: "How high", value: k.loft, min: LOFT.min, max: LOFT.max, step: 1, text: `${k.loft}°`, set: (loft) => ({ loft }) })}
        {Range({ label: "How it bends", value: k.curve, min: -1, max: 1, step: 0.05, text: bendText(k.curve), set: (curve) => ({ curve }) })}
      </div>
      <fieldset><legend>How the ball turns</legend>
        {SPINS.filter(([s]) => s !== "spiral" || plan.use === "punt").map(([s, l]) => <button key={s} type="button" className="gp-chip" aria-pressed={k.spin === s} onClick={() => change(put({ spin: s }))}>{l}</button>)}
        <p className="gp-tip">{SPINS.find(([s]) => s === k.spin)![2]}</p>
      </fieldset>
      {plan.use === "punt" && <fieldset><legend>Where he kicks from</legend>{([[-1, "Runs left"], [0, "Stands in"], [1, "Runs right"]] as const).map(([r, l]) => <button key={l} type="button" className="gp-chip" aria-pressed={k.run === r} onClick={() => change(put({ run: r }))}>{l}</button>)}{k.run !== 0 && <p className="gp-tip">Buys time and pulls the rush with him. Less sure of his spot.</p>}</fieldset>}
      <button type="button" className="gp-tool gp-kick-flip" onClick={() => change(drawKick(plan, { to: { x: -k.to.x, y: k.to.y }, curve: -k.curve, run: (-k.run || 0) as -1 | 0 | 1 }))}><FlipHorizontal2 size={17} aria-hidden="true" />Other side</button>
    </div>
  );
}
