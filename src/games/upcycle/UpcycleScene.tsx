/**
 * The play screen's backdrop canvas (PLAN.md §10.1). One scene per Act, each built from three parallax layers
 * (far / mid / near) that drift slowly. `heat` (0..1, rises on actions, decays over ~2 s) intensifies the scene's
 * signature effect. Everything draws on the page's single frame loop (upFrame).
 *   1 rainy alley · 2 curbside yard at dusk · 3 salvage yard · 4 micro-factory · 5 heavy industry
 *   6 data centre · 7 finance skyline · 8 volcanic crust · 9 orbit · 10 cosmic void
 * Particle caps follow the §10.1 table (desktop / phone / Low Motion); never more than 400 drawn per frame.
 * Low Motion: a static layered scene, with particles only on the far layer.
 */
import { useEffect, useRef } from "react";
import { prefersReducedMotion, useFrame } from "./upFrame";

/** Particle: position, velocity, phase/age (0..1), size, depth layer (0 far .. 2 near), mode. */
interface P { x: number; y: number; vx: number; vy: number; a: number; s: number; l: number; m: number }

/** Per-Act particle caps: [desktop, phone, Low Motion]. Rain, embers, columns and orbital debris follow §10.1. */
const CAPS: Record<number, readonly [number, number, number]> = {
  1: [120, 40, 30], 2: [60, 20, 10], 3: [60, 20, 0], 4: [24, 10, 0], 5: [40, 16, 0],
  6: [12, 6, 4], 7: [40, 16, 8], 8: [60, 20, 0], 9: [40, 16, 8], 10: [60, 20, 8],
};
const MAX_TOTAL = 400;

interface K { c: CanvasRenderingContext2D; w: number; h: number; t: number; heat: number; low: boolean; phone: boolean; u: number; gy: number; rgb: (d: string) => string }

