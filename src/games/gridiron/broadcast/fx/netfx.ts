/** Transitions and celebrations of the other four networks, drawn frame by frame from fixed seeds like the main one's. */
import type { NetworkId } from "../networks/networks";
import type { Moment } from "./bursts";
import { back, clamp, easeIn, easeInOut, easeOut, star, step, tint, type Cover, type Ctx, type Kit } from "./covers";

const TAU = Math.PI * 2;
const put = (c: Ctx, x: number, y: number, turn: number, s: number, f: () => void) => { c.save(); c.translate(x, y); c.rotate(turn); c.scale(s, s); f(); c.restore(); };
/** The day's ornament around the middle of the brush. `line` draws it as an outline. */
const mark = (c: Ctx, k: Kit, size: number, color: string, line = 0) => { if (!k.shape) { c.beginPath(); c.arc(0, 0, size / 5, 0, TAU); c.fillStyle = color; if (!line) c.fill(); return; } c.save(); c.scale(size / 40, size / 40); c.translate(-20, -20); if (line) { c.lineWidth = line; c.strokeStyle = color; c.stroke(k.shape); } else { c.fillStyle = color; c.fill(k.shape); } c.restore(); };
const lit = (c: Ctx, f: () => void) => { c.save(); c.globalCompositeOperation = "lighter"; f(); c.restore(); };
const shade = (c: Ctx, k: Kit, a: number) => { c.fillStyle = `rgba(3,5,10,${clamp(a)})`; c.fillRect(0, 0, k.w, k.h); };

// ---------------------------------------------------------------------------
// Prime: glass and light, always up and down

