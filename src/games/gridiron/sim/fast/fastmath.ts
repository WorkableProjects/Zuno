/** Exponentials and logarithms from + - * / only, so every browser gets the same result. */
import { cos, PI } from "../math";

const LN2 = 0.6931471805599453;
const POW2: number[] = [];
for (let k = -64, v = 1 / 18446744073709551616; k <= 64; k++, v *= 2) POW2.push(v);

/** e^x, good to about 1e-9 relative. Inputs are held to +-44, far outside anything the model produces. */
export function exp(x: number): number {
  const v = x > 44 ? 44 : x < -44 ? -44 : x;
  const k = Math.floor(v / LN2 + 0.5);
  const r = v - k * LN2;
  return POW2[k + 64] * (1 + r * (1 + r * (1 / 2 + r * (1 / 6 + r * (1 / 24 + r * (1 / 120 + r * (1 / 720 + r / 5040)))))));
}

/** Natural logarithm of a positive number. */
export function ln(x: number): number {
  let v = x > 1e-300 ? x : 1e-300;
  let k = 0;
  while (v > 1.5) { v /= 2; k++; }
  while (v < 0.75) { v *= 2; k--; }
  const z = (v - 1) / (v + 1);
  const q = z * z;
  return k * LN2 + 2 * z * (1 + q * (1 / 3 + q * (1 / 5 + q * (1 / 7 + q * (1 / 9 + q * (1 / 11 + q / 13))))));
}

export const logistic = (x: number): number => 1 / (1 + exp(-x));
export const logit = (p: number): number => ln(p / (1 - p));

/** A normal draw from two uniform rolls. */
export const normal = (mean: number, sd: number, u: number, v: number): number => mean + sd * Math.sqrt(-2 * ln(u > 1e-9 ? u : 1e-9)) * cos(2 * PI * v);
/** An exponential draw from one uniform roll. */
export const exponential = (mean: number, u: number): number => -ln(u < 1 - 1e-9 ? 1 - u : 1e-9) * mean;
