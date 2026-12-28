/** Plays a recorded snap on the stage. It only reads the film; nothing here can change what happened. */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { frameSize, openLog, PART_FLOATS, type PlayLog, type PlayLogEvent } from "../sim/log/playlog";
import { P, PART_COUNT } from "../sim/physics/body";
import { flap } from "./suit";
import { YARD } from "../sim/physics/units";
import type { DefPlan, PlayPlan, Pt } from "../sim/plan/types";
import { Floats, type Float } from "./floats";
import { DropMark, KickMark } from "./kickMark";
import type { Drop } from "../sim/play/manual";
import type { BootState } from "../sim/play/boot";
import { liveTrack, returnShot, bestAngle, cut, type Cut, shotAt, trackOf, type CameraKind, type Preset, type Shot, type Track, ballAt } from "./cameras";
import { STRIPES } from "./look";
import ballUrl from "./models/american-football.glb?url";
import playerUrl from "./models/gridiron-player.glb?url";
import type { Wear } from "../gmGear";
import { AbilityMarks } from "./abilityMarks";
import { PlayerView, type TeamLook } from "./playerView";
import { RouteLines } from "./routes";
import { Between, type UnitCue } from "./between";
import { scaleOf } from "../sim/physics/body";
import { Styles } from "./style";
import { TrackLines } from "./tracking";
import { FREEZE, trackPlay } from "../gmTracking";
import { hashSeed } from "../gmRandom";
import { clamp, smooth } from "../sim/math";
import type { FieldStage } from "./stage";
import { BallPose, centered } from "./ballPose";

export interface Film {
  /** What each man wears, in the order of the log. Left out, they are dressed by size. */
  people?: Wear[];
  key: string;
  log: PlayLog;
  /** Seconds before the snap. */
  snap: number;
  plan: PlayPlan | null;
  dir: 1 | -1;
  /** Yards from the offense's goal line, and from its left sideline. */
  los: number;
  ballY: number;
  /** Which of the two sides (0 home, 1 away) each log team is. */
  sides: [0 | 1, 0 | 1];
  /** Last names for the tracking tags, in the order of the log. */
  names?: string[];
  /** Still being made: the log grows while it is shown, and `hear` hands over what the hands need to see. */
  live?: LiveFilm;
  /** Shown as it ended: he has just played it himself. */
  watched?: boolean;
  /** A kick, or a fake one: another unit altogether. */
  kick?: boolean;
  /** Yards to the first down when it was snapped. */
  toGo?: number;
}
/** What a play somebody is in brings along with its film. */
export interface LiveFilm {
  /** When the ball is about to leave the passer's hand, or -1. */
  leaves: number;
  /** Everybody is in his place: the play may begin. */
  ready: () => void;
  over: boolean;
  /** He does not want to watch them walk to the line. */
  rush: boolean;
  /** The plan as it stands, and a number that changes with it. */
  plan: PlayPlan | null;
  changed: number;
  /** Drawn instead when he is on defense: his own side only. */
  def: DefPlan | null;
  /** A kick of his own while he lines it up. */
  boot?: BootState | null;
  /** Where the ball in the air comes down. */
  drop?: Drop | null;
  /** Whose assignment has just changed, and is shown without being asked for. */
  lit: number[] | "all" | null;
  /** Asked for by the hands: the plays drawn on the grass, and how the camera stands. */
  art: boolean;
  zoom: number;
  /** The camera right behind him instead of the standard one. */
  close: boolean;
  vision: boolean;
  /** Whose controls these are right now, and the signs over and under the men. */
  me: number;
  floats: Float[];
  /** The camera looks the other way: he is bringing a kick back. */
  back: boolean;
}
export type FilmCamera = "behind" | "sideline" | "all22" | "orbit" | "replay" | "kickoff" | "show";
export interface CameraState {
  kind: FilmCamera;
  preset?: Preset;
  bottom: number;
  yaw?: number;
  pitch?: number;
  zoom?: number;
}

