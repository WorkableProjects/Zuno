/** Your punt or kickoff, aimed by hand before the ball is snapped. The same control as in the play maker, over the real yard lines. */
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, RotateCcw, Undo2 } from "lucide-react";
import type { Player } from "../gmTypes";
import { gmUi } from "../gmUiSfx";
import { FieldCanvas } from "../plays/FieldCanvas";
import { KickEditor, kickHandles, moveKick, type Leg } from "../plays/KickEditor";
import { KickPath } from "../plays/SpecialArt";
import { drawKick } from "../plays/editSpecial";
import { usePad } from "../plays/usePad";
import { usePlayPad } from "../control/playPad";
import { Glyph } from "../control/Glyph";
import { drawnKick, kickSpread, legOf, reachOf } from "../sim/play/flight";
import type { Aim, SpecialPlan } from "../sim/plan/special";
import "../plays/picker.css";
import "../plays/editor.css";
import "./aimKick.css";

/** Wind as a kicker feels it: metres a second downfield and to his right. */
export interface Breeze { down: number; across: number }
const of = (v: number) => Math.max(0, Math.min(1, (v - 40) / 59));
const lastKey = (key: string, use: string) => `${key}.aim.${use}`;
function lastAim(key: string, use: string): Aim | null {
  try { const a = JSON.parse(localStorage.getItem(lastKey(key, use)) ?? "null") as Aim | null; return a && typeof a.to?.x === "number" && typeof a.to?.y === "number" ? a : null; } catch { return null; }
}