const primeCover: Cover = (c, inn, out, t, k) => {
  const n = 22, w = k.w / n;
  for (let i = 0; i < n; i++) {
    const far = Math.abs(i - (n - 1) / 2);
    const up = easeOut(step(inn, far, n / 2, 0.6)), down = easeIn(step(out, n / 2 - far, n / 2, 0.6));
    const y = k.h * (1 - up) + k.h * 1.05 * down;
    const g = c.createLinearGradient(0, y, 0, y + k.h);
    const base = i % 2 ? k.p.a : k.p.b;
    g.addColorStop(0, tint(base, 0.35)); g.addColorStop(0.25, tint(base, -0.25)); g.addColorStop(1, tint(k.p.ink, -0.2));
    c.fillStyle = g;
    c.fillRect(i * w - 0.5, y, w + 1, k.h + 4);
    c.fillStyle = "rgba(255,255,255,.22)";
    c.fillRect(i * w, y, 1.5, k.h);
    lit(c, () => { const q = c.createLinearGradient(0, y - 40, 0, y + 60); q.addColorStop(0, "transparent"); q.addColorStop(0.5, k.p.trim); q.addColorStop(1, "transparent"); c.globalAlpha = 0.8 * (1 - down) * clamp(2 - up * 1.4); c.fillStyle = q; c.fillRect(i * w, y - 40, w, 100); });
  }
  // The day in neon, switched on tube by tube.
  const on = clamp((inn - 0.6) / 0.4) * (1 - clamp(out * 2.6));
  if (on > 0) lit(c, () => { for (let i = 0; i < 12; i++) { const x = k.w * (0.05 + (i / 11) * 0.9), y = k.h * (i % 2 ? 0.16 : 0.84), buzz = Math.sin(t * 31 + i * 7) > -0.85 ? 1 : 0.2; if (on < k.r[i] * 0.8) continue; c.globalAlpha = on * buzz; c.shadowColor = i % 3 ? k.p.trim : k.p.trim2; c.shadowBlur = 24; put(c, x, y, 0, 1, () => mark(c, k, k.h * 0.13, i % 3 ? k.p.trim : k.p.trim2, 2)); } });
};
const primeBurst = (c: Ctx, m: Moment, t: number, up: number, k: Kit) => {
  const col = [tint(k.p.a, 0.3), k.p.trim, "#FFFFFF"];
  if (/interception|fumble|downs/.test(m.kind)) {
    // Shutters: the picture is closed off in slats and opened the other way.
    const n = 16, w = k.w / n;
    for (let i = 0; i < n; i++) { const j = m.dir > 0 ? i : n - i, u = clamp((t - j * 0.035) / 0.9); if (u >= 1) continue; const s = Math.sin(u * Math.PI); c.fillStyle = tint(i % 2 ? k.p.a : k.p.ink, 0.05); c.globalAlpha = 0.86; c.fillRect(i * w + (w * (1 - s)) / 2, 0, w * s, k.h); lit(c, () => { c.fillStyle = k.p.trim; c.globalAlpha = s; c.fillRect(i * w + (w * (1 - s)) / 2, 0, 2, k.h); }); }
    return;
  }
  if (/field-goal/.test(m.kind)) {
    const good = m.kind === "field-goal", a = clamp((3.4 - t) / 0.7);
    lit(c, () => { for (const s of [-1, 1]) { const x = k.w / 2 + s * k.w * 0.11, rise = easeOut(t / 0.7), g = c.createLinearGradient(0, k.h, 0, k.h * (1 - rise)); g.addColorStop(0, k.p.trim); g.addColorStop(1, "transparent"); c.globalAlpha = a * 0.9; c.fillStyle = g; c.fillRect(x - 5, k.h * (1 - rise), 10, k.h); } const b = clamp((t - 0.6) / 1.1), x = k.w / 2 + (good ? 0 : m.dir * k.w * 0.2 * b), y = k.h * (0.9 - b * 0.8); if (b > 0 && a > 0) { const g = c.createRadialGradient(x, y, 0, x, y, 70); g.addColorStop(0, "#fff"); g.addColorStop(0.25, k.p.trim); g.addColorStop(1, "transparent"); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - 70, y - 70, 140, 140); c.fillStyle = "rgba(255,255,255,.4)"; c.fillRect(x - 1.5, y, 3, k.h * 0.8 * b); } });
    return;
  }
  if (/big-play|sack/.test(m.kind)) { lit(c, () => { const a = clamp((2 - t) / 0.7); for (let i = 0; i < 46; i++) { const u = (t * (0.7 + k.r[i]) + k.r[i + 50]) % 1, x = k.w * k.r[i + 100], h = k.h * (0.1 + 0.3 * k.r[i + 150]); const y = m.kind === "sack" ? u * k.h * 1.3 - h : k.h * 1.1 - u * k.h * 1.4; const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(m.kind === "sack" ? 1 : 0, col[i % 3]); g.addColorStop(m.kind === "sack" ? 0 : 1, "transparent"); c.globalAlpha = a * 0.7; c.fillStyle = g; c.fillRect(x, y, 2 + 5 * k.r[i + 200], h); } }); return; }
  shade(c, k, 0.4 * up);
  const v = m.take % 3;
  lit(c, () => {
    if (v !== 1) for (let i = 0; i < 26; i++) {
      // Curtains of light, folding slowly.
      const x = k.w * ((i + 0.5) / 26) + Math.sin(t * 0.9 + i * 0.7) * k.w * 0.03, h = k.h * (0.45 + 0.4 * Math.sin(t * 0.7 + i * 0.55 + v)), g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "transparent"); g.addColorStop(0.6, col[i % 2]); g.addColorStop(1, "transparent"); c.globalAlpha = up * 0.34; c.fillStyle = g; c.fillRect(x - k.w * 0.03, 0, k.w * 0.06, h);
    }
    if (v !== 0) for (let i = 0; i < 9; i++) { const u = clamp((t - i * 0.14) / 1.2); const x = k.w * (0.06 + i * 0.11), h = k.h * easeOut(u), g = c.createLinearGradient(0, k.h - h, 0, k.h); g.addColorStop(0, "transparent"); g.addColorStop(1, col[i % 3]); c.globalAlpha = up * (0.5 + 0.2 * Math.sin(t * 5 + i)); c.fillStyle = g; c.fillRect(x - 16, k.h - h, 32, h); }
    for (let i = 0; i < 130; i++) { const u = (t * 0.13 * (0.5 + k.r[i]) + k.r[i + 130]) % 1, x = k.w * k.r[(i * 3) % 390] + Math.sin(t + i) * 20, y = k.h * (1.05 - u * 1.15); c.globalAlpha = up * Math.sin(u * Math.PI); if (k.shape && i % 5 === 0) { c.shadowColor = col[1]; c.shadowBlur = 16; put(c, x, y, Math.sin(t + i) * 0.4, 1, () => mark(c, k, 30 + 24 * k.r[i], col[i % 2], 2.4)); c.shadowBlur = 0; } else { c.fillStyle = col[i % 3]; c.beginPath(); c.arc(x, y, 1.5 + 3 * k.r[i + 30], 0, TAU); c.fill(); } }
  });
};

