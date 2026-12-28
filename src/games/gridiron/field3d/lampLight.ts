/**
 * What the lamps of a stadium do to a man on the field. The building says where every lamp hangs; here they are put together into banks, and for
 * a spot on the grass it is worked out how much light each bank gives there and which way, and how far, it throws a shadow. Pure and tested.
 */
export type Lamp = readonly [x: number, y: number, z: number, size: number];
export interface Bank { x: number; y: number; z: number; /** How much of it there is. */ power: number; /** How far its lamps reach from its middle, metres: a long row throws no edge. */ wide: number }
/** The shadow of one bank at one spot. */
export interface Cast { bank: number; /** Metres along the ground for every metre of height. */ dx: number; dz: number; /** The part of all the light that is missing in it. */ share: number; /** How much softer it gets for every metre of height. */ soft: number }

/** No more of them than this: neighbours in one stretch of the stands are one light. */
const SECTORS = 8;
export function banksOf(lamps: readonly Lamp[], midX: number, midZ: number): Bank[] {
  const on = lamps.filter((l) => l[3] >= 1).map((l) => ({ l, a: Math.atan2(l[2] - midZ, l[0] - midX) })).sort((p, q) => p.a - q.a);
  if (!on.length) return [];
  // Round the ring once, from the widest gap: lamps that hang together stay together, and a row that goes on is cut into stretches.
  const gap = (i: number) => (i ? on[i].a - on[i - 1].a : on[0].a + Math.PI * 2 - on[on.length - 1].a);
  let from = 0;
  for (let i = 1; i < on.length; i++) if (gap(i) > gap(from)) from = i;
  const runs: Array<Array<{ l: Lamp; a: number }>> = [];
  for (let k = 0; k < on.length; k++) {
    const { l, a } = on[(from + k) % on.length], turned = a < on[from].a ? a + Math.PI * 2 : a, run = runs[runs.length - 1];
    if (run && turned - run[run.length - 1].a <= 0.22) run.push({ l, a: turned }); else runs.push([{ l, a: turned }]);
  }
  // Equal stretches: a leftover of two lamps at the end of a row would throw an edge that nobody can explain.
  const groups = runs.flatMap((run) => {
    const start = run[0].a, long = run[run.length - 1].a - start, n = Math.max(1, Math.ceil(long / ((Math.PI * 2) / SECTORS) - 0.05)), cut: Lamp[][] = Array.from({ length: n }, () => []);
    for (const { l, a } of run) cut[Math.min(n - 1, Math.floor(((a - start) / (long || 1)) * n))].push(l);
    return cut.filter((g) => g.length > 0);
  });
  return groups.map((g) => {
    const power = g.reduce((s, l) => s + l[3], 0), at = (n: 0 | 1 | 2) => g.reduce((s, l) => s + l[n] * l[3], 0) / power, x = at(0), y = at(1), z = at(2);
    return { x, y, z, power, wide: Math.sqrt(g.reduce((s, l) => s + ((l[0] - x) ** 2 + (l[1] - y) ** 2 + (l[2] - z) ** 2) * l[3], 0) / power) + 1.5 };
  });
}
/** Light on level ground from a bank: weaker with the square of the way, and with how flat it comes in. */
const lightAt = (b: Bank, x: number, z: number) => { const d2 = (b.x - x) ** 2 + b.y * b.y + (b.z - z) ** 2; return (b.power * b.y) / (d2 * Math.sqrt(d2)); };
/** The bank whose shadow is drawn sharp. It stays the same for a stadium, so that nobody's shadow jumps to the other side as he runs. */
export function mainBank(banks: readonly Bank[], midX: number, midZ: number, toward: readonly [number, number, number]): number {
  let best = -1, most = -1;
  banks.forEach((b, i) => {
    // Between equals, the one nearest to where the strongest light has always come from.
    const far = Math.hypot(b.x - midX, b.z - midZ) || 1, side = ((b.x - midX) * toward[0] + (b.z - midZ) * toward[2]) / far / Math.hypot(toward[0], toward[2]), w = lightAt(b, midX, midZ) * (1 + 0.6 * side);
    if (w > most) { most = w; best = i; }
  });
  return best;
}
/** Longest shadow, as a share of his height: lamps are never so low that a man's shadow crosses half the field. */
const LONGEST = 2.1;
/**
 * The strongest shadows at a spot besides the main one, into `out`. With more banks than places the weakest place is taken off all of them: a
 * bank that comes in or drops out while he runs does so at nothing, and light from everywhere throws no shadow at all.
 */
export function castsAt(banks: readonly Bank[], main: number, x: number, z: number, out: Cast[]): number {
  let all = 0;
  for (const b of banks) all += lightAt(b, x, z);
  if (!all) return 0;
  for (const c of out) c.share = 0;
  for (let i = 0; i < banks.length; i++) {
    if (i === main) continue;
    const share = lightAt(banks[i], x, z) / all;
    let k = -1;
    for (let n = 0; n < out.length; n++) if (share > out[n].share && (k < 0 || out[n].share < out[k].share)) k = n;
    if (k < 0) continue;
    const b = banks[i], c = out[k], far = Math.hypot(x - b.x, z - b.z), long = Math.min(LONGEST, far / b.y) / (far || 1);
    c.bank = i; c.share = share; c.dx = (x - b.x) * long; c.dz = (z - b.z) * long;
    c.soft = (b.wide / Math.sqrt(far * far + b.y * b.y)) * Math.min(LONGEST, far / b.y + 1);
  }
  if (banks.length - (main >= 0 ? 1 : 0) >= out.length) { const least = out.reduce((s, c) => Math.min(s, c.share), 1); for (const c of out) c.share -= least; }
  return out.length;
}
/** The way to a bank from a spot, for the lamp that throws the sharp shadow. */
export function wayTo(b: Bank, x: number, z: number, out: [number, number, number]) {
  const dx = b.x - x, dz = b.z - z, far = Math.hypot(dx, dz) || 1, y = Math.max(b.y, far / LONGEST), d = Math.hypot(far, y);
  out[0] = dx / d; out[1] = y / d; out[2] = dz / d;
  return out;
}
