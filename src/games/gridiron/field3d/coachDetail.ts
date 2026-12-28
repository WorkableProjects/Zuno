/** The small things on a coach that make him somebody: his club's mark, collars, zips, buttons, a tie, what hangs round his neck, a belt with a pack on it, and laces. */
import * as THREE from "three";
import { dyeInk, type CoachLook } from "../gmCoachLook";
import { hashSeed } from "../gmRandom";
import { ball, box, sheet, type Pen, type Pile, type Thread } from "./coachPen";
import type { StadiumTeam } from "./look";
import { canvas, drawCrest } from "./paint";
import { FULL_ZIP, onFront, onRay, onSleeve, onTrunk, type Cutting, type Far, type P3 } from "./tailor";

const marks = new Map<string, THREE.MeshStandardMaterial>();
/** The club's mark, sewn on: one texture a club. */
export function markOf(team: StadiumTeam): THREE.MeshStandardMaterial {
  const key = JSON.stringify([team.id, team.colors, team.logo.design ?? null, team.logo.image ? hashSeed(String((team.logo.image as { data?: string }).data ?? "x")) : 0, team.name]), had = marks.get(key);
  if (had) return had;
  const [c, g] = canvas(256, 256);
  drawCrest(g, team, 128, 128, 232);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  // A picture that is still on its way is drawn once more when it is here.
  if (team.logo.image) for (const wait of [400, 1500, 4000]) setTimeout(() => { g.clearRect(0, 0, 256, 256); drawCrest(g, team, 128, 128, 232); map.needsUpdate = true; }, wait);
  const m = new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.25, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  marks.set(key, m);
  return m;
}
/** The club's name, sewn on in one color. */
function wordOf(team: StadiumTeam, ink: string): THREE.MeshStandardMaterial {
  const key = `${team.name}|${ink}`, had = marks.get(key);
  if (had) return had;
  const [c, g] = canvas(512, 128), text = team.name.toUpperCase();
  g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "800 104px 'Saira', 'Arial Narrow', sans-serif";
  g.setTransform(Math.min(1, 480 / g.measureText(text).width), 0, 0, 1, 256, 68); g.fillText(text, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.25, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  marks.set(key, m);
  return m;
}
const bright = (hex: string) => { const c = new THREE.Color(hex); return c.r * 0.3 + c.g * 0.55 + c.b * 0.15; };
/** Letters that can be read on a color: the club's own if they stand out, black or white if not. */
const readable = (on: string, colors: readonly string[]) => colors.find((c) => Math.abs(bright(c) - bright(on)) > 0.12) ?? (bright(on) > 0.3 ? "#17191C" : "#ECEDE8");
/** His club, wherever he has it on his clothes, tied on with thread. */
export function clubMarks(l: CoachLook, top: Far, main: string, team: StadiumTeam | undefined, thread: Thread): Array<{ geo: THREE.BufferGeometry; mat: THREE.Material }> {
  if (!team?.logo || l.top === "suit" || l.logoAt === "none") return [];
  const out: Array<{ geo: THREE.BufferGeometry; mat: THREE.Material }> = [], k = 0.8 + l.logoSize * 0.2, word = wordOf(team, readable(main, team.colors)), at = l.logoAt, open = l.zip !== "high";
  const [x, y, size] = at === "heart" ? [0.082, 1.292, 0.05 * k] : at === "right" ? [-0.082, 1.292, 0.05 * k] : at === "middle" ? [0, open ? 1.2 : 1.3, 0.052 * k] : [0, 1.235, 0.135 * k];
  const put = (cx: number, cy: number, w: number, h: number, mat: THREE.Material) => out.push({ mat, geo: thread.loose(sheet(10, 12, (u, v) => (at === "sleeve" ? onSleeve(top, 0.285 + (0.5 - v) * h, (u - 0.5) * (w / 0.066) + 0.45, 1, 0.002) : onFront(top, cx + (u - 0.5) * w, cy + (v - 0.5) * h, 0.0022)))) });
  const wide = at === "big" ? 0.24 * (0.8 + l.logoSize * 0.06) : size * 1.9;
  if (l.logoKind !== "word") put(x, y + (l.logoKind === "both" ? size * 0.28 : 0), size, size, markOf(team));
  if (l.logoKind !== "logo") put(x, l.logoKind === "both" ? y - size * 0.45 : y, wide, wide / 4, word);
  return out;
}
/** The mark on the front of his hat. */
export function hatMark(l: CoachLook, team: StadiumTeam | undefined, ink: string, face: (p: P3) => void): { geo: THREE.BufferGeometry; mat: THREE.Material } | null {
  if (!team?.logo || l.hatMark === "none" || ["none", "bucket", "straw", "fedora", "flatcap", "backwards"].includes(l.hat)) return null;
  const word = l.hatMark === "word", knit = l.hat === "beanie" || l.hat === "knit", band = l.hat === "visor" || l.hat === "earband", tall = { snapback: 0.108, trucker: 0.111, dad: 0.094 }[l.hat as string] ?? 0.104, up = (l.hatHigh - 2) * 0.0055, high = band ? 0.032 : knit ? 0.042 : l.hat === "dad" ? 0.046 : 0.054, wide = word ? high * 2.6 : high * 1.12;
  const low = band ? (l.hat === "visor" ? 1.654 : 1.636) : knit ? 1.642 : 1.671, r = knit ? 0.126 : band ? 0.1165 : 0.117, power = { cap: 0.8, dad: 0.92, snapback: 0.62, trucker: 0.66 }[l.hat as string] ?? 1, front = { cap: 0.008, snapback: 0.016, trucker: 0.02 }[l.hat as string] ?? 0;
  const geo = sheet(8, 12, (u, v) => {
    const y = low + up + (word ? high * 0.3 + (v * wide) / 4 : v * high), a = ((u - 0.5) * wide) / r, t = Math.asin(Math.min(0.97, Math.max(0, (y - 1.652 - up) / (tall + 0.004)))), k = band || knit ? 1 : Math.cos(t) ** power, bulge = band || knit ? 0 : front * 0.5 * Math.cos(a) * Math.sin(2 * t), p: P3 = [Math.sin(a) * (r * 0.875) * k, y, Math.cos(a) * ((band || knit ? r - 0.002 : 0.1158) + bulge) * k - 0.0025];
    face(p); return p;
  });
  return { geo, mat: word ? wordOf(team, readable(ink, team.colors)) : markOf(team) };
}

const scalp = (n: number, low: number, each: (x: number, y: number, z: number, i: number) => void) => { for (let i = 0; i < n; i++) { const y = 1 - (i / n) * (1 - low), a = i * 2.39996, s = Math.sqrt(Math.max(0, 1 - y * y)), x = Math.cos(a) * s, z = Math.sin(a) * s; if ((z > 0.55 && y < 0.55) || (z > 0.15 && y < 0.12 && Math.abs(x) > 0.5)) continue; each(x, y, z, i); } };
/** The cuts players wear, each as itself. False for one that a coach can have too, which is drawn with his. */
export function ownHair(cut: string, pen: Pen, hex: string, covered: boolean): boolean {
  const base = new THREE.Color(hex), tone = (k: number) => base.clone().multiplyScalar(k), cap = (r: number, y0: number, down: number, tilt: number) => new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * down).rotateX(tilt).scale(0.0835 + r, 0.101 + r, 0.0975 + r).translate(0, y0, -0.012);
  const lump = (x: number, y: number, z: number, out: number, r: number, k: number) => pen.add(new THREE.IcosahedronGeometry(r, 1).translate(x * (0.083 + out), 1.634 + y * (0.1 + out), z * (0.096 + out) - 0.011), tone(k));
  if (cut === "buzz") { pen.add(cap(0.0032, 1.632, 0.58, -0.4), tone(1.15)); return true; }
  if (cut === "fade" || cut === "flat") {
    // Down to the skin at the sides, and longer above.
    pen.add(cap(0.0028, 1.632, 0.56, -0.42), tone(1.5));
    if (!covered) { pen.add(cap(0.008, 1.638, 0.36, -0.1), hex); if (cut === "flat") pen.add(new THREE.CylinderGeometry(0.079, 0.084, 0.044, 28).scale(1, 1, 1.12).translate(0, 1.722, -0.01), hex); else scalp(210, 0.42, (x, y, z, i) => lump(x, y, z, 0.007, 0.0062, 0.8 + (i % 5) * 0.09)); }
    return true;
  }
  if (cut === "waves") {
    pen.add(cap(0.0046, 1.632, 0.57, -0.4), hex);
    if (!covered) for (let k = 0; k < 6; k++) { const a = 0.28 + k * 0.17; pen.tube(Array.from({ length: 25 }, (_, i): P3 => { const u = (i / 24) * Math.PI * 2; return [Math.sin(a) * Math.sin(u) * 0.0888, 1.632 + Math.cos(a) * 0.1062 + Math.sin(u * 9) * 0.0012, Math.sin(a) * Math.cos(u) * 0.1028 - 0.012]; }), 0.0024, `#${tone(k % 2 ? 0.7 : 1.35).getHexString()}`, 48); }
    return true;
  }
  if (cut === "afro" || cut === "curls") {
    const big = cut === "afro" ? 0.034 : 0.012;
    pen.add(cap(covered ? 0.006 : big * 0.8, 1.636, 0.62, -0.42), hex);
    scalp(cut === "afro" ? 420 : 230, -0.32, (x, y, z, i) => { if (covered && y > 0.1) return; lump(x, y, z, covered ? 0.012 : big, cut === "afro" ? 0.0115 : 0.0135, 0.72 + ((i * 7) % 9) * 0.07); });
    return true;
  }
  if (cut === "rows") {
    pen.add(cap(0.002, 1.632, 0.57, -0.4), tone(1.7));
    for (let i = -5; i <= 5; i++) { const u = i / 5.6, x = Math.sin(u * 1.45), r = Math.sqrt(Math.max(0.02, 1 - x * x)); if (!covered) pen.tube(Array.from({ length: 15 }, (_, k): P3 => { const a = -0.72 + (k / 14) * 2.55; return [x * 0.087, 1.632 + Math.cos(a) * 0.105 * r, -Math.sin(a) * 0.1 * r - 0.012]; }), 0.0058, hex, 20); pen.tube([[x * 0.085, 1.61, -0.103 * r - 0.006], [x * 0.08, 1.555, -0.108], [x * 0.076, 1.5, -0.1]], 0.0052, hex, 8); }
    return true;
  }
  if (cut === "locs") {
    pen.add(cap(0.007, 1.633, 0.58, -0.42), hex);
    for (let i = 0; i < 34; i++) {
      const a = 0.62 + (i / 33) * (Math.PI * 2 - 1.24), s = Math.sin(a), c = Math.cos(a), far = 0.09 + (i % 3) * 0.006, long = 0.105 + ((i * 5) % 7) * 0.008 + (c < 0 ? 0.03 : 0), ink = `#${tone(0.75 + ((i * 3) % 5) * 0.14).getHexString()}`;
      pen.tube([[s * 0.03, 1.738, c * 0.034 - 0.012], [s * 0.074, 1.71, c * 0.082 - 0.012], [s * far * 1.04, 1.64, c * far * 1.16 - 0.01], [s * far * 1.1, 1.64 - long * 0.55, c * far * 1.2 - 0.008], [s * far * 1.06, 1.64 - long, c * far * 1.12 - 0.006]].slice(covered ? 2 : 0) as P3[], 0.0078, ink, 14);
    }
    return true;
  }
  if (cut === "bun") {
    pen.add(cap(0.0055, 1.632, 0.58, -0.4), hex);
    if (!covered) for (let i = -7; i <= 7; i++) { const x = (i / 7) * 0.078, d = x * x; pen.tube([[x, 1.692 - d * 5, 0.074 - d * 6], [x * 0.95, 1.737 - d * 6.4, 0.01], [x * 0.7, 1.728 - d * 5, -0.062], [x * 0.2, 1.706, -0.104]], 0.0052, `#${tone(i % 2 ? 0.8 : 1.15).getHexString()}`, 12); }
    pen.add(new THREE.SphereGeometry(0.031, 18, 14).translate(0, 1.71, -0.126), hex); pen.add(new THREE.TorusGeometry(0.018, 0.0045, 8, 20).rotateX(0.5).translate(0, 1.706, -0.102), "#15171A");
    return true;
  }
  return cut === "bald";
}


