/**
 * Clothes for a man who does not play. The body underneath is a player's, so cloth is not laid on him but cut: a trunk without
 * muscles in it, one sleeve from the shoulder to the cuff, a hem that runs straight round, and trousers that hang.
 */
import * as THREE from "three";
import type { CoachLook } from "../gmCoachLook";
import { Z } from "./gear3d";
import { ZONE } from "./uniforms";

const mix = (a: number, b: number, u: number) => a + (b - a) * u, smooth = (a: number, b: number, v: number) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
const along = (keys: ReadonlyArray<readonly [number, ...number[]]>, v: number, c: number) => { let i = 0; while (i < keys.length - 2 && keys[i + 1][0] < v) i++; const a = keys[i], b = keys[i + 1]; return mix(a[c], b[c], smooth(a[0], b[0], v)); };
/** Height, half his width, half his depth, and how far forward the middle is: from the hem up. */
const TRUNK = [[0.88, 0.194, 0.157, -0.018], [0.98, 0.189, 0.15, -0.014], [1.08, 0.174, 0.133, -0.004], [1.2, 0.17, 0.124, 0.002], [1.31, 0.176, 0.12, -0.004], [1.4, 0.158, 0.1, -0.014]] as const;
/** How far out along the arm, how thick the sleeve is there and how far it drops: a long one, and a short one with an open end. */
const LONG = [[0.17, 0.088, 0], [0.24, 0.079, -0.004], [0.32, 0.066, -0.004], [0.44, 0.056, -0.002], [0.56, 0.049, 0], [0.67, 0.043, 0], [0.71, 0.041, 0]] as const;
const SHORT = [[0.17, 0.087, 0], [0.25, 0.079, -0.004], [0.36, 0.074, -0.008], [0.4, 0.073, -0.008]] as const;
const ARM_Y = 1.343;