// ---------------------------------------------------------------------------
// Classic: tiles that flip, sunbursts, zigzags and thick outlines

const bevel = (c: Ctx, x: number, y: number, w: number, h: number, color: string) => { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, tint(color, 0.35)); g.addColorStop(0.45, color); g.addColorStop(1, tint(color, -0.4)); c.fillStyle = g; c.fillRect(x, y, w, h); c.fillStyle = "rgba(255,255,255,.65)"; c.fillRect(x, y, w, 4); c.fillRect(x, y, 4, h); c.fillStyle = "rgba(0,0,0,.45)"; c.fillRect(x, y + h - 4, w, 4); c.fillRect(x + w - 4, y, 4, h); };
const classicCover: Cover = (c, inn, out, t, k) => {
  const [nx, ny] = [10, 6], [w, h] = [k.w / nx, k.h / ny];
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const a = step(inn, x + y, nx + ny, 0.45), b = step(out, nx + ny - x - y, nx + ny, 0.45);
    // Cards turning on their middle, in the jerky steps of old hardware.
    const u = Math.round((b > 0 ? 1 - b : a) * 9) / 9;
    if (u <= 0) continue;
    const s = Math.sin((u * Math.PI) / 2);
    c.save(); c.translate(x * w + w / 2, y * h + h / 2); if ((x + y) % 2) c.scale(s, 1); else c.scale(1, s);
    bevel(c, -w / 2, -h / 2, w + 1, h + 1, u < 0.5 ? "#F0F2F7" : (x + y) % 2 ? k.p.a : k.p.b);
    if ((x * 3 + y * 5) % 7 === 0 && u > 0.6) { if (k.shape) mark(c, k, h * 0.62, "rgba(255,255,255,.9)"); else { star(c, h * 0.27); c.fillStyle = "rgba(255,255,255,.9)"; c.fill(); } }
    c.restore();
  }
  if (inn >= 0.9 && out <= 0) { const u = (t * 1.6) % 1; c.fillStyle = "rgba(255,255,255,.28)"; c.save(); c.transform(1, 0, -0.4, 1, 0, 0); c.fillRect(u * k.w * 1.6 - k.w * 0.1, 0, k.w * 0.12, k.h); c.restore(); }
};
const zig = (c: Ctx, r: number, n: number, seed: (i: number) => number) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU, q = r * (i % 2 ? 0.62 : 0.92 + 0.3 * seed(i)); c.lineTo(Math.cos(a) * q * 1.5, Math.sin(a) * q); } c.closePath(); };
const classicBurst = (c: Ctx, m: Moment, t: number, up: number, k: Kit) => {
  const tick = Math.floor(t * 12) / 12;
  if (/interception|fumble|downs|sack/.test(m.kind)) {
    // A comic-book blow, twice.
    for (const [from, x, y, r] of [[0, 0.5, 0.42, 0.42], [0.35, 0.3, 0.3, 0.2], [0.5, 0.72, 0.56, 0.24]]) { const u = (tick - from) / 0.14, a = clamp((2.3 - tick) / 0.3); if (u <= 0 || a <= 0) continue; put(c, x * k.w, y * k.h, Math.sin(tick * 9 + r) * 0.05, back(clamp(u)) * a, () => { zig(c, k.h * r + 12, 13, (i) => k.r[i]); c.fillStyle = "#0B0E1C"; c.fill(); zig(c, k.h * r, 13, (i) => k.r[i]); c.fillStyle = k.p.a; c.fill(); zig(c, k.h * r * 0.7, 13, (i) => k.r[i + 9]); c.fillStyle = k.p.trim; c.fill(); }); }
    return;
  }
  if (/field-goal/.test(m.kind)) {
    const good = m.kind === "field-goal", a = clamp((3.4 - t) / 0.4), y0 = k.h * 0.66, s = k.h * 0.3, drop = back(t / 0.4);
    c.globalAlpha = a; c.lineCap = "butt";
    for (const [col, w, off] of [["#0B0E1C", 30, 5], ["#FFD62E", 20, 0], ["#FFF3B0", 6, -5]] as const) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); const y = y0 - (1 - drop) * k.h; c.moveTo(k.w / 2 + off, k.h * 1.1); c.lineTo(k.w / 2 + off, y); c.moveTo(k.w / 2 - s + off, y - s); c.lineTo(k.w / 2 - s + off, y); c.lineTo(k.w / 2 + s + off, y); c.lineTo(k.w / 2 + s + off, y - s); c.stroke(); }
    const b = clamp((t - 0.6) / 1); if (b > 0) for (let i = 0; i < 10; i++) { const q = clamp(b - i * 0.03); put(c, k.w / 2 + (good ? 0 : m.dir * s * 1.6 * q), k.h * 1.05 - q * k.h * 0.8, q * 12, 1.5 - q * 0.7, () => { c.globalAlpha = a * (i ? 0.25 : 1); star(c, i ? 12 : 26); c.fillStyle = i ? k.p.trim : "#fff"; c.fill(); }); }
    return;
  }
  if (m.kind === "big-play") { const a = clamp((1.9 - t) / 0.4); for (let y = 0; y < 3; y++) for (let i = -2; i < 16; i++) { const x = ((i * 0.09 + (m.dir > 0 ? 1 : -1) * tick * 1.1) % 1.5 + 1.5) % 1.5 - 0.2; if (tick < 0.05) continue; c.globalAlpha = a; c.fillStyle = (i + y) % 2 ? "#fff" : "#0B0E1C"; c.fillRect(x * k.w, k.h * 0.66 + y * 22, k.w * 0.046, 22); } return; }
  // Sunburst wheel, then a rain of squares and stars.
  const v = m.take % 3, turn = tick * (v ? 0.5 : -0.35), n = 14;
  c.save(); c.translate(k.w / 2, k.h * 0.42); c.rotate(turn); c.globalAlpha = up * 0.62;
  for (let i = 0; i < n; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, k.w * easeOut(t / 0.6), (i / n) * TAU, ((i + 0.5) / n) * TAU); c.closePath(); c.fillStyle = i % 2 ? k.p.a : k.p.trim; c.fill(); }
  c.restore();
  for (let i = 0; i < 150; i++) { const u = tick - k.r[i] * 1.6; if (u <= 0) continue; const x = k.w * k.r[(i + 60) % 390] + (v === 1 ? Math.sin(u * 3 + i) * 40 : 0), y = v === 2 ? k.h * (1.05 - u * 1.3 + u * u * 0.42) : -30 + u * u * k.h * 0.32 + u * k.h * 0.16; put(c, x, y, Math.round(u * 6 + i) * 0.785, 1, () => { c.globalAlpha = up; const col = [k.p.a, k.p.b, "#FFFFFF", k.p.trim][i % 4]; if (i % 5 === 0) { c.fillStyle = "#0B0E1C"; if (k.shape) { mark(c, k, 52, "#0B0E1C"); mark(c, k, 44, col); } else { star(c, 25); c.fill(); star(c, 20); c.fillStyle = col; c.fill(); } } else { c.fillStyle = "#0B0E1C"; c.fillRect(-11, -11, 24, 24); c.fillStyle = col; c.fillRect(-10, -10, 19, 19); } }); }
};

