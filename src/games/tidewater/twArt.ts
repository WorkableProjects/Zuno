/**
 * Tidewater "Flat Ink" art kit. Every picture in the game is drawn here, in code, so the style stays
 * identical everywhere. Rules (see docs/tidewater/ART_STYLE.md):
 *   1. Flat fills from the palette. Gradients only for sky and water (two stops, vertical).
 *   2. One ink outline colour (INK), stroke width = size / 22, round joins and caps.
 *   3. One belly/highlight tone and one fin tone per subject. No textures, no noise.
 *   4. Soft rounded silhouettes built from ellipses and quadratic curves.
 *   5. A single white specular dot on eyes and shiny things.
 */
import type { FishShape, PetDef, Rarity, Species, Weather } from "./twData";

export const INK = "#14202e";
export const PAPER = "#fbf6ea";
export const RARITY_COLOR: Record<Rarity, string> = {
  common: "#9aa6b2",
  uncommon: "#4fc38a",
  rare: "#3d8bfd",
  epic: "#a45cff",
  legendary: "#f2a93b",
  mythic: "#ff4f8b",
};

type Ctx = CanvasRenderingContext2D;

function outline(ctx: Ctx, size: number) {
  ctx.lineWidth = Math.max(1.2, size / 22);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
}
function fillStroke(ctx: Ctx, fill: string) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();
}
function eye(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + r * 0.15, y, r * 0.55, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + r * 0.35, y - r * 0.3, r * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = "#fff";
  ctx.fill();
}

/**
 * Draws a fish facing right, centred on (x, y), `size` pixels long. `wiggle` (radians) bends the tail.
 */
