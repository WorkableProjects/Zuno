/**
 * The seven officials: where each one stands for a snap, where he goes while the ball moves, what he signals when it stops, and
 * the flag that comes out of his pocket. Who sees what is up to the rules (sim/rules/officials.ts); these are the same seven.
 */
import * as THREE from "three";
import { atan2, clamp } from "../sim/math";
import type { PlayLogEvent } from "../sim/log/playlog";
import { YARD } from "../sim/physics/units";
import type { Act, Body, Goal, Spot } from "./life";
import { FIELD, rng } from "./look";

export type Post = "ref" | "umpire" | "down" | "line" | "field" | "side" | "back";
export const POSTS: readonly Post[] = ["ref", "umpire", "down", "line", "field", "side", "back"];
/** On a slow machine: the ones the picture cannot do without. */
export const FEW: readonly Post[] = ["ref", "umpire", "down", "line"];
export const LETTER: Record<Post, string> = { ref: "R", umpire: "U", down: "DJ", line: "LJ", field: "F", side: "S", back: "B" };

const PI = Math.PI;
/** The two that work a sideline stand just outside it. */
const OUT = 0.7;
const goalAt = (dir: 1 | -1) => (dir > 0 ? 110 * YARD : 10 * YARD);
const endAt = (dir: 1 | -1) => (dir > 0 ? FIELD.long : 0);

/** Where he stands for a snap. Near the goal line the wings and the deep ones are on it. `kick`: a try at the posts. */
export function postAt(s: Spot, post: Post, kick = false): Goal {
  const { dir } = s, on = dir > 0 ? 0 : PI, back = dir > 0 ? PI : 0, left = (goalAt(dir) - s.x) * dir;
  const deep = (d: number) => s.x + dir * Math.min(d, Math.max(left, 0.4));
  if (kick && (post === "field" || post === "back")) return { x: endAt(dir) + dir * 1.6, z: FIELD.midZ + (post === "field" ? 3.4 : -3.4), yaw: back, act: "stand", pace: 5 };
  switch (post) {
    case "ref": return { x: s.x - dir * 13.5, z: s.z + 6.5, yaw: on, act: "stand", pace: 5 };
    case "umpire": return { x: s.x - dir * 12.4, z: s.z - 6.8, yaw: on, act: "stand", pace: 5 };
    case "down": return { x: s.x, z: -OUT, yaw: PI / 2, act: "hips", pace: 5 };
    case "line": return { x: s.x, z: FIELD.wide + OUT, yaw: -PI / 2, act: "stand", pace: 5 };
    case "side": return { x: deep(20 * YARD), z: -OUT, yaw: dir > 0 ? 2.4 : 0.75, act: "stand", pace: 5.4 };
    case "field": return { x: deep(20 * YARD), z: FIELD.wide + OUT, yaw: dir > 0 ? -2.4 : -0.75, act: "hips", pace: 5.4 };
    case "back": return { x: s.x + dir * Math.min(25 * YARD, left + 9 * YARD), z: clamp(s.z, FIELD.midZ - 4, FIELD.midZ + 4), yaw: back, act: "stand", pace: 5.6 };
  }
}
/**
 * Where the play takes him. The deep ones keep it in front of them, backing up while they can and turning to run when they must;
 * nobody runs past the goal line, because that is where he has to be when the ball gets there.
 */
export function followTo(s: Spot, post: Post, ball: { x: number; z: number }, kick = false): Goal {
  const at = postAt(s, post, kick), { dir } = s;
  if (kick && (post === "field" || post === "back")) return at;
  const gone = (ball.x - s.x) * dir, left = (goalAt(dir) - s.x) * dir, to = (d: number) => s.x + dir * d;
  const yaw = atan2(ball.z - at.z, ball.x - at.x);
  switch (post) {
    case "ref": return { ...at, x: to(clamp(gone - 9, -13.5, left)), z: at.z + (ball.z - s.z) * 0.4, yaw, pace: 7 };
    case "umpire": return { ...at, x: to(clamp(gone - 7.5, -12.4, left)), z: at.z + (ball.z - s.z) * 0.5, yaw, pace: 7 };
    case "down": case "line": {
      // Inside the ten he goes straight to the pylon and straddles the line.
      const x = left < 10 * YARD && gone > -4 ? left : clamp(gone, 0, left);
      return { ...at, x: to(x), yaw, act: "stand", pace: 8 };
    }
    case "side": case "field": return { ...at, x: to(Math.min(left, Math.max((at.x - s.x) * dir, gone + 6.5))), yaw, act: "stand", pace: 8 };
    case "back": return { ...at, x: to(Math.min(left + 9 * YARD, Math.max((at.x - s.x) * dir, gone + 10))), z: at.z + (ball.z - s.z) * 0.35, yaw, pace: 8 };
  }
}

