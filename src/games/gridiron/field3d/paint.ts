/** Lettering and logos for the turf, the walls and the big screens, all drawn in the browser from a team's own data. */
import { drawPicture, logoPicture, logosReady } from "../gmLogoImage";
import * as THREE from "three";
import antonUrl from "@fontsource/anton/files/anton-latin-400-normal.woff2?url";
import blockUrl from "@fontsource/graduate/files/graduate-latin-400-normal.woff2?url";
import slabUrl from "@fontsource/alfa-slab-one/files/alfa-slab-one-latin-400-normal.woff2?url";
import { crestColors, crestOf, type CrestRole } from "../gmCrests";
import type { LogoSpec } from "../gmTypes";
import { readable, type StadiumTeam } from "./look";

/** Same outlines as the crest in the menus, on a 24 x 24 grid. */
export const CRESTS: Record<LogoSpec["shape"], string> = {
  shield: "M12 2 L21 5 V12 C21 17 17 21 12 22 C7 21 3 17 3 12 V5 Z",
  circle: "M12 2 A10 10 0 1 1 11.99 2 Z",
  diamond: "M12 1.5 L22.5 12 L12 22.5 L1.5 12 Z",
  hex: "M12 2 L21 7 V17 L12 22 L3 17 V7 Z",
  star: "M12 1.8 L14.9 8.6 L22.2 9.2 L16.6 14 L18.3 21.2 L12 17.4 L5.7 21.2 L7.4 14 L1.8 9.2 L9.1 8.6 Z",
  bolt: "M4 3 H20 L16 12 L20 21 H4 L8 12 Z",
};

export const FONTS = { tall: '"Field Tall", "Arial Narrow", Impact, sans-serif', block: '"Field Block", "Arial Narrow", Arial, sans-serif', slab: '"Field Slab", Rockwell, Georgia, serif' } as const;
export type FontName = keyof typeof FONTS;

let fonts: Promise<void> | null = null;
/** Loads the lettering once. Resolves either way: without it the fallback faces are used. */
export function loadFonts(): Promise<void> {
  const get = (name: string, url: string) => new FontFace(name, `url(${url})`).load().then((f) => void document.fonts.add(f));
  fonts ??= Promise.allSettled([get("Field Tall", antonUrl), get("Field Block", blockUrl), get("Field Slab", slabUrl)]).then(() => undefined);
  // Logos that are pictures have to be ready before anybody paints with them.
  return fonts.then(logosReady).then(() => undefined);
}

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d", { willReadFrequently: true })!];
}

