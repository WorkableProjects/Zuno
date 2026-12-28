/**
 * The playoffs on the field: teams out of the tunnel, the coin toss, halftime at the Zuno Bowl, the trophy and the MVP.
 * The plan (ceremonyPlan.ts) says where everybody is; this draws it, along with the smoke, lights, fire and paper.
 */
import { BOWL } from "../gmWords";
import * as THREE from "three";
import type { TeamLook } from "./playerView";
import { PlayerView } from "./playerView";
import { PART_COUNT, scaleOf } from "../sim/physics/body";
import { WALL } from "./bowl";
import type { Shot } from "./cameras";
import {
  POUR, BURST, HOLD, ceremonyShot, coinAt, coinPlace, hands, LEVEL, lengthOf, LIFT, meeting, podiumAt, STAGE, STAR, traditionAt, walkoutAt, walkoutBeat, walkoutLength, writePose,
  type Man, type ShowCue, type ShowRound, type Stand,
} from "./ceremonyPlan";
import { FIELD, readable, rng, type Quality, type StadiumTeam, type V3 } from "./look";
import { canvas, drawCrest, fitText, loadFonts } from "./paint";
import { Beam, Particles, type Bit } from "./particles";
import { buildHoliday, buildProp, effect, HOLIDAY_FX, type Built, type Holiday } from "./traditionArt";
import { traditionFor } from "./traditions";
import type { FieldStage } from "./stage";

const METAL: Record<ShowRound, string> = { REG: "#E6E7E3", WC: "#E6E7E3", DIV: "#C9D3DE", CONF: "#D8A07C", BOWL: "#D9B65B" };
const WORDS: Record<ShowRound, string> = { REG: "", WC: "WILD CARD", DIV: "DIVISIONAL", CONF: "CHAMPIONSHIP", get BOWL() { return BOWL.toUpperCase(); } };
/** Everyone on the field for a ceremony, by picture quality. */
const CROWD: Record<Quality, number> = { high: 22, medium: 16, low: 10 };
const SHARE: Record<Quality, number> = { high: 1, medium: 0.65, low: 0.35 };

const signTexture = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const [c, g] = canvas(w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  draw(g);
  // Drawn again once the lettering has loaded.
  void loadFonts().then(() => { g.clearRect(0, 0, w, h); draw(g); t.needsUpdate = true; });
  return t;
};

/** Zuno Bowl paint for the middle of the field: the ball on its stand, over the name. */
export function bowlArt(paint: string): HTMLCanvasElement {
  const [c, g] = canvas(1024, 1024);
  const draw = () => {
    g.clearRect(0, 0, 1024, 1024);
    g.fillStyle = "#0E0B05";
    g.beginPath();
    g.moveTo(512, 26);
    g.lineTo(998, 300);
    g.lineTo(998, 724);
    g.lineTo(512, 998);
    g.lineTo(26, 724);
    g.lineTo(26, 300);
    g.closePath();
    g.fill();
    g.lineWidth = 26;
    g.strokeStyle = paint;
    g.stroke();
    g.fillStyle = paint;
    g.beginPath();
    g.ellipse(512, 250, 92, 150, 0.3, 0, Math.PI * 2);
    g.fill();
    g.fillRect(0, 432, 1024, 250);
    g.fillStyle = "#0E0B05";
    fitText(g, BOWL.toUpperCase(), 512, 557, 940, 230, "slab");
    g.fillStyle = paint;
    fitText(g, "CHAMPIONSHIP", 512, 768, 560, 84, "tall", 0.08);
  };
  draw();
  void loadFonts().then(draw);
  return c;
}

