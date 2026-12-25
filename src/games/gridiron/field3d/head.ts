/**
 * The head: a molded helmet with a rolled edge, padding inside, ear holes, vents and a chin strap, and a face with a brow, eyes,
 * nose, mouth and jaw under it. Worked out from curves rather than modelled, so the logo, the paint, the mask and the
 * visor can all ask the same question: where is the shell?
 */
import * as THREE from "three";
import { Z } from "./gear3d";
import { ZONE } from "./uniforms";

type P3 = [number, number, number];
const RAD = Math.PI / 180;
const ease = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const bell = (x: number, at: number, wide: number) => Math.exp(-(((x - at) / wide) ** 2));

// ---------------------------------------------------------------------------
// The shell

const MID = 1.622;
const [WIDE, UP, DOWN, FRONT, BACK] = [0.1345, 0.144, 0.26, 0.152, 0.163];
const N = 2.3;
/** The shell in a direction from its middle: `down` in degrees from the crown, `round` from straight ahead. */
export function shellAt(down: number, round: number, off = 0): P3 {
  const [s, c] = [Math.sin(down * RAD), Math.cos(down * RAD)];
  const [x, y, z] = [s * Math.sin(round * RAD), c, s * Math.cos(round * RAD)];
  const r = ((Math.abs(x) / WIDE) ** N + (Math.abs(y) / (y > 0 ? UP : DOWN)) ** N + (Math.abs(z) / (z > 0 ? FRONT : BACK)) ** N) ** (-1 / N);
  const py = MID + y * r;
  // It closes in a little toward the jaw and the nape, and two ridges run over the crown.
  const tuck = 1 - 0.085 * ease(1.55, 1.46, py);
  const ridge = 0.0042 * bell(Math.abs(x * r), 0.05, 0.013) * ease(1.69, 1.73, py);
  const k = r + off + ridge;
  return [x * k * tuck, MID + y * k, z * k * (z < 0 ? 1 - 0.1 * ease(1.55, 1.47, py) : 1)];
}
/** How far to the side the shell is at a height and a depth. */
export function shellSide(y: number, z: number): number {
  const u = (Math.abs(y - MID) / (y > MID ? UP : DOWN)) ** N + (Math.abs(z) / (z > 0 ? FRONT : BACK)) ** N;
  return WIDE * Math.max(0, 1 - u) ** (1 / N) * (1 - 0.085 * ease(1.55, 1.46, y));
}
/** Where the shell ends, going round: over the brow, down in front of the ears, along the jaw and round the nape. */
function hem(round: number): number {
  const a = Math.abs(round);
  const front = 1.664 + 0.004 * (a / 40) ** 2;
  const side = 1.466 + 0.022 * ease(92, 135, a);
  const t = ease(40, 66, a);
  return front * (1 - t) + side * t;
}
/** The angle from the crown at which the shell reaches a height. */
const downs = new Map<string, number>();
export function downTo(y: number, round: number): number {
  const key = `${y.toFixed(4)},${round.toFixed(1)}`;
  let d = downs.get(key);
  if (d === undefined) downs.set(key, (d = solveDown(y, round)));
  return d;
}
function solveDown(y: number, round: number): number {
  let [a, b] = [5, 172];
  for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (shellAt(m, round)[1] > y) a = m; else b = m; }
  return (a + b) / 2;
}

// ---------------------------------------------------------------------------
// The face

