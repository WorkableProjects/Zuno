import type { Fx, Part, Scene, Tally } from "./table";

/**
 * Draws a game's scene on one canvas: the picture it stands on, the cut-out parts over it, and a little weather. Runs in a worker
 * where there is one (stage.worker.ts), else on the page. At time 0, with nobody near, it draws exactly the still picture the page
 * has already put up, so the change from one to the other cannot be seen.
 */
export const VW = 1600, VH = 900;
/** A little closer than the drawing, so that nothing shows its edge when it moves. */
const ZOOM = 1.06;
const FOLLOW = 26;

/** A cutting: where it is in the sheet, and where it belongs in the scene. */
export interface Cut { sx: number; sy: number; sw: number; sh: number; x: number; y: number; w: number; h: number; part: number }
export interface Baked { cuts: Cut[]; sheet: boolean }
export type Pic = CanvasImageSource;
export interface Personal { /** How often this game was played, or how much there is to show. */ count: number; colors?: [string, string] }
export interface World {
  /** Seconds since the scene came on. */
  t: number;
  /** The pointer or the stick, -1 to 1 each way, already smoothed. */
  px: number;
  py: number;
  hour: number;
  light: boolean;
  /** Fewer things on a slow computer. */
  few: boolean;
  mine: Personal;
}

const TAU = Math.PI * 2, RAD = Math.PI / 180;
/** The same "random" numbers every time. */
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const mod = (a: number, b: number) => ((a % b) + b) % b;
const ease = (k: number) => { const x = Math.max(0, Math.min(1, k)); return x * x * (3 - 2 * x); };
/** A swing that starts where it rests. */
const swing = (t: number, T = 20, ph = 0) => Math.sin((t / T) * TAU + ph * TAU) - Math.sin(ph * TAU);
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function flickerAt(t: number): number {
  const k = mod(t, 7) / 7;
  return k > 0.18 && k < 0.19 ? 0.35 : k > 0.21 && k < 0.22 ? 0.2 : k > 0.58 && k < 0.61 ? 0.45 : k > 0.84 && k < 0.85 ? 0.6 : 1;
}
/** How far a card has turned: 1 is face on, 0 edge on. It turns for a second and rests until the next time. */
export function flipAt(t: number, every: number, ph: number): number {
  const k = mod(t - every * (0.35 + ph * 0.6), every);
  return t < every * (0.35 + ph * 0.6) || k > 1.1 ? 1 : Math.abs(Math.cos(ease(k / 1.1) * Math.PI));
}

