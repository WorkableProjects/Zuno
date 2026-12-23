/** Walks a drawn play through on the field at the speed the men really move, without the engine. */
import { useEffect, useMemo, useRef, useState } from "react";
import type { PlayPlan, Pt } from "../sim/plan/types";
import { showOf, whereAt } from "./art";

export interface Walk {
  /** Where everybody and the ball are, or null when the play is standing still to be edited. */
  now: { t: number; men: Pt[]; ball: Pt & { up: number } } | null;
  playing: boolean;
  from: number;
  to: number;
  play: () => void;
  pause: () => void;
  seek: (t: number) => void;
  stop: () => void;
}
export function useWalk(plan: PlayPlan): Walk {
  const show = useMemo(() => showOf(plan), [plan]);
  const [t, setT] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const at = useRef(0);
  // A play that is being changed is not being watched.
  const drawn = useRef(plan);
  useEffect(() => {
    if (drawn.current === plan) return;
    drawn.current = plan;
    setPlaying(false);
    setT(null);
  }, [plan]);
  useEffect(() => {
    if (!playing) return;
    let id = 0;
    let last = performance.now();
    const tick = (now: number) => {
      at.current += Math.min(0.1, (now - last) / 1000);
      last = now;
      if (at.current >= show.to) {
        setT(show.to);
        setPlaying(false);
        return;
      }
      setT(at.current);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing, show]);
  const seek = (v: number) => { at.current = v; setPlaying(false); setT(v); };
  return {
    now: t === null ? null : { t, men: show.men.map((m) => whereAt(m, t)), ball: show.ball(t) }, playing, from: show.from, to: show.to,
    play: () => { if (t === null || t >= show.to) at.current = show.from; setPlaying(true); }, pause: () => setPlaying(false), seek, stop: () => { setPlaying(false); setT(null); },
  };
}
/** Seconds after the snap at which a man gets to each point of what he runs. */
export function arrivals(plan: PlayPlan, i: number, pts: Pt[]): Array<number | null> {
  const track = showOf(plan).men[i];
  return pts.map((p) => track.find(([time, q]) => time > 0 && Math.abs(q.x - p.x) < 0.05 && Math.abs(q.y - p.y) < 0.05)?.[0] ?? null);
}
