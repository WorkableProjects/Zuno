/**
 * Curves every other economy file is built from. Pure, and only + - * / and sqrt inside, so that each browser gets the same number.
 */
import { cap, clamp, log10, powInt } from "../sim/math";

const LN10 = 2.302585092994046;

/** 10 to any power. The whole part by multiplication, the rest by a series that is exact to the last digits on 0..1. */
export function pow10(x: number): number {
  if (x !== x) return 1;
  const e = clamp(x, -300, 300);
  const whole = Math.floor(e);
  // A quarter of the fraction keeps the series short; the result is then squared twice.
  const z = ((e - whole) * LN10) / 4;
  let term = 1;
  let sum = 1;
  for (let i = 1; i <= 12; i++) {
    term = (term * z) / i;
    sum += term;
  }
  const sq = sum * sum;
  return powInt(10, whole) * sq * sq;
}

/** base to any power, for base > 0. Whole powers are exact multiplications. */
export const power = (base: number, x: number): number => (x === Math.floor(x) ? powInt(base, x) : pow10(x * log10(base)));

/**
 * A curve through the given points that is straight on a logarithmic height. xs must rise, ys must be above 0.
 * Outside the points the first or last stretch goes on, so nothing ever stops growing.
 */
export function logCurve(xs: readonly number[], ys: readonly number[], x: number): number {
  let i = 0;
  while (i < xs.length - 2 && x >= xs[i + 1]) i++;
  const a = log10(ys[i]);
  const b = log10(ys[i + 1]);
  return cap(pow10(a + ((b - a) * (x - xs[i])) / (xs[i + 1] - xs[i])));
}

/** The x at which a rising logCurve reaches y. */
export function logCurveInverse(xs: readonly number[], ys: readonly number[], y: number): number {
  let i = 0;
  while (i < xs.length - 2 && y >= ys[i + 1]) i++;
  const a = log10(ys[i]);
  const b = log10(ys[i + 1]);
  return xs[i] + ((log10(y) - a) / (b - a)) * (xs[i + 1] - xs[i]);
}

/** Keeps three digits, for table values that a player reads. */
export function round3(x: number): number {
  if (!(x > 0)) return 0;
  const e = Math.floor(log10(x)) - 2;
  return e >= 0 ? Math.round(x / powInt(10, e)) * powInt(10, e) : Math.round(x * powInt(10, -e)) / powInt(10, -e);
}

/** Exactly `total` whole things over `weights.length` places, larger weights first served. */
export function spread(total: number, places: number): number[] {
  const each = Math.floor(total / places);
  return Array.from({ length: places }, (_, i) => each + (i < total - each * places ? 1 : 0));
}