let models: Promise<[THREE.Object3D, THREE.Object3D]> | null = null;
/** Pebbled leather, dark red and a little tacky, four panels sewn together, and laces that stand up. */
function leather(ball: THREE.Object3D): THREE.Object3D {
  ball.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!m || !m.isMeshStandardMaterial || !/leather/i.test(m.name)) {
      if (!m?.isMeshStandardMaterial) return;
      m.roughness = 0.72;
      // The laces and the two stripes are one piece in the model. Without stripes it is only the laces that stay white.
      if (/lace/i.test(m.name)) {
        m.onBeforeCompile = (s) => {
          s.uniforms.uStripes = STRIPES;
          s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vHide;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvHide = position - vec3(-.14, .085, 0.);");
          s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vHide; uniform float uStripes;").replace("#include <map_fragment>", "#include <map_fragment>\nif (uStripes < .5 && abs(vHide.x) > .062) diffuseColor.rgb = vec3(.115, .028, .017);");
        };
        m.customProgramCacheKey = () => "gridiron-laces";
      }
      return;
    }
    m.roughness = 0.5; m.envMapIntensity = 0.8;
    m.onBeforeCompile = (s) => {
      s.uniforms.uStripes = STRIPES;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vHide;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvHide = position - vec3(-.14, .085, 0.);");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 vHide; uniform float uStripes;
        float hd_h(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        /** The grain: round pebbles set close together. */
        float pebble(vec3 p) { vec3 i = floor(p), f = fract(p); float d = 1.; for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) { vec3 g = vec3(float(x), float(y), 0.), o = g + .5 + .3 * vec3(hd_h(i + g) - .5, hd_h(i + g + 7.) - .5, 0.); d = min(d, length((f - o).xy)); } return smoothstep(.62, .2, d); }`)
        .replace("#include <map_fragment>", `#include <map_fragment>
        float hide_ = step(diffuseColor.g, diffuseColor.r * .62), ang_ = atan(vHide.z, vHide.y);
        // No stripes on this one: leather all the way to the tips.
        if (hide_ < .5 && uStripes < .5) { diffuseColor.rgb = vec3(.2, .05, .03); hide_ = 1.; }
        vec3 grain_ = vec3(ang_ * 11., vHide.x * 150., 0.); float peb_ = pebble(grain_), close_ = clamp(1.4 - length(fwidth(grain_)) * 1.3, 0., 1.);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.155, .036, .022), hide_ * .72) * mix(1., mix(.62, 1.16, peb_), hide_ * close_);
        diffuseColor.rgb *= 1. - .5 * hide_ * smoothstep(.02, .0, abs(fract(ang_ / 1.5708 + .5) - .5)) * step(.004, .09 - abs(vHide.x) * .5);`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1) * faceDirection, h = peb_ * .0009 * close_ * hide_; normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); }`);
    };
    m.customProgramCacheKey = () => "gridiron-leather";
  });
  return ball;
}

export function loadModels() {
  models ??= Promise.all([playerUrl, ballUrl].map((u) => new GLTFLoader().loadAsync(u))).then(([p, b]) => [p.scene, leather(centered(b.scene))]);
  models.catch(() => (models = null));
  return models;
}

export class FilmPlayer {
  private pool = new Map<string, PlayerView>();
  private views: PlayerView[] = [];
  private ball = new THREE.Group();
  private readonly ballPose = new BallPose();
  readonly lines = new RouteLines();
  readonly tracks = new TrackLines();
  private tracked: Film | null = null;
  private styles: Styles | null = null;
  /** Whose helmet comes off in this film, and when. */
  private hats: Array<{ t: number; who: number }> = [];
  private carried = new THREE.Quaternion();
  private v = new THREE.Vector3();
  /** Everybody between the plays. */
  readonly life: Between;
  private names: string[] = [];
  private sizes: number[] = [];
  film: Film | null = null;
  track: Track | null = null;
  private angle: ReturnType<typeof bestAngle> | null = null;
  length = 0;
  t = 0;

