/**
 * What stands behind and beside the big screen. Every package has a place of its own to talk from: a gym, a loft, a tunnel, a film room,
 * a town at night. Painted once on one sheet behind everything, with a few real things in front of it so that it moves when the camera does.
 */
import * as THREE from "three";
import { hashSeed } from "../../gmRandom";
import type { Package } from "./plan";

type C = CanvasRenderingContext2D;
const W = 2048, H = 820;
const rnd = (k: number) => hashSeed("room", k) / 4294967296;
const each = (n: number, f: (i: number) => void) => { for (let i = 0; i < n; i++) f(i); };
const wash = (c: C, ...stops: string[]) => { const g = c.createLinearGradient(0, 0, 0, H); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); c.fillStyle = g; c.fillRect(0, 0, W, H); };
const glow = (c: C, x: number, y: number, r: number, color: string) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, "transparent"); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
const box = (c: C, color: string, x: number, y: number, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
/** Windows of a town: some of them lit. */
const town = (c: C, base: string, light: string, low: number, seed: number) => each(34, (i) => { const w = 40 + rnd(seed + i) * 70, h = low + rnd(seed + i * 7) * 300, x = i * 62; box(c, base, x, H - h, w, h); for (let y = H - h + 14; y < H - 10; y += 20) for (let q = x + 8; q < x + w - 8; q += 14) if (rnd(seed + q * 3 + y) > 0.55) box(c, light, q, y, 6, 9); });
/** People standing far away. */
const crowd = (c: C, colors: readonly string[], y0: number, rows: number, size: number) => each(rows, (r) => each(Math.ceil(W / size) + 1, (i) => { const x = i * size + (r % 2) * size * 0.5, y = y0 + r * size * 0.8, k = Math.floor(rnd(r * 501 + i) * colors.length); c.fillStyle = colors[k]; c.beginPath(); c.ellipse(x, y + size * 0.75, size * 0.42, size * 0.55, 0, 0, 7); c.fill(); c.fillStyle = ["#E6B893", "#A97450", "#6B4028"][k % 3]; c.beginPath(); c.arc(x, y, size * 0.24, 0, 7); c.fill(); }));

const PAINT: Record<Package, (c: C) => void> = {
  d3: (c) => { wash(c, "#1A1E24", "#5B6570", "#14171C"); c.font = '900 620px "Saira Variable", sans-serif'; c.textBaseline = "middle"; each(7, (i) => { const g = c.createLinearGradient(0, 100, 0, 720); g.addColorStop(0, "#F7F9FA"); g.addColorStop(0.5, "#8C97A1"); g.addColorStop(0.52, "#4A535C"); g.addColorStop(1, "#DDE2E6"); c.fillStyle = "#090B0E"; c.fillText("GAMEDAY"[i], i * 300 + 14, 434); c.fillStyle = g; c.fillText("GAMEDAY"[i], i * 300, 420); }); },
  cbs: (c) => { wash(c, "#0A1E4A", "#12357C", "#071433"); const ink = ["#F2B33D", "#E2662C", "#B4322D", "#F5F0E4"]; each(5, (k) => each(4, (i) => { c.strokeStyle = ink[i]; c.lineWidth = 26; c.beginPath(); c.arc(200 + k * 430, k % 2 ? 160 : 660, 250 - i * 38, 0, 7); c.stroke(); })); c.fillStyle = "rgb(7 20 51 / .35)"; c.fillRect(0, 0, W, H); },
  fox: (c) => { wash(c, "#0B1524", "#1E3A63", "#0B1524"); each(16, (i) => { c.save(); c.translate(i * 140, 0); c.transform(1, 0, -0.35, 1, 160, 0); box(c, i % 3 ? "#16304F" : "#FFC93C", 0, 0, i % 3 ? 70 : 24, H); c.restore(); }); each(9, (i) => glow(c, 120 + i * 230, 70, 190, "rgb(255 244 210 / .8)")); },
  nbc: (c) => { wash(c, "#05060F", "#16204A", "#3B2A54"); each(160, (i) => box(c, "rgb(255 255 255 / .6)", rnd(i) * W, rnd(i + 999) * 330, 2, 2)); town(c, "#070A18", "#F2C14E", 130, 11); glow(c, 1024, 520, 420, "rgb(255 236 190 / .55)"); },
  tnf: (c) => { wash(c, "#02070F", "#0B2A44", "#02070F"); each(9, (i) => { c.strokeStyle = i % 2 ? "#37C7FF" : "#0F4C74"; c.lineWidth = 30 - i * 2.6; c.beginPath(); c.ellipse(1024, 640, 980 - i * 100, 620 - i * 62, 0, Math.PI, 0); c.stroke(); }); each(30, (i) => glow(c, rnd(i) * W, 520 + rnd(i + 50) * 260, 170, "rgb(190 225 245 / .16)")); },
  espn: (c) => { wash(c, "#120304", "#3A070B", "#090203"); each(24, (i) => { box(c, i % 4 ? "#1D0A0C" : "#E3202B", i * 88, 0, i % 4 ? 60 : 9, H); }); each(7, (i) => { c.strokeStyle = "#5A5C61"; c.lineWidth = 5; c.beginPath(); for (let x = 0; x <= W; x += 60) c.lineTo(x, 60 + i * 9 + (x / 60) % 2 * 44); c.stroke(); }); },
  nfln: (c) => { wash(c, "#0B1220", "#121C30"); each(40, (i) => { const x = (i % 10) * 206 + 8, y = Math.floor(i / 10) * 202 + 12, k = rnd(i); box(c, "#05080F", x, y, 192, 188); box(c, k < 0.6 ? "#2E6B38" : k < 0.8 ? "#C9D2DE" : "#7A1526", x + 8, y + 8, 176, 160); each(5, (n) => box(c, "rgb(255 255 255 / .5)", x + 8, y + 24 + n * 32, 176, 2)); each(12, (n) => { c.fillStyle = n % 2 ? "#fff" : "#F0B429"; c.beginPath(); c.arc(x + 20 + rnd(i * 31 + n) * 150, y + 20 + rnd(i * 17 + n) * 130, 4, 0, 7); c.fill(); }); }); },
  netflix: (c) => { wash(c, "#0A0506", "#241012", "#060303"); each(26, (i) => glow(c, rnd(i) * W, 80 + rnd(i + 70) * 560, 40 + rnd(i + 20) * 90, ["rgb(255 170 90 / .55)", "rgb(255 80 60 / .4)", "rgb(255 226 170 / .5)"][i % 3])); each(5, (i) => { box(c, "#050202", 160 + i * 420, 160, 10, H); box(c, "#0B0607", 110 + i * 420, 120, 110, 70); }); },
  yt: (c) => { wash(c, "#B5654A", "#A2553D"); for (let y = 0; y < H; y += 30) for (let x = -(y / 30 % 2) * 38; x < W; x += 76) box(c, rnd(x * 7 + y) > 0.5 ? "#B96A4E" : "#99503A", x + 2, y + 2, 72, 26); each(3, (i) => { const x = 150 + i * 690; box(c, "#20262B", x, 90, 330, 430); box(c, "#BFE0F2", x + 14, 104, 302, 402); box(c, "#20262B", x + 158, 90, 14, 430); box(c, "#20262B", x, 296, 330, 14); }); c.shadowColor = "#F03"; c.shadowBlur = 60; c.strokeStyle = "#FF5A74"; c.lineWidth = 12; c.beginPath(); c.roundRect(600, 170, 190, 130, 34); c.moveTo(680, 208); c.lineTo(726, 235); c.lineTo(680, 262); c.closePath(); c.stroke(); c.shadowBlur = 0; each(3, (i) => { box(c, "#6B4A2E", 1230 + i * 12, 560 + i * 80, 250, 12); each(8, (n) => box(c, ["#2A6FB0", "#E5AE2B", "#F4F4F4", "#36785A"][n % 4], 1250 + n * 26, 510 + i * 80, 18, 50)); }); },
  hs: (c) => { wash(c, "#D9CCA6", "#C6B78D"); for (let y = 0; y < 470; y += 34) for (let x = 0; x < W; x += 90) { c.strokeStyle = "rgb(120 100 60 / .35)"; c.strokeRect(x - (y / 34 % 2) * 45, y, 90, 34); } each(9, (i) => { box(c, i % 2 ? "#A8743C" : "#8A5A2B", 0, 470 + i * 40, W, 38); }); box(c, "#14532D", 700, 60, 660, 150); c.fillStyle = "#F3EBD6"; c.font = '400 92px "Graduate", serif'; c.textAlign = "center"; c.fillText("HOME OF CHAMPIONS", 1030, 165, 620); each(6, (i) => { const x = 60 + i * 380; if (x > 600 && x < 1380) return; c.fillStyle = i % 2 ? "#1D2A4D" : "#8C1A27"; c.beginPath(); c.moveTo(x, 80); c.lineTo(x + 150, 80); c.lineTo(x + 75, 330); c.fill(); }); },
  college: (c) => { wash(c, "#5FA0DC", "#CFE6F5", "#6FA05A"); each(3, (i) => { const x = 60 + i * 700; box(c, "#8E3B2C", x, 170, 560, 420); each(18, (n) => box(c, "#F4EBD8", x + 30 + (n % 6) * 90, 210 + Math.floor(n / 6) * 125, 46, 80)); c.fillStyle = "#EFE6D2"; c.beginPath(); c.moveTo(x + 160, 170); c.lineTo(x + 280, 60); c.lineTo(x + 400, 170); c.fill(); }); crowd(c, ["#101B3C", "#E9B949", "#F6F0E0", "#24407E"], 560, 6, 46); each(12, (i) => { const x = 60 + i * 172, y = 470 + (i % 3) * 40; c.save(); c.translate(x, y); c.rotate((rnd(i) - 0.5) * 0.3); box(c, i % 2 ? "#fff" : "#E9B949", -56, -34, 112, 68); c.fillStyle = "#101B3C"; c.font = '900 34px "Cabin Sketch", cursive'; c.textAlign = "center"; c.fillText(["GO", "WE BELONG", "HI MOM", "LOUD"][i % 4], 0, 12, 100); c.restore(); }); },
  zuno: (c) => { wash(c, "#0E1218", "#232B36", "#0A0D11"); each(9, (i) => { c.save(); c.translate(1024, 900); c.rotate(-0.9 + i * 0.22); box(c, i % 2 ? "#F4F5F1" : "#FFC533", -22, -1300, 44, 1300); c.restore(); }); },
  prime: (c) => { wash(c, "#141E46", "#6B5AA8", "#E09A7A"); each(14, (i) => { box(c, "rgb(255 255 255 / .16)", i * 150, 0, 4, H); box(c, "rgb(255 255 255 / .06)", i * 150 + 4, 0, 60, H); }); },
  classic: (c) => { wash(c, "#5A3418", "#7A4A24"); each(12, (i) => { box(c, i % 2 ? "#6B4020" : "#84522A", i * 172, 0, 168, H); box(c, "#D9A441", i * 172 + 78, 60, 12, 700); }); each(6, (i) => { const x = 90 + i * 330; c.fillStyle = "#1B1D22"; c.beginPath(); c.roundRect(x, 250, 230, 190, 26); c.fill(); c.fillStyle = "#6FC3E8"; c.beginPath(); c.roundRect(x + 18, 268, 194, 140, 34); c.fill(); }); },
  one: (c) => { wash(c, "#F7F9FA", "#DDE3E8"); each(13, (i) => { const x = i * 170, g = c.createLinearGradient(x, 0, x + 70, 0); g.addColorStop(0, "#C5CDD4"); g.addColorStop(0.4, "#fff"); g.addColorStop(1, "#AEB8C1"); c.fillStyle = g; c.fillRect(x, 0, 70, H); }); },
  vision: (c) => { wash(c, "#07090B", "#101418"); for (let y = 6; y < H; y += 16) for (let x = 6; x < W; x += 16) { c.fillStyle = Math.sin(x * 0.011) + Math.cos(y * 0.02 + x * 0.004) > 0.7 ? "#B57A10" : "#1C2126"; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); } },
  press: (c) => { wash(c, "#B9A98A", "#8E7E62"); each(14, (i) => { box(c, "#F4ECDA", 20 + i * 148, 60 + (i % 3) * 60, 124, 170); c.fillStyle = "#1B1714"; c.font = '400 26px "Abril Fatface", serif'; c.fillText("EXTRA", 34 + i * 148, 96 + (i % 3) * 60); each(8, (n) => box(c, "rgb(27 23 20 / .5)", 32 + i * 148, 112 + (i % 3) * 60 + n * 13, 96, 4)); }); each(9, (i) => { box(c, "#4A3A28", i * 240, 610, 200, 210); box(c, "#22201D", i * 240 + 60, 560, 80, 52); }); },
  arcade: (c) => { wash(c, "#0B0730", "#2A1A6E"); each(11, (i) => { const x = i * 190 + 10; box(c, ["#FF6BAE", "#59E6FF", "#FFE14D"][i % 3], x, 200, 150, 620); box(c, "#0B0730", x + 14, 270, 122, 130); box(c, "#36D17C", x + 40, 300, 40, 40); box(c, "#fff", x + 88, 350, 16, 16); box(c, "#1B1547", x, 440, 150, 60); }); },
  chalk: (c) => { wash(c, "#3B4A44", "#2B3632"); each(16, (i) => { box(c, i % 2 ? "#5B6E64" : "#4F6158", i * 130, 90, 124, 730); each(4, (n) => box(c, "#2B3632", i * 130 + 30, 140 + n * 18, 64, 6)); }); },
  varsity: (c) => { wash(c, "#3C2412", "#5A3820"); each(3, (r) => { box(c, "#7A4E2C", 0, 250 + r * 230, W, 22); each(13, (i) => { const x = 50 + i * 156, y = 250 + r * 230; c.fillStyle = "#E5AE2B"; c.beginPath(); c.moveTo(x, y - 150); c.lineTo(x + 80, y - 150); c.lineTo(x + 58, y - 70); c.lineTo(x + 22, y - 70); c.fill(); box(c, "#C48F18", x + 34, y - 70, 12, 40); box(c, "#2A180B", x + 12, y - 32, 56, 32); }); }); },
  gala: (c) => { each(34, (i) => { const x = i * 62, g = c.createLinearGradient(x, 0, x + 62, 0); g.addColorStop(0, "#3C080F"); g.addColorStop(0.5, "#8C1A27"); g.addColorStop(1, "#4A0B13"); c.fillStyle = g; c.fillRect(x, 0, 63, H); }); each(17, (i) => { c.fillStyle = "#E6C274"; c.beginPath(); c.arc(60 + i * 124, 0, 64, 0, Math.PI); c.fill(); }); },
};
type Prop = [shape: "box" | "tube" | "ball" | "ring", at: [number, number, number], size: [number, number, number], color: string, /** It shines by itself. */ lit?: boolean];
/** Things on the floor, both sides of the screen: meters along the picture, up, and toward the camera. */
const pair = (p: Prop): Prop[] => [p, [p[0], [p[1][0], p[1][1], -p[1][2]], p[2], p[3], p[4]]];
const PROPS: Partial<Record<Package, Prop[]>> = {
  d3: [...pair(["box", [-1.5, 2.4, 6.6], [0.8, 4.8, 0.8], "#C9D0D6"]), ...pair(["box", [0.4, 1.3, 7.6], [0.7, 2.6, 0.7], "#E3E7EB"])],
  cbs: [...pair(["tube", [-0.6, 0.55, 5.9], [1.3, 1.1, 1.3], "#F5F0E4"]), ...pair(["tube", [-0.6, 1.13, 5.9], [1.5, 0.08, 1.5], "#E2662C"])],
  fox: [...pair(["box", [-1.8, 3, 6.4], [0.35, 6, 0.35], "#FFC93C"]), ["box", [-1.8, 5.9, 0], [0.4, 0.4, 13], "#FFC93C"]],
  nbc: [...pair(["tube", [-0.6, 1.7, 6.2], [0.06, 3.4, 0.06], "#2A2F3A"]), ...pair(["ball", [-0.6, 3.5, 6.2], [0.3, 0.3, 0.3], "#FFE9B8", true])],
  tnf: [["ring", [-1.8, 1.4, 0], [6.6, 6.6, 0.14], "#37C7FF", true], ["ring", [0.6, 1.4, 0], [7.6, 7.6, 0.1], "#0F6C9E", true]],
  espn: [...pair(["box", [-2, 3, 6.2], [0.12, 6, 0.12], "#FF2A36", true]), ...pair(["box", [-0.8, 0.5, 6.9], [1.6, 1, 2.2], "#1A1A1D"])],
  nfln: [...pair(["box", [-0.8, 0.9, 6.5], [0.1, 1.2, 1.9], "#0B1B36"]), ...pair(["box", [-0.72, 0.95, 6.5], [0.02, 1, 1.7], "#3C8A4A", true])],
  netflix: [...pair(["tube", [-0.2, 1.6, 6.3], [0.05, 3.2, 0.05], "#111"]), ...pair(["box", [-0.2, 3.3, 6.3], [0.5, 0.7, 0.9], "#FFB871", true])],
  yt: [...pair(["box", [-0.4, 0.4, 6.2], [1.1, 0.8, 2.2], "#2F6E8F"]), ...pair(["ball", [-1.6, 1.7, 7.3], [0.8, 1.2, 0.8], "#3C8A4A"])],
  hs: [["box", [0.3, 0.42, 5.9], [0.9, 0.84, 2.4], "#7A4E2C"], ["box", [0.3, 0.42, -5.9], [0.9, 0.84, 2.4], "#7A4E2C"]],
  college: [...pair(["tube", [-0.4, 0.6, 6.1], [0.75, 1.2, 0.75], "#F6F0E0"]), ...pair(["tube", [-0.4, 0.6, 6.1], [0.78, 0.25, 0.78], "#101B3C"])],
  gala: [...pair(["tube", [-0.6, 0.55, 5.8], [0.07, 1.1, 0.07], "#E6C274"]), ...pair(["ball", [-0.6, 1.15, 5.8], [0.13, 0.13, 0.13], "#E6C274"])],
};
export interface RoomSet { sheet: THREE.MeshBasicMaterial; things: THREE.Group; dispose: () => void }
export function roomOf(pack: Package): RoomSet {
  const c = document.createElement("canvas"); c.width = W; c.height = H; PAINT[pack](c.getContext("2d")!);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.MirroredRepeatWrapping; map.repeat.x = 3;
  // Out of focus and a stop down: it is a room, not another screen.
  const sheet = new THREE.MeshBasicMaterial({ map, color: pack === "one" || pack === "yt" || pack === "college" || pack === "hs" ? "#B8B8B8" : "#A0A0A0", fog: false }), things = new THREE.Group(), made: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [];
  for (const [shape, at, size, color, lit] of PROPS[pack] ?? []) {
    const g = shape === "box" ? new THREE.BoxGeometry(...size) : shape === "tube" ? new THREE.CylinderGeometry(size[0], size[2], size[1], 28) : shape === "ring" ? new THREE.TorusGeometry(size[0], size[2], 10, 64).rotateY(Math.PI / 2) : new THREE.SphereGeometry(1, 24, 16).scale(...size);
    const m = lit ? new THREE.MeshBasicMaterial({ color, toneMapped: false }) : new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: pack === "d3" || pack === "gala" ? 0.8 : 0.1 });
    const x = new THREE.Mesh(g, m); x.position.set(...at); things.add(x); made.push(g); mats.push(m);
  }
  return { sheet, things, dispose: () => { map.dispose(); sheet.dispose(); made.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); } };
}
