/** Collects many simple shapes into one mesh, so a whole stadium costs a handful of draw calls. */
import * as THREE from "three";
import type { V3 } from "./look";

export type Rgb = [number, number, number];
const scratch = new THREE.Color();
/** A colour as linear light, optionally dimmed. */
export const tone = (hex: string, k = 1): Rgb => {
  scratch.set(hex);
  return [scratch.r * k, scratch.g * k, scratch.b * k];
};
export const blend = (a: Rgb, b: Rgb, u: number): Rgb => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
export const dim = (a: Rgb, k: number): Rgb => [a[0] * k, a[1] * k, a[2] * k];

export class Mesher {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  uv: number[] = [];
  idx: number[] = [];
  /** Set to work out light per corner while building (rooms under the stand). */
  bake: ((p: V3, n: V3, c: Rgb) => Rgb) | null = null;

  /** Corners go anticlockwise seen from the front. One colour, or one for each corner. */
  quad(a: V3, b: V3, c: V3, d: V3, col: Rgb | [Rgb, Rgb, Rgb, Rgb], uv: number[] = [0, 0, 1, 0, 1, 1, 0, 1]) {
    const e1 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const e2 = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
    let n: V3 = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const l = Math.hypot(...n) || 1;
    n = [n[0] / l, n[1] / l, n[2] / l];
    const i = this.pos.length / 3;
    const each = (Array.isArray(col[0]) ? col : [col, col, col, col]) as Rgb[];
    [a, b, c, d].forEach((p, k) => {
      this.pos.push(...p);
      this.nor.push(...n);
      this.col.push(...(this.bake ? this.bake(p, n, each[k]) : each[k]));
    });
    this.uv.push(...uv);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  /** A quad cut into small ones so light can fall off across it. */
  sheet(a: V3, b: V3, c: V3, d: V3, col: Rgb, nu: number, nv: number) {
    const at = (u: number, v: number): V3 => [0, 1, 2].map((k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v) as V3;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) this.quad(at(i / nu, j / nv), at((i + 1) / nu, j / nv), at((i + 1) / nu, (j + 1) / nv), at(i / nu, (j + 1) / nv), col, [i / nu, j / nv, (i + 1) / nu, j / nv, (i + 1) / nu, (j + 1) / nv, i / nu, (j + 1) / nv]);
  }
  /** Box from its centre and full size, turned about the vertical. */
  box(at: V3, size: V3, col: Rgb, turn = 0, skipBottom = true) {
    const [w, h, d] = [size[0] / 2, size[1] / 2, size[2] / 2];
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const p = (x: number, y: number, z: number): V3 => [at[0] + x * w * c + z * d * s, at[1] + y * h, at[2] - x * w * s + z * d * c];
    this.quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), col);
    this.quad(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1), col);
    this.quad(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), col);
    this.quad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1), col);
    this.quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), col);
    if (!skipBottom) this.quad(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1), col);
  }
  /** Round bar through a list of points. */
  tube(points: V3[], radius: number | number[], col: Rgb, sides = 6) {
    const up = new THREE.Vector3(0, 1, 0);
    const rings = points.map((p, i) => {
      const a = new THREE.Vector3(...points[Math.max(0, i - 1)]);
      const dir = new THREE.Vector3(...points[Math.min(points.length - 1, i + 1)]).sub(a).normalize();
      const side = Math.abs(dir.y) > 0.98 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3().crossVectors(up, dir).normalize();
      const top = new THREE.Vector3().crossVectors(dir, side).normalize();
      const r = typeof radius === "number" ? radius : radius[i];
      return Array.from({ length: sides }, (_, k) => {
        const t = (k / sides) * Math.PI * 2;
        const n = side.clone().multiplyScalar(Math.cos(t)).addScaledVector(top, Math.sin(t));
        return { p: n.clone().multiplyScalar(r).add(new THREE.Vector3(...p)), n };
      });
    });
    const base = this.pos.length / 3;
    for (const ring of rings) for (const { p, n } of ring) {
      const at: V3 = [p.x, p.y, p.z];
      const nn: V3 = [n.x, n.y, n.z];
      this.pos.push(...at);
      this.nor.push(...nn);
      this.col.push(...(this.bake ? this.bake(at, nn, col) : col));
      this.uv.push(0, 0);
    }
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sides; k++) {
      const a = base + i * sides + k;
      const b = base + i * sides + ((k + 1) % sides);
      this.idx.push(a, b, b + sides, a, b + sides, a + sides);
    }
  }
  /** Adds a ready-made three.js shape in one colour. */
  shape(geo: THREE.BufferGeometry, col: Rgb) {
    const i = this.pos.length / 3;
    const p = geo.getAttribute("position");
    const n = geo.getAttribute("normal");
    for (let k = 0; k < p.count; k++) {
      const at: V3 = [p.getX(k), p.getY(k), p.getZ(k)];
      const nn: V3 = [n.getX(k), n.getY(k), n.getZ(k)];
      this.pos.push(...at);
      this.nor.push(...nn);
      this.col.push(...(this.bake ? this.bake(at, nn, col) : col));
      this.uv.push(0, 0);
    }
    if (geo.index) for (let k = 0; k < geo.index.count; k++) this.idx.push(i + geo.index.getX(k));
    else for (let k = 0; k < p.count; k++) this.idx.push(i + k);
    geo.dispose();
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    return g;
  }
}