const EYE: P3 = [0.0335, 1.6035, 0.0905];
/** The skin at a height and an angle round from the nose. */
function faceAt(y: number, round: number): P3 {
  const v = (y - 1.585) / (y > 1.585 ? 0.116 : 0.128);
  const flat = Math.max(0, 1 - Math.abs(v) ** 2.5) ** (1 / 2.5);
  const jaw = 1 - 0.15 * ease(1.55, 1.466, y);
  const [s, c] = [Math.sin(round * RAD), Math.cos(round * RAD)];
  const k = (Math.abs(s) ** 2.25 + Math.abs(c) ** 2.25) ** (-1 / 2.25);
  const x = s * k * 0.0865 * flat * jaw;
  let z = c * k * (c > 0 ? 0.098 : 0.094) * flat;
  if (c > 0) {
    const e = Math.abs(x);
    const f = ease(0, 0.35, c);
    z += f * (
      0.0115 * bell(e, 0.028, 0.03) * bell(y, 1.6265, 0.0088)
      - 0.0125 * bell(e, EYE[0], 0.0185) * bell(y, EYE[1], 0.0125)
      + 0.0135 * bell(e, 0, 0.0105) * bell(y, 1.594, 0.0215)
      + 0.0235 * bell(e, 0, 0.0128) * bell(y, 1.5665, 0.0125)
      + 0.014 * bell(e, 0.0155, 0.0076) * bell(y, 1.5605, 0.0068)
      + 0.0075 * bell(e, 0.049, 0.02) * bell(y, 1.5745, 0.015)
      + 0.0075 * bell(e, 0, 0.021) * bell(y, 1.5285, 0.0052)
      + 0.0085 * bell(e, 0, 0.019) * bell(y, 1.5145, 0.0055)
      - 0.0065 * bell(e, 0, 0.026) * bell(y, 1.5213, 0.0022)
      - 0.004 * bell(e, 0, 0.022) * bell(y, 1.5025, 0.0052)
      + 0.0145 * bell(e, 0, 0.03) * bell(y, 1.482, 0.0135)
      + 0.006 * bell(e, 0.056, 0.016) * bell(y, 1.497, 0.018)
    );
  }
  return [x, y, z];
}
/** The front of the face at a place across and up. */
const depths = new Map<string, number>();
export function skinAt(x: number, y: number, off = 0): P3 {
  // Every man has the same face underneath, and the same places on it are asked for again and again.
  const key = `${Math.abs(x).toFixed(4)},${y.toFixed(4)}`;
  let z = depths.get(key);
  if (z === undefined) depths.set(key, (z = solveSkin(x, y)));
  return [x, y, z + off];
}
function solveSkin(x: number, y: number): number {
  let [a, b] = [0, 85];
  for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (faceAt(y, m)[0] < Math.abs(x)) a = m; else b = m; }
  const p = faceAt(y, (a + b) / 2);
  return p[2];
}