export function drawFish(ctx: Ctx, shape: FishShape, colors: [string, string, string], x: number, y: number, size: number, wiggle = 0) {
  const [body, belly, fin] = colors;
  const L = size;
  ctx.save();
  ctx.translate(x, y);
  outline(ctx, size);
  const tail = (tx: number, h: number) => {
    ctx.save();
    ctx.translate(tx, 0);
    ctx.rotate(wiggle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-h * 0.5, -h * 0.2, -h * 0.9, -h * 0.75);
    ctx.quadraticCurveTo(-h * 0.6, 0, -h * 0.9, h * 0.75);
    ctx.quadraticCurveTo(-h * 0.5, h * 0.2, 0, 0);
    fillStroke(ctx, fin);
    ctx.restore();
  };
  const bellyBand = (rx: number, ry: number, cx = 0) => {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(cx, ry * 0.75, rx * 1.1, ry * 0.7, 0, 0, Math.PI * 2);
    ctx.fillStyle = belly;
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(cx, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  };
  const topFin = (cx: number, w: number, h: number) => {
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, 0);
    ctx.quadraticCurveTo(cx - w * 0.1, -h * 1.3, cx + w / 2, 0);
    fillStroke(ctx, fin);
  };

  switch (shape) {
    case "round":
    case "koi": {
      const rx = L * 0.36, ry = L * 0.25;
      tail(-rx * 0.85, L * 0.32);
      ctx.save(); ctx.translate(0, -ry * 0.85); topFin(-rx * 0.1, rx * 1.1, ry * 0.6); ctx.restore();
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); fillStroke(ctx, body);
      bellyBand(rx, ry);
      if (shape === "koi") {
        ctx.fillStyle = fin;
        for (const [px, py, pr] of [[-rx * 0.3, -ry * 0.3, ry * 0.4], [rx * 0.25, -ry * 0.1, ry * 0.32]] as const) {
          ctx.beginPath(); ctx.ellipse(px, py, pr * 1.3, pr, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(rx * 0.95, ry * 0.2); ctx.quadraticCurveTo(rx * 1.2, ry * 0.6, rx * 1.05, ry * 0.9); ctx.stroke();
      }
      eye(ctx, rx * 0.55, -ry * 0.2, L * 0.055);
      break;
    }
    case "long": {
      const rx = L * 0.42, ry = L * 0.15;
      tail(-rx * 0.9, L * 0.24);
      ctx.save(); ctx.translate(0, -ry * 0.85); topFin(-rx * 0.15, rx * 0.7, ry * 0.9); ctx.restore();
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); fillStroke(ctx, body);
      bellyBand(rx, ry);
      ctx.beginPath(); ctx.moveTo(rx * 0.45, -ry * 0.7); ctx.quadraticCurveTo(rx * 0.35, 0, rx * 0.45, ry * 0.7); ctx.stroke();
      eye(ctx, rx * 0.7, -ry * 0.2, L * 0.04);
      break;
    }
    case "flat": {
      const rx = L * 0.3, ry = L * 0.34;
      tail(-rx * 0.85, L * 0.26);
      ctx.beginPath(); ctx.moveTo(-rx * 0.2, -ry * 0.8); ctx.quadraticCurveTo(rx * 0.1, -ry * 1.5, rx * 0.4, -ry * 0.75); fillStroke(ctx, fin);
      ctx.beginPath(); ctx.moveTo(-rx * 0.2, ry * 0.8); ctx.quadraticCurveTo(rx * 0.1, ry * 1.5, rx * 0.4, ry * 0.75); fillStroke(ctx, fin);
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); fillStroke(ctx, body);
      bellyBand(rx, ry);
      eye(ctx, rx * 0.5, -ry * 0.25, L * 0.05);
      break;
    }
    case "eel": {
      ctx.beginPath();
      const seg = 8;
      ctx.moveTo(L * 0.45, 0);
      for (let i = 1; i <= seg; i++) {
        const px = L * 0.45 - (L * 0.9 * i) / seg;
        ctx.lineTo(px, Math.sin(i * 0.9 + wiggle * 6) * L * 0.05);
      }
      ctx.lineWidth = L * 0.16;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = L * 0.16 - Math.max(1.2, size / 22) * 2;
      ctx.strokeStyle = body;
      ctx.stroke();
      ctx.lineWidth = L * 0.035;
      ctx.strokeStyle = belly;
      ctx.translate(0, L * 0.03);
      ctx.stroke();
      ctx.translate(0, -L * 0.03);
      outline(ctx, size);
      ctx.beginPath(); ctx.ellipse(L * 0.43, 0, L * 0.09, L * 0.075, 0, 0, Math.PI * 2); fillStroke(ctx, body);
      eye(ctx, L * 0.46, -L * 0.02, L * 0.03);
      ctx.beginPath(); ctx.arc(L * 0.3, -L * 0.07, L * 0.03, 0, Math.PI * 2); ctx.fillStyle = fin; ctx.fill();
      break;
    }
    case "puffer": {
      const r = L * 0.3;
      tail(-r * 0.9, L * 0.2);
      ctx.fillStyle = fin;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.15) * r, Math.sin(a - 0.15) * r);
        ctx.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3);
        ctx.lineTo(Math.cos(a + 0.15) * r, Math.sin(a + 0.15) * r);
        fillStroke(ctx, fin);
      }
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); fillStroke(ctx, body);
      bellyBand(r, r);
      eye(ctx, r * 0.45, -r * 0.25, L * 0.07);
      break;
    }
    case "shark": {
      const rx = L * 0.45, ry = L * 0.15;
      tail(-rx * 0.85, L * 0.3);
      ctx.beginPath(); ctx.moveTo(-rx * 0.2, -ry * 0.8); ctx.lineTo(rx * 0.05, -ry * 2.2); ctx.quadraticCurveTo(rx * 0.15, -ry, rx * 0.25, -ry * 0.7); fillStroke(ctx, fin);
      ctx.beginPath(); ctx.moveTo(rx * 0.1, ry * 0.5); ctx.lineTo(-rx * 0.1, ry * 1.8); ctx.lineTo(rx * 0.3, ry * 0.6); fillStroke(ctx, fin);
      ctx.beginPath();
      ctx.moveTo(-rx, 0);
      ctx.quadraticCurveTo(-rx * 0.2, -ry * 1.3, rx * 0.7, -ry * 0.6);
      ctx.quadraticCurveTo(rx * 1.15, -ry * 0.1, rx, ry * 0.3);
      ctx.quadraticCurveTo(0, ry * 1.4, -rx, 0);
      fillStroke(ctx, body);
      ctx.save(); ctx.clip();
      ctx.beginPath(); ctx.ellipse(0, ry * 1.0, rx * 1.2, ry * 0.75, 0, 0, Math.PI * 2); ctx.fillStyle = belly; ctx.fill();
      ctx.restore();
      ctx.beginPath(); ctx.moveTo(-rx, 0); ctx.quadraticCurveTo(-rx * 0.2, -ry * 1.3, rx * 0.7, -ry * 0.6); ctx.quadraticCurveTo(rx * 1.15, -ry * 0.1, rx, ry * 0.3); ctx.quadraticCurveTo(0, ry * 1.4, -rx, 0); ctx.stroke();
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(rx * (0.35 + i * 0.07), -ry * 0.2); ctx.lineTo(rx * (0.33 + i * 0.07), ry * 0.4); ctx.stroke(); }
      eye(ctx, rx * 0.72, -ry * 0.15, L * 0.03);
      break;
    }
    case "ray": {
      const w = L * 0.5, h = L * 0.32;
      ctx.beginPath(); ctx.moveTo(-w * 0.3, 0); ctx.quadraticCurveTo(-w * 0.9, wiggle * 10, -w * 1.3, wiggle * 20); ctx.lineWidth = L * 0.03; ctx.stroke(); outline(ctx, size);
      ctx.beginPath();
      ctx.moveTo(w * 0.6, 0);
      ctx.quadraticCurveTo(w * 0.2, -h * 0.4, -w * 0.1, -h * (1 + wiggle * 2));
      ctx.quadraticCurveTo(-w * 0.15, -h * 0.2, -w * 0.4, 0);
      ctx.quadraticCurveTo(-w * 0.15, h * 0.2, -w * 0.1, h * (1 - wiggle * 2));
      ctx.quadraticCurveTo(w * 0.2, h * 0.4, w * 0.6, 0);
      fillStroke(ctx, body);
      ctx.beginPath(); ctx.ellipse(w * 0.1, 0, w * 0.35, h * 0.25, 0, 0, Math.PI * 2); ctx.fillStyle = belly; ctx.fill(); ctx.stroke();
      eye(ctx, w * 0.35, -h * 0.12, L * 0.03);
      eye(ctx, w * 0.35, h * 0.12, L * 0.03);
      break;
    }
    case "squid": {
      const rx = L * 0.28, ry = L * 0.16;
      ctx.strokeStyle = INK;
      for (let i = 0; i < 5; i++) {
        const oy = (i - 2) * ry * 0.35;
        ctx.beginPath();
        ctx.moveTo(-rx * 0.4, oy);
        ctx.quadraticCurveTo(-rx * 1.2, oy + Math.sin(wiggle * 8 + i) * ry, -rx * 1.9, oy * 1.6);
        ctx.lineWidth = L * 0.06; ctx.strokeStyle = INK; ctx.stroke();
        ctx.lineWidth = L * 0.06 - Math.max(1.2, size / 22) * 2; ctx.strokeStyle = fin; ctx.stroke();
      }
      outline(ctx, size);
      ctx.beginPath();
      ctx.moveTo(-rx * 0.5, -ry);
      ctx.quadraticCurveTo(rx * 1.4, -ry * 1.2, rx * 1.4, 0);
      ctx.quadraticCurveTo(rx * 1.4, ry * 1.2, -rx * 0.5, ry);
      ctx.quadraticCurveTo(-rx * 0.8, 0, -rx * 0.5, -ry);
      fillStroke(ctx, body);
      ctx.beginPath(); ctx.ellipse(rx * 0.5, ry * 0.4, rx * 0.6, ry * 0.3, 0, 0, Math.PI * 2); ctx.fillStyle = belly; ctx.fill();
      eye(ctx, -rx * 0.1, -ry * 0.1, L * 0.055);
      break;
    }
    case "angler": {
      const r = L * 0.3;
      tail(-r * 0.9, L * 0.24);
      ctx.beginPath(); ctx.moveTo(r * 0.1, -r * 0.9); ctx.quadraticCurveTo(r * 0.6, -r * 2, r * 1.3, -r * 1.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(r * 1.3, -r * 1.2, L * 0.07, 0, Math.PI * 2); ctx.fillStyle = fin; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(r * 1.28, -r * 1.25, L * 0.02, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.05, r, 0, 0, Math.PI * 2); fillStroke(ctx, body);
      bellyBand(r * 1.05, r);
      ctx.beginPath(); ctx.moveTo(r * 0.3, r * 0.35); ctx.quadraticCurveTo(r * 0.8, r * 0.1, r * 1.0, r * 0.2); ctx.stroke();
      ctx.fillStyle = "#fff";
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(r * (0.4 + i * 0.15), r * 0.3); ctx.lineTo(r * (0.45 + i * 0.15), r * 0.12); ctx.lineTo(r * (0.5 + i * 0.15), r * 0.28); ctx.fill(); }
      eye(ctx, r * 0.45, -r * 0.35, L * 0.05);
      break;
    }
  }
  ctx.restore();
}

