/** The press room in 3D: a table with microphones, the club's wall behind it, and the people who came to ask. One picture, four cameras. */
import { fit } from "./fit";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { inventLook, type CoachLook } from "../gmCoachLook";
import { PART_COUNT, scaleOf } from "../sim/physics/body";
import { coachWear } from "./coachBody";
import { loadModels } from "./film";
import { Body, type Act } from "./life";
import type { StadiumTeam } from "./look";
import { canvas as sheet, drawCrest } from "./paint";
import { PlayerView } from "./playerView";

export type PressShot = "wide" | "coach" | "player" | "asker";
export interface Seat { look: CoachLook; skin?: string; heightIn?: number }
export interface PressRoomProps {
  team: StadiumTeam;
  coach: CoachLook;
  /** Beside him: the man of the day, or the one who made the mistake. */
  player: Seat | null;
  /** Numbers their faces come from, in the order they sit. */
  press: readonly number[];
  shot: PressShot;
  /** Which of the press has the floor. */
  asker: number;
  /** Who is talking, and how the man at the table takes it. */
  talking: "coach" | "player" | "asker" | null;
  hot?: boolean;
}
const SIZE = PART_COUNT * 7;
const SPONSORS = ["ZUNO BANK", "NORTHWIND AIR", "TIDEWATER", "OAKLINE", "KETTLE & CO", "BRIGHTFIELD"];

