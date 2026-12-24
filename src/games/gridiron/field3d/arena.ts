/** The parts that make one stadium different from the next: what is overhead, what holds it up, and what stands in the corner. */
import * as THREE from "three";
import { inkOf, type StadiumDesign } from "../gmStadium";
import { decksAt, outward, rimAt, type BowlPlan, type Post } from "./bowl";
import { clamp, FIELD, mix, type V3 } from "./look";
import { blend, dim, Mesher, tone, type Rgb } from "./mesher";

export interface Site {
  shell: Mesher; lamps: Mesher; panes: Mesher;
  glows: Array<[number, number, number, number]>;
  plan: BowlPlan; posts: Post[]; rim: number;
  design: StadiumDesign; colors: [string, string];
}
const LAMP: Rgb = [5, 5.2, 5.6];
const ink = (s: Site, k: "roofInk" | "steel"): Rgb => tone(inkOf(s.design[k], s.colors));
const lerp = (a: V3, b: V3, u: number): V3 => [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)];
/** Not so dark that it vanishes, nor so bright that it burns. */
const seen = (c: Rgb): Rgb => { const l = Math.max(...c); return l < 0.05 ? blend(c, [0.09, 0.095, 0.1], 0.7) : c; };

/** Every second post: a run of lamps along a line, and now and then the glow round it. */
function lampRow(s: Site, a: V3, b: V3, i: number, p: Post, high = 0.35) {
  const wide = Math.hypot(b[0] - a[0], b[2] - a[2]);
  for (const u of [0.25, 0.75]) s.lamps.box(lerp(a, b, u), [0.7, high, Math.min(2.4, wide * 0.4)], LAMP, Math.atan2(-p.nz, p.nx), false);
  if (i % 2 === 0) s.glows.push([...lerp(a, b, 0.25), 5]);
}

/** One slice of an outdoor roof, between two posts. */
export function roofSlice(s: Site, i: number, p: Post, q: Post) {
  const { shell, panes, plan, design } = s;
  // Sections catch the light a little differently, so a roof reads as built and not as one sheet.
  const pale = dim(seen(ink(s, "roofInk")), i % 2 ? 0.92 : 0.8), steel = seen(ink(s, "steel"));
  const [dp, dq] = [decksAt(plan, p), decksAt(plan, q)];
  const [ro] = rimAt(plan, p), [so] = rimAt(plan, q);
  const at = (u: 0 | 1, off: number, y: number): V3 => (u ? outward(q, off, y) : outward(p, off, y));
  const sheet = (o0: number, y0: number, o1: number, y1: number, c: Rgb, c2 = c) => shell.quad(at(0, o0, y0), at(1, o0, y0), at(1, o1, y1), at(0, o1, y1), [c, c, c2, c2]);
  if (design.roof === "halo") {
    // A thin ring that floats over every seat, held by cables, with a band of light along its inner edge.
    const H = s.rim + 7;
    const [out, inn] = [Math.max(ro, so) + 3, 9];
    sheet(inn, H + 5.4, out, H + 1, pale, dim(pale, 0.82));
    sheet(out, H, inn, H + 4.2, dim(pale, 0.42), dim(pale, 0.6));
    sheet(inn, H + 4.2, inn, H + 5.4, pale);
    panes.quad(at(0, inn - 0.06, H + 4.35), at(1, inn - 0.06, H + 4.35), at(1, inn - 0.06, H + 5.1), at(0, inn - 0.06, H + 5.1), dim(tone(s.colors[0]), 2.6));
    if (i % 2 === 0) {
      shell.tube([at(0, out - 1, 0), at(0, out - 0.4, H + 0.6)], 0.4, steel, 6);
      shell.tube([at(0, out - 0.4, H + 11), at(0, inn + 1, H + 5.4)], 0.07, steel, 3);
      shell.tube([at(0, out - 0.4, H + 0.6), at(0, out - 0.4, H + 11)], 0.24, steel, 5);
    }
    lampRow(s, at(0, inn + 0.8, H + 3.9), at(1, inn + 0.8, H + 3.9), i, p);
  } else if (design.roof === "sails") {
    // Tents of cloth, each pulled up on a mast.
    if (!dp.upper || !dq.upper) return;
    const base = s.rim + 4, k = i % 4, u0 = k / 4, u1 = (k + 1) / 4;
    const peak = (u: number) => 12.5 * (1 - Math.abs(2 * u - 1)) ** 1.7;
    const [inn, mid, out] = [dp.upper.out - 1, (dp.upper.out + ro) / 2 + 1, ro + 4.5];
    const c0 = dim(pale, 0.78 + 0.22 * (1 - Math.abs(2 * u0 - 1))), c1 = dim(pale, 0.78 + 0.22 * (1 - Math.abs(2 * u1 - 1)));
    const low = (u: number) => base + 1.6 * (1 - Math.abs(2 * u - 1));
    shell.quad(at(0, inn, low(u0) + 2), at(1, inn, low(u1) + 2), at(1, mid, base + 1 + peak(u1)), at(0, mid, base + 1 + peak(u0)), [dim(c0, 0.86), dim(c1, 0.86), c1, c0]);
    shell.quad(at(0, mid, base + 1 + peak(u0)), at(1, mid, base + 1 + peak(u1)), at(1, out, low(u1) - 1), at(0, out, low(u0) - 1), [c0, c1, dim(c1, 0.8), dim(c0, 0.8)]);
    if (k === 2) {
      shell.tube([at(0, mid, 0), at(0, mid, base + 17)], [0.55, 0.2], steel, 6);
      for (const o of [inn, out]) shell.tube([at(0, mid, base + 16.5), at(0, o, base + 1)], 0.06, steel, 3);
    }
    lampRow(s, at(0, inn + 0.4, low(u0) + 1.5), at(1, inn + 0.4, low(u1) + 1.5), i, p);
  } else if (design.roof === "wings" || design.roof === "arches") {
    if (p.end > 0.3 || q.end > 0.3) return;
    // Two great slabs over the sidelines, tipped up toward the field.
    const wing = design.roof === "wings";
    const [out, inn] = [ro + 7, wing ? 3 : 7], [low, high] = wing ? [s.rim + 3, s.rim + 17] : [s.rim + 5, s.rim + 10];
    const bend = (u: number): [number, number] => [mix(out, inn, u), low + (high - low) * u ** (wing ? 0.65 : 1)];
    for (let k = 0; k < 4; k++) {
      const [a, b] = [bend(k / 4), bend((k + 1) / 4)];
      sheet(b[0], b[1] + 1.3, a[0], a[1] + 1.3, dim(pale, 0.86 + 0.05 * k), dim(pale, 0.8 + 0.05 * k));
      sheet(a[0], a[1], b[0], b[1], dim(pale, 0.3 + 0.08 * k), dim(pale, 0.38 + 0.08 * k));
    }
    const [eo, ey] = bend(1);
    panes.quad(at(0, eo - 0.05, ey), at(1, eo - 0.05, ey), at(1, eo - 0.05, ey + 1.3), at(0, eo - 0.05, ey + 1.3), dim(tone(s.colors[0]), 2.2));
    for (let k = 0; k < 4; k++) { const [a, b] = [bend(k / 4), bend((k + 1) / 4)]; shell.tube([at(0, a[0], a[1] + 1.4), at(0, b[0], b[1] + 1.4)], 0.22, dim(pale, 0.7), 4); }
    if (i % 3 === 0) {
      const [mo, my] = bend(0.55);
      shell.tube([at(0, ro + 5, 0), at(0, ro + 6, low), at(0, mo, my - 0.3)], [0.9, 0.8, 0.35], steel, 7);
      for (let k = 0; k < 4; k++) { const [a, b] = [bend(k / 4), bend((k + 1) / 4)]; shell.tube([at(0, a[0], a[1] - 0.25), at(0, b[0], b[1] - 0.25)], 0.2, steel, 4); }
    }
    lampRow(s, at(0, eo + 1.6, ey - 0.6), at(1, eo + 1.6, ey - 0.6), i, p);
  }
}

