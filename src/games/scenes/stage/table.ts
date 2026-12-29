/**
 * What moves in each game's scene, and how. The pictures themselves are drawn in GameScene.tsx and the two vistas; the script
 * scripts/bake-scenes.mjs cuts every part listed here out of them once, and painter.ts moves the cuttings on one canvas.
 *
 * Everything is in the scene's own units: 1600 by 900.
 */
export interface Motion {
  /** Swing in x and y, in units each way. */
  x?: number;
  y?: number;
  /** Swing and resting angle, in degrees. */
  r?: number;
  r0?: number;
  /** Swing in size: 0.05 is 5% each way. */
  s?: number;
  /** Opacity: resting, and how far it goes down. */
  a?: number;
  dim?: number;
  /** One full swing, in seconds, and where in it the part starts (0 to 1). */
  T?: number;
  ph?: number;
  /** How much it follows the pointer: 0 is the sky, 1 is right in front. */
  d?: number;
  /** Turns round and round, degrees a second. */
  spin?: number;
  /** Runs across for ever, units a second, and the length after which it repeats (default: a screen). */
  run?: number;
  wrap?: number;
  /** Where that length begins. */
  from?: number;
  /** Turns over like a card (x: round its height, y: round its width), once every so many seconds. */
  flip?: "x" | "y";
  every?: number;
  /** A neon tube that stutters. */
  flicker?: true;
  /** Shown one after another: [which, of how many, seconds each]. */
  frame?: [number, number, number];
  /** Drawn from left to right, held, and gone, over T seconds. */
  reveal?: true;
  /** Moves in whole steps of this many units (pixel art). */
  step?: number;
  /** The point it turns around, if not its middle. */
  px?: number;
  py?: number;
  blend?: "screen";
}
export interface Part extends Motion {
  /** Where it is in the drawing. With `each`, every match is a part of its own. */
  sel: string;
  each?: true;
  /** Size of the cutting compared with the drawing: soft things need few pixels. */
  q?: number;
  /** Where to put it before cutting, when it starts off the screen. The painter puts it back. */
  shift?: [number, number];
  /** The styles it is cut with. */
  css?: string;
}
export type Fx =
  | { kind: "dust"; n: number; colors: string[]; size: [number, number]; speed: number; area?: [number, number, number, number] }
  | { kind: "rain"; n: number; color: string }
  | { kind: "snow"; n: number; color: string }
  | { kind: "confetti"; n: number; colors: string[] }
  | { kind: "embers"; n: number; color: string; square?: true }
  | { kind: "bulbs"; color: string }
  | { kind: "flashes"; n: number }
  | { kind: "rail" };
/** Where the marks of how often you played go, and what they are. */
export interface Tally { kind: "chip" | "scratch" | "note" | "star" | "crate" | "lamp" | "fish" | "flag"; x: number; y: number; color: string }
export interface Scene {
  /** Which part of the picture a tall screen shows: 0 is its left edge, 1 its right. */
  focus: number;
  /** One picture for all themes. */
  one?: true;
  pixel?: true;
  /** How dark the edges are: the ink, and its strength at the edges, in the middle and all over. */
  vig: { dark: Vig; light: Vig };
  parts: Part[];
  fx: Fx[];
  tally?: Tally;
}
type Vig = [ink: [number, number, number], edge: number, mid: number, flat: number];

const V: Scene["vig"] = { dark: [[3, 5, 12], 0.6, 0.26, 0.08], light: [[255, 255, 255], 0.34, 0.1, 0] };
const SOFT: Scene["vig"] = { dark: [[3, 5, 12], 0.4, 0.1, 0.05], light: [[3, 5, 12], 0.3, 0.04, 0] };
const NIGHT: Scene["vig"] = { dark: [[6, 10, 9], 0.5, 0, 0], light: [[6, 10, 9], 0.5, 0, 0] };
/** Cards, chips, tiles and hands that hang in the air: each a little nearer and on its own clock. */
const floats = (sel: string, m: Partial<Part> = {}): Part => ({ sel, each: true, x: 11, y: 19, r: 11, T: 32, d: 0.7, ...m });