  constructor(private stage: FieldStage, private model: THREE.Object3D, ball: THREE.Object3D, private looks: [TeamLook, TeamLook], private keys: [string, string]) {
    const b = ball.clone();
    b.traverse((o) => (o.castShadow = true));
    this.ball.add(b);
    this.life = new Between(stage, model);
    this.ball.visible = false;
    stage.cullers.add(this.cull);
    stage.add(this.floats.group, this.kickMark.group, this.dropMark.group, this.ball, this.lines.group, this.abilities.group, this.tracks.group);
  }

  /** `alive`: the men of the last play are still out there, and run to their places for this one. Returns the seconds that takes. */
  load(film: Film, routes: boolean, alive = false): number {
    if (!alive) this.life.stop();
    // An older film was recorded with another body: it is dressed in today's before anything reads it.
    const log = film.live ? film.log : openLog(film.log);
    if (log !== film.log) film = { ...film, log };
    this.film = film;
    const x0 = film.dir > 0 ? 10 + film.los : 110 - film.los;
    const place = (p: Pt): [number, number] => (film.dir > 0 ? [(x0 + p.y) * YARD, (film.ballY + p.x) * YARD] : [(x0 - p.y) * YARD, (160 / 3 - film.ballY - p.x) * YARD]);
    const start = place({ x: 0, y: 0 });
    const { live } = film;
    this.place = place;
    this.growing = live ? liveTrack(film.log, live.back ? (film.dir > 0 ? -1 : 1) : film.dir, start) : null;
    this.track = this.growing ?? trackOf(film.log, film.dir, start);
    this.drawn = "";
    this.glow = 0;
    this.angle = null;
    this.near = this.chase = null;
    this.length = (film.log.frames - 1) / film.log.hz;
    this.t = 0;
    for (const v of this.views) v.group.visible = false;
    this.names = [];
    this.sizes = film.log.players.map((p) => scaleOf({ heightIn: p.heightIn, weightLb: p.weightLb, speed: 0, strength: 0, agility: 0 }));
    const taken = new Map<string, number>();
    this.views = film.log.players.map((info, i) => {
      const [v, key] = this.viewOf(info, film.sides[info.team], film.people?.[i], taken);
      this.names.push(key);
      return v;
    });
    this.hats = film.log.events.flatMap((e) => (e.kind === "move" && e.move === "helmetoff" && e.who !== undefined ? [{ t: e.t + 0.03, who: e.who }] : []));
    this.told = -1;
    for (const v of this.views) v.helmet(null, this.v);
    this.ball.visible = true;
    this.lines.set(live ? live.plan : routes ? film.plan : null, place, !!live);
    this.floats.group.visible = !!live;
    if (!live) this.kickMark.group.visible = this.dropMark.group.visible = false;
    this.wide = 0;
    this.man = null;
    this.abilities.set(film.log.players.map((_, i) => film.people?.[i]?.star));
    this.styles = new Styles(film.log, film.key, this.sizes, film.people?.[0]?.passer ? { left: film.people[0].gear.throws === "left", motion: film.people[0].motion } : null, film.people?.map((w) => w?.gait), !!live);
    if (live) this.styles.grow(-1);
    const wait = alive ? this.life.arrive(film, this.views, this.names, this.sizes, !!film.kick, this.opening()) : 0;
    if (this.pool.size > 90) this.trim();
    this.pose(0);
    return wait;
  }
  /** Who has whom by the shirt, and when; and how many events that was worked out from. */
  private told = -1;
  private hold(events: PlayLogEvent[]) {
    this.told = events.length;
    this.grabs = events.flatMap((e) => (e.kind === "grip" && e.who !== undefined && e.by !== undefined ? [{ who: e.who, by: e.by, from: e.t, to: Math.min(e.t + 1.6, events.find((x) => x.t > e.t && x.kind === "break" && x.who === e.who && x.by === e.by)?.t ?? Infinity) }] : []));
  }
  private grabs: Array<{ who: number; by: number; from: number; to: number }> = [];
  private readonly hand = new THREE.Vector3();
  readonly floats = new Floats();
  readonly kickMark = new KickMark();
  readonly dropMark = new DropMark();
  /** How far back the camera has gone to show the play, 0 to 1. */
  private wide = 0;
  /** Where the man bringing a kick back is, followed on a spring: the camera does not jump when it is another man. */
  private man: { x: number; z: number } | null = null;
  /** The camera of somebody who is playing. Holding the play art up takes it back; letting go brings it in again. */
  hands(aspect: number, bottom: number, dt: number): Shot | null {
    const { film, track } = this, live = film?.live;
    if (!film || !live || !track) return null;
    this.glow += ((live.lit ? 1 : 0) - this.glow) * (1 - Math.exp(-dt * (live.lit ? 14 : 5)));
    this.wide += ((live.art ? 1 : 0) - this.wide) * (1 - Math.exp(-dt * 9));
    const kick = !!film.kick && /^(Punt|Kickoff)$/.test(film.plan?.formation ?? "");
    let shot: Shot;
    if (live.vision && this.t < film.snap) shot = shotAt("all22", track, this.t, { aspect, bottom });
    else if (live.back && kick) {
      const at = this.where(live.me) ?? { x: track.start[0], z: track.start[1] }, k = 1 - Math.exp(-dt * 7);
      this.man = this.man ? { x: this.man.x + (at.x - this.man.x) * k, z: this.man.z + (at.z - this.man.z) * k } : at;
      shot = returnShot(this.man, track.dir, track, this.t, aspect, bottom);
    } else if (kick) shot = shotAt("kickoff", track, this.t, { aspect, bottom });
    else shot = shotAt("behind", track, this.t, { aspect, bottom, hands: this.wide, tightHands: live.close, zoom: live.zoom });
    this.floats.group.visible = true;
    this.kickMark.set(live.boot, this.place);
    this.dropMark.set(live.drop, this.place, dt);
    this.floats.set(live.floats);
    this.floats.update(this.where, track.dir, shot, aspect);
    return shot;
  }
  private growing: ReturnType<typeof liveTrack> | null = null;
  private place: (p: Pt) => [number, number] = () => [0, 0];
  /** What is drawn on the grass right now, and how brightly a change glows. */
  private drawn = "";
  private glow = 0;
  /** Takes in what has been filmed since the last picture. */
  grow() {
    const { film } = this, live = film?.live;
    if (!film || !live) return;
    this.length = (film.log.frames - 1) / film.log.hz;
    this.growing?.grow();
    this.styles?.grow(live.leaves);
    // While the play art is up everybody's line is there; otherwise only the ones that have just changed.
    const who = live.art || !live.lit ? (this.wide > 0.02 || live.art || !this.drawn ? "all" : null) : live.lit, key = who === null ? this.drawn : `${live.changed}:${who === "all" ? who : who.join()}`;
    if (key !== this.drawn) {
      this.drawn = key;
      if (live.def) this.lines.defense(live.def, this.place, (n) => this.where(n), who!);
      else this.lines.set(live.plan, this.place, true, who!);
    }
  }
  /** Everybody as the film first shows him, his own stance and all: what they settle into, so that nothing jumps when it starts. */
  private opening(): Float32Array {
    const { log } = this.film!, each = PART_COUNT * PART_FLOATS, out = log.data.slice(0, frameSize(log.players.length));
    for (let i = 0; i < log.players.length; i++) {
      const parts = out.slice(i * each, (i + 1) * each);
      this.styles!.apply(parts, i, 0, log.holder[0] === i);
      out.set(parts, i * each);
    }
    return out;
  }
  /** One man as he is drawn, made the first time he plays. */
  private viewOf(info: { num: number; heightIn: number; weightLb: number }, side: 0 | 1, wear: Wear | undefined, taken: Map<string, number>): [PlayerView, string] {
    const id = `${side}-${info.num}-${info.heightIn}-${info.weightLb}-${wear?.key ?? ""}`;
    const n = taken.get(id) ?? 0;
    taken.set(id, n + 1);
    const key = `${id}-${n}`;
    let v = this.pool.get(key);
    if (!v) {
      v = new PlayerView(this.model, { ...info, team: side }, this.looks[side], this.keys[side], wear);
      v.outdoors = true;
      this.pool.set(key, v);
      this.stage.add(v.group);
    }
    v.group.visible = true;
    return [v, key];
  }
  /**
   * The men of this film and nobody else. A replay of the play that has just been seen does not load it again, and by then some of them have
   * walked off, others have come on, and one or two were left out because they stood in front of the camera.
   */
  recall() {
    if (!this.film) return;
    for (const v of this.pool.values()) v.group.visible = false;
    for (const v of this.views) { v.group.visible = true; v.full(); }
    this.ball.visible = true;
  }
  /** A new offense, and the defense it will see, come on for their first snap. */
  bring(cue: UnitCue, spot: Parameters<Between["bring"]>[1], presented = false) {
    const taken = new Map<string, number>();
    const all = cue.men.map((m, i) => this.viewOf(m, i < 11 ? cue.offense : cue.offense === 0 ? 1 : 0, m.wear, taken));
    this.life.bring(cue, spot, all.map(([v]) => v), all.map(([, k]) => k), cue.men.map((m) => scaleOf({ heightIn: m.heightIn, weightLb: m.weightLb, speed: 0, strength: 0, agility: 0 })), presented);
  }
  /** The play is over and they are getting up. `instant` when it was over long ago. */
  over(instant: boolean): boolean {
    if (!this.film || this.life.active) return false;
    this.life.after(this.film, this.views, this.names, this.sizes, instant);
    return true;
  }
  /** One frame of the time between plays. */
  between(dt: number, spot: Parameters<Between["update"]>[1], offense: 0 | 1, hurry = false) {
    this.life.update(dt, spot, offense, this.ball, hurry);
    // Marks and routes belong to the first frame of the film they are lining up for.
    if (this.film) this.lines.fade(this.life.arriving && !this.film.live ? 1 : 0);
    this.abilities.group.visible = false;
  }
  /** The officials, while the play runs. */
  officials(dt: number) {
    this.life.follow(dt, this.ball.position, this.where, this.film, this.t);
  }
  private trim() {
    for (const [k, v] of this.pool) if (!v.group.visible) {
      this.stage.remove(v.group);
      v.dispose();
      this.pool.delete(k);
    }
  }