/** Two arches the length of the field, with the roof hung from them. */
export function bigArches(s: Site) {
  if (s.design.roof !== "arches") return;
  const steel = seen(ink(s, "roofInk"));
  for (const side of [-1, 1]) {
    const line = (u: number, lift: number, lean: number): V3 => {
      const c = 1 - u * u;
      return [FIELD.midX + u * 112, c * (s.rim + 38) + lift * Math.min(1, c * 5), FIELD.midZ + side * (FIELD.wide / 2 + 24 - c * 9 + lean)];
    };
    const n = 36, us = Array.from({ length: n + 1 }, (_, i) => -1 + (2 * i) / n);
    const rails: Array<[number, number]> = [[3.4, 0], [0, -2], [0, 2]];
    for (const [l, d] of rails) s.shell.tube(us.map((u) => line(u, l, d)), 0.42, steel, 6);
    us.slice(0, -1).forEach((u, i) => { for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) s.shell.tube([line(u, ...rails[i % 2 ? a : b]), line(us[i + 1], ...rails[i % 2 ? b : a])], 0.14, steel, 4); });
    for (const u of us) if (Math.abs(u) < 0.62) s.shell.tube([line(u, 0, 0), [FIELD.midX + u * 112, s.rim + 9, FIELD.midZ + side * (FIELD.wide / 2 + 22)]], 0.07, steel, 3);
  }
}

