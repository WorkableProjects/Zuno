/**
 * The stars themselves, in 3D and in what they wear on Sunday, in front of whatever the package puts behind them. The picture has no
 * background of its own. Cuts fall on the bars of the music: a new angle and a new pose at each one.
 */
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Wear } from "../../gmGear";
import { hashSeed } from "../../gmRandom";
import type { Team } from "../../gmTypes";
import { writePose, type Pose } from "../../field3d/ceremonyPlan";
import { curtain } from "../../field3d/curtain";
import { loadModels } from "../../field3d/film";
import { kitOf } from "../../field3d/kit";
import { PlayerView } from "../../field3d/playerView";
import { PART_COUNT, scaleOf } from "../../sim/physics/body";

export interface Actor { man: { num: number; heightIn: number; weightLb: number }; wear: Wear; team: Team; away: boolean; /** The lights behind him. */ glow: [string, string] }
/** For the screenshot page: one moment, held still. */
export const held: { at: number | null } = { at: null };
/** One angle: who is in it and how, from when, and where the camera goes while it lasts. */
export interface Take { at: number; men: Array<{ who: number; pose: Pose; x: number; yaw: number; from?: number }>; /** Height, distance, how far round, height looked at, sideways: at the start and at the end. */ from: Angle; to: Angle; fov?: number }
export type Angle = [high: number, far: number, round: number, look: number, side: number];

export function StarStage({ actors, takes, onNone }: { actors: Actor[]; takes: Take[]; onNone: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), now = useRef({ actors, takes, onNone }), [ready, setReady] = useState(false);
  now.current = { actors, takes, onNone };
  useEffect(() => {
    const el = canvas.current!, born = performance.now();
    let r: THREE.WebGLRenderer;
    try { r = new THREE.WebGLRenderer({ canvas: el, antialias: true, alpha: true }); } catch { now.current.onNone(); return; }
    r.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
    const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(r), room = pm.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = room.texture; scene.environmentIntensity = 0.32; pm.dispose();
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 40), key = new THREE.DirectionalLight("#FFF1DC", 2.6), left = new THREE.DirectionalLight("#fff", 4.6), right = new THREE.DirectionalLight("#fff", 4.6);
    key.position.set(4, 3.4, 1.6); left.position.set(-3, 2.2, -4); right.position.set(-3, 2.2, 4); scene.add(new THREE.HemisphereLight("#DCE8FF", "#20242A", 0.55), key, left, right);
    const views: PlayerView[] = [], data = now.current.actors.map(() => new Float32Array(PART_COUNT * 7 + 7)), scales = now.current.actors.map((a) => scaleOf({ heightIn: a.man.heightIn, weightLb: a.man.weightLb, speed: 0, strength: 0, agility: 0 }));
    let gone = false, lit = -1;
    curtain.down = true;
    loadModels().then(([model]) => {
      if (gone) return;
      for (const a of now.current.actors) {
        const t = a.team, own = t.uniform || t.logo.design ? `w${t.wear ?? 0}${hashSeed("kit", JSON.stringify([t.uniform, t.logo, t.colors]))}` : t.colors.join("");
        const v = new PlayerView(model, { team: a.away ? 1 : 0, ...a.man }, { ...kitOf(t, a.away), crest: t }, `${a.away ? "a" : "h"}${t.id}${own}`, a.wear, true);
        v.group.visible = false; views.push(v); scene.add(v.group);
      }
      setReady(true);
    }, () => !gone && now.current.onNone());
    r.setAnimationLoop((ms) => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h || !views.length) return;
      const s = import.meta.env.DEV && held.at !== null ? held.at : Math.max(0, (ms - born) / 1000), all = now.current.takes;
      let i = 0;
      while (i < all.length - 1 && all[i + 1].at <= s) i++;
      const take = all[i], end = all[i + 1]?.at ?? take.at + 5, u = Math.min(1, Math.max(0, (s - take.at) / (end - take.at))), ease = 1 - (1 - u) ** 2, hidden = s < take.at;
      if (lit !== i) { lit = i; const g = now.current.actors[take.men[0]?.who ?? 0].glow, o = now.current.actors[take.men[take.men.length - 1]?.who ?? 0].glow; left.color.set(g[0]); right.color.set(take.men.length > 1 ? o[0] : g[1]); }
      views.forEach((v, k) => {
        const m = take.men.find((x) => x.who === k);
        v.group.visible = !!m && !hidden;
        if (!m) return;
        writePose(data[k], { x: 0, z: m.x, yaw: m.yaw, pose: m.pose, t: s - take.at + (m.from ?? 0) }, scales[k]);
        data[k].set([8, 1.8, m.x, 0, 0, 0, 1], PART_COUNT * 7);
        v.pose(data[k], data[k], 0, 0);
      });
      const at = take.from.map((x, k) => x + (take.to[k] - x) * ease) as Angle, narrow = Math.max(1, 1.25 / (w / h));
      r.setSize(w, h, false);
      cam.aspect = w / h; cam.fov = take.fov ?? 30;
      cam.position.set(Math.cos(at[2]) * at[1] * narrow, at[0], Math.sin(at[2]) * at[1] * narrow + at[4]);
      cam.lookAt(0, at[3], at[4]); cam.updateProjectionMatrix();
      r.render(scene, cam);
    });
    return () => { gone = true; curtain.down = false; r.setAnimationLoop(null); views.forEach((v) => v.dispose()); room.dispose(); r.dispose(); };
  }, []);
  return <canvas ref={canvas} className="hk-stars" data-ready={ready || undefined} aria-hidden="true" />;
}
