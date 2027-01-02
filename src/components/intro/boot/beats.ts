/**
 * The startup, moment by moment. `sceneAt` says what is on the screen at a time, as a list of flat shapes in space; draw.ts puts
 * them there, and bootSound in sfx.ts plays the same moments. All of it follows one clock: seconds since the press.
 */
export const BEAT = {
  /** Falling through Zuno. */
  tunnel: 0.3,
  /** One note for each game: the first, and the time between two. */
  game: 0.42, each: 0.125,
  storm: 1.8,
  stop: 2.5,
  heart: 2.64,
  lock: 3,
  /** z, u, n, o. */
  letters: [3.45, 3.68, 3.91, 4.14],
  /** The light opens out, and the profiles land. */
  open: 4.6,
  end: 5.35,
} as const;
/** The short one is the same show from just before the lock: its last two seconds are the Zuno tag. */
export const SHORT_FROM = 2.62;
/** A press before this belongs to the one that started it. */
export const SKIP_AFTER = 0.5;

export type Rgb = [number, number, number];
/** Names of the pictures in the atlas (draw.ts). */
export const SHAPES = ["board", "ask", "pulse", "coin", "card", "scribble", "answers", "ball", "wave", "eye", "gear", "dot", "ring", "streak", "flake", "extra", "markA", "markB", "z", "u", "n", "o", "rack"] as const;
export type Shape = (typeof SHAPES)[number];
/** The games in the order they fly past, each in its own color. */
export const GAMES: readonly [Shape, Rgb][] = [
  ["board", [0.47, 0.72, 1]], ["ask", [1, 0.71, 0.33]], ["pulse", [1, 0.42, 0.55]], ["coin", [0.62, 0.42, 1]], ["card", [0.3, 0.85, 0.5]], ["scribble", [1, 0.75, 0.2]],
  ["answers", [0.35, 0.55, 1]], ["ball", [0.35, 0.9, 0.45]], ["wave", [0.25, 0.82, 0.88]], ["eye", [1, 0.72, 0.35]], ["gear", [0.95, 0.65, 0.38]], ["rack", [0.3, 0.6, 0.95]],
];

/** A flat picture in space. x and y in half screen heights at depth 1; z is depth, with 1 where nothing is larger or smaller. */
export interface Item { shape: Shape; x: number; y: number; z: number; w: number; h: number; turn: number; lean: number; back: number; color: Rgb; alpha: number; /** Light adds up; paint covers. */ light: boolean }
export interface Look {
  aspect: number;
  /** The two colors of the mark in this theme, and what words are written in. */
  a: Rgb; b: Rgb; ink: Rgb;
  /** Where the press was, -1 to 1 across and up. */
  from: [number, number];
  /** Flies past more often today: a snowflake, a pumpkin, a heart, a new platinum. */
  special: boolean;
  few: boolean;
  /** Where the logo of the page is: the mark's middle and size, and the name's, in the same units. */
  home: { mark: [number, number, number]; word: [number, number, number] } | null;
}
export interface Frame { items: Item[]; /** Seconds since the shock, or -1. */ shock: number; /** How much of the dark is left. */ dark: number }

const TAU = Math.PI * 2;
const hash = (n: number) => { const s = Math.sin(n * 91.7 + 4.3) * 43758.5453; return s - Math.floor(s); };
const clamp = (k: number) => Math.max(0, Math.min(1, k));
const part = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
const inn = (k: number) => k * k * k, out = (k: number) => 1 - (1 - k) ** 3, soft = (k: number) => k * k * (3 - 2 * k);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const blend = (a: Rgb, b: Rgb, k: number): Rgb => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
/** Bounces between -edge and edge, like a ball between two walls. */
export const fold = (v: number, edge: number) => { const p = 4 * edge, m = ((v + edge) % p + p) % p; return m < 2 * edge ? m - edge : 3 * edge - m; };
const WHITE: Rgb = [1, 1, 1];