const hash = (i: number, s = 0) => {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const rect = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, f: string) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
function vgrad(c: CanvasRenderingContext2D, y0: number, y1: number, stops: Array<[number, string]>, x = 0, w = 99999) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  for (const [o, col] of stops) g.addColorStop(o, col);
  c.fillStyle = g;
  c.fillRect(x, y0, w, y1 - y0);
}
function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, a: number) {
  if (a <= 0.003) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
/** Repeating layer: items every ~step px, drifting left by `drift`, wrapped so the layer loops seamlessly. */
function row(k: K, step: number, drift: number, seed: number, fn: (x: number, r: number, i: number) => void, m = 200) {
  const span = k.w + 2 * m;
  const n = Math.ceil(span / step);
  for (let i = 0; i < n; i++) {
    const r = hash(i, seed);
    const x = (((i * step + r * step * 0.5 - drift) % span) + span) % span - m;
    fn(x, r, i);
  }
}
const poly = (c: CanvasRenderingContext2D, pts: number[], f: string) => {
  c.fillStyle = f;
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fill();
};

// ---------------------------------------------------------------- 1. Rainy alley
function alley(k: K) {
  const { c, w, h, t, heat, u, gy } = k;
  vgrad(c, 0, gy, [[0, "#0a0d14"], [0.6, "#16181f"], [1, "#2b2118"]]);
  // far: tenement blocks with a few warm windows
  row(k, 96 * u, t * 3, 1, (x, r, i) => {
    const bw = 76 * u * (0.8 + r * 0.6), bh = h * (0.26 + r * 0.3);
    rect(c, x, gy - bh, bw, bh, "#10131b");
    rect(c, x, gy - bh, bw, 3, "#1a1e29");
    for (let j = 0; j < 8; j++) if (hash(i * 9 + j, 3) > 0.8) rect(c, x + 8 * u + (j % 4) * 16 * u, gy - bh + 14 * u + Math.floor(j / 4) * 28 * u, 8 * u, 12 * u, "rgba(232,180,110,0.5)");
  });
  // mid: dumpsters and a fence line
  row(k, 230 * u, t * 9, 2, (x) => {
    rect(c, x, gy - 44 * u, 92 * u, 44 * u, "#141821");
    rect(c, x - 3, gy - 50 * u, 98 * u, 7 * u, "#1b2029");
    rect(c, x + 12 * u, gy - 34 * u, 68 * u, 2, "rgba(255,255,255,0.05)");
  });
  rect(c, 0, gy - 26 * u, w, 2, "#1a1f2a");
  row(k, 18 * u, t * 9, 4, (x) => rect(c, x, gy - 30 * u, 3, 30 * u, "#151922"), 40);
  // streetlamp and its cone
  const lx = w * 0.82;
  const flick = k.low ? 1 : 0.88 + 0.12 * Math.sin(t * 5.8) * Math.sin(t * 17) + 0.1 * heat;
  const lampY = gy - h * 0.34;
  const cone = c.createLinearGradient(0, lampY, 0, gy);
  cone.addColorStop(0, `rgba(240,196,120,${0.22 * flick})`);
  cone.addColorStop(1, "rgba(240,196,120,0)");
  c.fillStyle = cone;
  c.beginPath();
  c.moveTo(lx - 5, lampY + 4); c.lineTo(lx + 5, lampY + 4); c.lineTo(lx + 130 * u, gy); c.lineTo(lx - 130 * u, gy); c.fill();
  glow(c, lx, lampY, 150 * u, "240,190,110", 0.3 * flick);
  rect(c, lx - 3, lampY, 6, gy - lampY, "#07090d");
  rect(c, lx - 20 * u, lampY - 3, 26 * u, 5, "#07090d");
  c.fillStyle = `rgba(255,226,160,${Math.min(1, flick)})`;
  c.fillRect(lx - 22 * u, lampY + 1, 14 * u, 4);
  // wet ground and reflections
  vgrad(c, gy, h, [[0, "#251c14"], [1, "#0a0806"]]);
  const rf = c.createLinearGradient(0, gy, 0, h);
  rf.addColorStop(0, `rgba(240,196,120,${0.34 * flick})`);
  rf.addColorStop(1, "rgba(240,196,120,0)");
  c.fillStyle = rf;
  c.fillRect(lx - 9 * u + Math.sin(t * 2) * 2, gy, 18 * u, h - gy);
  glow(c, lx, gy + 10, 200 * u, "240,190,110", 0.12 * flick);
  row(k, 120 * u, t * 12, 5, (x, r) => { if (r > 0.5) rect(c, x, gy + (6 + r * 20) * u, 60 * u * r, 1.5, "rgba(190,205,225,0.09)"); });
  // near: crates and cans silhouettes
  row(k, 280 * u, t * 22, 6, (x, r) => {
    rect(c, x, h - 54 * u, 54 * u, 54 * u, "#080605");
    rect(c, x + 70 * u, h - 30 * u * (0.6 + r), 22 * u, 30 * u * (0.6 + r), "#080605");
  });
}

// ---------------------------------------------------------------- 2. Curbside yard at dusk
function yard(k: K) {
  const { c, w, h, t, heat, u, gy } = k;
  vgrad(c, 0, gy, [[0, "#171527"], [0.55, "#4a2c3a"], [0.85, "#c46f3c"], [1, "#e7a35a"]]);
  glow(c, w * 0.22, gy - 6, 220 * u, "255,190,110", 0.5);
  c.fillStyle = "#f4c982";
  c.beginPath(); c.arc(w * 0.22, gy - 8 * u, 26 * u, 0, 6.3); c.fill();
  // far: houses and trees
  row(k, 190 * u, t * 3, 1, (x, r) => {
    const bw = 120 * u * (0.7 + r * 0.5), bh = 70 * u * (0.7 + r * 0.6);
    rect(c, x, gy - bh, bw, bh, "#241a24");
    poly(c, [x - 8, gy - bh, x + bw / 2, gy - bh - 34 * u, x + bw + 8, gy - bh], "#1c141d");
    rect(c, x + bw * 0.3, gy - bh * 0.6, 12 * u, 14 * u, "rgba(255,200,120,0.55)");
  });
  row(k, 140 * u, t * 4, 8, (x, r) => { c.fillStyle = "#1a1620"; c.beginPath(); c.arc(x, gy - 50 * u, (26 + r * 18) * u, 0, 6.3); c.fill(); rect(c, x - 3, gy - 40 * u, 6, 40 * u, "#1a1620"); }, 100);
  // mid: picket fence, plus a mower creeping along the lawn
  vgrad(c, gy, h, [[0, "#2a2a22"], [0.4, "#1d1f1a"], [1, "#0e100d"]]);
  rect(c, 0, gy - 34 * u, w, 4 * u, "#120f14");
  rect(c, 0, gy - 16 * u, w, 4 * u, "#120f14");
  row(k, 26 * u, t * 10, 2, (x) => rect(c, x, gy - 40 * u, 12 * u, 44 * u, "#120f14"), 40);
  const mx = (((t * (22 + 70 * heat)) % (w + 300)) - 150);
  const my = gy + 30 * u;
  rect(c, mx, my - 22 * u, 54 * u, 16 * u, "#0a080c");
  rect(c, mx + 54 * u, my - 44 * u, 4 * u, 30 * u, "#0a080c");
  rect(c, mx + 50 * u, my - 46 * u, 22 * u, 4 * u, "#0a080c");
  c.fillStyle = "#0a080c";
  for (const dx of [8, 44]) { c.beginPath(); c.arc(mx + dx * u, my - 4 * u, 8 * u, 0, 6.3); c.fill(); }
  // near: tall grass blades and a bin
  row(k, 90 * u, t * 18, 3, (x, r) => {
    const sw = Math.sin(t * 1.6 + x * 0.02) * 4 * u;
    poly(c, [x, h, x + 4 * u, h, x + 2 * u + sw, h - (30 + r * 40) * u], "#070807");
  });
  row(k, 380 * u, t * 24, 7, (x) => { rect(c, x, h - 52 * u, 34 * u, 52 * u, "#070807"); rect(c, x - 3, h - 56 * u, 40 * u, 6 * u, "#070807"); });
}

// ---------------------------------------------------------------- 3. Salvage yard
function salvage(k: K) {
  const { c, w, h, t, heat, u, gy } = k;
  vgrad(c, 0, gy, [[0, "#14100e"], [0.6, "#2a1810"], [1, "#6a3414"]]);
  // far cranes: tower, jib, cable and a swinging magnet
  row(k, 340 * u, t * 4, 1, (x, r, i) => {
    const th = h * (0.5 + r * 0.14);
    rect(c, x, gy - th, 6 * u, th, "#120d0b");
    rect(c, x - 70 * u, gy - th, 150 * u, 5 * u, "#120d0b");
    rect(c, x - 30 * u, gy - th - 24 * u, 4 * u, 24 * u, "#120d0b");
    const sw = Math.sin(t * 0.9 + i) * 8 * u;
    const cl = th * 0.5 + 24 * u + Math.sin(t * 0.5 + i * 2) * 8 * u;
    rect(c, x - 60 * u + sw, gy - th + 5 * u, 1.5, cl, "#120d0b");
    c.fillStyle = "#120d0b"; c.beginPath(); c.arc(x - 60 * u + sw, gy - th + 5 * u + cl + 6 * u, 9 * u, 0, 6.3); c.fill();
  });
  // mid: scrap mounds
  row(k, 130 * u, t * 9, 2, (x, r, i) => {
    const mw = 150 * u * (0.7 + r), mh = 50 * u * (0.5 + hash(i, 9) * 1.2);
    poly(c, [x, gy + 6, x + mw * 0.3, gy - mh * 0.8, x + mw * 0.55, gy - mh, x + mw * 0.8, gy - mh * 0.5, x + mw, gy + 6], "#1a110d");
    rect(c, x + mw * 0.4, gy - mh - 6 * u, 3, 8 * u, "#1a110d");
  });
  // furnace with a breathing glow
  const fx = w * 0.18, pulse = 0.7 + 0.3 * Math.sin(t * 2.4) + 0.6 * heat;
  rect(c, fx - 70 * u, gy - 110 * u, 140 * u, 116 * u, "#0d0908");
  rect(c, fx + 30 * u, gy - 230 * u, 26 * u, 130 * u, "#0d0908");
  rect(c, fx - 40 * u, gy - 70 * u, 80 * u, 44 * u, `rgba(255,${120 + 60 * pulse | 0},50,${0.7 + 0.3 * Math.min(1, pulse)})`);
  glow(c, fx, gy - 48 * u, 260 * u, "255,120,40", Math.min(0.6, 0.22 * pulse));
  vgrad(c, gy, h, [[0, "#1c120c"], [1, "#0a0605"]]);
  glow(c, fx, gy + 24, 240 * u, "255,110,40", 0.14 * pulse);
  // heat haze: wavering bands along the bottom edge
  for (let i = 0; i < 4; i++) rect(c, 0, h - 60 * u + i * 14 * u + Math.sin(t * 1.5 + i) * 3, w, 5 * u, `rgba(255,140,60,${0.035 + 0.03 * heat})`);
  row(k, 300 * u, t * 20, 5, (x, r) => { rect(c, x, h - 46 * u, 70 * u, 46 * u, "#060403"); poly(c, [x + 70 * u, h, x + 100 * u, h - 28 * u * (0.6 + r), x + 130 * u, h], "#060403"); });
}

// ---------------------------------------------------------------- 4. Micro-factory
function factory(k: K) {
  const { c, w, h, t, heat, u, gy } = k;
  vgrad(c, 0, h, [[0, "#0d1a20"], [1, "#11242b"]]);
  // far: wall panels and tall windows
  row(k, 120 * u, t * 3, 1, (x) => { rect(c, x, h * 0.18, 2, h * 0.5, "rgba(63,214,224,0.07)"); }, 40);
  for (let i = 0; i < 5; i++) rect(c, 0, h * (0.28 + i * 0.1), w, 1, "rgba(63,214,224,0.05)");
  // fluorescent tubes (one is failing)
  for (let i = 0; i < 4; i++) {
    const tx = w * (0.14 + i * 0.24);
    const bad = i === 1 && !k.low;
    const on = bad ? (hash(Math.floor(t * 14), 5) > 0.45 ? 1 : 0.15) : 0.85 + 0.1 * Math.sin(t * 2 + i);
    const ty = h * 0.07;
    const cone = c.createLinearGradient(0, ty, 0, gy);
    cone.addColorStop(0, `rgba(190,245,250,${0.14 * on})`);
    cone.addColorStop(1, "rgba(190,245,250,0)");
    c.fillStyle = cone;
    c.beginPath(); c.moveTo(tx - 80 * u, ty); c.lineTo(tx + 80 * u, ty); c.lineTo(tx + 170 * u, gy); c.lineTo(tx - 170 * u, gy); c.fill();
    rect(c, tx - 80 * u, ty - 3, 160 * u, 6 * u, `rgba(225,252,255,${0.35 + 0.65 * on})`);
    rect(c, tx - 1, 0, 2, ty - 3, "#06100f");
  }
  // mid: machine silhouettes and two turning gears
  row(k, 260 * u, t * 7, 2, (x, r) => { rect(c, x, gy - (70 + r * 70) * u, 120 * u, (70 + r * 70) * u, "#0a1316"); rect(c, x + 18 * u, gy - (50 + r * 50) * u, 20 * u, 14 * u, `rgba(63,214,224,${0.25 + 0.2 * hash(Math.floor(t * 3) + x, 1)})`); });
  for (const [gx, gr, dir] of [[w * 0.3, 54, 1], [w * 0.3 + 86 * u, 34, -1]] as const) {
    c.fillStyle = "#0a1316";
    c.beginPath(); c.arc(gx, gy - 130 * u, gr * u, 0, 6.3); c.fill();
    const ang = k.low ? 0 : t * 0.5 * dir * (1 + heat);
    for (let j = 0; j < 10; j++) { const a = ang + (j / 10) * 6.28; c.save(); c.translate(gx + Math.cos(a) * gr * u, gy - 130 * u + Math.sin(a) * gr * u); c.rotate(a); c.fillRect(-4 * u, -5 * u, 8 * u, 10 * u); c.restore(); }
  }
  // conveyor of tiny ducks and boxes
  const by = gy + 6 * u;
  rect(c, 0, by, w, 10 * u, "#13262c");
  rect(c, 0, by + 10 * u, w, 3, "#0a1316");
  const sp = (60 + 160 * heat) * (k.low ? 0 : 1);
  row(k, 24 * u, t * sp, 3, (x) => rect(c, x, by + 3 * u, 10 * u, 2, "rgba(63,214,224,0.25)"), 30);
  row(k, 86 * u, t * sp, 4, (x, r) => {
    if (r > 0.5) { rect(c, x, by - 14 * u, 16 * u, 14 * u, "#b08a4f"); rect(c, x + 7 * u, by - 14 * u, 2 * u, 14 * u, "#d8b574"); }
    else {
      c.fillStyle = "#f2c53a"; c.beginPath(); c.arc(x + 8 * u, by - 6 * u, 6 * u, 0, 6.3); c.arc(x + 13 * u, by - 12 * u, 4 * u, 0, 6.3); c.fill();
      rect(c, x + 16 * u, by - 12 * u, 4 * u, 2 * u, "#e8832a");
    }
  });
  vgrad(c, by + 13 * u, h, [[0, "#0b171b"], [1, "#050a0c"]]);
  row(k, 340 * u, t * 24, 6, (x) => { rect(c, x, h - 36 * u, 60 * u, 36 * u, "#04080a"); rect(c, x + 60 * u, h - 56 * u, 12 * u, 56 * u, "#04080a"); });
}

// ---------------------------------------------------------------- 5. Heavy industry
function heavy(k: K) {
  const { c, w, h, t, heat, u, gy } = k;
  vgrad(c, 0, gy, [[0, "#10150f"], [0.7, "#27301f"], [1, "#46502b"]]);
  glow(c, w * 0.7, gy, 400 * u, "166,214,58", 0.1);
  // far: smokestacks with warning stripes
  row(k, 220 * u, t * 3, 1, (x, r) => {
    const sh = h * (0.45 + r * 0.25), sw = 34 * u;
    poly(c, [x, gy, x + 6 * u, gy - sh, x + sw - 6 * u, gy - sh, x + sw, gy], "#0c100a");
    rect(c, x + 5 * u, gy - sh + 14 * u, sw - 10 * u, 6 * u, "#2a3118");
    rect(c, x + 5 * u, gy - sh + 34 * u, sw - 10 * u, 6 * u, "#2a3118");
    rect(c, x + sw / 2 - 2, gy - sh - 6 * u, 4, 4, `rgba(255,70,50,${0.4 + 0.6 * (Math.sin(t * 3 + r * 9) > 0 ? 1 : 0)})`);
  });
  // mid: pylons and sagging power lines
  const px = (i: number) => ((((i * 340 * u - t * 8) % (w + 700)) + (w + 700)) % (w + 700)) - 350;
  for (let i = 0; i < Math.ceil((w + 700) / (340 * u)); i++) {
    const x = px(i), ph = h * 0.34;
    c.strokeStyle = "#090c07"; c.lineWidth = 3 * u;
    c.beginPath(); c.moveTo(x - 18 * u, gy); c.lineTo(x, gy - ph); c.lineTo(x + 18 * u, gy); c.moveTo(x - 24 * u, gy - ph * 0.8); c.lineTo(x + 24 * u, gy - ph * 0.8); c.moveTo(x - 14 * u, gy - ph * 0.55); c.lineTo(x + 14 * u, gy - ph * 0.55); c.stroke();
    const nx = px(i + 1);
    if (nx > x) {
      c.lineWidth = 1.5;
      for (const dy of [0.8, 0.55]) {
        const y0 = gy - ph * dy;
        c.strokeStyle = "rgba(12,14,9,0.95)";
        c.beginPath(); c.moveTo(x + 24 * u * (dy > 0.7 ? 1 : 0.6), y0); c.quadraticCurveTo((x + nx) / 2, y0 + 50 * u, nx - 24 * u * (dy > 0.7 ? 1 : 0.6), y0); c.stroke();
      }
      // a charge pulse travelling down the line
      const f = ((t * (0.25 + heat)) + i * 0.37) % 1;
      if (!k.low && heat > 0.15) { const y0 = gy - ph * 0.8; glow(c, x + (nx - x) * f, y0 + 50 * u * 2 * f * (1 - f), 14 * u, "200,255,120", 0.8 * heat); }
    }
  }
  // freight cranes (gantry)
  row(k, 520 * u, t * 7, 2, (x) => {
    rect(c, x, gy - 150 * u, 8 * u, 150 * u, "#0a0d08"); rect(c, x + 130 * u, gy - 150 * u, 8 * u, 150 * u, "#0a0d08");
    rect(c, x - 20 * u, gy - 158 * u, 180 * u, 10 * u, "#0a0d08");
    const tr = 30 * u + ((Math.sin(t * 0.4 + x) + 1) / 2) * 80 * u;
    rect(c, x + tr, gy - 148 * u, 1.5, 70 * u, "#0a0d08"); rect(c, x + tr - 12 * u, gy - 80 * u, 26 * u, 22 * u, "#0a0d08");
  });
  vgrad(c, gy, h, [[0, "#171b10"], [1, "#07090a"]]);
  // rails and freight cars
  rect(c, 0, gy + 22 * u, w, 3, "#2a3118"); rect(c, 0, gy + 44 * u, w, 3, "#2a3118");
  row(k, 170 * u, t * 40, 3, (x) => rect(c, x, gy + 46 * u, 5 * u, 20 * u, "#0a0d08"), 40);
  row(k, 460 * u, t * 36, 4, (x) => { rect(c, x, h - 76 * u, 190 * u, 52 * u, "#050605"); rect(c, x + 20 * u, h - 66 * u, 150 * u, 3, "#171b10"); }, 300);
}

// ---------------------------------------------------------------- 6. Data centre
function datacentre(k: K) {
  const { c, w, h, t, heat, u, gy } = k;
  vgrad(c, 0, h, [[0, "#0a0a18"], [1, "#12102a"]]);
  // far: ceiling beams
  for (let i = 0; i < 5; i++) {
    const bx = w * (0.1 + i * 0.2) + Math.sin(t * 0.1 + i) * 10 * u;
    const g = c.createLinearGradient(bx, 0, bx + 140 * u, gy);
    g.addColorStop(0, "rgba(107,92,255,0.12)"); g.addColorStop(1, "rgba(107,92,255,0)");
    c.fillStyle = g; c.beginPath(); c.moveTo(bx, 0); c.lineTo(bx + 30 * u, 0); c.lineTo(bx + 200 * u, gy); c.lineTo(bx + 80 * u, gy); c.fill();
  }
  // three rows of server racks in depth, LEDs blinking
  const rows: Array<[number, number, number, number]> = [[0.55, 0.62, 0.7, 0.9], [0.72, 0.78, 1.0, 1.4], [1, 1, 1.5, 2.3]];
  rows.forEach(([, , scale, spd], ri) => {
    const rw = 70 * u * scale, rh = (130 + ri * 40) * u * scale * 0.8;
    const base = ri === 2 ? h + 4 : gy + ri * 14 * u - 4;
    row(k, rw + 14 * u * scale, t * 6 * spd, 20 + ri, (x, _r, i) => {
      rect(c, x, base - rh, rw, rh, ri === 2 ? "#06060f" : ri === 1 ? "#0a0a18" : "#0d0d1f");
      rect(c, x, base - rh, rw, 2, "rgba(130,120,255,0.18)");
      const rowsN = 9, cols = 4;
      for (let a = 0; a < rowsN; a++) for (let b = 0; b < cols; b++) {
        const seed = i * 40 + a * 5 + b;
        const rate = 0.6 + hash(seed, 2) * 2.2;
        const on = k.low ? hash(seed, 4) > 0.7 : Math.sin(t * rate * (1 + heat) + seed) > 0.55 - 0.3 * heat;
        if (!on) continue;
        c.fillStyle = hash(seed, 6) > 0.85 ? "rgba(255,120,110,0.95)" : hash(seed, 7) > 0.5 ? "rgba(107,255,170,0.9)" : "rgba(140,150,255,0.95)";
        c.fillRect(x + 8 * u * scale + b * (rw - 14 * u * scale) / cols, base - rh + 12 * u * scale + a * (rh - 20 * u * scale) / rowsN, 3 * u * scale, 2.5 * u * scale);
      }
    });
  });
  vgrad(c, gy + 28 * u, h, [[0, "rgba(107,92,255,0.12)"], [1, "rgba(8,8,20,0.6)"]]);
}

// ---------------------------------------------------------------- 7. Finance skyline
function finance(k: K) {
  const { c, w, h, t, heat, u, gy } = k;
  vgrad(c, 0, gy, [[0, "#06100e"], [0.6, "#0b2a22"], [1, "#144a38"]]);
  glow(c, w * 0.5, gy, 500 * u, "47,163,107", 0.14);
  const tower = (x: number, tw: number, th: number, shade: string, seed: number, lit: number) => {
    const g = c.createLinearGradient(x, 0, x + tw, 0);
    g.addColorStop(0, shade); g.addColorStop(0.5, "#0f3a2e"); g.addColorStop(1, shade);
    c.fillStyle = g; c.fillRect(x, gy - th, tw, th);
    rect(c, x, gy - th, tw, 2, "rgba(170,255,210,0.35)");
    const cw = 9 * u, ch = 12 * u;
    for (let a = 0; a < Math.floor(th / (ch + 6 * u)); a++) for (let b = 0; b < Math.floor(tw / (cw + 5 * u)); b++) {
      if (hash(a * 31 + b + seed, 8) > lit) continue;
      c.fillStyle = "rgba(190,255,225,0.28)";
      c.fillRect(x + 6 * u + b * (cw + 5 * u), gy - th + 8 * u + a * (ch + 6 * u), cw, ch);
    }
  };
  row(k, 130 * u, t * 3, 1, (x, r) => tower(x, 70 * u * (0.7 + r * 0.6), h * (0.28 + r * 0.32), "#0a2018", 1, 0.3), 160);
  row(k, 190 * u, t * 7, 2, (x, r) => tower(x, 96 * u * (0.7 + r * 0.5), h * (0.3 + r * 0.38), "#071612", 2, 0.5), 200);
  // gold ribbons: slow sine streamers that surge with heat
  c.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    c.strokeStyle = `rgba(232,194,90,${0.1 + 0.4 * heat})`;
    c.beginPath();
    for (let x = 0; x <= w; x += 20) {
      const y = gy - h * (0.18 + i * 0.12) - Math.sin(x * 0.006 + t * (0.5 + heat * 2) + i * 2) * (24 + 40 * heat) * u;
      x === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
    }
    c.stroke();
  }
  // street and the ticker crawl
  vgrad(c, gy, h, [[0, "#09130f"], [1, "#030705"]]);
  const ty = gy + 14 * u;
  rect(c, 0, ty, w, 26 * u, "#050c09");
  rect(c, 0, ty, w, 1.5, "rgba(47,163,107,0.5)");
  c.font = `600 ${Math.round(12 * u + 1)}px ui-monospace, Menlo, monospace`;
  c.textBaseline = "middle";
  const str = "UPCY ▲ 4,812.50   SCRAP ▲ 981.2   DUCK ▼ 12.04   GILT ▲ 22.9   ALLOY ▲ 3,330.1   RUBBER ▼ 8.8   CORE ▲ 70.5   ";
  const sw = c.measureText(str).width;
  const off = k.low ? 0 : (t * (44 + 80 * heat)) % sw;
  for (let x = -off; x < w; x += sw) {
    let cx = x;
    for (const tok of str.split("   ")) {
      c.fillStyle = tok.includes("▼") ? "rgba(240,120,100,0.8)" : "rgba(120,230,170,0.85)";
      c.fillText(tok, cx, ty + 13 * u);
      cx += c.measureText(tok + "   ").width;
    }
  }
  row(k, 300 * u, t * 24, 6, (x) => { rect(c, x, h - 40 * u, 40 * u, 40 * u, "#020403"); });
}

