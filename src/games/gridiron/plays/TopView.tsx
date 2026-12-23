/** One simulated run from above, straight off the film the engine returned. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { frameSize, PART_FLOATS } from "../sim/log/playlog";
import { PART_COUNT } from "../sim/physics/body";
import { YARD } from "../sim/physics/units";
import type { Played } from "../sim/play/run";
import type { PlayPlan } from "../sim/plan/types";
import type { Frame } from "./art";
import { Football, INK, PASS, RUN, Turf, viewBox } from "./PlayArt";

const CHALK = "#F4F6F1";
const SAY: Partial<Record<string, string>> = { kick: "Kick", faircatch: "Fair catch", touchback: "Touchback", good: "Good", nogood: "No good", fake: "Fake", snap: "Snap", handoff: "Handoff", pitch: "Pitch", throw: "Throw", catch: "Catch", interception: "Intercepted", fumble: "Fumble", recovery: "Recovered", sack: "Sack", drop: "Dropped", tip: "Tipped", incomplete: "Incomplete", down: "Down", out: "Out of bounds", touchdown: "Touchdown", pressure: "Pressure" };

export function TopView({ played, plan, ballY, los = 35, toGo = 10 }: { played: Played; plan: PlayPlan; ballY: number; los?: number; toGo?: number }) {
  const { log } = played;
  const svg = useRef<SVGSVGElement>(null);
  const [playing, setPlaying] = useState(() => typeof window === "undefined" || !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const [t, setT] = useState(0);
  const now = useRef(0);
  const len = (log.frames - 1) / log.hz;
  const frames = useMemo(() => {
    const size = frameSize(log.players.length);
    return (time: number, who: number) => {
      const f = Math.min(log.frames - 1.001, Math.max(0, time * log.hz));
      const k = Math.floor(f);
      const u = f - k;
      const o = who < 0 ? size - PART_FLOATS : who * PART_COUNT * PART_FLOATS;
      const get = (i: number) => log.data[k * size + o + i] + (log.data[Math.min(log.frames - 1, k + 1) * size + o + i] - log.data[k * size + o + i]) * u;
      return { x: get(2) / YARD - ballY, y: get(0) / YARD - 10 - los, up: get(1) / YARD };
    };
  }, [log, ballY, los]);
  // Wide enough for everything the ball does.
  const f: Frame = useMemo(() => {
    let hi = 14;
    let lo = -9;
    for (let s = 0; s <= len; s += 0.2) { const b = frames(s, -1); hi = Math.max(hi, b.y + 4); lo = Math.min(lo, b.y - 3); }
    const h = Math.min(46, hi - lo);
    const w = Math.max(53.3, h * 1.5);
    return { x: 80 / 3 - ballY - w / 2, y: lo, w, h: w / 1.5 };
  }, [frames, len, ballY]);

  const draw = (time: number) => {
    const el = svg.current;
    if (!el) return;
    el.querySelectorAll<SVGGElement>("[data-body]").forEach((g, i) => { const p = frames(time, i); g.setAttribute("transform", `translate(${p.x.toFixed(2)} ${(-p.y).toFixed(2)})`); });
    const b = frames(time, -1);
    const ball = el.querySelector<SVGGElement>("[data-ball]");
    ball?.setAttribute("transform", `translate(${b.x.toFixed(2)} ${(-b.y).toFixed(2)}) scale(${(1 + Math.max(0, b.up - 1) * 0.11).toFixed(2)})`);
  };
  useEffect(() => {
    if (!playing) { draw(now.current); return; }
    let raf = 0;
    let last = 0;
    const step = (at: number) => {
      if (last) now.current = Math.min(len, now.current + (at - last) / 1000);
      last = at;
      draw(now.current);
      setT(now.current);
      if (now.current >= len) setPlaying(false);
      else raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, frames]); // eslint-disable-line react-hooks/exhaustive-deps
  const seek = (v: number) => { now.current = v; setT(v); draw(v); };
  const said = [...log.events].reverse().find((e) => e.t <= t + 0.01 && SAY[e.kind]);
  return (
    <figure className="gp-film">
      <svg ref={svg} viewBox={viewBox(f)} role="img" aria-label="The run from above">
        <Turf f={f} on={{ los, toGo, ballY }} />
        {log.players.map((p, i) => (
          <g key={i} data-body={i}>
            {p.team === 0 ? <circle r={0.72} fill={i === plan.passer ? PASS : plan.passer === null && plan.personnel !== "" && i === 6 && !/^(Punt|Field goal|Extra point|Kickoff)$/.test(plan.formation) ? RUN : CHALK} stroke={INK} strokeWidth={0.16} /> : <path d="M-.82 -.62h1.64l-.82 1.5z" fill={INK} stroke="#fff" strokeWidth={0.17} strokeLinejoin="round" />}
          </g>
        ))}
        <g data-ball=""><Football r={0.62} /></g>
      </svg>
      <figcaption>
        <button type="button" className="gp-tool" aria-label={playing ? "Pause" : t >= len ? "Play again" : "Play"} onClick={() => { if (!playing && t >= len - 0.02) seek(0); setPlaying(!playing); }}>{playing ? <Pause size={17} aria-hidden="true" /> : t >= len - 0.02 ? <RotateCcw size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}</button>
        <input type="range" min={0} max={len} step={0.05} value={t} aria-label="Place in the run" aria-valuetext={`${t.toFixed(1)} seconds`} onChange={(e) => { setPlaying(false); seek(Number(e.target.value)); }} />
        <span>{said ? SAY[said.kind] : "Before the snap"}</span>
      </figcaption>
    </figure>
  );
}