/** The Zuno Bowl trophy, or a conference's cup in its own metal: a football standing on blades. */
function trophy(round: ShowRound): THREE.Group {
  const out = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: METAL[round], metalness: 1, roughness: 0.24, envMapIntensity: 2.4, emissive: METAL[round], emissiveIntensity: 0.14 });
  const dark = new THREE.MeshStandardMaterial({ color: "#14110A", roughness: 0.5 });
  const add = (g: THREE.BufferGeometry, m: THREE.Material, y: number) => { const x = new THREE.Mesh(g, m); x.position.y = y; x.castShadow = true; out.add(x); return x; };
  add(new THREE.CylinderGeometry(0.17, 0.19, 0.07, 6), dark, 0.035);
  add(new THREE.CylinderGeometry(0.145, 0.16, 0.03, 6), metal, 0.085);
  if (round === "BOWL") for (let i = 0; i < 3; i++) {
    const blade = add(new THREE.CylinderGeometry(0.018, 0.05, 0.36, 4), metal, 0.27);
    const a = (i / 3) * Math.PI * 2;
    blade.position.x = Math.cos(a) * 0.055;
    blade.position.z = Math.sin(a) * 0.055;
    blade.rotation.set(-Math.sin(a) * 0.2, a, Math.cos(a) * 0.2);
  } else add(new THREE.CylinderGeometry(0.035, 0.1, 0.34, 12), metal, 0.26);
  // Pointed at both ends, like the real thing.
  const ball = new THREE.LatheGeometry(Array.from({ length: 17 }, (_, i) => { const u = i / 16; return new THREE.Vector2(0.092 * Math.sin(Math.PI * u) ** 0.8, (u - 0.5) * 0.32); }), 20);
  add(ball, metal, 0.57).rotation.z = 0.16;
  return out;
}

export class Ceremony {
  /** What stands by the home tunnel, and the seconds left of its moment after a home score. */
  private prop: Built | null = null;
  private day: Holiday = "none";
  private bursts: Array<{ p: Particles; t: number }> = [];
  private hit = 0;
  private clock = 0;
  private pool = new Map<string, { view: PlayerView; k: number; data: Float32Array; team: 0 | 1 }>();
  private dress = new THREE.Group();
  private set = new THREE.Group();
  private parts: Particles[] = [];
  private beams: Beam[] = [];
  private cup: THREE.Group | null = null;
  private coin: THREE.Mesh | null = null;
  private cue: ShowCue | null = null;
  private men: Array<{ m: ReturnType<Ceremony["man"]>; at: (t: number) => Stand }> = [];
  /** A follow spot. It hangs over every game, switched off, because adding a light mid-game would rebuild every material. */
  private spot = new THREE.SpotLight("#FFF6E4", 0, 90, 0.34, 0.7, 1.6);
  private bright = 1;
  private cheered = -9;
  t = 0;

  constructor(private stage: FieldStage, private model: THREE.Object3D, private teams: [StadiumTeam, StadiumTeam], private looks: [TeamLook, TeamLook], private keys: [string, string]) {}

  get active() {
    return this.cue !== null;
  }
  private get mouth(): V3 {
    const e = this.stage.stadium.rooms.spots.tunnel.eye;
    return [e[0] + 12.5, 0, e[2] - 1.1];
  }