// ---------------------------------------------------------------- 8. Volcanic crust
function crust(k: K) {
  const { c, w, h, t, heat, u, gy } = k;
  vgrad(c, 0, gy, [[0, "#0d0508"], [0.6, "#2a0e0e"], [1, "#6a2012"]]);
  // far: volcano cones with crater glow
  row(k, 520 * u, t * 3, 1, (x, r) => {
    const vh = h * (0.3 + r * 0.14), vw = 360 * u;
    poly(c, [x, gy, x + vw * 0.42, gy - vh, x + vw * 0.58, gy - vh, x + vw, gy], "#1a0809");
    glow(c, x + vw / 2, gy - vh, 110 * u, "255,90,40", 0.35 + 0.2 * heat);
    rect(c, x + vw * 0.43, gy - vh - 1, vw * 0.14, 3, "rgba(255,120,50,0.9)");
  });
  // mid: the crust, with a drill rig bobbing on it
  vgrad(c, gy, h, [[0, "#1a0b0a"], [1, "#080303"]]);
  const rx = w * 0.7;
  poly(c, [rx - 40 * u, gy + 4, rx - 6 * u, gy - 190 * u, rx + 6 * u, gy - 190 * u, rx + 40 * u, gy + 4], "#090405");
  for (let i = 1; i < 6; i++) rect(c, rx - (40 - i * 5) * u, gy - i * 32 * u, (80 - i * 10) * u, 2, "#2a0f0c");
  const bob = k.low ? 0 : Math.sin(t * (3 + 5 * heat)) * 10 * u;
  rect(c, rx - 2, gy - 190 * u, 4, 190 * u + 40 * u + bob, "#090405");
  if (!k.low && heat > 0.1) glow(c, rx, gy + 40 * u + bob, 40 * u, "255,200,100", 0.6 * heat);
  // magma cracks across the crust, pulsing
  for (let i = 0; i < 7; i++) {
    let x = hash(i, 4) * w, y = gy + 8 * u + hash(i, 5) * (h - gy - 20 * u);
    c.strokeStyle = `rgba(255,${90 + hash(i, 2) * 60 | 0},40,${0.5 + 0.3 * Math.sin(t * 1.4 + i) + 0.4 * heat})`;
    c.lineWidth = 2 + hash(i, 1) * 1.5 + heat;
    c.beginPath(); c.moveTo(x, y);
    for (let s = 0; s < 6; s++) { x += (hash(i * 9 + s, 6) - 0.4) * 90 * u; y += (hash(i * 9 + s, 7) - 0.5) * 26 * u; y = Math.min(h - 4, Math.max(gy + 4, y)); c.lineTo(x, y); }
    c.stroke();
  }
  glow(c, w * 0.4, h, 380 * u, "255,80,30", 0.12 + 0.08 * heat);
  row(k, 300 * u, t * 22, 5, (x, r) => poly(c, [x, h, x + 40 * u, h - (30 + r * 30) * u, x + 90 * u, h], "#040202"));
}