  /** Clears the field for a ceremony, and brings the play back after it. */
  show(on: boolean) {
    for (const v of this.views) v.group.visible = on;
    this.ball.visible = on && this.film !== null;
    if (!on) this.life.stop(), this.life.hide();
    this.lines.group.visible = on;
    this.floats.group.visible = on && !!this.film?.live;
    if (!on) this.tracks.group.visible = false;
    this.abilities.group.visible = on && this.stars;
  }

  private mixed = new Float32Array(0);
  /**
   * The moment between two recorded ones, on a curve through four of them and not on a straight line between two. In slow motion a straight line
   * shows: every joint changes its speed sixty times a second, all at once. Where something really does jump (a hit, a bounce) it stays a line.
   */
  private curve(d: Float32Array, size: number, i: number, u: number, frames: number): Float32Array | null {
    if (u < 0.002 || i < 1 || i + 2 >= frames || (i + 3) * size > d.length) return null;
    if (this.mixed.length !== size) this.mixed = new Float32Array(size);
    const m = this.mixed, u2 = u * u, u3 = u2 * u, w0 = -0.5 * u3 + u2 - 0.5 * u, w1 = 1.5 * u3 - 2.5 * u2 + 1, w2 = -1.5 * u3 + 2 * u2 + 0.5 * u, w3 = 0.5 * u3 - 0.5 * u2;
    const p0 = (i - 1) * size, p1 = i * size, p2 = p1 + size, p3 = p2 + size;
    for (let o = 0; o + PART_FLOATS <= size; o += PART_FLOATS) {
      let jerk = 0;
      for (let c = 0; c < 3; c++) { const a = d[p1 + o + c] - d[p0 + o + c], b = d[p2 + o + c] - d[p1 + o + c], e = d[p3 + o + c] - d[p2 + o + c]; jerk = Math.max(jerk, Math.abs(b - a), Math.abs(e - b)); }
      const line = jerk > 0.045;
      for (let c = 0; c < 3; c++) m[o + c] = line ? d[p1 + o + c] + (d[p2 + o + c] - d[p1 + o + c]) * u : w0 * d[p0 + o + c] + w1 * d[p1 + o + c] + w2 * d[p2 + o + c] + w3 * d[p3 + o + c];
      // Turns: all four on the same side of the ball of directions, mixed, and made a turn again.
      const dotWith = (p: number) => (d[p + o + 3] * d[p1 + o + 3] + d[p + o + 4] * d[p1 + o + 4] + d[p + o + 5] * d[p1 + o + 5] + d[p + o + 6] * d[p1 + o + 6] < 0 ? -1 : 1);
      const s0 = dotWith(p0), s2 = dotWith(p2), s3 = dotWith(p3);
      let l = 0;
      for (let c = 3; c < 7; c++) { const v = line ? d[p1 + o + c] * (1 - u) + s2 * d[p2 + o + c] * u : w0 * s0 * d[p0 + o + c] + w1 * d[p1 + o + c] + w2 * s2 * d[p2 + o + c] + w3 * s3 * d[p3 + o + c]; m[o + c] = v; l += v * v; }
      l = Math.sqrt(l) || 1;
      for (let c = 3; c < 7; c++) m[o + c] /= l;
    }
    return m;
  }
  pose(t: number) {
    const film = this.film;
    if (!film) return;
    this.t = t;
    this.ball.visible = true;
    this.abilities.group.visible = this.stars;
    const { log } = film;
    const size = frameSize(log.players.length);
    const f = Math.min(log.frames - 1.001, Math.max(0, t * log.hz));
    const i = Math.floor(f);
    const u = f - i;
    const a = log.data.subarray(i * size, (i + 1) * size);
    const b = log.data.subarray((i + 1) * size, (i + 2) * size);
    const holder = log.holder[i];
    let along = false;
    const between = this.curve(log.data, size, i, u, log.frames);
    this.views.forEach((v, n) => v.pose(between ?? a, between ?? b, between ? 0 : u, n * PART_COUNT * PART_FLOATS, (parts) => { if (this.styles!.apply(parts, n, t, n === holder)) along = true; }));
    flap(performance.now() / 1000);
    // Whoever has hold of a man has hold of his shirt.
    if (this.told !== log.events.length) this.hold(log.events);
    this.views.forEach((v, n) => {
      const g = this.grabs.find((x) => x.who === n && t >= x.from && t < x.to), by = g && this.views[g.by];
      if (!g || !by) return v.tug(null, 0);
      const l = by.palm(true, this.v).distanceToSquared(v.at) < by.palm(false, this.hand).distanceToSquared(v.at);
      v.tug(l ? this.v : this.hand, Math.min(1, (t - g.from) * 8));
    });
    for (const { t: at, who } of this.hats) {
      const v = this.views[who], e = Math.min(log.frames - 2, Math.max(1, Math.round(at * log.hz))), q = who * PART_COUNT * PART_FLOATS + P.head * PART_FLOATS, d = log.data;
      const go = (c: number) => ((d[(e + 1) * size + q + c] - d[(e - 1) * size + q + c]) * log.hz) / 2;
      v?.helmet(t - at, this.v.set(go(0) * 0.7, 2.6 + Math.abs(go(1)) * 0.2, go(2) * 0.7), Math.round(at * 1000) + who);
    }
    const o = size - PART_FLOATS;
    if (between) this.ball.position.set(between[o], between[o + 1], between[o + 2]);
    else this.ball.position.set(a[o] + (b[o] - a[o]) * u, a[o + 1] + (b[o + 1] - a[o + 1]) * u, a[o + 2] + (b[o + 2] - a[o + 2]) * u);
    this.ballPose.pose(this.ball.quaternion, log, i, u);
    // The ball goes where the hand that holds it was drawn.
    if (along) {
      const { from, at, turn } = this.styles!.shift;
      this.carried.set(turn[0], turn[1], turn[2], turn[3]);
      this.ball.position.sub(this.v.set(from[0], from[1], from[2])).applyQuaternion(this.carried).add(this.v.set(at[0], at[1], at[2]));
      this.ball.quaternion.premultiply(this.carried);
    }
    const off = along ? null : this.styles!.drift(t);
    if (off) this.ball.position.add(this.v.set(off[0], off[1], off[2]));
    this.abilities.update((n) => (this.views[n] ? this.views[n].place() : null), t - film.snap, film.dir, performance.now() / 1000);
    this.lines.fade(film.live ? (t < film.snap ? Math.max(this.wide, this.glow) : 0) : t < film.snap ? 1 : Math.max(0, 1 - (t - film.snap) / 1.6));
  }
  /** Field tracking over a replay. Built the first time it is wanted: most plays are never seen again. */
  tracking(on: boolean, fov = 40) {
    this.tracks.group.visible = on && this.film !== null;
    if (!on || !this.film) return;
    if (this.tracked !== this.film) { const [a, b] = this.film.sides; this.tracks.set((this.tracked = this.film), [this.looks[a]?.crest, this.looks[b]?.crest]); }
    this.tracks.update(this.t, fov, this.stage.aspect);
  }
  /** Rings and badges for players with abilities. */
  private abilities = new AbilityMarks();
  private stars = true;
  showStars(on: boolean) {
    this.stars = on;
    this.abilities.group.visible = on && this.lines.group.visible;
  }
  get ballAt() {
    return this.ball.position;
  }
  /** Everybody who is out there: the players, then the officials and the two head coaches. */
  everyone = (i: number) => (i < 22 ? this.where(i) : this.life.other(i - 22));
  where = (i: number) => (this.views[i] ? { x: this.views[i].at.x, z: this.views[i].at.z, top: this.views[i].place().top, joints: this.views[i].joints } : null);

