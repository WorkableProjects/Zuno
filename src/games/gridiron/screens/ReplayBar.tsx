/** A replay in your own hands: play and stop, drag through it, frame by frame, how fast, from where, and which play. */
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, Repeat, RotateCcw, SkipBack, StepBack, StepForward } from "lucide-react";
import type { PlayLogEvent } from "../sim/log/playlog";
import { bit, stick, type Btn } from "../sim/control/pad";
import { usePadFeed, usePlayPad } from "../control/playPad";
import { Glyph } from "../control/Glyph";
import type { useGameFlow } from "../broadcast/useGameFlow";
import "./replayBar.css";

type Flow = ReturnType<typeof useGameFlow>;
const FRAME = 1 / 30, SPEEDS = [0.1, 0.25, 0.5, 1, 2] as const, SPEED_NAME: Record<number, string> = { 0.1: "1/10", 0.25: "1/4", 0.5: "1/2", 1: "Full", 2: "2x" };
const CAMERAS = [["replay", "Best angle"], ["orbit", "Free"], ["sideline", "Broadcast"], ["behind", "Behind"]] as const;
const MARKS: Partial<Record<PlayLogEvent["kind"], string>> = { snap: "Snap", handoff: "Handoff", throw: "Throw", catch: "Catch", interception: "Picked off", fumble: "Fumble", sack: "Sack", touchdown: "Touchdown", kick: "Kick", down: "Down" };
const clock = (t: number) => t.toFixed(1);
export function ReplayBar({ f }: { f: Flow }) {
  const [plays, setPlays] = useState(false), pad = usePlayPad(), stopped = f.paused || f.replayOver, len = Math.max(0.1, f.replayLength), at = Math.min(f.time, len), films = f.onFilm(), now = useRef(f), was = useRef(true), held = useRef(0), push = useRef(0);
  now.current = f;
  const marks = f.marks.filter((e, i, all) => MARKS[e.kind] && all.findIndex((x) => x.kind === e.kind) === i && e.t <= len);
  const step = (by: number) => f.seekReplay(at + by, true);
  const speed = (by: number) => { const i = SPEEDS.indexOf(now.current.replaySpeed as 1); now.current.setReplaySpeed(SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, (i < 0 ? 2 : i) + by))]); };
  const other = (by: number) => { const k = now.current, list = k.onFilm(), i = list.findIndex((r) => r === k.watching); const r = list[(i + by + list.length) % list.length]; if (r) k.replay(r); };
  const camera = () => { const k = now.current; if (k.solid) k.setReplayCamera(CAMERAS[(CAMERAS.findIndex((c) => c[0] === k.replayCamera) + 1) % CAMERAS.length][0]); };
  usePadFeed(true, (s) => {
    const k = now.current, pressed = (b: Btn) => !!(s.b & bit(b)) && !(held.current & bit(b));
    const go = { cross: () => k.playReplay(), circle: () => k.backToLive(), square: () => k.seekReplay(0, false), triangle: camera, l1: () => k.seekReplay(Math.min(k.time, k.replayLength) - FRAME, true), r1: () => k.seekReplay(k.time + FRAME, true), up: () => speed(1), down: () => speed(-1), left: () => other(1), right: () => other(-1) } as Partial<Record<Btn, () => void>>;
    // What was down when it opened has to come up first.
    if (was.current) { if (!s.b) was.current = false; held.current = s.b; return; }
    for (const b of Object.keys(go) as Btn[]) if (pressed(b)) go[b]!();
    held.current = s.b;
    // A thumb that is held is one reading: the loop below keeps it going.
    push.current = stick(s.lx, s.ly).x + (s.b & bit("r2") ? 1 : 0) - (s.b & bit("l2") ? 1 : 0);
  });
  useEffect(() => {
    let raf = 0, was = performance.now();
    const turn = (t: number) => { const dt = Math.min(0.1, (t - was) / 1000), x = push.current, k = now.current; was = t; if (Math.abs(x) > 0.05) k.seekReplay(k.time + x * Math.abs(x) * 2.4 * dt, true); raf = requestAnimationFrame(turn); };
    raf = requestAnimationFrame(turn);
    return () => cancelAnimationFrame(raf);
  }, []);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null, k = now.current;
      if (el?.closest("input, select, textarea")) return;
      const go: Record<string, () => void> = { " ": k.playReplay, ArrowLeft: () => k.seekReplay(k.time - (e.shiftKey ? FRAME : 0.5), true), ArrowRight: () => k.seekReplay(k.time + (e.shiftKey ? FRAME : 0.5), true), ",": () => k.seekReplay(k.time - FRAME, true), ".": () => k.seekReplay(k.time + FRAME, true), "0": () => k.seekReplay(0, false) };
      const what = go[e.key];
      if (!what || (e.key === " " && el?.closest("button"))) return;
      e.preventDefault(); e.stopImmediatePropagation(); what();
    };
    window.addEventListener("keydown", on, true);
    return () => window.removeEventListener("keydown", on, true);
  }, []);
  const name = f.replayOver ? "Play again" : stopped ? "Play" : "Stop";
  return (
    <div className="rb" role="group" aria-label="Replay controls">
      {plays && films.length > 1 && <ul className="rb-plays" aria-label="Plays on film">{films.map((r) => <li key={r.n}><button type="button" aria-pressed={r === f.watching} onClick={() => { f.replay(r); setPlays(false); }}><b>Q{r.quarter} {Math.floor(r.clock / 60)}:{String(Math.floor(r.clock % 60)).padStart(2, "0")}</b><span>{r.text}</span></button></li>)}</ul>}
      <div className="rb-line">
        <span className="rb-time">{clock(at)}</span>
        <div className="rb-track">
          <input type="range" min={0} max={len} step={0.01} value={at} onChange={(e) => f.seekReplay(Number(e.target.value), true)} aria-label="Where in the play" aria-valuetext={`${clock(at)} of ${clock(len)} seconds`} style={{ "--at": `${(at / len) * 100}%` } as React.CSSProperties} />
          <div className="rb-marks">{marks.map((e) => <button key={e.kind} type="button" tabIndex={-1} style={{ left: `${(e.t / len) * 100}%` }} onClick={() => f.seekReplay(Math.max(0, e.t - 0.15), true)}><i aria-hidden="true" /><span>{MARKS[e.kind]}</span></button>)}</div>
        </div>
        <span className="rb-time">{clock(len)}</span>
      </div>
      <div className="rb-row">
        <div className="rb-go">
          <button type="button" onClick={() => f.seekReplay(0, false)} aria-label="From the start"><SkipBack size={20} aria-hidden="true" /></button>
          <button type="button" onClick={() => step(-FRAME)} aria-label="One frame back"><StepBack size={20} aria-hidden="true" /></button>
          <button type="button" className="rb-play" autoFocus onClick={f.playReplay} aria-label={name}>{f.replayOver ? <RotateCcw size={24} aria-hidden="true" /> : stopped ? <Play size={24} aria-hidden="true" /> : <Pause size={24} aria-hidden="true" />}<span>{name}</span></button>
          <button type="button" onClick={() => step(FRAME)} aria-label="One frame on"><StepForward size={20} aria-hidden="true" /></button>
          <button type="button" aria-pressed={f.replayLoop} onClick={() => f.setReplayLoop(!f.replayLoop)} aria-label="Over and over"><Repeat size={19} aria-hidden="true" /></button>
        </div>
        <div className="rb-seg" role="group" aria-label="Speed">{SPEEDS.map((x) => <button key={x} type="button" aria-pressed={f.replaySpeed === x} onClick={() => f.setReplaySpeed(x)}>{SPEED_NAME[x]}</button>)}</div>
        {f.solid && <div className="rb-seg" role="group" aria-label="Camera">{CAMERAS.map(([k, t]) => <button key={k} type="button" aria-pressed={f.replayCamera === k} onClick={() => f.setReplayCamera(k)}>{t}</button>)}</div>}
        {films.length > 1 && <div className="rb-seg"><button type="button" onClick={() => other(1)} aria-label="The play before"><ChevronLeft size={18} aria-hidden="true" /></button><button type="button" aria-expanded={plays} onClick={() => setPlays(!plays)}>Plays, {films.length}</button><button type="button" onClick={() => other(-1)} aria-label="The play after"><ChevronRight size={18} aria-hidden="true" /></button></div>}
        <button type="button" className="rb-live" onClick={f.backToLive}>Back to live</button>
      </div>
      {f.solid && f.replayCamera === "orbit" && <p className="rb-tip">Drag the picture to go round, scroll or pinch to get closer.</p>}
      {pad && <p className="rb-tip rb-pad"><span><Glyph k="cross" size={20} />Play, stop</span><span><Glyph k="ls" size={20} />Drag</span><span><Glyph k="l1" size={20} /><Glyph k="r1" size={20} />Frame</span><span><Glyph k="up" size={20} /><Glyph k="down" size={20} />Speed</span><span><Glyph k="triangle" size={20} />Camera</span><span><Glyph k="left" size={20} /><Glyph k="right" size={20} />Other play</span><span><Glyph k="circle" size={20} />Live</span></p>}
    </div>
  );
}