// ---------------------------------------------------------------- 9. Orbit
const starfield = (k: K, n: number, drift: number, seed: number, a: number) => {
  const { c, w, h, t } = k;
  for (let i = 0; i < n; i++) {
    const x = (((hash(i, seed) * w - t * drift) % w) + w) % w, y = hash(i, seed + 1) * h;
    const tw = k.low ? 1 : 0.6 + 0.4 * Math.sin(t * 1.5 + i * 3);
    c.fillStyle = `rgba(240,235,255,${a * tw})`;
    c.fillRect(x, y, 1.5, 1.5);
  }
};
function orbit(k: K) {
  const { c, w, h, t, heat, u } = k;
  vgrad(c, 0, h, [[0, "#050310"], [1, "#150a24"]]);
  starfield(k, k.phone ? 30 : 70, 2, 1, 0.7);
  // the sun with its Dyson mirrors
  const sx = w * 0.76, sy = h * 0.28;
  glow(c, sx, sy, 300 * u, "255,200,140", 0.28);
  c.fillStyle = "#fff0d0"; c.beginPath(); c.arc(sx, sy, 34 * u, 0, 6.3); c.fill();
  const N = 14;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * 6.283 + (k.low ? 0 : t * 0.08);
    const mx = sx + Math.cos(a) * 120 * u, my = sy + Math.sin(a) * 120 * u * 0.38;
    c.save(); c.translate(mx, my); c.rotate(a + 1.57);
    rect(c, -7 * u, -2 * u, 14 * u, 4 * u, "#9a8cc0");
    c.restore();
    const gl = Math.sin(t * 1.1 + i * 1.7) ;
    if (k.low ? i % 5 === 0 : gl > 0.93 - 0.25 * heat) { glow(c, mx, my, 22 * u, "255,255,255", 0.9); c.fillStyle = "#fff"; c.fillRect(mx - 10 * u, my - 0.7, 20 * u, 1.4); c.fillRect(mx - 0.7, my - 10 * u, 1.4, 20 * u); }
  }
  // the ringworld: a banded arc across the bottom, lit cities along it
  const cx = w * 0.4, cy = h * 1.9, R = h * 1.2;
  for (let b = 0; b < 3; b++) {
    c.strokeStyle = ["#2a2040", "#4a3a78", "#241a3a"][b]; c.lineWidth = (16 - b * 4) * u;
    c.beginPath(); c.arc(cx, cy, R + b * 12 * u, Math.PI * 1.16, Math.PI * 1.84); c.stroke();
  }
  const rot = k.low ? 0 : t * 0.012;
  for (let i = 0; i < 90; i++) {
    const a = Math.PI * 1.16 + (((i / 90) + rot) % 1) * Math.PI * 0.68;
    if (hash(i, 3) > 0.45) continue;
    c.fillStyle = "rgba(255,214,150,0.85)";
    c.fillRect(cx + Math.cos(a) * (R + 4 * u), cy + Math.sin(a) * (R + 4 * u), 2, 2);
  }
  starfield(k, k.phone ? 10 : 24, 9, 5, 0.9);
}

