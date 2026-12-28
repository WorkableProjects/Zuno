/**
 * Everyone along the sidelines and what they are doing: players, coaches, staff, officials and the chain crew.
 * It only watches the game: nothing here can change what happens on the field.
 */
import { covered } from "./covered";
import * as THREE from "three";
import { YARD } from "../sim/physics/units";
import type { PlayLog, PlayLogEvent } from "../sim/log/playlog";
import { Mesher, tone, type Rgb } from "./mesher";
import { FIELD, rng, type Quality, type StadiumTeam } from "./look";
import { kitsFor } from "./kit";
import { figureMaterials, Figures, GEAR } from "./sidelineBody";
import type { Weather } from "./weather";

export type Role = "line" | "talk" | "bench" | "rest" | "warm" | "kicker" | "unit" | "head" | "coord" | "poscoach" | "trainer" | "ballboy" | "official" | "chain" | "photo";
export type Kind = "td" | "big" | "turnover" | "good" | "nogood" | "injury" | "badcall" | "gain" | "stop";
/** Something that happened, and which side it was good for (0 home, 1 away). For an injury or a bad call: the side it happened to. */
export interface News {
  kind: Kind;
  side: 0 | 1;
}
type Mood = "joy" | "sad" | "mad" | "worry";

export interface Person {
  role: Role;
  /** 0 home, 1 away, 2 neither. */
  side: 0 | 1 | 2;
  /** Home spot: x along the field, and how far behind that sideline, in metres. */
  hx: number;
  hd: number;
  /** Which way they face there. 0 is toward the field. */
  turn: number;
  /** Where they are now. */
  x: number;
  d: number;
  face: number;
  size: number;
  seed: number;
  /** Position in their own role and side, for pairs and groups. */
  n: number;
  stride: number;
  top: string;
  legs: string;
  head: string;
  trim: string;
  skin: string;
  num?: number;
}

/** Order of the joints in the pose numbers. */
export const J = { legL: 0, kneeL: 1, legR: 2, kneeR: 3, armL: 4, rollL: 5, elbowL: 6, lean: 7, armR: 8, rollR: 9, elbowR: 10, twist: 11, headYaw: 12, headPitch: 13, drop: 14, jump: 15 } as const;

const SKINS = ["#8D5A3C", "#6B4028", "#5A3423", "#C99572", "#E0B08E", "#7A4A30", "#A9714C"];
/** Kept at every quality. */
const KEY: Role[] = ["head", "kicker", "official", "chain"];
const PLAYER: Role[] = ["line", "talk", "bench", "rest", "warm", "kicker", "unit"];
const BENCH_AT = 8.4;

/** Who is on the sidelines and where they start. */
export function sidelineCast(home: StadiumTeam, away: StadiumTeam, seed: number): Person[] {
  const r = rng(seed * 53 + 3);
  const out: Person[] = [];
  const count: Record<string, number> = {};
  const add = (role: Role, side: 0 | 1 | 2, x: number, d: number, look: Partial<Person> = {}, turn = (r() - 0.5) * 0.8) => {
    const key = `${role}${side}`;
    const n = (count[key] = (count[key] ?? -1) + 1);
    out.push({ role, side, hx: x, hd: d, turn, x, d, face: 0, size: 1, seed: r(), n, stride: 0, top: "#22262A", legs: "#22262A", head: "#22262A", trim: "#E6E8E3", skin: SKINS[Math.floor(r() * SKINS.length)], ...look });
  };
  const y = (yards: number) => yards * YARD;
  const kits = kitsFor(home, away);
  [home, away].forEach((t, i) => {
    const side = i as 0 | 1;
    const [one, two] = t.colors;
    const worn = kits[side];
    const kit = { top: worn.jersey, legs: worn.pants, head: worn.helmet, trim: worn.stripe };
    const player = (role: Role, x: number, d: number, turn?: number) => add(role, side, x, d, { ...kit, num: 1 + Math.floor(r() * 98), size: 1.0 + r() * 0.13 }, turn);
    // Watching from the front, spread along the box with gaps to walk through.
    for (let k = 0; k < 24; k++) player("line", y(33 + k * 2.3 + r() * 1.6), 2.1 + r() * 1.1 + (k % 3 === 1 ? 1.3 : 0));
    // Groups of three, turned in toward each other.
    for (let g = 0; g < 4; g++) {
      const [x, d] = [y([40, 57, 79, 68][g] + r() * 3), 5.2 + r() * 1.2];
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + r();
        // Turn is measured with "toward the field" as zero; +d is away from it.
        player("talk", x + Math.sin(a) * 0.75, d + Math.cos(a) * 0.65, Math.atan2(-Math.sin(a) * 0.75, Math.cos(a) * 0.65));
      }
    }
    // The stadium's own benches: six of them, three places used on each.
    for (let k = 0; k < 6; k++) for (const e of [-1.6, 0, 1.6]) player("bench", y(37.5 + k * 9) + e + (r() - 0.5) * 0.4, BENCH_AT - 0.02, (r() - 0.5) * 0.25);
    // Behind the benches, by the water.
    for (let k = 0; k < 6; k++) player("rest", y([44.5, 60, 75.5][k % 3]) + (k < 3 ? -1.5 : 1.5) + r() * 0.3, 10.1 + r() * 0.3, k < 3 ? -0.8 : 0.8);
    for (let k = 0; k < 4; k++) player("warm", y(27 + k * 2.6 + r()), 3.2 + (k % 2) * 2.2, (r() - 0.5) * 0.4);
    player("kicker", y(27), 7.4, Math.PI / 2);
    for (let k = 0; k < 6; k++) player("unit", y((side ? 62 : 54) + (k % 3) * 1.3), 3.9 + Math.floor(k / 3) * 1.1);

    const staff = { top: one, legs: "#A79878", head: one, trim: "#E6E8E3" };
    add("head", side, y(side ? 66 : 52), 1.5, { ...staff, top: "#2A2D2C", legs: "#23272A" });
    for (let k = 0; k < 2; k++) add("coord", side, y(46 + k * 27 + r() * 3), 2.1, { ...staff, size: 0.99 + r() * 0.06 });
    for (let k = 0; k < 3; k++) add("poscoach", side, y([46.5, 64.5, 73.5][k]), 7.1, { ...staff, legs: k % 2 ? "#A79878" : "#23272A", size: 0.99 + r() * 0.08 }, Math.PI + (r() - 0.5) * 0.4);
    for (let k = 0; k < 2; k++) add("trainer", side, y(39 + k * 41), 4.4, { ...staff, top: "#3B4A57", legs: "#A79878", trim: "#C8562B" });
    for (let k = 0; k < 2; k++) add("ballboy", side, y(33 + k * 55), 1.9, { ...staff, top: two, legs: "#22262A", size: 0.8 });
  });
  // The band stands behind the end zone in its uniforms, six across.
  if (home.level) for (let k = 0; k < (home.level === "hs" ? 30 : 42); k++) add("unit", 0, y(-5.2 - Math.floor(k / 6) * 1.25), -y(9 + (k % 6) * 1.35), { top: home.colors[0], legs: "#E9E7DF", head: "#E9E7DF", trim: home.colors[1], size: 0.94 + r() * 0.1 }, Math.PI / 2);
  for (let k = 0; k < 3; k++) add("chain", 2, 0, 1.4, { top: "#D9672A", legs: "#1B1E20", head: "#1B1E20" }, 0);
  // Photographers behind both end lines. For them `d` is the z across the field.
  for (let i = 0; i < 14; i++) {
    const right = i % 2;
    const z = y(6 + r() * 41);
    if (Math.abs(z - FIELD.midZ) < 5) continue;
    add("photo", 2, right ? FIELD.long + y(4.5 + r() * 3) : -y(4.5 + r() * 3), z, { top: i % 3 ? "#3B4A57" : "#C8562B", size: 0.94 + r() * 0.1 }, (right ? -Math.PI / 2 : Math.PI / 2) + (r() - 0.5));
  }
  // Key people first, then everyone mixed, so drawing fewer thins both teams evenly.
  return out.map((p) => ({ p, k: KEY.includes(p.role) ? -1 : r() })).sort((a, b) => a.k - b.k).map((o) => o.p);
}