export const drawSpecies = (ctx: Ctx, sp: Species, x: number, y: number, size: number, wiggle = 0) => drawFish(ctx, sp.shape, sp.colors, x, y, size, wiggle);

/** Pets: a round body with ears/fins chosen by kind. Faces right. */
/** Variant paint: golden is gold leaf, rainbow cycles hue, shiny keeps colours and adds sparkles. */
export function variantColors(pet: PetDef, variant: string, t: number): [string, string] {
  if (variant === "golden") return ["#f2c14e", "#fff1b8"];
  if (variant === "rainbow") {
    const h = Math.round((t * 40) % 360);
    return [`hsl(${h} 80% 62%)`, `hsl(${(h + 40) % 360} 90% 86%)`];
  }
  return pet.colors;
}

export function drawPet(ctx: Ctx, pet: PetDef, x: number, y: number, size: number, bob = 0, variant = "normal", huge = false) {
  const [c1, c2] = variantColors(pet, variant, bob);
  const r = size * 0.32;
  ctx.save();
  ctx.translate(x, y + Math.sin(bob) * size * 0.03);
  outline(ctx, size);
  const k = pet.kind;
  // ears / crests behind the body
  if (k === "cat") {
    for (const sx of [-0.55, 0.25]) { ctx.beginPath(); ctx.moveTo(r * sx, -r * 0.7); ctx.lineTo(r * (sx + 0.15), -r * 1.35); ctx.lineTo(r * (sx + 0.45), -r * 0.8); fillStroke(ctx, c1); }
  }
  if (k === "dragon" || k === "phoenix") {
    ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.2); ctx.quadraticCurveTo(-r * 1.6, -r * 1.4, -r * 0.1, -r * 0.6); fillStroke(ctx, c2);
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(r * (-0.3 + i * 0.3), -r * 0.85); ctx.lineTo(r * (-0.2 + i * 0.3), -r * 1.3); ctx.lineTo(r * (-0.05 + i * 0.3), -r * 0.9); fillStroke(ctx, k === "phoenix" ? c2 : c1); }
  }
  if (k === "axolotl") {
    for (const sy of [-0.6, -0.2, 0.2]) { ctx.beginPath(); ctx.ellipse(-r * 0.2, r * sy - r * 0.4, r * 0.45, r * 0.12, -0.6 + sy, 0, Math.PI * 2); fillStroke(ctx, "#ff7aa8"); }
  }
  if (k === "jelly") {
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-r * 0.6 + i * r * 0.4, r * 0.3); ctx.quadraticCurveTo(-r * 0.7 + i * r * 0.4 + Math.sin(bob + i) * r * 0.2, r * 1.0, -r * 0.6 + i * r * 0.4, r * 1.5); ctx.stroke(); }
  }
  if (k === "gull") { ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.1, r * 0.9, r * 0.35, -0.4, 0, Math.PI * 2); fillStroke(ctx, "#c9d2dc"); }
  if (k === "turtle") {
    for (const [fx, fy] of [[-0.7, 0.7], [0.6, 0.75]]) { ctx.beginPath(); ctx.ellipse(r * fx, r * fy, r * 0.3, r * 0.15, 0.4, 0, Math.PI * 2); fillStroke(ctx, c1); }
    ctx.beginPath(); ctx.arc(r * 1.05, -r * 0.1, r * 0.38, 0, Math.PI * 2); fillStroke(ctx, c1);
  }
  if (k === "crab") {
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(r * 0.9 * sx, -r * 0.6, r * 0.32, 0, Math.PI * 2); fillStroke(ctx, c1); }
  }
  // body
  ctx.beginPath();
  if (k === "jelly") ctx.ellipse(0, 0, r * 1.05, r * 0.85, 0, Math.PI, 0);
  else if (k === "turtle") ctx.ellipse(0, 0, r * 1.05, r * 0.75, 0, 0, Math.PI * 2);
  else if (k === "seal" || k === "otter") ctx.ellipse(0, 0, r * 1.2, r * 0.8, 0, 0, Math.PI * 2);
  else ctx.arc(0, 0, r, 0, Math.PI * 2);
  if (k === "jelly") ctx.closePath();
  fillStroke(ctx, k === "turtle" ? "#7a5a3a" : c1);
  if (k === "turtle") {
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.6, r * 0.42, 0, 0, Math.PI * 2); ctx.fillStyle = c2; ctx.fill(); ctx.stroke();
  } else if (k !== "jelly") {
    ctx.save(); ctx.beginPath(); ctx.ellipse(r * 0.15, r * 0.35, r * 0.65, r * 0.5, 0, 0, Math.PI * 2); ctx.fillStyle = c2; ctx.fill(); ctx.restore();
  }
  // face
  const ex = k === "turtle" ? r * 1.15 : r * 0.45;
  const ey = k === "turtle" ? -r * 0.2 : -r * 0.2;
  eye(ctx, ex, ey, size * 0.05);
  if (k === "gull" || k === "penguin" || k === "phoenix") { ctx.beginPath(); ctx.moveTo(r * 0.85, -r * 0.05); ctx.lineTo(r * 1.35, r * 0.08); ctx.lineTo(r * 0.85, r * 0.22); fillStroke(ctx, "#f2b33d"); }
  else if (k !== "turtle" && k !== "jelly") { ctx.beginPath(); ctx.arc(r * 0.8, r * 0.1, size * 0.03, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill(); }
  if (k === "cat" || k === "otter" || k === "seal") {
    ctx.beginPath(); ctx.moveTo(r * 0.75, r * 0.2); ctx.lineTo(r * 1.3, r * 0.1); ctx.moveTo(r * 0.75, r * 0.28); ctx.lineTo(r * 1.3, r * 0.35); ctx.lineWidth = size / 50; ctx.stroke();
  }
  if (huge) {
    // a small paper crown: the huge mark
    const cy = -r * (pet.kind === "cat" ? 1.45 : 1.15);
    ctx.beginPath();
    ctx.moveTo(-r * 0.4, cy + r * 0.25); ctx.lineTo(-r * 0.4, cy - r * 0.1); ctx.lineTo(-r * 0.2, cy + r * 0.05); ctx.lineTo(0, cy - r * 0.25);
    ctx.lineTo(r * 0.2, cy + r * 0.05); ctx.lineTo(r * 0.4, cy - r * 0.1); ctx.lineTo(r * 0.4, cy + r * 0.25); ctx.closePath();
    ctx.lineWidth = Math.max(1.2, size / 22);
    fillStroke(ctx, "#f2c14e");
  }
  if (variant === "shiny" || variant === "rainbow") {
    // four-point sparkles in paper white with the ink outline
    for (const [sx, sy, ss] of [[-1.1, -1.0, 0.22], [1.15, -0.9, 0.16], [-0.9, 0.9, 0.13]] as const) {
      const k = ss * r * (0.8 + 0.2 * Math.sin(bob * 2 + sx * 3));
      ctx.beginPath();
      ctx.moveTo(r * sx, r * sy - k); ctx.lineTo(r * sx + k * 0.3, r * sy - k * 0.3); ctx.lineTo(r * sx + k, r * sy); ctx.lineTo(r * sx + k * 0.3, r * sy + k * 0.3);
      ctx.lineTo(r * sx, r * sy + k); ctx.lineTo(r * sx - k * 0.3, r * sy + k * 0.3); ctx.lineTo(r * sx - k, r * sy); ctx.lineTo(r * sx - k * 0.3, r * sy - k * 0.3); ctx.closePath();
      ctx.lineWidth = Math.max(1, size / 40);
      fillStroke(ctx, "#fff8dc");
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Scene pieces

export interface SceneLook {
  sky: [string, string];
  water: [string, string];
  weather: Weather;
  /** 0..1 darkness for night */
  night: number;
  season?: "spring" | "summer" | "autumn" | "winter";
  /** zone id: the Sunken Archive gets a dim variant with ruins */
  biome?: string;
}

export function skyLight(minute: number): number {
  const h = minute / 60;
  if (h >= 7 && h <= 18) return 0;
  if (h > 18 && h < 21) return (h - 18) / 3;
  if (h > 4 && h < 7) return 1 - (h - 4) / 3;
  return 1;
}

function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (p: number, sh: number) => (p >> sh) & 255;
  const m = (sh: number) => Math.round(ch(pa, sh) + (ch(pb, sh) - ch(pa, sh)) * t);
  return `rgb(${m(16)},${m(8)},${m(0)})`;
}

/** Sky, sun or moon, distant hills, water and weather. `t` is seconds for animation. */
export function drawScene(ctx: Ctx, w: number, h: number, look: SceneLook, t: number, horizon = 0.42) {
  const hy = h * horizon;
  const night = look.night;
  const sky = ctx.createLinearGradient(0, 0, 0, hy);
  sky.addColorStop(0, mix(look.sky[0], "#0d1433", night * 0.85));
  sky.addColorStop(1, mix(look.sky[1], "#2a2a55", night * 0.8));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, hy + 1);
  // stars
  if (night > 0.3) {
    ctx.fillStyle = `rgba(255,255,255,${(night - 0.3) * 1.2})`;
    for (let i = 0; i < 40; i++) {
      const sx = (i * 977) % w, sy = (i * 431) % (hy * 0.9);
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
  if (look.weather === "aurora") {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(0, hy * (0.25 + i * 0.12));
      for (let x = 0; x <= w; x += 20) ctx.lineTo(x, hy * (0.25 + i * 0.12) + Math.sin(x / 90 + t * 0.4 + i) * 14);
      ctx.lineWidth = 16 - i * 4;
      ctx.strokeStyle = ["rgba(89,242,194,.35)", "rgba(176,123,255,.3)", "rgba(127,245,255,.25)"][i];
      ctx.stroke();
    }
  }
  // sun / moon
  ctx.save();
  outline(ctx, 60);
  const bodyX = w * 0.78, bodyY = hy * (0.3 + night * 0.1);
  ctx.beginPath();
  ctx.arc(bodyX, bodyY, Math.min(w, h) * 0.05, 0, Math.PI * 2);
  ctx.fillStyle = night > 0.5 ? "#f4f1de" : "#ffd56b";
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // hills
  ctx.save();
  outline(ctx, 60);
  ctx.beginPath();
  ctx.moveTo(0, hy);
  for (let x = 0; x <= w; x += w / 8) ctx.quadraticCurveTo(x + w / 16, hy - h * 0.07 - ((x * 7) % 23), x + w / 8, hy);
  ctx.lineTo(w, hy);
  ctx.closePath();
  ctx.fillStyle = mix(mix(look.water[1], "#2f5a3a", 0.5), "#0a0f22", night * 0.7);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // water
  const wat = ctx.createLinearGradient(0, hy, 0, h);
  wat.addColorStop(0, mix(look.water[0], "#0b1530", night * 0.6));
  wat.addColorStop(1, mix(look.water[1], "#03060f", night * 0.6));
  ctx.fillStyle = wat;
  ctx.fillRect(0, hy, w, h - hy);
  ctx.beginPath();
  ctx.moveTo(0, hy);
  ctx.lineTo(w, hy);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // ripples
  ctx.strokeStyle = "rgba(255,255,255,.22)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const ry = hy + ((i * 53) % (h - hy));
    const rx = ((i * 211 + t * 18 * (1 + (i % 3))) % (w + 80)) - 40;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + 26 + (i % 4) * 8, ry);
    ctx.stroke();
  }
  if (look.biome === "archive") drawArchiveRuins(ctx, w, h, hy);
  drawWeather(ctx, w, h, hy, look, t);
}

