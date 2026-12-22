/**
 * Vectors and rotations for the simulation. Browsers may round Math.sin and friends differently, so the simulation uses
 * its own versions built only from + - * / and sqrt, which every engine must compute identically.
 */
export type V3 = [number, number, number];
export type Quat = [number, number, number, number]; // x, y, z, w

export const PI = 3.141592653589793;
const TAU = 6.283185307179586;

/** Sine: reduced to a quarter turn, then a Taylor series good to about 1e-10. */
export function sin(x: number): number {
  let a = x - Math.floor(x / TAU + 0.5) * TAU;
  if (a > PI / 2) a = PI - a;
  else if (a < -PI / 2) a = -PI - a;
  const q = a * a;
  return a * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q * (1 / 362880 + q * (-1 / 39916800 + q / 6227020800))))));
}
export const cos = (x: number): number => sin(x + PI / 2);

export function atan(x: number): number {
  if (x < 0) return -atan(-x);
  if (x > 1) return PI / 2 - atan(1 / x);
  // Halve the angle twice so the series converges quickly.
  let y = x / (1 + Math.sqrt(1 + x * x));
  y = y / (1 + Math.sqrt(1 + y * y));
  const q = y * y;
  return 4 * y * (1 + q * (-1 / 3 + q * (1 / 5 + q * (-1 / 7 + q * (1 / 9 + q * (-1 / 11 + q * (1 / 13 - q / 15)))))));
}
export function atan2(y: number, x: number): number {
  if (x > 0) return atan(y / x);
  if (x < 0) return y >= 0 ? atan(y / x) + PI : atan(y / x) - PI;
  return y > 0 ? PI / 2 : y < 0 ? -PI / 2 : 0;
}
export const acos = (x: number): number => (x >= 1 ? 0 : x <= -1 ? PI : atan2(Math.sqrt(1 - x * x), x));

export const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
};
/** Signed shortest turn from a to b. */
export const turn = (a: number, b: number): number => {
  const d = b - a;
  return d - Math.floor(d / TAU + 0.5) * TAU;
};

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3): number => Math.sqrt(dot(a, a));
export const dist = (a: V3, b: V3): number => len(sub(a, b));
export const norm = (a: V3, fallback: V3 = [0, 1, 0]): V3 => {
  const l = len(a);
  return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [fallback[0], fallback[1], fallback[2]];
};
export const lerp3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

export const QI: Quat = [0, 0, 0, 1];
export const qMul = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const qInv = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]];
export const qNorm = (q: Quat): Quat => {
  const l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
  return l > 1e-12 ? [q[0] / l, q[1] / l, q[2] / l, q[3] / l] : [0, 0, 0, 1];
};
export const qRot = (q: Quat, v: V3): V3 => {
  const u: V3 = [q[0], q[1], q[2]];
  const t = scale(cross(u, v), 2);
  return add(add(v, scale(t, q[3])), cross(u, t));
};
export const qAxis = (axis: V3, angle: number): Quat => {
  const s = sin(angle / 2);
  return [axis[0] * s, axis[1] * s, axis[2] * s, cos(angle / 2)];
};
/** Rotation as axis times angle, the short way round. */
export const qVec = (q: Quat): V3 => {
  const s = q[3] < 0 ? -1 : 1;
  const v: V3 = [q[0] * s, q[1] * s, q[2] * s];
  const l = len(v);
  if (l < 1e-9) return scale(v, 2);
  return scale(v, (2 * atan2(l, q[3] * s)) / l);
};
export const qSlerp = (a: Quat, b: Quat, t: number): Quat => {
  // Normalised lerp: cheap, exact in every browser, and close enough for pose blending.
  const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
  return qNorm([mix(a[0], b[0] * s, t), mix(a[1], b[1] * s, t), mix(a[2], b[2] * s, t), mix(a[3], b[3] * s, t)]);
};
/** The rotation whose x, y and z axes are these (they must be orthonormal). */
export const qBasis = (x: V3, y: V3, z: V3): Quat => {
  const t = x[0] + y[1] + z[2];
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    return qNorm([(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]);
  }
  if (x[0] > y[1] && x[0] > z[2]) {
    const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2;
    return qNorm([s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]);
  }
  if (y[1] > z[2]) {
    const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2;
    return qNorm([(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]);
  }
  const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2;
  return qNorm([(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]);
};
/** Any unit vector at right angles to `d`, as close to `hint` as possible. */
export const perp = (d: V3, hint: V3): V3 => {
  const v = sub(hint, scale(d, dot(d, hint)));
  if (len(v) > 1e-4) return norm(v);
  const alt: V3 = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  return norm(sub(alt, scale(d, dot(d, alt))));
};
/** Spread a hint point into the two bones of a limb: returns the middle joint, bending toward `bend`. */
export function twoBone(root: V3, target: V3, a: number, b: number, bend: V3): { mid: V3; end: V3 } {
  const to = sub(target, root);
  const d = clamp(len(to), Math.abs(a - b) + 0.02, (a + b) * 0.995);
  const dir = norm(to, [0, -1, 0]);
  const side = perp(dir, bend);
  const along = (a * a - b * b + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, a * a - along * along));
  const mid = add(add(root, scale(dir, along)), scale(side, out));
  return { mid, end: add(root, scale(dir, d)) };
}

/** Small seeded generator (mulberry32): integer maths only, identical everywhere. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
