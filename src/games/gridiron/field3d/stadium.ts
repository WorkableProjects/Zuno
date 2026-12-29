/** The whole stadium: seats, crowd, posts, lights, screens, sidelines. Every team gets its own from the seed and market. */
import { banksOf, type Bank } from "./lampLight";
import { ritualOf } from "../nfl/rituals";
import * as THREE from "three";
import { YARD } from "../sim/physics/units";
import { bigArches, ceilingFrame, ceilingSlice, facade, landmark, lightTowers, roofSlice, type Site } from "./arena";
import { inkOf, stadiumOf, type StadiumDesign } from "../gmStadium";
import { decksAt, outward, planFrom, rimAt, ring, rowAt, standHeight, WALL, type BowlPlan, type Deck, type Post } from "./bowl";
import { covered } from "./covered";
import { Crowd, SEAT } from "./crowd";
import { Fans } from "./fans";
import { standsAt } from "./finish";
import { Sidelines } from "./sideline";
import { clamp, FIELD, readable, type Quality, type StadiumTeam, type TimeOfDay, type V3, DRENCHED, LYING } from "./look";
import { blend, dim, Mesher, tone, type Rgb } from "./mesher";
import { canvas, drawCrest, fitText, loadFonts } from "./paint";
import { Rooms, tunnelCut, type Plate } from "./rooms";
import { Surroundings } from "./surroundings";
import { softOf, airFor, weatherFor, type Weather } from "./weather";
import { GUST } from "./suit";
import type { Sun } from "../gmSun";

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