export const SCENES: Record<string, Scene> = {
  jeopardy: {
    focus: 0.72, vig: V,
    parts: [
      { sel: ".gs-a", css: "transform:none;opacity:1;mix-blend-mode:normal", q: 0.4, r: 5.5, T: 22, a: 0.7, px: 800, py: 0, d: 0.1, blend: "screen" },
      { sel: ".gs-b", css: "transform:none;opacity:1;mix-blend-mode:normal", q: 0.4, r: 5.5, T: 28, ph: 0.4, a: 0.6, px: 800, py: 0, d: 0.1, blend: "screen" },
      { sel: ".art-board", x: 16, y: 10, r: 0.7, s: 0.014, T: 24, d: 0.55 },
    ],
    fx: [{ kind: "dust", n: 26, colors: ["#ffffff", "#79b8ff", "#ffd36a"], size: [4, 26], speed: 7 }],
    tally: { kind: "star", x: 120, y: 172, color: "#ffd54a" },
  },
  headbands: {
    focus: 0.72, vig: V,
    parts: [
      { sel: ".gs-b .gs-item", each: true, css: "opacity:1", q: 0.7, x: 18, y: 26, r: 14, T: 40, a: 0.8, d: 0.25 },
      { sel: ".gs-c .gs-item", each: true, css: "opacity:1", q: 0.35, x: 26, y: 34, r: 18, T: 52, a: 0.6, d: 0.45 },
      { sel: ".art-card-back.is-left", r: 2.6, T: 9, d: 0.6, px: 1010, py: 760 },
      { sel: ".art-card-back.is-right", r: 2.6, T: 9, ph: 0.5, d: 0.6, px: 1300, py: 760 },
      { sel: ".art-card-flip", css: "animation:none;transform:none", y: 12, r: 1.4, T: 7, d: 0.85, flip: "x", every: 11 },
    ],
    fx: [{ kind: "dust", n: 22, colors: ["#ffb454", "#ffffff", "#6bd6ff"], size: [18, 80], speed: 5 }],
    tally: { kind: "note", x: 130, y: 172, color: "#ffd96a" },
  },
  liar: {
    focus: 0.55, vig: V,
    parts: [
      { sel: ".gs-a", css: "filter:none;transform:none", q: 0.2, x: 70, y: 24, s: 0.05, T: 44, d: 0.15 },
      { sel: ".gs-lampwrap", css: "transform:none", q: 0.8, r: 2.4, T: 13, px: 800, py: 0, d: 0.3 },
      { sel: ".gs-wavemove", css: "transform:none", run: -200, d: 0.35 },
      { sel: ".art-statement", each: true, css: "opacity:1;animation:none", x: 6, y: 9, r: 1.1, T: 11, d: 0.75 },
    ],
    fx: [{ kind: "dust", n: 24, colors: ["#fff4d2", "#ff9fb2"], size: [2, 7], speed: 9, area: [420, 260, 760, 520] }],
    tally: { kind: "scratch", x: 470, y: 150, color: "#ffffff" },
  },
  rpg: {
    focus: 0.72, vig: V,
    parts: [
      { sel: ".gs-signs:not(.gs-glow)", d: 0.3, y: 3, T: 12 },
      { sel: ".gs-glow", css: "opacity:1", q: 0.35, d: 0.3, y: 3, T: 12, flicker: true, blend: "screen" },
      floats(".art-hands .is-hand"),
      floats(".art-hands .is-chip", { flip: "x", every: 14, d: 0.9 }),
    ],
    fx: [{ kind: "dust", n: 18, colors: ["#8a55ff", "#ffb020", "#2fd4ee"], size: [16, 60], speed: 8 }, { kind: "embers", n: 22, color: "#ffd36a" }],
    tally: { kind: "chip", x: 130, y: 640, color: "#f5a524" },
  },
  blackjack: {
    focus: 0.72, vig: V,
    parts: [floats(".art-deck .art-pcard", { flip: "x", every: 17, r: 12, r0: 6 }), floats(".art-deck .is-chip", { d: 0.9, r: 20 })],
    fx: [{ kind: "rail" }, { kind: "dust", n: 16, colors: ["#fff2c0", "#9ff0bd"], size: [3, 12], speed: 6 }],
    tally: { kind: "chip", x: 700, y: 706, color: "#c9962f" },
  },
  drawit: {
    focus: 0.72, vig: V,
    parts: [
      { sel: ".gs-splats .gs-item", each: true, s: 0.03, r: 3, T: 20, d: 0.3 },
      floats(".art-doodle", { css: "--done:1", reveal: true, T: 13, x: 0, y: 6, r: 0, d: 0.5 }),
      floats(".art-pencil", { r: 9, T: 18 }),
    ],
    fx: [{ kind: "dust", n: 14, colors: ["#ffd9a0", "#ffffff"], size: [2, 8], speed: 6 }],
    tally: { kind: "star", x: 190, y: 172, color: "#ffcf33" },
  },
  feud: {
    focus: 0.62, vig: V,
    parts: [
      { sel: ".gs-boardglow", css: "opacity:1;animation:none", q: 0.12, a: 1, dim: 0.55, T: 5, d: 0.1 },
      floats(".art-survey .art-tile", { flip: "y", every: 9, r: 5, r0: 0 }),
      floats(".art-survey .art-strike", { s: 0.06, r: 6, T: 7 }),
    ],
    fx: [{ kind: "confetti", n: 46, colors: ["#2563eb", "#ffd54a", "#35d07f", "#ffffff", "#ff7a59"] }, { kind: "bulbs", color: "#ffd54a" }],
    tally: { kind: "star", x: 330, y: 160, color: "#ffd54a" },
  },
  gridiron: {
    focus: 0.6, one: true, vig: NIGHT,
    parts: [
      { sel: ".gs-crowd", q: 0.4, x: 6, y: 5, T: 2.6, d: 0.1 },
      { sel: ".gs-field", d: 0.25 },
      { sel: ".gs-beams", css: "mix-blend-mode:normal;opacity:1", q: 0.25, x: 26, T: 28, a: 0.9, dim: 0.25, d: 0.15, blend: "screen" },
      { sel: ".gs-towers", d: 0.2 },
      { sel: ".gs-ball > path", q: 0.7, d: 0.4, a: 0.9 },
      { sel: ".gs-ball > g", x: 46, y: 26, r: 24, T: 8, d: 0.6 },
    ],
    fx: [{ kind: "flashes", n: 16 }, { kind: "dust", n: 30, colors: ["#dfe6ff"], size: [1.5, 5], speed: 14 }],
    tally: { kind: "flag", x: 300, y: 300, color: "#5b7bff" },
  },
  upcycle: {
    focus: 0.68, vig: V,
    parts: [
      { sel: ".ux-smoke", q: 0.25, x: 60, y: -14, s: 0.05, T: 26, a: 0.75, d: 0.12 },
      { sel: ".ux-gear", each: true, spin: 24, d: 0.3 },
      { sel: ".ux-load", each: true, run: 46, from: 500, wrap: 1180, d: 0.4 },
      { sel: ".ux-crane", r: 5, T: 9, px: 1180, py: 60, d: 0.5 },
      { sel: ".ux-lamp", a: 1, dim: 0.16, T: 3.3, r: 1.2, px: 520, py: 0, d: 0.45 },
    ],
    fx: [{ kind: "rain", n: 90, color: "#cfe0f2" }, { kind: "embers", n: 16, color: "#ffc061" }],
    tally: { kind: "crate", x: 150, y: 800, color: "#b9793d" },
  },
  build: {
    focus: 0.68, vig: V,
    parts: [
      { sel: ".bx-gear", each: true, spin: 16, d: 0.2 },
      { sel: ".bx-block", each: true, x: 10, y: 20, r: 5, T: 15, d: 0.7 },
      { sel: ".bx-line", each: true, reveal: true, T: 12, d: 0.35 },
      { sel: ".bx-tool", each: true, x: 8, y: 14, r: 8, T: 19, d: 0.9 },
    ],
    fx: [{ kind: "dust", n: 20, colors: ["#ffffff", "#ff9fc4"], size: [2, 10], speed: 7 }],
    tally: { kind: "note", x: 130, y: 172, color: "#ff9fc4" },
  },
  // Tidewater: the water that fits the hour (variantAt).
  "tidewater-harbour": { focus: 0.62, one: true, vig: SOFT, parts: [
    { sel: ".twv-drift-slow", x: 40, T: 80, d: 0.08 }, { sel: ".twv-gulls", x: 60, y: 14, T: 36, d: 0.2 }, { sel: ".twv-bob", y: 6, r: 5, T: 6.4, d: 0.45 },
    { sel: ".twv-swim-r", shift: [700, 0], run: 90, from: -700, wrap: 2500, y: 10, T: 7, d: 0.5 }],
    fx: [{ kind: "dust", n: 16, colors: ["#fff6da"], size: [2, 6], speed: 8 }], tally: { kind: "fish", x: 150, y: 640, color: "#3cc3cf" } },
  "tidewater-reef": { focus: 0.6, one: true, vig: SOFT, parts: [
    { sel: ".twv-rays", css: "animation:none", q: 0.3, x: 30, a: 1, dim: 0.5, T: 16, d: 0.1 }, { sel: ".twv-sway", r: 3, T: 12, px: 905, py: 790, d: 0.4 },
    { sel: ".twv-swim-r", shift: [900, 0], run: 90, from: -700, wrap: 2500, y: 12, T: 8, d: 0.5 }, { sel: ".twv-swim-l", shift: [-900, 0], run: -80, from: -400, wrap: 3000, y: 10, T: 9, d: 0.6 }],
    fx: [{ kind: "embers", n: 26, color: "#ffffff" }], tally: { kind: "fish", x: 150, y: 250, color: "#f28a2e" } },
  "tidewater-frost": { focus: 0.6, one: true, vig: SOFT, parts: [{ sel: ".twv-aurora", q: 0.4, x: 60, y: 10, a: 1, dim: 0.35, T: 28, d: 0.1 }],
    fx: [{ kind: "snow", n: 70, color: "#ffffff" }], tally: { kind: "fish", x: 480, y: 800, color: "#8fb7e8" } },
  "tidewater-abyss": { focus: 0.66, one: true, vig: SOFT, parts: [
    { sel: ".twv-lurk", x: 70, y: 20, T: 24, d: 0.5 }, { sel: ".twv-swim-r", shift: [700, 0], run: 60, from: -700, wrap: 2500, y: 8, T: 9, d: 0.35 }],
    fx: [{ kind: "embers", n: 40, color: "#8affff" }], tally: { kind: "fish", x: 150, y: 250, color: "#7ff5ff" } },
  "tidewater-sky": { focus: 0.55, one: true, vig: SOFT, parts: [
    { sel: ".twv-drift-slow", x: 40, T: 80, d: 0.15 }, { sel: ".twv-float", y: 9, r: 0.6, T: 10, d: 0.4 }, { sel: ".twv-twinkle", each: true, a: 1, dim: 0.55, T: 4.8, d: 0.1 }],
    fx: [{ kind: "dust", n: 24, colors: ["#ffffff"], size: [2, 7], speed: 12 }], tally: { kind: "fish", x: 150, y: 250, color: "#ffffff" } },
  // Kithward: the same, one drawn pixel at a time.
  "kithward-brookfield-dawn": { focus: 0.62, one: true, pixel: true, vig: SOFT, parts: [
    { sel: ".kwv-far", x: 20, T: 60, step: 10, d: 0.1 }, { sel: ".kwv-mid", x: 30, T: 60, step: 10, d: 0.2 },
    ...[0, 1, 2, 3].map((i): Part => ({ sel: `.kwv-f${i}`, css: "opacity:1;animation:none", frame: [i, 4, 0.25], x: 30, T: 60, step: 10, d: 0.2 })),
    { sel: ".kwv-mist", x: 40, T: 24, step: 10, a: 0.8, dim: 0.4, d: 0.3 }, { sel: ".kwv-near", x: 50, T: 60, step: 10, d: 0.4 }, { sel: ".kwv-bob", x: 50, T: 60, y: 0, step: 10, d: 0.4, s: 0 }, { sel: ".kwv-fore", x: 70, T: 60, step: 10, d: 0.7 }],
    fx: [{ kind: "embers", n: 14, color: "#f4e9d4", square: true }], tally: { kind: "lamp", x: 180, y: 210, color: "#ffd878" } },
  "kithward-fernhollow-noon": { focus: 0.6, one: true, pixel: true, vig: SOFT, parts: [
    { sel: ".kwv-far", x: 20, T: 60, step: 10, d: 0.1 }, { sel: ".kwv-mid", x: 30, T: 60, step: 10, d: 0.25 }, { sel: ".kwv-near", y: 20, x: 20, T: 14, step: 10, d: 0.5 }, { sel: ".kwv-fore", x: 70, T: 60, step: 10, d: 0.7 }],
    fx: [{ kind: "embers", n: 26, color: "#ffffff", square: true }], tally: { kind: "lamp", x: 180, y: 210, color: "#ffd878" } },
  "kithward-lantern-ford-dusk": { focus: 0.6, one: true, pixel: true, vig: SOFT, parts: [
    { sel: ".kwv-far", x: 20, T: 60, step: 10, d: 0.1 }, { sel: ".kwv-mid", x: 30, T: 60, step: 10, d: 0.25 }, { sel: ".kwv-near", x: 50, T: 60, step: 10, d: 0.4 },
    { sel: ".kwv-lantern", each: true, x: 50, T: 60, step: 10, a: 1, dim: 0.3, d: 0.4 }, { sel: ".kwv-rise", y: 50, x: 50, T: 9.6, step: 10, d: 0.4 }, { sel: ".kwv-fore", x: 70, T: 60, step: 10, d: 0.7 }],
    fx: [{ kind: "embers", n: 24, color: "#ffd878", square: true }], tally: { kind: "lamp", x: 180, y: 210, color: "#ffd878" } },
  "kithward-skyrest-night": { focus: 0.62, one: true, pixel: true, vig: SOFT, parts: [
    { sel: ".kwv-far", x: 30, T: 60, step: 10, d: 0.15 }, { sel: ".kwv-mid", x: 20, y: 10, T: 40, step: 10, d: 0.3 }, { sel: ".kwv-near", y: 30, x: 60, T: 12, step: 10, d: 0.6 }],
    fx: [{ kind: "embers", n: 20, color: "#ffffff", square: true }], tally: { kind: "lamp", x: 180, y: 210, color: "#ffd878" } },
  coldaisle: { focus: 0.55, one: true, vig: SOFT, parts: [
    { sel: ".ca-v-beam", x: 18, T: 28, a: 0.9, dim: 0.55, d: 0.12 },
    { sel: ".ca-v-motes", x: 24, y: -14, T: 22, d: 0.28 },
    { sel: ".ca-v-led", a: 1, dim: 0.45, T: 3.4, d: 0.3 }],
    fx: [{ kind: "dust", n: 18, colors: ["#fff5dc", "#2f7fd1"], size: [1.5, 4.5], speed: 10 }],
    tally: { kind: "crate", x: 150, y: 780, color: "#b8743a" } },
};

/** The games on the home screen that have a scene. */
export const SCENE_GAMES = ["jeopardy", "headbands", "liar", "rpg", "blackjack", "drawit", "feud", "gridiron", "tidewater", "kithward", "upcycle", "coldaisle", "build"] as const;

/** Two games show the place that fits the hour. */
export function variantAt(game: string, hour: number): string {
  if (game === "tidewater") return `tidewater-${hour < 5 || hour >= 22 ? "abyss" : hour < 11 ? "harbour" : hour < 16 ? "reef" : hour < 19 ? "sky" : "frost"}`;
  if (game === "kithward") return `kithward-${hour < 5 || hour >= 21 ? "skyrest-night" : hour < 11 ? "brookfield-dawn" : hour < 17 ? "fernhollow-noon" : "lantern-ford-dusk"}`;
  return game;
}
