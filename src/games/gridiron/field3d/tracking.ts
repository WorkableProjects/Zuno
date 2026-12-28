/** Field tracking drawn over a replay: the path a man ran in the colour of his speed, the ball's flight, the gap at the catch and a tag that follows him. */
import * as THREE from "three";
import { ballOf, liveChance, nearestTo, placeOf, speedOf, trackPlay, type Flight, type Tracking } from "../gmTracking";
import { YARD } from "../sim/physics/units";
import type { PlayLog } from "../sim/log/playlog";
import type { StadiumTeam } from "./look";
import { canvas } from "./paint";
import { LIME, Reticle, StatTag } from "./reticle";

/** Slow is blue, quick is yellow, flat out is red. */
const HEAT: Array<[number, THREE.Color]> = [[5, new THREE.Color("#2E6BFF")], [10, new THREE.Color("#22D3EE")], [14, new THREE.Color("#FFD84A")], [18, new THREE.Color("#FF7A2F")], [21, new THREE.Color("#FF2E4C")]];
function heat(mph: number, out: THREE.Color): THREE.Color {
  if (mph <= HEAT[0][0]) return out.copy(HEAT[0][1]);
  for (let i = 1; i < HEAT.length; i++) if (mph <= HEAT[i][0]) return out.copy(HEAT[i - 1][1]).lerp(HEAT[i][1], (mph - HEAT[i - 1][0]) / (HEAT[i][0] - HEAT[i - 1][0]));
  return out.copy(HEAT[HEAT.length - 1][1]);
}
/** Red when there is none, green when there is plenty. */
const [NONE, SOME, LOTS] = [new THREE.Color("#FF3B4E"), new THREE.Color("#FFD84A"), new THREE.Color("#3BE08A")];
function room(yards: number, none: number, lots: number, out: THREE.Color): THREE.Color {
  const u = Math.min(1, Math.max(0, (yards - none) / (lots - none)));
  return u < 0.5 ? out.copy(NONE).lerp(SOME, u * 2) : out.copy(SOME).lerp(LOTS, u * 2 - 1);
}
const STEP = 1 / 20;
const HALF = 0.17;

class Tag {
  readonly sprite: THREE.Sprite;
  private readonly g: CanvasRenderingContext2D;
  private readonly art: HTMLCanvasElement;
  private readonly map: THREE.CanvasTexture;
  private shown = "";
  constructor() {
    [this.art, this.g] = canvas(768, 128);
    this.map = new THREE.CanvasTexture(this.art);
    this.map.colorSpace = THREE.SRGBColorSpace;
    // In front of everything, and it says how far away it is: or the lens would blur it with the stands behind it.
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.map, transparent: true, alphaTest: 0.35, depthFunc: THREE.AlwaysDepth, depthWrite: true, toneMapped: false, sizeAttenuation: false }));
    this.sprite.center.set(0.5, 0);
    this.sprite.renderOrder = 40;
  }
  say(name: string, value: string, color: string) {
    const key = `${name}|${value}|${color}`;
    if (key === this.shown) return;
    this.shown = key;
    const { g } = this;
    g.clearRect(0, 0, 768, 128);
    g.font = "600 condensed 44px 'Dutch Display Sans', 'Arial Narrow', Arial, sans-serif";
    const a = name ? g.measureText(name).width + 40 : 0;
    g.font = "700 condensed 56px 'Dutch Display Sans', 'Arial Narrow', Arial, sans-serif";
    const b = g.measureText(value).width + 44;
    const x = (768 - a - b) / 2;
    g.fillStyle = "rgba(9,13,20,.9)";
    g.fillRect(x, 14, a + b, 76);
    g.fillStyle = color;
    g.fillRect(x + a, 14, b, 76);
    g.beginPath();
    g.moveTo(368, 90); g.lineTo(400, 90); g.lineTo(384, 112);
    g.fillStyle = a > 384 - x ? "rgba(9,13,20,.9)" : color;
    g.fill();
    g.textBaseline = "middle";
    g.fillStyle = "#fff";
    if (name) { g.font = "600 condensed 44px 'Dutch Display Sans', 'Arial Narrow', Arial, sans-serif"; g.fillText(name, x + 20, 54); }
    g.font = "700 condensed 56px 'Dutch Display Sans', 'Arial Narrow', Arial, sans-serif";
    g.fillStyle = "#0A0E15";
    g.fillText(value, x + a + 22, 55);
    this.map.needsUpdate = true;
  }
  /** `share` of the picture's height, whatever the lens. */
  size(fov: number, share: number) {
    const h = 2 * Math.tan((fov * Math.PI) / 360) * share;
    this.sprite.scale.set(h * 6, h, 1);
  }
  dispose() {
    this.map.dispose();
    this.sprite.material.dispose();
  }
}

