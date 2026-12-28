/** Two ways to put a small thing on a coach: hung on one part of his body, or sewn to his clothes so that it goes where they go. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CENTRE } from "../sim/physics/body";
import type { Shape } from "./bodyShape";
import { fill, weigh, type P3 } from "./tailor";

export interface Pen { add(g: THREE.BufferGeometry, hex: string | THREE.Color): Pen; tube(pts: P3[], r: number, hex: string | THREE.Color, n?: number, sides?: number): Pen }
export const pipe = (pts: P3[], r: number, n = 14, sides = 6, shut = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), shut), n, r, sides, shut);
export const ball = (r: P3, at: P3, w = 18, h = 12) => new THREE.SphereGeometry(1, w, h).scale(...r).translate(...at);
export const box = (s: P3, at: P3) => new THREE.BoxGeometry(...s).translate(...at);
/** A sheet through a grid of points. A color may come with each. */
export function sheet(rows: number, cols: number, at: (u: number, v: number) => P3, ink?: (u: number, v: number) => THREE.Color): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = [], color: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const [u, v] = [i / cols, j / rows]; pos.push(...at(u, v)); uv.push(u, v); if (ink) color.push(...ink(u, v).toArray()); if (i < cols && j < rows) { const a = j * (cols + 1) + i, b = a + cols + 1; index.push(a, a + 1, b, b, a + 1, b + 1); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); if (ink) g.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}
const ready = (g: THREE.BufferGeometry, hex: string | THREE.Color) => {
  const flat = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(flat.attributes)) if (k !== "position" && k !== "normal" && k !== "color") flat.deleteAttribute(k);
  if (!flat.getAttribute("color")) { const k = new THREE.Color(hex), n = flat.getAttribute("position").count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); flat.setAttribute("color", new THREE.BufferAttribute(a, 3)); }
  return flat;
};

/** Hangs loose pieces on one part of him; places are where they are on the model. */
export class Pile implements Pen {
  private bits: THREE.BufferGeometry[] = [];
  constructor(private part: number, private shape?: (p: P3) => void) {}
  add(g: THREE.BufferGeometry, hex: string | THREE.Color) {
    const flat = ready(g, hex), at = flat.getAttribute("position") as THREE.BufferAttribute, c = CENTRE[this.part];
    if (this.shape) { const p: P3 = [0, 0, 0]; for (let i = 0; i < at.count; i++) { p[0] = at.getX(i); p[1] = at.getY(i); p[2] = at.getZ(i); this.shape(p); at.setXYZ(i, ...p); } }
    this.bits.push(flat.translate(-c[0], -c[1], -c[2]));
    return this;
  }
  tube(pts: P3[], r: number, hex: string | THREE.Color, n = 14, sides = 6) { return this.add(pipe(pts, r, n, sides), hex); }
  mesh(m: THREE.Material): THREE.Mesh | null {
    if (!this.bits.length) return null;
    const out = new THREE.Mesh(mergeGeometries(this.bits)!, m);
    out.matrixAutoUpdate = false; out.castShadow = true;
    return out;
  }
}
/** Sews pieces to his clothes: each corner goes with the bones the cloth under it goes with. `bone` ties a piece to one bone whole. */
export class Thread implements Pen {
  private bits: THREE.BufferGeometry[] = [];
  constructor(private names: readonly string[], private form: Shape, private kind: "top" | "legs" | "head" = "top") {}
  add(g: THREE.BufferGeometry, hex: string | THREE.Color, bone?: string) {
    const flat = ready(g, hex), n = flat.getAttribute("position").count;
    flat.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint16Array(n * 4), 4)); flat.setAttribute("skinWeight", new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    this.tie(flat, bone);
    this.bits.push(flat);
    return this;
  }
  private tie(g: THREE.BufferGeometry, bone?: string) {
    const at = g.getAttribute("position"), si = g.getAttribute("skinIndex"), sw = g.getAttribute("skinWeight"), by = weigh(this.names);
    for (let i = 0; i < at.count; i++) {
      const p: P3 = [at.getX(i), at.getY(i), at.getZ(i)];
      if (bone) { si.setX(i, Math.max(0, this.names.indexOf(bone))); sw.setX(i, 1); continue; }
      by(p, this.kind).forEach(([b, w], k) => { si.setComponent(i, k, b); sw.setComponent(i, k, w); });
      at.setXYZ(i, ...fill(this.form, p, this.kind));
    }
  }
  /** A piece that keeps its own picture: it is tied on and handed back. */
  loose(g: THREE.BufferGeometry) { const n = g.getAttribute("position").count; g.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint16Array(n * 4), 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(new Float32Array(n * 4), 4)); this.tie(g); g.computeVertexNormals(); return g; }
  tube(pts: P3[], r: number, hex: string | THREE.Color, n = 14, sides = 6) { return this.add(pipe(pts, r, n, sides), hex); }
  geometry() { return this.bits.length ? mergeGeometries(this.bits)! : null; }
}