/** The weather and the small life of a scene. Everything follows from the time alone. */
function drawFx(g: Ctx, f: Fx, w: World) {
  const t = w.t, few = w.few ? 0.4 : 1;
  const n = "n" in f ? Math.ceil(f.n * few) : 0;
  // It fades in: the still picture has none of it.
  const on = ease(t / 1.4);
  if (on <= 0) return;
  if (f.kind === "dust") {
    const [ax, ay, aw, ah] = f.area ?? [0, 0, VW, VH];
    for (let i = 0; i < n; i++) {
      const r = f.size[0] + hash(i) * (f.size[1] - f.size[0]), sp = f.speed * (0.4 + hash(i + 50));
      const x = ax + mod(hash(i + 100) * aw + t * sp * 0.6 + Math.sin(t * 0.3 + i) * 14, aw) + w.px * r * 0.6, y = ay + mod(hash(i + 200) * ah - t * sp, ah) + w.py * r * 0.4;
      const edge = Math.min(1, (y - ay) / 90, (ay + ah - y) / 90, (x - ax) / 90, (ax + aw - x) / 90);
      g.globalAlpha = Math.max(0, edge) * on * (0.3 + 0.7 * Math.abs(Math.sin(t * 0.5 + i * 2.1))) * (r > 12 ? 0.1 : 0.55);
      g.fillStyle = f.colors[i % f.colors.length];
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
  } else if (f.kind === "rain") {
    g.strokeStyle = f.color;
    for (let near = 0; near < 2; near++) {
      g.globalAlpha = on * (near ? 0.34 : 0.16);
      g.lineWidth = near ? 2 : 1.2;
      g.beginPath();
      for (let i = near; i < n; i += 2) {
        const v = (near ? 1150 : 700) * (0.85 + hash(i) * 0.3), y = mod(hash(i + 9) * 1000 + t * v, 1000) - 60, x = mod(hash(i + 40) * 1700 - t * v * 0.14 + w.px * 30 * near, 1700) - 50;
        g.moveTo(x, y);
        g.lineTo(x - 5 - near * 3, y + 26 + near * 22);
      }
      g.stroke();
    }
    // Where they land.
    g.lineWidth = 1.5;
    for (let i = 0; i < n / 4; i++) {
      const k = mod(t * 1.6 + hash(i + 300), 1), at = Math.floor(t * 1.6 + hash(i + 300)), x = hash(at * 7 + i) * VW, y = 770 + hash(at * 3 + i * 5) * 120;
      g.globalAlpha = on * 0.32 * (1 - k);
      g.beginPath();
      g.ellipse(x, y, 4 + k * 20, 1 + k * 5, 0, 0, TAU);
      g.stroke();
    }
  } else if (f.kind === "snow") {
    g.fillStyle = f.color;
    for (let i = 0; i < n; i++) {
      const z = 0.35 + hash(i) * 0.65, x = mod(hash(i + 60) * 1640 + Math.sin(t * 0.7 * z + i) * 30 + t * 12 * z + w.px * 40 * z, 1640) - 20, y = mod(hash(i + 90) * 940 + t * 62 * z, 940) - 20;
      g.globalAlpha = on * (0.35 + z * 0.55);
      g.beginPath();
      g.arc(x, y, 1.5 + z * 3.4, 0, TAU);
      g.fill();
    }
  } else if (f.kind === "confetti") {
    for (let i = 0; i < n; i++) {
      const v = 34 + hash(i) * 52, x = mod(hash(i + 60) * 1640 + Math.sin(t * 0.8 + i) * 34 + w.px * 30, 1640) - 20, y = mod(hash(i + 90) * 960 + t * v, 960) - 30, a = t * (1 + hash(i + 7) * 2.4) + i;
      g.globalAlpha = on * 0.85;
      g.fillStyle = f.colors[i % f.colors.length];
      const c = Math.cos(a), s = Math.sin(a), hw = 6 + hash(i + 5) * 5, hh = (8 + hash(i + 6) * 7) * Math.cos(a * 1.7);
      g.beginPath();
      g.moveTo(x - hw * c + hh * s, y - hw * s - hh * c);
      g.lineTo(x + hw * c + hh * s, y + hw * s - hh * c);
      g.lineTo(x + hw * c - hh * s, y + hw * s + hh * c);
      g.lineTo(x - hw * c - hh * s, y - hw * s + hh * c);
      g.fill();
    }
  } else if (f.kind === "embers") {
    g.fillStyle = f.color;
    for (let i = 0; i < n; i++) {
      const T = 6 + hash(i) * 8, k = mod(t / T + hash(i + 31), 1), x = 60 + hash(i + 71) * 1480 + Math.sin(k * 7 + i) * 26 + w.px * 20, y = 880 - k * (420 + hash(i + 11) * 420);
      const s = f.square ? 10 : 2 + hash(i + 3) * 3.4;
      g.globalAlpha = on * Math.sin(k * Math.PI) * (f.square ? 0.6 : 0.8);
      if (f.square) g.fillRect(Math.round(x / 10) * 10, Math.round(y / 10) * 10, s, s);
      else {
        g.beginPath();
        g.arc(x, y, s, 0, TAU);
        g.fill();
      }
    }
  } else if (f.kind === "bulbs") {
    // Every third bulb round the edge is lit, and the light runs round.
    g.fillStyle = f.color;
    const at = Math.floor(t * 3.4), gap = 42;
    for (let i = 0; i < 2 * (VW + VH) / gap; i++) {
      if ((i + at) % 3) continue;
      let p = i * gap;
      const x = p < VW ? p : p < VW + VH ? VW - 62 : p < 2 * VW + VH ? 2 * VW + VH - p : 62, y = p < VW ? 40 : (p -= VW) < VH ? p : p < VH + VW ? VH - 40 : 2 * VH + VW - p;
      g.globalAlpha = on * 0.3;
      g.beginPath(); g.arc(x, y, 17, 0, TAU); g.fill();
      g.globalAlpha = on;
      g.beginPath(); g.arc(x, y, 6.5, 0, TAU); g.fill();
    }
  } else if (f.kind === "flashes") {
    g.fillStyle = "#ffffff";
    for (let i = 0; i < n; i++) {
      const T = 4 + hash(i) * 5, at = Math.floor(t / T + hash(i + 21)), k = mod(t / T + hash(i + 21), 1) * T;
      if (k > 0.16) continue;
      const x = hash(at * 13 + i) * VW, y = 90 + hash(at * 17 + i * 3) * 260;
      g.globalAlpha = on * (1 - k / 0.16) * 0.35;
      g.beginPath(); g.arc(x, y, 20, 0, TAU); g.fill();
      g.globalAlpha = on * (1 - k / 0.16);
      g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill();
    }
  } else {
    // A glint that slides along the gold edge of the table.
    const k = mod(t / 7, 1), a = Math.PI * (1.02 - k * 1.04);
    g.strokeStyle = "#fff3c4";
    g.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      g.globalAlpha = on * Math.sin(k * Math.PI) * 0.16 * (i + 1) / 2;
      g.lineWidth = 17 - i * 2.4;
      g.beginPath();
      g.ellipse(800, 0, 1509, 664, 0, a - 0.1 + i * 0.016, a + 0.1 - i * 0.016);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
}

/** The marks of how often you played: they come in one by one, and stay. */
function drawTally(g: Ctx, y: Tally, w: World) {
  const [c1, c2] = w.mine.colors ?? [y.color, "#ffffff"];
  const n = Math.min(y.kind === "scratch" ? 25 : y.kind === "flag" ? 9 : y.kind === "crate" ? 7 : 10, w.mine.count);
  g.lineJoin = "round";
  for (let i = 0; i < n; i++) {
    const k = ease((w.t - 0.9 - i * 0.07) / 0.45);
    if (k <= 0) break;
    g.save();
    g.globalAlpha = k;
    if (y.kind === "chip") {
      const px = y.x + Math.floor(i / 5) * 92, py = y.y - (i % 5) * 15 - (1 - k) * 90;
      g.fillStyle = i % 2 ? "#e8e2d2" : c1;
      g.strokeStyle = "rgb(0 0 0 / 0.45)";
      g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(px - 38, py); g.lineTo(px - 38, py + 13); g.ellipse(px, py + 13, 38, 14, 0, Math.PI, 0, true); g.lineTo(px + 38, py); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(px, py, 38, 14, 0, 0, TAU); g.fill(); g.stroke();
      g.strokeStyle = "rgb(255 255 255 / 0.5)";
      g.beginPath(); g.ellipse(px, py, 24, 8.5, 0, 0, TAU); g.stroke();
    } else if (y.kind === "scratch") {
      // Days counted on a wall: four strokes and one across.
      const five = Math.floor(i / 5), j = i % 5, px = y.x + five * 74 + j * 13, wob = hash(i) * 5;
      g.strokeStyle = c1;
      g.globalAlpha = 0.42;
      g.lineWidth = 3.4;
      g.lineCap = "round";
      g.beginPath();
      if (j < 4) { g.moveTo(px + wob, y.y); g.lineTo(px + wob - 2, y.y + 54 * k); } else { g.moveTo(px - 60, y.y + 44); g.lineTo(px - 60 + 66 * k, y.y + 44 - 34 * k); }
      g.stroke();
    } else if (y.kind === "crate") {
      const row = i < 4 ? 0 : i < 6 ? 1 : 2, col = i < 4 ? i : i < 6 ? i - 4 + 0.5 : 1, px = y.x + col * 74, py = y.y - row * 70 - (1 - k) * 120;
      g.fillStyle = c1;
      g.strokeStyle = "#23150b";
      g.lineWidth = 4;
      g.fillRect(px, py, 68, 66); g.strokeRect(px, py, 68, 66);
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(px + 4, py + 4); g.lineTo(px + 64, py + 62); g.moveTo(px + 64, py + 4); g.lineTo(px + 4, py + 62); g.stroke();
    } else if (y.kind === "flag") {
      // Pennants in your team's colors, along the stand.
      const px = y.x + i * 118, wave = Math.sin(w.t * 3 + i) * 5;
      g.fillStyle = i % 2 ? c2 : c1;
      g.strokeStyle = "rgb(0 0 0 / 0.4)";
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(px, y.y); g.lineTo(px + 58 * k, y.y + 15 + wave); g.lineTo(px, y.y + 32); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = "#dfe6e0"; g.lineWidth = 3;
      g.beginPath(); g.moveTo(px, y.y - 6); g.lineTo(px, y.y + 74); g.stroke();
    } else if (y.kind === "fish") {
      // The ones you caught, hung up by the tail.
      const px = y.x + i * 62, a = Math.sin(w.t * 1.4 + i * 0.7) * 0.07 * k;
      g.strokeStyle = "#14202e"; g.lineWidth = 3.4;
      if (!i) { g.beginPath(); g.moveTo(y.x - 40, y.y); g.lineTo(y.x - 40 + (n * 62 + 20) * k, y.y); g.stroke(); }
      g.translate(px, y.y); g.rotate(a);
      const s = 0.75 + hash(i + 2) * 0.5;
      g.scale(s, s);
      g.fillStyle = [c1, "#f2c14e", "#f27a8a", "#fbf6ea", "#8fb7e8"][i % 5];
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 16); g.moveTo(-13, 12); g.lineTo(13, 12); g.lineTo(0, 32); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(0, 58, 15, 30, 0, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = "#14202e"; g.beginPath(); g.arc(4, 74, 2.8, 0, TAU); g.fill();
    } else if (y.kind === "lamp") {
      const px = y.x + i * 60, py = y.y + (i % 2) * 20;
      const lit = Math.floor(w.t * 3 + i * 1.7) % 5 ? 1 : 0.65;
      g.fillStyle = "#1a1626"; g.fillRect(px, py - 40, 10, 40); g.fillRect(px - 10, py, 30, 40);
      g.globalAlpha = k * lit; g.fillStyle = c1; g.fillRect(px, py + 10, 10, 20);
      g.globalAlpha = k * lit * 0.18; g.fillRect(px - 30, py - 20, 70, 80);
    } else if (y.kind === "note") {
      const px = y.x + i * 74, a = (hash(i) - 0.5) * 0.3 + Math.sin(w.t * 1.1 + i) * 0.03;
      g.translate(px + 29, y.y); g.rotate(a); g.scale(k, k);
      g.fillStyle = i % 3 === 2 ? "#ffffff" : c1; g.fillRect(-29, 0, 58, 58);
      g.fillStyle = "rgb(0 0 0 / 0.5)"; g.font = "700 38px system-ui, sans-serif"; g.textAlign = "center"; g.fillText("?!★"[i % 3], 0, 43);
      g.fillStyle = "#e5484d"; g.beginPath(); g.arc(0, 4, 6, 0, TAU); g.fill();
    } else {
      const px = y.x + i * 62, r = 21 * k, turn = (1 - k) * 3 + Math.sin(w.t * 0.9 + i) * 0.1;
      g.fillStyle = c1; g.strokeStyle = "rgb(0 0 0 / 0.35)"; g.lineWidth = 3;
      g.beginPath();
      for (let j = 0; j < 10; j++) { const a = turn - Math.PI / 2 + (j * Math.PI) / 5, q = j % 2 ? r * 0.45 : r; g[j ? "lineTo" : "moveTo"](px + Math.cos(a) * q, y.y + Math.sin(a) * q); }
      g.closePath(); g.stroke(); g.fill();
    }
    g.restore();
  }
}

/** The light of the hour, over everything: warm in the evening, cooler at night. Nothing at noon. */
export function hourTint(hour: number): [string, number] {
  if (hour >= 17 && hour < 21) return ["#ff8a3d", 0.09];
  if (hour >= 5 && hour < 9) return ["#ffc46b", 0.06];
  if (hour >= 21 || hour < 5) return ["#1b2f7a", 0.12];
  return ["#000000", 0];
}

/** The dark edges, made once and small: it is all soft. */
export function vignette(s: Scene, light: boolean, make: (w: number, h: number) => { canvas: Pic; g: Ctx }): Pic {
  const [ink, edge, mid, flat] = s.vig[light ? "light" : "dark"], w = 96, h = 54, { canvas, g } = make(w, h), img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x + 0.5) / w, v = (y + 0.5) / h;
    const a = mid * Math.max(0, 1 - Math.hypot((u - 0.42) / 0.78, (v - 0.38) / 0.62) / 0.85);
    const b = edge * Math.max(0, Math.min(1, (Math.hypot((u - 0.5) / 1.2, (v - 0.45) / 1) - 0.36) / 0.64));
    const i = (y * w + x) * 4;
    img.data[i] = ink[0]; img.data[i + 1] = ink[1]; img.data[i + 2] = ink[2];
    img.data[i + 3] = 255 * (1 - (1 - a) * (1 - b) * (1 - flat));
  }
  g.putImageData(img, 0, 0);
  return canvas;
}

