/**
 * A body from a height and a weight. The model is one ordinary man; this fills him out or thins him down part by part, so a
 * 185 lb corner, a 225 lb back and a 335 lb tackle are three different builds and not one man at three sizes.
 * Works on places in the model's starting pose, arms straight out, and is smooth from one part to the next.
 */

export interface Shape {
  /** Thickness of each part next to the model's own. */
  arm: number; fore: number; hand: number; thigh: number; calf: number; neck: number;
  /** Width, front and back of the trunk at each height in `LEVELS`. */
  wide: number[]; front: number[]; back: number[];
  /** How much of the muscle shows: most on a strong lean man, little on a very heavy one. */
  cut: number;
  /** Body mass index, for anyone who wants one number. */
  bmi: number;
}
/** Hips, waist, ribs, chest and shoulders, metres off the ground on the model. */
const LEVELS = [0.86, 1.02, 1.15, 1.29, 1.42];
/** Four builds: a wiry one, the model, a big strong one and a very big one. */
const AT = [24.5, 30, 36, 44];
const T: Record<Exclude<keyof Shape, "wide" | "front" | "back" | "bmi" | "cut">, number[]> = {
  arm: [0.88, 1.12, 1.36, 1.5], fore: [0.86, 1.06, 1.24, 1.38], hand: [0.92, 1, 1.1, 1.18], thigh: [0.82, 1, 1.24, 1.44], calf: [0.8, 1, 1.2, 1.36], neck: [0.9, 1.06, 1.24, 1.34],
};
const WIDE = [[0.86, 1, 1.2, 1.4], [0.86, 0.99, 1.24, 1.5], [0.88, 1, 1.22, 1.44], [0.93, 1.02, 1.17, 1.3], [0.95, 1.02, 1.14, 1.24]];
const FRONT = [[0.88, 1, 1.18, 1.42], [0.86, 0.98, 1.3, 1.78], [0.88, 1, 1.28, 1.7], [0.92, 1, 1.16, 1.38], [0.95, 1, 1.09, 1.18]];
const BACK = [[0.92, 1.02, 1.24, 1.46], [0.88, 1, 1.14, 1.3], [0.9, 1, 1.15, 1.3], [0.93, 1, 1.15, 1.28], [0.96, 1, 1.1, 1.2]];

const between = (xs: readonly number[], ys: readonly number[], x: number): number => {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + ((ys[i] - ys[i - 1]) * (x - xs[i - 1])) / (xs[i] - xs[i - 1]);
  return ys[ys.length - 1];
};
const smooth = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

export function shapeOf(heightIn: number, weightLb: number): Shape {
  const bmi = (weightLb * 703) / (heightIn * heightIn);
  const at = (row: readonly number[]) => between(AT, row, bmi);
  return { bmi, cut: between([23, 27, 31, 35, 40, 45], [0.55, 0.95, 1.25, 1.05, 0.5, 0.15], bmi), arm: at(T.arm), fore: at(T.fore), hand: at(T.hand), thigh: at(T.thigh), calf: at(T.calf), neck: at(T.neck), wide: WIDE.map(at), front: FRONT.map(at), back: BACK.map(at) };
}

export type Piece = "body" | "neck" | "handL" | "handR" | "rigid";
export const pieceOf = (bone: string): Piece => (/^(Head|Face|Eye)/.test(bone) || /(Foot|ToeBase)$/.test(bone) ? "rigid" : bone === "Neck" ? "neck" : /^Left(Hand|Knuckles|Fingertips|Thumb)$/.test(bone) ? "handL" : /^Right(Hand|Knuckles|Fingertips|Thumb)$/.test(bone) ? "handR" : "body");

const ARM_Y = 1.343;
const LEG_X = 0.104;
/** Moves one point. `out` is written and returned. */
export function morph(s: Shape, piece: Piece, x: number, y: number, z: number, out: [number, number, number]): [number, number, number] {
  if (piece === "rigid") { out[0] = x; out[1] = y; out[2] = z; return out; }
  if (piece === "neck") { const k = 1 + (s.neck - 1) * smooth(1.55, 1.46, y); out[0] = x * k; out[1] = y; out[2] = z * k; return out; }
  if (piece !== "body") { out[0] = x; out[1] = ARM_Y + (y - ARM_Y) * s.hand; out[2] = z * s.hand; return out; }
  const side = Math.abs(x);
  const sign = x < 0 ? -1 : 1;
  // The trunk.
  const w = between(LEVELS, s.wide, y);
  let px = x * w;
  let py = y;
  let pz = z * between(LEVELS, z > 0 ? s.front : s.back, y);
  // A belly hangs a little.
  if (z > 0 && y < 1.2 && y > 0.95) py -= 0.035 * Math.max(0, s.front[1] - 1) * smooth(0, 0.15, z);
  // Out along the arm it turns into a limb around its own axis.
  const arm = smooth(1, 1.17, y) * smooth(0.15, 0.3, side);
  if (arm > 0) {
    const r = side < 0.44 ? s.arm : side < 0.54 ? s.arm + (s.fore - s.arm) * ((side - 0.44) / 0.1) : s.fore + (s.hand - s.fore) * smooth(0.6, 0.7, side);
    // Pads sit on top of the shoulder: less of the muscle shows there.
    const cap = 1 + (r - 1) * (0.55 + 0.45 * smooth(0.3, 0.42, side));
    px += (x - px) * arm;
    py += (ARM_Y + (y - ARM_Y) * cap - py) * arm;
    pz += (z * cap - pz) * arm;
  }
  // Below the hips it becomes a leg. Thighs grow outward and to the front and back, hardly at all toward each other.
  const leg = 1 - smooth(0.78, 0.96, y);
  if (leg > 0) {
    const r = y > 0.5 ? s.thigh : y > 0.38 ? s.calf + (s.thigh - s.calf) * ((y - 0.38) / 0.12) : y > 0.12 ? s.calf : 1 + (s.calf - 1) * (y / 0.12);
    const off = side - LEG_X;
    const lx = sign * (LEG_X + off * (off < 0 ? 1 + (r - 1) * 0.18 : r) + Math.max(0, r - 1) * 0.02);
    px += (lx - px) * leg;
    pz += (z * r - pz) * leg;
  }
  out[0] = px; out[1] = py; out[2] = pz;
  return out;
}