/** Lights outside when no roof carries them. */
export function lightTowers(s: Site) {
  const { shell, lamps, glows, posts, rim, design, plan } = s;
  if (["canopy", "halo", "sails", "wings", "arches"].includes(design.roof) && design.lights !== "towers") return;
  if (design.lights === "ring" || design.lights === "banks") {
    // Along the top row: low banks every few sections, or one line all the way round.
    posts.forEach((p, i) => {
      if (design.lights === "banks" ? i % 6 > 1 : false) return;
      const q = posts[(i + 1) % posts.length], [ro, rh] = rimAt(plan, p), [so, sh] = rimAt(plan, q);
      const up = design.lights === "banks" ? 7 : 5;
      const [a, b] = [outward(p, ro + 0.4, rh + up), outward(q, so + 0.4, sh + up)];
      if (design.lights === "banks") for (let k = 0; k < 3; k++) lampRow(s, [a[0], a[1] + k * 1.3, a[2]], [b[0], b[1] + k * 1.3, b[2]], k ? 1 : i, p, 0.8);
      else { shell.quad(a, b, [b[0], b[1] + 1, b[2]], [a[0], a[1] + 1, a[2]], tone("#2A2F32")); lampRow(s, outward(p, ro + 0.1, rh + up + 0.5), outward(q, so + 0.1, sh + up + 0.5), i, p, 0.6); }
      shell.tube([outward(p, ro + 0.9, rh), [a[0], a[1] + (design.lights === "banks" ? 3 : 1), a[2]]], 0.18, seen(ink(s, "steel")), 4);
    });
    return;
  }
  const steel = seen(ink(s, "steel")), high = rim + 17, n = posts.length;
  const masts = design.lights === "masts";
  for (const k of masts ? [15, 33, 59, 77] : [11, 25, 39, 55, 69, 83]) {
    const p = posts[k % n], [o] = rimAt(plan, p), at = outward(p, o + 5, 0), w = 1.3, top = masts ? high + 14 : high;
    if (masts) shell.tube([[at[0], 0, at[2]], [at[0], top, at[2]]], [1.5, 0.55], steel, 9);
    else {
      for (const [a, b] of [[-w, -w], [w, -w], [w, w], [-w, w]]) shell.tube([[at[0] + a * 1.5, 0, at[2] + b * 1.5], [at[0] + a * 0.6, top, at[2] + b * 0.6]], 0.16, steel, 4);
      for (let y = 8; y < top - 3; y += 6) { const t = 1.5 - (0.9 * y) / top; shell.box([at[0], y, at[2]], [w * 2 * t, 0.14, w * 2 * t], dim(steel, 0.8), 0, false); }
    }
    // Rows of lamps in a frame, tipped toward the field.
    const inn = new THREE.Vector3(FIELD.midX - at[0], -top * 0.9, FIELD.midZ - at[2]).normalize();
    const side = new THREE.Vector3().crossVectors(inn, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(side, inn).normalize();
    const point = (u: number, v: number, f: number): V3 => { const q = new THREE.Vector3(at[0], top + 2, at[2]).addScaledVector(side, u).addScaledVector(up, v).addScaledVector(inn, f); return [q.x, q.y, q.z]; };
    const panel = (m: Mesher, u0: number, v0: number, u1: number, v1: number, f: number, c: Rgb) => m.quad(point(u0, v0, f), point(u1, v0, f), point(u1, v1, f), point(u0, v1, f), c);
    if (masts) {
      // A round head, like a sunflower.
      for (let r = 0; r < 2; r++) for (let a = 0; a < 8 + r * 7; a++) { const t = (a / (8 + r * 7)) * Math.PI * 2, R = 2 + r * 2; panel(lamps, Math.cos(t) * R - 0.62, Math.sin(t) * R - 0.62, Math.cos(t) * R + 0.62, Math.sin(t) * R + 0.62, 0.25, LAMP); }
      for (let a = 0; a < 16; a++) { const [t, u] = [(a / 16) * Math.PI * 2, ((a + 1) / 16) * Math.PI * 2]; shell.quad(point(0, 0, 0), point(Math.cos(t) * 5, Math.sin(t) * 5, 0), point(Math.cos(u) * 5, Math.sin(u) * 5, 0), point(0, 0, 0), tone("#22272A")); }
    } else {
      panel(shell, -6.2, -3.4, 6.2, 3.4, 0, tone("#202426"));
      for (let a = 0; a < 9; a++) for (let b = 0; b < 5; b++) panel(lamps, -5.9 + a * 1.32, -3.1 + b * 1.27, -4.8 + a * 1.32, -2.05 + b * 1.27, 0.2, LAMP);
    }
    glows.push([...point(0, 0, 0.6), 15]);
  }
}

/** One slice of an indoor roof. Six ways to cover a field, none of them like another from below. */
export function ceilingSlice(s: Site, i: number, p: Post, q: Post) {
  const { shell, lamps, panes, glows, design } = s, kind = design.indoor;
  const skin = seen(ink(s, "roofInk")), steel = seen(ink(s, "steel")), club = tone(s.colors[0]);
  const base = s.rim + 5, rise = { dome: 17, glass: 13, truss: 1.5, petals: 14, spine: 15, quilt: 20 }[kind];
  const inner = { dome: 0.4, glass: 0.06, truss: 0.02, petals: 0.3, spine: 0.02, quilt: 0.02 }[kind];
  const at = (who: Post, k: number, drop = 0): V3 => {
    const [o] = rimAt(s.plan, who), e = outward(who, o + 2, 0);
    const [x, z] = [FIELD.midX + (e[0] - FIELD.midX) * k, FIELD.midZ + (e[2] - FIELD.midZ) * k];
    // A ridge runs the length of the field; everything else rises toward the middle.
    const u = kind === "spine" ? 1 - clamp(Math.abs(z - FIELD.midZ) / (FIELD.wide / 2 + o * 0.95 + 13), 0, 1) : (1 - ((k - inner) / (1 - inner)) ** 2);
    return [x, base + rise * u - drop, z];
  };
  const [ro, rh] = rimAt(s.plan, p), [so, sh] = rimAt(s.plan, q);
  const steps = kind === "dome" ? [1, 0.86, 0.72, 0.56, inner] : [1, 0.84, 0.68, 0.52, 0.36, 0.2, inner];
  // The wall between the last row and the roof: glass all round, or solid.
  if (kind === "glass" || kind === "spine" || kind === "petals") {
    panes.quad(outward(p, ro + 2, rh + 1.4), outward(q, so + 2, sh + 1.4), at(q, 1, 0.4), at(p, 1, 0.4), [[0.3, 0.38, 0.5], [0.3, 0.38, 0.5], [0.46, 0.57, 0.72], [0.46, 0.57, 0.72]]);
    shell.tube([outward(p, ro + 1.9, rh), at(p, 1)], 0.16, steel, 4);
  } else shell.quad(outward(p, ro + 2, rh), outward(q, so + 2, sh), at(q, 1), at(p, 1), dim(skin, 0.5));

  for (let k = 0; k < steps.length - 1; k++) {
    const [a, b] = [steps[k], steps[k + 1]];
    const four: [V3, V3, V3, V3] = [at(p, a), at(q, a), at(q, b), at(p, b)];
    if (kind === "glass") {
      // Clear panels in a white frame.
      const c = 0.8 + 0.25 * (k / steps.length) + ((i + k) % 2) * 0.06;
      panes.quad(...four, [0.4 * c, 0.52 * c, 0.68 * c]);
      shell.tube([at(p, a, 0.15), at(p, b, 0.15)], i % 3 ? 0.07 : 0.2, steel, 4);
      shell.tube([at(p, b, 0.15), at(q, b, 0.15)], 0.09, steel, 4);
    } else if (kind === "truss") shell.quad(...four, dim(skin, 0.3 + 0.07 * ((i + k) % 2)));
    else if (kind === "petals") {
      // Eight blades that close over each other like a shutter.
      const turn = (Math.atan2(at(p, a)[2] - FIELD.midZ, at(p, a)[0] - FIELD.midX) / (Math.PI * 2) + 1) * 8 + (1 - a) * 1.8, blade = turn - Math.floor(turn);
      shell.quad(...four, dim(Math.floor(turn) % 2 ? skin : blend(skin, club, 0.45), 0.42 + 0.5 * blade));
    } else if (kind === "spine") {
      const z = Math.abs((four[0][2] + four[2][2]) / 2 - FIELD.midZ);
      if (z < 11) panes.quad(...four, [0.42, 0.54, 0.7]); else shell.quad(...four, dim(skin, 0.42 + 0.1 * ((i + k) % 2)));
    } else if (kind === "quilt") {
      // Cloth held up by air: every panel swells between its cables and lets daylight through.
      const c: V3 = lerp(lerp(four[0], four[2], 0.5), lerp(four[1], four[3], 0.5), 0.5), puff: V3 = [c[0], c[1] + 1.1, c[2]];
      const glow = 0.74 + 0.1 * ((i + k) % 2);
      for (let e = 0; e < 4; e++) { const [x, y] = [four[e], four[(e + 1) % 4]]; shell.quad(x, y, puff, puff, [dim(skin, glow * 0.7), dim(skin, glow * 0.7), dim(skin, glow * 1.15), dim(skin, glow * 1.15)]); }
      shell.tube([four[0], four[1]], 0.09, steel, 3);
      if (i % 2 === 0) shell.tube([four[0], four[3]], 0.09, steel, 3);
    } else shell.quad(...four, [dim(skin, 0.6 + 0.12 * k + (i % 2) * 0.1), dim(skin, 0.6 + 0.12 * k + (i % 2) * 0.1), dim(skin, 0.7 + 0.12 * k + (i % 2) * 0.1), dim(skin, 0.7 + 0.12 * k + (i % 2) * 0.1)]);
  }
  const c: V3 = [FIELD.midX, base + rise + 0.5, FIELD.midZ];
  if (kind === "dome" || kind === "petals") panes.quad(at(p, inner), at(q, inner), c, c, kind === "petals" ? [0.6, 0.72, 0.9] : [0.34, 0.42, 0.54]);
  if (kind === "dome") {
    if (i % 4 === 0) {
      shell.tube(steps.map((k) => at(p, k, 1.6)), 0.28, steel, 5);
      shell.tube([at(p, inner, 1.6), [FIELD.midX, base + rise - 1.6, FIELD.midZ]], 0.2, steel, 5);
      for (let k = 0; k < 4; k++) shell.tube([at(p, steps[k], 1.6), at(p, (steps[k] + steps[k + 1]) / 2, 0.1), at(p, steps[k + 1], 1.6)], 0.12, steel, 4);
    }
    for (const k of [0.72, inner]) shell.tube([at(p, k, 1.6), at(q, k, 1.6)], 0.3, steel, 5);
  }
  if (kind === "petals") { shell.tube([at(p, inner, 0.6), at(q, inner, 0.6)], 0.7, steel, 6); panes.quad(at(p, inner, 1.6), at(q, inner, 1.6), at(q, inner, 0.7), at(p, inner, 0.7), dim(club, 3)); }
  // Lamps: a ring, two rings, or rows that the truss carries.
  if (kind === "truss") return;
  for (const k of kind === "quilt" ? [0.86] : kind === "glass" ? [0.68, 0.36] : kind === "spine" ? [0.6] : [0.72]) if (i % 2 === 0) {
    const l = at(p, k, 2.4);
    lamps.box(l, [1.7, 0.3, 1.7], [5, 5.2, 5.5], 0, false);
    if (i % 4 === 0) glows.push([...l, 5.5]);
  }
}

/** What an indoor roof needs only once: the great beams, and the board that hangs over midfield. */
export function ceilingFrame(s: Site) {
  const { shell, lamps, glows, design, rim } = s, steel = seen(ink(s, "steel"));
  const beam = (a: V3, b: V3, deep: number, n: number, r: number) => {
    const low = (u: number): V3 => { const p = lerp(a, b, u); return [p[0], p[1] - deep, p[2]]; };
    shell.tube([a, b], r, steel, 5);
    shell.tube([low(0), low(1)], r, steel, 5);
    for (let i = 0; i < n; i++) { shell.tube([lerp(a, b, i / n), low((i + 0.5) / n)], r * 0.55, steel, 4); shell.tube([low((i + 0.5) / n), lerp(a, b, (i + 1) / n)], r * 0.55, steel, 4); }
  };
  if (design.indoor === "truss") {
    const y = rim + 5.6;
    for (const x of [-52, -31, -10.5, 10.5, 31, 52]) {
      beam([FIELD.midX + x, y, FIELD.midZ - 58], [FIELD.midX + x, y, FIELD.midZ + 58], 5, 16, 0.26);
      for (const z of [-34, -18, 18, 34]) { const at: V3 = [FIELD.midX + x, y - 5.4, FIELD.midZ + z]; lamps.box(at, [2.6, 0.3, 1.5], LAMP, 0, false); if (Math.abs(x) !== 31) glows.push([...at, 5]); }
    }
    for (const z of [-26, 26]) beam([FIELD.midX - 82, y, FIELD.midZ + z], [FIELD.midX + 82, y, FIELD.midZ + z], 5, 26, 0.3);
  }
  if (design.indoor === "spine") {
    // Two arches side by side down the length of the building.
    for (const z of [-11, 11]) {
      const line = (u: number, up: number): V3 => [FIELD.midX + u * 104, rim + 5 + (1 - u * u) * 11 + up, FIELD.midZ + z];
      const us = Array.from({ length: 25 }, (_, i) => -1 + i / 12);
      for (const up of [2.4, -2.2]) shell.tube(us.map((u) => line(u, up)), 0.42, steel, 6);
      us.slice(0, -1).forEach((u, i) => shell.tube([line(u, i % 2 ? 2.4 : -2.2), line(us[i + 1], i % 2 ? -2.2 : 2.4)], 0.18, steel, 4));
    }
  }
}

/** The outside of the building between two posts: what you see from the air. */
export function facade(s: Site, i: number, p: Post, q: Post, o: number, h: number, o2: number, h2: number) {
  const { shell, panes, design } = s, steel = seen(ink(s, "steel")), a = (u: 0 | 1, off: number, y: number): V3 => (u ? outward(q, o2 + off, y) : outward(p, o + off, y));
  const top = (u: 0 | 1) => (u ? h2 : h) + 1.5;
  const wall = (c: Rgb, y0 = 0, y1 = 1, off0 = 2.2, off1 = 0.8) => { const lo = (u: 0 | 1) => top(u) * y0, hi = (u: 0 | 1) => top(u) * y1; shell.quad(a(0, off1, hi(0)), a(1, off1, hi(1)), a(1, off0, lo(1)), a(0, off0, lo(0)), [c, c, dim(c, 0.5), dim(c, 0.5)]); };
  if (design.facade === "brick") {
    for (let k = 0; k < 4; k++) wall(dim(steel, 0.8 + 0.12 * ((i + k) % 2)), k / 4, (k + 1) / 4 - 0.02);
    // Tall arched windows, warm inside.
    if (i % 2 === 0) for (const y of [0.12, 0.45]) { const mid = (u: number, f: number): V3 => { const [x, z] = [a(0, 2.4, 0), a(1, 2.4, 0)]; return [mix(x[0], z[0], u), top(0) * f, mix(x[2], z[2], u)]; }; panes.quad(mid(0.7, y), mid(0.3, y), mid(0.3, y + 0.26), mid(0.7, y + 0.26), [0.7, 0.5, 0.28]); }
  } else if (design.facade === "glass") {
    wall(dim(steel, 0.5));
    for (let k = 0; k < 6; k++) { const [y0, y1] = [k / 6 + 0.02, (k + 1) / 6 - 0.01], c = 0.35 + 0.5 * Math.abs(Math.sin(i * 7.3 + k * 3.1)); panes.quad(a(1, 2.5, top(1) * y0), a(0, 2.5, top(0) * y0), a(0, 1.9, top(0) * y1), a(1, 1.9, top(1) * y1), [0.3 * c, 0.42 * c, 0.58 * c]); }
  } else if (design.facade === "columns") {
    wall(dim(steel, 0.45), 0, 1, 1.2, 0.8);
    if (i % 2 === 0) shell.tube([a(0, 3, 0), a(0, 3, top(0) - 2)], 0.85, steel, 9);
    shell.quad(a(0, 4, top(0)), a(1, 4, top(1)), a(1, 4, top(1) - 2.4), a(0, 4, top(0) - 2.4), steel);
    shell.quad(a(0, 0.8, top(0)), a(1, 0.8, top(1)), a(1, 4, top(1)), a(0, 4, top(0)), dim(steel, 0.9));
  } else if (design.facade === "panels") {
    const club = tone(s.colors[(i >> 1) % 3 === 0 ? 0 : 1]);
    for (let k = 0; k < 3; k++) wall((i + k) % 4 === 0 ? club : dim(steel, 0.75 + 0.18 * ((i + k) % 2)), k / 3 + 0.01, (k + 1) / 3 - 0.01, 2.4 - k * 0.3, 2.1 - k * 0.3);
  } else wall(dim(steel, i % 2 ? 1 : 0.8));
}

const turned = (geo: THREE.BufferGeometry, at: V3, size: V3 | number = 1, ry = 0, rz = 0): THREE.BufferGeometry => {
  const k = typeof size === "number" ? [size, size, size] : size;
  return geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz)), new THREE.Vector3(k[0], k[1], k[2])));
};
/** The thing people meet at: it stands over the far corners of the stadium. */
export function landmark(s: Site) {
  const { shell, panes, lamps, glows, design, plan, posts, rim } = s;
  const kind = design.landmark;
  if (kind === "none" || plan.shape === "dome") return;
  const steel = seen(ink(s, "steel")), club = seen(tone(s.colors[0])), two = seen(tone(s.colors[1]));
  const wood = tone("#5C4330"), stone = tone("#8F8A80"), white = tone("#E9E6DC"), warm: Rgb = [2.6, 1.9, 0.9];
  const spot = (post: number, off = 9): V3 => { const p = posts[post % posts.length]; return outward(p, rimAt(plan, p)[0] + off, 0); };
  // The two corners across the field from the main cameras.
  const [L, R] = [spot(55), spot(77)];
  const H = rim + 24;
  const cyl = (at: V3, r0: number, r1: number, y0: number, y1: number, c: Rgb, n = 14) => shell.shape(turned(new THREE.CylinderGeometry(r1, r0, y1 - y0, n), [at[0], (y0 + y1) / 2, at[2]]), c);
  const glow = (at: V3, size: number, c: Rgb = warm) => { lamps.shape(turned(new THREE.IcosahedronGeometry(size, 1), at), c); glows.push([...at, size * 6]); };
  switch (kind) {
    case "lighthouse":
      for (let k = 0; k < 6; k++) cyl(R, 5.4 - k * 0.45, 4.95 - k * 0.45, (H * k) / 6, (H * (k + 1)) / 6, k % 2 ? club : white);
      cyl(R, 4.2, 4.2, H, H + 0.8, steel); cyl(R, 0.3, 0.3, H, H + 5, steel, 6);
      panes.shape(turned(new THREE.CylinderGeometry(2.1, 2.1, 3.4, 10), [R[0], H + 2.6, R[2]]), [1.6, 1.3, 0.7]);
      shell.shape(turned(new THREE.ConeGeometry(3, 2.6, 12), [R[0], H + 5.6, R[2]]), club); glow([R[0], H + 2.6, R[2]], 1.4);
      break;
    case "masts": for (const [at, k] of [[L, 0.9], [R, 1.05]] as Array<[V3, number]>) for (const dx of [-11, 0, 11]) {
      const top = H * k * (dx ? 0.88 : 1), x = at[0] + dx;
      shell.tube([[x, 0, at[2]], [x, top + 6, at[2]]], [0.8, 0.22], wood, 7);
      for (const [y, w] of [[0.62, 9], [0.8, 7], [0.95, 5]]) {
        shell.tube([[x - w / 2, top * y, at[2]], [x + w / 2, top * y, at[2]]], 0.18, wood, 5);
        const y2 = top * (y - 0.15); shell.quad([x - w / 2, y2, at[2] + 1], [x + w / 2, y2, at[2] + 1], [x + w / 2 - 0.5, top * y, at[2]], [x - w / 2 + 0.5, top * y, at[2]], y === 0.8 ? club : white);
      }
      shell.tube([[x, top + 5, at[2]], [at[0] + 20, rim * 0.6, at[2] + 6]], 0.05, steel, 3);
    } break;
    case "smokestacks": for (const [at, k] of [[L, 1], [R, 1.1]] as Array<[V3, number]>) for (const [dx, h] of [[-7, 0.86], [0, 1], [7, 0.92]]) {
      const c: V3 = [at[0] + dx, 0, at[2]], top = H * k * h; cyl(c, 3.1, 2.1, 0, top, tone("#6E4335"));
      for (const y of [0.72, 0.8]) cyl(c, 2.75 - y * 0.6, 2.72 - y * 0.6, top * y, top * (y + 0.05), club); cyl(c, 2.5, 2.5, top - 1, top + 0.6, tone("#2B2523")); glow([c[0], top + 0.7, c[2]], 0.6, [3, 1.1, 0.3]);
    } break;
    case "palms": for (let k = 0; k < 10; k++) {
      const base = k < 5 ? L : R, x = base[0] + (k % 5) * 6 - 12, z = base[2] + ((k * 7) % 5) * 2 - 4, top = rim + 9 + ((k * 13) % 9), bend = ((k * 5) % 7) - 3;
      shell.tube([[x, 0, z], [x + bend * 0.3, top * 0.6, z], [x + bend, top, z]], [0.6, 0.42, 0.34], tone("#7A6248"), 6);
      for (let f = 0; f < 9; f++) { const a = (f / 9) * Math.PI * 2, d = (r: number, y: number, w: number): V3 => [x + bend + Math.cos(a + w) * r, top + y, z + Math.sin(a + w) * r]; const g = tone(f % 2 ? "#3E7A35" : "#2F6330"); shell.quad(d(0, 0.2, 0), d(2.8, 1.5, -0.22), d(5.4, -0.9, 0), d(2.8, 1.5, 0.22), g); }
    } break;
    case "rocks": for (let k = 0; k < 9; k++) {
      const base = k < 5 ? L : R, x = base[0] + ((k * 11) % 5) * 9 - 18, z = base[2] - 3 - ((k * 7) % 4) * 4, h = (rim + 8 + ((k * 17) % 22)) * 0.62, r = 9 + ((k * 5) % 6);
      const g = new THREE.ConeGeometry(r, h * 2, 7, 4), at = g.getAttribute("position"); for (let v = 0; v < at.count; v++) { const n = Math.sin(at.getX(v) * 1.7 + k) * Math.cos(at.getZ(v) * 1.3 + at.getY(v) * 0.6); at.setXYZ(v, at.getX(v) * (1 + 0.24 * n), at.getY(v) * (1 + 0.05 * n), at.getZ(v) * (1 - 0.2 * n)); } g.computeVertexNormals();
      shell.shape(turned(g, [x, h, z], 1, k), dim(stone, 0.7 + ((k * 3) % 4) * 0.12)); shell.shape(turned(new THREE.ConeGeometry(r * 0.3, h * 0.56, 7), [x, h * 1.75, z], 1, k), white);
    } break;
    case "bells": { cyl(R, 0, 0, 0, 1, stone); for (const [x, z] of [[-4, -4], [4, -4], [4, 4], [-4, 4]]) shell.box([R[0] + x, H / 2, R[2] + z], [1.9, H, 1.9], tone("#8B4A3C")); shell.box([R[0], H * 0.36, R[2]], [9, H * 0.72, 9], tone("#7E4437")); shell.box([R[0], H + 0.8, R[2]], [11.5, 1.6, 11.5], white);
      shell.shape(turned(new THREE.ConeGeometry(7.4, 9, 4), [R[0], H + 6, R[2]], 1, Math.PI / 4), club); const b = new THREE.LatheGeometry([[0, 3.4], [1.1, 3.2], [1.5, 1.6], [2, 0.4], [2.7, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 14); shell.shape(turned(b, [R[0], H * 0.8, R[2]]), tone("#A9782E")); glow([R[0], H * 0.77, R[2]], 0.5); break; }
    case "watertower": for (const a of [0, 1, 2, 3, 4, 5]) { const t = (a / 6) * Math.PI * 2; shell.tube([[R[0] + Math.cos(t) * 7, 0, R[2] + Math.sin(t) * 7], [R[0] + Math.cos(t) * 4.6, H - 9, R[2] + Math.sin(t) * 4.6]], 0.36, steel, 5); }
      for (const y of [0.3, 0.55]) shell.shape(turned(new THREE.TorusGeometry(6.2 - y * 2.2, 0.16, 5, 18).rotateX(Math.PI / 2), [R[0], H * y, R[2]]), steel);
      cyl(R, 6.2, 6.2, H - 9, H, white, 20); cyl(R, 6.26, 6.26, H - 6, H - 3, club, 20); shell.shape(turned(new THREE.ConeGeometry(6.7, 4.4, 20), [R[0], H + 2.2, R[2]]), two); glow([R[0], H + 5, R[2]], 0.5, [3, 0.4, 0.3]); break;
    case "derrick": for (const at of [L, R]) { const w = (y: number) => mix(5.4, 1.1, y); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) shell.tube([[at[0] + a * w(0), 0, at[2] + b * w(0)], [at[0] + a * w(1), H + 4, at[2] + b * w(1)]], 0.34, club, 5);
      for (let k = 0; k < 9; k++) { const [y0, y1] = [k / 9, (k + 1) / 9], Y = H + 4; for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { shell.tube([[at[0] + a * w(y0), y0 * Y, at[2] + b * w(y0)], [at[0] + c * w(y1), y1 * Y, at[2] + d * w(y1)]], 0.14, steel, 3); shell.tube([[at[0] + a * w(y1), y1 * Y, at[2] + b * w(y1)], [at[0] + c * w(y1), y1 * Y, at[2] + d * w(y1)]], 0.14, steel, 3); } } glow([at[0], H + 5, at[2]], 0.8, [4, 1.6, 0.4]); } break;
    case "bridge": { const top = H + 6; for (const at of [L, R]) { for (const z of [-4.5, 4.5]) shell.box([at[0], top / 2, at[2] + z], [3.2, top, 2.4], club); for (const y of [0.45, 0.72, 0.97]) shell.box([at[0], top * y, at[2]], [2.6, 2.2, 9], club, 0, false); glow([at[0], top + 0.9, at[2]], 0.6, [3, 0.4, 0.3]); }
      const [a, b] = [L, R]; for (const z of [-4.5, 4.5]) { const cable = (u: number): V3 => [mix(a[0], b[0], u), mix(top, rim + 9, 1 - (2 * u - 1) ** 2), mix(a[2], b[2], u) + z]; const us = Array.from({ length: 41 }, (_, k) => k / 40); shell.tube(us.map(cable), 0.38, club, 6); for (const u of us) { const c = cable(u); shell.tube([c, [c[0], rim + 5, c[2]]], 0.06, steel, 3); } } break; }
    case "wheel": { const r = 19, y = Math.max(r + 6, rim + 9); for (const z of [-1.6, 1.6]) { shell.shape(turned(new THREE.TorusGeometry(r, 0.34, 6, 48), [R[0], y, R[2] + z]), white); for (let k = 0; k < 14; k++) { const t = (k / 14) * Math.PI * 2; shell.tube([[R[0], y, R[2] + z], [R[0] + Math.cos(t) * r, y + Math.sin(t) * r, R[2] + z]], 0.1, steel, 3); } for (const x of [-9, 9]) shell.tube([[R[0] + x, 0, R[2] + z * 2.4], [R[0], y, R[2] + z]], 0.5, steel, 6); }
      for (let k = 0; k < 14; k++) { const t = (k / 14) * Math.PI * 2, at: V3 = [R[0] + Math.cos(t) * r, y + Math.sin(t) * r - 1.6, R[2]]; shell.box(at, [2.6, 2.2, 2.4], k % 2 ? club : two, 0, false); lamps.box([at[0], at[1] + 1.8, at[2]], [0.5, 0.5, 3.6], [2.4, 2, 1.3], 0, false); } break; }
    case "pines": for (let k = 0; k < 18; k++) { const base = k < 9 ? L : R, x = base[0] + (k % 9) * 4.4 - 18, z = base[2] - ((k * 7) % 5) * 3, h = rim + 3 + ((k * 11) % 13); shell.tube([[x, 0, z], [x, h, z]], [0.55, 0.12], wood, 5); for (let t = 0; t < 6; t++) shell.shape(turned(new THREE.ConeGeometry(4.2 - t * 0.6, 5.4, 8), [x, h - 21 + t * 4.1, z], 1, k + t), dim(tone("#28502F"), 0.8 + ((k + t) % 3) * 0.16)); } break;
    case "clocktower": { const w = 8.5; shell.box([R[0], H * 0.42, R[2]], [w * 1.3, H * 0.84, w * 1.3], dim(stone, 0.95)); shell.box([R[0], H * 0.98, R[2]], [w, H * 0.3, w], stone); shell.box([R[0], H * 1.18, R[2]], [w * 0.66, H * 0.14, w * 0.66], stone); shell.shape(turned(new THREE.ConeGeometry(4, 13, 4), [R[0], H * 1.25 + 6, R[2]], 1, Math.PI / 4), club);
      for (const [dx, dz, ry] of [[0, w / 2 + 0.1, 0], [w / 2 + 0.1, 0, Math.PI / 2], [-w / 2 - 0.1, 0, Math.PI / 2]] as Array<[number, number, number]>) { panes.shape(turned(new THREE.CircleGeometry(3.3, 24), [R[0] + dx, H, R[2] + dz], 1, dx < 0 ? -ry : ry), [1.5, 1.35, 1]); shell.tube([[R[0] + dx * 1.02, H, R[2] + dz * 1.02], [R[0] + dx * 1.02 + (dx ? 0 : 1.4), H + 1.4, R[2] + dz * 1.02 + (dx ? 1.4 : 0)]], 0.16, tone("#1A1C1E"), 4); shell.tube([[R[0] + dx * 1.02, H, R[2] + dz * 1.02], [R[0] + dx * 1.02, H + 2.7, R[2] + dz * 1.02]], 0.12, tone("#1A1C1E"), 4); }
      for (let k = 0; k < 7; k++) for (const x of [-3, 0, 3]) panes.quad([R[0] + x - 0.7, k * 5 + 4, R[2] + w * 0.66], [R[0] + x + 0.7, k * 5 + 4, R[2] + w * 0.66], [R[0] + x + 0.7, k * 5 + 7.4, R[2] + w * 0.66], [R[0] + x - 0.7, k * 5 + 7.4, R[2] + w * 0.66], (k + x) % 2 ? [0.9, 0.7, 0.4] : [0.2, 0.2, 0.22]); break; }
    case "obelisk": { const top = H + 12, w = (y: number) => mix(3.6, 2.3, y); const c = (x: number, z: number, y: number): V3 => [R[0] + x * w(y), y * top, R[2] + z * w(y)]; for (const [a, b, d, e] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) { shell.quad(c(a, b, 0), c(d, e, 0), c(d, e, 1), c(a, b, 1), white); shell.quad(c(a, b, 1), c(d, e, 1), [R[0], top + 5, R[2]], [R[0], top + 5, R[2]], dim(white, 0.85)); } glow([R[0], top + 3, R[2]], 0.35, [3, 0.5, 0.4]); break; }
    case "crystals": for (let k = 0; k < 14; k++) { const base = k < 7 ? L : R, x = base[0] + (k % 7) * 5 - 15, z = base[2] - ((k * 5) % 3) * 4, h = rim * 0.5 + 8 + ((k * 13) % 17), lean = (((k * 7) % 9) - 4) * 0.06; shell.shape(turned(new THREE.CylinderGeometry(0.1, 2.6, h * 0.35, 6), [x - lean * h * 1.17, h * 1.17 + 4, z], 1, k, lean), tone("#E8F6FF")); shell.shape(turned(new THREE.CylinderGeometry(2.6, 3.2, h * 2, 6), [x, h * 0.02 + h * 0.5, z], [1, 0.98, 1], k, lean), k % 3 ? tone("#A9D3EE") : tone("#D5ECFA")); } break;
    case "fins": for (let k = 0; k < 6; k++) { const base = k < 3 ? L : R, x = base[0] + (k % 3) * 13 - 13, z = base[2] - 2, h = H * (0.86 + (k % 3) * 0.1); const f = (u: number): [number, number] => [x + 9 * u - 13 * u * u * u, h * u]; for (let j = 0; j < 10; j++) { const [a, b] = [j / 10, (j + 1) / 10], [x0, y0] = f(a), [x1, y1] = f(b), w = (u: number) => 11 * (1 - u) ** 0.8 + 0.2; for (const t of [0, 0.8]) shell.quad([x0 - w(a), y0, z + t], [x0, y0, z + t], [x1, y1, z + t], [x1 - w(b), y1, z + t], k % 2 ? club : dim(two, 0.9)); shell.quad([x0, y0, z], [x0, y0, z + 0.8], [x1, y1, z + 0.8], [x1, y1, z], white); } } break;
    case "torch": { for (const at of [L, R]) { cyl(at, 4, 2, 0, H, stone, 10); cyl(at, 2.4, 4.6, H, H + 4, club, 12); for (let k = 0; k < 8; k++) { const t = (k / 8) * Math.PI * 2; lamps.shape(turned(new THREE.ConeGeometry(1.5, 6 + (k % 3) * 2.4, 6), [at[0] + Math.cos(t) * 1.8, H + 6.5, at[2] + Math.sin(t) * 1.8], 1, t, Math.cos(t) * -0.16), k % 2 ? [4, 1.4, 0.25] : [4.6, 2.5, 0.6]); } glows.push([at[0], H + 7, at[2], 16]); } break; }
    case "beacon": for (const at of [L, R]) { cyl(at, 2.6, 0.7, 0, H + 10, steel, 8); for (let k = 0; k < 9; k++) panes.shape(turned(new THREE.TorusGeometry(2.9 - k * 0.18, 0.34, 6, 20).rotateX(Math.PI / 2), [at[0], (H + 10) * (0.45 + k * 0.06), at[2]]), dim(club, 4)); glow([at[0], H + 11, at[2]], 1.2, [3, 3.4, 4.4]); } break;
  }
}
