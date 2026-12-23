/** One player on a turntable, in the uniform and gear he will wear on Sunday: the same model as the field. */
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Wear } from "../gmGear";
import { hashSeed } from "../gmRandom";
import { writePose } from "./ceremonyPlan";
import { loadModels } from "./film";
import { kitOf } from "./kit";
import type { StadiumTeam } from "./look";
import { PlayerView } from "./playerView";
import { PART_COUNT, scaleOf } from "../sim/physics/body";

export type Look = "whole" | "head" | "arms" | "feet";
const SHOT: Record<Look, { y: number; far: number; turn?: number }> = { whole: { y: 0.98, far: 3.9 }, head: { y: 1.62, far: 1.25 }, arms: { y: 1.06, far: 2.55 }, feet: { y: 0.32, far: 1.6 } };

export default function GearView({ man, wear, team, away, look }: { man: { num: number; heightIn: number; weightLb: number }; wear: Wear; team: StadiumTeam; away: boolean; look: Look }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "none">("loading");
  const now = useRef({ man, wear, team, away, look });
  now.current = { man, wear, team, away, look };
  const rebuild = useRef<() => void>(() => undefined);

  useEffect(() => {
    const el = canvas.current!;
    let r: THREE.WebGLRenderer;
    try {
      r = new THREE.WebGLRenderer({ canvas: el, antialias: true, alpha: true });
    } catch {
      setState("none");
      return;
    }
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.15;
    const scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.5;
    pm.dispose();
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
    scene.add(new THREE.HemisphereLight("#EAF2FF", "#39443C", 1));
    const key = new THREE.DirectionalLight("#FFF4E0", 3);
    key.position.set(2.4, 4, 3.4);
    const rim = new THREE.DirectionalLight("#CFE0FF", 2.2);
    rim.position.set(-3, 3, -3.4);
    scene.add(key, rim);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(0.85, 48), new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.28 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.002;
    scene.add(floor);
    let gone = false;
    let view: PlayerView | null = null;
    const data = new Float32Array(PART_COUNT * 7 + 7);
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let turn = 0.4;
    let clock = 0;
    let spun = false;
    let zoom = 1;
    const shot = { ...SHOT.whole };
    let begin = performance.now();
    loadModels().then(([model]) => {
      if (gone) return;
      rebuild.current = () => {
        const p = now.current;
        if (view) { scene.remove(view.group); view.dispose(); }
        view = new PlayerView(model, { team: 0, ...p.man }, { ...kitOf(p.team, p.away), crest: p.team }, `${p.away ? "a" : "h"}${p.team.id}${p.team.uniform || p.team.logo.design ? hashSeed("kit", JSON.stringify([p.team.uniform, p.team.logo, p.team.colors])) : p.team.colors.join("")}`, p.wear, true);
        scene.add(view.group);
      };
      rebuild.current();
      setState("ready");
    }, () => !gone && setState("none"));
    r.setAnimationLoop((t) => {
      const [w, h] = [el.clientWidth, el.clientHeight];
      if (!w || !h) return;
      const dt = Math.min(0.1, (t - begin) / 1000);
      begin = t;
      r.setSize(w, h, false);
      cam.aspect = w / h;
      clock += dt;
      // The whole man goes all the way round. For a close look he only sways, so what you are choosing stays in view.
      if (!spun && !still) turn = now.current.look === "whole" ? turn + dt * 0.45 : turn + (0.55 * Math.sin(clock * 0.6) - turn) * Math.min(1, dt * 3);
      if (view) {
        const m = now.current.man;
        writePose(data, { x: 0, z: 0, yaw: 0, pose: "stand", t: still ? 1 : t / 1000 }, scaleOf({ heightIn: m.heightIn, weightLb: m.weightLb, speed: 0, strength: 0, agility: 0 }));
        // He looks straight ahead: nothing on the ground to watch.
        data.set([Math.sin(1.5708) * 6, 1.7, 0, 0, 0, 0, 1], PART_COUNT * 7);
        view.pose(data, data, 0, 0);
      }
      const to = SHOT[now.current.look];
      const k = still ? 1 : Math.min(1, dt * 6);
      shot.y += (to.y - shot.y) * k;
      shot.far += (to.far - shot.far) * k;
      const far = shot.far * zoom * Math.max(1, 0.62 / cam.aspect);
      cam.position.set(Math.cos(turn) * far, shot.y + 0.12 * far, Math.sin(turn) * far);
      cam.lookAt(0, shot.y, 0);
      cam.updateProjectionMatrix();
      r.render(scene, cam);
    });
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoom = Math.min(1.35, Math.max(0.45, zoom * (e.deltaY > 0 ? 1.08 : 0.925))); };
    let from: { x: number; turn: number } | null = null;
    const down = (e: PointerEvent) => { from = { x: e.clientX, turn }; spun = true; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { if (from) turn = from.turn + (e.clientX - from.x) * 0.011; };
    const up = () => { from = null; };
    const keys = (e: KeyboardEvent) => {
      const by = e.key === "ArrowLeft" ? -0.3 : e.key === "ArrowRight" ? 0.3 : 0;
      if (e.key === "+" || e.key === "=" || e.key === "-") { zoom = Math.min(1.35, Math.max(0.45, zoom * (e.key === "-" ? 1.1 : 0.9))); e.preventDefault(); return; }
      if (!by) return;
      spun = true;
      turn += by;
      e.preventDefault();
      e.stopPropagation();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("keydown", keys);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      gone = true;
      rebuild.current = () => undefined;
      r.setAnimationLoop(null);
      view?.dispose();
      r.dispose();
    };
  }, []);
  useEffect(() => rebuild.current(), [wear.key, away, team, man.num]);
  return (
    <div className="gx-gear-stage" data-state={state}>
      <canvas ref={canvas} tabIndex={0} role="img" aria-label="The player in his gear. Drag, or use the left and right arrow keys, to turn him. Scroll, or press plus and minus, to move closer." />
      {state === "loading" && <p role="status">Getting dressed</p>}
      {state === "none" && <p>This device cannot show the 3D player. Your choices still count.</p>}
    </div>
  );
}
