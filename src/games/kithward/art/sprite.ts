import { PALETTE, applyRemap, isPaletteKey, type PaletteKey, type Remap } from "./palette";

/**
 * Sprites are text grids, one character per pixel ('.' or ' ' is transparent), mapped through a legend to
 * palette keys (ART_STYLE §6). `sprite()` only parses; `spriteCanvas()` rasterises once per remap and caches.
 */
export interface SpriteDef {
  w: number;
  h: number;
  rows: string[];
  legend: Record<string, PaletteKey>;
}

export function sprite(w: number, h: number, grid: string, legend: Record<string, PaletteKey>): SpriteDef {
  const rows = grid
    .split("\n")
    .map((r) => r.trim())
    .filter((r) => r.length > 0);
  return { w, h, rows, legend };
}

/** Problems with a sprite: wrong size, unknown characters, non-palette legend values. Empty when valid. */
export function checkSprite(name: string, d: SpriteDef): string[] {
  const out: string[] = [];
  if (d.rows.length !== d.h) out.push(`${name}: ${d.rows.length} rows, expected ${d.h}`);
  d.rows.forEach((r, y) => {
    if (r.length !== d.w) out.push(`${name}: row ${y} is ${r.length} wide, expected ${d.w}`);
    for (const c of r) if (c !== "." && !(c in d.legend)) out.push(`${name}: row ${y} uses '${c}' which is not in the legend`);
  });
  for (const [c, k] of Object.entries(d.legend)) if (!isPaletteKey(k)) out.push(`${name}: legend '${c}' → '${k}' is not a palette key`);
  return out;
}

/** Palette key at a pixel, or null for transparent. */
export function pixelAt(d: SpriteDef, x: number, y: number): PaletteKey | null {
  const c = d.rows[y]?.[x];
  if (!c || c === "." || c === " ") return null;
  return d.legend[c] ?? null;
}

/** Mirror horizontally (overworld kith walking left/right). */
export function flipX(d: SpriteDef): SpriteDef {
  return { ...d, rows: d.rows.map((r) => [...r].reverse().join("")) };
}

type Canvasish = HTMLCanvasElement | OffscreenCanvas;
const cache = new WeakMap<SpriteDef, Map<string, Canvasish>>();

function makeCanvas(w: number, h: number): Canvasish | null {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  if (typeof document !== "undefined") {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }
  return null;
}

/** Rasterised sprite at 1×, cached per remap. Returns null outside a browser. */
export function spriteCanvas(d: SpriteDef, remap?: Remap, remapId = ""): Canvasish | null {
  let m = cache.get(d);
  if (!m) cache.set(d, (m = new Map()));
  const hit = m.get(remapId);
  if (hit) return hit;
  const c = makeCanvas(d.w, d.h);
  if (!c) return null;
  const g = c.getContext("2d") as CanvasRenderingContext2D | null;
  if (!g) return null;
  for (let y = 0; y < d.h; y++) {
    for (let x = 0; x < d.w; x++) {
      const k = pixelAt(d, x, y);
      if (!k) continue;
      g.fillStyle = PALETTE[applyRemap(k, remap)];
      g.fillRect(x, y, 1, 1);
    }
  }
  m.set(remapId, c);
  return c;
}

/** A data: URL of a sprite at an integer scale, for DOM <img> use (party cards, slots). */
const urlCache = new Map<string, string>();
export function spriteDataUrl(d: SpriteDef, scale = 1, remap?: Remap, remapId = "", key?: string): string {
  const id = key ? `${key}|${scale}|${remapId}` : "";
  if (id && urlCache.has(id)) return urlCache.get(id)!;
  if (typeof document === "undefined") return "";
  const c = document.createElement("canvas");
  c.width = d.w * scale;
  c.height = d.h * scale;
  const g = c.getContext("2d");
  if (!g) return "";
  for (let y = 0; y < d.h; y++)
    for (let x = 0; x < d.w; x++) {
      const k = pixelAt(d, x, y);
      if (!k) continue;
      g.fillStyle = PALETTE[applyRemap(k, remap)];
      g.fillRect(x * scale, y * scale, scale, scale);
    }
  const url = c.toDataURL();
  if (id) urlCache.set(id, url);
  return url;
}