export function AimKick({ start, kicker, los, breeze, storageKey, onKick, onBack }: { start: SpecialPlan; kicker: Player | undefined; los: number; breeze: Breeze; storageKey: string; onKick: (p: SpecialPlan) => void; onBack: () => void }) {
  // Past the back of the end zone there is nothing to aim at.
  const first = useMemo(() => { const p = drawKick(start, {}); const k = drawnKick(p)!; return start.use === "punt" && los + k.to.y > 96 ? drawKick(p, { to: { x: k.to.x, y: Math.max(15, 95 - los) } }) : p; }, [start, los]);
  const [past, setPast] = useState<SpecialPlan[]>([]);
  const [now, setNow] = useState(first);
  const [live, setLive] = useState<SpecialPlan | null>(null);
  const [sel, setSel] = useState("land");
  const plan = live ?? now;
  const k = drawnKick(plan)!;
  const kpw = kicker?.attrs.kpw ?? 75, far = reachOf(kpw, start.use === "punt" ? "punt" : "kickoff");
  const leg: Leg = { pow: legOf(kpw, start.use === "punt" ? "punt" : "kickoff"), far, acc: of(kicker?.attrs.kac ?? 75), name: kicker ? `${kicker.first[0]}. ${kicker.last}` : undefined };
  const change = (p: SpecialPlan) => { setPast([...past.slice(-40), now]); setNow(p); setLive(null); };
  const drop = () => { if (live) change(live); };
  const last = useMemo(() => lastAim(storageKey, start.use), [storageKey, start.use]);
  const kick = () => {
    gmUi("lockIn");
    try { localStorage.setItem(lastKey(storageKey, start.use), JSON.stringify(plan.aim)); } catch { /* only a convenience */ }
    onKick(plan.aim ? { ...plan, aim: { ...plan.aim, own: true } } : plan);
  };
  const go = useRef(kick);
  go.current = kick;
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); onBack(); }
      else if (e.key === "Enter" && !t?.closest("button")) { e.preventDefault(); e.stopImmediatePropagation(); go.current(); }
    };
    window.addEventListener("keydown", on, true);
    return () => window.removeEventListener("keydown", on, true);
  }, [onBack]);
  const pad = usePlayPad();
  // On a controller the stick or the arrows walk the mark over the field, two yards at a time.
  usePad((b) => {
    const by = { left: [-2, 0], right: [2, 0], up: [0, 2], down: [0, -2] }[b as "left"];
    if (by) change(drawKick(plan, { to: { x: Math.max(-26, Math.min(26, k.to.x + by[0])), y: Math.max(8, Math.min(far, k.to.y + by[1])) } }, far));
    else if (b === "a") go.current();
    else if (b === "b") onBack();
    else if (b === "x" && last) change(drawKick({ ...plan, aim: last }, {}, far));
  });
  // From behind the kicker to the back of the end zone.
  const top = Math.max(Math.min(80, 112 - los), k.to.y + 14);
  const box = useRef<HTMLDivElement>(null);
  const [aspect, setAspect] = useState(0.95);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const o = new ResizeObserver(() => el.clientHeight > 40 && setAspect(Math.round((el.clientWidth / el.clientHeight) * 50) / 50));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  // A wide, short box shows the half of the field the ball comes down in.
  const h = aspect > 1.3 ? Math.max(44, 58 / aspect) : Math.max(top + 17, 58 / aspect);
  const f = { x: (-h * aspect) / 2, y: top - h, w: h * aspect, h };
  const mph = Math.round(Math.hypot(breeze.down, breeze.across) * 2.237);
  const spread = kickSpread(k, leg.acc);
  return (
    <div className="gp gk" role="group" aria-label={start.use === "punt" ? "Aim your punt" : "Aim your kickoff"}>
      <div className="gk-field" ref={box}>
        <FieldCanvas f={f} los={los} toGo={100} picking={false} handles={kickHandles(plan, sel)} label="The field. Drag the mark, or move it with the arrow keys." onSelect={setSel} onMove={(id, to) => setLive(moveKick(plan, id, to, far))} onDrop={drop} onTap={(to) => change(drawKick(plan, { to }, far))} onKey={() => undefined}>
          <ellipse cx={k.to.x} cy={-k.to.y} rx={spread} ry={spread * 1.15} className="gk-spread" />
          <KickPath p={plan} f={f} pow={leg.pow} />
        </FieldCanvas>
        <p className="gk-wind">{mph < 3 ? "No wind" : <><ArrowUp size={18} aria-hidden="true" style={{ transform: `rotate(${Math.round((Math.atan2(breeze.across, breeze.down) * 180) / Math.PI)}deg)` }} />{mph} mph wind {Math.abs(breeze.down) > Math.abs(breeze.across) ? (breeze.down > 0 ? "behind you" : "in your face") : breeze.across > 0 ? "to the right" : "to the left"}</>}</p>
      </div>
      <div className="gk-side">
        <header>
          <div><h2>{start.use === "punt" ? "Aim your punt" : "Aim your kickoff"}</h2>{kicker && <p>{leg.name}, power {kicker.attrs.kpw}, accuracy {kicker.attrs.kac}</p>}</div>
          <div className="gk-tools">
            <button type="button" className="gp-tool" disabled={!past.length} onClick={() => { setNow(past[past.length - 1]); setPast(past.slice(0, -1)); setLive(null); }}><Undo2 size={17} aria-hidden="true" />Undo</button>
            {last && <button type="button" className="gp-tool" onClick={() => change(drawKick({ ...plan, aim: last }, {}, far))}><RotateCcw size={17} aria-hidden="true" />Last kick</button>}
          </div>
        </header>
        <div className="gk-panel"><KickEditor plan={plan} leg={leg} los={los} preview={setLive} drop={drop} change={change} /></div>
        {pad && <p className="gk-pad"><Glyph k="ls" size={24} /> Aim <Glyph k="cross" size={24} /> {start.use === "punt" ? "Punt" : "Kick"}{last && <><Glyph k="square" size={24} /> Last kick</>} <Glyph k="circle" size={24} /> Back</p>}
        <footer><button type="button" className="gp-tool" onClick={onBack}>Back</button><button type="button" className="gp-go gk-go" ref={(el) => el?.focus({ preventScroll: true })} onClick={kick}>{start.use === "punt" ? "Punt it" : "Kick it"}</button></footer>
      </div>
    </div>
  );
}