// ---------------------------------------------------------------------------
// One: circles in circles

const oneCover: Cover = (c, inn, out, t, k) => {
  const far = Math.hypot(k.w, k.h) / 2 + 10, [x, y] = [k.w / 2, k.h / 2];
  c.save();
  if (out > 0) { c.beginPath(); c.rect(0, 0, k.w, k.h); c.arc(x, y, far * easeInOut(out), 0, TAU, true); c.clip(); }
  [k.p.trim, "#FFFFFF", k.p.b, k.p.a, k.p.ink].forEach((col, i) => { const u = easeInOut(step(inn, i, 5, 0.6)); c.beginPath(); c.arc(x, y, far * u, 0, TAU); c.fillStyle = col; c.fill(); });
  // The day goes round the middle like a carousel.
  const on = clamp((inn - 0.7) / 0.3);
  if (on > 0) for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + t * (i % 2 ? 0.8 : -0.8), r = k.h * (i % 2 ? 0.33 : 0.43); put(c, x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r, a, back(on), () => { c.beginPath(); c.arc(0, 0, k.h * 0.045, 0, TAU); c.fillStyle = i % 2 ? k.p.trim : "rgba(255,255,255,.95)"; c.fill(); if (k.shape) mark(c, k, k.h * 0.056, i % 2 ? "#fff" : k.p.trim); }); }
  c.restore();
  if (out > 0 && out < 1) { c.beginPath(); c.arc(x, y, far * easeInOut(out), 0, TAU); c.lineWidth = 26 * (1 - out); c.strokeStyle = k.p.trim; c.stroke(); }
};
const oneBurst = (c: Ctx, m: Moment, t: number, up: number, k: Kit) => {
  const [x, y] = [k.w / 2, k.h * 0.45];
  if (/interception|fumble|downs/.test(m.kind)) {
    // Two discs trade places.
    const a = clamp((2.6 - t) / 0.5), u = easeInOut(clamp((t - 0.15) / 1)), w = u * Math.PI * (m.dir > 0 ? 1 : -1);
    c.globalAlpha = a; for (const [s, col] of [[1, k.p.a], [-1, k.p.b]] as const) { const px = x + Math.cos(w) * s * k.w * 0.24, py = y + Math.sin(w) * s * k.h * 0.26; c.beginPath(); c.arc(px, py, k.h * 0.17 * back(t / 0.3), 0, TAU); c.fillStyle = col; c.fill(); c.lineWidth = 9; c.strokeStyle = "#fff"; c.stroke(); }
    return;
  }
  if (/field-goal/.test(m.kind)) { const good = m.kind === "field-goal", a = clamp((3 - t) / 0.5); c.globalAlpha = a; for (let i = 4; i >= 0; i--) { c.beginPath(); c.arc(x, y, k.h * 0.085 * (i + 1) * back(clamp((t - i * 0.07) / 0.4)), 0, TAU); c.fillStyle = i % 2 ? "#fff" : k.p.trim; c.fill(); } const b = clamp((t - 0.6) / 0.7); if (b > 0) { c.beginPath(); c.arc(x + (good ? 0 : m.dir * k.h * 0.5 * b), y + (1 - b) * k.h * 0.7, 30 + 50 * (1 - b), 0, TAU); c.fillStyle = k.p.a; c.fill(); c.lineWidth = 7; c.strokeStyle = "#fff"; c.stroke(); } return; }
  if (/big-play|sack/.test(m.kind)) { const a = clamp((1.9 - t) / 0.5); for (let i = 0; i < 6; i++) { const u = easeOut(clamp((t - i * 0.07) / 0.8)); c.beginPath(); c.arc(m.dir > 0 ? 0 : k.w, k.h, k.w * (0.3 + i * 0.13), m.dir > 0 ? -u * 1.6 : Math.PI, m.dir > 0 ? 0 : Math.PI + u * 1.6); c.globalAlpha = a; c.lineWidth = 26; c.lineCap = "round"; c.strokeStyle = [k.p.a, k.p.trim, "#fff"][i % 3]; c.stroke(); } return; }
  shade(c, k, 0.3 * up);
  const v = m.take % 3;
  for (let i = 0; i < 7; i++) { const u = (t * 0.42 + i / 7) % 1; c.beginPath(); c.arc(x, y, u * k.w * 0.68, 0, TAU); c.globalAlpha = up * (1 - u) * 0.8; c.lineWidth = 34 * (1 - u) + 2; c.strokeStyle = [k.p.a, "#fff", k.p.trim][i % 3]; c.stroke(); }
  for (let i = 0; i < 96; i++) { const born = k.r[i] * 1.1, u = t - born; if (u <= 0) continue; const a = k.r[i + 96] * TAU, q = 7 + 24 * k.r[i + 192] ** 2; let px: number, py: number; if (v === 0) { px = k.w * k.r[(i * 2) % 390]; py = k.h * 1.1 - Math.abs(Math.sin(u * 2.2 + i)) * k.h * (0.9 * Math.exp(-u * 0.35)); } else if (v === 1) { const d = easeOut(u / 2.4) * k.w * 0.56; px = x + Math.cos(a + u * 0.8) * d; py = y + Math.sin(a + u * 0.8) * d * 0.7; } else { px = k.w * k.r[(i * 2) % 390] + Math.sin(u * 2 + i) * 30; py = -40 + u * k.h * (0.16 + 0.2 * k.r[i + 40]); } put(c, px, py, u * 2, back(clamp(u / 0.35)), () => { c.globalAlpha = up; c.beginPath(); c.arc(0, 0, q, 0, TAU); c.fillStyle = [k.p.a, "#fff", k.p.trim, k.p.b][i % 4]; c.fill(); if (k.shape && q > 16) mark(c, k, q * 1.3, i % 4 === 1 ? k.p.trim : "#fff"); }); }
};