export interface Loaded { scene: Scene; base: Pic; sheet: Pic | null; vig: Pic; cuts: Cut[] }

/** Where a part is at time `t`, before the pointer. Exported for the tests: nothing may leave the page or stand still. */
export function poseOf(p: Part, cut: number, t: number) {
  const ph = p.ph ?? (p.each ? hash(cut + 3) : 0), T = p.T ?? 20;
  let x = (p.x ?? 0) * swing(t, T, ph), y = (p.y ?? 0) * swing(t, T * 0.83, ph + 0.13);
  if (p.step) { x = Math.round(x / p.step) * p.step; y = Math.round(y / p.step) * p.step; }
  const r = (p.r0 ? p.r0 * (hash(cut + 17) - 0.5) * 2 : 0) + (p.r ?? 0) * swing(t, T * 1.1, ph + 0.31) + (p.spin ?? 0) * t * (cut % 2 ? -1 : 1);
  const s = 1 + (p.s ?? 0) * swing(t, T * 0.9, ph + 0.2);
  let a = (p.a ?? 1) * (1 - (p.dim ?? 0) * (0.5 - 0.5 * Math.cos((t / T) * TAU + ph)) * (t > 0 ? ease(t / 2) : 0));
  if (p.flicker) a *= flickerAt(t);
  if (p.frame) a *= Math.floor(t / p.frame[2]) % p.frame[1] === p.frame[0] ? 1 : 0;
  const f = p.flip ? flipAt(t, p.every ?? 12, hash(cut + 23)) : 1;
  return { x, y, r, s, a, fx: p.flip === "x" ? f : 1, fy: p.flip === "y" ? f : 1 };
}
/** How much of a line that draws itself is there: [from, to] of its width. */
export function revealAt(t: number, T: number, ph: number): number {
  // It is finished in the still picture; the first thing it does is stay.
  const k = mod(t / T + 0.5 + ph * 0.3, 1);
  return k < 0.28 ? ease(k / 0.28) : 1;
}