  /** What a playoff ground wears all game: the arch over the tunnel and boards along the walls. Null takes it down. */
  dressFor(round: ShowRound | null, day: Holiday = "none", neutral = false) {
    this.stage.remove(this.dress);
    this.dress = new THREE.Group();
    this.stage.remove(this.spot, this.spot.target);
    this.stage.add(this.spot, this.spot.target);
    this.day = day;
    this.prop = null;
    const m = this.mouth;
    if (!neutral) {
      // The home club's own, all season long.
      const [a, b] = this.teams[0].colors;
      this.prop = buildProp(traditionFor(this.teams[0]).prop, a, b);
      this.prop.group.position.set(m[0], 0, m[2]);
      this.dress.add(this.prop.group);
    }
    const extra = buildHoliday(day);
    if (extra) { extra.position.set(m[0], 0, m[2]); this.dress.add(extra); }
    if (!round || round === "REG") { this.stage.add(this.dress); return; }
    const paint = METAL[round], level = LEVEL[round];
    const ink = new THREE.MeshStandardMaterial({ color: "#0E0D0A", roughness: 0.6 });
    const metal = new THREE.MeshStandardMaterial({ color: paint, metalness: 0.85, roughness: 0.35 });
    const box = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x: number, y: number, z: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; this.dress.add(b); return b; };
    const [x, , z] = this.mouth;
    const sign = new THREE.MeshBasicMaterial({ map: signTexture(1024, 160, (g) => {
      g.fillStyle = "#0E0D0A"; g.fillRect(0, 0, 1024, 160);
      g.fillStyle = paint; g.fillRect(0, 0, 1024, 12); g.fillRect(0, 148, 1024, 12);
      fitText(g, WORDS[round], 512, 82, 940, 112, round === "BOWL" ? "slab" : "tall", 0.03);
    }) });
    // The round's own arch stands over whatever the home club has built.
    const high = (this.prop ? 7 : 3.4) + level * 0.25;
    for (const s of [-1, 1]) {
      box(0.55, high, 0.55, ink, x + 0.9, high / 2, z + s * 3.1);
      box(0.6, 0.16, 0.6, metal, x + 0.9, 0.5, z + s * 3.1);
      box(0.6, 0.16, 0.6, metal, x + 0.9, high - 0.4, z + s * 3.1);
    }
    box(0.6, 1.15, 7.2, [sign, ink, ink, ink, ink, ink], x + 0.9, high + 0.5, z);
    // Boards on the walls. More of the ground is covered each round.
    const word = signTexture(2048, 128, (g) => {
      g.fillStyle = "#0E0D0A"; g.fillRect(0, 0, 2048, 128);
      g.fillStyle = paint; g.fillRect(0, 118, 2048, 10);
      for (let i = 0; i < 4; i++) {
        if (round !== "WC") drawCrest(g, this.teams[i % 2], 60 + i * 512, 60, 92);
        g.fillStyle = paint;
        fitText(g, WORDS[round], 300 + i * 512, 62, 360, 80, round === "BOWL" ? "slab" : "tall", 0.03);
      }
    });
    word.wrapS = THREE.RepeatWrapping;
    const long = FIELD.long * (0.3 + level * 0.14);
    word.repeat.set(long / 26, 1);
    const board = new THREE.MeshStandardMaterial({ map: word, roughness: 0.8, emissive: "#FFFFFF", emissiveMap: word, emissiveIntensity: 0.35 });
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(long, 1.22), board);
      b.position.set(FIELD.midX, 0.68, s < 0 ? -WALL.side + 0.07 : FIELD.wide + WALL.side - 0.07);
      if (s > 0) b.rotation.y = Math.PI;
      this.dress.add(b);
    }
    this.stage.add(this.dress);
  }

  private man(team: 0 | 1, m: Man, n: number) {
    const id = `${team}-${m.num}-${m.heightIn}-${m.weightLb}-${n}-${m.wear?.key ?? ""}`;
    let x = this.pool.get(id);
    if (!x) {
      const view = new PlayerView(this.model, { team, num: m.num, heightIn: m.heightIn, weightLb: m.weightLb }, this.looks[team], this.keys[team], m.wear);
      view.outdoors = true;
      x = { view, k: scaleOf({ heightIn: m.heightIn, weightLb: m.weightLb, speed: 0, strength: 0, agility: 0 }), data: new Float32Array(PART_COUNT * 7), team };
      this.pool.set(id, x);
      this.stage.add(view.group);
    }
    x.view.group.visible = true;
    return x;
  }

  /** The home crowd's moment after a touchdown: the prop comes alive and goes off, while the football goes on. */
  celebrate(side: 0 | 1) {
    const r = rng(Math.floor(this.clock * 1000) + 11), share = SHARE[this.stage.quality] * 0.8, m = this.mouth;
    const own = this.teams[side].colors.map((c) => new THREE.Color(c));
    const list: Particles[] = side === 0 && this.prop ? traditionFor(this.teams[0]).fx.map((f) => effect(f, m, own[0], own[1], 0, 2.6, r, share)) : [];
    const h = HOLIDAY_FX[this.day], day = h.colors.map((c) => new THREE.Color(c));
    if (side === 0) for (const f of h.fx) list.push(effect(f, m, day[0], day[1], 0.2, 3, r, share));
    for (const p of list) { this.stage.add(p.mesh); this.bursts.push({ p, t: 0 }); }
    if (side === 0) this.hit = 4.5;
  }
  /** One frame of ordinary football: the prop idles, and a celebration burns out. */
  idle(dt: number) {
    this.clock += dt;
    this.hit = Math.max(0, this.hit - dt);
    this.move(Math.min(1, this.hit));
    for (const b of this.bursts) b.p.t = b.t += dt;
    for (const b of this.bursts.filter((x) => x.t > 9)) this.stage.remove(b.p.mesh);
    this.bursts = this.bursts.filter((x) => x.t <= 9);
  }
  private move(hit: number) {
    for (const f of this.prop?.moving ?? []) f(this.clock, hit);
  }

  play(cue: ShowCue) {
    this.clear();
    this.cue = cue;
    this.t = 0;
    this.cheered = -9;
    this.bright = this.stage.renderer.toneMappingExposure;
    this.set = new THREE.Group();
    const q = this.stage.quality, share = SHARE[q], level = LEVEL[cue.round], r = rng(cue.key + 5);
    const team = this.teams[cue.side];
    const own = team.colors.map((c) => new THREE.Color(c)), white = new THREE.Color("#F4F5F1"), gold = new THREE.Color(METAL[cue.round]);
    const n = Math.min(cue.men.length, CROWD[q]);
    const mouth = this.mouth;
    const pick = (list: THREE.Color[]) => list[Math.floor(r() * list.length)];
    const many = (count: number, make: (i: number) => Bit) => Array.from({ length: Math.max(6, Math.round(count * share)) }, (_, i) => make(i));
    const add = (p: Particles) => { this.parts.push(p); this.set.add(p.mesh); };
    const light = (from: V3, color: THREE.Color, wide: number, k = 1) => { const b = new Beam(new THREE.Vector3(...from), color, wide, k); this.beams.push(b); this.set.add(b.group); };
    const smoke = (at: V3[], from: number, to: number, push: V3, count: number, size = 0.7, k = 1) => add(new Particles({ look: "smoke", fall: -0.12, drag: 0.9, grow: 4.2, strength: k, bits: many(count, (i) => {
      const o = at[i % at.length], tint = white.clone().multiplyScalar(0.8).lerp(own[0], 0.2 + r() * 0.5);
      return { at: [o[0], o[1] + 0.2, o[2]], v: [push[0] * (0.4 + r()), push[1] * (0.4 + r()), push[2] * (r() - 0.5) * 2], born: from + (to - from) * r(), life: 2.6 + r() * 2, size: size * (0.7 + r() * 0.6), color: tint };
    }) }));
    const fire = (at: V3[], times: number[], high: number, big = 1) => {
      const hot = [new THREE.Color(5, 2.3, 0.5), new THREE.Color(4, 1.1, 0.16), new THREE.Color(6, 4, 1.6)];
      add(new Particles({ look: "spark", fall: -1, drag: 1.7, grow: 0.25, strength: big > 1 ? 0.2 : 0.7, bits: times.flatMap((s) => many(300, (i) => {
        const o = at[i % at.length];
        return { at: [o[0], o[1], o[2]], v: [(r() - 0.5) * 1.5, high * (1 + r() * 1.5), (r() - 0.5) * 1.5], born: s + r() * 0.7, life: 0.35 + r() * 0.5, size: (0.34 + r() * 0.3) * big, color: pick(hot) };
      })) }));
    };
    const fountain = (at: V3[], from: number, to: number, high: number, colors: THREE.Color[]) => add(new Particles({ look: "spark", fall: 9, drag: 0.5, bits: many(420, (i) => {
      const o = at[i % at.length];
      return { at: o, v: [(r() - 0.5) * 2, high * (0.75 + r() * 0.4), (r() - 0.5) * 2], born: from + (to - from) * r(), life: 0.9 + r() * 0.7, size: 0.035 + r() * 0.03, color: pick(colors).clone().multiplyScalar(4) };
    }) }));
    const shells = (times: number[], colors: THREE.Color[]) => add(new Particles({ look: "spark", fall: 3, drag: 1.3, bits: times.flatMap((s, j) => {
      const c = colors[j % colors.length].clone().multiplyScalar(5), o: V3 = [FIELD.midX + (r() - 0.5) * 70, 15 + r() * 9, FIELD.midZ + (cue.kind === "halfshow" ? (r() - 0.7) * 50 : -14 - r() * 16)];
      return many(150, () => {
        const a = r() * Math.PI * 2, y = r() * 2 - 1, f = Math.sqrt(1 - y * y), v = 10 + r() * 3;
        return { at: o, v: [Math.cos(a) * f * v, y * v, Math.sin(a) * f * v] as V3, born: s, life: 1.1 + r() * 0.8, size: 0.16, color: c };
      });
    }) }));
    const paper = (from: V3[], start: number, count: number, colors: THREE.Color[]) => add(new Particles({ look: "confetti", fall: 5.2, drag: 3.4, bits: many(count, (i) => {
      const cannon = i % 3 === 0, o = from[i % from.length];
      const color = pick(colors);
      // A third is shot from the cannons, the rest comes down from the roof.
      return cannon
        ? { at: o, v: [(r() - 0.5) * 22 - (o[0] - STAGE.x) * 1.2, 26 + r() * 20, (r() - 0.5) * 22], born: start + r() * 0.5, life: 13, size: 0.045 + r() * 0.03, color }
        : { at: [STAGE.x + (r() - 0.5) * 34, 13 + r() * 5, STAGE.z + (r() - 0.5) * 30], v: [0, 0, 0], born: start + 0.4 + r() * 7, life: 14, size: 0.045 + r() * 0.03, color };
    }) }));

    // Nobody from the benches wanders between the tunnel and the camera.
    this.stage.stadium.sidelines.group.visible = cue.kind !== "walkout" && cue.kind !== "tradition";
    if (cue.kind === "walkout") {
      const end = walkoutLength(cue.stars), low: V3 = [mouth[0] + 0.6, 0.1, mouth[2]];
      for (let i = 0; i < n; i++) this.men.push({ m: this.man(cue.side, cue.men[i], i), at: (t) => walkoutAt(mouth, i, cue.stars, t, cue.entrance) });
      // The club's own effects at home; a visiting team brings only its smoke.
      if (cue.side === 0 && this.prop) for (const f of traditionFor(team).fx) { add(effect(f, mouth, own[0], own[1], HOLD + 0.1, HOLD + 2.8, r, share)); add(effect(f, mouth, own[0], own[1], end - POUR, end - 0.4, r, share * 0.7)); }
      this.holiday(add, mouth, 0.4, end - 1, r, share);
      smoke([[low[0], 0.1, low[2] - 2], [low[0], 0.1, low[2] + 2], [low[0] - 1.5, 0.6, low[2]]], 0, HOLD + 1.6, [3, 0.9, 0.9], 50 + level * 14);
      // After the burst it hangs behind the men being introduced, not over them.
      smoke([[low[0] - 2.5, 0.1, low[2] - 1.6], [low[0] - 2.5, 0.1, low[2] + 1.6]], HOLD + 2, end - 1.5, [0.5, 1.1, 0.7], 40 + level * 10, 0.6, 0.8);
      if (level >= 2) for (let i = 0; i < 2 + level; i++) light(i < 2 ? [mouth[0] + 20, 27, i ? -26 : FIELD.wide + 26] : [mouth[0] - 13, 17 + (i % 2) * 3, mouth[2] + (i - 3.5) * 9], i % 3 === 2 ? gold : white, 2.2, i < 2 ? 1.6 : 5);
      if (level >= 3) {
        const at: V3[] = [0, 1, 2].flatMap((j) => [-1, 1].map((s): V3 => [mouth[0] + 3 + j * 3.6, 0.1, mouth[2] + 1.2 + j * 1.8 + s * 4.2]));
        fire(at, [HOLD + 0.3, ...Array.from({ length: cue.stars }, (_, i) => BURST + i * STAR + 0.55), end - 2.5], 5.4);
      }
      if (level >= 4) {
        fountain([[mouth[0] + 1.2, 4.9, mouth[2] - 3], [mouth[0] + 1.2, 4.9, mouth[2] + 3]], BURST - 0.6, end, 7.5, [gold, white]);
        shells([HOLD + 0.9, HOLD + 1.3, end - 2.6, end - 2.2, end - 1.8, end - 1.2], [gold, own[0], white]);
      }
    } else if (cue.kind === "tradition") {
      const at = this.prop?.look.at ?? [0.9, 2.4, 0];
      for (let i = 0; i < Math.min(n, 13); i++) this.men.push({ m: this.man(cue.side, cue.men[i], i), at: (t) => traditionAt(mouth, at, i, t) });
      for (const f of traditionFor(team).fx) { add(effect(f, mouth, own[0], own[1], 0.9, 3, r, share)); add(effect(f, mouth, own[0], own[1], 3.2, 5.4, r, share)); }
      this.holiday(add, mouth, 0.6, 5, r, share);
      for (let i = 0; i < 2; i++) light([mouth[0] + 20, 27, i ? -26 : FIELD.wide + 26], white, 2.2, 1.6);
    } else if (cue.kind === "coin") {
      const others = cue.others ?? [];
      const winner = cue.side;
      const [home, away] = cue.side === 0 ? [cue.men, others] : [others, cue.men];
      home.slice(0, 3).forEach((m, i) => this.men.push({ m: this.man(0, m, i), at: (t) => coinAt(0, i, winner, t) }));
      away.slice(0, 3).forEach((m, i) => this.men.push({ m: this.man(1, m, i), at: (t) => coinAt(1, i, winner, t) }));
      const face = new THREE.MeshStandardMaterial({ map: signTexture(128, 128, (g) => { g.fillStyle = METAL[cue.round]; g.fillRect(0, 0, 128, 128); g.strokeStyle = "#0E0D0A"; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.stroke(); g.save(); g.translate(64, 64); g.rotate(Math.PI / 2); drawCrest(g, this.teams[winner], 0, 0, 82); g.restore(); }), metalness: 0.5, roughness: 0.35 });
      const rim = new THREE.MeshStandardMaterial({ color: METAL[cue.round], metalness: 1, roughness: 0.3 });
      this.coin = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.014, 32), [rim, face, face]);
      this.coin.castShadow = true;
      this.set.add(this.coin);
      if (level >= 3) for (let i = 0; i < 3; i++) light([FIELD.midX + (i - 1) * 26, 31, i % 2 ? -24 : FIELD.wide + 24], white, 3.4, 1.6);
    } else if (cue.kind === "halfshow") {
      this.platform(cue, own, gold, true);
      this.cup = trophy("BOWL");
      this.cup.scale.setScalar(9);
      this.cup.position.set(STAGE.x, 1.3, STAGE.z);
      this.set.add(this.cup);
      const ring = (k: number, d: number): V3[] => Array.from({ length: k }, (_, i) => [STAGE.x + Math.cos((i / k) * Math.PI * 2) * d, 0.2, STAGE.z + Math.sin((i / k) * Math.PI * 2) * d]);
      smoke(ring(10, 6.5), 0, 6, [0.6, 0.35, 2.4], 80, 1.1, 0.7);
      fire(ring(8, 8.4), [0.4, 1.6, 2.9, 4.1, 5.2, 6.2, 7.1, 7.9], 10, 1.9);
      fountain(ring(6, 6.2), 2.4, 9, 13, [gold, white]);
      // Lamps around the stage throw their beams up and out.
      for (let i = 0; i < 8; i++) light(ring(8, 5.9)[i], i % 2 ? gold : new THREE.Color(this.teams[i % 4 ? 1 : 0].colors[0]).lerp(white, 0.35), 2.6, 7);
      shells([2.2, 2.9, 3.6, 5.2, 5.6, 6.4, 7, 7.4, 7.8, 8.2], [gold, new THREE.Color(this.teams[0].colors[0]), new THREE.Color(this.teams[1].colors[0]), white]);
      for (let i = 0; i < 8; i++) light([FIELD.midX + (i - 3.5) * 17, 30 + (i % 3) * 3, i % 2 ? -27 : FIELD.wide + 27], i % 4 === 0 ? gold : i % 4 === 1 ? new THREE.Color(this.teams[0].colors[0]).lerp(white, 0.25) : i % 4 === 2 ? new THREE.Color(this.teams[1].colors[0]).lerp(white, 0.25) : white, 3.2, 3.2);
    } else {
      const solo = cue.kind === "mvp";
      this.platform(cue, own, gold, false);
      (solo ? cue.men.slice(0, 1) : cue.men.slice(0, Math.min(n, 17))).forEach((m, i) => this.men.push({ m: this.man(cue.side, m, i), at: (t) => (solo ? podiumAt(0, t + LIFT) : podiumAt(i, t)) }));
      this.cup = trophy(cue.round);
      this.cup.scale.setScalar(1.1);
      this.set.add(this.cup);
      const from: V3[] = [[STAGE.x - 9, 0.6, STAGE.z - 1], [STAGE.x + 9, 0.6, STAGE.z - 1]];
      paper(from, solo ? -7 : LIFT - 0.1, cue.round === "BOWL" ? 2600 : 1300, cue.round === "BOWL" ? [own[0], own[1], gold, white] : [own[0], own[1], white]);
      if (!solo && level >= 4) {
        fountain([[STAGE.x - 5, 0.2, STAGE.z - 2], [STAGE.x + 5, 0.2, STAGE.z - 2]], LIFT - 0.2, LIFT + 3.6, 10, [gold, white]);
        shells([LIFT, LIFT + 0.5, LIFT + 1.1, LIFT + 2, LIFT + 2.7, LIFT + 4], [gold, own[0], white]);
      }
      for (let i = 0; i < (solo ? 3 : 1 + level); i++) light([STAGE.x + (i - 2) * 15, 30, i % 2 ? -25 : FIELD.wide + 25], i % 3 === 1 ? gold : white, 2.8, solo ? 1.4 : 2);
    }
    this.stage.add(this.set);
    this.pose();
  }

  private holiday(add: (p: Particles) => void, m: V3, from: number, to: number, r: () => number, share: number) {
    const h = HOLIDAY_FX[this.day], c = h.colors.map((x) => new THREE.Color(x));
    for (const f of h.fx) add(effect(f, m, c[0], c[1], from, to, r, share * 0.8));
  }

  /** The trophy stage, with a wall in the winners' colours behind it. At halftime it is round and stands alone. */
  private platform(cue: ShowCue, own: THREE.Color[], gold: THREE.Color, round: boolean) {
    const { x, z, high, wide, deep } = STAGE;
    const ink = new THREE.MeshStandardMaterial({ color: "#100E09", roughness: 0.55 });
    const metal = new THREE.MeshStandardMaterial({ color: gold, metalness: 0.9, roughness: 0.3, emissive: gold, emissiveIntensity: 0.25 });
    const add = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], px: number, py: number, pz: number) => { const o = new THREE.Mesh(g, m); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; this.set.add(o); };
    if (round) {
      add(new THREE.CylinderGeometry(5.4, 5.6, 0.7, 40), ink, x, 0.35, z);
      add(new THREE.CylinderGeometry(3, 3.2, 0.6, 40), ink, x, 1, z);
      add(new THREE.TorusGeometry(5.5, 0.09, 8, 60).rotateX(Math.PI / 2), metal, x, 0.7, z);
      add(new THREE.TorusGeometry(3.1, 0.08, 8, 48).rotateX(Math.PI / 2), metal, x, 1.3, z);
      return;
    }
    add(new THREE.BoxGeometry(wide, high, deep), ink, x, high / 2, z - 0.6);
    add(new THREE.BoxGeometry(wide + 0.1, 0.1, 0.1), metal, x, high, z - 0.6 + deep / 2);
    const team = this.teams[cue.side], paint = readable(team.colors[0], team.colors[1]);
    const wall = new THREE.MeshBasicMaterial({ map: signTexture(1536, 640, (g) => {
      g.fillStyle = team.colors[0]; g.fillRect(0, 0, 1536, 640);
      g.fillStyle = METAL[cue.round]; g.fillRect(0, 0, 1536, 18); g.fillRect(0, 622, 1536, 18);
      drawCrest(g, team, 230, 320, 380);
      drawCrest(g, team, 1306, 320, 380);
      g.fillStyle = paint;
      fitText(g, team.name.toUpperCase(), 768, 160, 640, 170, "tall", 0.02);
      fitText(g, "CHAMPIONS", 768, 480, 640, 150, cue.round === "BOWL" ? "slab" : "tall", 0.02);
    }) });
    add(new THREE.BoxGeometry(wide + 1.6, 3.9, 0.2), [ink, ink, ink, ink, wall, ink], x, high + 1.95, z - 2.75);
    own.forEach((c, i) => add(new THREE.BoxGeometry(0.3, 4.9, 0.3), new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }), x + (i ? 1 : -1) * (wide / 2 + 1), 2.45, z - 2.75));
  }

  private at = new THREE.Vector3();
  private pose() {
    const cue = this.cue!, { t } = this;
    this.men.forEach(({ m, at }, i) => {
      const s = at(t);
      writePose(m.data, s, m.k);
      m.view.pose(m.data, m.data, 0, 0);
      if (i === 0 && this.cup && (cue.kind === "podium" || cue.kind === "mvp")) {
        const h = hands(m.data, m.k);
        // It rests on his palms; the ball end is up.
        this.cup.position.set(h[0], h[1] - 0.05, h[2]);
        this.cup.rotation.y = Math.sin(t * 0.8) * 0.3;
      }
    });
    if (cue.kind === "halfshow" && this.cup) this.cup.rotation.y = t * 0.5;
    if (this.coin) {
      const c = coinPlace(t);
      this.coin.position.set(...c.at);
      this.coin.rotation.set(c.spin, 0, 0);
    }
    for (const p of this.parts) p.t = t;
    const star = cue.kind === "walkout" ? walkoutBeat(t, cue.stars) : -1;
    this.beams.forEach((b, i) => {
      if (cue.kind === "walkout" && star >= 0 && star < cue.stars && i < 2) {
        const s = walkoutAt(this.mouth, star, cue.stars, t);
        return b.aim(Math.max(this.mouth[0], s.x), 0, s.z);
      }
      if (cue.kind === "halfshow" && i < 8) {
        const o = (i / 8) * Math.PI * 2 + Math.sin(t * 0.9) * 0.7, out = 13 + Math.sin(t * 1.4 + i) * 9;
        return b.aim(STAGE.x + Math.cos(o) * out, 26, STAGE.z + Math.sin(o) * out);
      }
      const base = cue.kind === "walkout" || cue.kind === "tradition" ? this.at.set(this.mouth[0] + 12, 0, this.mouth[2] + 4) : this.at.set(STAGE.x, 0, STAGE.z);
      const wide = cue.kind === "halfshow" ? 17 : 8, a = t * (0.55 + (i % 3) * 0.17) + i * 1.7;
      // At halftime half of them point into the air and cross.
      if (cue.kind === "halfshow" && i % 2) return b.aim(base.x + Math.sin(a) * 24, 17, base.z + Math.cos(a * 0.8) * 12);
      b.aim(base.x + Math.sin(a) * wide, 0, base.z + Math.cos(a * 1.3) * wide * 0.6);
    });
  }

  /** Who the spot is on: the man being introduced, or the mouth of the tunnel. */
  private follow() {
    const { stars } = this.cue!, b = walkoutBeat(this.t, stars);
    if (b >= 0 && b < stars) { const s = walkoutAt(this.mouth, b, stars, this.t); return { x: Math.max(this.mouth[0], s.x), z: s.z }; }
    return b < 0 ? { x: this.mouth[0] + 3, z: this.mouth[2] + 1 } : meeting(this.mouth);
  }
  /** One frame. Returns where to look, and turns the house lights down while it lasts. */
  update(dt: number): Shot {
    const cue = this.cue!;
    this.t += dt * cue.rate;
    this.clock += dt * cue.rate;
    const own = cue.side === 0 && (cue.kind === "walkout" || cue.kind === "tradition");
    this.move(own ? Math.min(1, Math.max(0, cue.kind === "tradition" ? (this.t - 0.7) / 0.8 : this.t < HOLD + 3.2 ? (this.t - HOLD + 0.3) / 0.6 : 0)) : 0);
    this.pose();
    const level = LEVEL[cue.round];
    // Later rounds turn the house lights down further and lean on the follow spot.
    const dark = cue.kind === "coin" ? 0.95 - level * 0.05 : cue.kind === "podium" || cue.kind === "mvp" ? 0.6 : cue.kind === "halfshow" ? 0.3 : [1, 0.8, 0.58, 0.44, 0.32][level];
    // Nearly dark while they wait. The lights come up with the first step.
    const wait = cue.kind === "walkout" ? 0.5 + 0.5 * Math.min(1, Math.max(0, (this.t - HOLD + 0.15) / 0.5)) : 1;
    this.stage.renderer.toneMappingExposure = this.bright * dark * wait;
    const near = this.prop?.look.at ?? [0.9, 2.4, 0];
    const on = cue.kind === "walkout" ? this.follow() : cue.kind === "tradition" ? { x: this.mouth[0] + near[0], z: this.mouth[2] + near[2] } : STAGE;
    this.spot.target.position.set(on.x, 1, on.z);
    this.spot.position.set(on.x + (cue.kind === "walkout" ? 15 : 5), 13, on.z + (cue.kind === "walkout" ? 5 : 15));
    this.spot.intensity = cue.kind === "coin" ? 260 : (cue.kind === "halfshow" ? 1500 : 620) * (1 / dark - 0.72);
    // The place gets loud for every name, the coin and the cup.
    const beat = cue.kind === "walkout" ? (this.t < HOLD ? -2 : walkoutBeat(this.t, cue.stars)) : cue.kind === "podium" ? (this.t > LIFT ? 1 : 0) : Math.floor(this.t / 3);
    if (beat !== this.cheered) {
      this.cheered = beat;
      this.stage.stadium.cheer(beat === -2 ? 0.25 : Math.min(1, 0.55 + level * 0.12));
    }
    return ceremonyShot(cue, Math.min(this.t, lengthOf(cue)), this.mouth, this.stage.aspect, this.prop?.look);
  }

  /** Puts the field back the way football needs it. The players are kept for next time. */
  clear() {
    if (!this.cue) return;
    this.stage.renderer.toneMappingExposure = this.bright;
    this.stage.stadium.sidelines.group.visible = true;
    this.spot.intensity = 0;
    this.stage.remove(this.set);
    for (const x of this.pool.values()) x.view.group.visible = false;
    this.parts = [];
    this.beams = [];
    this.men = [];
    this.cup = this.coin = null;
    this.cue = null;
  }
  dispose() {
    this.clear();
    for (const b of this.bursts) this.stage.remove(b.p.mesh);
    this.bursts = [];
    this.stage.remove(this.dress, this.spot, this.spot.target);
    for (const x of this.pool.values()) this.stage.remove(x.view.group);
    this.pool.clear();
  }
}
