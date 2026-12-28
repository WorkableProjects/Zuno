/** Where the drills happen: a hall for the combine, a practice field for pro day and camp, a stadium at night for the stars. It only shows what the drill says. */
import { fit } from "./fit";
import { useEffect, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { wearOf, type Wear } from "../gmGear";
import type { QbMotion } from "../gmMotion";
import { hashSeed } from "../gmRandom";
import type { Player, Team } from "../gmTypes";
import type { Actor, Drill, Shown } from "../rtg/drills";
import { frameSize } from "../sim/log/playlog";
import { PART_COUNT, scaleOf } from "../sim/physics/body";
import { heightOf, weightOf } from "../gmPhysique";
import { drillPose } from "./drillPose";
import { BallPose } from "./ballPose";
import { loadModels } from "./film";
import { kitOf } from "./kit";
import { motionFilm, THROW } from "./motionFilm";
import { canvas as sheet } from "./paint";
import { PlayerView } from "./playerView";
import { Styles } from "./style";

export type Venue = "hall" | "field" | "stadium" | "camp";
export interface Spot { x: number; y: number; on: boolean }
export interface SceneProps { drill: RefObject<Drill | null>; venue: Venue; title: string; p: Player; team: Team; other: Team; mates: Player[]; left: boolean; motion?: QbMotion; /** Where each target is on the screen, from 0 to 1. */ spots: RefObject<Spot[]> }
const YARD = 0.9144;
function picture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const [c, g] = sheet(w, h); draw(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const LOOK: Record<Venue, { sky: string; far: string; grass: [string, string]; sun: number; key: string; fill: number }> = {
  hall: { sky: "#11161c", far: "#1a222b", grass: ["#2f6b3f", "#2b6339"], sun: 2.6, key: "#F6FAFF", fill: 1.35 }, field: { sky: "#9fc4de", far: "#7a9a78", grass: ["#4c8a45", "#447f3e"], sun: 3.4, key: "#FFF2DA", fill: 1.5 },
  stadium: { sky: "#070b14", far: "#141b2b", grass: ["#33803f", "#2d7338"], sun: 3.2, key: "#F2F6FF", fill: 1 }, camp: { sky: "#e4c9a0", far: "#8d9a6d", grass: ["#6a9348", "#608842"], sun: 3.6, key: "#FFE2B0", fill: 1.35 },
};

export default function DrillScene(props: SceneProps) {
  const el = useRef<HTMLCanvasElement>(null), [state, setState] = useState<"loading" | "ready" | "none">("loading"), now = useRef(props);
  now.current = props;
  useEffect(() => {
    const cv = el.current!, { venue, title, p, team, other, mates, left, motion } = now.current, look = LOOK[venue];
    let r: THREE.WebGLRenderer;
    try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" }); } catch { setState("none"); return; }
    r.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    const scene = new THREE.Scene(), trash: Array<{ dispose(): void }> = [], keep = <T extends { dispose(): void }>(x: T) => { trash.push(x); return x; };
    scene.background = new THREE.Color(look.sky); scene.fog = new THREE.Fog(look.sky, 34, 95);
    scene.add(new THREE.HemisphereLight("#EAF2FF", "#38433A", look.fill));
    const key = new THREE.DirectionalLight(look.key, look.sun); key.castShadow = true; key.shadow.mapSize.set(1536, 1536); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03;
    Object.assign(key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 }); scene.add(key, key.target);
    const rim = new THREE.DirectionalLight("#CFE0FF", 1.3); rim.position.set(-12, 8, 10); scene.add(rim);
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, turn = 0) => { const o = new THREE.Mesh(keep(g), keep(m)); o.position.set(x, y, z); o.rotation.y = turn; scene.add(o); return o; };
    // The ground, with a line every five yards and the numbers of a dash.
    const turf = picture(512, 512, (g) => { g.fillStyle = look.grass[0]; g.fillRect(0, 0, 256, 512); g.fillStyle = look.grass[1]; g.fillRect(256, 0, 256, 512); for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? "rgb(255 255 255 / .035)" : "rgb(0 0 0 / .06)"; g.fillRect((i * 97.31) % 512, (i * 61.7) % 512, 1.5, 4); } g.fillStyle = "rgb(255 255 255 / .82)"; g.fillRect(0, 0, 7, 512); g.fillRect(256, 0, 7, 512); }, [12, 10]);
    const floor = add(new THREE.PlaneGeometry(120 * YARD, 100 * YARD), new THREE.MeshStandardMaterial({ map: turf, roughness: 0.95 }), 0, 0, 0); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.position.x = 0;
    const wall = (w: number, h: number) => picture(2048, 256, (g) => {
      const [a, b] = team.colors; g.fillStyle = venue === "hall" || venue === "stadium" ? "#10151b" : a; g.fillRect(0, 0, 2048, 256); g.fillStyle = b; g.fillRect(0, 236, 2048, 20);
      g.textAlign = "center"; g.textBaseline = "middle"; g.font = "800 118px 'Saira Variable', 'Arial Narrow', Arial, sans-serif";
      for (let i = 0; i < 2; i++) { g.fillStyle = i ? b : "#F4F6F2"; g.fillText((i ? "ZUNO GRIDIRON" : title).toUpperCase(), 512 + i * 1024, 122, 900); }
    }, [Math.max(1, Math.round(w / (h * 8))), 1]);
    const board = (w: number, h: number, x: number, z: number, turn: number) => add(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: wall(w, h), roughness: 0.8, side: THREE.DoubleSide }), x, h / 2, z, turn);
    board(110, 2.6, 0, -19, 0); board(110, 2.6, 0, 19, Math.PI); board(60, 2.6, 50, 0, -Math.PI / 2); board(60, 2.6, -50, 0, Math.PI / 2);
    if (venue === "stadium" || venue === "hall") {
      // People in the dark behind the boards, and lamps over them.
      const crowd = picture(1024, 512, (g) => { g.fillStyle = look.far; g.fillRect(0, 0, 1024, 512); for (let i = 0; i < (venue === "stadium" ? 5200 : 900); i++) { const y = 20 + ((i * 7919) % 480), x = (i * 104729) % 1024; g.fillStyle = [team.colors[0], team.colors[1], "#d8dde2", "#59636e", "#b98b6a", "#2c333c"][i % 6]; g.globalAlpha = 0.35 + 0.5 * (y / 512); g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } g.globalAlpha = 1; }, [5, 1]);
      for (const s of [-1, 1]) { const o = add(new THREE.PlaneGeometry(130, 22), new THREE.MeshBasicMaterial({ map: crowd, side: THREE.DoubleSide, fog: true }), 0, 12, s * 30, s > 0 ? Math.PI : 0); o.rotation.x = s * 0.5; }
      for (let i = 0; i < 10; i++) add(new THREE.BoxGeometry(3.2, 0.2, 0.5), new THREE.MeshBasicMaterial({ color: "#ffffff" }), -40 + i * 9, 13, i % 2 ? -15 : 15);
    } else {
      // Trees behind a practice field, and a goalpost.
      const green = keep(new THREE.MeshStandardMaterial({ color: look.far, roughness: 1 })), ball = keep(new THREE.IcosahedronGeometry(3.4, 1));
      for (let i = 0; i < 34; i++) { const o = new THREE.Mesh(ball, green); o.position.set(-60 + (i % 17) * 7.4 + (i * 13) % 3, 3 + (i * 7) % 3, i < 17 ? -31 - (i % 3) * 2 : 31 + (i % 3) * 2); o.scale.y = 1.1 + ((i * 5) % 4) * 0.12; scene.add(o); }
      const post = keep(new THREE.MeshStandardMaterial({ color: "#f5d327", roughness: 0.5 })), bar = (w: number, h: number, x: number, y: number, z: number) => { const o = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, w)), post); o.position.set(x, y, z); o.castShadow = true; scene.add(o); return o; };
      bar(0.16, 3, 44, 1.5, 0); bar(0.13, 7, 44, 6.5, -2.8); bar(0.13, 7, 44, 6.5, 2.8); const cross = bar(0.13, 5.7, 44, 3, 0); cross.rotation.x = Math.PI / 2;
    }
    const coneGeo = keep(new THREE.ConeGeometry(0.16, 0.36, 16)), coneMat = keep(new THREE.MeshStandardMaterial({ color: "#ff6a1a", roughness: 0.6 })), cones: THREE.Mesh[] = [];
    // The bench, its bar and the plates.
    const gym = new THREE.Group(), steel = keep(new THREE.MeshStandardMaterial({ color: "#c9ced3", roughness: 0.3, metalness: 0.9 })), pad = keep(new THREE.MeshStandardMaterial({ color: "#1a1d22", roughness: 0.7 })), red = keep(new THREE.MeshStandardMaterial({ color: "#b3202e", roughness: 0.5 }));
    const put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, into: THREE.Object3D) => { const o = new THREE.Mesh(keep(g), m); o.position.set(x, y, z); o.castShadow = true; into.add(o); return o; };
    put(new THREE.BoxGeometry(1.5, 0.1, 0.32), pad, -0.18, 0.42, 0, gym); put(new THREE.BoxGeometry(0.08, 0.4, 0.3), steel, 0.4, 0.2, 0, gym); put(new THREE.BoxGeometry(0.08, 0.4, 0.3), steel, -0.8, 0.2, 0, gym);
    for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.07, 1.15, 0.07), steel, -0.62, 0.58, s * 0.62, gym);
    const bar = new THREE.Group(), rod = put(new THREE.CylinderGeometry(0.016, 0.016, 2.2, 12), steel, 0, 0, 0, bar); rod.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) for (const n of [0, 1]) { const w = put(new THREE.CylinderGeometry(0.225, 0.225, 0.045, 28), n ? pad : red, 0, 0, s * (0.76 + n * 0.055), bar); w.rotation.x = Math.PI / 2; }
    scene.add(gym, bar); gym.visible = bar.visible = false;

    const k = scaleOf({ heightIn: heightOf(p), weightLb: weightOf(p), speed: 0, strength: 0, agility: 0 });
    const film = motionFilm({ num: p.num, heightIn: heightOf(p), weightLb: weightOf(p) }), size = frameSize(1), style = new Styles(film, "drill", [k], { left, motion });
    const views: Array<{ v: PlayerView; k: number; who: Actor["who"] }> = [], data = new Float32Array(PART_COUNT * 7 + 7), ball = new THREE.Group(), ballPose = new BallPose(), shift = new THREE.Quaternion(), ghost = new THREE.Vector3();
    ball.visible = false; scene.add(ball);
    let gone = false, model: THREE.Object3D | null = null, t = 0, last = performance.now();
    const viewFor = (i: number, who: Actor["who"]) => {
      const had = views[i];
      if (had?.who === who) return had;
      if (had) { scene.remove(had.v.group); had.v.dispose(); }
      const x = who === "me" ? p : mates[(i * 3) % Math.max(1, mates.length)] ?? p, side = who === "pad" || who === "star" ? other : team, info = { num: x.num, heightIn: heightOf(x), weightLb: weightOf(x) }, wear: Wear = wearOf(x);
      const v = new PlayerView(model!, { team: 0, ...info }, { ...kitOf(side, who !== "me" && side === other), crest: side }, `drill${side.id}${who}${hashSeed(side.city)}`, wear);
      v.group.traverse((o) => { o.castShadow = true; }); scene.add(v.group);
      return (views[i] = { v, k: scaleOf({ heightIn: info.heightIn, weightLb: info.weightLb, speed: 0, strength: 0, agility: 0 }), who });
    };
    loadModels().then(([m, football]) => { if (gone) return; model = m; ball.add(football.clone()); setState("ready"); }, () => !gone && setState("none"));
    const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 200), eye = new THREE.Vector3(-7, 3, 0), at = new THREE.Vector3(6, 1, 0), wantEye = new THREE.Vector3(), wantAt = new THREE.Vector3();
    let fresh = true, seenCam = "";
    const aim = (s: Shown, me: Actor) => {
      const wide = Math.max(1, 1.5 / cam.aspect);
      if (s.camera === "side") { const b = s.ball ? s.ball.x : me.x; wantEye.set(b - 1.5, s.ball ? 6 : 1.7, (s.ball ? 26 : 7.4) * wide); wantAt.set(b + (s.ball ? 0 : 1), s.ball ? 5 : 1, 0); }
      else if (s.camera === "low") { wantEye.set(2.5 * wide, 1.75, 2.1 * wide); wantAt.set(-0.25, 0.72, 0); }
      else if (s.camera === "front") { wantEye.set(-7.6 * wide, 5, 0); wantAt.set(3, 0.4, 0); }
      else { wantEye.set(-4.6 * wide, 2.75, 0.9); wantAt.set(9, 1.1, 0); }
    };
    r.setAnimationLoop((ms) => {
      const [w, h] = [cv.clientWidth, cv.clientHeight], dt = Math.min(0.1, (ms - last) / 1000), d = now.current.drill.current;
      last = ms;
      if (!w || !h || !model) return;
      t += dt;
      fit(r, w, h); cam.aspect = w / h;
      if (!d) { r.render(scene, cam); return; }
      const s = d.show(), me = s.men[0];
      s.men.forEach((m, i) => {
        const x = viewFor(i, m.who);
        x.v.group.visible = true;
        if (m.pose === "throw") {
          const when = m.u < 0 ? 2.95 + 0.28 * (0.5 + 0.5 * Math.sin(t * 2.1)) : Math.min(5.4, THROW - 0.28 + m.u), f = Math.min(film.frames - 2, when * film.hz), n = Math.floor(f), o = size - 7, a = film.data.subarray(n * size, (n + 1) * size), b = film.data.subarray((n + 1) * size, (n + 2) * size);
          let along = false;
          x.v.pose(a, b, f - n, 0, (parts) => { along = style.apply(parts, 0, when, film.holder[n] === 0); });
          if (i === 0 && !s.ball) {
            ball.visible = m.u < 0.3; ball.position.set(a[o], a[o + 1], a[o + 2]); ballPose.pose(ball.quaternion, film, n, f - n);
            if (along) { const c = style.shift; shift.set(...c.turn); ball.position.sub(ghost.set(...c.from)).applyQuaternion(shift).add(ghost.set(...c.at)); ball.quaternion.premultiply(shift); }
          }
          return;
        }
        const held = drillPose(data, m, x.k, t + i);
        x.v.pose(data, data, 0, 0);
        if (held) bar.position.set(...held);
      });
      views.forEach((x, i) => { if (i >= s.men.length) x.v.group.visible = false; });
      if (s.ball) { const was = ghost.copy(ball.position); ball.visible = true; ball.position.set(s.ball.x, s.ball.y, s.ball.z); const go = ball.position.clone().sub(was); if (go.lengthSq() > 1e-5) ball.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), go.normalize()).multiply(shift.setFromAxisAngle(new THREE.Vector3(1, 0, 0), t * 29)); }
      else if (me.pose !== "throw") ball.visible = false;
      gym.visible = bar.visible = me.pose === "bench";
      s.cones.forEach(([x, z], i) => { const o = (cones[i] ??= (() => { const y = new THREE.Mesh(coneGeo, coneMat); y.castShadow = true; scene.add(y); return y; })()); o.visible = true; o.position.set(x, 0.18, z); });
      cones.forEach((o, i) => { if (i >= s.cones.length) o.visible = false; });
      aim(s, me);
      const cut = fresh || seenCam !== `${d.id}${s.camera}`, u = cut ? 1 : 1 - Math.exp(-dt * 7);
      fresh = false; seenCam = `${d.id}${s.camera}`;
      eye.lerp(wantEye, u); at.lerp(wantAt, u); cam.position.copy(eye); cam.lookAt(at); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      key.position.set(at.x - 8, 19, 9); key.target.position.set(at.x, 0, 0);
      now.current.spots.current = s.targets.map((x) => { ghost.set(x.x, 2.35, x.z).project(cam); return { x: 0.5 + ghost.x / 2, y: 0.5 - ghost.y / 2, on: ghost.z < 1 }; });
      r.render(scene, cam);
    });
    return () => { gone = true; r.setAnimationLoop(null); for (const x of views) x.v.dispose(); for (const x of trash) x.dispose(); scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; m?.map?.dispose?.(); }); r.dispose(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <><canvas ref={el} className="dr-canvas" aria-hidden="true" />{state === "loading" && <p className="dr-wait" role="status">Walking out</p>}{state === "none" && <p className="dr-wait">This device cannot show the drill in 3D. The buttons still work.</p>}</>;
}
