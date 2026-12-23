/** The ball's way through a play: who gets it from whom, when, and what the last man does with it. */
import { useRef } from "react";
import { Plus, X } from "lucide-react";
import type { ExchangeKind, PlayPlan } from "../sim/plan/types";
import { addExchange, addFake, addLateral, canRead, setRead, endWith, holderOf, isLine, removeExchange, setExchange, setSnap } from "./editPlan";
import { spotName } from "./words";

const SPAN = 4;
const KIND: Record<ExchangeKind, string> = { handoff: "Handoff", pitch: "Pitch", lateral: "Lateral", fake: "Fake handoff" };
export type Pick = "exchange" | "fake" | "lateral" | null;

/** Runs the chosen kind of exchange to a man. Shared by the list, the field and the man's own panel. */
export const giveTo = (plan: PlayPlan, pick: Pick, to: number): PlayPlan => (pick === "fake" ? addFake(plan, to) : pick === "lateral" ? addLateral(plan, to) : addExchange(plan, to));
export function canTake(plan: PlayPlan, pick: Pick, i: number): boolean {
  if (isLine(i)) return false;
  if (pick === "fake") return i !== plan.snapTo && !plan.exchanges.some((e) => e.to === i);
  if (pick === "lateral") return i !== plan.passer && i !== (plan.exchanges.filter((e) => e.afterCatch).at(-1)?.to ?? plan.reads[0]);
  return i !== holderOf(plan);
}