/** What the end of a play makes them do, by what the film says happened. The ones nearest to it have the call. */
export function signalsAt(events: readonly PlayLogEvent[], at: { x: number; z: number }, men: ReadonlyArray<{ post: Post; x: number; z: number }>): Map<Post, Act> {
  const out = new Map<Post, Act>(), near = men.filter((m) => m.post !== "ref").sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z));
  const give = (n: number, act: Act, from = near) => { for (const m of from.slice(0, n)) out.set(m.post, act); };
  // Where the ball is dead is for the ones who look along the line.
  const wings = near.filter((m) => m.post !== "back" && m.post !== "umpire");
  const had = (k: PlayLogEvent["kind"]) => events.some((e) => e.kind === k);
  if (had("good")) { for (const p of ["field", "back"] as const) out.set(p, "score"); out.set("ref", "score"); }
  else if (had("nogood")) for (const p of ["field", "back"] as const) out.set(p, "wave");
  else if (had("touchdown")) { give(3, "score"); out.set("ref", "score"); }
  else if (had("incomplete")) { give(2, "wave"); out.set("ref", "wave"); }
  else if (had("faircatch")) give(1, "clock");
  else if (had("out")) give(1, "clock", wings);
  else give(1, "dead", wings);
  return out;
}

/** Sweat, sun and thirty years of Sundays: seven different people for every crew, and always the same ones for the same crew. */
export interface Look { heightIn: number; weightLb: number; skin: string; hair: string; num: number }
export function lookOf(post: Post, crew: number): Look {
  const r = rng(977 + crew * 131 + POSTS.indexOf(post) * 17), pick = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)];
  return { heightIn: Math.round(68 + r() * 8), weightLb: Math.round(158 + r() * 66), skin: pick(["#c98f63", "#8a5836", "#e3b48c", "#5d3822", "#d9a57c", "#a06a42"]), hair: pick(["#2A1D14", "#15110E", "#8E8A85", "#BDB9B2", "#5A4632", "#6A6460"]), num: Math.floor(3 + r() * 130) };
}

