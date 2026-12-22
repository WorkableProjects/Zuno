/** The indoor places the menus visit: the tunnel, the locker room at the end of it, and the press box. Lit once, while building. */
import * as THREE from "three";
import { outward, TUNNEL, WALL, type Post } from "./bowl";
import { FIELD, readable, rng, type StadiumTeam, type V3 } from "./look";
import { dim, Mesher, tone, type Rgb } from "./mesher";
import { canvas, drawCrest, fitText } from "./paint";

export interface Plate {
  name: string;
  num: number;
}
interface Lamp {
  at: V3;
  color: Rgb;
  reach: number;
}
const baker = (ambient: Rgb, lamps: Lamp[]) => (p: V3, n: V3, c: Rgb): Rgb => {
  const sum: Rgb = [...ambient];
  for (const l of lamps) {
    const d: V3 = [l.at[0] - p[0], l.at[1] - p[1], l.at[2] - p[2]];
    const far = Math.hypot(...d) + 1e-4;
    const face = Math.max(0, (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / far) * 0.85 + 0.15;
    const k = face / (1 + (far / l.reach) ** 2);
    for (let i = 0; i < 3; i++) sum[i] += l.color[i] * k;
  }
  // Corners near the floor and ceiling hold a little dark.
  return [c[0] * sum[0], c[1] * sum[1], c[2] * sum[2]];
};

const STALLS = 16;
export class Rooms {
  readonly group = new THREE.Group();
  readonly inner = new THREE.Group();
  readonly press = new THREE.Group();
  readonly spots: Record<"tunnel" | "locker" | "press", { eye: V3; target: V3; fov: number }>;
  private g: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private floor: THREE.CanvasTexture;
  private trash: Array<{ dispose(): void }> = [];

  constructor(private team: StadiumTeam, posts: Post[], pressAt: { out: number; high: number }) {
    this.group.name = "rooms";
    const i = posts.findIndex((p) => p.tunnel);
    const z0 = posts[i].z;
    const z1 = posts[i + 1].z;
    // A hand's width inside the cut in the stand, so the two walls never share a plane.
    const lo = Math.min(z0, z1) + 0.12;
    const hi = Math.max(z0, z1) - 0.12;
    const mid = (lo + hi) / 2;
    const mouth = posts[i].x;
    const end = mouth - TUNNEL.deep;
    const H = TUNNEL.high;
    const one = tone(team.colors[0]);
    const two = tone(readable(team.colors[0], team.colors[1]));

    // ---------- Tunnel ----------
    const lamps: Lamp[] = [{ at: [mouth + 6, 5, mid], color: [1.9, 2, 2.1], reach: 7 }];
    const lights = new Mesher();
    for (let x = mouth - 9.5; x > end; x -= 5) {
      lamps.push({ at: [x, H - 0.3, mid], color: [1.3, 1.34, 1.36], reach: 2.6 });
      lights.box([x, H - 0.05, mid], [0.25, 0.08, 3.2], [2.4, 2.5, 2.6], 0, false);
    }
    const m = new Mesher();
    m.bake = baker([0.2, 0.21, 0.225], lamps);
    const wall = tone("#8D918E");
    const seg = 30;
    m.sheet([mouth + 0.2, 0.01, hi], [mouth + 0.2, 0.01, lo], [end, 0.01, lo], [end, 0.01, hi], tone("#5A5F60"), 8, seg);
    m.sheet([mouth - 8, H, lo], [mouth - 8, H, hi], [end, H, hi], [end, H, lo], tone("#565B5D"), 8, seg);
    for (const s of [0, 1]) {
      const z = s ? hi : lo;
      const w = (y0: number, y1: number, c: Rgb, off = 0) => {
        const q = z + (s ? -off : off);
        const a: V3 = [mouth, y0, q];
        const b: V3 = [end, y0, q];
        if (s) m.sheet(a, b, [end, y1, q], [mouth, y1, q], c, seg, 4);
        else m.sheet(b, a, [mouth, y1, q], [end, y1, q], c, seg, 4);
      };
      w(0, H, wall);
      // Team stripe along the tunnel.
      w(1.0, 2.05, one, 0.02);
      w(2.05, 2.17, two, 0.03);
      w(0.88, 1.0, two, 0.03);
      // Pipes under the ceiling.
      m.tube([[mouth - 8.2, H - 0.25, z + (s ? -0.3 : 0.3)], [end, H - 0.25, z + (s ? -0.3 : 0.3)]], 0.08, tone("#6B7173"), 6);
    }
    // Rope line posts at the mouth.
    for (const z of [lo + 0.5, hi - 0.5]) for (let k = 0; k < 4; k++) m.tube([[mouth - 1.5 - k * 2, 0, z], [mouth - 1.5 - k * 2, 1, z]], 0.035, tone("#B9BDBB"), 6);
    // Doorway at the end.
    const door = 1.5;
    for (const [a, b] of [[lo, mid - door], [mid + door, hi]]) m.sheet([end, 0, b], [end, 0, a], [end, H, a], [end, H, b], wall, 3, 5);
    m.sheet([end, 2.5, mid + door], [end, 2.5, mid - door], [end, H, mid - door], [end, H, mid + door], one, 4, 2);

    // ---------- Locker room ----------
    const back = end - TUNNEL.room;
    const wide = 7;
    const rl: Lamp[] = [];
    for (const x of [end - 3, end - 7.5, end - 12]) for (const s of [-1, 0, 1]) rl.push({ at: [x, H - 0.3, mid + s * 4.2], color: [0.98, 0.9, 0.78], reach: 2.7 });
    m.bake = baker([0.24, 0.225, 0.21], rl);
    const wood = tone("#7A5638");
    const dark = tone("#241C16");
    m.sheet([end, H, mid + wide], [back, H, mid + wide], [back, H, mid - wide], [end, H, mid - wide], tone("#4A4C4A"), 14, 14);
    for (const s of [-1, 1]) {
      const a: V3 = [end, 0, mid + s * wide];
      const b: V3 = [back, 0, mid + s * wide];
      const c: V3 = [back, H, mid + s * wide];
      const d: V3 = [end, H, mid + s * wide];
      if (s > 0) m.sheet(a, b, c, d, tone("#4B4E4C"), 14, 5);
      else m.sheet(b, a, d, c, tone("#4B4E4C"), 14, 5);
    }
    m.sheet([back, 0, mid + wide], [back, 0, mid - wide], [back, H, mid - wide], [back, H, mid + wide], one, 14, 5);
    m.sheet([end, 0, mid - wide], [end, 0, mid - door], [end, H, mid - door], [end, H, mid - wide], wall, 6, 5);
    m.sheet([end, 0, mid + door], [end, 0, mid + wide], [end, H, mid + wide], [end, H, mid + door], wall, 6, 5);
    // Ceiling ring of light in the shape of the room.
    for (const s of [-1, 1]) {
      lights.box([end - 7.5, H - 0.06, mid + s * 4.2], [10, 0.08, 0.22], [3, 2.8, 2.4], 0, false);
      lights.box([end - 7.5 + s * 5, H - 0.06, mid], [0.22, 0.08, 8.6], [3, 2.8, 2.4], 0, false);
    }
    const cloth = new Mesher();
    cloth.bake = baker([0.5, 0.48, 0.46], rl);
    const at = (x: number, z: number, turn: number, k: number) => {
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      // Local frame of one stall: u across, v out into the room.
      const P = (u: number, y: number, v: number): V3 => [x + u * c + v * s, y, z - u * s + v * c];
      const box = (u: number, y: number, v: number, size: V3, col: Rgb, to = m) => to.box(P(u, y, v), size, col, turn, false);
      const w = 1.62;
      for (const e of [-1, 1]) box((e * w) / 2, 1.25, 0.36, [0.06, 2.5, 0.72], wood);
      box(0, 1.25, 0.02, [w, 2.5, 0.04], dim(wood, 0.62));
      box(0, 0.24, 0.36, [w, 0.48, 0.72], dark);
      box(0, 0.51, 0.38, [w - 0.1, 0.07, 0.72], one);
      box(0, 1.78, 0.34, [w, 0.04, 0.64], wood);
      box(0, 2.42, 0.36, [w, 0.16, 0.74], wood);
      box(0, 2.24, 0.7, [w - 0.06, 0.2, 0.03], dark);
      lights.box(P(0, 2.32, 0.62), [w - 0.2, 0.025, 0.04], [2.6, 2.3, 1.8], turn, false);
      // Rail, then the shirt and its nameplate from the drawing.
      m.tube([P(-w / 2, 1.7, 0.3), P(w / 2, 1.7, 0.3)], 0.014, tone("#B9BDBB"), 5);
      const cx = k % 8;
      const cy = Math.floor(k / 8);
      const uv = (x0: number, y0: number, x1: number, y1: number) => [x0, 1 - y1, x1, 1 - y1, x1, 1 - y0, x0, 1 - y0];
      cloth.quad(P(-0.44, 0.78, 0.3), P(0.44, 0.78, 0.3), P(0.44, 1.7, 0.3), P(-0.44, 1.7, 0.3), [1, 1, 1], uv(cx / 8, cy / 4, (cx + 1) / 8, (cy + 1) / 4));
      const px = k % 4;
      const py = Math.floor(k / 4);
      cloth.quad(P(-0.6, 2.15, 0.72), P(0.6, 2.15, 0.72), P(0.6, 2.33, 0.72), P(-0.6, 2.33, 0.72), [2.4, 2.4, 2.4], uv(px / 4, 0.5 + py / 8, (px + 1) / 4, 0.5 + (py + 1) / 8));
      // Helmet on the shelf, shoes on the seat, bag underneath.
      const h = P(0, 1.96, 0.36);
      m.shape(new THREE.SphereGeometry(0.145, 16, 12).scale(0.92, 1, 1.1).rotateY(turn).translate(...h), dim(one, 1.5));
      m.shape(new THREE.SphereGeometry(0.1, 10, 8).rotateY(turn).translate(...P(0, 1.92, 0.44)), dark);
      for (const y of [1.93, 1.88]) m.tube([P(-0.12, y, 0.4), P(-0.08, y, 0.53), P(0.08, y, 0.53), P(0.12, y, 0.4)], 0.009, tone("#D8DAD4"), 4);
      box(0, 1.985, 0.36, [0.035, 0.26, 0.32], two);
      box(-0.45, 0.6, 0.45, [0.1, 0.1, 0.28], tone("#E3E5E0"));
      box(-0.31, 0.6, 0.45, [0.1, 0.1, 0.28], tone("#E3E5E0"));
      box(0.45, 0.64, 0.4, [0.4, 0.2, 0.3], dim(one, 0.6));
    };
    let k = 0;
    for (let n = 0; n < 6; n++) at(back + 0.02, mid + (2.5 - n) * 1.66, Math.PI / 2, k++);
    for (const s of [-1, 1]) for (let n = 0; n < 5; n++) at(end - 4.4 - n * 1.66, mid + s * (wide - 0.02), s > 0 ? Math.PI : 0, k++);
    // Bench in the middle.
    m.box([end - 8, 0.44, mid], [4.4, 0.08, 0.5], wood, 0, false);
    for (const s of [-1.8, 0, 1.8]) m.box([end - 8 + s, 0.2, mid], [0.1, 0.4, 0.4], dark);

    const basic = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const [c, g] = canvas(1024, 512);
    this.g = g;
    this.tex = new THREE.CanvasTexture(c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    const clothMat = new THREE.MeshBasicMaterial({ vertexColors: true, map: this.tex, alphaTest: 0.4, fog: false });
    // Carpet with the crest woven in.
    const [fc, fg] = canvas(1024, 1024);
    fg.fillStyle = "#4A5052";
    fg.fillRect(0, 0, 1024, 1024);
    const r = rng(4);
    for (let n = 0; n < 26000; n++) {
      fg.fillStyle = r() < 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.07)";
      fg.fillRect(r() * 1024, r() * 1024, 2, 2);
    }
    fg.strokeStyle = team.colors[0];
    fg.lineWidth = 26;
    fg.strokeRect(150, 150, 724, 724);
    fg.save();
    fg.translate(512, 512);
    fg.rotate(-Math.PI / 2);
    drawCrest(fg, team, 0, 0, 360);
    fg.restore();
    this.floor = new THREE.CanvasTexture(fc);
    this.floor.colorSpace = THREE.SRGBColorSpace;
    this.floor.anisotropy = 8;
    const fm = new Mesher();
    fm.bake = m.bake;
    fm.sheet([end, 0.005, mid + wide], [end, 0.005, mid - wide], [back, 0.005, mid - wide], [back, 0.005, mid + wide], [1.5, 1.5, 1.5], 14, 14);
    const floorMat = new THREE.MeshBasicMaterial({ vertexColors: true, map: this.floor, fog: false });
    const add = (to: THREE.Group, b: Mesher, mat: THREE.Material) => {
      const geo = b.geometry();
      const mesh = new THREE.Mesh(geo, mat);
      to.add(mesh);
      this.trash.push(geo);
    };
    add(this.inner, m, basic);
    add(this.inner, cloth, clothMat);
    add(this.inner, lights, basic);
    add(this.inner, fm, floorMat);
    this.trash.push(basic, clothMat, floorMat, this.tex, this.floor);

    // ---------- Press box ----------
    const px = FIELD.midX;
    const pz = (d: number) => FIELD.wide + WALL.side + d;
    const y = pressAt.high;
    const o = pressAt.out;
    const pm = new Mesher();
    const pl: Lamp[] = [{ at: [px - 0.6, y + 0.9, pz(o + 1.2)], color: [0.5, 0.42, 0.32], reach: 1.4 }, { at: [px + 1.1, y - 0.45, pz(o + 0.8)], color: [0.5, 0.68, 0.9], reach: 0.45 }];
    pm.bake = baker([0.3, 0.32, 0.36], pl);
    const frame = tone("#3A3E40");
    for (let n = -3; n <= 3; n++) pm.box([px + n * 3.1 - 1.55, y + 0.1, pz(o)], [0.07, 2.6, 0.12], frame, 0, false);
    pm.box([px, y + 1.42, pz(o)], [18, 0.3, 0.3], frame, 0, false);
    pm.box([px, y - 0.98, pz(o)], [18, 0.12, 0.25], frame, 0, false);
    // Desk with screens, a lamp, a mug and a play sheet.
    pm.sheet([px - 9, y - 0.86, pz(o + 1.5)], [px + 9, y - 0.86, pz(o + 1.5)], [px + 9, y - 0.86, pz(o + 0.15)], [px - 9, y - 0.86, pz(o + 0.15)], tone("#8A6B4E"), 60, 5);
    const glow = new Mesher();
    const screen = (dx: number, turn: number) => {
      pm.box([px + dx, y - 0.6, pz(o + 0.55)], [0.72, 0.44, 0.04], tone("#0E1011"), turn, false);
      pm.box([px + dx, y - 0.84, pz(o + 0.55)], [0.2, 0.05, 0.16], tone("#0E1011"), turn);
      let layer = 0.024;
      const face = (u: number, v: number, w: number, h: number, col: Rgb) => glow.box([px + dx + u * Math.cos(turn) + (layer += 0.006) * Math.sin(turn), y - 0.6 + v, pz(o + 0.55) - u * Math.sin(turn) + layer * Math.cos(turn)], [w, h, 0.004], col, turn, false);
      face(0, 0, 0.66, 0.38, [0.03, 0.05, 0.06]);
      face(-0.12, 0.04, 0.36, 0.24, [0.06, 0.24, 0.1]);
      face(0.2, 0.08, 0.16, 0.16, [0.3, 0.32, 0.33]);
      face(0, -0.14, 0.6, 0.05, [0.7, 0.55, 0.1]);
    };
    screen(0.72, -0.25);
    screen(1.5, -0.5);
    pm.box([px - 0.2, y - 0.85, pz(o + 0.72)], [0.3, 0.012, 0.4], tone("#D9DCD4"), 0.2);
    pm.tube([[px - 0.55, y - 0.86, pz(o + 0.55)], [px - 0.55, y - 0.76, pz(o + 0.55)]], 0.045, one, 10);
    add(this.press, pm, basic);
    add(this.press, glow, basic);
    this.group.add(this.inner, this.press);

    this.spots = {
      tunnel: { eye: [mouth - 12.5, 1.72, mid + 1.1], target: [mouth + 22, 3.4, mid + 3.5], fov: 50 },
      locker: { eye: [end - 1.6, 1.8, mid + 2.6], target: [back + 1, 1.15, mid - 1.1], fov: 52 },
      press: { eye: [px, y + 0.12, pz(o + 1.9)], target: [px + 1, 0, FIELD.midZ + 4], fov: 60 },
    };
    this.setNames([]);
  }

  /** Names over the stalls. The first six are the ones the camera faces. */
  setNames(list: Plate[]) {
    const { g, team } = this;
    const letters = readable(team.colors[0], team.colors[1]);
    g.clearRect(0, 0, 1024, 512);
    const nums = [12, 22, 81, 54, 97, 24, 66, 11, 88, 52, 33, 71, 5, 90, 28, 17];
    for (let k = 0; k < STALLS; k++) {
      const who = list[k] ?? { name: team.name, num: nums[k] };
      const x = (k % 8) * 128;
      const y = Math.floor(k / 8) * 128;
      g.save();
      g.translate(x, y);
      // Shirt.
      g.fillStyle = team.colors[0];
      g.beginPath();
      for (const [i, [a, b]] of [[44, 6], [84, 6], [108, 18], [124, 56], [103, 64], [97, 48], [98, 122], [30, 122], [31, 48], [25, 64], [4, 56], [20, 18]].entries()) i ? g.lineTo(a, b) : g.moveTo(a, b);
      g.closePath();
      g.fill();
      g.strokeStyle = letters;
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(116, 41);
      g.lineTo(98, 47);
      g.moveTo(12, 41);
      g.lineTo(30, 47);
      g.stroke();
      g.fillStyle = "rgba(0,0,0,0.35)";
      g.beginPath();
      g.ellipse(64, 6, 17, 9, 0, 0, 7);
      g.fill();
      g.fillStyle = letters;
      fitText(g, who.name.toUpperCase(), 64, 28, 52, 9, "tall", 0.06);
      fitText(g, String(who.num), 64, 72, 54, 56, "block");
      g.restore();
      const px = (k % 4) * 256;
      const py = 256 + Math.floor(k / 4) * 64;
      g.fillStyle = "#0E1110";
      g.fillRect(px, py, 256, 64);
      g.fillStyle = team.colors[0];
      g.fillRect(px, py, 58, 64);
      g.fillStyle = letters;
      fitText(g, String(who.num), px + 29, py + 32, 44, 36, "block");
      g.fillStyle = "#F2F3EF";
      fitText(g, who.name.toUpperCase(), px + 157, py + 32, 176, 32, "tall", 0.05);
    }
    this.tex.needsUpdate = true;
  }
  dispose() {
    for (const t of this.trash) t.dispose();
  }
}
/** Mouth of the tunnel, cut through the front rows. */
export function tunnelCut(m: Mesher, p: Post, q: Post, stand: (row: number) => [number, number], steel: Rgb, team: Rgb) {
  const [o, h] = stand(TUNNEL.rows);
  const rail = h + 0.9;
  // Wall above the opening, facing the field.
  m.quad(outward(p, o, TUNNEL.high), outward(q, o, TUNNEL.high), outward(q, o, rail), outward(p, o, rail), team);
  m.quad(outward(p, o, rail), outward(q, o, rail), outward(q, o + 0.25, rail), outward(p, o + 0.25, rail), steel);
  // Its two sides follow the slope of the seats.
  for (const [who, flip] of [[p, false], [q, true]] as const) for (let r = 0; r < TUNNEL.rows; r++) {
    const [a, ya] = stand(r);
    const [b, yb] = stand(r + 1);
    const c: [V3, V3, V3, V3] = [outward(who, r ? a : 0, 0), outward(who, b, 0), outward(who, b, yb + 0.9), outward(who, r ? a : 0, ya + 0.9)];
    if (flip) m.quad(c[1], c[0], c[3], c[2], steel);
    else m.quad(c[0], c[1], c[2], c[3], steel);
  }
}