export function BallTrack({ plan, pick, onPick, onChange }: { plan: PlayPlan; pick: Pick; onPick: (p: Pick) => void; onChange: (p: PlayPlan, preview?: boolean) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const holder = holderOf(plan);
  const eligible = plan.players.map((_, i) => i).filter((i) => !isLine(i));
  const first = plan.exchanges.filter((e) => !e.afterCatch);
  const slide = (n: number, clientX: number, preview: boolean) => {
    const b = track.current!.getBoundingClientRect();
    onChange(setExchange(plan, n, { at: ((clientX - b.left) / b.width) * SPAN }), preview);
  };
  return (
    <section className="gp-ball" aria-label="The ball">
      <div className="gp-ball-steps">
        <label className="gp-step-card"><span>Snap to</span><select value={plan.snapTo} onChange={(e) => onChange(setSnap(plan, Number(e.target.value)))}>{eligible.map((i) => <option key={i} value={i}>{spotName(plan, i)}</option>)}</select></label>
        {plan.exchanges.map((e, n) => (
          <div key={n} className="gp-step-card" data-exchange={e.kind}>
            <span>{e.afterCatch ? "Lateral" : e.kind === "fake" ? "Fake" : <select aria-label={`Kind of exchange ${n + 1}`} value={e.kind} onChange={(v) => onChange(setExchange(plan, n, { kind: v.target.value as ExchangeKind }))}><option value="handoff">Handoff</option><option value="pitch">Pitch</option></select>}</span>
            <b>to {spotName(plan, e.to)}</b>
            {canRead(plan, e) && (
              <select aria-label={`Who decides on the ${KIND[e.kind].toLowerCase()}`} value={e.read ? "live" : ""} onChange={(v) => onChange(setRead(plan, n, v.target.value === "live"))}>
                <option value="">every time</option>
                <option value="live">{e.kind === "pitch" ? "or keeps, by the end" : plan.passer === null ? "or gives, by the end" : "or gives, by the box"}</option>
              </select>
            )}
            <button type="button" aria-label={`Remove the ${KIND[e.kind].toLowerCase()} to the ${spotName(plan, e.to).toLowerCase()}`} onClick={() => onChange(removeExchange(plan, n))}><X size={16} aria-hidden="true" /></button>
          </div>
        ))}
        {pick ? (
          <div className="gp-step-card is-open" role="group" aria-label="Who gets the ball">
            <span>{pick === "fake" ? "Fake to" : "Give it to"}</span>
            {eligible.filter((i) => canTake(plan, pick, i)).map((i) => <button key={i} type="button" className="gp-chip" onClick={() => { onChange(giveTo(plan, pick, i)); onPick(null); }}>{spotName(plan, i)}</button>)}
            <button type="button" aria-label="Cancel" onClick={() => onPick(null)}><X size={16} aria-hidden="true" /></button>
          </div>
        ) : (
          <>
            <button type="button" className="gp-tool" onClick={() => onPick("exchange")}><Plus size={16} aria-hidden="true" />Give the ball to…</button>
            {!plan.exchanges.some((e) => e.kind === "fake") && <button type="button" className="gp-tool" onClick={() => onPick("fake")}><Plus size={16} aria-hidden="true" />Fake to…</button>}
            {plan.passer !== null && plan.reads.length > 0 && <button type="button" className="gp-tool" onClick={() => onPick("lateral")}><Plus size={16} aria-hidden="true" />Lateral after the catch…</button>}
          </>
        )}
        <div className="gp-ending" role="radiogroup" aria-label={`Then the ${spotName(plan, holder).toLowerCase()}`}>
          <span>Then the {spotName(plan, holder).toLowerCase()}</span>
          <button type="button" role="radio" aria-checked={plan.passer !== null} onClick={() => plan.passer === null && onChange(endWith(plan, "throw"))}>Throws</button>
          <button type="button" role="radio" aria-checked={plan.passer === null} onClick={() => plan.passer !== null && onChange(endWith(plan, "run"))}>Runs</button>
        </div>
      </div>
      <div className="gp-time">
        <div className="gp-time-track" ref={track}>
          {[0, 1, 2, 3, 4].map((s) => <i key={s} style={{ left: `${(s / SPAN) * 100}%` }}>{s === 0 ? "Snap" : `${s} s`}</i>)}
          {first.map((e) => {
            const n = plan.exchanges.indexOf(e);
            return (
              <span key={n} className="gp-mark" style={{ left: `${(e.at / SPAN) * 100}%` }} role="slider" tabIndex={0} aria-label={`${KIND[e.kind]} to the ${spotName(plan, e.to).toLowerCase()}, seconds after the snap`} aria-valuemin={0} aria-valuemax={SPAN} aria-valuenow={e.at} aria-valuetext={`${e.at.toFixed(2)} seconds`}
                onPointerDown={(v) => v.currentTarget.setPointerCapture(v.pointerId)} onPointerMove={(v) => v.currentTarget.hasPointerCapture(v.pointerId) && slide(n, v.clientX, true)} onPointerUp={(v) => v.currentTarget.hasPointerCapture(v.pointerId) && slide(n, v.clientX, false)}
                onKeyDown={(v) => { const by = v.key === "ArrowRight" || v.key === "ArrowUp" ? 0.05 : v.key === "ArrowLeft" || v.key === "ArrowDown" ? -0.05 : 0; if (!by) return; v.preventDefault(); v.stopPropagation(); onChange(setExchange(plan, n, { at: e.at + by })); }}>
                <b>{KIND[e.kind]} {e.at.toFixed(2)}</b>
              </span>
            );
          })}
          {plan.passer !== null && (
            <span className="gp-mark is-throw" style={{ left: `${(Math.min(SPAN, plan.timing) / SPAN) * 100}%` }} role="slider" tabIndex={0} aria-label="First look to throw, seconds after the snap" aria-valuemin={0.3} aria-valuemax={SPAN} aria-valuenow={plan.timing} aria-valuetext={`${plan.timing.toFixed(1)} seconds`}
              onPointerDown={(v) => v.currentTarget.setPointerCapture(v.pointerId)}
              onPointerMove={(v) => { if (!v.currentTarget.hasPointerCapture(v.pointerId)) return; const b = track.current!.getBoundingClientRect(); onChange({ ...plan, timing: Math.round(Math.min(SPAN, Math.max(0.3, ((v.clientX - b.left) / b.width) * SPAN)) * 10) / 10 }, true); }}
              onPointerUp={() => onChange(plan)}
              onKeyDown={(v) => { const by = v.key === "ArrowRight" || v.key === "ArrowUp" ? 0.1 : v.key === "ArrowLeft" || v.key === "ArrowDown" ? -0.1 : 0; if (!by) return; v.preventDefault(); v.stopPropagation(); onChange({ ...plan, timing: Math.round(Math.min(SPAN, Math.max(0.3, plan.timing + by)) * 10) / 10 }); }}>
              <b>Throw {plan.timing.toFixed(1)}</b>
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