export class TrackLines {
  readonly group = new THREE.Group();
  private track: Tracking | null = null;
  private log: PlayLog | null = null;
  private names: string[] = [];
  private trails: Array<{ mesh: THREE.Mesh; from: number; count: number }> = [];
  private arcs: Array<{ mesh: THREE.Mesh; from: number; to: number; count: number; per: number }> = [];
  private gap: THREE.Mesh | null = null;
  private readonly ring = new Reticle();
  private readonly man = new StatTag();
  /** Whose crest goes on the tag, by side of the log, and since when he has been the one. */
  private crests: [StadiumTeam | undefined, StadiumTeam | undefined] = [undefined, undefined];
  private held = { who: -1, since: 0 };
  private readonly room = new Tag();
  private readonly tint = new THREE.Color();
  /** The pass that somebody gets to: who, and a line to the nearest man on the other side that closes as he does. */
  private aim: { f: Flight; who: number } | null = null;
  private readonly close = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.11).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true }));
  /** The pocket: a ring as wide as the room he has, and a brighter piece of it where the rush comes from. */
  private readonly pocket = new THREE.Mesh(new THREE.RingGeometry(0.965, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
  private readonly threat = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.03, 24, 1, -0.42, 0.84).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }));

  constructor() {
    for (const m of [this.close, this.pocket, this.threat]) { m.visible = false; m.renderOrder = 5; m.frustumCulled = false; m.position.y = 0.042; this.group.add(m); }
    this.group.visible = false;
    this.group.add(this.ring.group, this.man.sprite, this.man.tether, this.room.sprite);
  }

  set(play: { log: PlayLog; snap: number; dir: 1 | -1; los: number; names?: string[] }, crests?: [StadiumTeam | undefined, StadiumTeam | undefined]) {
    this.clear();
    this.crests = crests ?? [undefined, undefined]; this.held = { who: -1, since: 0 };
    this.log = play.log;
    this.names = play.names ?? play.log.players.map((p) => `#${p.num}`);
    const t = (this.track = trackPlay(play));
    for (const s of t.stretches) this.trail(s.who, Math.max(0, s.from), Math.min(t.over, s.to));
    for (const f of t.flights) this.arc(f.from, f.to);
    if (t.gap) this.between(t.gap);
    const f = t.flights.find((x) => x.kind === "pass");
    this.aim = f && t.gap ? { f, who: t.gap.a } : null;
  }
  private trail(who: number, from: number, to: number) {
    const n = Math.max(2, Math.ceil((to - from) / STEP));
    const at = Array.from({ length: n + 1 }, (_, i) => placeOf(this.log!, who, from + ((to - from) * i) / n));
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const [a, b] = [at[Math.max(0, i - 2)], at[Math.min(n, i + 2)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [sx, sz] = l > 0.02 ? [(-(b[1] - a[1]) / l) * HALF, ((b[0] - a[0]) / l) * HALF] : [HALF, 0];
      const c = heat(speedOf(this.log!, who, from + ((to - from) * i) / n), this.tint);
      for (const s of [1, -1]) {
        pos.push(at[i][0] + sx * s, 0, at[i][1] + sz * s);
        col.push(c.r, c.g, c.b, Math.min(1, i / 6) * 0.9);
      }
      if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
    g.setIndex(idx);
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    mesh.position.y = 0.034;
    mesh.renderOrder = 4;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.trails.push({ mesh, from, count: n });
  }
  private arc(from: number, to: number) {
    if (to - from < 0.15) return;
    const n = Math.max(6, Math.ceil((to - from) * 24));
    const pts = Array.from({ length: n + 1 }, (_, i) => new THREE.Vector3(...ballOf(this.log!, from + ((to - from) * i) / n)));
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, 0.055, 6);
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.72, depthWrite: false, toneMapped: false }));
    mesh.renderOrder = 6;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.arcs.push({ mesh, from, to, count: n, per: 36 });
  }
  private between({ a, b, at }: NonNullable<Tracking["gap"]>) {
    const [p, q] = [placeOf(this.log!, a, at), placeOf(this.log!, b, at)];
    const l = Math.max(0.2, Math.hypot(q[0] - p[0], q[1] - p[1]));
    this.gap = new THREE.Mesh(new THREE.PlaneGeometry(l, 0.13).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true }));
    this.gap.position.set((p[0] + q[0]) / 2, 0.045, (p[1] + q[1]) / 2);
    this.gap.rotation.y = -Math.atan2(q[1] - p[1], q[0] - p[0]);
    this.gap.renderOrder = 6;
    this.group.add(this.gap);
  }

  /** `fov` of the lens, so the tags keep their size through every cut. */
  update(t: number, fov: number, aspect: number) {
    const k = this.track;
    const log = this.log;
    if (!k || !log || !this.group.visible) return;
    for (const r of this.trails) r.mesh.geometry.setDrawRange(0, Math.max(0, Math.min(r.count, Math.floor((t - r.from) / STEP))) * 6);
    for (const a of this.arcs) a.mesh.geometry.setDrawRange(0, Math.floor(Math.max(0, Math.min(1, (t - a.from) / (a.to - a.from))) * a.count) * a.per);
    const on = [...k.stretches].reverse().find((s) => t >= s.from && t <= s.to + 0.5);
    const share = aspect < 1 ? 0.045 : 0.085;
    const live = !!on && t >= k.snap && t <= k.over + 0.6;
    this.ring.group.visible = this.man.visible = live;
    /** The target and the tag go to him; it locks on when he is a new one. */
    const mark = (who: number, what: string, value: string, unit: string, dial: number | null, color: THREE.Color) => {
      if (this.held.who !== who || t < this.held.since) this.held = { who, since: t };
      const [x, z] = placeOf(log, who, t);
      this.ring.group.visible = this.man.visible = true;
      this.ring.tint(color); this.ring.at(x, z, t, t - this.held.since);
      this.man.say(this.crests[log.players[who].team], this.names[who] ?? "", what, value, unit, dial, `#${color.getHexString()}`);
      this.man.at(x, z, fov, share);
    };
    // While it is in the air there are two things to know: how much room he has, and what that makes the chance.
    const { aim } = this, flying = !!aim && t >= aim.f.from + 0.08 && t < aim.f.to;
    const passer = k.flights.find((f) => f.kind === "pass")?.by ?? (k.facts.some((f) => f.key === "sack-time") ? k.stretches.find((s) => s.who < 11)?.who : undefined);
    const until = aim?.f.from ?? k.flights.find((f) => f.kind === "pass")?.from ?? k.over, held = passer !== undefined && t > k.snap + 0.7 && t < until;
    this.close.visible = flying;
    if (flying) {
      const now = liveChance(log, aim.f, aim.who, t), [p, q] = [placeOf(log, aim.who, t), placeOf(log, now.by, t)], l = Math.max(0.05, Math.hypot(q[0] - p[0], q[1] - p[1]));
      const color = room(now.yards, 1, 4, this.tint);
      this.close.position.set((p[0] + q[0]) / 2, 0.045, (p[1] + q[1]) / 2);
      this.close.rotation.y = -Math.atan2(q[1] - p[1], q[0] - p[0]);
      this.close.scale.set(l, 1, 1);
      (this.close.material as THREE.MeshBasicMaterial).color.copy(color);
      // Every five of a hundred: a number that flickers cannot be read.
      mark(aim.who, "Catch probability", String(Math.round(now.chance / 5) * 5), "%", now.chance / 100, color);
    }
    this.pocket.visible = this.threat.visible = held;
    if (held) {
      const [x, z] = placeOf(log, passer, t), near = nearestTo(log, passer, t), r = Math.min(5.5, Math.max(0.8, near.yards * YARD)), color = room(near.yards, 1.4, 4.5, this.tint), [nx, nz] = placeOf(log, near.who, t), fade = Math.min(1, (t - k.snap - 0.7) * 4);
      for (const m of [this.pocket, this.threat]) { m.position.set(x, 0.042, z); m.scale.set(r, 1, r); (m.material as THREE.MeshBasicMaterial).color.copy(color); }
      (this.pocket.material as THREE.MeshBasicMaterial).opacity = 0.7 * fade; (this.threat.material as THREE.MeshBasicMaterial).opacity = fade;
      this.threat.rotation.y = -Math.atan2(nz - z, nx - x);
    }
    if (live && !flying) {
      const mph = speedOf(log, on.who, Math.min(t, k.over)), lime = this.tint.set(LIME), sacked = k.facts.some((f) => f.key === "sack-time");
      // A man with the ball in the pocket is measured by the clock, everybody else by how fast he is going.
      if (on.who === passer && t < until) mark(on.who, sacked ? "Time to sack" : "Time to throw", Math.max(0, t - k.snap).toFixed(1), "sec", null, lime);
      else mark(on.who, on.who < 11 ? "Ball carrier speed" : "Pursuit speed", mph.toFixed(1), "mph", mph / 23, lime);
    }
    const gapOn = !!k.gap && !!this.gap && t >= k.gap.at && t < k.gap.at + 0.55;
    if (this.gap) this.gap.visible = gapOn;
    this.room.sprite.visible = gapOn;
    if (gapOn) {
      this.room.say("", `${k.gap!.yards.toFixed(1)} yds`, "#FFFFFF");
      // Beside the man, not on top of his own tag.
      this.room.sprite.position.copy(this.gap!.position).setY(0.12);
      this.room.size(fov, share * 0.8);
    }
  }
  private clear() {
    for (const m of [...this.trails.map((x) => x.mesh), ...this.arcs.map((x) => x.mesh), ...(this.gap ? [this.gap] : [])]) {
      this.group.remove(m);
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    this.trails = [];
    this.arcs = [];
    this.gap = null;
    this.track = null;
    this.aim = null;
  }
  dispose() {
    this.clear();
    for (const m of [this.close, this.pocket, this.threat]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
    this.man.dispose();
    this.room.dispose();
    this.ring.dispose();
  }
}