/** Draws a crest centred on x, y. */
export function drawCrest(g: CanvasRenderingContext2D, team: StadiumTeam, x: number, y: number, size: number) {
  const picture = logoPicture(team.logo.image);
  if (picture) return drawPicture(g, picture, x, y, size);
  const drawn = crestOf(team);
  if (drawn) {
    const ink = crestColors(team.colors, team.logo);
    g.save();
    g.translate(x - size / 2, y - size / 2);
    g.scale(size / 100, size / 100);
    g.lineJoin = "round";
    for (const s of drawn.steps) {
      const path = new Path2D(s.d);
      if (s.line) {
        g.strokeStyle = ink[s.line];
        g.lineWidth = s.width!;
        g.stroke(path);
      }
      g.fillStyle = ink[s.fill];
      g.fill(path);
    }
    g.restore();
    return;
  }
  const two = readable(team.colors[0], team.colors[1]);
  g.save();
  g.translate(x - size / 2, y - size / 2);
  g.scale(size / 24, size / 24);
  const path = new Path2D(CRESTS[team.logo.shape]);
  g.lineJoin = "round";
  g.lineWidth = 1.6;
  g.strokeStyle = two;
  g.fillStyle = team.colors[0];
  g.fill(path);
  g.stroke(path);
  g.fillStyle = two;
  glyph(g, team.logo.glyph);
  g.restore();
}
function glyph(g: CanvasRenderingContext2D, text: string) {
  g.font = `${text.length > 1 ? 8 : 11}px ${FONTS.slab}`;
  g.textAlign = "center";
  const m = g.measureText(text);
  g.fillText(text, 12, 12.2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
}

/** Fits a line of text in a box, squeezing it sideways only as much as needed. */
export function fitText(g: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number, font: FontName = "tall", spacing = 0) {
  g.save();
  g.font = `${h}px ${FONTS[font]}`;
  (g as unknown as { letterSpacing: string }).letterSpacing = `${spacing * h}px`;
  g.textAlign = "center";
  const m = g.measureText(text);
  const tall = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const k = h / Math.max(1, tall);
  g.translate(x, y);
  g.scale(Math.min(k, w / Math.max(1, m.width)), k);
  g.fillText(text, 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  g.restore();
}

const FAR = 1e10;
function pass(f: Float64Array, at: number, step: number, n: number, d: Float64Array, v: Int32Array, z: Float64Array) {
  let flat = true;
  for (let i = 0; i < n; i++) {
    d[i] = f[at + i * step];
    flat &&= d[i] === d[0];
  }
  // Empty and solid rows are already right.
  if (flat) return;
  let k = 0;
  v[0] = 0;
  z[0] = -FAR;
  z[1] = FAR;
  for (let q = 1; q < n; q++) {
    let s: number;
    do {
      const r = v[k];
      s = (d[q] - d[r] + q * q - r * r) / (2 * (q - r));
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = FAR;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    f[at + q * step] = d[v[k]] + (q - v[k]) ** 2;
  }
}

/**
 * Turns drawn shapes (their alpha) into distances to the edge, so the paint stays sharp however close the camera gets.
 * 0.5 is the edge, 1 is `spread` pixels inside.
 */
export function distances(c: HTMLCanvasElement, spread: number): Uint8Array {
  const { width: w, height: h } = c;
  const px = c.getContext("2d")!.getImageData(0, 0, w, h).data;
  const out = new Float64Array(w * h);
  const inn = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = px[i * 4 + 3] / 255;
    out[i] = a >= 1 ? 0 : a <= 0 ? FAR : Math.max(0, 0.5 - a) ** 2;
    inn[i] = a >= 1 ? FAR : a <= 0 ? 0 : Math.max(0, a - 0.5) ** 2;
  }
  const n = Math.max(w, h);
  const d = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  for (const f of [out, inn]) {
    for (let x = 0; x < w; x++) pass(f, x, w, h, d, v, z);
    for (let y = 0; y < h; y++) pass(f, y * w, 1, w, d, v, z);
  }
  const res = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) res[i] = Math.round(255 * Math.min(1, Math.max(0, 0.5 + (Math.sqrt(inn[i]) - Math.sqrt(out[i])) / (2 * spread))));
  return res;
}

/** Packs up to four of those into one texture. Row 0 is the top of the drawing. */
export function pack(layers: Uint8Array[], w: number, h: number, anisotropy: number): THREE.DataTexture {
  const data = new Uint8Array(w * h * 4);
  layers.forEach((l, n) => {
    for (let i = 0; i < w * h; i++) data[i * 4 + n] = l[i];
  });
  const t = new THREE.DataTexture(data, w, h);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

/**
 * The midfield crest as layers of distances. A generated crest is its outline and its letters. A drawn mark is its outline and
 * three nested layers: everything but the first colour, then only the light and dark, then only the dark.
 */
export function crestLayers(team: Pick<StadiumTeam, "name" | "logo">, size: number, spread: number): Uint8Array[] {
  const { logo } = team;
  const drawn = crestOf(team);
  if (drawn) {
    const layer = (roles: CrestRole[] | null) => {
      const [c, g] = canvas(size, size);
      // Outside the shape every layer is solid, so its edge is cut by the outline alone.
      if (roles) g.fillRect(0, 0, size, size);
      g.scale(size / 100, size / 100);
      g.lineJoin = "round";
      // The first step is the light keyline, which the turf paints around the outline itself.
      for (const s of drawn.steps.slice(1)) {
        const path = new Path2D(s.d);
        const as = (role: CrestRole) => void (g.globalCompositeOperation = !roles || roles.includes(role) ? "source-over" : "destination-out");
        if (s.line) {
          as(s.line);
          g.lineWidth = s.width!;
          g.stroke(path);
        }
        as(s.fill);
        g.fill(path);
        if (!roles) break;
      }
      return distances(c, spread);
    };
    return [layer(null), layer(["secondary", "light", "dark"]), layer(["light", "dark"]), layer(["dark"])];
  }
  const one = (draw: (g: CanvasRenderingContext2D) => void) => {
    const [c, g] = canvas(size, size);
    g.translate(size * 0.06, size * 0.06);
    g.scale((size * 0.88) / 24, (size * 0.88) / 24);
    draw(g);
    return distances(c, spread);
  };
  return [one((g) => g.fill(new Path2D(CRESTS[logo.shape]))), one((g) => glyph(g, logo.glyph))];
}
