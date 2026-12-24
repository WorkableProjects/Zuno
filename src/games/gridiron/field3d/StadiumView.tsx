/** One stadium to look at while it is being designed: the building as it will stand on Sunday, turned by hand, drawn only when something changes. */
import { useEffect, useRef, useState } from "react";
import type { Shot } from "./cameras";
import { FIELD, type StadiumTeam, type TimeOfDay } from "./look";
import { FieldStage } from "./stage";

export type Angle = "air" | "seats" | "field" | "roof";
const START: Record<Angle, { yaw: number; pitch: number; far: number; fov: number }> = {
  air: { yaw: 2.09, pitch: 0.47, far: 262, fov: 40 }, seats: { yaw: 1.57, pitch: 0.25, far: 64, fov: 62 }, field: { yaw: 2.3, pitch: 0, far: 0, fov: 66 }, roof: { yaw: 2.4, pitch: 0, far: 0, fov: 78 },
};

export default function StadiumView({ team, away, dome, time, angle }: { team: StadiumTeam; away: StadiumTeam; dome: boolean; time: TimeOfDay; angle: Angle }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "none">("loading");
  const box = useRef<{ stage: FieldStage; draw: () => void } | null>(null);
  const cam = useRef({ ...START[angle], angle, zoom: 1 });
  const want = useRef({ team, away, dome, time });
  want.current = { team, away, dome, time };

  useEffect(() => {
    const el = canvas.current!;
    let stage: FieldStage;
    try {
      stage = new FieldStage(el, { home: want.current.team, away: want.current.away, dome: want.current.dome, seed: want.current.team.id, timeOfDay: want.current.time, quality: "medium" });
    } catch { setState("none"); return; }
    let frame = 0, gone = false;
    const shot = (): Shot => {
      const c = cam.current, X = FIELD.midX, Z = FIELD.midZ, rim = stage.stadium.rim;
      const [s, k] = [Math.cos(c.yaw), Math.sin(c.yaw)];
      if (c.angle === "field" || c.angle === "roof") {
        // Standing on the grass, turning his head.
        const up = c.angle === "roof" ? 32 : 13;
        return { eye: [X - s * -14, 3.4, Z + k * 12], target: [X - s * -14 - s * -46, up + c.pitch * 60, Z + k * 12 - k * 46], fov: c.fov * c.zoom };
      }
      const flat = Math.cos(c.pitch) * c.far * c.zoom;
      return { eye: [X + s * flat, (c.angle === "air" ? rim * 0.5 : 6) + Math.sin(c.pitch) * c.far * c.zoom, Z + k * flat], target: [X, c.angle === "air" ? rim * 0.3 : 7, Z], fov: c.fov };
    };
    const draw = () => { if (!frame && !gone) frame = requestAnimationFrame(() => { frame = 0; if (!gone) stage.render(shot(), 0); }); };
    box.current = { stage, draw };
    setState("ready");
    draw();
    // The lettering and the logo arrive a moment later.
    const later = [250, 900, 2000].map((ms) => window.setTimeout(draw, ms));
    let from: { x: number; y: number; yaw: number; pitch: number } | null = null;
    const turn = (yaw: number, pitch: number) => { const c = cam.current; c.yaw = yaw; c.pitch = c.angle === "air" ? Math.min(1.45, Math.max(0.14, pitch)) : c.angle === "seats" ? Math.min(0.5, Math.max(0.12, pitch)) : Math.min(0.6, Math.max(-0.25, pitch)); draw(); };
    const down = (e: PointerEvent) => { from = { x: e.clientX, y: e.clientY, yaw: cam.current.yaw, pitch: cam.current.pitch }; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { if (from) turn(from.yaw + (e.clientX - from.x) * 0.006, from.pitch + (e.clientY - from.y) * 0.004); };
    const up = () => { from = null; };
    const zoom = (by: number) => { cam.current.zoom = Math.min(1.5, Math.max(0.4, cam.current.zoom * by)); draw(); };
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.08 : 0.925); };
    const keys = (e: KeyboardEvent) => {
      const c = cam.current;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") turn(c.yaw + (e.key === "ArrowLeft" ? -0.15 : 0.15), c.pitch);
      else if (e.key === "ArrowUp" || e.key === "ArrowDown") turn(c.yaw, c.pitch + (e.key === "ArrowUp" ? 0.08 : -0.08));
      else if (e.key === "+" || e.key === "=") zoom(0.9); else if (e.key === "-") zoom(1.1); else return;
      e.preventDefault();
      e.stopPropagation();
    };
    const seen = new ResizeObserver(draw);
    seen.observe(el);
    el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false }); el.addEventListener("keydown", keys);
    return () => { gone = true; cancelAnimationFrame(frame); later.forEach((id) => window.clearTimeout(id)); seen.disconnect(); box.current = null; stage.dispose(); el.removeEventListener("wheel", wheel); };
  }, []);

  const look = JSON.stringify([team.arena, team.colors, team.logo, dome]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    // Built again a moment after the last change, so dragging a slider doesn't build it at every step.
    const later: number[] = [window.setTimeout(() => {
      const b = box.current;
      if (!b) return;
      b.stage.setTeams(want.current.team, want.current.away, { dome: want.current.dome, seed: want.current.team.id });
      b.draw();
      later.push(...[200, 900].map((ms) => window.setTimeout(b.draw, ms)));
    }, 90)];
    return () => later.forEach((id) => window.clearTimeout(id));
  }, [look]);
  useEffect(() => { box.current?.stage.setTime(time); box.current?.draw(); }, [time]);
  useEffect(() => { if (cam.current.angle !== angle) { cam.current = { ...START[angle], angle, zoom: 1 }; box.current?.draw(); } }, [angle]);
  return (
    <div className="ar-stage" data-state={state}>
      <canvas ref={canvas} tabIndex={0} role="img" aria-label="The stadium. Drag, or use the arrow keys, to look around. Scroll, or press plus and minus, to move closer." />
      {state === "loading" && <p role="status">Building the stadium</p>}
      {state === "none" && <p>This device cannot show the stadium in 3D. Your choices still count.</p>}
    </div>
  );
}