/** Sunken Archive: dim the whole view and add broken columns and arches on the horizon and in the water. */
function drawArchiveRuins(ctx: Ctx, w: number, h: number, hy: number) {
  ctx.save();
  ctx.fillStyle = "rgba(6,14,22,.38)";
  ctx.fillRect(0, 0, w, h);
  const col = "#0e1824";
  ctx.fillStyle = col;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  const u = Math.min(w, h) / 100;
  // far ruins on the horizon: columns of uneven height with a broken arch between two of them
  const xs = [0.08, 0.17, 0.3, 0.44, 0.62, 0.74, 0.9];
  xs.forEach((fx, i) => {
    const x = fx * w, cw = 5 * u, ch = (8 + ((i * 7) % 11)) * u;
    ctx.fillRect(x - cw / 2, hy - ch, cw, ch + 2);
    ctx.fillRect(x - cw * 0.75, hy - ch - 1.5 * u, cw * 1.5, 1.5 * u);
  });
  ctx.beginPath();
  ctx.moveTo(w * 0.3 + 2.5 * u, hy - 9 * u);
  ctx.quadraticCurveTo(w * 0.37, hy - 22 * u, w * 0.44 - 2.5 * u, hy - 12 * u);
  ctx.lineWidth = 3 * u;
  ctx.strokeStyle = col;
  ctx.stroke();
  // submerged stacks: wide dark blocks under the surface, fading with depth
  for (let i = 0; i < 6; i++) {
    const x = ((i * 0.19 + 0.05) % 1) * w, bw = (9 + (i % 3) * 4) * u, bh = (10 + ((i * 5) % 9)) * u, y = h - bh;
    ctx.fillStyle = `rgba(8,18,28,${0.35 + (i % 3) * 0.1})`;
    ctx.fillRect(x, y, bw, bh);
    ctx.fillRect(x - u, y - 1.2 * u, bw + 2 * u, 1.2 * u);
  }
  ctx.restore();
}