const shadeOf = (hex: string | THREE.Color, k: number) => new THREE.Color(hex).multiplyScalar(k);
/** Collars. All of them start from the edge of the neck, `open` radians either side of the middle. */
function collar(pen: Pen, kind: "stand" | "fold" | "crew" | "mock", hex: THREE.Color, open: number, out = 0, back: THREE.Color = hex) {
  const ring = (a: number, r: number, y: number): P3 => [Math.sin(a) * (r + out), y - 0.016 * Math.max(0, Math.cos(a)) ** 2, Math.cos(a) * (r + out) * 0.95 - 0.012], round = (u: number) => open + u * (Math.PI * 2 - open * 2);
  if (kind === "crew") { pen.add(sheet(6, 60, (u, v) => { const b = v * Math.PI * 2; return ring(u * Math.PI * 2, 0.0775 + Math.cos(b) * 0.0046, 1.4615 + Math.sin(b) * 0.0095); }), hex); for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2; pen.tube([ring(a, 0.0824, 1.4535), ring(a, 0.081, 1.4685)], 0.0008, shadeOf(hex, 0.72), 1, 3); } return; }
  const tall = kind === "mock" ? 0.034 : kind === "stand" ? 0.046 : 0.034, r0 = kind === "mock" ? 0.0765 : 0.0855, r1 = kind === "mock" ? 0.0735 : 0.0795;
  // A band with an inside and an outside, and an edge that is rolled over.
  const wall = (off: number) => (u: number, v: number): P3 => { const a = round(u), f = Math.cos(a) > 0.3 ? 0.006 * (Math.cos(a) - 0.3) : 0; return ring(a, r0 + (r1 - r0) * v + off, 1.446 + v * (tall - f + 0.003)); };
  pen.add(sheet(5, 54, wall(0.0025)), hex).add(sheet(5, 54, wall(-0.0015)), kind === "stand" ? back : hex);
  pen.tube(Array.from({ length: 34 }, (_, i) => wall(0.0005)(i / 33, 1)), 0.0024, hex, 66, 6);
  if (kind !== "fold") return;
  const long = (a: number) => 0.034 + 0.02 * Math.exp(-(((Math.min(a, Math.PI * 2 - a) - open) / 0.32) ** 2));
  for (const low of [0, 0.0022]) pen.add(sheet(6, 60, (u, v) => { const a = round(u), k = long(a), n = 1 - (1 - v) ** 1.6, side = a < Math.PI ? 1 : -1, lean = 0.34 * Math.exp(-(((Math.min(a, Math.PI * 2 - a) - open) / 0.3) ** 2)) * v; return ring(a + side * lean * 0.35, 0.0815 + 0.022 * n - low, 1.4835 - k * v + 0.004 * Math.sin(v * 3.1)); }), low ? shadeOf(hex, 0.8) : hex);
}
export interface Threads { cloth: Thread; shiny: Thread; hard: Thread; legs: Thread; feet: [Pile, Pile] }
/** Everything that is sewn on, hung on or tucked into his clothes. */
export function sewing(l: CoachLook, c: Cutting, far: { top: Far; under: Far | null; pants: Far }, ink: { main: THREE.Color; trim: THREE.Color; under: THREE.Color; tie: THREE.Color; tieTwo: THREE.Color }, colors: readonly [string, string], pens: Threads) {
  const { cloth, shiny, hard, legs } = pens, { top } = far, all: Far = far.under ? (x, y, z) => Math.min(top(x, y, z), far.under!(x, y, z)) : top, metal = "#C9CED3", dark = (h: THREE.Color, k = 0.6) => shadeOf(h, k);
  const zip = FULL_ZIP.has(l.top) && l.top !== "buttonup", half = l.top === "quarterzip" || l.top === "windbreaker", end = l.tuck ? 0.965 : c.hem, wide = { high: 0.05, mid: 0.24, low: 0.42, open: 0.66 }[l.zip];
  // ----- Round the neck
  const fold = l.collar === "fold" || (l.collar === "cut" && (l.top === "polo" || l.top === "buttonup")), stand = l.collar === "stand" || (l.collar === "cut" && (half || l.top === "jacket" || l.top === "vest" || l.top === "puffer")), crew = l.collar === "crew" || (l.collar === "cut" && (l.top === "tee" || l.top === "longtee" || l.top === "crew"));
  if (l.top !== "suit" && !(c.hooded === 1 && l.collar === "cut")) {
    if (fold) collar(cloth, "fold", ink.main, Math.max(0.2, wide * 0.9), 0.001);
    else if (stand) collar(cloth, "stand", ink.main, wide, l.top === "puffer" || l.top === "vest" ? 0.007 : 0.002, ink.trim);
    else if (l.collar === "mock") collar(cloth, "mock", ink.main, 0.001, 0.002);
    else if (crew) collar(cloth, "crew", l.trimColor === "cut" ? shadeOf(ink.main, 0.92) : ink.trim, 0);
  }
  // A V has a ribbed edge of its own.
  if ((l.collar === "vee" || (l.collar === "cut" && l.top === "sweater")) && l.top !== "suit") for (const s of [1, -1]) cloth.tube([0, 0.2, 0.4, 0.6, 0.8, 1].map((u): P3 => { const y = 1.344 + u * 0.112; return onFront(all, s * (0.003 + (y - 1.344) * c.wide), y, 0.0035); }), 0.0052, l.trimColor === "cut" ? dark(ink.main, 0.86) : ink.trim, 14, 7);
  if (c.under === "collar" && far.under) collar(cloth, "fold", ink.under, l.top === "suit" && l.tie !== "none" ? 0.13 : 0.24, -0.0045);
  if (c.under === "mock" && far.under) collar(cloth, "mock", ink.under, 0.001, -0.0035);
  if (c.under === "tee" && far.under && c.open < 9) collar(cloth, "crew", shadeOf(ink.under, 0.95), 0, -0.007);
  // ----- Down the front
  if (zip || half) {
    const from = c.open < 9 ? (l.zip === "open" && zip ? 0 : c.open) : 1.442, to = half ? 1.24 : end + 0.004;
    if (from) { shiny.tube(Array.from({ length: 14 }, (_, i) => onFront(top, 0, from + ((to - from) * i) / 13, 0.0012)), 0.0019, l.top === "windbreaker" || l.top === "puffer" ? dark(ink.main, 0.5) : "#A9AEB2", 26, 5); const at = onFront(top, 0, from - 0.012, 0.0042); hard.add(box([0.0058, 0.02, 0.0024], at), metal).add(box([0.009, 0.008, 0.004], onFront(top, 0, from, 0.003)), metal); }
    // Undone, its two edges carry the teeth.
    if (c.open < 9) for (const s of [1, -1]) { const low = from || end + 0.006; shiny.tube(Array.from({ length: 12 }, (_, i): P3 => { const y = low + ((1.45 - low) * i) / 11, x = Math.max(0, y - c.open) * c.wide + (c.open < 0.7 ? 0.008 : 0); return onFront(top, s * (x + 0.0035), y, 0.0012); }), 0.0016, "#A9AEB2", 22, 5); }
  }
  const button = (x: number, y: number, hex: string | THREE.Color, r = 0.0045, on = top) => hard.add(ball([r, r, 0.0016], onFront(on, x, y, 0.0012), 12, 6), hex);
  if (l.top === "polo") for (let i = 0; i < 3; i++) { const y = 1.425 - i * 0.055; if (y < c.open || c.open > 8) button(0.0005, y, i === 0 && c.open < 9 ? "#ECEDE8" : "#E4E5E1"); }
  if (l.top === "buttonup") for (let y = 1.41; y > end + 0.03; y -= 0.078) if (y < c.open) button(0, y, "#ECEDE8", 0.004);
  if (l.top === "suit") {
    for (const y of [1.075, 0.995]) button(-0.001, y, dark(ink.main, 0.4), 0.0072);
    for (const s of [1, -1] as const) for (let i = 0; i < 3; i++) hard.add(ball([0.0036, 0.0036, 0.0036], onSleeve(top, 0.682 - i * 0.012, 2.2, s, 0.0008), 8, 6), dark(ink.main, 0.4));
    if (l.lapel === "pin" || l.lapel === "both") shiny.add(ball([0.0062, 0.0062, 0.002], onFront(top, 0.094, 1.312, 0.002), 14, 8), "#D9AE4A").add(ball([0.004, 0.004, 0.0014], onFront(top, 0.094, 1.312, 0.0036), 12, 6), colors[0]);
    if (l.lapel === "square" || l.lapel === "both") cloth.add(sheet(3, 8, (u, v) => onFront(top, 0.076 + u * 0.05, 1.276 + u * 0.006 + v * (0.022 + 0.01 * Math.sin(u * 7)), 0.0022)), ink.trim);
    if (far.under && l.tie !== "none") {
      const on = far.under, a = ink.tie, b = ink.tieTwo, mixed = new THREE.Color();
      if (l.tie === "bow") for (const s of [1, -1]) cloth.add(sheet(6, 8, (u, v) => { const x = 0.006 + u * 0.036, h = 0.008 + 0.012 * u ** 0.7; return [s * x, 1.436 + (v - 0.5) * 2 * h, onFront(on, 0, 1.43)[2] + 0.009 + 0.004 * Math.sin(u * 3.1) - u * 0.008]; }), a).add(ball([0.0085, 0.0095, 0.007], onFront(on, 0, 1.436, 0.008), 12, 8), a);
      else {
        cloth.add(sheet(40, 8, (u, v) => { const y = 1.425 - v * 0.36, w = 0.0105 + 0.0165 * v; return onFront(on, (u - 0.5) * 2 * w, y, 0.0045 - 0.0035 * Math.abs(u - 0.5) * 2); }, (u, v) => { const x = (u - 0.5) * (0.021 + 0.033 * v), y = v * 0.36; return mixed.copy(l.tie === "stripe" && ((y + x) * 34 + 40) % 1 < 0.42 ? b : a).multiplyScalar(0.95).clone(); }), a);
        if (l.tie === "dots") for (let i = 0; i < 26; i++) { const y = 1.4 - Math.floor(i / 2) * 0.025, w = (i % 2 ? 1 : -1) * (0.004 + (1.4 - y) * 0.03) * (Math.floor(i / 2) % 2 ? 1 : 0.35); hard.add(ball([0.0021, 0.0021, 0.0008], onFront(on, w, y, 0.0052), 7, 5), b); }
        cloth.add(new THREE.CylinderGeometry(0.0165, 0.0105, 0.03, 16).scale(1, 1, 0.62).translate(...onFront(on, 0, 1.434, 0.0055)), l.tie === "stripe" ? shadeOf(a, 0.92) : a);
      }
    }
  }
  // The cords of a hood.
  if (c.hooded && l.top !== "vest" && l.top !== "jacket" && l.top !== "puffer" || (c.hooded === 2)) { const on = all, h = c.hooded === 2 ? ink.under : ink.main, cord = h.r + h.g + h.b > 1.6 ? "#2A2D31" : "#ECEDE8"; if (c.hooded === 1 || c.open < 1.4) for (const s of [1, -1]) { const x = c.hooded === 1 ? 0.034 : 0.026, long = 0.15 - (s > 0 ? 0 : 0.012); cloth.tube([0, 0.2, 0.4, 0.6, 0.8, 1].map((u): P3 => onFront(on, s * (x + 0.004 * Math.sin(u * 5)), 1.425 - long * u, 0.0052)), 0.0027, cord, 18, 7); hard.add(new THREE.CylinderGeometry(0.0031, 0.0031, 0.014, 8).translate(...onFront(on, s * (x + 0.004 * Math.sin(5)), 1.419 - long, 0.0052)), metal); } }
  // ----- What hangs round his neck
  const hang = (pen: Thread, hex: string | THREE.Color, low: number, r: number, spread = 0.062, off = 0.004) => { const from = 1.452, pts = (s: number) => [onRay(all, [0, 1.44, -0.02], [s * 1, 0.42, -0.55], off), onRay(all, [0, 1.44, -0.02], [s * 1, 0.5, 0.15], off), ...[0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => onFront(all, s * (spread + 0.012) * (1 - u) ** 0.9, from - 0.024 - (from - 0.024 - low) * u, off))]; for (const s of [1, -1]) pen.tube(pts(s), r, hex, 40, 6); pen.tube([-1.7, -2.4, -3.14, 2.4, 1.7].map((a) => onRay(all, [0, 1.44, -0.02], [Math.sin(a), 0.42, Math.cos(a)], off)), r, hex, 20, 6); return onFront(all, 0, low, off); };
  if (l.whistle) { const [x, y, z] = hang(hard, dyeInk(l.whistleColor, colors, "#D8392B"), 1.205, 0.0023); hard.add(new THREE.TorusGeometry(0.004, 0.0011, 6, 14).translate(x, y - 0.004, z + 0.002), metal); shiny.add(box([0.0155, 0.0135, 0.03], [x, y - 0.014, z + 0.008]), "#D9DDE0").add(new THREE.CylinderGeometry(0.0118, 0.0118, 0.0162, 18).rotateZ(Math.PI / 2).translate(x, y - 0.019, z + 0.001), "#D9DDE0").add(box([0.009, 0.0016, 0.007], [x, y - 0.0068, z + 0.009]), "#2A2D31"); }
  if (l.lanyard !== "none") {
    const [x, y, z] = hang(cloth, dyeInk(l.lanyardColor, colors, colors[0]), l.lanyard === "pass" ? 1.12 : 1.16, 0.0036, 0.066, 0.0045);
    shiny.add(box([0.007, 0.014, 0.004], [x, y - 0.005, z + 0.002]), metal);
    if (l.lanyard === "pass") hard.add(box([0.066, 0.096, 0.0028], [x, y - 0.06, z + 0.005]), "#F2F3EE").add(box([0.066, 0.026, 0.0032], [x, y - 0.026, z + 0.005]), colors[0]).add(box([0.026, 0.03, 0.0034], [x - 0.014, y - 0.06, z + 0.005]), "#9AA1A7").add(box([0.022, 0.004, 0.0034], [x + 0.016, y - 0.052, z + 0.005]), "#2A2D31").add(box([0.018, 0.003, 0.0034], [x + 0.014, y - 0.062, z + 0.005]), "#7D838A").add(box([0.054, 0.008, 0.0034], [x, y - 0.096, z + 0.005]), colors[1]);
    if (l.lanyard === "keys") { shiny.add(new THREE.TorusGeometry(0.011, 0.0013, 6, 22).translate(x, y - 0.022, z + 0.004), metal); for (const [i, h] of ["#C9A24A", "#C9CED3", "#C9A24A"].entries()) shiny.add(box([0.0075, 0.03, 0.0016], [0, -0.016, 0]).rotateZ((i - 1) * 0.42).translate(x, y - 0.032, z + 0.005 + i * 0.001), h).add(new THREE.CylinderGeometry(0.0075, 0.0075, 0.0016, 14).rotateX(Math.PI / 2).translate(x + (i - 1) * 0.0025, y - 0.034, z + 0.005 + i * 0.001), h); }
    if (l.lanyard === "stopwatch") hard.add(new THREE.CylinderGeometry(0.024, 0.024, 0.011, 28).rotateX(Math.PI / 2).translate(x, y - 0.034, z + 0.008), "#1B1D20").add(new THREE.CylinderGeometry(0.018, 0.018, 0.001, 26).rotateX(Math.PI / 2).translate(x, y - 0.034, z + 0.014), "#B9C4B4").add(box([0.022, 0.0055, 0.0008], [x, y - 0.034, z + 0.0148]), "#17191C").add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.008, 10).translate(x, y - 0.0075, z + 0.008), "#D8392B");
  }
  if (l.chain !== "none") { const gold = l.chain === "gold" || l.chain === "cross", hex = gold ? "#D9AE4A" : "#CDD3D8", low = l.chain === "tags" || l.chain === "cross" ? 1.29 : 1.345, [x, y, z] = hang(shiny, hex, low, l.chain === "rope" ? 0.0034 : 0.0018, 0.056, 0.0042); if (l.chain === "cross") shiny.add(box([0.0042, 0.026, 0.0024], [x, y - 0.013, z + 0.001]), hex).add(box([0.0165, 0.0042, 0.0024], [x, y - 0.009, z + 0.001]), hex); if (l.chain === "tags") for (const k of [0, 1]) shiny.add(new THREE.CapsuleGeometry(0.0085, 0.014, 4, 12).scale(1, 1, 0.12).rotateZ(k * 0.25 - 0.1).translate(x + k * 0.004, y - 0.017, z + 0.0015 + k * 0.0016), k ? "#B4BBC1" : hex); }
  if (l.scarf !== "none") {
    const hex = new THREE.Color(dyeInk(l.scarfColor, colors, colors[0])), other = new THREE.Color(colors[1]), k = new THREE.Color();
    if (l.scarf === "gaiter") cloth.add(sheet(10, 60, (u, v) => { const a = u * Math.PI * 2, r = 0.0775 + 0.0035 * Math.sin(v * 22 + Math.sin(a * 2) * 1.6) + 0.012 * (1 - v) ** 2; return [Math.sin(a) * r, 1.44 + v * 0.06 - 0.008 * Math.cos(a), Math.cos(a) * r * 0.98 - 0.012]; }), hex);
    else {
      for (const [y, r, t] of [[1.462, 0.09, 0.4], [1.482, 0.086, 2.4]] as const) cloth.add(sheet(12, 72, (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI * 2, q = 0.0165 + 0.002 * Math.sin(a * 5 + t) + 0.0012 * Math.sin(a * 26); return [Math.sin(a) * (r + Math.cos(b) * q), y - 0.012 * Math.cos(a + t * 0.2) + Math.sin(b) * q * 0.85, Math.cos(a) * (r + Math.cos(b) * q) * 0.97 - 0.012]; }, (u) => k.copy(Math.floor(u * 14) % 2 ? hex : other).clone()), hex);
      cloth.add(sheet(26, 8, (u, v) => onFront(all, -0.028 + (u - 0.5) * 0.062 - v * 0.018, 1.445 - v * 0.24, 0.009 + 0.0035 * Math.sin(u * 9 + 1)), (_u, v) => k.copy(Math.floor(v * 6) % 2 ? hex : other).clone()), hex);
    }
  }
  const linen = "#ECEDE8";
  if (l.towel === "shoulder") cloth.add(sheet(34, 9, (u, v) => { const a = -0.35 + v * 3.75, x = 0.098 + u * 0.075; return onRay(all, [x, 1.31, -0.012], [0, Math.sin(a) * (1 + 0.0), Math.cos(a)], 0.006 + 0.0025 * Math.sin(u * 9 + v * 5)); }), linen);
  if (l.towel === "neck") { for (const s of [1, -1]) cloth.add(sheet(18, 8, (u, v) => onFront(all, s * (0.052 + u * 0.052 + 0.01 * v), 1.45 - v * (0.24 + (s > 0 ? 0.02 : 0)), 0.0075 + 0.0025 * Math.sin(u * 8 + v * 4))), linen); cloth.add(sheet(10, 40, (u, v) => { const a = -1.35 - u * (Math.PI * 2 - 2.7), b = v * Math.PI; return [Math.sin(a) * (0.089 + 0.016 * Math.sin(b)), 1.45 + 0.034 * Math.cos(b), Math.cos(a) * (0.089 + 0.016 * Math.sin(b)) - 0.012]; }), linen); }
  const hip: Far = l.tuck ? far.pants : (x, y, z) => Math.min(top(x, y, z), far.pants(x, y, z));
  if (l.towel === "belt") legs.add(sheet(16, 8, (u, v) => { const p = onTrunk(hip, -0.62 - u * 0.42, Math.max(c.hem + 0.012, 0.955)), q = onRay(far.pants, [-0.104, 0.95 - v * 0.31, -0.013], [-0.55 - u * 0.7, 0, 1.2 - u * 0.7], 0.012); const k = Math.min(1, v * 5); return [p[0] + (q[0] - p[0]) * k * 0.85 - 0.004, 0.955 - v * 0.31, p[2] + (q[2] - p[2]) * k * 0.6 + 0.01 + 0.003 * Math.sin(u * 9 + v * 3)]; }), linen);
  // ----- The belt, and the pack for the headset at the back of it
  if (l.belt !== "none" && l.tuck) { const hex = { black: "#17181A", brown: "#4A2E1C", tan: "#A67B4B", white: "#E4E5E1", club: colors[0] }[l.belt]; legs.add(sheet(4, 72, (u, v) => onTrunk(far.pants, u * Math.PI * 2, 0.954 + v * 0.031, 0.0022 + 0.0014 * Math.sin(v * Math.PI))), hex); const [x, y, z] = onTrunk(far.pants, 0, 0.9695, 0.006); shiny.add(box([0.044, 0.004, 0.003], [x, y + 0.0165, z]), "#C9CED3").add(box([0.044, 0.004, 0.003], [x, y - 0.0165, z]), "#C9CED3").add(box([0.004, 0.037, 0.003], [x - 0.02, y, z]), "#C9CED3").add(box([0.004, 0.037, 0.003], [x + 0.02, y, z]), "#C9CED3").add(box([0.022, 0.0026, 0.0026], [x + 0.008, y, z + 0.001]), "#C9CED3"); }
  if (l.headset && l.headsetKind !== "bud") {
    const at = onTrunk(hip, 2.72, 0.945, 0.013), up = [1.02, 1.09, 1.18, 1.28, 1.36].map((y, i) => onTrunk(top, 2.86 + i * 0.05, y, 0.0035));
    hard.add(box([0.06, 0.086, 0.024], [0, 0, 0]).rotateY(2.72).translate(...at), "#15171A").add(box([0.036, 0.016, 0.002], [0, 0, 0]).rotateY(2.72).translate(at[0] + Math.sin(2.72) * 0.0125, at[1] + 0.022, at[2] + Math.cos(2.72) * 0.0125), "#2F6B4A").add(new THREE.CylinderGeometry(0.0028, 0.0022, 0.05, 8).translate(at[0] + 0.02, at[1] + 0.066, at[2]), "#0B0C0E").tube([[at[0], at[1] + 0.045, at[2]], ...up], 0.0021, "#0E0F11", 26);
  }
  if (l.shades === "collar") { const [, , z] = onFront(all, 0, 1.33, 0.012); glasses({ hex: dyeInk(l.frameColor, colors, "#101215"), kind: "square", at: (p) => [p[0], p[1] - 1.601 + 1.333, p[2] * 0.4 + z] }, hard, hard, false); }
  if (l.pen === "collar") { const y = c.open < 1.42 ? c.open - 0.01 : 1.4, [x, , z] = onFront(all, 0.012, y - 0.03, 0.0045); hard.add(new THREE.CylinderGeometry(0.0036, 0.0036, 0.07, 10).translate(x, y - 0.02, z), "#1B4FB0").add(new THREE.CylinderGeometry(0.0036, 0.0015, 0.012, 10).translate(x, y - 0.061, z), "#D9DDE0").add(box([0.002, 0.03, 0.002], [x, y - 0.005, z + 0.0048]), "#D9DDE0"); }
  shoes(l, colors, pens.feet);
}
/** Laces, crossed, and a bow; a strap across a loafer, stripes on a running shoe, a high collar on a high-top. */
function shoes(l: CoachLook, colors: readonly [string, string], feet: [Pile, Pile]) {
  const soleHex = dyeInk(l.soleColor, colors, "#ECEDE8"), own = dyeInk(l.shoeColor, colors, "#25282C"), light = bright(own) > 0.35;
  for (const [i, pen] of feet.entries()) {
    const s = i ? -1 : 1, y = (z: number) => 0.112 - (z - 0.03) * 0.42, side = (z: number) => 0.0385 + 0.0075 * Math.min(1, Math.max(0, (z + 0.02) / 0.12));
    if (l.shoes === "loafers") { pen.add(sheet(6, 16, (u, v) => { const a = (u - 0.5) * 2.7, z = 0.058 + v * 0.02; return [s * 0.104 + Math.sin(a) * 0.045, 0.045 + Math.cos(a) * (y(z) - 0.044), z]; }), shadeOf(dyeInk(l.shoeColor, colors, "#3A2416"), 0.7)); continue; }
    if (l.shoes === "dress") { pen.tube(Array.from({ length: 11 }, (_, k): P3 => { const a = (k / 10 - 0.5) * 2.6; return [s * 0.104 + Math.sin(a) * 0.049, 0.036 + Math.cos(a) * 0.03, 0.112 + Math.cos(a) * 0.004]; }), 0.0012, "#0B0806", 20); }
    const ink = l.shoes === "white" || light ? "#C9CED3" : l.shoes === "dress" ? "#0B0806" : l.shoes === "boots" ? "#2B1C10" : "#F2F3F0", rows = l.shoes === "hightops" ? 7 : 5;
    if (l.shoes === "runners" || l.shoes === "turf") for (const k of [1, -1]) for (let j = 0; j < (l.shoes === "runners" ? 1 : 3); j++) pen.tube(l.shoes === "runners" ? [[s * 0.104 + k * side(-0.04), 0.07, -0.045], [s * 0.104 + k * (side(0) + 0.001), 0.046, 0.0], [s * 0.104 + k * (side(0.05) + 0.001), 0.058, 0.05], [s * 0.104 + k * (side(0.07) - 0.006), 0.075, 0.066]] : [[s * 0.104 + k * (side(0) + 0.0005), 0.036, 0.0 + j * 0.016], [s * 0.104 + k * (side(0) - 0.004), 0.078, 0.012 + j * 0.016]], 0.0034, soleHex, 14);
    if (l.shoes === "retro") { pen.add(sheet(8, 18, (u, v) => { const a = (u - 0.5) * 3, z = 0.12 + v * 0.07, w = 0.05 * Math.sqrt(Math.max(0.02, 1 - (v * 0.93) ** 3)); return [s * 0.104 + Math.sin(a) * w, 0.03 + Math.cos(a) * (0.031 - v * 0.018), z]; }), soleHex); }
    if (l.shoes === "hightops") pen.add(sheet(6, 24, (u, v) => { const a = u * Math.PI * 2; return [s * 0.104 + Math.sin(a) * (0.045 - v * 0.002), 0.085 + v * 0.07, Math.cos(a) * 0.055 - 0.012 + v * 0.004]; }), own);
    for (let j = 0; j < rows; j++) { const z = 0.035 + j * 0.0135; if (z > 0.1) break; pen.tube([[s * 0.104 - 0.017, y(z), z], [s * 0.104, y(z) + 0.0035, z + 0.004], [s * 0.104 + 0.017, y(z + 0.012), z + 0.012]], 0.0019, ink, 6).tube([[s * 0.104 + 0.017, y(z), z], [s * 0.104, y(z) + 0.0045, z + 0.004], [s * 0.104 - 0.017, y(z + 0.012), z + 0.012]], 0.0019, ink, 6); }
    for (const k of [1, -1]) pen.tube([[s * 0.104, y(0.03) + 0.004, 0.03], [s * 0.104 + k * 0.016, y(0.03) + 0.009, 0.028], [s * 0.104 + k * 0.022, y(0.03) + 0.001, 0.033], [s * 0.104, y(0.03) + 0.003, 0.031]], 0.0017, ink, 10);
  }
}
/** A pair of glasses: frames in one pen, lenses in another, wherever `at` puts them. */
export function glasses(g: { hex: string; kind: CoachLook["glasses"]; at?: (p: P3) => P3 }, frame: Pen, lens: Pen, arms = true, z = 0) {
  const { kind, hex } = g, at = g.at ?? ((p: P3) => p), all = (l: P3[]) => l.map(at), round = kind === "round" || kind === "rimless", w = { round: 0.02, aviator: 0.0262, rimless: 0.0205, half: 0.0235, browline: 0.024, sport: 0.0245, shield: 0.031 }[kind as string] ?? 0.0235, h = { round: 0.019, aviator: 0.0205, sport: 0.0135, half: 0.0145, browline: 0.0175, shield: 0.0185, rimless: 0.0165 }[kind as string] ?? 0.0165, pow = kind === "round" ? 1 : kind === "aviator" ? 0.8 : kind === "rimless" ? 0.75 : 0.55;
  const spot = (x: number, y: number, off = 0): P3 => [x, y, z - x * x * 3.4 + (Math.abs(x) < 0.02 ? 0.003 * (1 - Math.abs(x) / 0.02) : 0) + off];
  if (kind === "shield") {
    const edge = (u: number, v: number): P3 => { const x = (u - 0.5) * 0.128; return spot(x, 1.603 + (v - 0.5) * h * 2 * (1 - 0.35 * Math.abs(u - 0.5) * 2) + (v < 0.5 ? 0.012 * Math.exp(-((x / 0.012) ** 2)) : 0), 0.003); };
    lens.add(sheet(6, 30, edge), "#ffffff"); frame.tube(all(Array.from({ length: 25 }, (_, i) => edge(i / 24, 1))), 0.0028, hex, 40);
  } else for (const s of [1, -1]) {
    const ring = Array.from({ length: 29 }, (_, i): P3 => { const a = (i / 28) * Math.PI * 2, [c, d] = [Math.cos(a), Math.sin(a)], drop = kind === "aviator" && d < 0 ? 1.12 + 0.12 * -c * s : 1, x = s * 0.0325 + Math.sign(c) * Math.abs(c) ** pow * w * (kind === "aviator" && d < 0 ? 0.9 : 1); return spot(x, 1.601 + Math.sign(d) * Math.abs(d) ** pow * h * drop); });
    const thick = kind === "round" || kind === "aviator" ? 0.0015 : 0.0021;
    if (kind === "half" || kind === "browline") { frame.tube(all(ring.slice(0, 15)), kind === "browline" ? 0.0036 : 0.0021, hex, 30); if (kind === "browline") frame.tube(all(ring.slice(14)), 0.001, "#C9A24A", 30); } else if (kind !== "rimless") frame.tube(all(ring), thick, hex, 50);
    const f = new THREE.BufferGeometry(), v: number[] = [], mid = at(spot(s * 0.0325, 1.601, -0.0003));
    for (let i = 1; i < ring.length; i++) { const [p, q] = [at(ring[i - 1]), at(ring[i])]; v.push(...mid, ...(s > 0 ? [...p, ...q] : [...q, ...p])); }
    f.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); f.computeVertexNormals(); lens.add(f, "#ffffff");
  }
  const top = kind === "browline" || kind === "half" ? 1.609 : 1.605;
  if (kind !== "shield") frame.tube(all([spot(-0.0105, 1.606), [0, 1.609, z + 0.002], spot(0.0105, 1.606)]), kind === "aviator" ? 0.0012 : 0.0019, hex, 6);
  if (kind === "aviator") frame.tube(all([spot(-0.014, 1.6165), [0, 1.6185, z + 0.002], spot(0.014, 1.6165)]), 0.0012, hex, 6);
  for (const s of [1, -1]) if (arms) frame.tube(all([spot(s * (round ? 0.053 : 0.057), top), [s * 0.0815, top, 0.055], [s * 0.0915, top - 0.002, 0.006], [s * 0.0915, top - 0.012, -0.014]]), kind === "round" || kind === "aviator" || kind === "rimless" ? 0.0014 : 0.0023, hex, 14); else frame.tube(all([spot(s * 0.057, top), [s * 0.05, top - 0.02, z - 0.012], [s * 0.02, top - 0.045, z - 0.013]]), 0.002, hex, 10);
}