// ---------------------------------------------------------------- 10. Cosmic void
function cosmos(k: K, parts: P[]) {
  const { c, w, h, t, heat, u } = k;
  c.fillStyle = "#020104"; c.fillRect(0, 0, w, h);
  const gx = w * 0.7, gyy = h * 0.4;
  glow(c, gx, gyy, 330 * u, "232,194,90", 0.1 + 0.1 * heat);
  // stars, bent around the well: a point at radius r is pushed outward by k/r (a crude lens)
  const n = k.phone ? 40 : 90;
  for (let i = 0; i < n; i++) {
    const x = (((hash(i, 11) * w - t * (1 + hash(i, 2) * 4)) % w) + w) % w, y = hash(i, 12) * h;
    const dx = x - gx, dy = y - gyy, r = Math.hypot(dx, dy) + 1;
    const push = Math.min(70 * u, (9000 * u * u) / r / (1 + 0.1 * r / u));
    const lx = x + (dx / r) * push, ly = y + (dy / r) * push;
    c.fillStyle = `rgba(245,240,255,${0.35 + 0.5 * Math.abs(Math.sin(t * 1.2 + i))})`;
    c.fillRect(lx, ly, hash(i, 13) > 0.85 ? 2.2 : 1.4, hash(i, 13) > 0.85 ? 2.2 : 1.4);
  }
  // the well itself: black core, thin gold accretion ring, tilted
  c.save(); c.translate(gx, gyy); c.rotate(-0.3);
  for (let i = 0; i < 3; i++) { c.strokeStyle = `rgba(232,194,90,${0.5 - i * 0.14})`; c.lineWidth = 2.5 - i * 0.6; c.beginPath(); c.ellipse(0, 0, (90 + i * 18) * u, (20 + i * 5) * u, 0, 0, 6.283); c.stroke(); }
  c.restore();
  c.fillStyle = "#000"; c.beginPath(); c.arc(gx, gyy, 46 * u, 0, 6.283); c.fill();
  c.strokeStyle = "rgba(255,236,170,0.45)"; c.lineWidth = 1.5; c.beginPath(); c.arc(gx, gyy, 47 * u, 0, 6.283); c.stroke();
  // lensing waves (concurrent cap 2 / 1 / 0), driven by heat
  if (!k.low) {
    const waves = k.phone ? 1 : 2;
    for (let i = 0; i < waves; i++) {
      const f = ((t * 0.35 + i / waves) % 1);
      const a = (0.05 + 0.4 * heat) * (1 - f);
      c.strokeStyle = `rgba(232,194,90,${a})`; c.lineWidth = 1.5 + 3 * (1 - f) * heat;
      c.beginPath(); c.arc(gx, gyy, 50 * u + f * 420 * u, 0, 6.283); c.stroke();
    }
  }
  void parts;
}

