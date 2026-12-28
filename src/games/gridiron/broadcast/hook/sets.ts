/** The studio of each package: how its big screen is built, what the room is made of and how its cameras move. No two are the same. */
import * as THREE from "three";
import type { Package } from "./plan";

type Build = "slab" | "disc" | "three" | "arch" | "lean" | "stack" | "corner" | "columns" | "float" | "steps" | "rack" | "gate";
export interface Studio { build: Build; room: string; floor: string; /** How much of the screen the floor gives back. */ gloss: number; /** How far round the cameras swing, how low they stand, and how they tilt. */ swing: number; low: number; tilt: number; /** Where in its film the screen starts, in beats. */ start: number }
const set = (build: Build, room: string, floor: string, gloss: number, swing: number, low: number, tilt: number, start: number): Studio => ({ build, room, floor, gloss, swing, low, tilt, start });
export const STUDIO: Record<Package, Studio> = {
  d3: set("slab", "#050609", "#07080b", 0.34, 1, 1, 0, 0), cbs: set("disc", "#030a1c", "#06112b", 0.3, 0.6, 1.1, 0, 4), fox: set("three", "#0b0d10", "#15120a", 0.22, 1.4, 0.75, -3, 0), nbc: set("arch", "#08060c", "#0d0a12", 0.4, 1.9, 1, 0, 4), tnf: set("lean", "#02101a", "#03141f", 0.5, 1.2, 0.8, 5, 1.5),
  espn: set("stack", "#0a0405", "#0d0607", 0.18, -1, 0.9, 0, 5), nfln: set("corner", "#0a0d14", "#c9ced6", 0.12, -1.5, 1.2, 0, 2), netflix: set("columns", "#020101", "#050203", 0.55, 0.35, 0.65, 0, 6.25), yt: set("float", "#16181b", "#e8eaec", 0.1, -0.7, 1.25, -2, 4),
  tw: set("steps", "#0E0E10", "#18181B", 0.3, 1.7, 0.85, 7, 1), sc: set("rack", "#0D0F14", "#171A21", 0.42, 0.9, 1.15, 0, 3), colossus: set("gate", "#140C07", "#1C130C", 0.32, 1.25, 0.55, 0, 2),
  hs: set("slab", "#0b120d", "#1b1a14", 0.08, 0.4, 1.3, 0, 0), college: set("three", "#080e22", "#0d1430", 0.26, 1.1, 0.9, 0, 4), zuno: set("lean", "#0a0d12", "#0b0e13", 0.3, -1.2, 0.9, 4, 2.75), prime: set("arch", "#05060f", "#070816", 0.6, 2.2, 1, 0, 4), classic: set("stack", "#0b0e1c", "#151a30", 0.2, 1.3, 0.8, -5, 1.5), one: set("disc", "#e9ecef", "#f4f6f8", 0.12, 0.5, 1.2, 0, 0),
  vision: set("columns", "#040504", "#050705", 0.4, -0.5, 1, 0, 5), press: set("slab", "#1a1710", "#241f16", 0.06, -0.3, 1.2, 0, 4), arcade: set("float", "#0a0418", "#12062a", 0.45, 1.6, 0.8, 6, 2), chalk: set("corner", "#0e1a14", "#13221a", 0.05, 0.8, 1.1, 2, 0), varsity: set("three", "#160c08", "#24140c", 0.12, -1.1, 0.95, 0, 2.75), gala: set("arch", "#0c0a06", "#0f0c07", 0.5, 1.5, 1.05, 0, 4),
};
const W = 10.4, H = 4.875;
/** A piece of the screen: `u0` to `u1` across the film and `v0` to `v1` up it, `wide` and `tall` meters. */
function piece(u0: number, u1: number, v0: number, v1: number, wide = (u1 - u0) * W, tall = (v1 - v0) * H, lean = 0) {
  const g = new THREE.PlaneGeometry(wide, tall), uv = g.getAttribute("uv"), p = g.getAttribute("position");
  for (let i = 0; i < uv.count; i++) { if (lean) p.setX(i, p.getX(i) + (p.getY(i) / tall) * lean); uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0)); }
  return g;
}
/** The screen, facing +z round the origin, with the picture whole however it is cut up. */
export function buildScreen(build: Build): THREE.BufferGeometry[] {
  if (build === "disc") { const g = new THREE.CircleGeometry(2.9, 64), uv = g.getAttribute("uv"), p = g.getAttribute("position"); for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + p.getX(i) / W * 1.3, 0.5 + p.getY(i) / H * 0.84); return [g, piece(0, 0.18, 0.2, 0.8).translate(-4.35, 0, 0.35), piece(0.82, 1, 0.2, 0.8).translate(4.35, 0, 0.35)]; }
  if (build === "three") return [piece(0.27, 0.73, 0, 1), piece(0, 0.26, 0.04, 0.96).rotateY(0.62).translate(-3.62, 0, 0.72), piece(0.74, 1, 0.04, 0.96).rotateY(-0.62).translate(3.62, 0, 0.72)];
  if (build === "arch") { const n = 24, r = 5.6, long = 1.95, g = new THREE.CylinderGeometry(r, r, H, n, 1, true, Math.PI - long / 2, long), uv = g.getAttribute("uv"); for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); return [g.scale(1, 1, 1).translate(0, 0, r - 0.4)]; }
  if (build === "lean") return [piece(0, 1, 0, 1, W * 0.94, H, 1.5)];
  if (build === "stack") return [0, 1, 2].map((i) => piece(0, 1, i / 3, (i + 1) / 3, W, H / 3 - 0.09).translate((i - 1) * 0.35, (i - 1) * (H / 3), i * 0.2));
  if (build === "corner") return [piece(0, 0.5, 0, 1).rotateY(0.36).translate(-2.45, 0, 0.92), piece(0.5, 1, 0, 1).rotateY(-0.36).translate(2.45, 0, 0.92)];
  if (build === "columns") return Array.from({ length: 9 }, (_, i) => { const k = Math.abs(i - 4); return piece(i / 9, (i + 1) / 9, 0.09 * k * 0.5, 1 - 0.09 * k * 0.5, W / 9 - 0.12).translate((i - 4) * (W / 9), 0, k * 0.16); });
  // Blocks on a slant, each a step further out than the last.
  if (build === "steps") return Array.from({ length: 12 }, (_, i) => { const x = i % 4, y = Math.floor(i / 4), out = ((x * 3 + y * 5) % 4) * 0.17; return piece(x / 4, (x + 1) / 4, y / 3, (y + 1) / 3, W / 4 - 0.07, H / 3 - 0.07).translate((x - 1.5) * (W / 4) + (y - 1) * 0.22, (y - 1) * (H / 3), out); });
  // One wide monitor and a rack of six beside it, three to a side, turned in.
  if (build === "rack") return [piece(0.2, 0.8, 0, 1), ...[0, 1, 2, 3, 4, 5].map((i) => { const s = i < 3 ? -1 : 1, y = i % 3; return piece(s < 0 ? 0 : 0.8, s < 0 ? 0.2 : 1, y / 3, (y + 1) / 3, W * 0.2, H / 3 - 0.1).rotateY(-s * 0.5).translate(s * 4.12, (y - 1) * (H / 3), 0.5); })];
  // A gate: two pillars, and between them a picture with a round head.
  if (build === "gate") { const w = 3.5, r = 2.35, s = new THREE.Shape(); s.moveTo(-w, -H / 2); s.lineTo(w, -H / 2); s.lineTo(w, H / 2 - r); s.bezierCurveTo(w, H / 2 - r * 0.35, w * 0.55, H / 2, 0, H / 2); s.bezierCurveTo(-w * 0.55, H / 2, -w, H / 2 - r * 0.35, -w, H / 2 - r); const g = new THREE.ShapeGeometry(s, 24), uv = g.getAttribute("uv"), p = g.getAttribute("position"); for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + p.getX(i) / W, 0.5 + p.getY(i) / H); return [g, piece(0, 0.12, 0, 1).translate(-4.45, 0, 0.45), piece(0.88, 1, 0, 1).translate(4.45, 0, 0.45)]; }
  if (build === "float") return [piece(0.14, 0.86, 0.06, 0.94), piece(0, 0.14, 0.3, 0.7).translate(-4.7, 0.9, 0.7), piece(0.86, 1, 0.3, 0.7).translate(4.7, -0.7, 0.9)];
  return [piece(0, 1, 0, 1)];
}
