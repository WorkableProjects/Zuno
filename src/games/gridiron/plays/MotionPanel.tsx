/** Who moves before the snap, where, how fast and when. Any number of men, on one timeline that ends at the snap. */
import { useRef } from "react";
import { Plus, X } from "lucide-react";
import { MAX_SET, movers, motionTime, SET } from "../sim/plan/motion";
import type { Motion, MotionKind, PlayPlan } from "../sim/plan/types";
import { GROUP_MOTIONS, groupMotion, isLine, MOTION_NAMES, setMotion, setMotionPts, setMotionTiming } from "./editPlan";
import { spotName } from "./words";

export function MotionPanel({ plan, who, onSelect, onChange, onPreview, onDrop }: { plan: PlayPlan; who: number; onSelect: (i: number) => void; onChange: (p: PlayPlan) => void; onPreview: (p: PlayPlan) => void; onDrop: () => void }) {
  const list = movers(plan);
  const span = Math.max(4, Math.ceil(list.reduce((n, m) => Math.max(n, m.start), 0) + 0.5));
  const free = plan.players.map((_, i) => i).filter((i) => !isLine(i) && i !== plan.snapTo && !plan.players[i].motion);
  const grab = useRef<{ x: number; set: number } | null>(null);
  const track = useRef<HTMLDivElement>(null);
  const left = (t: number) => `${(1 - t / span) * 100}%`;
  return (
    <div className="gp-motion">
      <fieldset><legend>Move several men</legend>
        <div className="gp-kit">{GROUP_MOTIONS.map((g) => <button key={g.id} type="button" onClick={() => onChange(groupMotion(plan, g.id))}><b>{g.name}</b><span>{g.note}</span></button>)}</div>
      </fieldset>
      <fieldset><legend>Who moves, and when</legend>
        {list.length ? (
          <div className="gp-mo" ref={track}>
            <div className="gp-mo-scale" aria-hidden="true">{Array.from({ length: span + 1 }, (_, s) => <i key={s} style={{ left: left(s) }}>{s ? `−${s}` : "Snap"}</i>)}</div>
            {list.map(({ who: i, start, end, live }) => {
              const m = plan.players[i].motion!;
              const put = (set: number, preview: boolean) => (preview ? onPreview : onChange)(setMotionTiming(plan, i, { set: Math.round(set * 10) / 10 }));
              return (
                <div key={i} className={`gp-mo-row${i === who ? " is-on" : ""}`}>
                  <button type="button" className="gp-mo-name" aria-pressed={i === who} onClick={() => onSelect(i)}>{spotName(plan, i)}</button>
                  <span className="gp-mo-lane">
                    <span
                      className="gp-mo-bar" data-live={live || undefined} style={{ left: left(start), width: `${((start - end) / span) * 100}%` }} role="slider" tabIndex={0} aria-label={`${spotName(plan, i)}: seconds he is set before the snap`} aria-valuemin={0} aria-valuemax={MAX_SET} aria-valuenow={end}
                      aria-valuetext={live ? `Leaves ${start.toFixed(1)} seconds before the snap and is still moving` : `Leaves ${start.toFixed(1)} seconds before the snap, set for ${end.toFixed(1)}`}
                      onPointerDown={(e) => { onSelect(i); if (live) return; e.currentTarget.setPointerCapture(e.pointerId); grab.current = { x: e.clientX, set: end }; }}
                      onPointerMove={(e) => { if (!grab.current) return; const lane = e.currentTarget.parentElement!.getBoundingClientRect().width; put(Math.min(MAX_SET, Math.max(SET, grab.current.set - ((e.clientX - grab.current.x) / lane) * span)), true); }}
                      onPointerUp={() => { if (grab.current) onDrop(); grab.current = null; }} onPointerCancel={() => { if (grab.current) onDrop(); grab.current = null; }}
                      onKeyDown={(e) => { const by = e.key === "ArrowLeft" ? 0.2 : e.key === "ArrowRight" ? -0.2 : 0; if (!by || live) return; e.preventDefault(); e.stopPropagation(); put(Math.min(MAX_SET, Math.max(SET, end + by)), false); }}
                    >{(start - end).toFixed(1)} s</span>
                  </span>
                  <span className="gp-mo-set">
                    <select aria-label={`How the ${spotName(plan, i).toLowerCase()} moves`} value={m.kind} onChange={(e) => onChange(setMotion(plan, i, e.target.value as MotionKind))}>{MOTION_NAMES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                    <select aria-label="How fast" value={m.pace ?? ""} onChange={(e) => onChange(setMotionTiming(plan, i, { pace: (e.target.value || undefined) as Motion["pace"] }))}><option value="easy">Walks</option><option value="">Jogs</option><option value="fast">Sprints</option></select>
                    <label className="gp-check"><input type="checkbox" checked={live} onChange={(e) => onChange(setMotionTiming(plan, i, { live: e.target.checked }))} />Moving at the snap</label>
                    <button type="button" className="gp-link" disabled={m.path.length >= 6} onClick={() => { const q = m.path[m.path.length - 1]; onSelect(i); onChange(setMotionPts(plan, i, [...m.path, { x: q.x + (q.x > 0 ? -3 : 3), y: q.y }])); }}>Add a point</button>
                    <button type="button" className="gp-mo-x" aria-label={`Keep the ${spotName(plan, i).toLowerCase()} still`} onClick={() => onChange(setMotion(plan, i, null))}><X size={16} aria-hidden="true" /></button>
                  </span>
                </div>
              );
            })}
          </div>
        ) : <p className="gp-tip">Nobody moves before the snap yet.</p>}
        {list.length > 0 && <p className="gp-tip">Drag a bar left to send him earlier. Tap the field to add a point to the chosen man's path, or drag its points. {motionNote(plan)}</p>}
      </fieldset>
      {free.length > 0 && <fieldset><legend>Send another man</legend>{free.map((i) => <button key={i} type="button" className="gp-chip gp-mo-add" onClick={() => { onSelect(i); onChange(setMotion(plan, i, plan.players[i].role === "TE" ? "trade" : plan.players[i].role === "RB" || plan.players[i].role === "FB" ? "shift" : "short")); }}><Plus size={14} aria-hidden="true" />{spotName(plan, i)}</button>)}</fieldset>}
    </div>
  );
}
function motionNote(plan: PlayPlan): string {
  const live = plan.players.find((p) => p.motion?.live);
  return live ? `He may leave ${motionTime(live.motion!, live.at).start.toFixed(1)} seconds before the snap, once the others have been set for one.` : "Everybody has to be set for a second before the snap, or one man may still be moving.";
}
