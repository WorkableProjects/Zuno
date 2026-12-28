/** One player on a turntable, in the uniform and gear he will wear on Sunday: the same model as the field. */
import { fit } from "./fit";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Wear } from "../gmGear";
import { hashSeed } from "../gmRandom";
import type { QbMotion } from "../gmMotion";
import { BallPose } from "./ballPose";
import { writePose } from "./ceremonyPlan";
import type { Gait } from "../gmGait";
import { GAIT_WINDOW, gaitFilm, motionFilm, WINDOW, type GaitScene, type Scene } from "./motionFilm";
import { Styles } from "./style";
import { frameSize, type ThrowHow } from "../sim/log/playlog";
import type { CoachLook } from "../gmCoachLook";
import { bearing } from "./bearing";
import { coachWear } from "./coachBody";
import { loadModels } from "./film";
import { kitOf } from "./kit";
import type { StadiumTeam } from "./look";
import { PlayerView } from "./playerView";
import { PART_COUNT, scaleOf } from "../sim/physics/body";

export type Look = "whole" | "head" | "arms" | "feet" | "face" | "hands" | "waist";
/** A quarterback at work instead of standing still: which part of it, how, and with which hand. */
export interface Act { scene: Scene; /** Anybody else at work: how he moves, and doing what. */ gait?: { dials: Gait; scene: GaitScene; oneHand?: boolean }; motion?: QbMotion; left: boolean; how?: ThrowHow; /** Held still at this second. */ at?: number }
const SHOT: Record<Look, { y: number; far: number; turn?: number }> = { whole: { y: 0.98, far: 3.9 }, head: { y: 1.62, far: 1.25 }, arms: { y: 1.06, far: 2.55 }, feet: { y: 0.32, far: 1.6 }, face: { y: 1.6, far: 0.92 }, hands: { y: 0.86, far: 1.75 }, waist: { y: 0.86, far: 1.5 } };

