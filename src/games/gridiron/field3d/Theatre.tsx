/** Plays a little film from gmFilms.ts: draft night with its stage and its green room, or a contract signed in the coach's office. */
import { fit } from "./fit";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { clamp, smooth } from "../sim/math";
import { PART_COUNT, scaleOf } from "../sim/physics/body";
import { coachWear } from "./coachBody";
import { loadModels } from "./film";
import { Body } from "./life";
import type { StadiumTeam } from "./look";
import { canvas as sheet, drawCrest } from "./paint";
import { PlayerView } from "./playerView";
import type { Seat } from "./PressRoom";
import type { Film, Role, SetName } from "../gmFilms";

const SIZE = PART_COUNT * 7;
export interface TheatreProps { film: Film; team: StadiumTeam; cast: Partial<Record<Role, Seat>>; num: number; name: string; /** What the wall behind the stage says. */ title: string; /** The draft room: the names on the board, a column at a time. */ board?: Array<{ head: string; names: string[] }>; onLine?: (line: string) => void }

function texture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) { const [c, g] = sheet(w, h); draw(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
/** The shirt with his number, the way it is held up for the picture. */
function jerseyPicture(team: StadiumTeam, num: number, name: string) {
  const [a, b] = team.colors;
  return texture(512, 560, (g) => {
    const cut = new Path2D("M160 26 Q256 76 352 26 L470 88 L506 236 L418 262 L402 196 V538 H110 V196 L94 262 L6 236 L42 88 Z");
    g.fillStyle = a; g.fill(cut); g.lineWidth = 14; g.strokeStyle = b; g.lineJoin = "round"; g.stroke(cut);
    const s = g.createLinearGradient(110, 0, 402, 0); s.addColorStop(0, "rgb(0 0 0 / .26)"); s.addColorStop(0.3, "rgb(255 255 255 / .1)"); s.addColorStop(0.62, "rgb(0 0 0 / .06)"); s.addColorStop(1, "rgb(0 0 0 / .3)"); g.fillStyle = s; g.fill(cut);
    g.textAlign = "center"; g.fillStyle = "#F4F5F0"; g.font = `700 ${Math.min(50, 520 / Math.max(6, name.length))}px "Arial Narrow", Arial, sans-serif`; g.fillText(name.toUpperCase(), 256, 170);
    g.font = '900 270px "Arial Narrow", Arial, sans-serif'; g.lineWidth = 15; g.strokeStyle = b; g.strokeText(String(num), 256, 424); g.fillText(String(num), 256, 424);
  });
}

export default function Theatre(props: TheatreProps) {
  const el = useRef<HTMLCanvasElement>(null), [state, setState] = useState<"loading" | "ready" | "none">("loading"), line = useRef(props.onLine);
  line.current = props.onLine;
  useEffect(() => {
    const cv = el.current!, { film, team, cast, num, name, title } = props;
    let r: THREE.WebGLRenderer;
    try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch { setState("none"); return; }
    r.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true;
    const scene = new THREE.Scene(), trash: Array<{ dispose(): void }> = [], pm = new THREE.PMREMGenerator(r);
    scene.background = new THREE.Color("#07080B"); scene.environment = pm.fromScene(new RoomEnvironment(), 0.05).texture; scene.environmentIntensity = 0.32; pm.dispose();
    const [one, two] = team.colors, sets = {} as Record<SetName, THREE.Group>;
    const paint = (color: string, rough = 0.8, more: THREE.MeshStandardMaterialParameters = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: rough, ...more }); trash.push(m); return m; };
    const glow = (t: THREE.Texture | null, color = "#ffffff") => { const m = new THREE.MeshBasicMaterial({ map: t, color, toneMapped: false }); trash.push(m); if (t) trash.push(t); return m; };
    const room = (n: SetName) => { const g = (sets[n] ??= new THREE.Group()); if (!g.parent) scene.add(g); return g; };
    const box = (n: SetName, w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, soft = true) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = soft; room(n).add(b); trash.push(b.geometry); return b; };
    const round = (n: SetName, r0: number, r1: number, h: number, x: number, y: number, z: number, m: THREE.Material) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 28), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; room(n).add(b); trash.push(b.geometry); return b; };
    const need = new Set(film.cuts.map((c) => c.set)), dark = paint("#15181C", 0.5), wood = paint("#6B4A30", 0.55), steel = paint("#A9B0B6", 0.3, { metalness: 0.8 });
    const chair = (n: SetName, x: number, z: number, yaw: number, m: THREE.Material) => { const g = new THREE.Group(); for (const [w, h, d, a, b, c] of [[0.48, 0.07, 0.46, 0, 0.42, 0], [0.48, 0.52, 0.06, 0, 0.72, -0.24]] as const) { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(a, b, c); q.castShadow = q.receiveShadow = true; g.add(q); trash.push(q.geometry); } g.position.set(x, 0, z); g.rotation.y = yaw; room(n).add(g); };
    if (need.has("green")) {
      box("green", 14, 0.05, 12, 0, -0.026, 0, paint("#23262C", 0.95));
      const drape = paint("#101318", 0.95); for (let i = 0; i < 24; i++) round("green", 0.16, 0.2, 3.6, -5.6 + i * 0.49, 1.8, -2.6 + 0.06 * Math.sin(i * 2.1), drape);
      box("green", 3, 1.7, 0.05, 2.7, 1.9, -2.3, glow(texture(768, 432, (g) => { g.fillStyle = "#0B1220"; g.fillRect(0, 0, 768, 432); g.fillStyle = one; g.fillRect(0, 330, 768, 102); drawCrest(g, team, 384, 160, 230); g.fillStyle = "#fff"; g.font = "700 46px Arial, sans-serif"; g.textAlign = "center"; g.fillText("ON THE CLOCK", 384, 397); })), false);
      round("green", 0.62, 0.62, 0.04, 0, 0.66, 1.15, paint("#EDEBE4", 0.8)); round("green", 0.6, 0.44, 0.64, 0, 0.32, 1.15, paint("#D9D6CC", 0.95));
      for (const x of [-0.28, 0.05, 0.3]) round("green", 0.028, 0.024, 0.13, x, 0.745, 1.05 + x * 0.3, paint("#CFE4EE", 0.08, { transparent: true, opacity: 0.6 }));
      for (const x of [-0.95, 0, 0.95]) chair("green", x, 0.06, 0, paint("#2B3038", 0.7));
      for (const x of [-4, 4]) { chair("green", x, -0.8, 0.3, dark); round("green", 0.6, 0.45, 0.68, x * 0.95, 0.34, 0.3, paint("#D9D6CC", 0.95)); }
    }
    if (need.has("home")) {
      box("home", 10, 0.05, 9, 0, -0.026, 0, paint("#7A5C40", 0.6)); box("home", 3.6, 0.02, 2.6, 0, 0.005, 1, paint(one, 0.98)); box("home", 10, 3, 0.1, 0, 1.5, -1.5, paint("#CDC3B2", 0.95), false).receiveShadow = true;
      const sofa = paint("#5B6470", 0.95); box("home", 3.1, 0.4, 0.95, 0, 0.24, -0.02, sofa); box("home", 3.1, 0.62, 0.26, 0, 0.66, -0.46, sofa); for (const s of [-1, 1]) box("home", 0.28, 0.62, 0.95, s * 1.62, 0.35, -0.02, sofa);
      box("home", 1.2, 0.85, 0.05, -1.4, 1.95, -1.42, paint("#3A2A1C", 0.6)); box("home", 1.08, 0.73, 0.06, -1.4, 1.95, -1.415, glow(texture(320, 216, (g) => { g.fillStyle = "#E8E2D4"; g.fillRect(0, 0, 320, 216); drawCrest(g, team, 160, 108, 170); }), "#d8d2c6"), false);
      round("home", 0.02, 0.02, 1.5, 2.35, 0.75, -0.6, steel); const shade = round("home", 0.17, 0.27, 0.32, 2.35, 1.6, -0.6, glow(null, "#FFD9A0")); shade.castShadow = false; const lamp = new THREE.PointLight("#FFC98A", 6, 6, 1.6); lamp.position.set(2.35, 1.55, -0.3); room("home").add(lamp);
    }
    if (need.has("yard")) {
      box("yard", 24, 0.05, 20, 0, -0.026, 0, paint("#4C7A3C", 1)); box("yard", 12, 2.9, 0.1, 0, 1.45, -2.6, paint("#B9B0A0", 0.95)); for (const x of [-3, 3]) box("yard", 1.3, 1.1, 0.06, x, 1.6, -2.54, glow(null, "#FFD58E"), false);
      for (let i = 0; i < 26; i++) { const b = round("yard", 0.035, 0.035, 0.06, -5.6 + i * 0.45, 2.75 - Math.abs(Math.sin(i * 0.52)) * 0.32, -0.6, glow(null, "#FFE2A8")); b.castShadow = false; }
      for (const x of [-0.95, 0, 0.95]) chair("yard", x, 0.06, 0, paint("#E8E4DA", 0.7));
      box("yard", 2.6, 0.05, 0.9, 0, 0.72, 1.35, paint(one, 0.9)); for (const s of [-1, 1]) box("yard", 0.05, 0.7, 0.7, s * 1.1, 0.35, 1.35, steel);
    }
    if (need.has("stage")) {
      box("stage", 26, 0.05, 20, 0, -0.026, 0, paint("#12151B", 0.32)); box("stage", 10, 0.03, 0.9, -1.8, 0.004, 0.15, paint(one, 0.85));
      const big = texture(1280, 560, (g) => { const l = g.createLinearGradient(0, 0, 1280, 560); l.addColorStop(0, one); l.addColorStop(1, `#${new THREE.Color(one).multiplyScalar(0.35).getHexString()}`); g.fillStyle = l; g.fillRect(0, 0, 1280, 560); g.fillStyle = two; g.globalAlpha = 0.5; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(i * 230 - 200, 560); g.lineTo(i * 230 + 60, 0); g.lineTo(i * 230 + 84, 0); g.lineTo(i * 230 - 176, 560); g.fill(); } g.globalAlpha = 1; drawCrest(g, team, 300, 280, 420); g.fillStyle = "#fff"; g.textAlign = "left"; g.font = "900 118px Arial Narrow, Arial, sans-serif"; g.fillText(title.toUpperCase(), 560, 262); g.font = `700 ${Math.min(76, 1000 / Math.max(9, name.length))}px Arial, sans-serif`; g.fillText(name.toUpperCase(), 562, 366); });
      box("stage", 11, 4.8, 0.08, 0.3, 2.9, -3, glow(big, "#c9c9c9"), false);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) box("stage", 0.12, 5.4, 0.12, s * (6.6 + i * 0.7), 2.7, -2.4 + i * 1.3, glow(null, i % 2 ? two : one), false);
      box("stage", 0.62, 1.08, 0.46, 2.1, 0.54, 0, dark); box("stage", 0.5, 0.5, 0.02, 2.1, 0.66, 0.245, glow(texture(200, 200, (g) => { g.fillStyle = "#0E1116"; g.fillRect(0, 0, 200, 200); drawCrest(g, team, 100, 100, 180); })), false);
      // The crowd in front of it: heads, and a few phones held up.
      const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.115, 10, 8), paint("#15181E", 0.9), 150), chests = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.2, 0.34, 3, 8), paint("#ffffff", 0.95), 150), m4 = new THREE.Matrix4(), cc = new THREE.Color();
      for (let i = 0; i < 150; i++) { const row = Math.floor(i / 25), x = (i % 25 - 12) * 0.62 + (row % 2) * 0.3, z = 8.2 + row * 0.85, y = -0.35 + row * 0.05 + 0.08 * Math.sin(i * 5.1); heads.setMatrixAt(i, m4.makeTranslation(x, y + 0.98, z)); chests.setMatrixAt(i, m4.makeTranslation(x, y + 0.5, z)); chests.setColorAt(i, cc.set(i % 5 < 3 ? one : i % 5 === 3 ? two : "#3A3F47").multiplyScalar(0.55)); }
      room("stage").add(heads, chests); trash.push(heads.geometry, chests.geometry);
    }
    if (need.has("office")) {
      box("office", 11, 0.05, 10, 0, -0.026, 0, paint("#3B3029", 0.7)); box("office", 11, 3.2, 0.1, 0, 1.6, -2.1, paint(`#${new THREE.Color(one).lerp(new THREE.Color("#1A1D22"), 0.55).getHexString()}`, 0.9)).castShadow = false;
      const crest = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshStandardMaterial({ map: texture(384, 384, (g) => drawCrest(g, team, 192, 192, 356)), transparent: true, roughness: 0.6 })); crest.position.set(0.1, 1.95, -2.03); room("office").add(crest); trash.push(crest.geometry);
      box("office", 1.1, 0.05, 0.86, 0, 0.75, 0.1, wood); for (const s of [-1, 1]) box("office", 0.06, 0.74, 0.76, s * 0.48, 0.37, 0.1, wood); box("office", 0.24, 0.004, 0.32, -0.3, 0.778, 0.1, paint("#F2F1EA", 0.9)); box("office", 0.012, 0.008, 0.15, -0.14, 0.782, 0.2, dark);
      chair("office", 0.86, 0.1, -Math.PI / 2, dark); chair("office", -0.86, 0.1, Math.PI / 2, dark);
      for (const s of [-1, 1]) { box("office", 1.5, 0.05, 0.34, s * 3, 1.35, -1.88, wood); box("office", 1.5, 0.05, 0.34, s * 3, 1.85, -1.88, wood); for (let i = 0; i < 4; i++) round("office", 0.05, 0.075, 0.24, s * 3 - 0.5 + i * 0.33, 1.5 + (i % 2) * 0.5, -1.86, paint(i % 2 ? "#C9A13B" : "#B4BBC1", 0.25, { metalness: 0.85 })); }
      box("office", 0.06, 2, 2.6, -4.3, 1.6, 0.2, glow(null, "#A9C6E8"), false); const day = new THREE.PointLight("#CFE2FF", 14, 9, 1.4); day.position.set(-3.6, 2.2, 0.4); room("office").add(day);
    }
    if (need.has("tunnel")) {
      const wall = paint("#7E8285", 0.9), low = paint(one, 0.75);
      box("tunnel", 5, 0.05, 26, 0, -0.026, -1, paint("#3B3E42", 0.55));
      for (const s of [-1, 1]) { box("tunnel", 0.12, 3.1, 20, s * 2, 1.55, -4, wall, false).receiveShadow = true; box("tunnel", 0.02, 1.15, 20, s * 1.93, 0.58, -4, low, false); box("tunnel", 0.03, 0.06, 20, s * 1.92, 1.19, -4, paint(two, 0.6), false); round("tunnel", 0.07, 0.07, 20, s * 1.55, 2.85, -4, steel).rotation.x = Math.PI / 2; }
      box("tunnel", 4.2, 0.12, 20, 0, 3.12, -4, paint("#54585C", 0.95), false);
      for (let z = -12; z < 6; z += 3) { box("tunnel", 1.7, 0.05, 0.22, 0, 3.03, z, glow(null, "#FFF4DC"), false); const l = new THREE.PointLight("#FFEBCB", 5, 6, 1.5); l.position.set(0, 2.8, z); if (z > -10 && z < 4) room("tunnel").add(l); }
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshStandardMaterial({ map: texture(512, 256, (g) => drawCrest(g, team, 256, 128, 236)), transparent: true, roughness: 0.7 })); sign.position.set(-1.9, 2, -3.2); sign.rotation.y = Math.PI / 2; room("tunnel").add(sign); trash.push(sign.geometry);
      // The end of it: grass, and more light than the eye can take.
      box("tunnel", 18, 0.04, 12, 0, -0.02, 12, paint("#3F7A3C", 1), false); box("tunnel", 16, 7, 0.1, 0, 3, 17, glow(null, "#DCE9F7"), false); const day = new THREE.PointLight("#EAF3FF", 46, 16, 1.2); day.position.set(0, 3, 8); room("tunnel").add(day);
    }
    if (need.has("lockers")) {
      const wood2 = paint("#5C4130", 0.6), inner = paint("#1B1D21", 0.8), cloth = paint(one, 0.9), pale = paint("#ECEDE8", 0.9);
      box("lockers", 13, 0.05, 11, 0, -0.026, 0, paint(`#${new THREE.Color(one).multiplyScalar(0.45).getHexString()}`, 0.95)); box("lockers", 13, 3.4, 0.1, 0, 1.7, -2.6, paint("#2A2C30", 0.9), false);
      const mark = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshStandardMaterial({ map: texture(384, 384, (g) => drawCrest(g, team, 192, 192, 360)), transparent: true, roughness: 0.9 })); mark.rotation.x = -Math.PI / 2; mark.position.set(0, 0.006, 1.6); room("lockers").add(mark); trash.push(mark.geometry);
      for (let i = 0; i < 9; i++) {
        const x = -5 + i * 1.25;
        for (const s of [-1, 1]) box("lockers", 0.05, 2.3, 0.7, x + s * 0.58, 1.15, -2.2, wood2); box("lockers", 1.12, 2.3, 0.04, x, 1.15, -2.52, inner); box("lockers", 1.12, 0.05, 0.7, x, 1.95, -2.2, wood2); box("lockers", 1.12, 0.1, 0.62, x, 0.48, -2.2, wood2);
        box("lockers", 0.5, 0.72, 0.12, x, 1.42, -2.36, i % 3 ? cloth : pale); const hat = round("lockers", 0.14, 0.16, 0.2, x - 0.2, 2.1, -2.2, cloth); hat.castShadow = false; box("lockers", 0.3, 0.12, 0.28, x + 0.2, 0.6, -2.05, i % 2 ? dark : pale);
        box("lockers", 0.7, 0.03, 0.03, x, 2.28, -1.9, glow(null, "#FFE9C4"), false);
      }
      for (const x of [-3.6, 3.6]) box("lockers", 0.5, 0.44, 2.2, x, 0.22, 1.2, wood2);
    }
    if (need.has("war")) {
      box("war", 12, 0.05, 10, 0, -0.026, 0, paint("#2A2E35", 0.95)); box("war", 12, 3.4, 0.1, 0, 1.7, -2.4, paint("#3A4049", 0.95)).castShadow = false;
      // The board: every name a magnet, a column for each position.
      const cols = props.board ?? [];
      box("war", 6.6, 2.3, 0.05, 0, 1.85, -2.32, paint("#1B1F25", 0.6));
      box("war", 6.4, 2.1, 0.02, 0, 1.85, -2.285, glow(texture(1920, 630, (g) => {
        g.fillStyle = "#E4E7E3"; g.fillRect(0, 0, 1920, 630); g.textAlign = "left";
        const w = 1920 / Math.max(1, cols.length);
        cols.forEach((col, i) => {
          g.fillStyle = one; g.fillRect(i * w + 6, 10, w - 12, 52); g.fillStyle = "#fff"; g.font = "700 34px Arial, sans-serif"; g.fillText(col.head, i * w + 20, 48, w - 36);
          col.names.slice(0, 9).forEach((n, k) => { g.fillStyle = (k + i) % 4 ? "#FBFBF8" : "#FFE9A8"; g.fillRect(i * w + 10 + ((k * 7 + i) % 5), 74 + k * 60, w - 24, 50); g.fillStyle = "#15181C"; g.font = "600 29px Arial, sans-serif"; g.fillText(n, i * w + 24, 109 + k * 60, w - 48); });
        });
      }), "#b9bcb8"), false);
      box("war", 5, 0.07, 1.15, 0, 0.74, 0.12, wood); for (const s of [-1, 1]) box("war", 0.1, 0.72, 0.9, s * 2.1, 0.36, 0.12, dark);
      for (const x of [-1.55, 0, 1.55]) { chair("war", x, -0.72, 0, dark); box("war", 0.42, 0.012, 0.3, x + 0.1, 0.783, 0.02, paint("#F1F1EC", 0.9)); box("war", 0.36, 0.23, 0.015, x - 0.36, 0.9, 0.12, dark); round("war", 0.035, 0.03, 0.1, x + 0.48, 0.83, 0.2, paint(one, 0.4)); }
      box("war", 0.24, 0.07, 0.24, 0.75, 0.81, 0.35, dark);
      const crest = box("war", 0.9, 0.9, 0.02, 4.3, 1.95, -2.33, glow(texture(256, 256, (g) => { g.fillStyle = "#3A4049"; g.fillRect(0, 0, 256, 256); drawCrest(g, team, 128, 128, 236); }), "#cfcfcf"), false); crest.castShadow = false;
      const up = new THREE.PointLight("#FFF3DF", 16, 9, 1.5); up.position.set(0, 3.1, 0.8); room("war").add(up);
    }
    scene.add(new THREE.HemisphereLight("#E8EEF6", "#22262C", 0.72));
    const key = new THREE.SpotLight("#FFF1DC", 70, 16, 0.7, 0.6, 1.6), rim = new THREE.SpotLight("#CFE0FF", 34, 14, 0.8, 0.8, 1.6), flash = new THREE.PointLight("#F4F8FF", 0, 12, 1.4);
    key.position.set(-2.6, 4.1, 4.8); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; rim.position.set(3, 3.6, -1.6);
    scene.add(key, key.target, rim, rim.target, flash);
    const shirt = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.83, 6, 6), new THREE.MeshStandardMaterial({ map: jerseyPicture(team, num, name.split(" ").at(-1)!), transparent: true, alphaTest: 0.4, roughness: 0.85, side: THREE.DoubleSide }));
    { const p = shirt.geometry.getAttribute("position") as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setZ(i, 0.03 * Math.cos(p.getX(i) * 9) - 0.02 * Math.abs(p.getY(i))); shirt.geometry.computeVertexNormals(); }
    const phone = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.15, 0.009), dark);
    shirt.visible = phone.visible = false; shirt.castShadow = true; scene.add(shirt, phone); trash.push(shirt.geometry, phone.geometry);
    const cam = new THREE.PerspectiveCamera(36, 1, 0.05, 60), left = new THREE.Vector3(), right = new THREE.Vector3(), mid = new THREE.Vector3();
    const men = new Map<Role, { body: Body; plain: PlayerView; hat: PlayerView | null; on: boolean; talk: number }>();
    let gone = false, t = -0.12, last = performance.now(), done = 0, shown = -1, lit = 0, next = 0, holds = false, calls = false;
    loadModels().then(([model]) => {
      if (gone) return;
      for (const role of film.cast) {
        const seat = cast[role];
        if (!seat) continue;
        const view = (hat: boolean) => { const w = coachWear(hat ? { ...seat.look, hat: "cap", hatColor: "first" } : seat.look, team, role), h = seat.heightIn ?? w.heightIn, wear = seat.skin ? { ...w.wear, skin: seat.skin, key: `${w.key}${seat.skin}` } : w.wear, v = new PlayerView(model, { team: 0, num: 0, heightIn: h, weightLb: w.weightLb }, w.look, w.key + (seat.skin ?? ""), wear, role === "man" || role === "coach"); scene.add(v.group); v.group.visible = false; return { v, w, h }; };
        const p = view(false), hat = film.steps.some((s) => s.who === role && s.hat) ? view(true).v : null;
        const body = new Body(`${p.w.key}${role}`, 0, scaleOf({ heightIn: p.h, weightLb: p.w.weightLb, speed: 0, strength: 0, agility: 0 }), "coach");
        // Nobody is anywhere until the plan says so.
        body.put(40 + men.size * 2, 0, 0);
        men.set(role, { body, plain: p.v, hat, on: false, talk: 0 });
      }
      setState("ready"); last = performance.now();
    }, () => !gone && setState("none"));
    const steps = [...film.steps].sort((a, b) => a.t - b.t);
    r.setAnimationLoop((ms) => {
      const [w, h] = [cv.clientWidth, cv.clientHeight], dt = Math.min(0.1, (ms - last) / 1000);
      last = ms;
      if (!w || !h || !men.size) return;
      t += dt;
      fit(r, w, h); cam.aspect = w / h;
      for (; done < steps.length && steps[done].t <= t; done++) {
        const s = steps[done], m = men.get(s.who);
        if (!m) continue;
        if (s.cut) { m.body.put(s.x ?? m.body.x, s.z ?? m.body.z, s.yaw ?? m.body.yaw, s.act ?? "stand"); m.body.clock = 0; }
        else { if (s.act && s.act !== m.body.goal.act) m.body.clock = 0; m.body.go({ ...(s.x !== undefined ? { x: s.x } : {}), ...(s.z !== undefined ? { z: s.z } : {}), ...(s.yaw !== undefined ? { yaw: s.yaw } : {}), ...(s.act ? { act: s.act } : {}), ...(s.pace ? { pace: s.pace } : {}) }, 0); }
        if (s.hat !== undefined) m.on = s.hat;
        if (s.jersey !== undefined) holds = s.jersey;
        if (s.phone !== undefined) calls = s.phone;
        if (s.talk) m.talk = s.talk;
      }
      let i = 0;
      while (i + 1 < film.cuts.length && film.cuts[i + 1].t <= t) i++;
      const c = film.cuts[i], end = film.cuts[i + 1]?.t ?? film.ms / 1000, u = smooth(clamp((t - c.t) / Math.max(0.5, end - c.t), 0, 1));
      if (i !== shown) { shown = i; for (const [n, g] of Object.entries(sets)) g.visible = n === c.set; if (c.line !== undefined) line.current?.(c.line); next = 0.15; }
      const all = [...men.values()].map((m) => m.body);
      for (const [role, m] of men) {
        m.body.update(dt, all);
        const v = m.on && m.hat ? m.hat : m.plain, o = m.on && m.hat ? m.plain : m.hat, { out } = m.body, seen = m.body.x < 30;
        m.talk = Math.max(0, m.talk - dt); v.speaking = m.talk > 0 || m.body.goal.act === "plead";
        out[SIZE] = c.eye[0]; out[SIZE + 1] = 1.5; out[SIZE + 2] = c.eye[2]; out[SIZE + 6] = 1;
        v.group.visible = seen; if (o) o.group.visible = false;
        if (!seen) continue;
        v.pose(out, out, 0, 0);
        if (role !== "man") continue;
        v.palm(true, left); v.palm(false, right);
        shirt.visible = holds && Math.abs(left.y - right.y) < 0.3 && left.y > 0.9 && left.distanceTo(right) < 1; phone.visible = calls;
        mid.addVectors(left, right).multiplyScalar(0.5);
        const f = m.body.yaw; shirt.position.set(mid.x + Math.cos(f) * 0.06, mid.y - 0.2, mid.z + Math.sin(f) * 0.06); shirt.rotation.set(0, Math.PI / 2 - f, 0.03 * Math.sin(t * 2.3));
        phone.position.copy(right).add(new THREE.Vector3(Math.cos(f) * 0.02, 0.05, Math.sin(f) * 0.02)); phone.rotation.set(0.2, Math.PI / 2 - f + 1.3, 0.25);
      }
      if (c.flash && (next -= dt) < 0) { next = Math.max(0.55, 1.5 / c.flash + Math.random() * 0.8); lit = 1; flash.position.set(c.eye[0] - 1.6 + Math.random() * 3.2, 1.7, c.eye[2] + 0.4); }
      lit = Math.max(0, lit - dt * 7); flash.intensity = 7 * lit * lit;
      const to = c.to ?? c.eye, tall = Math.max(1, 0.95 / cam.aspect), e = [0, 1, 2].map((k) => c.eye[k] + (to[k] - c.eye[k]) * u);
      cam.fov = c.fov ?? 38;
      cam.position.set(c.aim[0] + (e[0] - c.aim[0]) * tall, e[1], c.aim[2] + (e[2] - c.aim[2]) * tall); cam.lookAt(c.aim[0], c.aim[1], c.aim[2]); cam.updateProjectionMatrix();
      key.target.position.set(c.aim[0], 1, c.aim[2]); rim.target.position.set(c.aim[0], 1.2, c.aim[2]);
      r.render(scene, cam);
      (window as { __film?: number }).__film = t;
    });
    return () => { gone = true; r.setAnimationLoop(null); for (const m of men.values()) { m.plain.dispose(); m.hat?.dispose(); } for (const x of trash) x.dispose(); r.dispose(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="gx-theatre" data-state={state}><canvas ref={el} aria-hidden="true" /></div>;
}