/** Where the jersey ends all the way round: it is cut for a man who tucks it in. Worked out once for the model. */
const hems = new WeakMap<object, Float32Array>();
const BINS = 48, slot = (x: number, z: number) => ((Math.atan2(x, z) / (Math.PI * 2) + 1) % 1) * BINS;
export function hemOf(rest: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, zones: ArrayLike<number>): Float32Array {
  const have = hems.get(rest);
  if (have) return have;
  const low = new Float32Array(BINS).fill(2);
  for (let v = 0; v < rest.count; v++) if (zones[v] === ZONE.jersey && Math.abs(rest.getX(v)) < 0.24 && rest.getY(v) < 1.2) { const i = Math.floor(slot(rest.getX(v), rest.getZ(v))) % BINS; low[i] = Math.min(low[i], rest.getY(v)); }
  for (let n = 0; n < BINS; n++) for (let i = 0; i < BINS; i++) if (low[i] > 1.5) low[i] = Math.min(low[(i + 1) % BINS], low[(i + BINS - 1) % BINS]);
  hems.set(rest, low);
  return low;
}
/** A place on the cloth over his trunk: `u` round from straight ahead, at a height, and so far off it. */
export function trunkAt(l: CoachLook, u: number, y: number, off = 0): [number, number, number] {
  const low = Math.max(0.88, y), thick = l.top === "jacket" || l.top === "hoodie" ? 1.07 : l.top === "vest" ? 1.02 : 1, belly = [0.93, 0.97, 1.02, 1.08, 1.14][l.build] ?? 1, n = 2.35, c = Math.sin(u), f = Math.cos(u), r = 1 / Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(f), n), 1 / n);
  return [c * r * (along(TRUNK, low, 1) * thick * 1.012 + off), y, along(TRUNK, low, 3) + f * r * (along(TRUNK, low, 2) * thick * (f > 0 ? belly : 1) * 1.012 + off)];
}
/** The bottom of what he wears, all the way round and level: a band of its own over the belt. Null when his shirt is tucked in. */
export function skirt(l: CoachLook): THREE.BufferGeometry {
  const end = l.top === "suit" ? 0.79 : l.top === "polo" ? 0.88 : 0.875, top = 1.09, rows = 7, turns = 44, thick = l.top === "jacket" || l.top === "hoodie" ? 1.07 : l.top === "vest" ? 1.02 : 1, belly = [0.93, 0.97, 1.02, 1.08, 1.14][l.build] ?? 1, pos: number[] = [], index: number[] = [], n = 2.35;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= turns; i++) {
    const y = top + (end - top) * (j / rows), low = Math.max(0.88, y), u = (i / turns) * Math.PI * 2, w = along(TRUNK, low, 1) * thick, d = along(TRUNK, low, 2) * thick, mid = along(TRUNK, low, 3), c = Math.sin(u), f = Math.cos(u), r = 1 / Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(f), n), 1 / n);
    // Ribbed cuffs draw a jacket or a hoodie in at the end; the rest of them hang.
    const drawn = l.top === "hoodie" || l.top === "jacket" || l.top === "quarterzip" ? 1 - 0.045 * smooth(end + 0.05, end, y) : 1, k = (0.985 + 0.03 * smooth(top, top - 0.06, y) + 0.007 * Math.sin(u * 9 + y * 21)) * drawn;
    pos.push(c * r * w * k, y, mid + f * r * d * (f > 0 ? belly : 1) * k);
    if (j < rows && i < turns) { const a = j * (turns + 1) + i, b = a + turns + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
/** One point of the model, in the clothes he wears. */
export function tailor(l: CoachLook, zone: number, p: [number, number, number], hem: Float32Array) {
  const [x, y, z] = p, polo = l.top === "polo", thick = l.top === "jacket" || l.top === "hoodie" ? 1.07 : l.top === "vest" ? 1.02 : 1;
  let s = Math.abs(x);
  const sleeve = zone === Z.armL || zone === Z.armR || zone === Z.foreL || zone === Z.foreR;
  if (zone === ZONE.jersey && s < 0.3) {
    // The hem comes down level, over the belt.
    const i = slot(x, z), a = Math.floor(i) % BINS, edge = mix(hem[a], hem[(a + 1) % BINS], i - Math.floor(i)), end = l.top === "suit" ? 0.8 : polo ? 0.89 : 0.885;
    let h = y < 1.12 ? 1.12 - (1.12 - y) * ((1.12 - end) / Math.max(0.05, 1.12 - edge)) : y;
    h = Math.max(end, h);
    const low = Math.max(0.88, h), w = along(TRUNK, low, 1) * thick, d = along(TRUNK, low, 2) * thick, mid = along(TRUNK, low, 3), belly = [0.93, 0.97, 1.02, 1.08, 1.14][l.build] ?? 1;
    const u = Math.atan2(x / w, (z - mid) / (d * belly)), n = 2.35, c = Math.sin(u), f = Math.cos(u), r = 1 / Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(f), n), 1 / n);
    // Cloth is not a pipe: it hangs in a few soft folds, more of them lower down.
    const fold = 1 + 0.008 * Math.sin(u * 9 + h * 21) * smooth(1.3, 1, h) + 0.006 * Math.sin(h * 46 + u * 3) * smooth(1.16, 1.02, h);
    const k = smooth(1.42, 1.33, h) * smooth(0.25, 0.185, s * (h > 1.2 ? 1 : 0));
    p[0] = mix(x, c * r * w * fold, k); p[1] = h; p[2] = mix(z, mid + f * r * d * (f > 0 ? belly : 1) * fold, k);
  }
  if ((zone === ZONE.jersey && s > 0.17 && p[1] > 1.15) || (sleeve && !polo)) {
    const keys = polo ? SHORT : LONG, from = [p[0], p[1], p[2]];
    // The short sleeve of the jersey runs on down the arm, so that there is no edge in the middle of a long one.
    if (zone === ZONE.jersey && !polo && s > 0.28) { s = Math.min(0.48, 0.28 + (s - 0.28) * 2.2); p[0] = Math.sign(x) * s; }
    const yy = ARM_Y + along(keys, s, 2), r0 = Math.hypot(from[1] - ARM_Y, from[2]) || 1e-4, want = along(keys, s, 1) * thick * (1 + 0.03 * Math.sin(s * 58 + Math.atan2(from[2], from[1] - ARM_Y) * 2) * smooth(0.36, 0.44, s) * smooth(0.66, 0.6, s)) * (zone === ZONE.jersey ? (polo ? 1.02 : mix(1.02, 0.86, smooth(0.4, 0.48, s))) : mix(0.55, 1, smooth(0.36, 0.47, s)));
    const k = zone === ZONE.jersey ? smooth(0.17, 0.225, s) : 1, out = r0 + (want - r0) * 0.96;
    p[1] = mix(from[1], yy + ((from[1] - ARM_Y) / r0) * out, k); p[2] = mix(from[2], (from[2] / r0) * out, k);
  } else if (sleeve && polo && s < 0.42) { const r0 = Math.hypot(y - ARM_Y, z) || 1e-4, k = Math.min(1, along([[0.17, 0.06], [0.4, 0.056], [0.44, 0.06]], s, 1) / r0); p[1] = ARM_Y + (y - ARM_Y) * k - 0.006; p[2] = z * k; }
}
/** Light falls on the clothes, not on what the model had there: new normals for everything he wears, smooth across its seams. */
export function pressed(geo: THREE.BufferGeometry, zones: ArrayLike<number>, polo: boolean, legs: boolean) {
  const pos = geo.getAttribute("position"), old = geo.getAttribute("normal"), index = geo.index, n = pos.count, sum = new Map<string, [number, number, number]>(), key: string[] = new Array(n), own = new Uint8Array(n);
  for (let v = 0; v < n; v++) {
    const z = zones[v];
    own[v] = z === ZONE.jersey || z === ZONE.pants || (legs && z === Z.sock) || (!polo && z >= Z.armL && z <= Z.foreR) ? 1 : 0;
    if (own[v]) { key[v] = `${z === ZONE.pants || z === Z.sock ? "p" : "t"}${Math.round(pos.getX(v) * 1400)},${Math.round(pos.getY(v) * 1400)},${Math.round(pos.getZ(v) * 1400)}`; if (!sum.has(key[v])) sum.set(key[v], [0, 0, 0]); }
  }
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0, end = index ? index.count : n; i < end; i += 3) {
    const [x, y, z] = index ? [index.getX(i), index.getX(i + 1), index.getX(i + 2)] : [i, i + 1, i + 2];
    if (!own[x] && !own[y] && !own[z]) continue;
    a.fromBufferAttribute(pos, x); b.fromBufferAttribute(pos, y).sub(a); c.fromBufferAttribute(pos, z).sub(a); b.cross(c);
    for (const v of [x, y, z]) if (own[v]) { const t = sum.get(key[v])!; t[0] += b.x; t[1] += b.y; t[2] += b.z; }
  }
  const out = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) { const t = own[v] ? sum.get(key[v])! : null, l = t ? Math.hypot(...t) : 0; if (t && l > 1e-12) out.set([t[0] / l, t[1] / l, t[2] / l], v * 3); else out.set([old.getX(v), old.getY(v), old.getZ(v)], v * 3); }
  geo.setAttribute("normal", new THREE.BufferAttribute(out, 3));
}
