import { useRef, useState } from "react";
import { useFrame } from "../upFrame";
import { Art, McShell, clamp, flavourOf, makeMeta } from "./art";
import type { ArtKind } from "./art";
import { precisionMult } from "./types";
import type { MinigameProps } from "./types";

/** PLAN.md §8.7 Alloy Heat Band numbers. */
const RISE = 35;
const FALL = 20;
const RUN_MS = 3000;
const LOCK_MS = 3000;
const WOBBLE_MS = 2000;
const DRIFT = 8;
const CENTRE = 50;

interface Flav { art: ArtKind; gauge: string; width: number; label: string; help: string }
const f = (art: ArtKind, gauge: string, width: number, label: string, tool: string): Flav => ({
  art, gauge, width, label,
  help: `${tool} · hold Space or the pointer to raise ${gauge.toLowerCase()}, release to lower it; keep it in the hatched band`,
});
const FLAVS: Record<string, Flav> = {
  pcb_desoldering: f("board", "Heat", 30, "Heat gun over the board", "Melt the solder without scorching the board"),
  ingot_smelting: f("furnace", "Heat", 12, "Furnace", "Keep the furnace in the band for pure ingots"),
  petrochemical: f("tower", "Heat", 24, "Cracking tower", "Hold the cracking tower in its band"),
  diamond_bore: f("drill", "Heat", 30, "Drill core temperature", "Vent the drill core heat"),
  desalination: f("membrane", "Pressure", 24, "Membrane pressure", "Hold membrane pressure in its band"),
  geothermal_taps: f("valve", "Pressure", 18, "Valve pressure", "Hold valve pressure; too much trips a shutdown"),
  asteroid_towing: f("tow", "Tension", 18, "Tow-line tension", "Keep the tow line taut but not snapping"),
};
const DEFAULT = FLAVS.pcb_desoldering;

export function HoldInZone(p: MinigameProps) {
  const { industry, accent, disabled, reducedMotion, assist, input, onAction } = p;
  const pm = precisionMult(p.skill);
  const fl = FLAVS[flavourOf(industry)] ?? DEFAULT;
  const unit = fl.gauge;
  const w = fl.width * (assist === 1 ? 1.5 : 1) * pm;
  const rateMul = assist === 2 ? 0.5 : 1;
  const h = useRef(0);
  const clock = useRef(0);
  const runT = useRef(0);
  const inT = useRef(0);
  const lockUntil = useRef(-1);
  const pointer = useRef(false);
  const [, setV] = useState(0);
  const [status, setStatus] = useState("");
  const phase = useRef(0);

  const centre = (t: number) => CENTRE + DRIFT * Math.sin((t / WOBBLE_MS) * Math.PI * 2 + phase.current);
  const cap = (q: number) => (assist > 0 ? Math.min(q, 0.8) : q);

  useFrame((dt) => {
    clock.current += dt;
    const locked = clock.current < lockUntil.current;
    if (lockUntil.current >= 0 && !locked) {
      lockUntil.current = -1;
      h.current = 0;
      runT.current = 0;
      inT.current = 0;
      setStatus("");
    }
    if (locked) { setV((v) => v + 1); return; }
    const c = centre(clock.current);
    const holding = !disabled && (input.spaceHeld || pointer.current);
    const s = dt / 1000;
    if (holding) {
      if (assist === 3) h.current += clamp(c - h.current, -RISE * s * 2, RISE * s * 2);
      else h.current += RISE * rateMul * s;
    } else h.current -= FALL * rateMul * s;
    h.current = clamp(h.current, 0, 100);
    if (!disabled) {
      runT.current += dt;
      if (Math.abs(h.current - c) <= w / 2) inT.current += dt;
      if (h.current >= 100) {
        const frac = clamp(inT.current / Math.max(1, runT.current), 0, 1);
        lockUntil.current = clock.current + LOCK_MS;
        setStatus("Overheated, cooling");
        onAction({ quality: cap(frac), meta: { ...makeMeta(assist), overheat: true, heatRun: inT.current / 1000 } });
      } else if (runT.current >= RUN_MS) {
        const frac = clamp(inT.current / RUN_MS, 0, 1);
        setStatus(`Run done: ${Math.round(frac * 100)}% in band`);
        onAction({ quality: cap(frac), meta: { ...makeMeta(assist), heatRun: inT.current / 1000 } });
        runT.current = 0;
        inT.current = 0;
      }
    }
    setV((v) => v + 1);
  });

  const locked = clock.current < lockUntil.current;
  const c = centre(clock.current);
  const lo = clamp(c - w / 2, 0, 100);
  const hi = clamp(c + w / 2, 0, 100);
  const state = locked ? "Overheated, cooling" : h.current < lo ? `Too cold` : h.current > hi ? "Too hot" : "In band";
  const stateWord = unit === "Heat" ? state : state.replace("Too cold", "Too low").replace("Too hot", "Too high");
  const progress = clamp(runT.current / RUN_MS, 0, 1);

  return (
    <McShell industry={industry} archetype="hold_in_zone" accent={accent} disabled={disabled} reducedMotion={reducedMotion} help={fl.help} status={status} extraClass={locked ? "up-mg-locked" : undefined}>
      <div
        className="up-mg-hold"
        onPointerDown={(e) => { if (disabled) return; pointer.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); }}
        onPointerUp={() => { pointer.current = false; }}
        onPointerCancel={() => { pointer.current = false; }}
      >
        <Art kind={fl.art} className="up-mg-hold-art" />
        <div className="up-mg-gauge-col">
          <span className="up-mg-gauge-label">{fl.label}</span>
          <div className="up-mg-vgauge" role="meter" aria-label={unit} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(h.current)}>
            <div className="up-mg-vband" style={{ bottom: `${lo}%`, height: `${hi - lo}%` }} />
            <div className="up-mg-vfill" style={{ height: `${h.current}%` }} />
            <div className="up-mg-vmark" style={{ bottom: `${h.current}%` }} />
          </div>
        </div>
        <div className="up-mg-hold-side">
          <p className={`up-mg-hold-state${locked ? " up-mg-hot" : ""}`}>{stateWord}</p>
          <p className="up-mg-hold-num">{unit} {Math.round(h.current)} · band {Math.round(lo)}–{Math.round(hi)}</p>
          <div className="up-mg-bar" aria-hidden="true"><div className="up-mg-bar-fill" style={{ width: `${progress * 100}%` }} /></div>
          <button type="button" className="up-mg-btn up-mg-hold-btn" disabled={disabled || locked} aria-pressed={input.spaceHeld}>Hold</button>
        </div>
      </div>
    </McShell>
  );
}
