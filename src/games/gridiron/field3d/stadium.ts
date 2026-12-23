/** The whole stadium: seats, crowd, posts, lights, screens, sidelines. Every team gets its own from the seed and market. */
import * as THREE from "three";
import { YARD } from "../sim/physics/units";
import { decksAt, outward, planBowl, rimAt, ring, rowAt, standHeight, WALL, type BowlPlan, type Deck, type Post } from "./bowl";
import { Crowd, SEAT } from "./crowd";
import { Sidelines } from "./sideline";
import { clamp, FIELD, readable, type Quality, type StadiumTeam, type TimeOfDay, type V3 } from "./look";
import { dim, Mesher, tone, type Rgb } from "./mesher";
import { canvas, drawCrest, fitText, loadFonts } from "./paint";
import { Rooms, tunnelCut, type Plate } from "./rooms";
import { Surroundings } from "./surroundings";
import { airFor, weatherFor, type Weather } from "./weather";

export interface StadiumOptions {
  team: StadiumTeam;
  away?: StadiumTeam;
  dome?: boolean;
  seed?: number;
  quality?: Quality;
  timeOfDay?: TimeOfDay;
  weather?: Weather;
}
/** Where the sun or the main bank of lights is, as a direction. */
export const SUN: Record<TimeOfDay, V3> = { day: [0.42, 0.78, 0.46], dusk: [0.72, 0.42, 0.55], night: [0.34, 0.86, 0.4] };
/** Three times wider than tall. */
export const SCREEN = { w: 1200, h: 400 } as const;

const GLOW_V = /* glsl */ `
attribute vec4 at;
uniform float uGrow;
varying vec2 vQ;
varying float vFace;
void main() {
  vQ = position.xy;
  vec4 v = viewMatrix * vec4(at.xyz, 1.);
  v.xy += position.xy * at.w * uGrow;
  v.z += 1.5;
  // Lamps shine toward the field, so there is nothing to see from behind.
  vec2 inn = normalize(vec2(54.86, 24.38) - at.xz), cam = normalize(cameraPosition.xz - at.xz);
  vFace = smoothstep(-.15, .35, dot(inn, cam));
  gl_Position = projectionMatrix * v;
}`;
const GLOW_F = /* glsl */ `
uniform vec3 uColor;
varying vec2 vQ;
varying float vFace;
void main() {
  float d = length(vQ);
  float a = exp(-d * d * 22.) * .9 + exp(-d * 5.) * .22;
  a *= smoothstep(1., .55, d);
  gl_FragColor = vec4(uColor * a * vFace, 1.);
  #include <colorspace_fragment>
}`;
const FLAG_V = /* glsl */ `
attribute vec3 at, tint;
uniform vec3 uWind;
uniform float uTime;
varying vec3 vC;
varying float vS;
#include <fog_pars_vertex>
void main() {
  float force = length(uWind.xz);
  vec2 dir = force > .05 ? uWind.xz / force : vec2(1., 0.);
  float fly = clamp(force / 6., .12, 1.);
  float u = position.x;
  float wave = sin(u * 5.5 - uTime * (3. + force * .9) + at.x) * .16 * u * (.4 + fly);
  vec3 p = at;
  p.xz += dir * u * 2.6 * fly + vec2(-dir.y, dir.x) * (wave * 1.6 + u * .25 * (1. - fly));
  p.y += (position.y - .5) * 1.5 - u * (1. - fly) * 1.7;
  vC = tint;
  vS = .8 + 1.6 * wave;
  vec4 mvPosition = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FLAG_F = /* glsl */ `