/** Poured concrete, steel and paint that have stood outside for years: panel joints, water marks running down, dust, and it is darker near the ground. */
function concrete(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.86, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vAt;
      float st_h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float st_n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(st_h(i), st_h(i + vec2(1, 0)), f.x), mix(st_h(i + vec2(0, 1)), st_h(i + vec2(1, 1)), f.x), f.y); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      {
        float along = vAt.x + vAt.z, far = length(fwidth(vAt)), near = clamp(1.3 - far * 2.2, 0., 1.);
        float big = st_n(vec2(along * .13, vAt.y * .21)), fine = st_n(vec2(along, vAt.y) * 2.7), run = st_n(vec2(along * 1.9, vAt.y * .09));
        vec2 joint = abs(fract(vec2(along / 4.2, vAt.y / 2.6)) - .5) * vec2(4.2, 2.6);
        float seam = 1. - smoothstep(.0, .03 + far, min(2.1 - joint.x, 1.3 - joint.y));
        diffuseColor.rgb *= (.82 + .22 * big + .12 * (fine - .5) * near) * (1. - .2 * smoothstep(.55, .9, run)) * (1. - .34 * seam * near) * mix(.74, 1., smoothstep(0., 5., vAt.y));
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .55, .15))), diffuseColor.rgb, .88);
      }`);
  };
  m.customProgramCacheKey = () => "gridiron-concrete";
  return m;
}

export class Stadium {
  readonly group = new THREE.Group();
  readonly plan: BowlPlan;
  readonly posts = ring();
  readonly rim: number;
  readonly dome: boolean;
  readonly design: StadiumDesign;
  readonly rooms: Rooms;
  readonly sidelines: Sidelines;
  readonly seed: number;
  private crowd: Crowd;
  private fans: Fans;
  private around: Surroundings;
  /** The banks of lights over the field, from the lamps this building really has. */
  banks: Bank[] = [];
  private lamps: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private panes: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private ribbon: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private ribbonArt: THREE.CanvasTexture;
  private screen: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private screenArt: THREE.CanvasTexture;
  private own: [HTMLCanvasElement, CanvasRenderingContext2D];
  private borrowed = false;
  private beams: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private thin = false;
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
    this.design = stadiumOf(team);
    this.plan = planFrom(this.design, team.market ?? "Medium", this.dome);
    this.rim = Math.max(...this.posts.map((p) => rimAt(this.plan, p)[1]));
    this.group.name = "stadium";
    const lights: Array<[number, number, number, number]> = [];
    const built = this.build(lights);

    this.mesh(built.shell, covered(concrete(), ".9"), "shell");
    this.addSeats(built.seats);
    this.uprights = built.posts.map((m, i) => {
      const u = this.mesh(m, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }), i ? "uprights right" : "uprights left");
      u.castShadow = true;
      return u;
    });
    const props = this.mesh(built.metal, covered(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide })), "props");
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
    this.fans = new Fans(this.plan, this.posts, team, away, this.seed);
    this.makeComfort();
    this.sidelines = new Sidelines(team, away, this.seed);
    const low = rowAt(decksAt(this.plan, { ...this.posts[0], end: 0, nx: 0, tunnel: false }).lower, this.plan.lower);
    this.rooms = new Rooms(team, this.posts, { out: low[0] - 3, high: low[1] + 2.3 });
    this.around = new Surroundings(this.seed, this.plan.market);
    this.glow = this.makeGlow(lights);
    this.beams = this.makeBeams(lights);
    this.flags = this.makeFlags();
    this.hangBanners();
    this.group.add(this.crowd.mesh, this.fans.mesh, this.sidelines.group, this.rooms.group, this.around.group, this.glow, this.beams, this.flags);
    this.drawScreen();
    this.quality(o.quality ?? "high");
    this.set(o.timeOfDay ?? "night", o.weather ?? weatherFor("clear", this.seed));
    void loadFonts().then(() => {
      if (this.gone) return;
      this.ribbonArt.image = this.ribbonCanvas();
      this.ribbonArt.needsUpdate = true;
      if (!this.borrowed) this.drawScreen();
      this.fans.redraw(team, away, this.seed);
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
    const { design } = this;
    const paint = (k: "seatA" | "seatB" | "wall") => tone(inkOf(design[k], team.colors));
    const steel = tone(inkOf(design.steel, team.colors));
    const site: Site = { shell, lamps, panes, glows, plan, posts, rim: this.rim, design, colors: team.colors };
    const concrete = tone("#838784");
    const shade = tone("#3A3E40");
    const one = tone(team.colors[0]);
    const [seatA, seatB, pads] = [paint("seatA"), paint("seatB"), paint("wall")];
    const seatColor = (i: number, deck: number, u: number): Rgb => {
      const grey = tone("#59605F");
      switch (plan.seats) {
        case "one": return seatA;
        case "two": return deck ? seatB : seatA;
        case "grey": return grey;
        case "stripes": return i % 2 ? seatB : seatA;
        case "checks": return (i + Math.floor(u * 5)) % 2 ? seatB : seatA;
        case "rings": return Math.floor(u * 5) % 2 ? seatB : seatA;
        case "blocks": return (Math.floor(i / 3) + deck) % 2 ? seatB : seatA;
        case "diagonal": return (i * 2 + Math.floor(u * 8)) % 6 < 3 ? seatA : seatB;
        case "halves": return i < n / 2 ? seatA : seatB;
        case "speckled": return (i * 7919 + Math.floor(u * 40) * 104729 + deck * 31) % 5 === 0 ? seatB : seatA;
        case "pinstripe": return i % 4 === 0 ? seatB : seatA;
        case "fade": return blend(seatA, seatB, u);
        default: return [seatA, seatB, grey][(i + deck) % 3];
      }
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
        flat(shell, [0, 0], [0, WALL.high], [dim(pads, 0.55), dim(pads, 0.55), pads, pads]);
        flat(shell, [0, WALL.high], [0, WALL.high + 0.1], tone("#D9DBD6"));
        flat(shell, [0, WALL.high + 0.1], [0.45, WALL.high + 0.1], concrete);
      } else tunnelCut(shell, p, q, (r) => rowAt(dq.lower, r), concrete, one);

      const surface = (a: Deck, b: Deck, deck: number) => {
        const rows = Math.min(a.rows, b.rows);
        const cut = 5;
        for (let k = 0; k < cut; k++) {
          const r0 = a.first + ((rows - a.first) * k) / cut;
          const r1 = a.first + ((rows - a.first) * (k + 1)) / cut;
          const under = (r: number) => (deck === 0 && r > rows - 8 && dp.upper ? 0.5 : 1);
          const c0 = dim(seatColor(Math.floor(i / 3), deck, plan.seats === "fade" ? k / cut : (k + 0.5) / cut), under(r0));
          const c1 = dim(seatColor(Math.floor(i / 3), deck, plan.seats === "fade" ? (k + 1) / cut : (k + 0.5) / cut), under(r1));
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

      // Handrails up the stairs, and one along the front of every deck.
      if (i % 3 === 0) for (const d of [dp.lower, dp.club, dp.upper]) if (d && !p.tunnel) { const at = (r: number): V3 => { const [o, h] = rowAt(d, r), a = outward(p, o, h + 1), b = outward(q, o, h + 1), u = 1 / Math.max(1, wide / SEAT); return [a[0] + (b[0] - a[0]) * u, a[1], a[2] + (b[2] - a[2]) * u]; }; const top = d.rows - 1; if (top > d.first + 4) shell.tube([at(d.first + 1), at((d.first + top) / 2), at(top)], 0.035, tone("#D7DAD6"), 3); }
      for (const [a, b] of [[dp.upper, dq.upper], [dp.club, dq.club]] as Array<[Deck | null, Deck | null]>) if (a && b) for (const y of [0.55, 0.95]) shell.tube([outward(p, a.out - 0.05, a.high + y), outward(q, b.out - 0.05, b.high + y)], 0.035, tone("#C9CDCB"), 3);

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
        const [o2, h2] = rowAt(twin[k], rows);
        facade(site, i, p, q, o, h, o2, h2);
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
      if (plan.shape === "dome") ceilingSlice(site, i, p, q);
      else if (!plan.canopy) roofSlice(site, i, p, q);
    }

    // ---------- Lights, arches, beams and the thing in the corner ----------
    if (plan.shape === "dome") ceilingFrame(site);
    else { if (!plan.canopy) lightTowers(site); bigArches(site); }
    // What hangs there by now lights the field; the thing in the corner only lights itself.
    this.banks = banksOf(glows, FIELD.midX, FIELD.midZ);
    landmark(site);

    // ---------- Big screens ----------
    const size = ({ Small: 24, Medium: 30, Large: 39 }[plan.market] * design.screenSize) / 100;
    const indoors = plan.shape === "dome";
    /** One board: where its middle is, how wide, and which way it faces. */
    const board = (x: number, low: number, z: number, w: number, nx: number, nz: number, posts2: "legs" | "wires" | "none") => {
      const h = w / 3;
      // Seen from the front: u runs left to right.
      const at = (u: number, y: number, f: number): V3 => [x + nx * f + nz * u, y, z + nz * f - nx * u];
      screens.quad(at(-w / 2, low, 0.8), at(w / 2, low, 0.8), at(w / 2, low + h, 0.8), at(-w / 2, low + h, 0.8), [1, 1, 1]);
      const turn = Math.atan2(nx, nz);
      shell.box([x, low + h / 2, z], [w + 1.4, h + 1.4, 0.7], tone("#15181A"), turn, false);
      shell.box([x + nx * 0.1, low + h + 1.6, z + nz * 0.1], [w * 0.55, 1.7, 0.7], one, turn, false);
      if (posts2 !== "none") for (const s of [-0.36, 0.36]) shell.tube(posts2 === "wires" ? [at(s * w, low + h, 0), at(s * w, low + h + 14, 0)] : [at(s * w, 0, -0.8), at(s * w, low + h, -0.8)], posts2 === "wires" ? 0.12 : 0.5, steel, 5);
      glows.push([...at(0, low + h / 2, 1), 0.01]);
    };
    const behind = (post: number, w: number) => {
      const p = { ...posts[post % posts.length], tunnel: false };
      const open = decksAt(plan, p), [ro, rh] = rimAt(plan, p);
      const flat = design.indoor === "truss";
      const out = indoors ? (open.upper?.out ?? ro) - (flat ? 13 : 6) : ro + 1.5, low = indoors ? rh + (flat ? -w / 3 - 1 : 1.5) : open.upper ? rh + 1.6 : rh + 3.5;
      const c = outward(p, out, 0), end = Math.abs(p.nx) > 0.99;
      board(c[0], low, end ? FIELD.midZ : c[2], w, -p.nx, -p.nz, indoors ? "wires" : "legs");
    };
    if (design.screens === "center" && indoors) {
      // Four boards back to back over midfield, high above any punt.
      const w = Math.min(30, size * 0.72), low = this.rim + (design.indoor === "truss" ? -8 : 1.5);
      for (const [nx, nz] of [[0, 1], [0, -1]]) board(FIELD.midX, low, FIELD.midZ + nz * 6, w * 1.25, nx, nz, "wires");
      for (const [nx, nz] of [[1, 0], [-1, 0]]) board(FIELD.midX + nx * w * 0.62, low, FIELD.midZ, w * 0.42, nx, nz, "none");
      const hoop = (y: number, k: number): V3[] => Array.from({ length: 33 }, (_, i) => [FIELD.midX + Math.cos((i / 32) * Math.PI * 2) * w * 0.86 * k, y, FIELD.midZ + Math.sin((i / 32) * Math.PI * 2) * w * 0.5 * k]);
      shell.tube(hoop(low - 1.2, 1), 0.5, one, 6);
      lamps.tube(hoop(low - 1.9, 0.98), 0.12, dim(one, 5), 4);
    } else if (design.screens === "corners") for (const post of [55, 77, 11, 39]) behind(post, size * (post > 45 ? 0.8 : 0.6));
    else {
      behind(3, size * (design.screens === "one" ? 1.2 : 1));
      if (design.screens !== "one") behind(47, size * 0.72);
    }

    const uprights = this.goalposts(design.padInk ? tone(inkOf(design.padInk, team.colors)) : one);
    this.props(metal, one);
    return { shell, seats, metal, posts: uprights, lamps, panes, ribbon, screens };
  }

  /** Crossbar 10 ft up and 18 ft 6 in wide, uprights 35 ft above it, on a post set back behind the end line. */
  private goalposts(pad: Rgb): Mesher[] {
    const gold = tone(this.design.goalInk ? inkOf(this.design.goalInk, this.o.team.colors) : "#F2C218", 1.15);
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

  /** Heaters for a frozen night and misters for a baking one: only out when they are needed. */
  private comfort: { hot: THREE.Mesh; cold: THREE.Mesh; glow: THREE.Mesh } | null = null;
  private makeComfort() {
    const [cold, glow, hot] = [new Mesher(), new Mesher(), new Mesher()], steel = tone("#AEB4B5");
    for (const s of [0, 1]) for (const yard of [39.5, 50.5, 69.5, 80.5]) {
      const x = yard * YARD, d = (v: number) => (s ? FIELD.wide + v : -v);
      cold.tube([[x, 0.4, d(9.7)], [x, 0.4, d(8.9)]], [0.34, 0.42], tone("#C24A1E"), 14);
      cold.box([x, 0.12, d(9.4)], [0.7, 0.24, 1], tone("#2A2E30"));
      glow.tube([[x, 0.4, d(8.89)], [x, 0.4, d(8.86)]], [0.36, 0.05], [5, 1.7, 0.35], 14);
      hot.tube([[x, 0, d(9.6)], [x, 2.2, d(9.6)], [x, 2.35, d(9.1)]], 0.05, steel, 6);
      hot.tube([[x - 0.5, 2.35, d(9.1)], [x + 0.5, 2.35, d(9.1)]], 0.06, steel, 6);
      hot.shape(new THREE.ConeGeometry(1.7, 0.6, 8).translate(x + 1.6, 2.8, d(9)), tone(this.o.team.colors[0]));
      hot.tube([[x + 1.6, 0, d(9)], [x + 1.6, 2.7, d(9)]], 0.05, steel, 6);
    }
    this.comfort = { cold: this.mesh(cold, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), "heaters"), glow: this.mesh(glow, new THREE.MeshBasicMaterial({ vertexColors: true }), "heat"), hot: this.mesh(hot, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), "misters") };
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
      const out = s ? 1 : -1, grey = tone("#9BA2A3"), dark = tone("#23282A");
      // The medical tent: a ribbed blue arch that folds up from the ground.
      { const x = 31 * YARD, arch = (dx: number, k: number): V3 => { const a = (k / 8) * Math.PI; return [x + dx, Math.sin(a) * 2.3, z(8.6) + Math.cos(a) * 1.25 * out]; };
        for (let j = 0; j < 5; j++) for (let k = 0; k < 8; k++) m.quad(arch(-1.6 + j * 0.64, k), arch(-1.6 + (j + 1) * 0.64, k), arch(-1.6 + (j + 1) * 0.64, k + 1), arch(-1.6 + j * 0.64, k + 1), dim(one, 0.75 + 0.3 * (j % 2)));
        for (let j = 0; j <= 5; j++) m.tube(Array.from({ length: 9 }, (_, k) => arch(-1.6 + j * 0.64, k)), 0.03, grey, 4);
        for (const e of [-1.6, 1.6]) for (let k = 0; k < 8; k++) m.quad(arch(e, k), arch(e, k + 1), [x + e, 0, z(8.6)], [x + e, 0, z(8.6)], dim(one, 0.55)); }
      // Drum fans, a table of tablets, ball bags and a rack of helmets.
      for (const x of [47 * YARD, 73 * YARD]) { m.tube([[x, 1.05, z(9.5)], [x, 1.05, z(9.2)]], 0.62, dark, 18); m.tube([[x, 1.05, z(9.19)], [x, 1.05, z(9.17)]], [0.56, 0.1], grey, 18); for (const e of [-0.45, 0.45]) m.tube([[x + e, 0, z(9.35)], [x + e * 0.8, 0.6, z(9.35)]], 0.04, grey, 4); }
      { const x = 55 * YARD; m.box([x, 0.95, z(9.7)], [2.6, 0.06, 0.6], tone("#D8DBD8")); for (const e of [-1.1, 0, 1.1]) { m.box([x + e, 0.47, z(9.7)], [0.06, 0.94, 0.5], grey); m.box([x + e * 0.8, 1.16, z(9.72)], [0.42, 0.3, 0.05], dark); m.box([x + e * 0.8, 1.16, z(9.69)], [0.36, 0.24, 0.02], tone("#6FB4E8", 1.3)); } }
      { const x = 65.5 * YARD; for (const y of [0.5, 1.05]) { m.box([x, y, z(9.8)], [2.4, 0.05, 0.4], grey); for (let k = 0; k < 6; k++) m.shape(new THREE.SphereGeometry(0.15, 10, 7).translate(x - 1 + k * 0.4, y + 0.16, z(9.8)), one); } for (const e of [-1.2, 1.2]) m.box([x + e, 0.7, z(9.8)], [0.05, 1.4, 0.4], grey); }
      for (const x of [41, 79]) for (let k = 0; k < 4; k++) m.shape(new THREE.SphereGeometry(0.14, 9, 6).scale(1.5, 1, 1).translate(x * YARD + (k % 2) * 0.4, 0.14 + (k > 1 ? 0.2 : 0), z(7.4)), tone("#7B4325"));
      // A television camera on a cart, with its man up behind it.
      { const x = (s ? 24 : 97) * YARD, y = 1.5; m.box([x, 0.5, z(8.9)], [2.6, 0.35, 1.4], dark); for (const a of [-0.9, 0.9]) for (const b of [-0.6, 0.6]) m.tube([[x + a, 0.24, z(8.9 + b) - 0.09], [x + a, 0.24, z(8.9 + b) + 0.09]], 0.24, tone("#111314"), 10);
        m.tube([[x, 0.6, z(8.9)], [x, y + 0.6, z(8.9)]], 0.1, grey, 8); m.box([x, y + 0.85, z(8.7)], [0.42, 0.42, 0.95], tone("#2C3235")); m.tube([[x, y + 0.85, z(8.25)], [x, y + 0.85, z(7.8)]], [0.17, 0.2], tone("#0E1011"), 12);
        m.box([x + 0.75, 1.25, z(9.2)], [0.42, 1.15, 0.3], tone("#30373B")); m.shape(new THREE.SphereGeometry(0.14, 9, 7).translate(x + 0.75, 2, z(9.2)), tone("#C08E6C")); }
    }
  }

  private readonly seatSun = { dir: { value: new THREE.Vector3() }, stand: { value: new THREE.Vector4() }, on: { value: 0 } };
  private addSeats(m: Mesher) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vRow;\nvarying vec3 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRow = uv; vAt = position;");
      Object.assign(s.uniforms, { uSunDir: this.seatSun.dir, uStand: this.seatSun.stand, uSunOn: this.seatSun.on, uLying: LYING, uDrench: DRENCHED });
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vRow;\nvarying vec3 vAt;\nuniform vec3 uSunDir;\nuniform vec4 uStand;\nuniform float uSunOn, uLying, uDrench;").replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        if (uSunOn > 0.) { float side = uStand.y - max(0., (uStand.x - vAt.z) / uSunDir.z) * uSunDir.y, end_ = uStand.w - max(0., (uStand.z - vAt.x) / uSunDir.x) * uSunDir.y; reflectedLight.directDiffuse *= mix(1., smoothstep(-.8, .8, vAt.y - max(side, end_)), .8 * uSunOn); }`).replace("#include <color_fragment>", `
        vec2 w = max(fwidth(vRow), vec2(1e-4));
        float r = fract(vRow.y), k = clamp(1.4 - w.y * 1.2, 0., 1.);
        float back = smoothstep(.38 - w.y * .5, .38 + w.y * .5, r);
        float gap = abs(fract(vRow.x) - .5);
        float seat = smoothstep(.5, .5 - max(.06, w.x), gap + .04);
        vec3 step_ = vec3(.075, .078, .08), own_ = vec3(fract(sin(dot(floor(vRow), vec2(12.9898, 78.233))) * 43758.5453)), chair = mix(vec3(dot(vColor.rgb, vec3(.3, .55, .15))), vColor.rgb, .62) * .6 * mix(1., .74 + .4 * own_.x, clamp(1. - w.x, 0., 1.)) * (.65 + .5 * smoothstep(.38, 1., r)) * mix(1., seat, clamp(1. - w.x, 0., 1.));
        vec3 c = mix(mix(step_, vColor.rgb * .55, .5), mix(step_ * (.5 + r), chair, back), k);
        float stairs = vRow.x < 500. ? 1. - smoothstep(2. - w.x, 2., vRow.x) : 0.;
        float edge_ = mix(.55, 1. - .45 * smoothstep(.0, .12, abs(fract(vRow.y * 2.) - .06)), k);
        c = mix(c, vec3(.3, .3, .28) * edge_, stairs);
        // Snow on the seats nobody is in.
        c = mix(c, vec3(.74, .78, .84), smoothstep(.04, .4, uLying) * (1. - .5 * back) * (.7 + .3 * own_.x));
        diffuseColor.rgb = c * (1. - .25 * uDrench);`);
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

  /** Shafts of light under the lamps, seen when there is something in the air for them to fall on. */
  private makeBeams(at: Array<[number, number, number, number]>) {
    const lamps = at.filter((a) => a[3] >= 1).sort((a, b) => b[1] - a[1]), step = Math.max(1, Math.ceil(lamps.length / 10)), some = lamps.filter((_, i) => i % step === 0), pos: number[] = [], along: number[] = [];
    for (const [x, y, z] of some) {
      const top = new THREE.Vector3(x, y, z), foot = new THREE.Vector3(FIELD.midX + (x - FIELD.midX) * 0.34, 0, FIELD.midZ + (z - FIELD.midZ) * 0.2), way = foot.clone().sub(top).normalize(), a = new THREE.Vector3().crossVectors(way, new THREE.Vector3(0, 1, 0)).normalize(), b = new THREE.Vector3().crossVectors(way, a), n = 12;
      const p = (k: number, end: 0 | 1) => { const t = (k / n) * Math.PI * 2, r = end ? 15 : 1.6, c = end ? foot : top; return [c.x + (a.x * Math.cos(t) + b.x * Math.sin(t)) * r, c.y + (a.y * Math.cos(t) + b.y * Math.sin(t)) * r, c.z + (a.z * Math.cos(t) + b.z * Math.sin(t)) * r]; };
      for (let k = 0; k < n; k++) { const q = [p(k, 0), p(k + 1, 0), p(k + 1, 1), p(k, 0), p(k + 1, 1), p(k, 1)]; pos.push(...q.flat()); along.push(0, 0, 1, 0, 1, 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("along", new THREE.Float32BufferAttribute(along, 1));
    g.computeVertexNormals();
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending, uniforms: { uAir: { value: 0 }, uColor: { value: new THREE.Color("#C9DCFF") } },
      vertexShader: "attribute float along; varying float vA; varying float vF; void main() { vA = along; vec4 v = modelViewMatrix * vec4(position, 1.); vec3 n = normalize(normalMatrix * normal); vF = abs(dot(n, normalize(-v.xyz))); gl_Position = projectionMatrix * v; }",
      // Thick in the middle, gone at the edges and before it reaches the grass.
      fragmentShader: "uniform float uAir; uniform vec3 uColor; varying float vA; varying float vF; void main() { float along = clamp(vA, 0., 1.), face = clamp(vF, 0., 1.), a = pow(max(1e-4, 1. - along), 1.7) * smoothstep(0., .06, along) * face * face * uAir; gl_FragColor = vec4(uColor * a, a); }" });
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    m.renderOrder = 7;
    m.name = "beams";
    m.visible = false;
    this.trash.push(g, mat);
    return m;
  }
  /** Cloth in the club's colours tied along the wall round the field: it lies still on a calm day and ripples in a gust. One mesh, no shadow. */
  private hangBanners() {
    const pos: number[] = [], normal: number[] = [], color: number[] = [], cloth: number[] = [], index: number[] = [];
    const cs = [tone(this.o.team.colors[0]), tone(this.o.team.colors[1]), tone("#E9EBE4")], N = 14;
    this.posts.forEach((p, i) => {
      const q = this.posts[(i + 1) % this.posts.length];
      if (i % 4 !== 1 || p.tunnel || q.tunnel) return;
      const a = outward(p, -0.07, 0), b = outward(q, -0.07, 0), long = Math.hypot(b[0] - a[0], b[2] - a[2]), wide = Math.min(4.2, long * 0.8), first = pos.length / 3;
      for (let k = 0; k <= N; k++) for (let r = 0; r < 4; r++) {
        const u = 0.5 + (k / N - 0.5) * (wide / long), c = r === 0 || r === 3 ? cs[(i >> 2) % 2 ? 0 : 1] : cs[2 - ((i >> 2) % 2) * 1];
        pos.push(a[0] + (b[0] - a[0]) * u, WALL.high * (0.94 - r * 0.24), a[2] + (b[2] - a[2]) * u);
        normal.push(-p.nx, 0, -p.nz); color.push(...c); cloth.push(k / N, r / 3, i);
      }
      for (let k = 0; k < N; k++) for (let r = 0; r < 3; r++) { const v = first + k * 4 + r; index.push(v, v + 1, v + 4, v + 1, v + 5, v + 4); }
    });
    const g = new THREE.BufferGeometry();
    for (const [name, data] of [["position", pos], ["normal", normal], ["color", color], ["cloth", cloth]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
    g.setIndex(index);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), time = this.flags.material.uniforms.uTime;
    mat.onBeforeCompile = (s) => {
      s.uniforms.uTime = time; s.uniforms.uGust = GUST;
      s.vertexShader = "attribute vec3 cloth; uniform float uTime; uniform vec2 uGust;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        // Tied at the top and at both ends: the belly and the lower edge are free.
        float loose = cloth.y * (.35 + .65 * sin(cloth.x * 3.1416)), hard = min(length(uGust) / 11., 1.), puff_ = .6 + .4 * sin(uTime * .7 + cloth.z);
        transformed += normal * loose * hard * (.1 * puff_ + .06 * sin(cloth.x * 15. - uTime * (4. + 5. * hard) + cloth.z) + .025 * sin(cloth.x * 31. + cloth.y * 5. - uTime * 11.));`);
    };
    mat.customProgramCacheKey = () => "gridiron-banner";
    const m = new THREE.Mesh(g, mat);
    m.name = "banners";
    this.group.add(m);
    this.trash.push(g, mat);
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

  /** What the people of this ground do together: after a touchdown, or to win a third down. */
  sing(when: "score" | "stand") {
    const own = ritualOf(this.o.team, this.sung += when === "score" ? 1 : 0), x = own[when];
    this.crowd.rite(x.rite, when === "score" ? 9 : 5, when === "score" ? 0.92 : 0.6, { towels: 1, claps: 1.9, arms: 0.55, bounce: 2.1, lights: 1 }[x.rite], own.cloth ?? this.o.team.colors[1]);
  }
  private sung = 0;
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
  set(time: TimeOfDay, w: Weather, sky?: Sun) {
    const m = sky?.mix ?? { day: [1, 0, 0], dusk: [0, 1, 0], night: [0, 0, 1] }[time];
    const num = (a: number, b: number, c: number) => a * m[0] + b * m[1] + c * m[2];
    this.sidelines.weather(w);
    if (this.comfort) { this.comfort.hot.visible = !this.dome && (w.heat ?? 0) > 0.2; this.comfort.cold.visible = this.comfort.glow.visible = !this.dome && ((w.cold ?? 0) > 0.3 || w.sky === "snow"); }
    const inside = this.dome;
    // The lights are switched on once the sun is down to the top of the stands, or when the sky goes dark.
    const dark = inside ? 0.85 : Math.max(num(0, 0.6, 1), sky && sky.up < 16 ? 0.35 : 0, (w.sky === "rain" || w.sky === "snow") && w.fall > 0.4 ? 0.5 : 0);
    this.wind.set(...w.wind);
    this.sun.set(...(sky?.dir ?? SUN[time]));
    this.around.set(time, w, airFor(time, w, inside, m as [number, number, number]), this.sun, inside, m);
    const grey = w.fog;
    this.lamps.material.color.setScalar(0.35 + 0.65 * dark);
    (this.glow.material.uniforms.uColor.value as THREE.Color).set("#DCE8FF").multiplyScalar(dark * (0.75 + grey * 0.5));
    this.glow.material.uniforms.uGrow.value = 1 + grey * 1.4;
    const air = inside ? 0 : dark * clamp(0.075 + w.fog * 0.24 + w.fall * 0.16 + (w.dust ?? 0) * 0.2, 0, 0.3) * (1 - 0.8 * m[0]);
    this.beams.material.uniforms.uAir.value = air;

    this.panes.material.color.setScalar(inside ? (this.design.indoor === "dome" ? 1 : num(1.35, 0.8, 0.28)) : num(0.4, 0.9, 1.15));
    this.ribbon.material.color.setScalar(1.25);
    this.screen.material.color.setScalar(time === "day" && !inside ? 1.15 : 1.2);
    const l = inside ? new THREE.Color(0.6, 0.62, 0.66) : new THREE.Color(num(1.5, 0.72, 0.5), num(1.44, 0.62, 0.53), num(1.32, 0.58, 0.6));
    if (!inside) l.multiplyScalar(1 - 0.35 * m[0] * Math.min(1, grey * 2 + softOf(w)));
    // With the sun out the shade is darker and the light has a direction.
    const up = sky?.up ?? (time === "day" ? 51 : time === "dusk" ? 25 : -20), dir = this.sun, shine = inside || up < 4 ? 0 : (1 - softOf(w)) * clamp(up / 25, 0.35, 1);
    const [sx, sz] = [dir.x >= 0 ? 1 : -1, dir.z >= 0 ? 1 : -1], st = standsAt(FIELD.long, FIELD.wide, clamp(this.rim * 0.92, 18, 46));
    const stand = [sz > 0 ? st.z : -13, st.high, sx > 0 ? st.x : -14, st.tall], aim = [sx * Math.max(0.02, Math.abs(dir.x)), dir.y, sz * Math.max(0.02, Math.abs(dir.z))];
    const gold = new THREE.Color("#FF9A55").lerp(new THREE.Color("#FFF0D2"), clamp((up - 4) / 24, 0, 1)).multiplyScalar(1.25 * shine);
    const shade = l.clone().multiplyScalar(1 - 0.36 * shine);
    this.crowd.light(shade, dark > 0.5 ? 1 : 0);
    this.crowd.sun(aim, stand, gold);
    this.seatSun.dir.value.set(aim[0], aim[1], aim[2]);
    this.seatSun.stand.value.set(stand[0], stand[1], stand[2], stand[3]);
    this.seatSun.on.value = shine;
    this.fans.light(shade.clone().lerp(gold, 0.35 * shine).addScalar(0.12));
    (this.flags.material.uniforms.uLight.value as THREE.Color).copy(l).multiplyScalar(1.3);
  }
  flash(k: number) {
    this.around.flash(k);
  }
  quality(q: Quality) {
    this.thin = q === "low";
    this.crowd.quality(q);
    this.fans.share({ low: 0.35, medium: 0.8, high: 1 }[q]);
    this.sidelines.quality(q);
  }
  /** Draws only what a camera at this spot can see: the rooms are hidden from the field and the other way round. */
  look(eye: { x: number; y: number; z: number }, /** Pixels for something a metre tall, a metre away. */ scale = 1000) {
    this.crowd.look(eye, scale);
    const inside = eye.x < -WALL.end + 0.1 && eye.y < 4 && Math.abs(eye.z - FIELD.midZ) < 30;
    const locker = inside && eye.x < -WALL.end - 26;
    // A camera backed up over the end line looks past the uprights, as if they were not there.
    this.uprights.forEach((u, i) => {
      const past = i ? eye.x - FIELD.long : -eye.x;
      u.visible = !(past > -1.2 && past < 16 && eye.y > 2.6 && eye.y < 14 && Math.abs(eye.z - FIELD.midZ) < 16);
    });
    this.rooms.inner.visible = inside || eye.y < 30;
    this.rooms.press.visible = eye.z > FIELD.wide + WALL.side + 18 && Math.abs(eye.x - FIELD.midX) < 9;
    this.crowd.mesh.visible = this.fans.mesh.visible = !locker;
    this.around.group.visible = !locker;
    this.sidelines.group.visible = !locker;
    this.glow.visible = !locker;
    this.beams.visible = !locker && !this.thin && this.beams.material.uniforms.uAir.value > 0.01;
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
    this.fans.update(dt, cheer);
    this.sidelines.update(dt, this.hype);
    this.around.update(dt);
    this.ribbonArt.offset.x = (this.ribbonArt.offset.x + dt * 0.012) % 1;
    this.flags.material.uniforms.uTime.value = (this.flags.material.uniforms.uTime.value + dt) % 1000;
  }
  dispose() {
    this.gone = true;
    this.group.removeFromParent();
    this.crowd.dispose();
    this.fans.dispose();
    this.sidelines.dispose();
    this.rooms.dispose();
    this.around.dispose();
    for (const t of this.trash) t.dispose();
  }
}
const shadeHex = (hex: string, k: number) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;

export const buildStadium = (o: StadiumOptions) => new Stadium(o);