const SCENES: Array<(k: K, parts: P[]) => void> = [alley, yard, salvage, factory, heavy, datacentre, finance, crust, orbit, cosmos];

// ---------------------------------------------------------------- particles
function spawn(act: number, k: K, anywhere: boolean): P {
  const { w, h, u, gy } = k;
  const l = k.low ? 0 : Math.floor(Math.random() * 3);
  const R = Math.random;
  switch (act) {
    case 1: return { x: R() * (w + 60), y: anywhere ? R() * gy : -20, vx: 0, vy: 6 + l * 5, a: 0, s: 8 + l * 8, l, m: 0 };
    case 2: return { x: anywhere ? R() * w : -10, y: gy + R() * (h - gy), vx: 0.6 + R() * 1.4, vy: -0.1 - R() * 0.5, a: R() * 6, s: 2 + R() * 3, l, m: 0 };
    case 3: return { x: w * 0.18 + (R() - 0.5) * 80 * u, y: anywhere ? R() * h : gy - 70 * u, vx: (R() - 0.3) * 0.6, vy: 0.5 + R() * 1.3, a: R() * 6, s: 1.2 + R() * 2.2, l, m: 0 };
    case 4: return { x: R() * w, y: gy + R() * 6 * u, vx: (R() - 0.5) * 2, vy: -(1 + R() * 2), a: 0, s: 2, l, m: 0 };
    case 5: { const sx = (Math.floor(R() * 5) * 220 + 20) * u; return { x: anywhere ? R() * w : sx, y: anywhere ? R() * gy : gy - h * 0.55, vx: 0.4 + R() * 0.5, vy: -(0.3 + R() * 0.5), a: anywhere ? R() : 0, s: 10 + R() * 14, l, m: 0 }; }
    case 6: return { x: R() * w, y: anywhere ? R() * h : -80, vx: 0, vy: 1 + R() * 2.4, a: 0, s: 40 + R() * 90, l, m: 0 };
    case 7: return { x: R() * w, y: anywhere ? R() * h : h + 5, vx: (R() - 0.5) * 0.6, vy: 0.5 + R() * 1.2, a: R() * 6, s: 2 + R() * 2.5, l, m: 0 };
    case 8: return { x: R() * w, y: anywhere ? gy + R() * (h - gy) : h + 5, vx: (R() - 0.5) * 0.8, vy: 0.8 + R() * 1.8, a: R() * 6, s: 1.2 + R() * 2.2, l, m: 0 };
    case 9: return { x: R() * w, y: R() * h, vx: -(0.2 + R() * 0.6), vy: (R() - 0.5) * 0.2, a: R() * 6, s: 1 + R() * 1.6, l, m: 0 };
    default: { const a = R() * 6.283, r = (80 + R() * 380) * u; return { x: a, y: r, vx: 0, vy: 0, a: R() * 6, s: 1 + R() * 1.6, l, m: 0 }; }
  }
}

