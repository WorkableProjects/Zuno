import { useRef, useState } from "react";
import type { PointerEvent, WheelEvent } from "react";
import { useFrame } from "../upFrame";
import { Art, Bursts, McShell, clamp, flavourOf, makeMeta, useBursts, useCooldown, useEdge } from "./art";
import type { ArtKind } from "./art";
import { precisionMult } from "./types";
import type { MinigameProps } from "./types";

const TOL = 25;
const STEP = 2;

interface Flav { art: ArtKind; value: string; target: string; good: string; help: string }
const FLAVS: Record<string, Flav> = {
  diesel_generators: { art: "gen", value: "Generator load", target: "Grid demand", good: "Grid matched", help: "Match generator load to grid demand" },
  wafer_etching: { art: "wafer", value: "Mask offset", target: "Alignment target", good: "Mask aligned", help: "Slide the mask offset onto the alignment target" },
  cloud_racks: { art: "rack", value: "Rack load", target: "Balance target", good: "Racks balanced", help: "Balance the rack load to the target" },
};
const DEFAULT = FLAVS.diesel_generators;
const newTarget = () => 20 + Math.round(Math.random() * 60);

export function RatioDial(p: MinigameProps) {
  const { industry, accent, disabled, reducedMotion, assist, input, onAction } = p;
  const pm = precisionMult(p.skill);
  const fl = FLAVS[flavourOf(industry)] ?? DEFAULT;
  const tol = TOL * (assist === 1 ? 1.5 : 1) * pm;
  const driftMul = assist === 2 ? 0.5 : 1;
  const value = useRef(50);
  const base = useRef(60);
  const clock = useRef(0);
  const drag = useRef(false);
  const [, setV] = useState(0);
  const [status, setStatus] = useState("");
  const cd = useCooldown(1.0);
  const { bursts, spawn } = useBursts(reducedMotion);

  const target = () => clamp(base.current + 3 * driftMul * Math.sin(clock.current / 900), 0, 100);

  useFrame((dt) => {
    clock.current += dt;
    setV((v) => v + 1);
  });

  const confirm = () => {
    if (disabled || !cd()) return;
    const err = Math.abs(value.current - target());
    const raw = 1 - err / tol;
    const q = clamp(raw, 0.1, 1);
    const cap = assist > 0 ? Math.min(q, 0.8) : q;
    spawn(50, 55, q >= 0.8 ? "spark" : "dust");
    setStatus(q >= 0.85 ? `${fl.good}: ${Math.round(q * 100)}%` : `Off by ${Math.round(err)}: ${Math.round(q * 100)}%`);
    base.current = newTarget();
    onAction({ quality: cap, meta: makeMeta(assist, q >= 0.95) });
  };

  useEdge(input.arrow.presses, !disabled, () => {
    const d = input.arrow.dir;
    if (d === "left" || d === "down") value.current = clamp(value.current - STEP, 0, 100);
    else if (d === "right" || d === "up") value.current = clamp(value.current + STEP, 0, 100);
  });
  useEdge(input.enterPresses, !disabled, confirm);
  useEdge(input.spacePresses, !disabled, confirm);

  const fromPointer = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + (r.height * 100) / 120);
    const ang = clamp(Math.atan2(-dy, dx), 0, Math.PI);
    value.current = clamp((1 - ang / Math.PI) * 100, 0, 100);
  };
  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    drag.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    fromPointer(e);
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => { if (drag.current && !disabled) fromPointer(e); };
  const onUp = () => { drag.current = false; };
  const onWheel = (e: WheelEvent<SVGSVGElement>) => {
    if (disabled) return;
    value.current = clamp(value.current - Math.sign(e.deltaY) * STEP, 0, 100);
  };

  const pt = (v: number, r: number) => {
    const a = Math.PI * (1 - v / 100);
    return { x: 100 + r * Math.cos(a), y: 100 - r * Math.sin(a) };
  };
  const t = target();
  const tl = pt(clamp(t - tol, 0, 100), 80);
  const th = pt(clamp(t + tol, 0, 100), 80);
  const tip = pt(value.current, 70);
  const tm = pt(t, 88);
  const tm2 = pt(t, 62);
  const off = Math.abs(value.current - t);
  const hint = off <= 3 ? "On target" : value.current < t ? "Too low" : "Too high";

  return (
    <McShell industry={industry} archetype="ratio_dial" accent={accent} disabled={disabled} reducedMotion={reducedMotion} help={`${fl.help} · drag or scroll the dial, or Left/Right · Enter or Space confirms`} status={status}>
      <div className="up-mg-dial-wrap">
        <Art kind={fl.art} className="up-mg-dial-art" />
        <svg
          className="up-mg-dial" viewBox="0 0 200 120" role="slider" aria-label={fl.value} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value.current)} aria-valuetext={`${Math.round(value.current)} percent, target ${Math.round(t)}`}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onWheel={onWheel}
        >
          <path d="M20 100A80 80 0 0 1 180 100" fill="none" stroke="#0D111A" strokeWidth="14" strokeLinecap="round" opacity="0.15" />
          <path d={`M${tl.x} ${tl.y}A80 80 0 0 1 ${th.x} ${th.y}`} fill="none" stroke="url(#up-mg-dial-hatch)" strokeWidth="14" />
          <defs>
            <pattern id="up-mg-dial-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" fill="var(--up-accent)" /><rect width="2" height="6" fill="#0D111A" />
            </pattern>
          </defs>
          <path d="M20 100A80 80 0 0 1 180 100" fill="none" stroke="#0D111A" strokeWidth="2" />
          <line x1={tm.x} y1={tm.y} x2={tm2.x} y2={tm2.y} stroke="#0D111A" strokeWidth="4" strokeDasharray="3 2" />
          <line x1="100" y1="100" x2={tip.x} y2={tip.y} stroke="#0D111A" strokeWidth="5" strokeLinecap="round" />
          <circle cx="100" cy="100" r="8" fill="var(--up-accent)" stroke="#0D111A" strokeWidth="2" />
        </svg>
        <div className="up-mg-dial-read">
          <p>{fl.value}: <b>{Math.round(value.current)}%</b></p>
          <p>{fl.target}: <b>{Math.round(t)}%</b></p>
          <p className="up-mg-dial-hint">{hint}</p>
          <button type="button" className="up-mg-btn" onClick={confirm}>Confirm</button>
        </div>
      </div>
      <Bursts bursts={bursts} />
    </McShell>
  );
}