/** The whole head as loose triangles on the skeleton, in the model's starting pose. `bones` are the skeleton's own; `fine` is for close-ups. */
export function headOf(bones: string[], fine = true): THREE.BufferGeometry {
  const pos: number[] = [];
  const ink: number[] = [];
  const zone: number[] = [];
  const HEAD = bones.indexOf("Head");
  const tri = (z: number, c: readonly number[], ...p: P3[]) => { for (const q of p) { pos.push(...q); ink.push(c[0], c[1], c[2]); zone.push(z); } };
  const quad = (z: number, c: readonly number[], p: P3, q: P3, r: P3, s: P3) => { tri(z, c, p, q, r); tri(z, c, p, r, s); };
  const WHITE = [1, 1, 1] as const;
  const PAD = [0.008, 0.0085, 0.0095] as const;
  const DARK = [0.006, 0.006, 0.007] as const;
  /** A tube through some points. */
  const tube = (z: number, c: readonly number[], pts: P3[], r: number | ((i: number) => number), sides = 6, flat = 1) => {
    const [d, u, w] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const rings = pts.map((p, i) => {
      const [m, n] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
      d.set(n[0] - m[0], n[1] - m[1], n[2] - m[2]).normalize();
      u.set(0, 1, 0).cross(d);
      if (u.lengthSq() < 1e-4) u.set(1, 0, 0);
      u.normalize();
      w.crossVectors(d, u);
      const k = typeof r === "number" ? r : r(i);
      return Array.from({ length: sides }, (_, s): P3 => { const a = (s / sides) * Math.PI * 2, [x, y] = [Math.cos(a) * k * flat, Math.sin(a) * k]; return [p[0] + u.x * x + w.x * y, p[1] + u.y * x + w.y * y, p[2] + u.z * x + w.z * y]; });
    });
    for (let i = 1; i < rings.length; i++) for (let s = 0; s < sides; s++) { const n = (s + 1) % sides; quad(z, c, rings[i - 1][s], rings[i - 1][n], rings[i][n], rings[i][s]); }
  };

  // Shell, rolled edge and padding. Columns bunch up where the edge turns down in front of the ear.
  const half = !fine ? [0, 18, 35, 44, 50, 56, 64, 80, 105, 140, 180] : [0, 9, 18, 27, 35, 41, 45, 49, 52, 55, 58, 62, 67, 74, 84, 96, 108, 121, 135, 150, 165, 180];
  const cols = [...half.slice(1, -1).reverse().map((a) => -a), ...half];
  cols.unshift(-180);
  const ROWS = fine ? 13 : 8;
  const at = cols.map((round) => {
    const end = downTo(hem(round), round);
    const down = (t: number) => 3 + (end - 3) * t;
    const outer = Array.from({ length: ROWS + 1 }, (_, i) => shellAt(down(i / ROWS), round));
    const lip = [shellAt(end + 1.6, round, -0.003), shellAt(end + 1.4, round, -0.0105), shellAt(end - 2, round, -0.0145)];
    const inner = (fine ? [0, 0.25, 0.5, 0.75] : [0, 0.7]).map((t) => shellAt(end - 2 - (end - 40) * t * 0.9, round, -0.0165));
    return { outer, lip, inner };
  });
  const top = shellAt(0.001, 0);
  for (let k = 1; k < cols.length; k++) {
    const [a, b] = [at[k - 1], at[k]];
    tri(ZONE.shell, WHITE, top, a.outer[0], b.outer[0]);
    for (let i = 0; i < ROWS; i++) quad(ZONE.shell, WHITE, a.outer[i], a.outer[i + 1], b.outer[i + 1], b.outer[i]);
    const roll = [a.outer[ROWS], ...a.lip], rolled = [b.outer[ROWS], ...b.lip];
    for (let i = 0; i < 3; i++) quad(Z.keep, DARK, roll[i], roll[i + 1], rolled[i + 1], rolled[i]);
    const [p, q] = [[a.lip[2], ...a.inner], [b.lip[2], ...b.inner]];
    for (let i = 1; i < p.length; i++) quad(Z.keep, PAD, p[i - 1], p[i], q[i], q[i - 1]);
  }
  /** A small dark opening lying on the shell. */
  const hole = (down: number, round: number, tall: number, wide: number, turn = 0) => {
    const n = fine ? 14 : 7;
    const p = (i: number, k: number): P3 => { const a = (i / n) * Math.PI * 2, [x, y] = [Math.cos(a) * wide * k, Math.sin(a) * tall * k]; const [c, s] = [Math.cos(turn), Math.sin(turn)]; return shellAt(down + x * s + y * c, round + (x * c - y * s) / Math.max(0.3, Math.sin(down * RAD)), k > 1 ? 0.0004 : 0.0014); };
    const mid = shellAt(down, round, 0.0012);
    for (let i = 0; i < n; i++) { quad(Z.keep, PAD, p(i, 1.28), p(i, 1), p(i + 1, 1), p(i + 1, 1.28)); tri(Z.keep, DARK, mid, p(i + 1, 1), p(i, 1)); }
  };
  /** A cut in the shell, pointed at both ends, with the padding showing dark inside. */
  const slit = (down: number, round: number, long: number, wide: number, turn: number) => {
    const n = fine ? 8 : 4, [c, d] = [Math.cos(turn), Math.sin(turn)];
    const p = (u: number, v: number): P3 => { const [x, y] = [u * long, v * wide * (1 - Math.abs(u) ** 1.6)]; return shellAt(down + x * d + y * c, round + (x * c - y * d) / Math.max(0.2, Math.sin(down * RAD)), 0.0014); };
    for (let i = 0; i < n; i++) { const [a, b] = [(i / n) * 2 - 1, ((i + 1) / n) * 2 - 1]; quad(Z.keep, DARK, p(a, -1), p(a, 1), p(b, 1), p(b, -1)); quad(Z.keep, DARK, p(a, 1), p(a, -1), p(b, -1), p(b, 1)); }
  };
  for (const s of [-1, 1]) {
    hole(downTo(1.545, 96), s * 96, 4.4, 4.4);
    // Slits, not holes: one over each temple and two behind.
    slit(47, s * 40, 5.4, 1.15, s * 0.9);
    slit(50, s * 152, 5.6, 1, -s * 0.35);
    slit(72, s * 160, 5.6, 1, -s * 0.35);
    // Where the mask is bolted on.
    hole(downTo(1.6, 70), s * 70, 1.5, 1.5);
  }

  // Skin. Fine across the front, coarse behind, where the helmet hides it.
  const rounds = !fine ? [-180, -110, -70, -48, -34, -24, -16, -8, 0, 8, 16, 24, 34, 48, 70, 110, 180] : [-180, -140, -105, -80, -62, -50, -42, -36, -31, -26.5, -22.5, -19, -15.5, -12, -9, -6, -3, 0, 3, 6, 9, 12, 15.5, 19, 22.5, 26.5, 31, 36, 42, 50, 62, 80, 105, 140, 180];
  const highs = !fine ? [1.7, 1.665, 1.638, 1.6265, 1.614, 1.6035, 1.59, 1.576, 1.5655, 1.555, 1.541, 1.5295, 1.5213, 1.513, 1.5, 1.482, 1.4585] : [1.7, 1.685, 1.665, 1.65, 1.638, 1.631, 1.625, 1.6185, 1.612, 1.606, 1.6, 1.594, 1.588, 1.581, 1.5745, 1.569, 1.564, 1.5595, 1.555, 1.549, 1.542, 1.5365, 1.532, 1.5285, 1.525, 1.5225, 1.5205, 1.518, 1.5145, 1.51, 1.505, 1.499, 1.492, 1.485, 1.478, 1.47, 1.463, 1.4585];
  for (let i = 1; i < highs.length; i++) for (let k = 1; k < rounds.length; k++) {
    const p = faceAt(highs[i - 1], rounds[k - 1]), q = faceAt(highs[i], rounds[k - 1]), r = faceAt(highs[i], rounds[k]), s = faceAt(highs[i - 1], rounds[k]);
    const [mx, my, mz] = [(p[0] + r[0]) / 2, (p[1] + r[1]) / 2, (p[2] + r[2]) / 2];
    // Full in the middle and thin at the corners.
    const w = Math.max(0, 1 - (Math.abs(mx) / 0.0275) ** 2.2);
    const lip = mz > 0.07 && my < 1.5213 + 0.0095 * w && my > 1.5213 - 0.0115 * w && w > 0;
    quad(lip ? Z.lip : Z.skin, WHITE, p, q, r, s);
  }
  for (const s of [-1, 1]) {
    // Eyes sit back in their sockets: white, iris and pupil, with a lid over them and a lash line under the lid.
    const [ex, ey, ez] = [EYE[0] * s, EYE[1], skinAt(EYE[0], EYE[1])[2] - 0.0045];
    const ball = (a: number, b: number, k = 1): P3 => [ex + Math.sin(a) * Math.cos(b) * 0.0152 * k, ey + Math.sin(b) * 0.0074 * k, ez + Math.cos(a) * Math.cos(b) * 0.0088 * k];
    const [en, em] = fine ? [8, 6] : [4, 2];
    for (let i = 0; i < en; i++) for (let j = 0; j < em; j++) { const [a0, a1] = [(i / en - 0.5) * 3, ((i + 1) / en - 0.5) * 3], [b0, b1] = [(j / em - 0.5) * 2.8, ((j + 1) / em - 0.5) * 2.8]; quad(Z.keep, [0.62, 0.6, 0.57], ball(a0, b0), ball(a1, b0), ball(a1, b1), ball(a0, b1)); }
    const disc = (r: number, off: number, c: readonly number[]) => { const dn = fine ? 14 : 6; for (let i = 0; i < dn; i++) { const p = (k: number): P3 => { const a = (k / dn) * Math.PI * 2; const [x, y] = [Math.cos(a) * r, Math.min(0.0036, Math.sin(a) * r)]; return [ex - s * 0.0008 + x, ey + y, ez + 0.0088 * Math.sqrt(Math.max(0, 1 - (x / 0.0152) ** 2 - (y / 0.0074) ** 2)) + off]; }; tri(Z.keep, c, [ex - s * 0.0008, ey, ez + 0.0088 + off], p(i), p(i + 1)); } };
    disc(0.0058, 0.0007, [0.05, 0.022, 0.009]);
    if (fine) disc(0.0028, 0.0011, DARK);
    const ln = fine ? 8 : 4;
    const lid = (dy: number, off: number) => Array.from({ length: ln + 1 }, (_, i): P3 => { const u = i / ln - 0.5; const y = ey + dy * (1 - (2 * u) ** 2 * 0.85) - 0.0006; const x = ex + u * 0.0335; const z = skinAt(x, y)[2]; return [x, y, z + off]; });
    tube(Z.skin, WHITE, lid(0.0074, 0.002), (i) => 0.0037 - Math.abs(i - ln / 2) * (8 / ln) * 0.0003, fine ? 7 : 4);
    tube(Z.keep, DARK, lid(0.0046, 0.0036), (i) => 0.0011 - Math.abs(i - ln / 2) * (8 / ln) * 0.00014, fine ? 5 : 3);
    tube(Z.skin, WHITE, lid(-0.0074, 0.0012), (i) => 0.0026 - Math.abs(i - ln / 2) * (8 / ln) * 0.0003, fine ? 6 : 3);
    // Brows, thick by the nose and thin at the temple.
    const brow = (u: number, up: number): P3 => { const x = 0.0125 + 0.047 * u; const y = 1.6235 + 0.0085 * Math.sin(Math.min(1, u * 1.25) * 1.9) - 0.006 * u * u + up * (0.0054 - 0.0028 * u) * Math.min(1, 0.45 + u * 5); const p = skinAt(x, y, 0.0016 * (1 - up * up) + 0.0006); return [p[0] * s, p[1], p[2]]; };
    const bn = fine ? 9 : 4;
    for (let i = 0; i < bn; i++) for (let j = 0; j < 2; j++) { const v = [brow(i / bn, j - 1), brow((i + 1) / bn, j - 1), brow((i + 1) / bn, j), brow(i / bn, j)] as [P3, P3, P3, P3]; if (s < 0) v.reverse(); quad(Z.keep, [0.016, 0.01, 0.007], ...v); }
    // The strap runs from two snaps on the shell to the cup on his chin.
    for (const [y, round, cup] of [[1.535, 73, 1.487], [1.488, 76, 1.474]] as const) {
      const from = shellAt(downTo(y, round), round * s, 0.0055);
      const to: P3 = [0.03 * s, cup, skinAt(0.03, cup)[2] + 0.005];
      const mid: P3 = [(from[0] + to[0]) / 2 + s * 0.03, (from[1] + to[1]) / 2 - 0.003, (from[2] + to[2]) / 2 + 0.017];
      tube(Z.strap, WHITE, Array.from({ length: fine ? 8 : 5 }, (_, i): P3 => { const t = i / (fine ? 7 : 4); return [0, 1, 2].map((k) => from[k] * (1 - t) ** 2 + 2 * mid[k] * t * (1 - t) + to[k] * t * t) as P3; }), 0.0052, fine ? 6 : 4, 0.35);
    }
  }
  const cup = (u: number, v: number, off: number): P3 => { const x = u * 0.034 * Math.sqrt(1 - 0.35 * v * v), y = 1.4805 + v * 0.0145; const p = skinAt(x, y); return [x, y, p[2] + off * (1 - 0.6 * u ** 4) * (1 - 0.5 * v ** 4)]; };
  for (let i = 0; i < 10; i++) for (let j = 0; j < 5; j++) { const [a, b, c, d] = [(i / 10) * 2 - 1, ((i + 1) / 10) * 2 - 1, (j / 5) * 2 - 1, ((j + 1) / 5) * 2 - 1]; quad(Z.strap, WHITE, cup(a, c, 0.0085), cup(b, c, 0.0085), cup(b, d, 0.0085), cup(a, d, 0.0085)); }

  const n = zone.length;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  g.setAttribute("color", new THREE.Float32BufferAttribute(ink, 3));
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(Array.from({ length: n }, () => [HEAD, 0, 0, 0]).flat(), 4));
  g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [1, 0, 0, 0]).flat(), 4));
  g.setAttribute("zone", new THREE.Float32BufferAttribute(zone, 1));
  return g;
}

/** The logo on both sides of the helmet, lying on the shell. Places are measured from `c`; `flip` mirrors it so letters read right. */
export function decalGeometry(c: readonly number[], flip: boolean): THREE.BufferGeometry {
  const [pos, uv, idx]: [number[], number[], number[]] = [[], [], []];
  const [n, size, y0, z0] = [16, 0.142, 1.644, -0.016];
  for (const side of [1, -1]) {
    const start = pos.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const [z, y] = [z0 + (i / n - 0.5) * size, y0 + (j / n - 0.5) * size];
      const x = shellSide(y, z) + 0.0011;
      pos.push(side * x - c[0], y - c[1], z - c[2]);
      uv.push(flip && side > 0 ? 1 - i / n : i / n, j / n);
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = start + j * (n + 1) + i;
      const [p, q, r, s] = side > 0 ? [a, a + n + 1, a + 1, a + n + 2] : [a, a + 1, a + n + 1, a + n + 2];
      idx.push(p, q, r, r, q, s);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