function reducedMotion(): boolean {
  try {
    return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/** Rain streaks, storm darkening and lightning, snow (also light snowfall in winter) and fog. Static when motion is reduced. */
export function drawWeather(ctx: Ctx, w: number, h: number, hy: number, look: SceneLook, tIn: number) {
  const still = reducedMotion();
  const t = still ? 0 : tIn;
  const wx = look.weather;
  if (wx === "storm") {
    ctx.fillStyle = "rgba(10,16,34,.38)";
    ctx.fillRect(0, 0, w, h);
  } else if (wx === "rain") {
    ctx.fillStyle = "rgba(40,55,80,.14)";
    ctx.fillRect(0, 0, w, h);
  }
  if (wx === "rain" || wx === "storm") {
    ctx.strokeStyle = "rgba(220,235,255,.5)";
    ctx.lineWidth = 1.5;
    const n = wx === "storm" ? 120 : 60;
    for (let i = 0; i < n; i++) {
      const x = (i * 137 + t * 300) % w;
      const y = (i * 89 + t * 700) % h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 12);
      ctx.stroke();
    }
    // occasional lightning flash (never when motion is reduced)
    if (wx === "storm" && !still) {
      const ph = tIn % 7;
      if (ph < 0.12) {
        ctx.fillStyle = `rgba(255,255,255,${0.55 * (1 - ph / 0.12)})`;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "rgba(255,250,200,.9)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        let bx = w * (0.25 + ((Math.floor(tIn / 7) * 0.37) % 0.5)), by = 0;
        ctx.moveTo(bx, by);
        while (by < hy) {
          bx += ((by * 13) % 17) - 8;
          by += hy / 6;
          ctx.lineTo(bx, by);
        }
        ctx.stroke();
      }
    }
  }
  const winterFlurry = look.season === "winter" && (wx === "clear" || wx === "aurora");
  if (wx === "snow" || winterFlurry) {
    ctx.fillStyle = "rgba(255,255,255,.85)";
    const n = wx === "snow" ? 70 : 28;
    for (let i = 0; i < n; i++) {
      const x = (i * 151 + Math.sin(t + i) * 20 + w) % w;
      const y = (i * 97 + t * 40) % h;
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (wx === "fog") {
    const fog = ctx.createLinearGradient(0, hy - h * 0.2, 0, h);
    fog.addColorStop(0, "rgba(235,240,245,.05)");
    fog.addColorStop(0.35, "rgba(235,240,245,.42)");
    fog.addColorStop(1, "rgba(235,240,245,.22)");
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(235,240,245,.22)";
    for (let i = 0; i < 4; i++) ctx.fillRect(0, hy - 30 + i * 40 + Math.sin(t * 0.3 + i) * 8, w, 26);
  }
}

/** Little trim bands near the rod handle, one more per mastery tier. `x0,y0`->`x1,y1` is the rod's start and end, bow is the quadratic control point. */
export function drawRodTrim(ctx: Ctx, tier: number, trim: string, pt: (u: number) => { x: number; y: number }, width: number) {
  if (tier <= 0 || !trim) return;
  ctx.save();
  ctx.lineCap = "butt";
  for (let i = 0; i < tier; i++) {
    const u = 0.12 + i * 0.07;
    const a = pt(u), b = pt(u + 0.03);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineWidth = width * 1.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = width;
    ctx.strokeStyle = trim;
    ctx.stroke();
  }
  ctx.restore();
}

/** Rod icon with a mastery trim (tier 0 draws no trim). Mirrors RodIcon. */
export function drawRodIcon(ctx: Ctx, w: number, h: number, color: string, glow: string | undefined, tier: number, trim: string) {
  ctx.lineCap = "round";
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = 10;
  }
  const P0 = { x: w * 0.15, y: h * 0.85 }, P1 = { x: w * 0.45, y: h * 0.35 }, P2 = { x: w * 0.88, y: h * 0.12 };
  ctx.beginPath();
  ctx.moveTo(P0.x, P0.y);
  ctx.quadraticCurveTo(P1.x, P1.y, P2.x, P2.y);
  ctx.lineWidth = w / 9;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.lineWidth = w / 16;
  ctx.strokeStyle = color;
  ctx.stroke();
  drawRodTrim(ctx, tier, trim, (u) => ({ x: (1 - u) * (1 - u) * P0.x + 2 * (1 - u) * u * P1.x + u * u * P2.x, y: (1 - u) * (1 - u) * P0.y + 2 * (1 - u) * u * P1.y + u * u * P2.y }), w / 14);
  ctx.beginPath();
  ctx.arc(w * 0.27, h * 0.68, w * 0.1, 0, Math.PI * 2);
  ctx.fillStyle = "#c8d2e0";
  ctx.lineWidth = w / 26;
  ctx.strokeStyle = INK;
  ctx.fill();
  ctx.stroke();
}

/** The dock and the angler, bottom-left, holding a rod. Returns the rod tip. */
export function drawAngler(ctx: Ctx, w: number, h: number, rodColor: string, bend: number, hat: string | null, coat: string | null, horizon = 0.42, trimTier = 0, trim = ""): { x: number; y: number } {
  const s = Math.min(w, h) / 420;
  const hy = h * horizon;
  ctx.save();
  outline(ctx, 60 * s);
  // dock
  ctx.beginPath();
  ctx.rect(-10, hy + 40 * s, w * 0.26, 18 * s);
  ctx.fillStyle = "#a27a4b";
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.rect(w * 0.04 + i * w * 0.08, hy + 58 * s, 10 * s, h);
    ctx.fillStyle = "#7a5a3a";
    ctx.fill();
    ctx.stroke();
  }
  const bx = w * 0.13, by = hy + 40 * s;
  // body
  ctx.beginPath();
  ctx.roundRect(bx - 16 * s, by - 62 * s, 32 * s, 46 * s, 12 * s);
  ctx.fillStyle = coat ?? "#e0533d";
  ctx.fill();
  ctx.stroke();
  // legs
  ctx.beginPath();
  ctx.roundRect(bx - 13 * s, by - 20 * s, 11 * s, 20 * s, 4 * s);
  ctx.roundRect(bx + 2 * s, by - 20 * s, 11 * s, 20 * s, 4 * s);
  ctx.fillStyle = "#2f4b6e";
  ctx.fill();
  ctx.stroke();
  // head
  ctx.beginPath();
  ctx.arc(bx, by - 76 * s, 15 * s, 0, Math.PI * 2);
  ctx.fillStyle = "#f2c9a0";
  ctx.fill();
  ctx.stroke();
  eye(ctx, bx + 6 * s, by - 78 * s, 3 * s);
  // hat
  ctx.beginPath();
  ctx.ellipse(bx, by - 88 * s, 22 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = hat ?? "#e8c86a";
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(bx - 12 * s, by - 104 * s, 24 * s, 16 * s, 6 * s);
  ctx.fill();
  ctx.stroke();
  // rod
  const hx = bx + 16 * s, hyy = by - 44 * s;
  const tipX = hx + 120 * s, tipY = hyy - 90 * s + bend * 60 * s;
  ctx.beginPath();
  ctx.moveTo(hx, hyy);
  ctx.quadraticCurveTo(hx + 70 * s, hyy - 80 * s, tipX, tipY);
  ctx.lineWidth = 7 * s;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 4 * s;
  ctx.strokeStyle = rodColor;
  ctx.stroke();
  drawRodTrim(ctx, trimTier, trim, (u) => ({ x: (1 - u) * (1 - u) * hx + 2 * (1 - u) * u * (hx + 70 * s) + u * u * tipX, y: (1 - u) * (1 - u) * hyy + 2 * (1 - u) * u * (hyy - 80 * s) + u * u * tipY }), 3 * s);
  // reel
  outline(ctx, 60 * s);
  ctx.beginPath();
  ctx.arc(hx + 10 * s, hyy - 6 * s, 6 * s, 0, Math.PI * 2);
  ctx.fillStyle = "#c8d2e0";
  ctx.fill();
  ctx.stroke();
  // arm
  ctx.beginPath();
  ctx.moveTo(bx + 4 * s, by - 50 * s);
  ctx.lineTo(hx, hyy);
  ctx.lineWidth = 8 * s;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 5 * s;
  ctx.strokeStyle = coat ?? "#e0533d";
  ctx.stroke();
  ctx.restore();
  return { x: tipX, y: tipY };
}

export function drawBobber(ctx: Ctx, x: number, y: number, r: number, dip: number) {
  ctx.save();
  outline(ctx, r * 8);
  ctx.translate(x, y + dip);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#e0533d";
  ctx.fillRect(-r, -r, r * 2, r);
  ctx.restore();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(0, -r * 1.8);
  ctx.stroke();
  ctx.restore();
}

/**
 * A fish with its modifier: the same Flat Ink fish, then the modifier's colour laid over the fills
 * (outline kept), Digitized drawn on a coarse pixel grid, and Godlike given a ring of short rays.
 */
export function drawModFish(ctx: Ctx, sp: Species, x: number, y: number, size: number, wiggle: number, mod?: { id: string; color: string }) {
  if (!mod) return drawSpecies(ctx, sp, x, y, size, wiggle);
  if (typeof document === "undefined") return drawSpecies(ctx, sp, x, y, size, wiggle);
  const pad = size * 0.4;
  const w = Math.ceil(size + pad * 2), h = Math.ceil(size * 0.9 + pad * 2);
  const off = document.createElement("canvas");
  const dpr = mod.id === "digitized" ? 0.18 : 2;
  off.width = Math.max(1, Math.round(w * dpr));
  off.height = Math.max(1, Math.round(h * dpr));
  const o = off.getContext("2d");
  if (!o) return drawSpecies(ctx, sp, x, y, size, wiggle);
  o.scale(dpr, dpr);
  if (mod.id === "godlike") {
    o.save();
    o.translate(w / 2, h / 2);
    o.strokeStyle = "#f2c14e";
    o.lineWidth = Math.max(1.5, size / 30);
    o.lineCap = "round";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      o.beginPath();
      o.moveTo(Math.cos(a) * size * 0.5, Math.sin(a) * size * 0.4);
      o.lineTo(Math.cos(a) * size * 0.62, Math.sin(a) * size * 0.5);
      o.stroke();
    }
    o.restore();
  }
  drawSpecies(o, sp, w / 2, h / 2, size, wiggle);
  // tint the fills, then put the ink outline back on top by redrawing in multiply
  o.globalCompositeOperation = "source-atop";
  o.globalAlpha = mod.id === "silver" ? 0.5 : mod.id === "godlike" ? 0.55 : 0.48;
  o.fillStyle = mod.color;
  o.fillRect(0, 0, w, h);
  o.globalAlpha = 1;
  o.globalCompositeOperation = "multiply";
  o.globalAlpha = 0.35;
  drawSpecies(o, sp, w / 2, h / 2, size, wiggle);
  o.globalAlpha = 1;
  o.globalCompositeOperation = "source-over";
  if (mod.id === "radioactive" || mod.id === "diamond") {
    o.fillStyle = mod.id === "radioactive" ? "#eaffb0" : "#ffffff";
    for (const [px, py, pr] of [[0.62, 0.38, 0.03], [0.4, 0.62, 0.022], [0.7, 0.6, 0.018]] as const) {
      o.beginPath();
      o.arc(w * px, h * py, size * pr, 0, Math.PI * 2);
      o.fill();
    }
  }
  ctx.save();
  ctx.imageSmoothingEnabled = mod.id !== "digitized";
  ctx.drawImage(off, x - w / 2, y - h / 2, w, h);
  ctx.restore();
}
