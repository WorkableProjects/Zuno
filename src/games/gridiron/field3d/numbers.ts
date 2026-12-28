/** Jersey numbers and names, drawn as shapes so every club can have digits of its own. */
import * as THREE from "three";
import type { Uniform } from "./uniforms";

type P = [number, number];
/** Each digit as strokes on a grid four wide and seven high. */
const LINES: Record<string, P[][]> = {
  0: [[[0, 0], [4, 0], [4, 7], [0, 7], [0, 0]]],
  1: [[[0.7, 1.2], [2.2, 0], [2.2, 7]], [[0.6, 7], [3.8, 7]]],
  2: [[[0, 1.3], [0, 0], [4, 0], [4, 3.4], [0, 3.8], [0, 7], [4, 7]]],
  3: [[[0, 0], [4, 0], [4, 7], [0, 7]], [[1, 3.5], [4, 3.5]]],
  4: [[[0.3, 0], [0.3, 4.4], [4.3, 4.4]], [[3.3, 1.6], [3.3, 7]]],
  5: [[[4, 0], [0, 0], [0, 3.3], [4, 3.3], [4, 7], [0, 7], [0, 5.9]]],
  6: [[[4, 1.1], [4, 0], [0, 0], [0, 7], [4, 7], [4, 3.3], [0, 3.3]]],
  7: [[[0, 0], [4, 0], [4, 1], [1.7, 7]]],
  8: [[[0, 0], [4, 0], [4, 7], [0, 7], [0, 0]], [[0, 3.5], [4, 3.5]]],
  9: [[[0, 5.9], [0, 7], [4, 7], [4, 0], [0, 0], [0, 3.7], [4, 3.7]]],
};
/** Corners cut off by `by`, the way block numerals are. */
function cut(line: P[], by: number, closed: boolean): P[] {
  if (!by) return line;
  const out: P[] = [];
  const n = line.length;
  const step = (a: P, b: P): P => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const k = Math.min(0.45, by / l); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
  for (let i = 0; i < n; i++) {
    const prev = i ? line[i - 1] : closed ? line[n - 2] : null;
    const next = i < n - 1 ? line[i + 1] : closed ? line[1] : null;
    if (!prev || !next) { out.push(line[i]); continue; }
    if (i === n - 1) { out.push(out[0]); continue; }
    const [p, q] = [step(line[i], prev), step(line[i], next)];
    if (i === 0) out.push(q); else out.push(p, q);
  }
  if (closed) out.splice(out.length - 1, 1, step(line[0], line[n - 2]), out[0]);
  return out;
}
const STYLE: Record<Uniform["digits"], { cut: number; w: number; join: CanvasLineJoin; cap: CanvasLineCap; skew: number; gap?: boolean; foot?: boolean }> = {
  block: { cut: 0.9, w: 1.2, join: "miter", cap: "butt", skew: 0 }, round: { cut: 0.5, w: 1.2, join: "round", cap: "round", skew: 0 }, slant: { cut: 0.6, w: 1.2, join: "miter", cap: "butt", skew: -0.16 },
  stencil: { cut: 0.9, w: 1.25, join: "miter", cap: "butt", skew: 0, gap: true }, slab: { cut: 0, w: 1.25, join: "miter", cap: "butt", skew: 0, foot: true }, sharp: { cut: 1.25, w: 1.1, join: "miter", cap: "square", skew: -0.07 },
};

function digit(g: CanvasRenderingContext2D, d: string, style: Uniform["digits"], extra: number, color: string) {
  const s = STYLE[style];
  g.lineJoin = s.join;
  g.lineCap = s.cap;
  g.miterLimit = 6;
  g.strokeStyle = color;
  g.lineWidth = s.w + extra;
  for (const l of LINES[d]) {
    const closed = l.length > 2 && l[0][0] === l[l.length - 1][0] && l[0][1] === l[l.length - 1][1];
    const pts = cut(l, s.cut, closed);
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (closed) g.closePath();
    g.stroke();
    if (s.foot && !closed) for (const [x, y] of [l[0], l[l.length - 1]]) { g.beginPath(); g.moveTo(x - 0.75, y); g.lineTo(x + 0.75, y); g.stroke(); }
  }
}

const SIZE = 256;
/** The front or the back of a jersey: a number, and a name over it when there is one. Transparent everywhere else. */
export function platePicture(num: number, digits: Uniform["digits"], color: string, edge: string, name?: string, nameInk = color, outline = 1): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = SIZE;
  c.height = SIZE;
  const g = c.getContext("2d")!;
  const text = String(num);
  const s = STYLE[digits];
  const top = name ? 74 : 26;
  const k = (SIZE - top - 26) / 8.8;
  const wide = 5.7;
  const across = text.length * wide - 1.7;
  const kx = Math.min(k * 1.06, (SIZE - 46) / (across + 1.8));
  if (digits === "stencil") g.save();
  for (const [extra, ink] of [[0.8 * outline, edge], [0, color]] as const) [...text].forEach((d, i) => {
    g.save();
    g.translate(SIZE / 2 + (i * wide - across / 2) * kx, top + 0.9 * k);
    g.transform(kx, 0, s.skew * kx, k, -s.skew * 3.5 * kx, 0);
    digit(g, d, digits, extra, ink);
    g.restore();
  });
  if (s.gap) {
    // Bridges, as if it had been sprayed through a plate.
    g.globalCompositeOperation = "destination-out";
    g.fillRect(0, top + 2.05 * k, SIZE, 0.26 * k);
    g.fillRect(0, top + 6.1 * k, SIZE, 0.26 * k);
    g.globalCompositeOperation = "source-over";
    g.restore();
  }
  if (name) {
    const t = name.toUpperCase();
    g.font = '700 44px "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.fillStyle = nameInk;
    g.fillText(t, SIZE / 2, 40, SIZE - 22);
  }
  return c;
}
export function plateTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
