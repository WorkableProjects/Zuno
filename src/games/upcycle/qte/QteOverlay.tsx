import { useId, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, ReactElement, PointerEvent as RPointerEvent } from "react";
import { useFrame } from "../upFrame";
import { useEdge } from "../minigames/art";
import type { QteProps } from "./types";
import "./qte.css";

const KEYS = ["a", "s", "d", "f", "j", "k", "l"] as const;
const HOLD_MS = 600;
const NOTCH_HALF = 0.08;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** A focused button must not also click on Space: the shell already counts Space. */
const noSpace = (e: KeyboardEvent) => { if (e.key === " ") e.preventDefault(); };

export function QteOverlay(props: QteProps) {
  const { qte, accent, reducedMotion, assist, input, onDone } = props;
  const limit = assist === 1 || assist === 2 ? 4500 : 3000;
  const titleId = useId();
  const [done, setDone] = useState(false);
  const doneRef = useRef(false);
  const left = useRef(limit);
  const [, setV] = useState(0);
  const [msg, setMsg] = useState("");
  const [shake, setShake] = useState(false);

  const finish = (ok: boolean) => {
    if (doneRef.current) return;
    doneRef.current = true;
    setDone(true);
    onDone(ok);
  };

  // hold_drag state
  const handle = useRef(0.1);
  const notch = useRef(0.3 + Math.random() * 0.45);
  const inMs = useRef(0);
  const pointerHeld = useRef(false);
  const trackEl = useRef<HTMLDivElement | null>(null);
  // key_sequence state
  const [keys] = useState(() => Array.from({ length: 3 }, () => KEYS[Math.floor(Math.random() * KEYS.length)]));
  const [idx, setIdx] = useState(0);
  const idxRef = useRef(0);
  // click_hold state
  const [spot] = useState(() => ({ x: 15 + Math.random() * 70, y: 22 + Math.random() * 56 }));
  const shiftBtn = useRef(false);
  const [shiftBtnOn, setShiftBtnOn] = useState(false);
  // mash state
  const target = assist === 1 || assist === 2 ? 8 : 12;
  const count = useRef(0);

  const kind = qte.kind;
  const holding = input.spaceHeld || pointerHeld.current;

  useFrame((dt) => {
    if (doneRef.current) return;
    left.current -= dt;
    if (kind === "hold_drag") {
      if (assist === 3 && input.spaceHeld) {
        const d = notch.current - handle.current;
        handle.current = clamp01(handle.current + Math.max(-dt * 0.0006, Math.min(dt * 0.0006, d)));
      }
      const inside = (input.spaceHeld || pointerHeld.current) && Math.abs(handle.current - notch.current) <= NOTCH_HALF;
      inMs.current = inside ? inMs.current + dt : 0;
      if (inMs.current >= HOLD_MS) { finish(true); return; }
    }
    if (left.current <= 0) { left.current = 0; setMsg("Out of time"); finish(false); return; }
    setV((v) => v + 1);
  });

  const fail = (why: string) => {
    setMsg(why);
    if (!reducedMotion) setShake(true);
    finish(false);
  };

  // hold_drag: arrows nudge the handle while Space is held
  useEdge(input.arrow.presses, kind === "hold_drag" && !done, () => {
    if (!(input.spaceHeld || pointerHeld.current)) return;
    const d = input.arrow.dir;
    if (d === "left" || d === "down") handle.current = clamp01(handle.current - 0.06);
    else if (d === "right" || d === "up") handle.current = clamp01(handle.current + 0.06);
  });

  const press = (k: string) => {
    if (doneRef.current) return;
    if (k === keys[idxRef.current]) {
      idxRef.current += 1;
      setIdx(idxRef.current);
      if (idxRef.current >= keys.length) finish(true);
    } else fail(`Wrong key: needed ${keys[idxRef.current].toUpperCase()}`);
  };
  useEdge(input.keyPresses.n, kind === "key_sequence" && !done, () => press(input.keyPresses.key.toLowerCase()));

  const shiftOn = () => input.shiftHeld || shiftBtn.current;
  const clickPoint = () => {
    if (doneRef.current) return;
    if (shiftOn()) finish(true);
    else setMsg("Hold Shift");
  };
  useEdge(input.spacePresses, kind === "click_hold" && !done, () => { if (input.shiftHeld) clickPoint(); });

  const mash = () => {
    if (doneRef.current) return;
    count.current += 1;
    setMsg("");
    if (count.current >= target) finish(true);
    else setV((v) => v + 1);
  };
  useEdge(input.spacePresses, kind === "mash" && !done, mash);

  const dragTo = (e: RPointerEvent) => {
    const r = trackEl.current?.getBoundingClientRect();
    if (!r || r.width <= 0) return;
    handle.current = clamp01((e.clientX - r.left) / r.width);
  };

  if (done) return null;

  const secs = Math.max(0, left.current / 1000);
  const inNotch = Math.abs(handle.current - notch.current) <= NOTCH_HALF;
  const heldPct = Math.round(clamp01(inMs.current / HOLD_MS) * 100);

  const root: CSSProperties = { ["--up-accent" as string]: accent };
  let control: ReactElement;
  let hint: string;
  let state = msg;

  if (kind === "hold_drag") {
    hint = assist === 3 ? "Hold Space: the handle slides in for you" : "Hold Space (or the mouse button) and drag the handle into the notch. Arrow keys nudge it";
    if (!msg) state = !holding ? "Not holding" : inNotch ? `In the notch: ${heldPct}%` : "Holding: move into the notch";
    control = (
      <div
        ref={trackEl}
        className="up-qte-track"
        data-testid="qte-track"
        onPointerDown={(e) => { pointerHeld.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); dragTo(e); }}
        onPointerMove={(e) => { if (pointerHeld.current) dragTo(e); }}
        onPointerUp={() => { pointerHeld.current = false; }}
        onPointerCancel={() => { pointerHeld.current = false; }}
      >
        <div className="up-qte-notch" data-in={inNotch} style={{ left: `${(notch.current - NOTCH_HALF) * 100}%`, width: `${NOTCH_HALF * 200}%` }} />
        <button type="button" className="up-qte-handle" aria-label="Handle" style={{ left: `${handle.current * 100}%` }} onKeyDown={noSpace} onKeyUp={noSpace} />
      </div>
    );
  } else if (kind === "key_sequence") {
    hint = "Press the keys in order, or click them";
    if (!msg) state = idx === 0 ? `Next key: ${keys[0].toUpperCase()}` : `${idx} of ${keys.length} done. Next key: ${keys[idx].toUpperCase()}`;
    control = (
      <div className="up-qte-keys" role="group" aria-label="Key sequence">
        {keys.map((k, i) => (
          <button key={i} type="button" className="up-qte-btn up-qte-key" data-state={i < idx ? "done" : i === idx ? "next" : "wait"} aria-label={`Key ${k.toUpperCase()}${i < idx ? ", done" : i === idx ? ", next" : ""}`} onClick={() => press(k)} onKeyDown={noSpace} onKeyUp={noSpace}>
            {k.toUpperCase()}{i < idx ? " \u2713" : ""}
          </button>
        ))}
      </div>
    );
  } else if (kind === "click_hold") {
    hint = "Hold Shift and click the marked point. Space also clicks while Shift is held";
    if (!msg) state = shiftOn() ? "Shift held: click the point" : "Shift not held";
    control = (
      <div>
        <div className="up-qte-arena">
          <button type="button" className="up-qte-btn up-qte-point" style={{ left: `${spot.x}%`, top: `${spot.y}%` }} aria-label="Marked point" onClick={clickPoint} onKeyDown={noSpace} onKeyUp={noSpace}>Click</button>
        </div>
        <button
          type="button"
          className="up-qte-btn"
          style={{ marginTop: 8 }}
          aria-pressed={shiftBtnOn}
          onPointerDown={() => { shiftBtn.current = true; setShiftBtnOn(true); }}
          onPointerUp={() => { shiftBtn.current = false; setShiftBtnOn(false); }}
          onPointerLeave={() => { shiftBtn.current = false; setShiftBtnOn(false); }}
          onKeyDown={noSpace}
          onKeyUp={noSpace}
        >
          Hold for Shift (touch)
        </button>
      </div>
    );
  } else {
    hint = `Tap Space or the button ${target} times`;
    if (!msg) state = `${count.current} / ${target}`;
    control = (
      <button type="button" className="up-qte-btn up-qte-big" onClick={mash} onKeyDown={noSpace} onKeyUp={noSpace}>
        Tap! {count.current} / {target}
      </button>
    );
  }

  return (
    <div className={`up-qte${reducedMotion ? " up-qte-calm" : ""}`} role="alertdialog" aria-labelledby={titleId} aria-modal="false" style={root}>
      <div className={`up-qte-card${shake ? " up-qte-shake" : ""}`}>
        <p id={titleId} className="up-qte-title">{qte.prompt}</p>
        <div className="up-qte-time">
          <div className="up-qte-timebar" aria-hidden="true"><div className="up-qte-timefill" style={{ width: `${(left.current / limit) * 100}%` }} /></div>
          <span className="up-qte-secs" role="timer" aria-label="Time left">{secs.toFixed(1)}s</span>
        </div>
        {control}
        <p className="up-qte-state" role="status" aria-live="assertive">{state || "\u00a0"}</p>
        <p className="up-qte-hint">{hint}</p>
      </div>
    </div>
  );
}