/** Advances and draws one particle; returns false when it should be respawned. */
function stepDraw(act: number, p: P, k: K, step: number, i: number): boolean {
  const { c, w, h, t, gy, rgb, u } = k;
  switch (act) {
    case 1: {
      if (p.m === 1) { // ripple on the wet ground
        p.a += step * 0.06;
        c.strokeStyle = `rgba(190,205,225,${0.25 * (1 - p.a)})`; c.lineWidth = 1;
        c.beginPath(); c.ellipse(p.x, p.y, 2 + p.a * 12, 1 + p.a * 3, 0, 0, 6.283); c.stroke();
        return p.a < 1;
      }
      p.y += step * p.vy; p.x -= step * p.vy * 0.25;
      c.strokeStyle = `rgba(${rgb("190,205,225")},${0.1 + p.l * 0.07})`; c.lineWidth = p.l === 2 ? 1.2 : 0.8;
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + p.s * 0.25, p.y - p.s); c.stroke();
      if (p.y > gy + (p.l + 1) * 14 * u * (h - gy) / (80 * u)) { if (p.l > 0 && Math.random() < 0.5) { p.m = 1; p.a = 0; p.vy = 0; return true; } return false; }
      return true;
    }
    case 2: {
      p.x += step * p.vx * (1 + p.l * 0.5) * (1 + k.heat * 2); p.y += step * p.vy + Math.sin(t * 2 + p.a) * 0.15;
      c.fillStyle = p.s > 3.5 ? `rgba(${rgb("120,150,60")},0.7)` : `rgba(${rgb("170,190,90")},0.6)`;
      c.save(); c.translate(p.x, p.y); c.rotate(t * 2 + p.a); c.fillRect(-p.s, -1, p.s * 2, 2.4); c.restore();
      return p.x < w + 20 && p.y > gy - 20;
    }
    case 3: case 8: {
      p.y -= step * p.vy * (1 + k.heat); p.x += Math.sin((t + i * 0.3) * 2) * 0.3 + step * p.vx * 0.3;
      const f = act === 3 ? Math.max(0, Math.min(1, p.y / h)) : 0.6;
      c.fillStyle = `rgba(${rgb(act === 3 ? "255,150,60" : "255,110,40")},${0.35 + 0.5 * f})`;
      c.fillRect(p.x, p.y, p.s, p.s);
      return p.y > -10;
    }
    case 4: {
      p.x += p.vx * step; p.y += p.vy * step; p.vy += 0.06 * step; p.a += step * 0.03;
      c.fillStyle = `rgba(${rgb("200,250,255")},${Math.max(0, 1 - p.a)})`;
      c.fillRect(p.x, p.y, 2, 2);
      return p.a < 1 && p.y < gy + 20;
    }
    case 5: {
      p.x += p.vx * step * 0.5; p.y += p.vy * step * (1 + k.heat); p.a += step * 0.004; p.s += step * 0.04;
      c.fillStyle = `rgba(${rgb("70,76,60")},${0.4 * (1 - p.a)})`;
      c.beginPath(); c.arc(p.x, p.y, p.s, 0, 6.283); c.fill();
      return p.a < 1;
    }
    case 6: {
      p.y += step * p.vy * (1 + k.heat);
      const g = c.createLinearGradient(0, p.y - p.s, 0, p.y);
      g.addColorStop(0, `rgba(${rgb("107,255,190")},0)`); g.addColorStop(1, `rgba(${rgb("107,255,190")},${0.1 + 0.2 * p.l / 2})`);
      c.fillStyle = g; c.fillRect(p.x, p.y - p.s, 2, p.s);
      return p.y - p.s < h;
    }
    case 7: {
      p.y -= step * p.vy * (1 + 2 * k.heat); p.x += Math.sin(t + p.a) * 0.4;
      c.fillStyle = `rgba(${rgb("232,194,90")},${0.25 + 0.5 * (p.y / h)})`;
      c.save(); c.translate(p.x, p.y); c.rotate(t * 1.5 + p.a); c.fillRect(-p.s, -p.s * 0.5, p.s * 2, p.s); c.restore();
      return p.y > -10;
    }
    case 9: {
      p.x += step * p.vx * (1 + p.l); p.y += step * p.vy;
      c.fillStyle = `rgba(${rgb("200,190,230")},${0.4 + 0.3 * Math.sin(t * 2 + p.a)})`;
      c.fillRect(p.x, p.y, p.s * 1.6, p.s);
      return p.x > -10;
    }
    default: { // gold dust spiralling into the well
      const gx = w * 0.7, gyy = h * 0.4;
      p.y -= step * 0.35 * (1 + k.heat); p.x += step * (0.004 + 0.012 * (1 - p.y / (460 * u)));
      if (p.y < 52 * u) return false;
      c.fillStyle = `rgba(${rgb("232,194,90")},${0.3 + 0.5 * Math.min(1, p.y / (200 * u))})`;
      c.fillRect(gx + Math.cos(p.x) * p.y, gyy + Math.sin(p.x) * p.y * 0.55, p.s, p.s);
      return true;
    }
  }
}

