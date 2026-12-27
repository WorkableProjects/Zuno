/** Signs in the air while somebody is playing: the button for each receiver over his head, his name at his feet, and the middle linebacker's mark. The same size on screen wherever he stands. */
import { padNow } from "../control/playPad";
import { padWords } from "../sim/control/pad";
import * as THREE from "three";
import { canvas, fitText } from "./paint";
import type { Shot } from "./cameras";
import type { Where } from "./marks";

export type Badge = "cross" | "circle" | "square" | "triangle" | "l1" | "r1" | "mike";
export interface Float { index: number; badge?: Badge; name?: string }
const SHAPES: Partial<Record<Badge, string>> = { cross: "M-22-22L22 22M22-22L-22 22", circle: "M0-24A24 24 0 1 0 .1-24Z", square: "M-21-21H21V21H-21Z", triangle: "M0-25L25 18H-25Z" };
const DISC: Partial<Record<Badge, string>> = { cross: "#2F7FE0", circle: "#E23B55", square: "#BC4BB6", triangle: "#129A87" };

function paintBadge(b: Badge): HTMLCanvasElement {
  const [c, g] = canvas(128, 128);
  g.translate(64, 64);
  if (b === "mike") {
    g.fillStyle = "#19B8D6";
    g.fill(new Path2D("M-46-44H46L0 50Z"));
    g.fillStyle = "#FFFFFF";
    fitText(g, "M", 0, -18, 50, 38, "block");
    return c;
  }
  // The letter on his own controller or keyboard; the shapes belong to a PlayStation's.
  const own = padNow(), said = own === "ps" ? undefined : padWords(`{${b}}`, own);
  if (said && !said.startsWith("{")) {
    g.fillStyle = own === "xbox" ? { A: "#2E9E4A", B: "#D13B3B", X: "#2F6BFF", Y: "#D9A21B" }[said] ?? "#10141A" : "#10141A";
    g.strokeStyle = "#FFFFFF";
    g.lineWidth = 7;
    g.beginPath();
    if (own === "xbox" && said.length === 1) g.arc(0, 0, 46, 0, 7); else g.roundRect(-48, -40, 96, 80, 16);
    g.fill();
    g.stroke();
    g.fillStyle = "#FFFFFF";
    fitText(g, said, 0, 2, 70, said.length > 1 ? 40 : 60, "block");
    return c;
  }
  if (b === "r1" || b === "l1") {
    g.fillStyle = "#10141A";
    g.strokeStyle = "#FFFFFF";
    g.lineWidth = 7;
    const p = new Path2D("M-50-32H50V6Q46 34 18 36H-18Q-46 34-50 6Z");
    g.fill(p);
    g.stroke(p);
    g.fillStyle = "#FFFFFF";
    fitText(g, b.toUpperCase(), 0, 0, 58, 36, "block");
    return c;
  }
  g.fillStyle = DISC[b]!;
  g.beginPath();
  g.arc(0, 0, 58, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#0C1016";
  g.lineWidth = 11;
  g.lineJoin = g.lineCap = "round";
  g.stroke(new Path2D(SHAPES[b]!));
  return c;
}
function paintName(name: string): HTMLCanvasElement {
  const [c, g] = canvas(320, 56), text = name.toUpperCase();
  g.font = "600 38px 'Field Tall', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.lineWidth = 9;
  g.strokeStyle = "rgba(8,11,16,.85)";
  g.strokeText(text, 160, 30, 300);
  g.fillStyle = "#FFFFFF";
  g.fillText(text, 160, 30, 300);
  return c;
}

/** How far to the side a sign has to come in to be in the picture, metres: somebody out of sight keeps his button at the edge, on his side. */
export function pullIn(p: [number, number, number], shot: Pick<Shot, "eye" | "target" | "fov">, aspect: number): [number, number] {
  const [fx, fy, fz] = [0, 1, 2].map((i) => shot.target[i] - shot.eye[i]), long = Math.hypot(fx, fy, fz) || 1, flat = Math.hypot(fx, fz) || 1;
  const [dx, dy, dz] = [0, 1, 2].map((i) => p[i] - shot.eye[i]), depth = (dx * fx + dy * fy + dz * fz) / long;
  if (depth < 1) return [0, 0];
  const rx = -fz / flat, rz = fx / flat, side = dx * rx + dz * rz;
  const most = depth * Math.tan((shot.fov * Math.PI) / 360) * (aspect - 0.075), by = Math.max(-most, Math.min(most, side)) - side;
  return [rx * by, rz * by];
}

export class Floats {
  readonly group = new THREE.Group();
  private items: Array<{ index: number; sprite: THREE.Sprite; name: boolean }> = [];
  private kept = new Map<string, THREE.SpriteMaterial>();
  private key = "";

  private material(id: string, paint: () => HTMLCanvasElement) {
    let m = this.kept.get(id);
    if (!m) {
      const map = new THREE.CanvasTexture(paint());
      map.colorSpace = THREE.SRGBColorSpace;
      m = new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false, toneMapped: false, fog: false });
      this.kept.set(id, m);
    }
    return m;
  }
  set(list: Float[]) {
    const key = JSON.stringify(list);
    if (key === this.key) return;
    this.key = key;
    this.group.clear();
    this.items = [];
    const put = (index: number, m: THREE.SpriteMaterial, name: boolean) => {
      const sprite = new THREE.Sprite(m);
      sprite.renderOrder = name ? 19 : 20;
      sprite.frustumCulled = false;
      this.group.add(sprite);
      this.items.push({ index, sprite, name });
    };
    for (const f of list) {
      if (f.badge) put(f.index, this.material(`${padNow()} ${f.badge}`, () => paintBadge(f.badge!)), false);
      if (f.name) put(f.index, this.material(`name ${f.name}`, () => paintName(f.name!)), true);
    }
  }
  /** `dir` is the way the camera looks along the field. */
  update(where: Where, dir: 1 | -1, shot: Shot, aspect: number) {
    const k = 2 * Math.tan((shot.fov * Math.PI) / 360);
    for (const { index, sprite, name } of this.items) {
      const p = where(index);
      sprite.visible = !!p;
      if (!p) continue;
      const [x, z] = name ? [-dir * 0.9, 0] : pullIn([p.x, 2.55, p.z], shot, aspect);
      sprite.position.set(p.x + x, name ? 0 : 2.55, p.z + z);
      if (name) sprite.scale.set(k * 0.19, k * 0.03325, 1);
      else sprite.scale.set(k * 0.043, k * 0.043, 1);
    }
  }
  dispose() {
    this.group.clear();
    for (const m of this.kept.values()) { m.map?.dispose(); m.dispose(); }
    this.kept.clear();
  }
}
