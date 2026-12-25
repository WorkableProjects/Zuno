/** Signs in the air while somebody is playing: the button for each receiver over his head, his name at his feet, and the middle linebacker's mark. The same size on screen wherever he stands. */
import * as THREE from "three";
import { canvas, fitText } from "./paint";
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
      if (f.badge) put(f.index, this.material(f.badge, () => paintBadge(f.badge!)), false);
      if (f.name) put(f.index, this.material(`name ${f.name}`, () => paintName(f.name!)), true);
    }
  }
  /** `dir` is the way the camera looks along the field, `fov` its vertical angle. */
  update(where: Where, dir: 1 | -1, fov: number) {
    const k = 2 * Math.tan((fov * Math.PI) / 360);
    for (const { index, sprite, name } of this.items) {
      const p = where(index);
      sprite.visible = !!p;
      if (!p) continue;
      sprite.position.set(name ? p.x - dir * 0.9 : p.x, name ? 0 : 2.55, p.z);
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