export function UpcycleScene({ act, heat, tint }: { act: number; heat: { current: number }; tint?: string }) {
  const tintRgb = tint ? [1, 3, 5].map((i) => parseInt(tint.slice(i, i + 2), 16)).join(",") : null;
  const ref = useRef<HTMLCanvasElement>(null);
  const parts = useRef<P[]>([]);
  const size = useRef({ w: 0, h: 0, dpr: 1, phone: false });
  const reduce = useRef(false);
  const tintRef = useRef(tintRgb);
  tintRef.current = tintRgb;

  useEffect(() => {
    reduce.current = prefersReducedMotion();
    const c = ref.current;
    if (!c) return;
    const fit = () => {
      const r = c.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.max(1, Math.round(r.width * dpr));
      c.height = Math.max(1, Math.round(r.height * dpr));
      size.current = { w: r.width, h: r.height, dpr, phone: r.width < 640 };
      parts.current = [];
    };
    fit();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    ro?.observe(c);
    return () => ro?.disconnect();
  }, []);

  useEffect(() => {
    parts.current = [];
  }, [act]);

  useFrame((dt, now) => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const { w, h, dpr, phone } = size.current;
    if (!w || !h) return;
    const low = reduce.current;
    const hot = low ? 0 : heat.current;
    heat.current = Math.max(0, heat.current - dt / 2000);
    const a = Math.min(10, Math.max(1, act));
    const u = Math.min(1.25, Math.max(0.7, h / 900));
    const tr = tintRef.current;
    const k: K = { c: ctx, w, h, t: low ? 0 : now / 1000, heat: hot, low, phone, u, gy: h * 0.78, rgb: (d) => tr ?? d };
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    SCENES[a - 1](k, parts.current);
    // Particles under the §10.1 caps; Low Motion keeps only the far layer, moving slowly.
    const cap = Math.min(MAX_TOTAL, CAPS[a][low ? 2 : phone ? 1 : 0]);
    const list = parts.current;
    while (list.length < cap) list.push(spawn(a, k, true));
    if (list.length > cap) list.length = cap;
    const step = (low ? 0.4 : 1) * (dt / 16);
    for (let i = 0; i < list.length; i++) {
      if (!stepDraw(a, list[i], k, step, i)) list[i] = spawn(a, k, false);
    }
    // A soft vignette keeps the foreground panels readable over every scene.
    const v = ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h * 0.5, Math.max(w, h) * 0.8);
    v.addColorStop(0, "rgba(6,8,14,0)");
    v.addColorStop(1, "rgba(6,8,14,0.55)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  });

  return <canvas ref={ref} className="up-scene" aria-hidden="true" />;
}