/** What a moment in the play means to the benches. */
export function sidelineNews(e: PlayLogEvent, log: PlayLog, sides: [0 | 1, 0 | 1], gainYards: number, kicking: boolean): News | null {
  const who = e.who === undefined ? undefined : log.players[e.who]?.team;
  const offense = sides[0];
  const defense = sides[1];
  switch (e.kind) {
    case "touchdown": return { kind: "td", side: who === undefined ? offense : sides[who] };
    case "interception": return { kind: "turnover", side: defense };
    case "recovery": return who === 1 ? { kind: "turnover", side: defense } : null;
    case "good": return { kind: "good", side: offense };
    case "nogood": return { kind: "nogood", side: defense };
    case "sack": return { kind: "big", side: defense };
    case "flag": return { kind: "badcall", side: who === undefined ? offense : sides[who] };
    case "whistle": return !kicking && gainYards >= 18 ? { kind: "big", side: offense } : null;
    default: return null;
  }
}

const hash = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const turnTo = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const HOLD: Record<Kind, number> = { td: 9, big: 4, turnover: 6, good: 4, nogood: 4, injury: 10, badcall: 6, gain: 3.4, stop: 3.4 };
/** How the head coach and his coordinators take an ordinary play. Everybody else goes on with what they were doing. */
interface Heart { glad: boolean; since: number; until: number; way: number }

export class Sidelines {
  readonly group = new THREE.Group();
  readonly cast: Person[];
  private mats = figureMaterials();
  private crews: Array<{ figures: Figures; people: Person[] }> = [];
  private plain = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  private poles: THREE.Mesh;
  private props: THREE.Mesh;
  private heaters: THREE.Mesh;
  private kicked: THREE.Mesh;
  private heat = new THREE.MeshBasicMaterial({ color: "#FF7A2A" });
  private ends: number[] = [];
  private rest = new Float32Array(0);
  private t = 0;
  private share = 1;
  /** Where the ball is, and whether it is in play. */
  private at = { x: FIELD.midX, z: FIELD.midZ, live: false };
  private moods: Array<{ mood: Mood; big: number; since: number; until: number; toward: number } | null> = [null, null];
  private lastNews = -99;
  private going = -99;
  private tense = false;
  private cold = false;
  private wet = false;
  private fresh = true;
  private lastHype = 0;

  constructor(home: StadiumTeam, away: StadiumTeam, seed: number, private still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches) {
    this.group.name = "sidelines";
    this.cast = sidelineCast(home, away, seed);
    for (const player of [true, false]) {
      const people = this.cast.filter((p) => PLAYER.includes(p.role) === player);
      const figures = new Figures(player, people, this.mats);
      figures.mesh.name = player ? "bench players" : "bench staff";
      this.group.add(figures.mesh);
      this.crews.push({ figures, people });
    }

    // The two chain poles and the down marker, side by side at the origin. setChains places each.
    const chains = new Mesher();
    const orange: Rgb = [0.85, 0.2, 0.03];
    const white: Rgb = [0.8, 0.8, 0.78];
    for (let i = 0; i < 3; i++) {
      chains.shape(new THREE.CylinderGeometry(0.15, 0.15, 0.006, 16).translate(0, 0.01, 0), tone("#1A2419"));
      chains.tube([[0, 0, 0], [0, 2.1, 0]], 0.022, white, 5);
      for (let k = 0; k < 4; k++) chains.tube([[0, 0.2 + k * 0.5, 0], [0, 0.42 + k * 0.5, 0]], 0.026, orange, 5);
      if (i < 2) chains.shape(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 14).rotateX(Math.PI / 2).translate(0, 2.2, 0), orange);
      else chains.box([0, 2.25, 0], [0.42, 0.5, 0.05], orange, 0, false);
      this.ends.push(chains.pos.length / 3);
    }
    this.poles = this.thing(chains, this.plain, "chains");
    this.rest = Float32Array.from(chains.pos);