export default function GearView({ man, wear, team, away, look, act, coach }: { act?: Act; /** A coach, in what he wears on a sideline. */ coach?: CoachLook; man: { num: number; heightIn: number; weightLb: number }; wear?: Wear; team: StadiumTeam; away: boolean; look: Look }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "none">("loading");
  const now = useRef({ man, wear, team, away, look, act, coach });
  now.current = { man, wear, team, away, look, act, coach };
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
    let turn = now.current.act ? 0.95 : 0.4;
    const ball = new THREE.Group();
    const ballPose = new BallPose();
    ball.visible = false;
    scene.add(ball);
    let work: { of: Act; film: ReturnType<typeof motionFilm>; style: Styles } | null = null;
    let at = 0;
    /** How far he has run: the camera stays with him, and lines on the ground show it. */
    let side = 0, ahead = 0;
    const ground = new THREE.GridHelper(40, 40, "#39443c", "#232b26");
    ground.position.y = 0.001;
    scene.add(ground);
    const carry = new THREE.Quaternion();
    let clock = 0;
    let spun = false;
    let zoom = 1;
    const shot = { ...SHOT.whole };
    let begin = performance.now();
    loadModels().then(([model, football]) => {
      if (gone) return;
      ball.add(football.clone());
      rebuild.current = () => {
        const p = now.current;
        if (view) { scene.remove(view.group); view.dispose(); }
        if (p.coach) {
          const w = coachWear(p.coach, p.team);
          view = new PlayerView(model, { team: 0, num: 0, heightIn: w.heightIn, weightLb: w.weightLb }, w.look, w.key, w.wear, true);
          scene.add(view.group);
          return;
        }
        view = new PlayerView(model, { team: 0, ...p.man }, { ...kitOf(p.team, p.away), crest: p.team }, `${p.away ? "a" : "h"}${p.team.id}${p.team.uniform || p.team.logo.design || p.team.wear !== undefined ? `w${p.team.wear ?? 0}` + hashSeed("kit", JSON.stringify([p.team.uniform, p.team.logo, p.team.colors])) : p.team.colors.join("")}`, p.wear, true);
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
      fit(r, w, h);
      cam.aspect = w / h;
      clock += dt;
      // The whole man goes all the way round. For a close look he only sways, so what you are choosing stays in view.
      if (!spun && !still) turn = now.current.act ? turn + (0.95 + 0.4 * Math.sin(clock * 0.35) - turn) * Math.min(1, dt * 3) : now.current.look === "whole" ? turn + dt * 0.45 : turn + (0.55 * Math.sin(clock * 0.6) - turn) * Math.min(1, dt * 3);
      if (view) {
        const m = now.current.man;
        writePose(data, { x: 0, z: 0, yaw: 0, pose: "stand", t: still ? 1 : t / 1000 }, scaleOf({ heightIn: m.heightIn, weightLb: m.weightLb, speed: 0, strength: 0, agility: 0 }));
        // He looks straight ahead: nothing on the ground to watch.
        data.set([Math.sin(1.5708) * 6, 1.7, 0, 0, 0, 0, 1], PART_COUNT * 7);
        const act = now.current.act;
        ball.visible = !!act;
        if (!act) { const lean = now.current.coach?.posture ?? 2; view.pose(data, data, 0, 0, lean === 2 ? undefined : (parts) => bearing(parts, lean)); }
        else {
          if (!work || work.of.motion !== act.motion || work.of.left !== act.left || work.of.how !== act.how || work.of.gait !== act.gait) {
            const film = act.gait ? (work?.of.gait?.scene === act.gait.scene && work.of.gait.oneHand === act.gait.oneHand ? work.film : gaitFilm(m, act.gait.scene, act.gait.oneHand)) : work && work.of.how === act.how ? work.film : motionFilm(m, act.how);
            work = { of: act, film, style: new Styles(film, "motion", [scaleOf({ heightIn: m.heightIn, weightLb: m.weightLb, speed: 0, strength: 0, agility: 0 })], act.gait ? null : { left: act.left, motion: act.motion }, act.gait ? [act.gait.dials] : []) };
          }
          const { film, style } = work;
          const win = act.gait ? GAIT_WINDOW[act.gait.scene] : WINDOW[act.scene];
          // Without motion: the moment that says the most, held still.
          at = act.at !== undefined ? act.at : still ? (act.scene === "stance" ? 1 : act.scene === "pocket" ? 2.9 : 4.02) : at + dt * win.rate;
          if (at >= win.to || at < win.from) at = win.from;
          const f = Math.min(film.frames - 2, at * film.hz), i = Math.floor(f), size = frameSize(1), o = size - 7;
          const [a, b] = [film.data.subarray(i * size, (i + 1) * size), film.data.subarray((i + 1) * size, (i + 2) * size)];
          let along = false;
          view.pose(a, b, f - i, 0, (parts) => { along = style.apply(parts, 0, at, film.holder[i] === 0); });
          ball.position.set(a[o] + (b[o] - a[o]) * (f - i), a[o + 1] + (b[o + 1] - a[o + 1]) * (f - i), a[o + 2] + (b[o + 2] - a[o + 2]) * (f - i));
          ballPose.pose(ball.quaternion, film, i, f - i);
          if (along) {
            const { from: was, at: is, turn: q } = style.shift;
            carry.set(q[0], q[1], q[2], q[3]);
            ball.position.sub(new THREE.Vector3(...was)).applyQuaternion(carry).add(new THREE.Vector3(...is));
            ball.quaternion.premultiply(carry);
          } else { const off = style.drift(at); if (off) ball.position.add(new THREE.Vector3(...off)); }
          // He may be on the move: the camera stays with him.
          side = a[2] + (b[2] - a[2]) * (f - i);
          ahead = act.gait ? a[0] + (b[0] - a[0]) * (f - i) : 0;
        }
      }
      if (!now.current.act) side = ahead = 0;
      ground.visible = now.current.act?.how === "run" || !!now.current.act?.gait;
      floor.position.set(ahead, 0.002, side);
      ground.position.x = Math.round(ahead);
      const to = SHOT[now.current.look];
      const k = still ? 1 : Math.min(1, dt * 6);
      shot.y += (to.y - shot.y) * k;
      shot.far += (to.far - shot.far) * k;
      const far = (now.current.act ? (now.current.act.how === "jump" ? 5.4 : 4.6) : shot.far) * zoom * Math.max(1, 0.62 / cam.aspect);
      cam.position.set(ahead + Math.cos(turn) * far, shot.y + 0.12 * far, side + Math.sin(turn) * far);
      cam.lookAt(ahead, shot.y, side);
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
  useEffect(() => rebuild.current(), [wear?.key, away, team, man.num, coach]);
  return (
    <div className="gx-gear-stage" data-state={state}>
      <canvas ref={canvas} tabIndex={0} role="img" aria-label={`${act ? "The quarterback at work" : coach ? "The coach" : "The player in his gear"}. Drag, or use the left and right arrow keys, to turn him. Scroll, or press plus and minus, to move closer.`} />
      {state === "loading" && <p role="status">Getting dressed</p>}
      {state === "none" && <p>This device cannot show the 3D player. Your choices still count.</p>}
    </div>
  );
}