// ---------------------------------------------------------------------------
// Vision: everything is made of lamps

/** Lights the lamps of a grid. `f` answers how bright a lamp is and what colour. */
const lamps = (c: Ctx, k: Kit, cell: number, f: (x: number, y: number, nx: number, ny: number) => [number, string] | null) => { const nx = Math.ceil(k.w / cell), ny = Math.ceil(k.h / cell); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const l = f(x, y, nx, ny); if (!l || l[0] <= 0.04) continue; c.globalAlpha = Math.min(1, l[0]); c.fillStyle = l[1]; c.beginPath(); c.arc((x + 0.5) * cell, (y + 0.5) * cell, cell * 0.38, 0, TAU); c.fill(); } c.globalAlpha = 1; };
const noise = (k: Kit, x: number, y: number) => k.r[(x * 31 + y * 57) % 397];
const inShape = (c: Ctx, k: Kit, x: number, y: number) => { if (!k.shape) return Math.abs(x) ** 1.6 + (Math.abs(y) * 1.5) ** 1.6 < 0.55; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); const hit = c.isPointInPath(k.shape, x * 20 + 20, y * 20 + 20); c.restore(); return hit; };
const visionCover: Cover = (c, inn, out, t, k) => {
  const cell = Math.max(13, k.w / 78);
  c.save();
  c.globalAlpha = clamp(inn * 1.5) * (1 - clamp((out - 0.55) / 0.45)); c.fillStyle = "#040506"; c.fillRect(0, 0, k.w, k.h); c.restore();
  lamps(c, k, cell, (x, y, nx, ny) => {
    const r = noise(k, x, y);
    if (out > 0 && r < out * 1.15) return null;
    if (inn < 1 && x / nx > inn * 1.3 - r * 0.25) return null;
    const u = (x - nx / 2) / (ny * 0.52), v = (y - ny / 2) / (ny * 0.52);
    if (inn > 0.7 && inShape(c, k, u * (1 + 0.04 * Math.sin(t * 9)), v)) return [1, k.p.trim];
    const band = Math.floor((x + y * 0.6 - t * 26) / 7);
    return [0.45 + 0.4 * r, ((band % 3) + 3) % 3 === 0 ? k.p.a : ((band % 3) + 3) % 3 === 1 ? k.p.b : tint(k.p.trim, -0.35)];
  });
};
const visionBurst = (c: Ctx, m: Moment, t: number, up: number, k: Kit) => {
  const cell = Math.max(15, k.w / 70), f = Math.floor(t * 18) / 18, end = clamp((2.8 - t) / 0.4);
  if (/interception|fumble|downs|big-play|sack/.test(m.kind)) { const d = m.kind === "sack" ? -m.dir : m.dir; lamps(c, k, cell, (x, y, nx, ny) => { const row = Math.abs(y - ny * 0.52); if (row > ny * 0.2) return null; const s = d > 0 ? x : nx - x, p = (((s + row - f * 40) % 18) + 18) % 18; return p < 6 && s < f * 90 ? [end * (1 - (6 - p) * 0.08), p > 4 ? "#fff" : m.kind === "big-play" ? k.p.trim : k.p.a] : null; }); return; }
  if (/field-goal/.test(m.kind)) { const good = m.kind === "field-goal", b = clamp((f - 0.7) / 1); lamps(c, k, cell, (x, y, nx, ny) => { const [px, py] = [x - Math.floor(nx / 2), y - Math.floor(ny * 0.62)], w = Math.round(ny * 0.24); if ((py === 0 && Math.abs(px) <= w) || (Math.abs(px) === w && py <= 0 && py > -w * 1.6) || (px === 0 && py > 0)) return [end, "#FFD63A"]; const [bx, by] = [good ? 0 : m.dir * w * 1.7 * b, ny * 0.4 - b * ny * 0.72]; return b > 0 && Math.hypot((px - bx) * 0.8, py - by) < 2.2 ? [end, "#fff"] : good && b >= 1 && Math.abs(Math.hypot(px, py + w * 0.8) - (f - 1.7) * 26) < 1.4 ? [end, k.p.trim] : null; }); return; }
  shade(c, k, 0.45 * up);
  const v = m.take % 3;
  lamps(c, k, cell, (x, y, nx, ny) => {
    // A chasing frame round the picture, and inside it an equalizer, fireworks or the crowd's own wave.
    const edge = Math.min(x, y, nx - 1 - x, ny - 1 - y);
    if (edge < 2) return [up * ((x + y + Math.floor(f * 14)) % 4 < 2 ? 1 : 0.25), (x + y) % 2 ? k.p.trim : k.p.a];
    if (v === 0) { const h = (0.25 + 0.5 * Math.abs(Math.sin(f * 5 + x * 0.55) * Math.cos(f * 2.3 + x * 0.21))) * ny; const q = ny - y; return q < h ? [up * 0.95, q > h - 1.6 ? "#fff" : q > h * 0.66 ? k.p.trim : k.p.a] : null; }
    if (v === 1) { for (let i = 0; i < 7; i++) { const u = f - 0.2 - i * 0.55; if (u < 0 || u > 1.3) continue; const cx = nx * (0.14 + 0.72 * k.r[i + 7]), cy = ny * (0.2 + 0.36 * k.r[i + 17]), d = Math.hypot(x - cx, y - cy), a = Math.atan2(y - cy, x - cx); if (Math.abs(d - easeOut(u / 1.1) * 15) < 1.5 && Math.cos(a * 12) > 0) return [up * (1.3 - u), [k.p.a, k.p.trim, "#fff"][i % 3]]; } return null; }
    const wave = ny * (0.55 + 0.2 * Math.sin(x * 0.17 - f * 5)); if (inShape(c, k, (((x + f * 16) % 17) - 8.5) / 7.5, (y - wave + 9) / 7.5)) return [up, k.p.trim]; return y > wave ? [up * (0.5 + 0.5 * noise(k, x, y + Math.floor(f * 8))), (x + y) % 3 ? k.p.a : "#fff"] : null;
  });
};

export const NET_COVER: Record<Exclude<NetworkId, "zuno">, Cover> = { prime: primeCover, classic: classicCover, one: oneCover, vision: visionCover };
const BURST = { prime: primeBurst, classic: classicBurst, one: oneBurst, vision: visionBurst };
/** One frame of a celebration, `t` seconds in, `end` seconds long. */
export function drawNetBurst(net: Exclude<NetworkId, "zuno">, c: Ctx, m: Moment, t: number, end: number, k: Kit) {
  BURST[net](c, m, t, clamp(t / 0.3) * clamp((end - t) / 0.9), k);
}