  shot(c: CameraState): Shot | null {
    const k = this.track;
    if (!k) return null;
    const aspect = this.stage.aspect;
    if (c.kind === "replay") {
      this.angle ??= bestAngle(k);
      return shotAt("orbit", k, this.t, { ...this.angle.options, aspect, bottom: c.bottom });
    }
    if (c.kind === "show") {
      return cut(this.wholePlay(k), k, this.t, aspect, c.bottom);
    }
    const kind = c.kind as CameraKind;
    // Long kicks: high enough to see it come down.
    if (kind === "behind" && this.film && /^(Punt|Kickoff)$/.test(this.film.plan?.formation ?? "") && !this.film.plan?.trick) return cut([{ at: 0, kind: "kickoff" }, { at: this.length + 1, kind: "behind" }], k, this.t, aspect, c.bottom);
    return shotAt(kind, k, this.t, { aspect, preset: c.preset, bottom: c.bottom, yaw: c.yaw, pitch: c.pitch, zoom: c.zoom });
  }
  /**
   * The whole play, told like a film. It opens wide on a wire, low behind the passer, or high above like the coaches see it. As
   * the play winds down into its moment the camera comes in close and goes round it while the men all but stand still. Then it
   * runs after him, or climbs away. Which of them, and which way round, belongs to the play: the same replay is always the same.
   */
  private wholePlay(k: Track): Cut[] {
    const film = this.film!, t = this.t;
    const { key, over } = trackPlay(film);
    const behind = film.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    this.near ??= bestAngle(k, key).options;
    const near = this.near;
    const seed = hashSeed("shots", film.key);
    const [a, b] = [Math.max(0.01, key - 0.8), key + 0.7];
    const u = clamp((t - (key - FREEZE)) / (2 * FREEZE), 0, 1);
    const round = (seed % 2 ? 1 : -1) * 0.62;
    const push = clamp(t / Math.max(0.5, a), 0, 1);
    const open = [
      { yaw: behind, pitch: 0.52 - 0.1 * push, zoom: 2.5 - 0.6 * push },
      { yaw: behind + 0.28 * film.dir, pitch: 0.1 + 0.05 * push, zoom: 1.5 - 0.25 * push },
      { yaw: behind, pitch: 1.12 - 0.5 * push * push, zoom: 3.1 - 1.1 * push },
      { yaw: 0.35 * film.dir, pitch: 0.2, zoom: 2 - 0.5 * push },
    ][(seed >>> 3) % 4];
    // After him: the camera falls in behind the way he is going.
    const [p, q] = [ballAt(k, Math.max(0, t - 0.6)), ballAt(k, Math.min(k.seconds, t + 0.6))];
    const goes = Math.hypot(q[0] - p[0], q[2] - p[2]) > 1.6 ? Math.atan2(p[0] - q[0], p[2] - q[2]) : null;
    if (goes !== null) this.chase = this.chase === null || Math.abs(t - this.chaseT) > 0.5 ? goes : this.chase + (((goes - this.chase + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * clamp((t - this.chaseT) * 2.4, 0, 1);
    this.chaseT = t;
    const end = (seed >>> 5) % 3 === 0 ? { yaw: behind + 0.5 * film.dir, pitch: 0.36, zoom: 1.7 } : { yaw: this.chase ?? behind, pitch: 0.17, zoom: 1.05 };
    return [
      { at: 0, kind: "orbit", options: open },
      { at: a, kind: "orbit", options: { ...near, yaw: (near.yaw ?? 0) + round * (smooth(u) - 0.5) * 2, pitch: Math.max(0.08, (near.pitch ?? 0.2) * 0.8), zoom: 1.12 - 0.2 * smooth(u) }, glide: (seed >>> 7) % 2 ? 0.35 : 0 },
      ...(over - key > 0.9 ? [{ at: b, kind: "orbit" as const, options: end, glide: 0.75 }] : []),
    ];
  }
  private near: ReturnType<typeof bestAngle>["options"] | null = null;
  private chase: number | null = null;
  private chaseT = 0;
  private readonly cull = (view: THREE.Frustum) => { for (const v of this.pool.values()) if (v.group.visible) v.cull(view); };
  dispose() {
    this.stage.cullers.delete(this.cull);
    this.lines.clear();
    this.life.dispose();
    this.stage.remove(this.tracks.group);
    this.tracks.dispose();
    this.stage.remove(this.floats.group);
    this.stage.remove(this.kickMark.group);
    this.kickMark.dispose();
    this.stage.remove(this.dropMark.group);
    this.dropMark.dispose();
    this.floats.dispose();
    for (const v of this.pool.values()) this.stage.remove(v.group);
    this.stage.remove(this.abilities.group);
    this.abilities.dispose();
    this.stage.remove(this.ball);
    this.pool.clear();
    this.views = [];
  }
}