    const props = new Mesher();
    const heaters = new Mesher();
    for (const s of [0, 1]) {
      const z = (d: number) => (s ? FIELD.wide + d : -d);
      // The kicking net: two posts, a bar and the mesh of the net.
      const nx = 31 * YARD;
      const post = tone("#C9CDC8");
      for (const d of [6.6, 8.2]) props.tube([[nx, 0, z(d)], [nx, 2.3, z(d)]], 0.03, post, 5);
      props.tube([[nx, 2.3, z(6.6)], [nx, 2.3, z(8.2)]], 0.03, post, 5);
      for (let k = 0; k <= 8; k++) props.tube([[nx + 0.05, 0.5, z(6.6 + k * 0.2)], [nx + 0.05, 2.28, z(6.6 + k * 0.2)]], 0.006, tone("#2B2F31"), 3);
      for (let k = 0; k <= 8; k++) props.tube([[nx + 0.05, 0.5 + k * 0.22, z(6.6)], [nx + 0.05, 0.5 + k * 0.22, z(8.2)]], 0.006, tone("#2B2F31"), 3);
      // Two carts of water and ice, cases of cable and the cable itself, all in the one mesh.
      for (const q of [91.5, 94]) { const x = q * YARD; props.box([x, 0.52, z(7.4)], [1.5, 0.1, 0.75], tone("#8C9399")); for (const k of [-0.42, 0.05, 0.5]) { props.tube([[x + k, 0.57, z(7.4)], [x + k, 1.12, z(7.4)]], 0.19, tone(k < 0 ? "#E8641E" : "#D8DDE0"), 12); props.tube([[x + k, 1.12, z(7.4)], [x + k, 1.18, z(7.4)]], 0.2, tone("#F2F4F5"), 12); } for (const k of [-0.6, 0.6]) props.tube([[x + k, 0.12, z(7.1)], [x + k, 0.12, z(7.7)]], 0.12, tone("#17191B"), 10); }
      for (const q of [30.8, 89]) props.box([q * YARD, 0.3, z(8.9)], [0.9, 0.6, 0.55], tone("#22262A"));
      props.tube(Array.from({ length: 24 }, (_, k): [number, number, number] => [(31 + k * 2.55) * YARD, 0.025, z(9.05 + 0.09 * Math.sin(k * 1.9))]), 0.022, tone("#101214"), 4);
      // Heaters between the benches.
      for (const k of [1, 3, 5]) {
        const x = (33 + k * 9) * YARD;
        heaters.box([x, 0.55, z(8.4)], [0.55, 0.7, 0.12], [1, 1, 1]);
        props.box([x, 0.55, z(8.52)], [0.7, 0.86, 0.12], tone("#2A2F31"));
        props.box([x, 0.08, z(8.45)], [0.5, 0.12, 0.4], tone("#1D2122"));
      }
    }
    this.props = this.thing(props, covered(this.plain) as typeof this.plain, "sideline props");
    this.heaters = this.thing(heaters, this.heat, "heaters");
    this.heaters.visible = false;
    const balls = new THREE.SphereGeometry(1, 7, 5).scale(0.14, 0.09, 0.09);
    this.kicked = new THREE.InstancedMesh(balls, new THREE.MeshLambertMaterial({ color: "#7A3B1E" }), 2);
    this.kicked.frustumCulled = false;
    this.kicked.name = "practice balls";
    this.group.add(this.kicked);
    this.setChains(35 * YARD, 45 * YARD);
    this.update(0, 0);
  }
  private thing(m: Mesher, mat: THREE.Material, name: string) {
    const mesh = new THREE.Mesh(m.geometry(), mat);
    mesh.name = name;
    mesh.castShadow = mat === this.plain;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }

  // ---------- What the game tells the sidelines ----------

  /** Puts the chains on the near sideline. x in metres. */
  setChains(scrimmage: number, gain: number) {
    const spots = [scrimmage, gain, scrimmage];
    const z = -1.5 * YARD;
    const p = this.poles.geometry.getAttribute("position") as THREE.BufferAttribute;
    let from = 0;
    spots.forEach((s, i) => {
      const x = clamp(s, 4 * YARD, 116 * YARD) + (i === 2 ? -0.5 : 0);
      const own = z + (i === 2 ? 0.7 : 0);
      for (let v = from; v < this.ends[i]; v++) p.setXYZ(v, this.rest[v * 3] + x, this.rest[v * 3 + 1], this.rest[v * 3 + 2] + own);
      from = this.ends[i];
      const holder = this.cast.find((c) => c.role === "chain" && c.n === i)!;
      holder.hx = x - 0.28;
      holder.hd = -own + 0.2;
    });
    p.needsUpdate = true;
  }
  /** The ball, in metres. `live` while a play is running. */
  ball(x: number, z: number, live: boolean) {
    const dt = this.t - this.ballT;
    // Faster than anybody runs: nobody is carrying it, it is on its way through the air.
    if (dt > 0.01) {
      const v = Math.hypot(x - this.at.x, z - this.at.z) / dt;
      if (live && dt < 0.3 && v > 11 && v < 45) this.incoming = this.t + 0.45;
      this.ballT = this.t;
    }
    this.at = { x, z, live };
  }
  /** Which side just took over the ball: both units get ready. */
  possession() {
    this.going = this.t;
  }
  /** Late in a close game: everyone is on their feet. */
  setTense(v: boolean) {
    this.tense = v;
  }
  private nextBreath = 0;
  private breather = 0;
  /** In the cold, one after another of them breathes out. One puff at a time, out of the same few hundred everything else uses. */
  breathe(dt: number, air: { exhale(x: number, y: number, z: number, fx: number, fz: number): void }) {
    if (!this.cold || this.wet || dt <= 0 || (this.nextBreath -= dt) > 0) return;
    this.nextBreath = 0.09;
    const { people } = this.crews[this.breather % this.crews.length], p = people[(this.breather * 7) % Math.max(1, people.length)];
    this.breather++;
    if (!p) return;
    const far = p.side === 1 || (p.role === "official" && p.n > 1);
    air.exhale(p.x, p.role === "bench" ? 1.22 : 1.62, far ? FIELD.wide + p.d : -p.d, 0, far ? -1 : 1);
  }
  weather(w: Weather) {
    this.wet = w.sky === "rain" && w.fall > 0;
    this.cold = w.sky === "snow" || this.wet || w.snow > 0;
    this.heaters.visible = w.sky === "snow" || w.snow > 0 || this.wet;
  }
  private ballT = 0;
  /** Until when a ball nobody holds counts as coming at them. */
  private incoming = -1;
  private hearts: [Heart | null, Heart | null] = [null, null];
  /** Set when the real head coaches are out there: these two stay out of their way. */
  stand: ((side: 0 | 1) => boolean) | null = null;
  /** Also told whatever the benches are told. */
  onNews: ((n: News) => void) | null = null;
  react({ kind, side }: News) {
    this.onNews?.({ kind, side });
    const toward = this.at.x;
    if (kind === "gain" || kind === "stop") {
      // A good play for one of them is a bad one for the other.
      for (const s of [0, 1] as const) this.hearts[s] = { glad: s === side, since: this.t, until: this.t + HOLD[kind], way: Math.floor(this.t * 7 + s) % 3 };
      return;
    }
    this.hearts = [null, null];
    const put = (s: 0 | 1, mood: Mood, big: number) => (this.moods[s] = { mood, big, since: this.t, until: this.t + HOLD[kind], toward });
    const other = side ? 0 : 1;
    if (kind === "injury") {
      put(0, "worry", side === 0 ? 1 : 0.5);
      put(1, "worry", side === 1 ? 1 : 0.5);
    } else if (kind === "badcall") {
      put(side, "mad", 1);
      put(other, "joy", 0.3);
    } else {
      const big = kind === "td" ? 1 : kind === "turnover" ? 0.85 : 0.5;
      put(side, "joy", big);
      put(other, "sad", big);
    }
    this.lastNews = this.t;
  }

  quality(q: Quality) {
    this.share = { low: 0.55, medium: 0.8, high: 1 }[q];
    for (const { figures, people } of this.crews) {
      figures.mesh.count = Math.max(people.filter((p) => KEY.includes(p.role)).length, Math.ceil(people.length * this.share));
      figures.mesh.castShadow = q !== "low";
    }
  }

  /** Moves everyone on by `dt` seconds. `hype` is the noise in the stands. */
  update(dt: number, hype: number) {
    this.t += dt;
    // A cheer nobody explained (a menu, a celebration) is the home side's.
    if (hype > 0.9 && this.lastHype <= 0.9 && this.t - this.lastNews > 8) this.react({ kind: "td", side: 0 });
    this.lastHype = hype;
    for (const s of [0, 1] as const) if (this.moods[s] && this.t >= this.moods[s]!.until) this.moods[s] = null;
    const snap = this.fresh;
    const ease = snap ? 1 : Math.min(1, dt * 7);
    const want = new Float32Array(16);
    for (const { figures, people } of this.crews) {
      const pose = figures.pose.array as Float32Array;
      const mat = figures.mesh.instanceMatrix.array as Float32Array;
      for (let i = 0; i < figures.mesh.count; i++) {
        const p = people[i];
        want.fill(0);
        const go = this.act(p, want);
        // Feet: walk to where they want to be.
        const dx = go.x - p.x;
        const dd = go.d - p.d;
        const far = Math.hypot(dx, dd);
        const out = p.side === 1 || (p.role === "official" && p.n > 1);
        let face = p.role === "photo" ? go.face : (out ? Math.PI - go.face : go.face);
        const moving = !snap && !this.still && far > 0.12;
        if (snap || this.still) {
          p.x = go.x;
          p.d = go.d;
        } else if (moving) {
          const v = Math.min(go.speed, far / Math.max(dt, 1e-3));
          p.x += (dx / far) * v * dt;
          p.d += (dd / far) * v * dt;
          p.stride += v * dt * (v > 2.5 ? 2.5 : 3.9);
          // Short steps back keep the eyes on the play.
          if (!go.back) face = Math.atan2(dx, p.role === "photo" ? dd : out ? -dd : dd);
          const run = v > 2.5 ? 1 : 0;
          const swing = Math.sin(p.stride) * (0.42 + 0.35 * run);
          want[J.legL] = swing;
          want[J.legR] = -swing;
          want[J.kneeL] = Math.max(0, Math.cos(p.stride)) * (0.7 + 0.8 * run);
          want[J.kneeR] = Math.max(0, -Math.cos(p.stride)) * (0.7 + 0.8 * run);
          // Arms swing unless they are busy overhead.
          if (p.role !== "head" && p.role !== "coord" && want[J.armR] < 1.5) {
            want[J.armL] = -swing * (0.7 + run);
            want[J.armR] = swing * (0.7 + run);
            want[J.elbowL] = want[J.elbowR] = 0.25 + run;
          }
          want[J.lean] = 0.05 + 0.2 * run;
          want[J.drop] = 0;
        }
        p.face = snap ? face : p.face + turnTo(face - p.face) * Math.min(1, dt * 6);
        for (let k = 0; k < 16; k++) pose[i * 16 + k] += (want[k] - pose[i * 16 + k]) * ease;
        figures.gear.array[i] = go.gear;
        // The real one is there: this one is not.
        const size = p.role === "head" && p.side !== 2 && this.stand?.(p.side) ? 0 : p.size;
        const c = Math.cos(p.face) * size;
        const s = Math.sin(p.face) * size;
        const z = p.role === "photo" ? p.d : p.side === 1 || (p.role === "official" && p.n > 1) ? FIELD.wide + p.d : -p.d;
        const m = i * 16;
        mat[m] = c;
        mat[m + 2] = -s;
        mat[m + 5] = size;
        mat[m + 8] = s;
        mat[m + 10] = c;
        mat[m + 12] = p.x;
        mat[m + 14] = z;
        mat[m + 15] = 1;
      }
      figures.pose.needsUpdate = true;
      figures.gear.needsUpdate = true;
      figures.mesh.instanceMatrix.needsUpdate = true;
    }
    this.practice();
    this.fresh = false;
  }

  /** The kickers' practice balls: off the tee and into the net. */
  private practice() {
    const mesh = this.kicked as THREE.InstancedMesh;
    const m = new THREE.Matrix4();
    for (const s of [0, 1]) {
      const u = this.still ? 0 : (this.t + s * 2.3) % 5;
      const fly = clamp((u - 2.45) / 0.4, 0, 1);
      const fall = clamp((u - 2.85) / 0.35, 0, 1);
      const x = 27 * YARD + 0.45 + fly * (31 * YARD - 27 * YARD - 0.55);
      const y = 0.12 + fly * 1.35 * (1 - fall * 0.95);
      mesh.setMatrixAt(s, m.makeTranslation(x, y, s ? FIELD.wide + 7.4 : -7.4));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** What one person wants to be doing right now. Fills `w` with joints, returns where to stand. */
  private act(p: Person, w: Float32Array): { x: number; d: number; face: number; speed: number; gear: number; back: boolean } {
    const t = this.still ? p.seed * 100 : this.t + p.seed * 100;
    /** Changes every `every` seconds. */
    const pick = (every: number, ways: number) => Math.floor(hash(p.seed * 97, Math.floor(t / every)) * ways);
    const wave = (speed: number, phase = 0) => Math.sin(t * speed + phase);
    const athlete = PLAYER.includes(p.role);
    let gear: number = athlete ? GEAR.helmet : GEAR.cap;
    let x = p.hx;
    let d = p.hd;
    let face = p.turn;
    let speed = 1.2;
    let back = false;
    const side = p.side < 2 ? (p.side as 0 | 1) : null;
    const bx = this.at.x;
    const arms = (arm: number, roll: number, elbow: number) => {
      w[J.armL] = w[J.armR] = arm;
      w[J.rollL] = w[J.rollR] = roll;
      w[J.elbowL] = w[J.elbowR] = elbow;
    };
    const right = (arm: number, roll: number, elbow: number) => ((w[J.armR] = arm), (w[J.rollR] = roll), (w[J.elbowR] = elbow));
    const left = (arm: number, roll: number, elbow: number) => ((w[J.armL] = arm), (w[J.rollL] = roll), (w[J.elbowL] = elbow));
    /** Weight from one foot to the other. */
    const shift = () => {
      const s = wave(0.55 + p.seed * 0.4);
      w[J.kneeL] = Math.max(0, s) * 0.28;
      w[J.legL] = Math.max(0, s) * 0.14;
      w[J.kneeR] = Math.max(0, -s) * 0.28;
      w[J.legR] = Math.max(0, -s) * 0.14;
      w[J.drop] = Math.abs(s) * 0.012;
      w[J.twist] = wave(0.31, 1) * 0.12;
      arms(0.03 * wave(0.9), 0.1, 0.15);
    };
    const folded = () => (arms(0.35, 0.02, 1.9), (w[J.rollL] = w[J.rollR] = -0.12), (w[J.elbowR] = 1.6));
    const hips = () => arms(-0.15, 0.55, 1.35);
    const drink = () => {
      gear = (gear | GEAR.bottle) & ~GEAR.helmet;
      const up = clamp(wave(1.1) * 2, 0, 1);
      right(0.3 + up * 0.8, 0.02, 1.2 + up * 1.1);
      w[J.headPitch] = -0.35 * up;
    };
    const clap = () => {
      const c = 0.5 + 0.5 * wave(11);
      arms(0.75, -0.05 - c * 0.25, 1.35);
    };
    const sit = () => {
      w[J.drop] = 0.45;
      w[J.legL] = w[J.legR] = 1.5;
      w[J.kneeL] = w[J.kneeR] = 1.5;
      w[J.rollL] = w[J.rollR] = 0.06;
    };
    const kneel = () => {
      w[J.drop] = 0.42;
      w[J.legL] = 1.5;
      w[J.kneeL] = 1.5;
      w[J.kneeR] = 1.57;
      arms(0.45, 0.05, 0.7);
      w[J.headPitch] = 0.25;
    };

    switch (p.role) {
      case "line": {
        shift();
        const doing = pick(7 + p.seed * 6, 8);
        if (doing === 0) folded();
        else if (doing === 1) hips();
        else if (doing === 2 || doing === 3) x = p.hx + (hash(p.seed, Math.floor(t / 9)) - 0.5) * 7;
        else if (doing === 4 && !this.cold) drink();
        else if (doing === 5) {
          // Helmet off and held at the side.
          gear = (gear & ~GEAR.helmet) | GEAR.carry;
          left(0.05, 0.22, 0.1);
        } else if (doing === 6) clap();
        else if (doing === 7) {
          const up = clamp(wave(1.7) * 2, 0, 1);
          arms(2.3 * up, 0.25, 1.9 * up);
        }
        break;
      }
      case "talk": {
        shift();
        const speaker = Math.floor(t / 3 + p.n / 3) % 3 === 0;
        if (speaker) {
          right(0.55 + wave(3.1) * 0.35, 0.25 + wave(2.2) * 0.2, 1.3 + wave(4.3) * 0.5);
          if (wave(0.7) > 0) left(0.4 + wave(2.6) * 0.3, 0.2, 1.1);
        } else {
          w[J.headPitch] = Math.max(0, wave(3.4)) * 0.18;
          if (pick(8, 3) === 0) folded();
          else if (pick(8, 3) === 1) hips();
        }
        w[J.headYaw] = wave(0.6) * 0.45;
        if (p.n % 3 === 2) gear = (gear & ~GEAR.helmet) | GEAR.carry;
        break;
      }
      case "bench": {
        sit();
        const doing = pick(9 + p.seed * 7, 6);
        w[J.lean] = 0.05 + 0.04 * wave(0.8);
        arms(0.45, 0.06, 0.7);
        if (doing === 1) {
          w[J.lean] = 0.55;
          arms(0.95, -0.06, 0.6);
          w[J.headPitch] = -0.35;
        } else if (doing === 2) drink();
        else if (doing === 3) {
          gear &= ~GEAR.helmet;
          gear |= GEAR.carry;
          left(0.5, 0.05, 1.2);
          w[J.lean] = 0.3;
        } else if (doing === 4) {
          // Heads down over the pictures.
          arms(0.6, -0.1, 1.3);
          right(0.6 + 0.2 * wave(2), -0.1, 1.4);
          w[J.headPitch] = 0.5;
          gear &= ~GEAR.helmet;
        } else if (doing === 5) {
          w[J.headYaw] = (p.n % 2 ? 1 : -1) * 0.8;
          right(0.7 + wave(3) * 0.3, 0.2, 1.3);
          gear &= ~GEAR.helmet;
        }
        break;
      }
      case "rest": {
        shift();
        gear &= ~GEAR.helmet;
        const doing = pick(6 + p.seed * 5, 3);
        if (doing === 0) drink();
        else if (doing === 1) hips();
        else right(0.6 + wave(2.4) * 0.3, 0.2, 1.3);
        break;
      }
      case "warm": {
        const doing = (p.n + Math.floor(t / 11)) % 4;
        if (doing === 0) {
          // High knees.
          const s = wave(7);
          w[J.legL] = Math.max(0, s) * 1.35;
          w[J.kneeL] = Math.max(0, s) * 1.6;
          w[J.legR] = Math.max(0, -s) * 1.35;
          w[J.kneeR] = Math.max(0, -s) * 1.6;
          arms(0, 0.12, 1.5);
          w[J.armL] = -s * 0.8;
          w[J.armR] = s * 0.8;
          w[J.jump] = Math.abs(s) * 0.05;
        } else if (doing === 1) {
          // Arm circles.
          shift();
          arms(wave(4) * 0.45, 1.5 + Math.cos(t * 4) * 0.45, 0.05);
        } else if (doing === 2) {
          // Jumping jacks.
          const s = 0.5 + 0.5 * wave(6.5);
          arms(0, 0.2 + s * 2.6, 0.1);
          w[J.jump] = Math.abs(Math.cos(t * 3.25)) * 0.16;
          w[J.legL] = w[J.legR] = 0;
          w[J.twist] = 0;
        } else {
          // Stretching down to the toes.
          const s = 0.5 + 0.5 * wave(1.6);
          w[J.lean] = 1.3 * s;
          arms(1.2 * s, 0.1, 0.05);
          w[J.drop] = 0.05 * s;
          w[J.kneeL] = w[J.kneeR] = 0.2 * s;
          w[J.legL] = w[J.legR] = 0.1 * s;
        }
        if (doing !== 1) gear &= ~GEAR.helmet;
        break;
      }
      case "kicker": {
        const u = this.still ? 0 : (this.t + (p.side ? 2.3 : 0)) % 5;
        const step = clamp((u - 1.3) / 1.1, 0, 1);
        const rest = clamp((u - 3.4) / 1.2, 0, 1);
        x = p.hx - 0.9 + (step - rest) * 1.2;
        speed = 2.2;
        shift();
        if (u > 2.15 && u < 2.45) {
          w[J.legR] = -0.9;
          w[J.kneeR] = 1.4;
          arms(0.3, 1, 0.3);
        } else if (u >= 2.45 && u < 3.2) {
          w[J.legR] = 1.7;
          w[J.kneeR] = 0.15;
          w[J.lean] = -0.15;
          arms(0.4, 1.2, 0.3);
          w[J.jump] = u < 2.8 ? 0.08 : 0;
        } else if (u < 1.3) {
          w[J.headPitch] = 0.45;
          w[J.lean] = 0.18;
        }
        face = p.turn;
        break;
      }
      case "unit": {
        shift();
        const go = this.still ? 0 : this.t - this.going;
        if (go < 9) {
          d = 2;
          speed = 2.8;
          if (go < 3) arms(2.1, 0.2, 2);
          else w[J.jump] = Math.max(0, wave(9)) * 0.08;
        } else {
          if (pick(5, 3) === 0) {
            w[J.jump] = Math.max(0, wave(7.5)) * 0.1;
            arms(wave(7.5) * 0.3, 0.35, 0.5);
          }
          if (pick(13, 4) === 0) gear = (gear & ~GEAR.helmet) | GEAR.carry;
        }
        break;
      }
      case "head": {
        shift();
        gear |= GEAR.set | GEAR.sheet;
        x = clamp(bx + Math.sin(t * 0.23) * 4.5, 35 * YARD, 85 * YARD);
        left(0.35, 0.05, 1.45);
        w[J.headPitch] = pick(3, 3) === 0 ? 0.4 : 0;
        const heart = side === null || this.t > (this.hearts[side]?.until ?? -1) ? null : this.hearts[side]!, doing = pick(4, 5);
        if (heart) {
          const u = this.t - heart.since;
          w[J.headPitch] = 0;
          if (heart.glad) {
            // A pump of the fist, a clap, or a word and a pointed finger for the man who made it.
            if (heart.way === 0) { const k = Math.max(0, Math.sin(Math.min(u, 1.5) * 8.4)); right(1.1 + k * 0.7, 0.05, 1.9 - k * 0.5); w[J.kneeL] = w[J.kneeR] = 0.2 * k; w[J.twist] = 0.3 * k; }
            else if (heart.way === 1) clap();
            else { right(1.55, 0.1, 0.1 + 0.3 * Math.max(0, wave(9))); w[J.headPitch] = 0.12 * Math.max(0, wave(5)); }
          } else if (heart.way === 0) {
            // Both arms thrown out: what was that?
            const k = clamp(u * 4, 0, 1) * (u < 2.2 ? 1 : 0.3);
            arms(0.5 * k, 1.15 * k, 0.6);
            w[J.headYaw] = wave(2.6) * 0.5 * k;
          } else if (heart.way === 1) {
            // The sheet comes down hard against his leg, and he turns away.
            const k = u < 0.5 ? u * 2 : Math.max(0, 1 - (u - 0.5) * 7);
            right(2.4 * k, 0.1, 0.9);
            w[J.lean] = u > 0.55 ? 0.2 : 0;
            if (u > 1) { face = 1.9; hips(); w[J.headPitch] = 0.35; }
          } else {
            // Down with his hands on his knees, looking at the grass.
            w[J.lean] = 0.75; w[J.kneeL] = w[J.kneeR] = 0.45; w[J.legL] = w[J.legR] = 0.22; w[J.drop] = 0.06;
            arms(0.95, 0.12, 0.25);
            w[J.headPitch] = 0.3 + 0.12 * wave(3);
          }
        } else if (doing === 0) right(1, -0.35, 1.9);
        else if (doing === 1) right(1.5 + wave(5) * 0.2, 0.35, 0.4);
        else if (doing === 2) (left(0.9, -0.25, 1.9), right(0.6, -0.1, 1.6));
        break;
      }
      case "coord": {
        shift();
        gear |= GEAR.set | GEAR.sheet;
        x = p.hx + wave(0.19) * 3;
        left(0.3, 0.05, 1.4);
        // A run of signals, then back to the sheet.
        if (pick(6, 2) === 0) {
          const s = Math.floor(t * 2.6 + p.n) % 5;
          if (s === 0) arms(0.1, 1.5, 0.05);
          else if (s === 1) right(2.3, 0.2, 2.2);
          else if (s === 2) arms(2.9, 0.15, 0.1);
          else if (s === 3) (right(0.9, -0.5, 1.4), left(0.9, -0.5, 1.4));
          else right(1.55, 1.1, 0);
        } else right(0.95, -0.3, 1.9);
        break;
      }
      case "poscoach": {
        shift();
        gear |= p.n === 0 ? GEAR.set : GEAR.sheet;
        x = p.hx + (hash(p.seed, Math.floor(t / 12)) - 0.5) * 6;
        if (pick(14, 4) === 0) {
          // Turns round to see the play.
          face = 0;
          hips();
        } else {
          w[J.lean] = 0.22 + wave(0.9) * 0.12;
          right(0.8 + wave(3.3) * 0.45, 0.2 + wave(2.1) * 0.25, 1.1 + wave(4) * 0.6);
          if (pick(4, 2) === 0) left(0.7 + wave(2.9) * 0.4, 0.25, 1.2);
          w[J.headPitch] = 0.2;
        }
        break;
      }
      case "trainer": {
        shift();
        gear |= GEAR.bag;
        if (pick(11, 3) === 0) x = p.hx + (hash(p.seed, Math.floor(t / 11)) - 0.5) * 8;
        break;
      }
      case "ballboy": {
        shift();
        gear |= GEAR.ball;
        x = clamp(bx + (p.n ? 9 : -9), 12 * YARD, 108 * YARD);
        speed = 2.4;
        right(0.35, 0.1, 0.9);
        break;
      }
      case "official": {
        gear = GEAR.cap | GEAR.stripes;
        shift();
        x = clamp(bx + (p.n % 2 ? 2.5 : -1.5), 2 * YARD, 118 * YARD);
        speed = this.at.live ? 4.5 : 1.8;
        if (pick(5, 4) === 0) hips();
        break;
      }
      case "chain": {
        shift();
        right(0.6, -0.1, 1.3);
        break;
      }
      case "photo": {
        if (p.seed < 0.5) kneel();
        else shift();
        arms(1, -0.25, 1.7);
        break;
      }
    }

    const mood = side === null ? null : this.moods[side];
    // Nobody moves as one: each takes a moment of their own.
    const since = mood ? this.t - mood.since - p.seed * 0.7 : -1;
    const busy = p.role === "kicker" || p.role === "ballboy";
    if (mood && since > 0 && !busy) {
      const { big } = mood;
      const seated = p.role === "bench";
      if (mood.mood === "joy" && big >= 0.5) {
        if (seated) {
          w.fill(0);
          d = p.hd - 0.6;
        }
        gear &= ~GEAR.bottle;
        const way = Math.floor(p.seed * 31) % 4;
        const hop = Math.abs(wave(8 + p.seed * 2));
        if (big >= 0.8) {
          w[J.jump] = way < 2 ? hop * 0.34 : 0;
          w[J.kneeL] = w[J.kneeR] = way < 2 ? (1 - hop) * 0.4 : 0;
          if (way === 0) arms(2.85 + wave(9) * 0.2, 0.3, 0.2);
          else if (way === 1) (right(2.8, 0.15, 0.7 + wave(12) * 0.6), left(0.3, 0.4, 1.6));
          else if (way === 2) {
            // High fives with a neighbour.
            face = (p.n % 2 ? -1 : 1) * 1.45;
            right(2.3 + wave(6) * 0.4, -0.05, 0.5);
          } else arms(1 + wave(10) * 0.4, -0.1, 1.5);
          // Down the line toward where it happened.
          if ((p.role === "line" || p.role === "unit") && p.seed > 0.35 && big >= 1) {
            x = clamp(p.hx + clamp(mood.toward - p.hx, -9, 9), 30 * YARD, 95 * YARD);
            speed = 4;
          }
        } else if (way < 2) clap();
        else right(2.2, 0.1, 1.2 + wave(9) * 0.7);
        if (p.role === "head" || p.role === "coord") {
          w[J.jump] *= 0.3;
          right(2.5, 0.2, 1.2 + wave(10) * 0.7);
          if (p.role === "head" && big >= 0.8) {
            if (since < 1.6) { arms(2.9, 0.35, 0.15); w[J.jump] = hop * 0.2; }
            else if (since < 3.2) {
              // Straight to his coordinator, and arms round him.
              x = p.hx + (p.side ? 2 : -2) * 1.4;
              speed = 3.4;
              if (since > 2.4) { arms(1.25, -0.2, 0.9); w[J.lean] = 0.14; }
            } else {
              // Then down the line of them, a hand on every helmet.
              gear &= ~GEAR.sheet;
              x = clamp(p.hx + (p.side ? -1 : 1) * (since - 3.2) * 1.5, 34 * YARD, 86 * YARD);
              d = 1.35;
              speed = 1.7;
              face = Math.PI;
              right(1.95 + 0.4 * Math.max(0, wave(7.4)), 0.05, 0.35);
              left(0.3, 0.05, 1.3);
            }
          }
        }
      } else if (mood.mood === "sad") {
        const way = Math.floor(p.seed * 13) % 4;
        w[J.headPitch] = 0.55;
        w[J.lean] = seated ? 0.6 : 0.12;
        w[J.jump] = 0;
        if (way === 0) arms(2.5, 0.75, 2.3);
        else if (way === 1) hips();
        else if (way === 2 && !seated) {
          face = Math.PI * 0.75;
          arms(0, 0.1, 0.1);
        } else arms(seated ? 1.3 : 0, 0.08, seated ? 1.9 : 0.1);
        w[J.headYaw] = wave(2.3) * 0.3;
        d = seated ? d : p.hd + 0.4;
        if (p.role === "head" && big >= 0.8) {
          w[J.headPitch] = w[J.lean] = 0;
          if (since < 1.1) arms(2.5, 0.75, 2.3);
          else if (since < 2) {
            // Off comes the headset, and down it goes.
            gear &= ~GEAR.set;
            const k = clamp((since - 1.1) / 0.45, 0, 1);
            right(2.7 * (1 - k) + 0.3 * k, 0.15, 0.5);
            w[J.lean] = 0.4 * k;
          } else {
            gear &= ~GEAR.set;
            x = p.hx + wave(0.9) * 2.2;
            speed = 2;
            if (wave(0.45) > 0) hips(); else right(1.4 + wave(8) * 0.3, 0.3, 0.3);
            w[J.headYaw] = wave(1.4) * 0.6;
          }
        }
      } else if (mood.mood === "mad") {
        if (seated && p.seed > 0.4) {
          w.fill(0);
          d = p.hd - 0.5;
        }
        const way = Math.floor(p.seed * 17) % 3;
        if (way === 0) arms(0.5 + wave(7) * 0.3, 1.25, 0.6);
        else if (way === 1) arms(1.2, 0.9 + wave(5) * 0.4, 1);
        else hips();
        if (p.role === "head" || p.role === "coord") {
          d = 0.45;
          speed = 2.6;
          w[J.lean] = 0.18;
          right(1.5 + wave(9) * 0.35, 0.15, 0.3);
          left(0.6, 0.9 + wave(7) * 0.4, 0.8);
        }
      } else if (mood.mood === "worry") {
        if (p.role === "trainer" && big >= 1) {
          x = mood.toward + (p.n ? 0.9 : -0.9);
          // Out onto the grass, to where the player went down.
          const spot = side ? this.at.z - FIELD.wide : -this.at.z;
          d = spot + 0.4;
          speed = 3.6;
          if (Math.abs(p.d - d) < 0.3) kneel();
        } else if (athlete && p.seed < 0.6 * big + 0.2) {
          w.fill(0);
          kneel();
          gear = (gear & ~GEAR.helmet) | GEAR.carry;
          d = seated ? p.hd - 0.8 : d;
        } else if (!seated) folded();
      }
    } else if (this.tense && side !== null && !busy && p.role !== "warm") {
      // Late and close: on their feet and up to the line.
      if (p.role === "bench" || p.role === "rest" || p.role === "talk") {
        w.fill(0);
        shift();
        d = 4 + (p.seed * 2.4);
        x = p.hx + (p.seed - 0.5) * 2;
        face = 0;
      }
      if (athlete) {
        if (p.seed < 0.35) arms(0.1, 1.15, 0.2);
        else if (p.seed < 0.6) {
          w[J.lean] = 0.35;
          arms(0.6, 0.05, 0.3);
          w[J.kneeL] = w[J.kneeR] = 0.35;
          w[J.drop] = 0.05;
        } else if (p.seed < 0.75) w[J.jump] = Math.max(0, wave(7)) * 0.09;
      }
    }

    // Dressed for the weather.
    if (this.cold) {
      const active = p.role === "unit" || p.role === "warm" || p.role === "kicker" || p.role === "official" || p.role === "chain";
      if (!active && p.seed < 0.85) {
        // Capes in the rain for some, parkas for the rest.
        gear |= this.wet && p.seed > 0.4 ? GEAR.cape : GEAR.parka;
        if (p.role === "bench") gear &= ~GEAR.carry;
      }
      if (athlete) gear &= ~GEAR.bottle;
      if (!mood && !this.wet && p.role !== "bench" && p.role !== "kicker" && pick(5, 4) === 0) {
        // Rubbing hands and stamping.
        arms(0.7, -0.22, 1.5 + wave(13) * 0.12);
        w[J.kneeL] = Math.max(0, wave(5)) * 0.4;
        w[J.legL] = w[J.kneeL] * 0.5;
      }
    }

    // Eyes on the ball: the head first, the shoulders after it.
    const onDuty = p.role === "line" || p.role === "unit" || p.role === "head" || p.role === "coord" || p.role === "official" || p.role === "bench" || p.role === "ballboy" || p.role === "trainer" || p.role === "chain";
    if (onDuty && !this.still && !(mood && mood.mood !== "mad")) {
      const out = p.side === 1 || (p.role === "official" && p.n > 1);
      const toBall = Math.atan2(bx - p.x, out ? p.d + FIELD.wide - this.at.z : this.at.z + p.d);
      const look = turnTo((out ? Math.PI - toBall : toBall) - face);
      // Those far from their reading turn their whole body while a play runs.
      if (this.at.live && p.role !== "bench" && p.role !== "chain") face += clamp(look, -0.9, 0.9) * 0.6;
      const rest = turnTo((out ? Math.PI - toBall : toBall) - face);
      if (w[J.headPitch] < 0.3) w[J.headYaw] = clamp(rest, -1.15, 1.15) * 0.8;
      if (p.role !== "bench") w[J.twist] += clamp(rest, -1.15, 1.15) * 0.25;
    }

    // Out of the way of a play coming over the line.
    if (this.at.live && !this.still && p.role !== "photo") {
      const out = p.side === 1 || (p.role === "official" && p.n > 1);
      const past = out ? this.at.z - FIELD.wide : -this.at.z;
      if (this.t < this.incoming && past > -7 && Math.abs(p.x - bx) < 5 && p.d < Math.max(past, 0) + 6) {
        // A ball in the air: heads down, hands over them, right where they stand.
        speed = 0;
        kneel();
        arms(2.5, 0.5, 2.1);
        w[J.lean] = 0.62;
        w[J.headPitch] = 0.7;
        w[J.headYaw] = 0;
        w[J.jump] = 0;
      } else if (past > -3.5 && Math.abs(p.x - bx) < 6 && p.d < Math.max(past, 0) + 3) {
        d = Math.min(10.6, Math.max(past, 0) + 3.4);
        x = p.hx + (p.x < bx ? -2 : 2);
        if (p.role === "official" || p.role === "head") x = p.x + (p.x < bx ? -1.5 : 1.5);
        speed = 4;
        back = true;
        face = 0;
        arms(0.7, 0.8, 0.7);
        w[J.lean] = -0.12;
        w[J.jump] = 0;
      }
    }
    if (this.still) w[J.jump] = 0;
    return { x, d, face, speed, gear, back };
  }

  dispose() {
    for (const { figures } of this.crews) figures.dispose();
    for (const m of [this.poles, this.props, this.heaters, this.kicked]) m.geometry.dispose();
    (this.kicked.material as THREE.Material).dispose();
    (this.kicked as THREE.InstancedMesh).dispose();
    this.mats.skin.dispose();
    this.mats.shadow.dispose();
    this.plain.dispose();
    this.heat.dispose();
  }
}