export function sceneAt(t: number, l: Look): Frame {
  const items: Item[] = [], A = l.aspect;
  const put = (shape: Shape, x: number, y: number, z: number, size: number, color: Rgb, alpha: number, o: Partial<Item> = {}) => { if (alpha > 0.004 && z > 0.08) items.push({ shape, x, y, z, w: size, h: size, turn: 0, lean: 0, back: 0, color, alpha: Math.min(1, alpha), light: true, ...o }); };

  // The press: a ring of light runs out from the finger, and everything there is comes in to one point.
  if (t < 0.7) {
    const k = part(t, 0, 0.42);
    put("ring", l.from[0] * A, l.from[1], 1, 0.2 + out(k) * 3.4, blend(l.a, l.b, k), (1 - k) * 0.9);
    const n = l.few ? 24 : 70;
    for (let i = 0; i < n; i++) {
      const a = hash(i) * TAU, q = part(t, hash(i + 9) * 0.12, 0.36), d = (0.5 + hash(i + 40) * 1.6) * (1 - inn(q));
      put("streak", Math.cos(a) * d * A * 0.8, Math.sin(a) * d, 1, 0.05 + 0.1 * q, blend(l.a, l.b, hash(i + 3)), Math.sin(q * Math.PI) * 0.8, { turn: a, h: 0.012 });
    }
  }
  // The tunnel, made of Zuno.
  if (t > BEAT.tunnel - 0.05 && t < BEAT.stop) {
    const k = t - BEAT.tunnel, far = 5 * k + 5.4 * k * k, on = part(t, BEAT.tunnel - 0.05, BEAT.tunnel + 0.2), gone = part(t, BEAT.storm - 0.15, BEAT.storm + 0.25);
    for (let i = 0; i < 16; i++) {
      const z = ((i * 1.7 - far) % 27.2 + 27.2) % 27.2 + 0.2;
      put("ring", 0, 0, z, 3.6, i % 2 ? l.a : l.b, on * (1 - gone) * 0.13 * clamp((z - 0.5) / 2) * clamp((26 - z) / 12));
    }
    const n = l.few ? 40 : 84, rush = part(t, BEAT.storm - 0.12, BEAT.stop);
    for (let i = 0; i < n; i++) {
      const g = GAMES[i % GAMES.length], a0 = hash(i + 1) * TAU, r0 = 0.55 + hash(i + 70) * 1.7, z0 = ((hash(i + 140) * 26 - far) % 26 + 26) % 26 + 0.25;
      const special = l.special && i % 3 === 0;
      const left = i % 2 === 0, side = left ? -1 : 1, near = clamp(z0 / 0.9) * clamp((13 - z0) / 6);
      // Storming: each half of them winds up on its own side and closes in on where its half of the mark will be.
      const w = soft(part(t, BEAT.storm - 0.1, BEAT.storm + 0.3)), spin = a0 + side * (4 * rush + 13 * rush * rush), sr = mix(0.34 + hash(i + 7) * 0.75, 0.05 + hash(i + 7) * 0.2, inn(rush));
      const sx = side * mix(A * 0.52, 0.5, soft(rush)) + Math.cos(spin) * sr, sy = -side * mix(0, 0.12, rush) + Math.sin(spin) * sr * 0.8;
      const x = mix(Math.cos(a0) * r0 / z0, sx, w), y = mix(Math.sin(a0) * r0 / z0, sy, w), size = mix(0.34 / z0, 0.13 * (1 - rush * 0.6), w);
      put(special ? "extra" : g[0], x, y, 1, Math.min(1.1, size), blend(special ? WHITE : g[1], left ? l.a : l.b, w * 0.85), on * mix(near * 0.6, 0.9, w) * (1 - part(t, BEAT.stop - 0.05, BEAT.stop)), { turn: a0 + t * (hash(i + 5) - 0.5) * 4 + spin * w, lean: Math.sin(t * 3 + i) * 0.7 * (1 - w) });
      if (w > 0.3) put("streak", x, y, 1, size * 2.4, left ? l.a : l.b, w * 0.4 * (1 - part(t, BEAT.stop - 0.05, BEAT.stop)), { turn: spin + Math.PI / 2, h: size * 0.25 });
    }
    // One of every game, close by, on its note.
    GAMES.forEach(([shape, color], i) => {
      const at = BEAT.game + i * BEAT.each, z = 0.42 + (at - t) * 7;
      if (z < 0.12 || z > 9 || t > BEAT.storm + 0.1) return;
      const a = i * 2.4 + 0.6, r = 0.5;
      put(shape, Math.cos(a) * r * 1.25, Math.sin(a) * r * 0.75, z, 0.62, blend(color, WHITE, 0.25), on * clamp((z - 0.12) * 5) * clamp((9 - z) / 5), { turn: Math.sin(a) * 0.4, lean: (at - t) * 1.6 });
    });
  }

  const opening = part(t, BEAT.open, BEAT.open + 0.62), fly = soft(opening);
  let shock = -1;
  if (t >= BEAT.stop - 0.02) {
    // Two halves hanging in the dark, a heartbeat, and then they slam.
    const lt = t - BEAT.lock, came = part(t, BEAT.stop - 0.02, BEAT.stop + 0.12), apart = t < BEAT.lock ? mix(0.42, 0.5, part(t, BEAT.stop, BEAT.lock - 0.1)) * (1 - inn(part(t, BEAT.lock - 0.1, BEAT.lock))) : 0;
    const beat = Math.exp(-(((t - BEAT.heart) / 0.07) ** 2)) + 0.7 * Math.exp(-(((t - BEAT.heart - 0.17) / 0.07) ** 2));
    const hit = lt >= 0 ? Math.exp(-lt * 7) : 0;
    // The camera goes round it while the name is cut.
    const round = part(t, BEAT.lock + 0.12, BEAT.open + 0.1), yaw = lt > 0 ? 1.1 * Math.sin(round * Math.PI) ** 1.4 : 0;
    const word = soft(part(t, BEAT.letters[0] - 0.2, BEAT.letters[1] + 0.1)), fit = Math.min(1, A / 1.5);
    const big = 0.8 * fit, wide = big * 1.98, midX = -word * (wide * 0.5 + 0.06 * fit);
    const H = l.home, mx = H ? mix(midX, H.mark[0], fly) : midX, my = H ? mix(0, H.mark[1], fly) : 0, size = (H ? mix(big, H.mark[2], fly) : big) * (1 + beat * 0.05 + hit * 0.16);
    const lit = lt >= 0 ? 1 : 0.2 + beat * 0.3, solid = lt >= 0 ? 1 - fly : 0, slices = l.few ? 5 : 11;
    if (lt >= 0) {
      put("dot", mx, my, 1, big * (2.6 + hit * 2), blend(l.a, l.b, 0.5), (0.24 + hit * 0.4) * (1 - fly));
      shock = lt;
      // Light bursts through the cut.
      put("streak", mx, my, 1, 0.6 + out(part(lt, 0, 0.25)) * A * 2.6, WHITE, hit * 0.95, { h: 0.05 + hit * 0.06, turn: -0.1 });
      put("streak", mx, my, 1, 1.6, blend(l.a, WHITE, 0.4), hit * 0.6, { h: 0.1, turn: 1.2 });
    }
    for (let s = 0; s < slices; s++) {
      const depth = (0.5 - s / (slices - 1)) * 0.17 * size * solid, front = s === slices - 1, shade = front ? 1 : 0.22 + 0.3 * (s / slices);
      if (!front && solid < 0.02) continue;
      // The glint that goes over the front as it turns.
      const glint = front ? Math.exp(-(((yaw - 0.35) / 0.3) ** 2)) * 0.2 * solid + hit * 0.7 : 0;
      for (const [shape, color, sign] of [["markA", l.a, -1], ["markB", l.b, 1]] as const) put(shape, mx + sign * apart * 0.95 * big, my - sign * apart * 0.36 * big, 1, size, blend([color[0] * shade * lit, color[1] * shade * lit, color[2] * shade * lit], WHITE, glint), came, { lean: yaw, back: depth, light: false });
    }
    // The name, cut out of light letter by letter.
    (["z", "u", "n", "o"] as const).forEach((c, i) => {
      const at = BEAT.letters[i], k = part(t, at, at + 0.2);
      if (t < at - 0.05) return;
      const lh = 0.36 * big, wx = [10, 37, 65, 93][i] / 24 * lh, x0 = midX + big * 0.62 + wx, flash = Math.exp(-Math.max(0, t - at) * 9);
      const x = H ? mix(x0, H.word[0] + (wx / lh) * H.word[2], fly) : x0, y = H ? mix(0, H.word[1], fly) : 0, s = (H ? mix(lh, H.word[2], fly) : lh) * mix(1.5, 1, out(k));
      put("streak", x0, 0, 1, 1.5 * big * (0.4 + 0.6 * (1 - k)), blend(i % 2 ? l.b : l.a, WHITE, 0.5), flash * 0.9, { h: 0.05, turn: Math.PI / 2 });
      put("dot", x0, 0, 1, lh * 2.6, i % 2 ? l.b : l.a, flash * 0.6);
      // The pictures of the letters are 28 units of the drawing wide, for one 24 high.
      put(c, x, y, 1, s * (28 / 24), blend(WHITE, l.ink, fly), k, { light: false });
    });
    // Sparks, off the edges of the screen.
    if (lt >= 0 && lt < 1.9) {
      const n = l.few ? 26 : 96;
      for (let i = 0; i < n; i++) {
        const a = hash(i + 11) * TAU, v = 0.5 + hash(i + 31) * 3.2, go = v * (1 - Math.exp(-lt * 2.1)), a2 = Math.atan2(fold(Math.sin(a) * go + 0.01, 1) - fold(Math.sin(a) * go, 1), fold(Math.cos(a) * go + 0.01, A) - fold(Math.cos(a) * go, A));
        put("streak", fold(Math.cos(a) * go, A), fold(Math.sin(a) * go, 1), 1, 0.02 + v * 0.035 * Math.exp(-lt * 2), blend(i % 2 ? l.a : l.b, WHITE, 0.5 * Math.exp(-lt * 2)), Math.exp(-lt * (1.4 + hash(i) * 1.6)) * (0.5 + 0.5 * Math.sin(i + lt * 9)), { h: 0.013, turn: a2 });
      }
    }
  }
  return { items, shock, dark: 1 - soft(part(t, BEAT.open, BEAT.open + 0.6)) };
}