/** The wall behind the table: the club's mark and its sponsors, over and over, every other row moved along by half. */
function wall(team: StadiumTeam): THREE.CanvasTexture {
  const [c, g] = sheet(1024, 512), [a, b] = team.colors;
  g.fillStyle = a; g.fillRect(0, 0, 1024, 512);
  const shade = g.createLinearGradient(0, 0, 0, 512);
  shade.addColorStop(0, "rgb(255 255 255 / .08)"); shade.addColorStop(1, "rgb(0 0 0 / .28)");
  g.fillStyle = shade; g.fillRect(0, 0, 1024, 512);
  for (let row = 0; row < 4; row++) for (let i = -1; i < 7; i++) {
    const x = i * 170 + (row % 2 ? 85 : 0) + 42, y = 64 + row * 128, n = (i + row * 3 + 12) % 2;
    if (n) { drawCrest(g, team, x, y, 86); continue; }
    g.fillStyle = "rgb(255 255 255 / .92)"; g.fillRect(x - 58, y - 24, 116, 48);
    g.fillStyle = b === "#FFFFFF" ? "#14171A" : "#14171A"; g.font = "700 15px Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(SPONSORS[(i + row * 2 + 6) % SPONSORS.length], x, y + 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export default function PressRoom(props: PressRoomProps) {
  const el = useRef<HTMLCanvasElement>(null), now = useRef(props), [state, setState] = useState<"loading" | "ready" | "none">("loading");
  now.current = props;
  useEffect(() => {
    const cv = el.current!, first = now.current;
    let r: THREE.WebGLRenderer;
    try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch { setState("none"); return; }
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    r.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    r.shadowMap.autoUpdate = true;
    const scene = new THREE.Scene(), trash: Array<{ dispose(): void }> = [], pm = new THREE.PMREMGenerator(r);
    scene.background = new THREE.Color("#0A0C0F");
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.05).texture;
    scene.environmentIntensity = 0.32;
    pm.dispose();
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, soft = true) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = soft; scene.add(b); trash.push(b.geometry); return b; };
    const paint = (color: string, rough = 0.8, more: THREE.MeshStandardMaterialParameters = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: rough, ...more }); trash.push(m); return m; };
    const back = wall(first.team), cloth = paint(`#${new THREE.Color(first.team.colors[0]).multiplyScalar(0.42).getHexString()}`, 0.92), dark = paint("#14171B", 0.55), steel = paint("#A6ADB3", 0.3, { metalness: 0.8 });
    trash.push(back);
    back.wrapS = THREE.RepeatWrapping; back.repeat.x = 1.5;
    box(11.4, 3.2, 0.06, 0, 1.6, -1.75, paint("#ffffff", 0.7, { map: back }), false).receiveShadow = true;
    box(16, 0.05, 14, 0, -0.026, 2, paint("#1D2126", 0.95));
    box(16, 0.18, 2.9, 0, 0.0, -0.6, paint("#22272D", 0.9)).position.y = -0.085;
    // The table, its cloth to the floor, and the club's mark on it.
    box(2.9, 0.05, 0.72, 0, 0.75, 0.12, dark);
    box(2.94, 0.74, 0.03, 0, 0.385, 0.49, cloth);
    { const [c, g] = sheet(256, 256); drawCrest(g, first.team, 128, 128, 236); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9 }), p = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), m); p.position.set(0, 0.42, 0.507); scene.add(p); trash.push(t, m, p.geometry); }
    const seats = first.player ? [-0.68, 0.68] : [0];
    const mic = (x: number, turn: number, top: string) => {
      const g = new THREE.Group(), neck = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.14, -0.01], [0, 0.25, -0.07], [0, 0.3, -0.15]].map((p) => new THREE.Vector3(...(p as [number, number, number])))), 14, 0.0045, 6), steel), head = new THREE.Mesh(new THREE.CapsuleGeometry(0.0155, 0.04, 4, 12).rotateX(1.2), dark), foot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.014, 20), dark), flag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.038, 0.038), paint(top, 0.6));
      head.position.set(0, 0.305, -0.17); flag.position.set(0, 0.282, -0.125);
      g.add(neck, head, foot, flag); g.position.set(x, 0.782, 0.24); g.rotation.y = turn; scene.add(g); trash.push(neck.geometry, head.geometry, foot.geometry, flag.geometry);
    };
    for (const x of seats) { mic(x - 0.1, 0.22, "#C8321F"); mic(x + 0.04, 0, "#1F5FBF"); mic(x + 0.17, -0.26, "#E0A21B"); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.19, 18), paint("#CFE4EE", 0.08, { transparent: true, opacity: 0.55 })), l = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.055, 18), paint(first.team.colors[0], 0.6)); b.position.set(x + 0.42, 0.87, 0.14); l.position.set(x + 0.42, 0.875, 0.14); scene.add(b, l); trash.push(b.geometry, l.geometry); }
    const chair = (x: number, z: number, way: 1 | -1) => { box(0.46, 0.05, 0.44, x, 0.42, z, dark); box(0.46, 0.5, 0.04, x, 0.72, z - way * 0.24, dark); for (const s of [-1, 1]) for (const d of [-1, 1]) box(0.025, 0.42, 0.025, x + s * 0.2, 0.21, z + d * 0.18, steel); };
    // Light: a key on the table, one from behind, and whatever comes back off the wall.
    scene.add(new THREE.HemisphereLight("#E8EEF6", "#20242A", 0.75));
    const key = new THREE.SpotLight("#FFF1DC", 62, 14, 0.62, 0.55, 1.6), rim = new THREE.SpotLight("#CFE0FF", 26, 12, 0.7, 0.7, 1.6), house = new THREE.SpotLight("#FFE6C8", 22, 16, 0.8, 0.9, 1.5);
    key.position.set(-2.4, 3.6, 4.2); key.target.position.set(0, 1.1, -0.4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02;
    rim.position.set(2.6, 3.2, -1.2); rim.target.position.set(0, 1.3, -0.3);
    house.position.set(1.8, 3.6, 0.6); house.target.position.set(0, 1, 3.8);
    const flash = new THREE.PointLight("#F4F8FF", 0, 12, 1.4);
    scene.add(key, key.target, rim, rim.target, house, house.target, flash);
    const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 40), group = new THREE.Group();
    scene.add(group);
    const people: Array<{ body: Body; view: PlayerView; who: "coach" | "player" | number; x: number; z: number }> = [];
    let gone = false, last = performance.now(), t = 0, cut = "", since = 0, next = 1.4, lit = 0;
    loadModels().then(([model]) => {
      if (gone) return;
      const add = (seat: Seat, who: "coach" | "player" | number, x: number, z: number, way: 1 | -1, act: Act, fine: boolean) => {
        const w = coachWear(seat.look, first.team, `${who}`), heightIn = seat.heightIn ?? w.heightIn, wear = seat.skin ? { ...w.wear, skin: seat.skin, key: `${w.key}${seat.skin}` } : w.wear;
        const view = new PlayerView(model, { team: 0, num: 0, heightIn, weightLb: w.weightLb }, w.look, w.key + (seat.skin ?? ""), wear, fine), body = new Body(`${w.key}${who}`, 0, scaleOf({ heightIn, weightLb: w.weightLb, speed: 0, strength: 0, agility: 0 }), "coach");
        body.put(x, z, way * Math.PI / 2, act);
        body.held = true;
        group.add(view.group);
        chair(x, z - way * 0.02, way);
        people.push({ body, view, who, x, z });
      };
      const p = now.current;
      add({ look: { ...p.coach, headset: false, card: false, whistle: false } }, "coach", seats[0], -0.52, 1, "desk", true);
      if (p.player) add(p.player, "player", seats[1], -0.52, 1, "desk", true);
      p.press.forEach((seed, i) => { const row = i < 4 ? 0 : 1, n = i % 4, l = inventLook("press", seed); add({ look: { ...l, hat: "none", headset: false, card: false, whistle: false, legs: l.legs === "shorts" ? "navy" : l.legs, top: l.top === "hoodie" ? "polo" : l.top, topColor: (["black", "gray", "white", "navy"] as const)[seed % 4] } }, i, -1.8 + n * 1.2 + row * 0.55, 2.9 + row * 1.15, -1, "notes", false); });
      setState("ready");
    }, () => !gone && setState("none"));
    const eye = new THREE.Vector3(), aim = new THREE.Vector3();
    r.setAnimationLoop((ms) => {
      const [w, h] = [cv.clientWidth, cv.clientHeight], dt = Math.min(0.1, (ms - last) / 1000), p = now.current;
      last = ms;
      if (!w || !h) return;
      t += dt;
      fit(r, w, h);
      cam.aspect = w / h;
      const id = `${p.shot}${p.shot === "asker" ? p.asker : ""}`;
      if (id !== cut) { cut = id; since = 0; } else since += dt;
      for (const x of people) {
        const mine = x.who === "coach" ? p.talking === "coach" : x.who === "player" ? p.talking === "player" : p.talking === "asker" && x.who === p.asker;
        const act: Act = typeof x.who === "number" ? (mine ? "ask" : "notes") : mine ? "plead" : x.who === "coach" && p.hot && p.talking === "asker" ? "glare" : "desk";
        if (x.body.goal.act !== act) { x.body.clock = 0; x.body.goal.act = act; }
        x.body.x = x.x; x.body.z = x.z;
        x.body.update(still ? 0.05 : dt, []);
        x.view.speaking = mine && !still;
        const { out } = x.body, look = typeof x.who === "number" ? people[0] : people.find((o) => o.who === p.asker) ?? people[0];
        out[SIZE] = look?.x ?? 0; out[SIZE + 1] = 1.3; out[SIZE + 2] = look?.z ?? 0; out[SIZE + 6] = 1;
        x.view.pose(out, out, 0, 0);
      }
      // Cameras go off while he talks: never two in half a second, and never at full strength in the face.
      if (!still && (next -= dt) < 0) { next = 0.75 + Math.random() * (p.talking === "asker" ? 3.4 : 1.7); lit = 1; flash.position.set(-2.4 + Math.random() * 4.8, 1.5, 2.6 + Math.random()); }
      lit = Math.max(0, lit - dt * 7);
      flash.intensity = 7 * lit * lit;
      const drift = still ? 0 : Math.min(1, since / 9), tall = Math.max(1, 0.95 / cam.aspect), a = people.find((x) => x.who === p.asker), s0 = seats[0], s1 = seats[1] ?? 0;
      if (p.shot === "coach") { eye.set(s0 + 0.42 - 0.12 * drift, 1.3, 1.62 * tall - 0.16 * drift); aim.set(s0 + 0.02, 1.2, -0.45); cam.fov = 30; }
      else if (p.shot === "player") { eye.set(s1 - 0.42 + 0.12 * drift, 1.3, 1.62 * tall - 0.16 * drift); aim.set(s1 - 0.02, 1.22, -0.45); cam.fov = 30; }
      else if (p.shot === "asker" && a) { eye.set(a.x * 0.8 - 0.35 + 0.12 * drift, 1.34, a.z - 1.75 * tall); aim.set(a.x, 1.16, a.z); cam.fov = 32; }
      else { eye.set(1.5 - 0.7 * drift, 1.95, 5.9 * Math.sqrt(tall) - 0.5 * drift); aim.set(0, 1.02, -0.3); cam.fov = 36; }
      // People between the camera and the table are left out of the close pictures.
      for (const x of people) if (typeof x.who === "number") x.view.group.visible = p.shot === "wide" || (p.shot === "asker" && (x.who === p.asker || x.z > (a?.z ?? 0) + 0.3 || (Math.abs(x.z - (a?.z ?? 0)) < 0.3)));
      cam.position.copy(eye);
      cam.lookAt(aim);
      cam.updateProjectionMatrix();
      r.render(scene, cam);
      if (people.length) (window as { __press?: boolean }).__press = true;
    });
    return () => {
      gone = true;
      r.setAnimationLoop(null);
      for (const x of people) x.view.dispose();
      for (const x of trash) x.dispose();
      r.dispose();
    };
  }, []);
  return (
    <div className="gx-press-room" data-state={state}>
      <canvas ref={el} role="img" aria-label="The press room: the table with the microphones, and the reporters across from it" />
      {state === "loading" && <p role="status">The room is filling up</p>}
    </div>
  );
}
