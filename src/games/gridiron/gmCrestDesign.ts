/**
 * Logos made by the player, out of layers: shapes, pictures, letters and the marks of the built-in clubs, each moved, turned,
 * sized and coloured. The result is the same kind of drawing as a built-in mark, so helmets, grass, scorebug and menus take it.
 */
import type { Crest, CrestRole, CrestStep } from "./gmCrests";

export interface CrestLayer {
  /** `shape:shield`, `icon:crown`, `text:NY`, `club:Barracudas`. */
  art: string;
  ink: CrestRole;
  edge?: CrestRole;
  /** Outline, 0 to 12 in hundredths of the logo. */
  width?: number;
  /** Middle of the layer, 0 to 100. */
  x: number; y: number;
  /** Width in hundredths of the logo. */
  size: number;
  /** Wider or taller than drawn, 0.4 to 2.5. */
  stretch?: number;
  turn?: number;
  flip?: boolean;
}
export interface CrestDesign {
  layers: CrestLayer[];
  /** Colours of its own instead of the club's. */
  inks?: Partial<Record<CrestRole, string>>;
}
export const MAX_LAYERS = 12;
export const ROLES: readonly CrestRole[] = ["primary", "secondary", "light", "dark"];
type P = [number, number];
const n2 = (v: number) => Math.round(v * 100) / 100;
const poly = (p: P[]) => `M${p.map((q) => `${n2(q[0])} ${n2(q[1])}`).join("L")}Z`;
const star = (n: number, R: number, r: number) => poly(Array.from({ length: n * 2 }, (_, i): P => { const a = ((i * 180) / n - 90) * (Math.PI / 180), k = i % 2 ? r : R; return [50 + Math.cos(a) * k, 50 + Math.sin(a) * k]; }));
const round = (cx: number, cy: number, r: number, ry = r) => { const a = r * 0.5523, b = ry * 0.5523; return `M${cx} ${cy - ry}C${cx + a} ${cy - ry} ${cx + r} ${cy - b} ${cx + r} ${cy}C${cx + r} ${cy + b} ${cx + a} ${cy + ry} ${cx} ${cy + ry}C${cx - a} ${cy + ry} ${cx - r} ${cy + b} ${cx - r} ${cy}C${cx - r} ${cy - b} ${cx - a} ${cy - ry} ${cx} ${cy - ry}Z`; };
/** All drawn 100 wide or 100 high, around 50, 50. */
export const SHAPES: Record<string, string> = {
  shield: "M50 2L92 14V50C92 74 76 90 50 99C24 90 8 74 8 50V14Z", circle: round(50, 50, 48), oval: round(50, 50, 50, 33), hex: "M50 1L93 25V75L50 99L7 75V25Z", diamond: "M50 1L99 50L50 99L1 50Z", square: "M4 4H96V96H4Z",
  banner: "M4 20H96V80H4L18 50Z", ribbon: "M0 30H100L88 50L100 70H0L12 50Z", pennant: "M4 14L98 50L4 86Z", home: "M8 6H92V58L50 97L8 58Z", badge: "M50 0L64 11L82 8L87 25L99 37L93 53L97 71L81 78L71 93L50 88L29 93L19 78L3 71L7 53L1 37L13 25L18 8L36 11Z",
  keystone: "M12 5H88L80 34L93 95H7L20 34Z", crest: "M10 6C28 14 40 10 50 1C60 10 72 14 90 6C96 40 92 78 50 99C8 78 4 40 10 6Z", football: "M2 50C16 22 34 15 50 15C66 15 84 22 98 50C84 78 66 85 50 85C34 85 16 78 2 50Z", triangle: "M50 5L98 93H2Z", slash: "M30 0H78L70 100H22Z", bar: "M0 38H100V62H0Z", ring: `${round(50, 50, 48)}M50 16C31.2 16 16 31.2 16 50C16 68.800 31.2 84 50 84C68.800 84 84 68.800 84 50C84 31.200 68.800 16 50 16Z`,
};
export const ICONS: Record<string, string> = {
  star: star(5, 50, 20), burst: star(12, 50, 34), sun: star(16, 50, 38), compass: star(4, 50, 13), bolt: "M62 0L16 56H44L34 100L86 38H55Z", crown: "M6 84L0 28L26 50L50 12L74 50L100 28L94 84Z",
  flame: "M52 0C58 22 86 36 84 64C82 88 66 100 49 100C30 100 14 87 15 65C16 50 27 44 29 28C37 33 40 40 40 48C49 38 54 20 52 0Z", heart: "M50 94C18 68 2 50 4 30C6 10 34 4 50 26C66 4 94 10 96 30C98 50 82 68 50 94Z",
  anchor: "M44 34H28V24H44V20C36 17 36 2 50 2C64 2 64 17 56 20V24H72V34H56V82C68 80 78 72 82 62L70 64L88 42L100 68L91 65C84 86 68 98 50 98C32 98 16 86 9 65L0 68L12 42L30 64L18 62C22 72 32 80 44 82Z",
  sword: "M50 0L59 12V64H76V74H59V88L64 98H36L41 88V74H24V64H41V12Z", hammer: "M10 8H76L92 24V40H58V98H40V40H10Z", axe: "M44 4H56V98H44V54C28 60 14 54 8 40C20 38 26 30 26 24C24 16 18 12 10 10C18 0 34 0 44 8Z",
  wing: "M2 24C34 10 72 10 100 26L80 32L96 40L72 44L86 54L62 56L74 68L50 66L58 80C30 78 10 58 2 24Z", horns: "M2 4C4 30 18 44 36 46H64C82 44 96 30 98 4C86 18 76 24 62 26H38C24 24 14 18 2 4ZM36 52H64L58 92H42Z",
  claw: "M6 4C20 30 24 62 18 98C40 66 36 28 6 4ZM40 2C54 30 58 64 52 100C74 66 70 28 40 2ZM74 4C86 30 88 58 82 90C102 62 100 28 74 4Z", paw: `${round(50, 68, 27, 24)}${round(17, 42, 11, 15)}${round(38, 21, 11, 17)}${round(62, 21, 11, 17)}${round(83, 42, 11, 15)}`,
  mountain: "M0 90L34 22L50 50L64 30L100 90ZM34 22L24 44L34 39L42 46Z", wave: "M0 62C8 30 34 12 62 18C84 22 96 40 88 54C82 44 70 40 62 46C54 52 58 68 74 72C84 74 94 72 100 68V92H0Z",
  snow: Array.from({ length: 6 }, (_, i) => { const a = (i * 60 * Math.PI) / 180, [c, s] = [Math.cos(a), Math.sin(a)]; const at = (x: number, y: number): P => [50 + x * c - y * s, 50 + x * s + y * c]; return poly([at(0, -5), at(24, -5), at(34, -17), at(41, -12), at(34, -5), at(50, -5), at(50, 5), at(34, 5), at(41, 12), at(34, 17), at(24, 5), at(0, 5)]); }).join(""),
  gear: `${poly(Array.from({ length: 40 }, (_, i): P => { const a = (i * 9 * Math.PI) / 180, k = i % 5 < 2 ? 50 : 39; return [50 + Math.cos(a) * k, 50 + Math.sin(a) * k]; }))}M50 32C40 32 32 40 32 50C32 60 40 68 50 68C60 68 68 60 68 50C68 40 60 32 50 32Z`,
  skull: `M50 2C22 2 6 20 6 44C6 58 14 66 22 70V90H36V80H44V92H56V80H64V90H78V70C86 66 94 58 94 44C94 20 78 2 50 2Z${"M30 36C22 36 18 42 18 48C18 56 24 60 30 60C38 60 42 55 42 48C42 41 37 36 30 36Z"}${"M70 36C63 36 58 41 58 48C58 55 62 60 70 60C76 60 82 56 82 48C82 42 78 36 70 36Z"}M50 58L43 72H57Z`,
  helmet: "M6 58C4 24 26 4 54 4C82 4 98 26 96 54L70 58L68 76H86V84H60C56 94 42 98 28 94C14 88 8 76 6 58Z", ball: "M4 74C2 40 36 4 90 6C98 60 62 98 26 96C12 94 4 88 4 74ZM30 66L34 70L70 34L66 30Z", tree: "M50 0L78 36H64L88 66H60V98H40V66H12L36 36H22Z", feather: "M92 2C40 6 10 36 14 74L4 96L12 98L22 80C62 80 90 50 92 2ZM76 22L24 72Z",
  spade: "M50 0C62 22 96 36 96 60C96 78 74 84 58 70L66 98H34L42 70C26 84 4 78 4 60C4 36 38 22 50 0Z", wheel: `${round(50, 50, 49)}M50 12C29 12 12 29 12 50C12 71 29 88 50 88C71 88 88 71 88 50C88 29 71 12 50 12ZM46 10H54V90H46ZM10 46H90V54H10Z`, arrow: "M50 0L92 44H66V98H34V44H8Z", eye: "M0 50C20 18 80 18 100 50C80 82 20 82 0 50ZM50 32C40 32 32 40 32 50C32 60 40 68 50 68C60 68 68 60 68 50C68 40 60 32 50 32Z",
  bull: "M0 12C8 34 22 38 34 36C40 30 60 30 66 36C78 38 92 34 100 12C102 40 88 54 74 54L66 80L58 96H42L34 80L26 54C12 54 -2 40 0 12Z", bird: "M100 28L78 22C70 6 48 2 32 12C14 22 2 48 0 92C18 72 32 66 44 68L38 92C62 86 78 66 78 42Z", snake: "M88 6C60 -4 26 8 26 30C26 52 66 46 66 62C66 74 40 76 14 62L6 80C38 104 90 94 90 60C90 34 50 40 50 28C50 20 68 20 82 26L98 20Z", fin: "M4 92C16 40 46 8 92 4C78 24 74 54 98 92Z",
};
/** Letters and digits as strokes on a grid four wide and seven high. */
const L: Record<string, P[][]> = {
  A: [[[0, 7], [0, 1.6], [1.4, 0], [2.6, 0], [4, 1.6], [4, 7]], [[0, 4.2], [4, 4.2]]], B: [[[0, 0], [3.3, 0], [4, 0.8], [4, 2.7], [3.3, 3.4], [0, 3.4]], [[0, 0], [0, 7], [3.3, 7], [4, 6.200], [4, 4.200], [3.3, 3.4]]], C: [[[4, 1.6], [4, 0.9], [3.2, 0], [0.8, 0], [0, 0.9], [0, 6.1], [0.8, 7], [3.2, 7], [4, 6.1], [4, 5.4]]], D: [[[0, 0], [2.8, 0], [4, 1.300], [4, 5.7], [2.8, 7], [0, 7], [0, 0]]], E: [[[4, 0], [0, 0], [0, 7], [4, 7]], [[0, 3.5], [3.2, 3.5]]], F: [[[4, 0], [0, 0], [0, 7]], [[0, 3.5], [3.2, 3.5]]],
  G: [[[4, 1.5], [4, 0.9], [3.2, 0], [0.8, 0], [0, 0.9], [0, 6.1], [0.8, 7], [3.2, 7], [4, 6.1], [4, 3.8], [2.200, 3.8]]], H: [[[0, 0], [0, 7]], [[4, 0], [4, 7]], [[0, 3.5], [4, 3.5]]], I: [[[2, 0], [2, 7]], [[0.700, 0], [3.3, 0]], [[0.7, 7], [3.3, 7]]], J: [[[3.6, 0], [3.6, 6.1], [2.8, 7], [0.9, 7], [0, 6.1], [0, 5]]], K: [[[0, 0], [0, 7]], [[4, 0], [0.4, 3.7]], [[1.5, 2.800], [4, 7]]], L: [[[0, 0], [0, 7], [4, 7]]], M: [[[0, 7], [0, 0], [2.300, 4], [4.6, 0], [4.6, 7]]],
  N: [[[0, 7], [0, 0], [4, 7], [4, 0]]], O: [[[0.8, 0], [3.2, 0], [4, 0.9], [4, 6.1], [3.2, 7], [0.8, 7], [0, 6.1], [0, 0.9], [0.8, 0]]], P: [[[0, 7], [0, 0], [3.2, 0], [4, 0.9], [4, 3.1], [3.2, 4], [0, 4]]], Q: [[[0.8, 0], [3.2, 0], [4, 0.9], [4, 6.1], [3.2, 7], [0.8, 7], [0, 6.1], [0, 0.9], [0.8, 0]], [[2.200, 5], [4.300, 7.500]]], R: [[[0, 7], [0, 0], [3.2, 0], [4, 0.9], [4, 2.9], [3.2, 3.800], [0, 3.8]], [[2, 3.8], [4.100, 7]]], S: [[[4, 1.500], [4, 0.9], [3.2, 0], [0.8, 0], [0, 0.9], [0, 2.700], [0.8, 3.5], [3.200, 3.5], [4, 4.300], [4, 6.1], [3.2, 7], [0.8, 7], [0, 6.1], [0, 5.5]]],
  T: [[[0, 0], [4.200, 0]], [[2.1, 0], [2.1, 7]]], U: [[[0, 0], [0, 6.1], [0.8, 7], [3.2, 7], [4, 6.1], [4, 0]]], V: [[[0, 0], [2.1, 7], [4.200, 0]]], W: [[[0, 0], [1.200, 7], [2.500, 2.800], [3.800, 7], [5, 0]]], X: [[[0, 0], [4, 7]], [[4, 0], [0, 7]]], Y: [[[0, 0], [2.1, 3.700], [4.2, 0]], [[2.1, 3.7], [2.1, 7]]], Z: [[[0, 0], [4, 0], [0, 7], [4, 7]]],
  0: [[[0, 0], [4, 0], [4, 7], [0, 7], [0, 0]]], 1: [[[0.7, 1.2], [2.2, 0], [2.2, 7]], [[0.6, 7], [3.8, 7]]], 2: [[[0, 1.3], [0, 0], [4, 0], [4, 3.4], [0, 3.8], [0, 7], [4, 7]]], 3: [[[0, 0], [4, 0], [4, 7], [0, 7]], [[1, 3.5], [4, 3.5]]], 4: [[[0.3, 0], [0.3, 4.4], [4.3, 4.4]], [[3.3, 1.6], [3.3, 7]]], 5: [[[4, 0], [0, 0], [0, 3.3], [4, 3.3], [4, 7], [0, 7]]], 6: [[[4, 0], [0, 0], [0, 7], [4, 7], [4, 3.3], [0, 3.3]]], 7: [[[0, 0], [4, 0], [1.7, 7]]], 8: [[[0, 0], [4, 0], [4, 7], [0, 7], [0, 0]], [[0, 3.5], [4, 3.5]]], 9: [[[0, 7], [4, 7], [4, 0], [0, 0], [0, 3.7], [4, 3.7]]],
};
/** Each stroke segment as its own block, square at the ends: they overlap into one solid letter. */
function word(text: string): string {
  const W = 1.35;
  let at = 0, d = "";
  const letters = [...text.toUpperCase()].filter((c) => L[c]);
  const wide = letters.map((c) => Math.max(...L[c].flat().map((p) => p[0])));
  const total = wide.reduce((a, b) => a + b, 0) + (letters.length - 1) * 2.2;
  const k = 100 / Math.max(total + W, 7 + W);
  letters.forEach((c, i) => {
    for (const line of L[c]) for (let n = 0; n < line.length - 1; n++) {
      const [a, b] = [line[n], line[n + 1]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [ux, uy] = [((b[0] - a[0]) / l) * W * 0.5, ((b[1] - a[1]) / l) * W * 0.5];
      const e = 0.86;
      const q: P[] = [[a[0] - ux * e - uy, a[1] - uy * e + ux], [a[0] - ux * e + uy, a[1] - uy * e - ux], [b[0] + ux * e + uy, b[1] + uy * e - ux], [b[0] + ux * e - uy, b[1] + uy * e + ux]];
      d += poly(q.map(([x, y]): P => [50 + (x + at - total / 2) * k, 50 + (y - 3.5) * k]));
    }
    at += wide[i] + 2.2;
  });
  return d;
}

/** Moves every point of an absolute path. */
function move(d: string, f: (x: number, y: number) => P): string {
  let x = 0, y = 0;
  return (d.match(/[MLHVQCZ][^MLHVQCZ]*/g) ?? []).map((part) => {
    const c = part[0], v = (part.slice(1).match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (c === "Z") return "Z";
    if (c === "H" || c === "V") { let out = ""; for (const n of v) { if (c === "H") x = n; else y = n; const p = f(x, y); out += `L${n2(p[0])} ${n2(p[1])}`; } return out; }
    const pts: string[] = [];
    for (let i = 0; i < v.length; i += 2) { [x, y] = [v[i], v[i + 1]]; const p = f(x, y); pts.push(`${n2(p[0])} ${n2(p[1])}`); }
    return c + pts.join(" ");
  }).join("");
}
export const layerPath = (art: string): string | null => {
  const [kind, name] = [art.slice(0, art.indexOf(":")), art.slice(art.indexOf(":") + 1)];
  return kind === "shape" ? SHAPES[name] ?? null : kind === "icon" ? ICONS[name] ?? null : kind === "text" ? word(name) || null : null;
};

/** The drawing, bottom layer first. `club` finds a built-in mark by name. */
export function buildCrest(design: CrestDesign, club: (name: string) => Crest | null): Crest | null {
  const steps: CrestStep[] = [];
  let body = "";
  for (const l of design.layers.slice(0, MAX_LAYERS)) {
    const a = ((l.turn ?? 0) * Math.PI) / 180, [c, s] = [Math.cos(a), Math.sin(a)];
    const kx = (l.size / 100) * (l.stretch ?? 1), ky = l.size / 100;
    const put = (x: number, y: number): P => { const [p, q] = [(x - 50) * kx * (l.flip ? -1 : 1), (y - 50) * ky]; return [l.x + p * c - q * s, l.y + p * s + q * c]; };
    if (l.art.startsWith("club:")) {
      const mark = club(l.art.slice(5));
      if (!mark) continue;
      if (!body) body = move(mark.body, put);
      for (const x of mark.steps) steps.push({ ...x, d: move(x.d, put), ...(x.width ? { width: x.width * ky } : {}) });
      continue;
    }
    const raw = layerPath(l.art);
    if (!raw) continue;
    const d = move(raw, put);
    // The turf paints a light line round the whole mark itself: the first step is always that line.
    if (!body) { body = d; steps.push({ d, fill: "light", line: "light", width: (l.width ?? 0) + 5 }); }
    steps.push({ d, fill: l.ink, ...(l.edge && l.width ? { line: l.edge, width: l.width } : {}) });
  }
  return body ? { body, steps } : null;
}

const HEX = /^#[0-9a-f]{6}$/i;
const num = (v: unknown, lo: number, hi: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v)) * 10) / 10 : or);
/** Reads a design from a save or a file. Null when there is nothing in it that can be drawn. */
export function readDesign(v: unknown): CrestDesign | null {
  if (!v || typeof v !== "object" || !Array.isArray((v as CrestDesign).layers)) return null;
  const layers: CrestLayer[] = [];
  for (const raw of (v as { layers: unknown[] }).layers.slice(0, MAX_LAYERS)) {
    const l = raw as Partial<CrestLayer> | null;
    if (!l || typeof l !== "object" || typeof l.art !== "string" || l.art.length > 40) continue;
    const art = l.art.startsWith("text:") ? `text:${l.art.slice(5).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)}` : l.art;
    if (!art.startsWith("club:") && !layerPath(art)) continue;
    const ink = ROLES.find((r) => r === l.ink) ?? "primary", edge = ROLES.find((r) => r === l.edge);
    layers.push({ art, ink, ...(edge ? { edge, width: num(l.width, 0, 12, 3) } : {}), x: num(l.x, -20, 120, 50), y: num(l.y, -20, 120, 50), size: num(l.size, 5, 160, 80), ...(l.stretch !== undefined && l.stretch !== 1 ? { stretch: Math.round(Math.min(2.5, Math.max(0.4, Number(l.stretch) || 1)) * 100) / 100 } : {}), ...(l.turn ? { turn: num(l.turn, -180, 180, 0) } : {}), ...(l.flip === true ? { flip: true } : {}) });
  }
  if (!layers.length) return null;
  const inks = (v as CrestDesign).inks;
  const own = Object.fromEntries(ROLES.flatMap((r) => (inks && typeof inks === "object" && typeof inks[r] === "string" && HEX.test(inks[r]!) ? [[r, inks[r]!.toLowerCase()]] : [])));
  return { layers, ...(Object.keys(own).length ? { inks: own } : {}) };
}