uniform vec3 uLight;
varying vec3 vC;
varying float vS;
#include <fog_pars_fragment>
void main() {
  gl_FragColor = vec4(vC * uLight * vS, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export class Stadium {
  readonly group = new THREE.Group();
  readonly plan: BowlPlan;
  readonly posts = ring();
  readonly rim: number;
  readonly dome: boolean;
  readonly rooms: Rooms;
  readonly sidelines: Sidelines;
  readonly seed: number;
  private crowd: Crowd;
  private around: Surroundings;
  private lamps: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private panes: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private ribbon: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private ribbonArt: THREE.CanvasTexture;
  private screen: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private screenArt: THREE.CanvasTexture;
  private own: [HTMLCanvasElement, CanvasRenderingContext2D];
  private borrowed = false;
  private glow: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private flags: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private uprights: THREE.Mesh[];
  private hype = 0;
  private base = 0.12;
  private trash: Array<{ dispose(): void }> = [];
  private gone = false;
  private wind = new THREE.Vector3();
  private sun = new THREE.Vector3();

  constructor(private o: StadiumOptions) {
    const { team } = o;
    const away = o.away ?? team;
    this.seed = o.seed ?? team.id ?? 1;
    this.dome = !!o.dome;
    this.plan = planBowl(this.seed, team.market ?? "Medium", this.dome);
    this.rim = Math.max(...this.posts.map((p) => rimAt(this.plan, p)[1]));
    this.group.name = "stadium";
    const lights: Array<[number, number, number, number]> = [];
    const built = this.build(lights);

    this.mesh(built.shell, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), "shell");
    this.addSeats(built.seats);
    this.uprights = built.posts.map((m, i) => {
      const u = this.mesh(m, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }), i ? "uprights right" : "uprights left");
      u.castShadow = true;
      return u;
    });
    const props = this.mesh(built.metal, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide }), "props");
    props.castShadow = true;
    this.lamps = this.mesh(built.lamps, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }), "lamps");
    this.panes = this.mesh(built.panes, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), "windows");
    this.ribbonArt = this.texture(this.ribbonCanvas());
    this.ribbonArt.wrapS = THREE.RepeatWrapping;
    this.ribbon = this.mesh(built.ribbon, new THREE.MeshBasicMaterial({ map: this.ribbonArt, side: THREE.DoubleSide }), "ribbon");
    this.own = canvas(SCREEN.w, SCREEN.h);
    this.screenArt = this.texture(this.own[0]);
    this.screen = this.mesh(built.screens, new THREE.MeshBasicMaterial({ map: this.screenArt }), "screens");

    this.crowd = new Crowd(this.plan, this.posts, team, away, this.seed);
    this.sidelines = new Sidelines(team, away, this.seed);
    const low = rowAt(decksAt(this.plan, { ...this.posts[0], end: 0, nx: 0, tunnel: false }).lower, this.plan.lower);
    this.rooms = new Rooms(team, this.posts, { out: low[0] - 3, high: low[1] + 2.3 });
    this.around = new Surroundings(this.seed, this.plan.market);
    this.glow = this.makeGlow(lights);
    this.flags = this.makeFlags();
    this.group.add(this.crowd.mesh, this.sidelines.group, this.rooms.group, this.around.group, this.glow, this.flags);
    this.drawScreen();
    this.quality(o.quality ?? "high");
    this.set(o.timeOfDay ?? "night", o.weather ?? weatherFor("clear", this.seed));
    void loadFonts().then(() => {
      if (this.gone) return;
      this.ribbonArt.image = this.ribbonCanvas();
      this.ribbonArt.needsUpdate = true;
      if (!this.borrowed) this.drawScreen();
      this.rooms.setNames(this.names);
    });
  }
  private names: Plate[] = [];

  private mesh<M extends THREE.Material>(m: Mesher, mat: M, name: string) {
    const geo = m.geometry();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.trash.push(geo, mat);
    return mesh;
  }
  private texture(c: HTMLCanvasElement) {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    this.trash.push(t);
    return t;
  }

  private build(glows: Array<[number, number, number, number]>) {
    const { plan, posts } = this;
    const { team } = this.o;
    const shell = new Mesher();
    const seats = new Mesher();
    const metal = new Mesher();
    const lamps = new Mesher();
    const panes = new Mesher();
    const ribbon = new Mesher();
    const screens = new Mesher();
    const steel = tone({ pale: "#B9BDB9", dark: "#4E5456", brick: "#8A5B48" }[plan.steel]);
    const concrete = tone("#838784");
    const shade = tone("#3A3E40");
    const one = tone(team.colors[0]);
    const two = tone(team.colors[1]);
    const seatColor = (i: number, deck: number): Rgb => {
      if (plan.seats === "one") return one;
      if (plan.seats === "two") return deck ? two : one;
      if (plan.seats === "grey") return tone("#59605F");
      return [one, two, tone("#59605F")][(i + deck) % 3];
    };
    const n = posts.length;
    let along = 0;
    type Edge = [number, number];
    for (let i = 0; i < n; i++) {
      const p = posts[i];
      const q = posts[(i + 1) % n];
      const dp = decksAt(plan, p);
      const dq = decksAt(plan, q);
      const wide = Math.hypot(q.x - p.x, q.z - p.z);
      const strip = (m: Mesher, a: Edge, b: Edge, c: Edge, d: Edge, col: Rgb | [Rgb, Rgb, Rgb, Rgb], uv?: number[]) =>
        m.quad(outward(p, ...a), outward(q, ...b), outward(q, ...c), outward(p, ...d), col, uv);
      const flat = (m: Mesher, a: Edge, d: Edge, col: Rgb | [Rgb, Rgb, Rgb, Rgb], uv?: number[]) => strip(m, a, a, d, d, col, uv);

      if (!p.tunnel) {
        // Padded wall with a white rail and a gap between pads.
        flat(shell, [0, 0], [0, WALL.high], [dim(one, 0.55), dim(one, 0.55), one, one]);
        flat(shell, [0, WALL.high], [0, WALL.high + 0.1], tone("#D9DBD6"));
        flat(shell, [0, WALL.high + 0.1], [0.45, WALL.high + 0.1], concrete);
      } else tunnelCut(shell, p, q, (r) => rowAt(dq.lower, r), concrete, one);

      const surface = (a: Deck, b: Deck, deck: number) => {
        const rows = Math.min(a.rows, b.rows);
        const cut = 5;
        const col = seatColor(Math.floor(i / 3), deck);
        for (let k = 0; k < cut; k++) {
          const r0 = a.first + ((rows - a.first) * k) / cut;
          const r1 = a.first + ((rows - a.first) * (k + 1)) / cut;
          const under = (r: number) => (deck === 0 && r > rows - 8 && dp.upper ? 0.5 : 1);
          const c0 = dim(col, under(r0));
          const c1 = dim(col, under(r1));
          const [o0, h0] = rowAt(a, r0);
          const [o1, h1] = rowAt(a, r1);
          const far0 = wide / SEAT;
          const s = i % 3 === 0 ? 0 : 1000;
          flat(seats, [o0, h0], [o1, h1], [c0, c0, c1, c1], [s, r0, s + far0, r0, s + far0, r1, s, r1]);
        }
      };
      surface(dp.lower, dq.lower, 0);
      if (dp.club && dq.club) surface(dp.club, dq.club, 1);
      if (dp.upper && dq.upper) surface(dp.upper, dq.upper, 2);

      // What is above and behind the last row of each deck.
      const stack = [dp.lower, dp.club && dq.club ? dp.club : null, dp.upper && dq.upper ? dp.upper : null].filter((d): d is Deck => !!d);
      const twin = [dq.lower, dp.club && dq.club ? dq.club : null, dp.upper && dq.upper ? dq.upper : null].filter((d): d is Deck => !!d);
      stack.forEach((d, k) => {
        const rows = Math.min(d.rows, twin[k].rows);
        const [o, h] = rowAt(d, rows);
        const next = stack[k + 1];
        if (next) {
          // Walkway, then a band of suites with lit glass, then the deck above.
          const top = next.high - 1.05;
          flat(shell, [o, h], [o, h + 0.7], shade);
          const lit = [0.85, 0.66, 0.44] as Rgb;
          const cells = Math.max(1, Math.round(wide / 1.5));
          flat(shell, [o, h + 0.7], [o, top], tone("#1B1E20"));
          for (let w = 0; w < cells; w++) {
            const u0 = (w + 0.06) / cells;
            const u1 = (w + 0.94) / cells;
            const at = (u: number, y: number): V3 => {
              const a = outward(p, o - 0.06, y);
              const b = outward(q, o - 0.06, y);
              return [a[0] + (b[0] - a[0]) * u, y, a[2] + (b[2] - a[2]) * u];
            };
            const on = 0.16 + 0.84 * Math.abs(Math.sin(i * 12.9 + w * 4.7 + k)) ** 1.6;
            panes.quad(at(u0, h + 0.85), at(u1, h + 0.85), at(u1, top - 0.5), at(u0, top - 0.5), [dim(lit, on * 0.3), dim(lit, on * 0.3), dim(lit, on * 0.9), dim(lit, on * 0.9)]);
          }
          flat(shell, [o, top], [next.out, top], [shade, shade, dim(shade, 0.7), dim(shade, 0.7)]);
          const u0 = along / 48;
          const u1 = (along + wide) / 48;
          flat(shell, [next.out, top], [next.out, next.high + 0.35], tone("#16191A"));
          flat(ribbon, [next.out - 0.05, top + 0.08], [next.out - 0.05, next.high + 0.22], [1, 1, 1], [u0, 0, u1, 0, u1, 1, u0, 1]);
          flat(shell, [next.out, next.high + 0.35], [next.out + 0.3, next.high + 0.35], concrete);
          return;
        }
        // Back wall, its coping, and the outside of the building.
        flat(shell, [o, h], [o, h + 1.5], concrete);
        flat(shell, [o, h + 1.5], [o + 0.8, h + 1.5], tone("#C6C9C5"));
        const rib = i % 2 ? 1 : 0.86;
        flat(shell, [o + 0.8, h + 1.5], [o + 2.2, 0], [dim(steel, rib), dim(steel, rib), dim(steel, rib * 0.4), dim(steel, rib * 0.4)]);
      });
      // Close the side of a deck where the next piece has none.
      for (const [a, b, who] of [[dp.upper, dq.upper, p], [dq.upper, dp.upper, q], [dp.club, dq.club, p], [dq.club, dp.club, q]] as Array<[Deck | null, Deck | null, Post]>) {
        if (!a || b) continue;
        const [o, h] = rowAt(a, a.rows);
        shell.quad(outward(who, a.out, a.high - 1), outward(who, o + 0.8, a.high - 1), outward(who, o + 0.8, h + 1.5), outward(who, a.out, a.high + 0.4), concrete);
        shell.quad(outward(who, a.out + 1.8, 0), outward(who, o + 2, 0), outward(who, o + 0.8, a.high - 1), outward(who, a.out + 1.8, a.high - 1), dim(concrete, 0.7));
      }
      along += wide;

      // ---------- Roof over the seats ----------
      const over = plan.canopy && dp.upper && dq.upper && p.end < 0.92 && q.end < 0.92;
      if (over) {
        const [bo, bh] = [rimAt(plan, p)[0] + 3, this.rim + 6.5];
        const front = dp.upper!.out + 1.5;
        const fh = bh + 3.2;
        const pale = tone("#C9CDCB");
        flat(shell, [front, fh + 0.9], [bo, bh + 0.7], [pale, pale, dim(pale, 0.8), dim(pale, 0.8)]);
        flat(shell, [bo, bh], [front, fh], [dim(shade, 0.8), dim(shade, 0.8), dim(pale, 0.55), dim(pale, 0.55)]);
        flat(shell, [front, fh], [front, fh + 0.9], pale);
        flat(shell, [bo, bh + 0.7], [bo, bh], pale);
        if (i % 2 === 0) {
          shell.tube([outward(p, bo - 1, 0), outward(p, bo - 0.5, bh)], 0.45, pale, 6);
          shell.tube([outward(p, bo - 1, bh - 5), outward(p, (bo + front) / 2, (bh + fh) / 2 - 0.2)], 0.22, pale, 5);
          shell.tube([outward(p, bo, bh - 0.3), outward(p, front, fh - 0.5)], 0.2, pale, 5);
        }
        // Lights along the lip.
        for (let k = 0; k < 2; k++) {
          const u = 0.25 + k * 0.5;
          const a = outward(p, front + 0.3, fh - 0.25);
          const b = outward(q, front + 0.3, fh - 0.25);
          const at: V3 = [a[0] + (b[0] - a[0]) * u, a[1], a[2] + (b[2] - a[2]) * u];
          lamps.box(at, [0.7, 0.35, Math.min(2.4, wide * 0.4)], [5, 5.2, 5.6], Math.atan2(-p.nz, p.nx), false);
          if (k === 0 && i % 2 === 0) glows.push([at[0], at[1], at[2], 5]);
        }
      }
      if (plan.shape === "dome") this.domePiece(shell, lamps, panes, glows, i, p, q);
    }

    // ---------- Towers ----------
    if (!plan.canopy && plan.shape !== "dome") {
      const high = this.rim + 17;
      for (const k of [11, 25, 39, 55, 69, 83]) {
        const p = posts[k % n];
        const [o] = rimAt(plan, p);
        const at = outward(p, o + 5, 0);
        const w = 1.3;
        for (const [a, b] of [[-w, -w], [w, -w], [w, w], [-w, w]]) shell.tube([[at[0] + a * 1.5, 0, at[2] + b * 1.5], [at[0] + a * 0.6, high, at[2] + b * 0.6]], 0.16, steel, 4);
        for (let y = 8; y < high - 3; y += 6) {
          const s = 1.5 - (0.9 * y) / high;
          shell.box([at[0], y, at[2]], [w * 2 * s, 0.14, w * 2 * s], dim(steel, 0.8), 0, false);
        }
        // Six rows of lamps in a frame, tipped toward the field.
        const inn = new THREE.Vector3(FIELD.midX - at[0], -high * 0.9, FIELD.midZ - at[2]).normalize();
        const side = new THREE.Vector3().crossVectors(inn, new THREE.Vector3(0, 1, 0)).normalize();
        const up = new THREE.Vector3().crossVectors(side, inn).normalize();
        const point = (u: number, v: number, f: number): V3 => {
          const q = new THREE.Vector3(at[0], high + 2, at[2]).addScaledVector(side, u).addScaledVector(up, v).addScaledVector(inn, f);
          return [q.x, q.y, q.z];
        };
        const panel = (m: Mesher, u0: number, v0: number, u1: number, v1: number, f: number, c: Rgb) => m.quad(point(u0, v0, f), point(u1, v0, f), point(u1, v1, f), point(u0, v1, f), c);
        panel(shell, -6.2, -3.4, 6.2, 3.4, 0, tone("#202426"));
        for (let a = 0; a < 9; a++) for (let b = 0; b < 5; b++) panel(lamps, -5.9 + a * 1.32, -3.1 + b * 1.27, -4.8 + a * 1.32, -2.05 + b * 1.27, 0.2, [5, 5.2, 5.6]);
        glows.push([...point(0, 0, 0.6), 15]);
      }
    }

    // ---------- Big screens ----------
    const size = { Small: 24, Medium: 30, Large: 39 }[plan.market];
    for (const end of [1, -1]) {
      const p = posts[end > 0 ? 3 : 33 + 14];
      const open = decksAt(plan, { ...p, tunnel: false });
      const w = end > 0 ? size : size * 0.72;
      const h = w / 3;
      const [ro, rh] = rimAt(plan, { ...p, tunnel: false });
      let out = ro + 1.5;
      let low = rh + 1.6;
      if (plan.shape === "dome") {
        out = (open.upper?.out ?? ro) - 6;
        low = rh + 1.5;
      } else if (!open.upper) low = rh + 3.5;
      const x = FIELD.midX + end * (FIELD.long / 2 + WALL.end + out);
      const z = FIELD.midZ;
      const face = -end;
      // Seen from the field: u runs left to right.
      const sx = (u: number, y: number, f: number): V3 => [x + f * face, y, z + (face < 0 ? u : -u)];
      screens.quad(sx(-w / 2, low, 0.8), sx(w / 2, low, 0.8), sx(w / 2, low + h, 0.8), sx(-w / 2, low + h, 0.8), [1, 1, 1]);
      shell.box([x, low + h / 2, z], [0.7, h + 1.4, w + 1.4], tone("#15181A"), 0, false);
      shell.box([x + face * 0.1, low + h + 1.6, z], [0.7, 1.7, w * 0.55], one, 0, false);
      if (plan.shape === "dome") for (const s of [-0.35, 0.35]) shell.tube([[x, low + h, z + s * w], [x, low + h + 14, z + s * w]], 0.12, steel, 4);
      else for (const s of [-0.36, 0.36]) shell.tube([[x - face * 0.8, 0, z + s * w], [x - face * 0.8, low + h, z + s * w]], 0.5, steel, 6);
      glows.push([x + face, low + h / 2, z, 0.01]);
    }

    const uprights = this.goalposts(one);
    this.props(metal, one);
    return { shell, seats, metal, posts: uprights, lamps, panes, ribbon, screens };
  }

  /** One slice of the dome: roof panels, the truss under them and the lights that hang from it. */
  private domePiece(shell: Mesher, lamps: Mesher, panes: Mesher, glows: Array<[number, number, number, number]>, i: number, p: Post, q: Post) {
    const base = this.rim + 5;
    const rise = 17;
    const inner = 0.4;
    const at = (who: Post, k: number, drop = 0): V3 => {
      const [o] = rimAt(this.plan, who);
      const e = outward(who, o + 2, 0);
      const y = base + rise * (1 - ((k - inner) / (1 - inner)) ** 2) - drop;
      return [FIELD.midX + (e[0] - FIELD.midX) * k, y, FIELD.midZ + (e[2] - FIELD.midZ) * k];
    };
    const skin = tone("#A9B0B2");
    const steps = [1, 0.86, 0.72, 0.56, inner];
    const [ro, rh] = rimAt(this.plan, p);
    shell.quad(outward(p, ro + 2, rh), outward(q, ro + 2, rh), at(q, 1), at(p, 1), dim(skin, 0.5));
    for (let k = 0; k < 4; k++) {
      const a = 0.6 + 0.12 * k + (i % 2) * 0.1;
      shell.quad(at(p, steps[k]), at(q, steps[k]), at(q, steps[k + 1]), at(p, steps[k + 1]), [dim(skin, a), dim(skin, a), dim(skin, a + 0.1), dim(skin, a + 0.1)]);
    }
    // Pale skylight in the middle.
    const c: V3 = [FIELD.midX, base + rise + 0.5, FIELD.midZ];
    panes.quad(at(p, inner), at(q, inner), c, c, [0.34, 0.42, 0.54]);
    const steel = tone("#C3C8C8");
    if (i % 4 === 0) {
      shell.tube(steps.map((k) => at(p, k, 1.6)), 0.28, steel, 5);
      shell.tube([at(p, inner, 1.6), [FIELD.midX, base + rise - 1.6, FIELD.midZ]], 0.2, steel, 5);
      for (let k = 0; k < 4; k++) shell.tube([at(p, steps[k], 1.6), at(p, (steps[k] + steps[k + 1]) / 2, 0.1), at(p, steps[k + 1], 1.6)], 0.12, steel, 4);
    }
    for (const k of [0.72, inner]) shell.tube([at(p, k, 1.6), at(q, k, 1.6)], 0.3, steel, 5);
    if (i % 2 === 0) {
      const l = at(p, 0.72, 2.4);
      lamps.box(l, [1.7, 0.3, 1.7], [5, 5.2, 5.5], 0, false);
      if (i % 4 === 0) glows.push([...l, 5.5]);
    }
  }

  /** Crossbar 10 ft up and 18 ft 6 in wide, uprights 35 ft above it, on a post set back behind the end line. */
  private goalposts(pad: Rgb): Mesher[] {
    const gold = tone("#F2C218", 1.15);
    const bar = 3.048;
    const half = 5.6388 / 2;
    return [-1, 1].map((e) => {
      const m = new Mesher();
      const x = e < 0 ? 0 : FIELD.long;
      const z = FIELD.midZ;
      const back = x + e * 2.0;
      const bend: V3[] = [[back, 0, z], [back, 1.9, z]];
      for (let k = 1; k <= 6; k++) {
        const a = (k / 6) * (Math.PI / 2);
        bend.push([back - e * (1 - Math.cos(a)) * 1.15, 1.9 + Math.sin(a) * (bar - 1.9), z]);
      }
      bend.push([x, bar, z]);
      m.tube(bend, 0.085, gold, 10);
      m.tube([[x, bar, z - half], [x, bar, z + half]], 0.075, gold, 10);
      for (const s of [-1, 1]) {
        m.tube([[x, bar - 0.07, z + s * half], [x, bar + 10.668, z + s * half]], 0.052, gold, 8);
      }
      m.tube([[back, 0, z], [back, 1.85, z]], 0.24, pad, 12);
      return m;
    });
  }

  /** Pylons, benches, water tables and the like. */
  private props(m: Mesher, one: Rgb) {
    const orange: Rgb = [0.95, 0.23, 0.02];
    const y = 0.23;
    for (const x of [0, 10, 110, 120]) for (const s of [0, 1]) {
      const out = x === 0 ? -0.05 : x === 120 ? 0.05 : 0;
      m.box([x * YARD + out, y, s ? FIELD.wide + 0.05 : -0.05], [0.1, 0.46, 0.1], orange);
    }
    for (const x of [-0.05, FIELD.long + 0.05]) for (const s of [-1, 1]) m.box([x, y, FIELD.midZ + s * 2.82], [0.1, 0.46, 0.1], orange);
    for (const s of [0, 1]) {
      const z = (d: number) => (s ? FIELD.wide + d : -d);
      for (let k = 0; k < 6; k++) {
        const x = (37.5 + k * 9) * YARD;
        m.box([x, 0.46, z(8.4)], [5.2, 0.07, 0.42], tone("#B4B9B8"));
        m.box([x, 0.82, z(8.72)], [5.2, 0.42, 0.06], one);
        for (const e of [-2.2, 0, 2.2]) m.box([x + e, 0.22, z(8.4)], [0.08, 0.44, 0.4], tone("#6B7173"));
      }
      for (let k = 0; k < 3; k++) {
        const x = (44.5 + k * 15.5) * YARD;
        m.box([x, 0.4, z(9.6)], [2, 0.8, 0.7], tone("#2A2F31"));
        for (const e of [-0.6, 0, 0.6]) {
          m.tube([[x + e, 0.8, z(9.6)], [x + e, 1.28, z(9.6)]], 0.17, tone("#D8622A"), 8);
          m.tube([[x + e, 1.28, z(9.6)], [x + e, 1.33, z(9.6)]], [0.17, 0.1], tone("#E9EBE4"), 8);
        }
      }
      // Kicking net and equipment trunks.
      m.box([(82) * YARD, 0.45, z(9.4)], [1.8, 0.9, 0.8], dim(one, 0.6));
      m.box([(36) * YARD, 0.45, z(9.8)], [1.6, 0.9, 0.8], tone("#1D2122"));
    }
  }

  private addSeats(m: Mesher) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vRow;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRow = uv;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vRow;").replace("#include <color_fragment>", `
        vec2 w = max(fwidth(vRow), vec2(1e-4));
        float r = fract(vRow.y), k = clamp(1.4 - w.y * 1.2, 0., 1.);
        float back = smoothstep(.38 - w.y * .5, .38 + w.y * .5, r);
        float gap = abs(fract(vRow.x) - .5);
        float seat = smoothstep(.5, .5 - max(.06, w.x), gap + .04);
        vec3 step_ = vec3(.075, .078, .08), chair = vColor.rgb * (.65 + .5 * smoothstep(.38, 1., r)) * mix(1., seat, clamp(1. - w.x, 0., 1.));
        vec3 c = mix(mix(step_, vColor.rgb, .6), mix(step_ * (.5 + r), chair, back), k);
        float stairs = vRow.x < 500. ? 1. - smoothstep(2. - w.x, 2., vRow.x) : 0.;
        float edge_ = mix(.55, 1. - .45 * smoothstep(.0, .12, abs(fract(vRow.y * 2.) - .06)), k);
        c = mix(c, vec3(.3, .3, .28) * edge_, stairs);
        diffuseColor.rgb = c;`);
    };
    this.mesh(m, mat, "seats");
  }

  private ribbonCanvas() {
    const { team } = this.o;
    const [c, g] = canvas(2048, 56);
    const two = readable(team.colors[0], team.colors[1]);
    g.fillStyle = team.colors[0];
    g.fillRect(0, 0, 2048, 56);
    const words = [team.name.toUpperCase(), team.city.toUpperCase()];
    for (let k = 0; k < 4; k++) {
      const x = k * 512;
      g.fillStyle = two;
      fitText(g, words[k % 2], x + 256, 28, 300, 34, "tall", 0.12);
      g.save();
      g.globalAlpha = 0.9;
      for (const e of [56, 456]) {
        g.beginPath();
        g.moveTo(x + e - 26, 50);
        g.lineTo(x + e - 6, 6);
        g.lineTo(x + e + 6, 6);
        g.lineTo(x + e - 14, 50);
        g.moveTo(x + e, 50);
        g.lineTo(x + e + 20, 6);
        g.lineTo(x + e + 32, 6);
        g.lineTo(x + e + 12, 50);
        g.fill();
      }
      g.restore();
    }
    return c;
  }

  /** Default picture: the two teams facing off. */
  private drawScreen() {
    const { team } = this.o;
    const away = this.o.away ?? team;
    const [, g] = this.own;
    const { w, h } = SCREEN;
    for (const [t, x0, s] of [[team, 0, 1], [away, w / 2, -1]] as const) {
      const f = g.createLinearGradient(x0, 0, x0 + w / 2, h);
      f.addColorStop(0, t.colors[0]);
      f.addColorStop(1, shadeHex(t.colors[0], 0.45));
      g.fillStyle = f;
      g.fillRect(x0, 0, w / 2, h);
      const two = readable(t.colors[0], t.colors[1]);
      g.save();
      g.globalAlpha = 0.18;
      g.fillStyle = two;
      for (let k = 0; k < 4; k++) {
        const x = x0 + w / 4 + s * (k * 34 - 250);
        g.beginPath();
        g.moveTo(x, h);
        g.lineTo(x + 90, 0);
        g.lineTo(x + 104, 0);
        g.lineTo(x + 14, h);
        g.fill();
      }
      g.restore();
      if (away !== team || x0 === 0) {
        drawCrest(g, t, x0 + w / 4, h * 0.4, 218);
        g.fillStyle = two;
        fitText(g, t.name.toUpperCase(), x0 + w / 4, h * 0.84, 460, 54, "tall", 0.05);
      }
    }
    if (away === team) {
      g.fillStyle = readable(team.colors[0], team.colors[1]);
      fitText(g, team.city.toUpperCase(), w * 0.74, h * 0.36, 500, 60, "tall", 0.05);
      fitText(g, team.name.toUpperCase(), w * 0.74, h * 0.66, 500, 90, "tall", 0.03);
    } else {
      g.fillStyle = "#0C0F0D";
      g.beginPath();
      g.moveTo(w / 2 - 34, h);
      g.lineTo(w / 2 + 10, 0);
      g.lineTo(w / 2 + 34, 0);
      g.lineTo(w / 2 - 10, h);
      g.fill();
    }
    this.screenArt.needsUpdate = true;
  }

  private makeGlow(at: Array<[number, number, number, number]>) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute("at", new THREE.InstancedBufferAttribute(Float32Array.from(at.flat()), 4));
    g.instanceCount = at.length;
    const mat = new THREE.ShaderMaterial({ vertexShader: GLOW_V, fragmentShader: GLOW_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uColor: { value: new THREE.Color() }, uGrow: { value: 1 } } });
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    m.renderOrder = 8;
    m.name = "glow";
    this.trash.push(g, mat);
    return m;
  }

  private makeFlags() {
    const g = new THREE.InstancedBufferGeometry();
    const plane = new THREE.PlaneGeometry(1, 1, 10, 1).translate(0.5, 0.5, 0);
    g.index = plane.index;
    g.setAttribute("position", plane.getAttribute("position"));
    const at: number[] = [];
    const tint: number[] = [];
    const poles = new Mesher();
    const cs = [tone(this.o.team.colors[0]), tone(this.o.team.colors[1]), tone("#E9EBE4")];
    const add = (p: V3, high: number, k: number) => {
      poles.tube([p, [p[0], p[1] + high, p[2]]], 0.05, tone("#C6C9C5"), 4);
      at.push(p[0], p[1] + high - 0.8, p[2]);
      tint.push(...cs[k % 3]);
    };
    if (!this.dome) this.posts.forEach((p, i) => {
      if (i % 3 || (this.plan.canopy && p.end < 0.92)) return;
      const [o, h] = rimAt(this.plan, p);
      if (Math.abs(p.nx) > 0.99 && Math.abs(p.z - FIELD.midZ) < 22) return;
      add(outward(p, o + 0.4, h + 1.5), 5, i / 3);
    });
    // Small ribbons on top of the uprights show the wind to the kicker.
    const small: number[] = [];
    for (const x of [0, FIELD.long]) for (const s of [-1, 1]) small.push(x, 3.048 + 10.668, FIELD.midZ + (s * 5.6388) / 2);
    for (let k = 0; k < small.length; k += 3) {
      at.push(small[k], small[k + 1] - 0.3, small[k + 2]);
      tint.push(0.9, 0.16, 0.02);
    }
    g.setAttribute("at", new THREE.InstancedBufferAttribute(Float32Array.from(at), 3));
    g.setAttribute("tint", new THREE.InstancedBufferAttribute(Float32Array.from(tint), 3));
    g.setAttribute("big", new THREE.InstancedBufferAttribute(Float32Array.from({ length: at.length / 3 }, (_, i) => (i < at.length / 3 - 4 ? 1 : 0.16)), 1));
    g.instanceCount = at.length / 3;
    const mat = new THREE.ShaderMaterial({
      vertexShader: FLAG_V.replace("attribute vec3 at, tint;", "attribute vec3 at, tint;\nattribute float big;").replace("u * 2.6 * fly", "u * 2.6 * big * fly").replace("(wave * 1.6 + u * .25 * (1. - fly))", "(wave * 1.6 + u * .25 * (1. - fly)) * big").replace("(position.y - .5) * 1.5 - u * (1. - fly) * 1.7", "((position.y - .5) * 1.5 - u * (1. - fly) * 1.7) * big"),
      fragmentShader: FLAG_F, side: THREE.DoubleSide, fog: true,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uWind: { value: this.wind }, uTime: { value: 0 }, uLight: { value: new THREE.Color(1, 1, 1) } },
    });
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    m.name = "flags";
    this.trash.push(g, mat, plane);
    if (poles.idx.length) this.mesh(poles, new THREE.MeshLambertMaterial({ vertexColors: true }), "poles");
    return m;
  }

  // ---------- What the rest of the game calls ----------

  /** The crowd's mood right now, 0 to 1. It settles back by itself. */
  cheer(level: number) {
    this.hype = Math.max(this.hype, clamp(level, 0, 1));
  }
  /** How loud the crowd is when nothing is happening. */
  setMood(level: number) {
    this.base = clamp(level, 0, 1);
  }
  /** Shows a canvas on the big screens (three times wider than tall), or the matchup again with null. Call `refreshScreen` after drawing on it. */
  setScreen(c: HTMLCanvasElement | null) {
    this.borrowed = !!c;
    const image = c ?? this.own[0];
    if (this.screenArt.image.width !== image.width || this.screenArt.image.height !== image.height) this.screenArt.dispose();
    this.screenArt.image = image;
    if (!c) this.drawScreen();
    this.screenArt.needsUpdate = true;
  }
  refreshScreen() {
    this.screenArt.needsUpdate = true;
  }
  /** Nameplates and shirts in the locker room. */
  setNames(names: Plate[]) {
    this.names = names;
    this.rooms.setNames(names);
  }
  setChains(scrimmage: number, gain: number) {
    this.sidelines.setChains(scrimmage, gain);
  }
  set(time: TimeOfDay, w: Weather) {
    this.sidelines.weather(w);
    const inside = this.dome;
    const dark = inside ? 0.85 : { day: 0, dusk: 0.55, night: 1 }[time];
    this.wind.set(...w.wind);
    this.sun.set(...SUN[time]);
    this.around.set(time, w, airFor(time, w, inside), this.sun, inside);
    const grey = w.fog;
    this.lamps.material.color.setScalar(0.35 + 0.65 * dark);
    (this.glow.material.uniforms.uColor.value as THREE.Color).set("#DCE8FF").multiplyScalar(dark * (0.75 + grey * 0.5));
    this.glow.material.uniforms.uGrow.value = 1 + grey * 1.4;
    this.panes.material.color.setScalar(inside ? 1 : { day: 0.4, dusk: 0.9, night: 1.15 }[time]);
    this.ribbon.material.color.setScalar(1.25);
    this.screen.material.color.setScalar(time === "day" && !inside ? 1.15 : 1.2);
    const l = inside ? new THREE.Color(0.6, 0.62, 0.66) : { day: new THREE.Color(1.5, 1.44, 1.32), dusk: new THREE.Color(0.66, 0.6, 0.6), night: new THREE.Color(0.5, 0.53, 0.6) }[time];
    if (!inside && time === "day") l.multiplyScalar(1 - 0.35 * Math.min(1, grey * 2 + (w.sky === "cloudy" ? 0.6 : 0)));
    this.crowd.light(l, dark > 0.5 ? 1 : 0);
    (this.flags.material.uniforms.uLight.value as THREE.Color).copy(l).multiplyScalar(1.3);
  }
  flash(k: number) {
    this.around.flash(k);
  }
  quality(q: Quality) {
    this.crowd.quality(q);
    this.sidelines.quality(q);
  }
  /** Draws only what a camera at this spot can see: the rooms are hidden from the field and the other way round. */
  look(eye: { x: number; y: number; z: number }) {
    const inside = eye.x < -WALL.end + 0.1 && eye.y < 4 && Math.abs(eye.z - FIELD.midZ) < 30;
    const locker = inside && eye.x < -WALL.end - 26;
    // A camera backed up over the end line looks past the uprights, as if they were not there.
    this.uprights.forEach((u, i) => {
      const past = i ? eye.x - FIELD.long : -eye.x;
      u.visible = !(past > -1.2 && past < 16 && eye.y > 2.6 && eye.y < 14 && Math.abs(eye.z - FIELD.midZ) < 16);
    });
    this.rooms.inner.visible = inside || eye.y < 30;
    this.rooms.press.visible = eye.z > FIELD.wide + WALL.side + 18 && Math.abs(eye.x - FIELD.midX) < 9;
    this.crowd.mesh.visible = !locker;
    this.around.group.visible = !locker;
    this.sidelines.group.visible = !locker;
    this.glow.visible = !locker;
  }
  /** True while something here moves on its own and a new picture is worth drawing. */
  get lively() {
    return this.hype > this.base + 0.05;
  }
  get excitement() {
    return Math.max(this.hype, this.base);
  }
  /** Height of the seats under a point, for checking cameras. */
  heightAt(x: number, z: number) {
    return standHeight(this.plan, x, z);
  }
  update(dt: number) {
    this.hype = Math.max(0, this.hype - dt * 0.16 * (0.4 + this.hype));
    const cheer = this.excitement;
    this.crowd.update(dt, cheer);
    this.sidelines.update(dt, this.hype);
    this.around.update(dt);
    this.ribbonArt.offset.x = (this.ribbonArt.offset.x + dt * 0.012) % 1;
    this.flags.material.uniforms.uTime.value = (this.flags.material.uniforms.uTime.value + dt) % 1000;
  }
  dispose() {
    this.gone = true;
    this.group.removeFromParent();
    this.crowd.dispose();
    this.sidelines.dispose();
    this.rooms.dispose();
    this.around.dispose();
    for (const t of this.trash) t.dispose();
  }
}
const shadeHex = (hex: string, k: number) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;

export const buildStadium = (o: StadiumOptions) => new Stadium(o);