/** A yellow cloth with a bit of sand sewn into it. It is thrown high, lands, and lies there until somebody picks it up. */
export class Flag {
  readonly mesh: THREE.Mesh;
  private t = -1;
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly cloth: THREE.BufferAttribute;
  /** Whose it is. */
  by: Post | null = null;
  /** Where it has just been: a ribbon that fades out behind it while it is in the air. */
  readonly trail: THREE.Mesh;
  private readonly past = new Float32Array(10 * 3);
  constructor() {
    const strip = new THREE.PlaneGeometry(1, 1, 1, 9);
    strip.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: 20 }, (_, i) => [1, 0.77, 0, 0.75 * (1 - Math.floor(i / 2) / 9) ** 1.5]).flat(), 4));
    this.trail = new THREE.Mesh(strip, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
    this.trail.frustumCulled = false; this.trail.visible = false;
    const g = new THREE.PlaneGeometry(0.4, 0.4, 5, 5);
    this.cloth = g.getAttribute("position") as THREE.BufferAttribute;
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: "#F5C400", emissive: "#5A4300", roughness: 0.9, side: THREE.DoubleSide }));
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
  get out() { return this.t >= 0; }
  get place() { return this.to; }
  throw(by: Post, from: { x: number; z: number }, to: { x: number; z: number }) {
    this.by = by;
    this.t = 0;
    this.from.set(from.x, 1.5, from.z);
    // Toward the foul, but never at anybody: it comes down a few steps short.
    const [dx, dz] = [to.x - from.x, to.z - from.z], d = Math.hypot(dx, dz) || 1, far = clamp(d - 2.2, 2, 13);
    this.to.set(from.x + (dx / d) * far, 0.05, clamp(from.z + (dz / d) * far, 0.6, FIELD.wide - 0.6));
    this.mesh.visible = true;
  }
  pick() { this.t = -1; this.by = null; this.mesh.visible = this.trail.visible = false; }
  update(dt: number) {
    if (this.t < 0) return;
    this.t += dt;
    const long = 0.75 + this.from.distanceTo(this.to) * 0.035, u = Math.min(1, this.t / long), slid = clamp((this.t - long) / 0.25, 0, 1);
    this.mesh.position.lerpVectors(this.from, this.to, u);
    this.mesh.position.y = 1.5 * (1 - u) + 0.05 * u + 4 * u * (1 - u) * 2.1;
    this.mesh.rotation.set(-PI / 2 * u + (1 - u) * this.t * 9, (1 - u) * this.t * 7 + u * 0.6, (1 - u) * Math.sin(this.t * 13));
    const { past } = this, at = this.mesh.position, line = this.trail.geometry.getAttribute("position") as THREE.BufferAttribute;
    if (this.t <= dt * 1.5) for (let i = 0; i < 10; i++) past.set([at.x, at.y, at.z], i * 3);
    past.copyWithin(3, 0, 27); past[0] = at.x; past[1] = at.y; past[2] = at.z;
    for (let i = 0; i < 10; i++) { const wide = 0.09 * (1 - i / 11), y = past[i * 3 + 1]; line.setXYZ(i * 2, past[i * 3], y + wide, past[i * 3 + 2]); line.setXYZ(i * 2 + 1, past[i * 3], y - wide, past[i * 3 + 2]); }
    line.needsUpdate = true; this.trail.visible = u < 1 || slid < 1;
    // The sand is in the middle, and the corners come after it.
    if (slid < 1 || this.settled !== this.to.x) {
      for (let i = 0; i < this.cloth.count; i++) {
        const col = i % 6, row = Math.floor(i / 6), [x, y] = [col / 5 - 0.5, row / 5 - 0.5], r = Math.hypot(x, y);
        const air = (r * r * 0.75 + Math.sin(this.t * 24 + i) * 0.05) * (1 - slid), lie = Math.abs(Math.sin(i * 2.3) * 0.045 * r * 2) * slid;
        this.cloth.setXYZ(i, x * (0.4 - 0.16 * (1 - slid)), y * (0.4 - 0.16 * (1 - slid)), air * 0.45 + lie);
      }
      this.cloth.needsUpdate = true;
      this.mesh.geometry.computeVertexNormals();
      if (slid >= 1) this.settled = this.to.x;
    }
  }
  private settled = NaN;
  dispose() { this.trail.geometry.dispose(); (this.trail.material as THREE.Material).dispose(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}

/** What is on it: one frame of the play, stopped, with a ring round what everybody is arguing about. */
function replayPicture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  [c.width, c.height] = [464, 280];
  const g = c.getContext("2d")!;
  const grass = g.createLinearGradient(0, 0, 0, 280);
  grass.addColorStop(0, "#2B5B33"); grass.addColorStop(1, "#4F9A52");
  g.fillStyle = grass; g.fillRect(0, 0, 464, 280);
  g.strokeStyle = "rgb(240 245 240 / .8)"; g.lineWidth = 4;
  for (const x of [-60, 70, 200, 330, 460]) { g.beginPath(); g.moveTo(x + 60, 60); g.lineTo(x, 280); g.stroke(); }
  g.fillStyle = "#F4F5F0"; g.beginPath(); g.moveTo(0, 214); g.lineTo(464, 196); g.lineTo(464, 224); g.lineTo(0, 246); g.fill();
  const man = (x: number, y: number, lean: number, top: string, legs: string) => { g.save(); g.translate(x, y); g.rotate(lean); g.lineCap = "round"; g.strokeStyle = legs; g.lineWidth = 15; g.beginPath(); g.moveTo(-3, 26); g.lineTo(-17, 76); g.moveTo(5, 26); g.lineTo(24, 70); g.stroke(); g.strokeStyle = top; g.lineWidth = 31; g.beginPath(); g.moveTo(0, -12); g.lineTo(0, 18); g.stroke(); g.lineWidth = 11; g.beginPath(); g.moveTo(10, -16); g.lineTo(40, -38); g.moveTo(-8, -14); g.lineTo(22, -44); g.stroke(); g.fillStyle = legs; g.beginPath(); g.arc(3, -44, 15, 0, 7); g.fill(); g.restore(); };
  man(170, 132, 0.12, "#E9EBEE", "#B3BAC2"); man(236, 128, 0.3, "#23436F", "#D9DEE4");
  g.fillStyle = "#7A4220"; g.beginPath(); g.ellipse(291, 88, 15, 9, -0.5, 0, 7); g.fill();
  g.strokeStyle = "#FFD23C"; g.lineWidth = 5; g.beginPath(); g.arc(291, 88, 31, 0, 7); g.stroke();
  g.fillStyle = "#0B0F14"; g.fillRect(0, 0, 464, 30); g.fillStyle = "#fff"; g.font = "700 18px Arial, sans-serif"; g.fillText("REPLAY   CAM 4", 14, 21);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** The replay screen on the sideline: a stand with a hood, and a screen that throws its light in his face. */
/** The chains, off the sideline: two sticks, ten yards of chain between them, and the ball on its spot. `set` puts them where they are needed. */
export class Chains {
  readonly group = new THREE.Group();
  private sticks: THREE.Group[] = [];
  private chain: THREE.InstancedMesh;
  private ball: THREE.Mesh;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  constructor() {
    const orange = new THREE.MeshStandardMaterial({ color: "#E8641E", roughness: 0.6 }), white = new THREE.MeshStandardMaterial({ color: "#EDEFEA", roughness: 0.6 }), steel = new THREE.MeshStandardMaterial({ color: "#B9BEC2", roughness: 0.32, metalness: 0.7 });
    for (let i = 0; i < 2; i++) {
      const s = new THREE.Group();
      for (let k = 0; k < 8; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 8), k % 2 ? white : orange); b.position.y = 0.13 + k * 0.26; b.castShadow = true; s.add(b); }
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 18).rotateX(Math.PI / 2), orange); top.position.y = 2.2; s.add(top);
      const under = new THREE.Mesh(new THREE.CircleGeometry(0.17, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0.42, depthWrite: false })); under.position.y = 0.014; s.add(under);
      this.sticks.push(s);
      this.group.add(s);
    }
    this.chain = new THREE.InstancedMesh(new THREE.TorusGeometry(0.026, 0.006, 5, 10).scale(1.5, 1, 1), steel, LINKS);
    this.chain.frustumCulled = false;
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.142, 20, 14).scale(1, 0.6, 0.6), new THREE.MeshStandardMaterial({ color: "#6E3B1F", roughness: 0.62 }));
    this.ball.castShadow = true;
    const lace = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.006, 0.012), white); lace.position.y = 0.086; this.ball.add(lace);
    this.group.add(this.chain, this.ball);
    this.group.visible = false;
  }
  /** The ball does not move while they come. */
  rest(nose: number, z: number, dir: 1 | -1) { this.ball.position.set(nose - dir * 0.142, 0.086, z); }
  /** `nose` is where the front of the ball is, `stick` where the front stick stands, both along the field. `tight` pulls the chain straight; before that it hangs between them. */
  set(nose: number, stick: number, z: number, dir: 1 | -1, tight: number) {
    const back = stick - dir * 9.144;
    this.ball.position.set(nose - dir * 0.142, 0.086, z);
    this.sticks[0].position.set(stick, 0, z - 0.12);
    this.sticks[1].position.set(back + dir * (1 - tight) * 0.7, 0, z - 0.12);
    for (let i = 0; i < LINKS; i++) {
      const u = i / (LINKS - 1), x = stick + (this.sticks[1].position.x - stick) * u, y = 0.34 - Math.sin(u * Math.PI) * 0.3 * (1 - tight * 0.72);
      this.q.setFromAxisAngle(AXIS, i % 2 ? 0 : Math.PI / 2);
      this.chain.setMatrixAt(i, this.m.compose(HERE.set(x, Math.max(0.03, y), z - 0.12), this.q, ONE));
    }
    this.chain.instanceMatrix.needsUpdate = true;
  }
}
const LINKS = 130, AXIS = new THREE.Vector3(1, 0, 0), HERE = new THREE.Vector3(), ONE = new THREE.Vector3(1.15, 1.15, 1.15);
export function buildMonitor(): THREE.Group {
  const g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: "#15181C", roughness: 0.6 }), glow = new THREE.MeshBasicMaterial({ map: replayPicture(), toneMapped: false });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material = dark) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
  box(0.5, 0.06, 0.5, 0, 0.03, 0);
  box(0.09, 1.1, 0.09, 0, 0.58, 0);
  box(0.66, 0.44, 0.07, 0, 1.32, 0);
  box(0.58, 0.35, 0.01, 0, 1.32, 0.041, glow).name = "screen";
  // The hood keeps the sun off it.
  box(0.7, 0.03, 0.34, 0, 1.555, 0.13);
  for (const s of [-1, 1]) box(0.03, 0.44, 0.34, s * 0.335, 1.33, 0.13);
  return g;
}
/** Who throws it: the nearest one who has it in front of him. */
export const seenBy = (men: ReadonlyArray<{ post: Post; body: Body }>, at: { x: number; z: number }) => [...men].sort((a, b) => Math.hypot(a.body.x - at.x, a.body.z - at.z) - Math.hypot(b.body.x - at.x, b.body.z - at.z))[0];