export function paint(g: Ctx, W: number, H: number, l: Loaded, w: World) {
  const { scene, cuts } = l;
  const k0 = Math.max(W / VW, H / VH), ox = (W - VW * k0) * scene.focus, oy = (H - VH * k0) / 2;
  g.setTransform(k0, 0, 0, k0, ox, oy);
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  g.imageSmoothingEnabled = !scene.pixel;
  g.save();
  g.translate(VW / 2, VH / 2);
  g.scale(ZOOM, ZOOM);
  g.translate(-VW / 2, -VH / 2);
  const mx = -w.px * FOLLOW, my = -w.py * FOLLOW * 0.6;
  g.drawImage(l.base, mx * 0.06, my * 0.06, VW, VH);
  let fxDone = scene.fx.every((f) => f.kind === "confetti" || f.kind === "snow" || f.kind === "rain");
  const small = () => { fxDone = true; for (const f of scene.fx) if (f.kind !== "confetti" && f.kind !== "snow" && f.kind !== "rain") drawFx(g, f, w); };
  if (!l.sheet) small();
  if (l.sheet) for (let i = 0; i < cuts.length; i++) {
    const c = cuts[i], p = scene.parts[c.part], at = poseOf(p, i, w.t), d = p.d ?? 0.3;
    // The dust hangs behind whatever is close.
    if (!fxDone && d >= 0.6) small();
    if (at.a <= 0.004) continue;
    g.globalAlpha = Math.min(1, at.a);
    if (p.blend && !w.light) g.globalCompositeOperation = p.blend;
    const cx = p.px ?? c.x + c.w / 2, cy = p.py ?? c.y + c.h / 2;
    let sx = 0;
    if (p.run) {
      // A thing that runs goes round between `from` and `from + wrap`; a strip as wide as the scene has its own copy behind it.
      const from = p.from ?? 0;
      sx = p.wrap ? mod(c.x - from + p.run * w.t, p.wrap) + from - c.x : mod(p.run * w.t, VW);
    }
    g.save();
    g.translate(cx + at.x + mx * d + sx, cy + at.y + my * d);
    g.rotate(at.r * RAD);
    g.scale(at.s * at.fx, at.s * at.fy);
    g.translate(-cx, -cy);
    if (p.reveal) {
      const q = revealAt(w.t, p.T ?? 12, hash(i + 3));
      if (q > 0.01) g.drawImage(l.sheet, c.sx, c.sy, c.sw * q, c.sh, c.x, c.y, c.w * q, c.h);
    } else {
      g.drawImage(l.sheet, c.sx, c.sy, c.sw, c.sh, c.x, c.y, c.w, c.h);
      // An endless strip: the next one behind it.
      if (p.run && !p.wrap) g.drawImage(l.sheet, c.sx, c.sy, c.sw, c.sh, c.x - VW, c.y, c.w, c.h);
    }
    g.restore();
    g.globalCompositeOperation = "source-over";
  }
  if (!fxDone) small();
  g.globalAlpha = 1;
  if (scene.tally && w.mine.count > 0) drawTally(g, scene.tally, w);
  for (const f of scene.fx) if (f.kind === "confetti" || f.kind === "snow" || f.kind === "rain") drawFx(g, f, w);
  g.restore();
  g.globalAlpha = 1;
  g.imageSmoothingEnabled = true;
  g.drawImage(l.vig, 0, 0, VW, VH);
  const [tint, much] = hourTint(w.hour);
  if (much && w.t > 0) {
    g.globalAlpha = much * ease(w.t / 2.5);
    g.fillStyle = tint;
    g.fillRect(0, 0, VW, VH);
  }
  g.globalAlpha = 1;
}
