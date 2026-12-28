/** Draws what life.ts decides: the players between plays, the officials all game long, and the help that comes for a man who is hurt. */
import { impactsOf } from "../sim/log/impacts";
import * as THREE from "three";
import { defaultGear, type Wear } from "../gmGear";
import { atan2, clamp, mix, smooth } from "../sim/math";
import { frameSize } from "../sim/log/playlog";
import { P, PART_COUNT, scaleOf } from "../sim/physics/body";
import { YARD } from "../sim/physics/units";
import type { Shot } from "./cameras";
import type { Film } from "./film";
import type { CoachLook } from "../gmCoachLook";
import { Bosses } from "./bosses";
import { BATH, BIT, bitGoal } from "./coachBits";
import { benchAt, Body, huddleAt, waitAt, type Act, type Crew, type Spot } from "./life";
import { FIELD, type StadiumTeam } from "./look";
import { moodsOf, type Mood } from "./moods";
import { PlayerView, type TeamLook } from "./playerView";
import { buildMonitor, Chains, FEW, Flag, followTo, LETTER, lookOf, postAt, POSTS, seenBy, signalsAt, type Post } from "./referees";
import { REFEREE_SPEAKS, refereeAct, refereeSpot, REVIEW, RIDE, sceneLength, sceneShot, EJECT, MEASURE, PILE, SCUFFLE, type SceneCue, GREET } from "./scenePlan";
import type { FieldStage } from "./stage";
import type { Uniform } from "./uniforms";
import { bowledBall, carryOn, CUT, gather, spikedBall, type Cast } from "./touchdown";
import { buildVehicle, dropVehicle, flashLamps, type Vehicle } from "./vehicles";

interface Man { /** How long he has been leaving. */ late?: number; body: Body; view: PlayerView; /** His place in the film, or -1 when he is not in it. */ index: number; /** How far he has eased into the film's first frame, 0 to 1. */ set?: number }
/** The two elevens for a new possession, the offense first. `intro` while the broadcast presents them. */
export interface UnitCue { key: string; /** They are in the huddle already: nobody saw them walk. */ huddled?: boolean; offense: 0 | 1; /** Which of them is the quarterback, when he is the one being introduced. */ qb?: number; men: Array<{ num: number; heightIn: number; weightLb: number; wear: Wear }> }
const SIZE = PART_COUNT * 7;
/** Seconds to line up: long enough to see them run, short enough to keep the game moving. */
const LEAST = 1.7;
/** As fast as anybody runs to the line, metres a second, and how long past the plan the film waits for the last man. */
const HURRY = 8.4, GRACE = 2.5;

const uni = (body: string, top: string, legs: string): Pick<TeamLook, "uni" | "kit" | "colors" | "jersey" | "pants" | "stripe" | "number"> => {
  const kit = { jersey: [top, top, "#121416"], number: "#121416", edge: "#121416", pants: [legs, "#121416", "#121416"], socks: "#121416" };
  return { uni: { shell: ["#121416", "#121416", "#121416"], paint: "plain", finish: "matte", mask: "k", body, sleeve: "plain", leg: "plain", digits: "block", home: kit, away: kit } as unknown as Uniform, kit: kit as never, colors: ["#121416", "#F2F3EE"], jersey: top, pants: legs, stripe: "#121416", number: "#121416" };
};
const STRIPES = uni("referee", "#F2F3EE", "#17191C");
/** The number on his back has a white edge, or nobody could read it on the stripes. */
const REF: TeamLook = { ...STRIPES, kit: { ...STRIPES.kit!, edge: "#F7F7F2" }, helmet: "#121416" };
/** The one in the white hat is in charge. */
const CHIEF: TeamLook = { ...REF, helmet: "#F2F3EE" };
const MEDIC: TeamLook = { ...uni("plain", "#21506B", "#A79878"), helmet: "#21506B" };

/** Seconds somebody may take to leave the field. */
const LATE = 11;
export class Between {
  readonly group = new THREE.Group();
  private men = new Map<string, Man>();
  private crew: Array<{ body: Body; view: PlayerView; post: Post }> = [];
  /** Two flags are all anybody needs: one a side. */
  private readonly flags = [new Flag(), new Flag()];
  /** What each of them signals now that the play is over. */
  private signs = new Map<Post, Act>();
  private screen: THREE.Group | null = null;
  /** The two head coaches, when the game knows what they look like. */
  bosses: Bosses | null = null;
  hire(looks: readonly [CoachLook, CoachLook], teams: readonly [StadiumTeam, StadiumTeam]) { return (this.bosses = new Bosses(this.model, this.group, looks, teams)); }
  /** Where the officials and the head coaches are, one after another; null past the last. */
  other(i: number): { x: number; z: number } | null {
    const b = i < this.crew.length ? this.crew[i].body : this.bosses?.men[i - this.crew.length]?.body;
    return b && b.x !== 0 && this.group.visible ? { x: b.x, z: b.z } : null;
  }
  /** Which seven they are: the same crew works the whole game. */
  crewSeed = 0;
  private medics: Array<{ body: Body; view: PlayerView }> = [];
  /** The two who started it, and the coach who has had enough. */
  private pair: [Man, Man] | null = null;
  private coaches = new Map<string, { body: Body; view: PlayerView }>();
  private coach: { body: Body; view: PlayerView } | null = null;
  private ride: Vehicle | null = null;
  private rideKind = "";
  private scene: SceneCue | null = null;
  private st = 0;
  private hurt: Man | null = null;
  private at = { x: FIELD.midX, z: FIELD.midZ };
  private film: Film | null = null;
  private t = 0;
  /** Seconds left until everybody is set, or 0 when nobody is lining up. */
  private left = 0;
  private long = 0;
  private spot: Spot | null = null;
  private placed = "";
  /** Where everybody stood for the last snap, against the ball: how they line up again when there is no huddle. */
  private form: Array<{ x: number; z: number; yaw: number }> | null = null;
  /** Who is up and about: false while the film plays. */
  active = false;

  constructor(private stage: FieldStage, private model: THREE.Object3D) {
    stage.add(this.group);
    for (const f of this.flags) this.group.add(f.mesh, f.trail);
    this.group.visible = false;
  }

  private person(look: TeamLook, key: string, crew: Crew, i: number, cap: boolean, as?: ReturnType<typeof lookOf>) {
    const [heightIn, weightLb] = as ? [as.heightIn, as.weightLb] : [70 + ((i * 7) % 4), 168 + ((i * 13) % 16)];
    const wear: Wear = {
      gear: { ...defaultGear({ id: 40 + i, pos: "K" }), sleeves: "none", gloves: "none", elbow: "none", wrist: "none", bicep: "none", socks: "black", cleats: "low" as never, cleatColor: "black", cleatStyle: "solid", accent: "black", towel: "none", knees: "none", eyeBlack: "none", mouth: "none", collar: false, backplate: false, handwarmer: false, playcard: false } as Wear["gear"],
      skin: ["#c98f63", "#8a5836", "#e3b48c", "#5d3822"][i % 4], hair: as?.hair ?? ["#2A1D14", "#15110E", "#5A4632", "#15110E"][i % 4], civil: cap ? "cap" : "hair", key: `${key}${i}`,
      ...(as ? { skin: as.skin, badge: { letter: LETTER[crew as Post], num: as.num } } : {}),
    };
    // Dressed for it like everybody else: long sleeves and gloves in the cold, sleeves in the rain.
    const sky = this.stage.conditions, cold = sky.sky === "snow" || (sky.cold ?? 0) > 0.3;
    if (as && (cold || sky.sky === "rain")) { Object.assign(wear.gear, { sleeves: "both", sleeveColor: "black", ...(cold ? { gloves: "both", gloveColor: "black" } : {}) }); wear.key += cold ? "c" : "r"; }
    const view = new PlayerView(this.model, { team: 0, num: 0, heightIn, weightLb }, look, key, wear, crew === "ref");
    this.group.add(view.group);
    return { body: new Body(`${key}${i}`, 0, scaleOf({ heightIn, weightLb, speed: 0, strength: 0, agility: 0 }), crew), view };
  }
  private officials() {
    if (!this.crew.length) this.crew = (this.stage.quality === "low" ? FEW : POSTS).map((post, i) => ({ ...this.person(post === "ref" ? CHIEF : REF, `official${this.crewSeed}-`, post, i, true, lookOf(post, this.crewSeed)), post }));
    return this.crew;
  }

  /** The play is over: everybody in the film gets up and goes where the next one starts. */
  after(film: Film, views: PlayerView[], keys: string[], ks: number[], instant: boolean) {
    this.film = film;
    this.active = true;
    this.fresh = false;
    this.left = this.long = 0;
    this.t = 0;
    this.placed = "";
    const size = frameSize(film.log.players.length);
    const end = (film.log.frames - 1) * size;
    this.men.clear();
    // The shape they came out in last time, seen from the ball.
    const b0 = size - 7, d0 = film.log.data;
    this.form = film.kick ? null : film.log.players.map((_, i) => {
      const o = i * SIZE;
      return { x: (d0[o] - d0[b0]) * film.dir, z: (d0[o + 2] - d0[b0 + 2]) * film.dir, yaw: (film.sides[film.log.players[i].team] === film.sides[0]) === film.dir > 0 ? 0 : Math.PI };
    });
    views.forEach((view, i) => {
      const body = new Body(keys[i], film.sides[film.log.players[i].team], ks[i]);
      body.from(film.log.data, end + i * SIZE);
      this.men.set(keys[i], { body, view, index: i });
    });
    // The man who made the play of it, and the one he made it on.
    const list = film.kick || film.log.events.some((e) => e.kind === "touchdown") ? [] : impactsOf(film.log), last = film.log.events.at(-1)?.t ?? 0;
    const best = list.filter((x) => x.power >= 0.58 && last - x.t < 4).sort((a, b) => b.power - a.power)[0];
    this.star = !instant && best ? { index: best.who, on: best.on, power: best.power } : null;
    if (this.star?.on !== undefined && ["hit", "sack", "strip", "truck", "pancake", "decleat", "jar", "blind"].includes(best!.kind)) {
      // He stays down for a while, and he does not jump up when he goes.
      const him = this.men.get(keys[this.star.on]);
      if (him) him.body.rise = Math.max(him.body.rise, 1.4) + 1.6 * best!.power;
    }
    if (instant) this.t = 99;
    this.moods = instant || film.kick ? new Map() : moodsOf(film.log, film.dir, film.plan?.passer ?? film.plan?.snapTo ?? 0, film.toGo ?? null, size, SIZE);
    // Those who saw it tell everybody what it was. With a flag down the nearest of them go and talk about it first.
    const who = [...film.log.events].reverse().find((e) => e.who !== undefined && ["down", "touchdown", "incomplete", "out", "catch"].includes(e.kind))?.who, body = who === undefined ? undefined : this.men.get(keys[who])?.body;
    const ball = { x: film.log.data[end + size - 7], z: film.log.data[end + size - 5] };
    this.signs = instant || !this.crew.length ? new Map() : signalsAt(film.log.events, body ?? ball, this.crew.map(({ post, body: b }) => ({ post, x: b.x, z: b.z })));
    if (instant) for (const f of this.flags) f.pick();
  }
  /** A try at the posts: two of them stand under it. */
  private posts(film: Film | null) { return !!film?.kick && !/^(Punt|Kickoff)$/.test(film.plan?.formation ?? "Kickoff"); }
  /** One of them puts his foot on the spot, the others signal, and with a flag down they come together before the referee turns round. */
  private rule(body: Body, spot: Spot | null): boolean {
    const post = body.crew as Post, sign = this.signs.get(post), flag = this.flags.find((f) => f.out);
    if (this.t < 2.4 && sign) { body.go({ x: body.x, z: body.z, act: sign === "dead" && this.t > 1 ? "mark" : this.t < 0.45 && sign === "dead" ? "whistle" : sign, watch: false }, 0); return true; }
    if (!flag) return false;
    const by = this.flags.filter((f) => f.out).map((f) => f.by);
    const talk = post === "ref" || by.includes(post) || (post === "umpire" && by.length === 1);
    if (!talk || this.t > 9 || !spot) return false;
    const m = refereeSpot(this.spot ?? spot), k = post === "ref" ? 0 : by.includes(post) ? 1 + by.indexOf(post) : 3, a = k * 2.1 - 0.4;
    body.go({ x: m.x + Math.cos(a) * 0.62, z: m.z - 2 + Math.sin(a) * 0.62, yaw: a + Math.PI, act: k === 1 ? "talk" : "listen", pace: 6, watch: false }, 0);
    return true;
  }
  /** After a crushing play the picture goes to the man who made it, while his own come running. Low, moving in. */
  starShot(aspect: number): Shot | null {
    if (!this.star || this.star.power < 0.72 || this.star.angle === undefined || this.scene || this.t < 0.45 || this.t > 3) return null;
    const m = [...this.men.values()].find((x) => x.index === this.star!.index);
    if (!m) return null;
    const { x, z } = m.body, u = smooth(clamp((this.t - 0.45) / 2.4, 0, 1));
    const a = (this.star.angle ?? m.body.yaw) + 0.3 - 0.45 * u, far = mix(5.4, 4, u) * (aspect < 0.8 ? 1.4 : 1);
    // Whoever would walk through the picture is left out of it for as long as it lasts.
    const [dx, dz] = [Math.sin(a), Math.cos(a)];
    for (const o of this.men.values()) {
      if (o === m) continue;
      const [rx, rz] = [o.body.x - x, o.body.z - z], along = rx * dx + rz * dz;
      if (along > 0.55 && along < far + 1.5 && Math.abs(rx * dz - rz * dx) < 0.6 + along * 0.42 && o.view.group.visible) { o.view.group.visible = false; this.unseen.push(o.view); }
    }
    return { eye: [x + dx * far, mix(1.05, 1.3, u), z + dz * far], target: [x, 1.22, z], fov: 38 };
  }
  /** What each of them does before he goes back: see ./moods. */
  private moods = new Map<number, Mood>();
  private unseen: PlayerView[] = [];
  private star: { index: number; on?: number; power: number; angle?: number; x?: number; z?: number } | null = null;
  /** Tells everybody where to go for the next snap, once, and again when that changes. */
  private send(spot: Spot | null, offense: 0 | 1, hurry: boolean) {
    const id = `${spot?.x.toFixed(1)},${spot?.z.toFixed(1)},${spot?.dir},${offense},${hurry}`;
    if (id === this.placed) return;
    this.placed = id;
    this.spot = spot;
    const scorer = this.fresh ? undefined : this.film!.log.events.find((e) => e.kind === "touchdown")?.who;
    const hero = scorer === undefined ? null : [...this.men.values()].find((m) => m.index === scorer) ?? null;
    // A big play gets its moment too: he lets the place have a look at him, and the nearest of his own come and hit him on the helmet.
    const star = hero || hurry || this.fresh || !this.star || this.t >= 1 ? null : [...this.men.values()].find((m) => m.index === this.star!.index) ?? null;
    const near = star ? [...this.men.values()].filter((m) => m !== star && m.index >= 0 && m.body.side === star.body.side && !m.body.rise).sort((a, b) => Math.hypot(a.body.x - star.body.x, a.body.z - star.body.z) - Math.hypot(b.body.x - star.body.x, b.body.z - star.body.z)).slice(0, this.star!.power >= 0.8 ? 5 : 3) : [];
    // Out of the pile, the way that leads away from everybody, and there he turns it on. That is also where the camera is.
    const mind = this.star!;
    if (star && mind.angle === undefined) {
      const { x, z } = star.body;
      mind.angle = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2).map((a) => {
        const [dx, dz] = [Math.sin(a), Math.cos(a)], [ex, ez] = [x + dx * 8, z + dz * 8];
        const met = [...this.men.values()].reduce((c, o) => { if (o === star || o.index < 0) return c; const [rx, rz] = [o.body.x - x, o.body.z - z], along = rx * dx + rz * dz; return along > -0.2 && along < 9 && Math.abs(rx * dz - rz * dx) < 1 + along * 0.32 ? c + 1 / (1 + along * 0.12) : c; }, 0);
        // The next huddle forms behind the ball, and everybody is on his way there.
        const back = spot ? -dx * spot.dir : 0;
        return { a, cost: met + 1.6 * back + (ex < 1 || ex > FIELD.long - 1 || ez < -4 || ez > FIELD.wide + 4 ? 6 : 0) };
      }).sort((p, q) => p.cost - q.cost)[0].a;
      mind.x = clamp(x + Math.sin(mind.angle) * 2, 2, FIELD.long - 2);
      mind.z = clamp(z + Math.cos(mind.angle) * 2, 1, FIELD.wide - 1);
    }
    let n = 0;
    for (const m of this.men.values()) {
      const { body } = m;
      if (star && (m === star || near.includes(m))) {
        const [x, z, way] = [mind.x!, mind.z!, mind.angle!], a = way + Math.PI + (near.indexOf(m) - (near.length - 1) / 2) * 0.62;
        body.rise = Math.min(body.rise, 0.35);
        body.go(m === star ? { x, z, yaw: way, act: "flex", pace: 6.5 } : { x: x + Math.sin(a) * 1.25, z: z + Math.cos(a) * 1.25, yaw: way + (near.indexOf(m) % 2 ? 0.5 : -0.5), act: near.indexOf(m) % 2 ? "clap" : "cheer", pace: 7 }, m === star ? 0 : 0.15 + near.indexOf(m) * 0.1);
        continue;
      }
      const mood = !hurry && !this.fresh && this.t < 1 && m.index >= 0 ? this.moods.get(m.index) : undefined;
      if (mood && !hero) {
        const of = (i?: number) => (i === undefined ? undefined : [...this.men.values()].find((o) => o.index === i)?.body), mate = of(mood.by), toward = mate ?? of(mood.at);
        const a = mate ? Math.atan2(body.x - mate.x, body.z - mate.z) : 0, x = mate ? mate.x + Math.sin(a) * mood.far! : body.x, z = mate ? mate.z + Math.cos(a) * mood.far! : body.z;
        body.go({ x, z, act: mood.act, pace: 4.5, ...(toward ? { yaw: Math.atan2(toward.x - x, toward.z - z) } : {}) }, body.wait * 0.4);
        continue;
      }
      if (m.index < 0) { body.go(benchAt(body.side, body.x, body.seed)); continue; }
      const had = m.index < 11 ? 0 : 1;
      const stays = spot && (body.side === offense) === (had === 0);
      if (hero && this.t < 1 && body.side === hero.body.side) {
        const a = (n++ / 11) * Math.PI * 2;
        const [hx, hz] = [clamp(hero.body.x, 4, FIELD.long - 4), clamp(hero.body.z, 3, FIELD.wide - 3)];
        body.go(m === hero ? { x: hx, z: hz, act: "cheer", pace: 2 } : { x: hx + Math.cos(a) * (1.25 + (n % 3) * 0.45), z: hz + Math.sin(a) * (1.25 + (n % 3) * 0.45), yaw: a + Math.PI, act: n % 3 ? "cheer" : "clap", pace: 7 });
      } else if (!stays) body.go(benchAt(body.side, body.x, body.seed));
      else if (hurry && this.form) {
        // No huddle: straight to the ball, at a run, and down where he lines up.
        const f = this.form[m.index];
        const wait = body.wait * 0.4;
        body.rise = Math.min(body.rise, 0.6);
        body.go({ x: spot.x + f.x * spot.dir, z: clamp(spot.z + f.z * spot.dir, 1, FIELD.wide - 1), yaw: f.yaw + (spot.dir === this.film!.dir ? 0 : Math.PI), act: had === 0 && m.index > 0 && m.index < 6 ? "knees" : "stand", pace: HURRY }, wait);
      } else if (had === 0) body.go(huddleAt(spot, m.index));
      else body.go(waitAt(spot, m.index - 11, body.seed));
      if (this.t > 50) body.put(body.goal.x, body.goal.z, body.goal.yaw, body.goal.act);
    }
    if (this.cut) this.clear();
  }

  /** Time was skipped: whoever is still out there from before is where he belongs by now. Asked for, and done with the next places. */
  private cut = false;
  cutAway() {
    this.end();
    this.cut = true;
    this.star = null;
    this.placed = "";
    this.t = Math.max(this.t, 4);
  }
  private clear() {
    this.cut = false;
    for (const m of this.men.values()) {
      const g = m.body.goal;
      m.body.rise = 0;
      m.body.put(g.x, g.z, g.yaw, g.act);
      m.body.speed = 0;
      if (m.index < 0) m.view.group.visible = false;
    }
    // The officials and the head coaches find their places from wherever the ball is.
    for (const { body } of this.crew) body.x = 0;
    if (this.bosses) for (const { body } of this.bosses.men) body.x = 0;
    for (const c of [...this.coaches.values(), ...this.medics]) c.view.group.visible = false;
  }
  private fresh = false;
  private lead: number | null = null;
  /**
   * An offense comes up. Presented at the start of its drive, both elevens jog on from their own sidelines, the offense to its
   * huddle. At any other time they are simply on the field: nobody ever comes from the sideline unless the broadcast shows it.
   */
  bring(cue: UnitCue, spot: Spot, views: PlayerView[], keys: string[], ks: number[], presented = false) {
    this.end();
    const now = new Map<string, Man>();
    views.forEach((view, i) => {
      const side: 0 | 1 = i < 11 ? cue.offense : cue.offense === 0 ? 1 : 0;
      // Presented, they all come from the sideline together, also the ones who were already out there.
      const old = presented ? undefined : this.men.get(keys[i]);
      const body = old?.body ?? new Body(keys[i], side, ks[i]);
      const goal = i < 11 ? huddleAt(spot, i) : waitAt(spot, i - 11, body.seed);
      if (presented && !cue.huddled) {
        // Out of the bench in a loose bunch, the first of them already running.
        const out = side === 0 ? -1 : FIELD.wide + 1;
        const row = i % 11, last = i === cue.qb;
        // The man they are showing is the last one out, so nobody comes between him and the camera behind him.
        body.put(clamp(mix(goal.x, spot.x, 0.6) + (last ? 0 : ((row % 4) - 1.5) * 1.5 + (body.seed - 0.5)), 6, FIELD.long - 6), out + (side === 0 ? -1 : 1) * (last ? 5.2 : Math.floor(row / 4) * 1.4 + body.seed), side === 0 ? Math.PI / 2 : -Math.PI / 2);
        body.speed = 3;
        view.group.visible = true;
      }
      const far = Math.hypot(goal.x - body.x, goal.z - body.z);
      if (cue.huddled || (!old && !presented)) { body.put(goal.x, goal.z, goal.yaw, goal.act); body.speed = 0; view.group.visible = true; }
      body.go({ ...goal, pace: clamp(far / (3.3 + body.seed * 0.7), 3, 7.6) }, old ? body.wait : (i % 11) * 0.05);
      now.set(keys[i], { body, view, index: i });
    });
    for (const [k, m] of this.men) if (!now.has(k)) { m.index = -1; const b = benchAt(m.body.side, m.body.x, m.body.seed); if (cue.huddled) m.body.put(b.x, b.z, b.yaw, b.act); m.body.go(b); now.set(k, m); }
    this.men = now;
    this.form = null;
    this.fresh = true;
    this.active = true;
    this.t = Math.max(this.t, 4);
    this.lead = presented ? cue.qb ?? null : null;
    this.spot = spot;
    this.placed = `${spot.x.toFixed(1)},${spot.z.toFixed(1)},${spot.dir},${cue.offense},false`;
  }
  /** The broadcast is done presenting them: everybody is where he was going. The picture cuts here, so nobody is seen to jump, and nobody is still on his way when the next play is called. */
  settled() {
    for (const m of this.men.values()) {
      const g = m.body.goal;
      if (m.index >= 0 && !m.body.there) m.body.put(g.x, g.z, g.yaw, g.act);
      else if (m.index < 0) m.view.group.visible = false;
    }
  }
  /** The offense coming on, seen from the far side of its huddle with the bench behind it. */
  introShot(aspect: number): Shot | null {
    const { spot } = this;
    const men = [...this.men.values()].filter((m) => m.index >= 0 && m.index < 11);
    if (!spot || men.length < 11) return null;
    const star = this.lead === null ? undefined : [...this.men.values()].find((m) => m.index === this.lead);
    if (star) {
      // Over his shoulder as he comes on, his name and number to the picture, which leaves its left side for his card.
      const b = star.body, away = b.side === 0 ? -1 : 1, near = clamp(1.4 / aspect, 0.8, 1.5);
      return { eye: [b.x - spot.dir * 0.9, 1.95, clamp(b.z + away * 3.1 * near, -6, FIELD.wide + 6)], target: [b.x - (aspect > 1 ? away * 0.95 : 0), aspect > 1 ? 1.35 : 1.05, b.z], fov: 38 };
    }
    // Walking backwards in front of them, low, from their sideline to the huddle. They keep to the lower part of the picture:
    // the names are above them.
    const from = men[0].body.side === 0 ? 1 : -1, wide = clamp(1.6 / aspect, 1, 1.8);
    const mx = men.reduce((n, m) => n + m.body.x, 0) / 11, mz = men.reduce((n, m) => n + m.body.z, 0) / 11;
    const there = clamp(1 - Math.abs(mz - spot.z) / 20, 0, 1);
    const eye: Shot["eye"] = [mx - spot.dir * mix(2.2, 4.6, there) * wide, mix(1.75, 2.3, there), clamp(mz + from * mix(8.2, 9, there) * wide, -5, FIELD.wide + 5)];
    return { eye, target: [mx + spot.dir * 0.4, mix(2, 1.75, there), mz], fov: 40 };
  }

  /**
   * The next play is known. The picture cuts to the huddle, whatever everybody was doing, and they break it and go up to the line,
   * where the film starts once the last man is set. Kicking teams are simply out there. Returns about how long it takes.
   */
  arrive(film: Film, views: PlayerView[], keys: string[], ks: number[], kick: boolean, opening: Float32Array = film.log.data): number {
    const size = frameSize(film.log.players.length);
    const old = this.men;
    const now = new Map<string, Man>();
    const x0 = film.dir > 0 ? 10 + film.los : 110 - film.los;
    this.end();
    let most = 0;
    views.forEach((view, i) => {
      const o = i * SIZE;
      const d = film.log.data;
      const [x, z] = [d[o], d[o + 2]];
      const q = [d[o + 3], d[o + 4], d[o + 5], d[o + 6]];
      const yaw = atan2(1 - 2 * (q[0] * q[0] + q[1] * q[1]), 2 * (q[0] * q[2] + q[3] * q[1]));
      const body = old.get(keys[i])?.body ?? new Body(keys[i], film.sides[film.log.players[i].team], ks[i]);
      if (kick) body.put(x, z, yaw);
      else {
        const from = (i < 11 ? huddleAt : waitAt)({ x: x0 * YARD, z: d2(d, size), dir: film.dir }, i % 11, body.seed);
        // The offense claps as it breaks. The defense is already sorting itself out.
        body.put(from.x, from.z, from.yaw, i < 11 ? "clap" : from.act);
        view.group.visible = true;
      }
      body.film = { data: opening, at: 0 };
      body.go({ x, z, yaw, act: "stand" }, kick ? 0 : (i < 11 ? 0.35 : 0.1) + body.seed * 0.3);
      most = Math.max(most, Math.hypot(body.x - x, body.z - z) / HURRY + body.wait + body.rise);
      now.set(keys[i], { body, view, index: i, set: 0 });
    });
    this.long = this.left = kick ? 0.7 : Math.max(LEAST, most + 1.5);
    for (const { body } of now.values()) {
      const far = Math.hypot(body.x - body.goal.x, body.z - body.goal.z);
      // Everybody has room to spare but the man with the furthest to go.
      body.goal.pace = clamp(far / Math.max(0.6, this.long - 1.4 - body.wait - body.rise), 2.4, HURRY + 0.4);
    }
    // Whoever is not in this one is out of the picture.
    for (const [k, m] of old) if (!now.has(k)) m.view.group.visible = false;
    this.men = now;
    this.film = film;
    this.active = true;
    this.fresh = false;
    this.t = 0;
    this.spot = { x: x0 * YARD, z: d2(film.log.data, size), dir: film.dir };
    this.told.clear();
    this.tossing = null;
    this.signs = new Map();
    for (const f of this.flags) f.pick();
    for (const { body } of this.officials()) {
      const g = postAt(this.spot, body.crew as Post, this.posts(film));
      if (Math.hypot(body.x - g.x, body.z - g.z) > 26 || body.x === 0) body.put(g.x, g.z, g.yaw);
      else body.go(g, 0);
    }
    return this.long;
  }
  get arriving() {
    return this.long > 0;
  }

  play(cue: SceneCue | null) {
    if (cue?.key === this.scene?.key) return;
    this.end();
    if (!cue) return;
    this.scene = cue;
    this.st = 0;
    if (cue.kind === "review") {
      const ref = this.officials()[0].body;
      // The screen stands clear of the benches, at the end the ball is not.
      this.at = { x: ((this.spot?.x ?? 0) > FIELD.midX ? 27 : 93) * YARD, z: -2.3 };
      if (!this.screen) this.group.add((this.screen = buildMonitor()));
      this.screen.visible = true;
      this.screen.position.set(this.at.x, 0, this.at.z - 0.62);
      ref.put(this.at.x, this.at.z, -Math.PI / 2, "monitor");
      // One of the others waits with him.
      this.crew[1].body.put(this.at.x - 1.5, this.at.z + 0.7, -Math.PI / 2 + 0.5, "hips");
      return;
    }
    if (cue.kind === "eject") {
      this.at = refereeSpot(this.spot);
      const him = [...this.men.values()].find((m) => m.index === (cue.who ?? 0)), { x, z } = this.at;
      if (!him) { this.end(); return; }
      for (const m of this.men.values()) if (m !== him && Math.abs(m.body.x - x) < 5) m.body.put(x + (m.body.x < x ? -1 : 1) * (5 + m.body.seed * 3), Math.max(2, z - 9 - m.body.seed * 5), Math.PI / 2, "hips");
      this.officials()[0].body.put(x - 0.65, z, 0.4, "hips");
      him.body.put(x + 0.7, z - 0.1, Math.PI - 0.5, "palms");
      him.view.group.visible = true;
      this.out = him.body;
      return;
    }
    if (cue.kind === "measure") {
      const s = this.spot ?? { x: FIELD.midX, z: FIELD.midZ, dir: 1 as const };
      this.at = { x: s.x, z: s.z };
      if (!this.chains) this.group.add((this.chains = new Chains()).group);
      this.chains.group.visible = true;
      // Two of the crew bring the sticks in from the side; the referee waits over the ball.
      const o = this.officials();
      o[0].body.put(s.x + 0.1, s.z - 0.95, Math.PI / 2, "hips");
      this.crew[1]?.body.put(s.x + s.dir * 0.2, 0.6, Math.PI / 2, "stand");
      this.crew[2]?.body.put(s.x - s.dir * 9.1, 0.6, Math.PI / 2, "stand");
      this.crew[1]?.body.go({ x: s.x + s.dir * 0.45, z: s.z - 0.5, yaw: Math.PI / 2, act: "spot", pace: 6.5, watch: false }, 0);
      this.crew[2]?.body.go({ x: s.x - s.dir * 9.5, z: s.z - 0.5, yaw: Math.PI / 2, act: "hips", pace: 6.5, watch: false }, 0);
      for (const { body } of [...this.men.values()]) if (Math.abs(body.x - s.x) < 3.4 && Math.abs(body.z - s.z) < 5) body.go({ x: s.x + (body.x < s.x ? -1 : 1) * (4 + body.seed * 2), z: s.z - 2 - body.seed * 3, act: "hips", pace: 3 }, 0);
      return;
    }
    if (cue.kind === "flag") return this.announce();
    if (cue.kind === "scuffle") return this.scuffle(cue);
    if (cue.kind === "tirade") return this.tirade(cue);
    if (cue.kind === "bit") return this.bit(cue);
    if (cue.kind === "greet") return this.greet(cue);
    if (cue.kind === "score") return this.party(cue);
    const m = [...this.men.values()].find((x) => x.index === cue.who);
    if (!m) { this.scene = null; return; }
    this.hurt = m;
    const { body } = m;
    this.at = { x: clamp(body.x, 5, FIELD.long - 5), z: clamp(body.z, 3, FIELD.wide - 3) };
    body.rise = 0;
    body.go({ x: body.x, z: body.z, act: "lie" }, 0);
    if (!this.medics.length) this.medics = [0, 1].map((i) => this.person(MEDIC, "medic", "medic", i + 5, i === 0));
    const near = body.z < FIELD.midZ ? -1 : 1;
    this.medics.forEach((x, i) => {
      x.view.group.visible = true;
      x.body.put(this.at.x + (i ? 3 : -2), near < 0 ? -1.5 : FIELD.wide + 1.5, near < 0 ? Math.PI / 2 : -Math.PI / 2);
      x.body.speed = 4;
      const s = i ? 1 : -1;
      const [cx, cz] = [Math.cos(body.yaw + Math.PI / 2) * 0.72 * s, Math.sin(body.yaw + Math.PI / 2) * 0.72 * s];
      x.body.go({ x: body.x + cx, z: body.z + cz, yaw: atan2(-cz, -cx), act: "tend", pace: 6.4 }, i * 0.2);
    });
    // His own side takes a knee around him. The others give them room.
    const by = [...this.men.values()].filter((x) => x !== m && x.index >= 0).sort((a, b) => Math.hypot(a.body.x - body.x, a.body.z - body.z) - Math.hypot(b.body.x - body.x, b.body.z - body.z));
    let [mine, theirs] = [0, 0];
    const back = this.at.x > FIELD.midX ? 1 : -1;
    for (const x of by) {
      const ours = x.body.side === body.side;
      const n = ours ? mine++ : theirs++;
      // The ring is open toward the camera and the way in for the cart.
      const a = ours ? Math.PI * (0.92 + (n % 7) * 0.1) + (n > 6 ? 0.05 * Math.PI : 0) : Math.PI * (0.88 + n * 0.066);
      const r = ours ? 3.1 + Math.floor(n / 7) * 1.2 : 7 + (n % 2);
      const [px, pz] = [this.at.x + Math.cos(a) * r * 1.15 * back, this.at.z + Math.sin(a) * r];
      x.body.go({ x: px, z: clamp(pz, 1, FIELD.wide - 1), yaw: atan2(this.at.z - pz, this.at.x - px), act: ours || n < 5 ? "kneel" : "hips", pace: ours ? 3.6 : 2.6 }, 0.1 + x.body.seed * 0.5);
      // The picture cuts here: they are already on their way, and out of the camera's line.
      if (!x.body.rise) { x.body.x = mix(x.body.x, px, 0.62); x.body.z = mix(x.body.z, clamp(pz, 1, FIELD.wide - 1), 0.62); } else { x.body.x = mix(x.body.x, px, 0.4); x.body.z = Math.min(x.body.z, this.at.z + 0.6); }
    }
    if (cue.ride !== "walk" && cue.ride) {
      if (!this.ride || this.rideKind !== cue.ride) {
        if (this.ride) { this.group.remove(this.ride.group); dropVehicle(this.ride); }
        this.ride = buildVehicle(cue.ride);
        this.rideKind = cue.ride;
        this.group.add(this.ride.group);
      }
      this.ride.group.visible = true;
    }
  }
  /** Two men who have had enough of each other, and everybody who comes running. */
  private scuffle(cue: SceneCue) {
    const up = [...this.men.values()].filter((m) => m.index >= 0);
    const first = up.find((m) => m.index === cue.who) ?? up.find((m) => m.index > 0 && m.index < 6) ?? up[0];
    const foes = up.filter((m) => m.body.side !== first?.body.side), gap = (m: Man) => Math.hypot(m.body.x - first.body.x, m.body.z - first.body.z);
    const second = foes.sort((a, b) => gap(a) - gap(b))[0];
    if (!first || !second) { this.scene = null; return; }
    this.pair = [first, second];
    this.at = { x: clamp((first.body.x + second.body.x) / 2, 6, FIELD.long - 6), z: clamp((first.body.z + second.body.z) / 2, 5, FIELD.wide - 5) };
    this.pair.forEach((m, i) => { const s = i ? 1 : -1; m.body.put(this.at.x + s * 0.62, this.at.z, i ? Math.PI : 0, "yell"); });
    // The rest have seen it start and turn round.
    let n = 0;
    for (const m of up) if (m !== first && m !== second) {
      const { body } = m, a = (n++ / 20) * Math.PI * 2 + body.seed * 0.5, r = 6 + body.seed * 5;
      body.put(this.at.x + Math.cos(a) * r, clamp(this.at.z - Math.abs(Math.sin(a)) * r, 1, FIELD.wide - 1), a + Math.PI, "hips");
    }
  }
  /** He steps out in front of everybody and turns his microphone on. */
  private announce() {
    this.at = refereeSpot(this.spot);
    this.officials()[0].body.put(this.at.x, this.at.z, Math.PI / 2, "mic");
    // Two of the crew stand behind him, and wait for it like everybody else.
    this.crew.slice(1, 3).forEach((c, i) => c.body.put(this.at.x + (i ? 1.9 : -1.6), this.at.z - 2.6 - i * 0.7, Math.PI / 2, i ? "hips" : "listen"));
    // The picture cuts to him, so nobody sees the others step out of the shot.
    for (const { body } of [...this.men.values(), ...this.crew.slice(3)]) {
      if (Math.abs(body.x - this.at.x) < 2.6 && body.z > this.at.z - 1.2 && body.z < this.at.z + 7) { body.x = this.at.x + (body.x < this.at.x ? -3 : 3); body.z = Math.min(body.z, this.at.z - 0.5); }
    }
  }
  /** Who is in the pile, from the bottom up. */
  private heap: Body[] = [];
  /** It goes to the ground: the two of them first, then whoever is nearest on top, until the officials pull them off again from the top. */
  private pile(past: (at: number) => boolean) {
    const { x, z } = this.at, [a, b] = this.pair!.map((m) => m.body);
    if (past(PILE.down)) {
      const by = [...this.men.values()].filter((m) => m.index >= 0 && !this.pair!.includes(m)).map((m) => m.body).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z));
      this.heap = [a, b, ...by.slice(0, PILE.men)];
      [a, b].forEach((m, i) => { m.go({ x: x + (i ? 0.3 : -0.3), z, yaw: m.yaw, act: "lie" }, 0); });
      // The rest make a ring and have plenty to say.
      by.slice(PILE.men).forEach((m, i, l) => { const q = Math.PI / 2 + 0.95 + (i / Math.max(1, l.length - 1)) * (Math.PI * 2 - 1.9), r = 3.2 + (i % 3) * 0.6; m.go({ x: x + Math.cos(q) * r, z: z + Math.sin(q) * r, yaw: q + Math.PI, act: i % 3 ? "yell" : "wave", pace: 5 }, m.seed * 0.4); });
    }
    this.heap.slice(2).forEach((m, i) => {
      const at = PILE.jump + i * 0.2, q = i * 2.4, layer = 1 + Math.floor(i / 3);
      if (past(at)) m.go({ x: x + Math.cos(q) * 0.42, z: z + Math.sin(q) * 0.42, yaw: q + 1.2, pace: 6.5 }, 0);
      // He is there: down on top of them.
      if (this.st > at && this.st < PILE.dig && m.goal.act !== "lie" && (Math.hypot(m.x - x, m.z - z) < 0.75 || this.st > at + 1.3)) m.go({ x: x + Math.cos(q) * 0.42, z: z + Math.sin(q) * 0.42, act: "lie" }, 0);
      if (m.goal.act === "lie") m.lift = mix(m.lift, layer * 0.27, 0.12);
    });
    if (past(PILE.refs)) this.crew.slice(0, 4).forEach((c, i) => { const q = -Math.PI / 2 + (i - 1) * 1.1; c.body.put(x + (i - 1) * 4.5, z - 6, Math.PI / 2); c.body.go({ x: x + Math.cos(q) * 1.25, z: z + Math.sin(q) * 1.25, yaw: q + Math.PI, act: i ? "grab" : "wave", pace: 6.4 }, i * 0.15); });
    // From the top of the pile: up, and back to his own side.
    this.heap.forEach((_, i) => {
      const m = this.heap[this.heap.length - 1 - i], at = PILE.dig + i * PILE.each;
      if (past(at)) { const s = m.side ? 1 : -1; m.lift = 0; m.go({ x: x + s * (2.3 + (i % 3) * 0.7), z: clamp(z - 1.2 + (i % 4) * 0.8, 1, FIELD.wide - 1), yaw: s > 0 ? Math.PI : 0, act: i % 3 ? "hips" : "yell", pace: 2.4 }, 0.1); }
    });
  }
  /** The men who scored come off past their coach, and every one of them gets a hand on the helmet. */
  private greet(cue: SceneCue) {
    const side = cue.side ?? 0, out = side === 0 ? 1 : -1, c = this.coachOf(cue);
    const near = this.men.size ? [...this.men.values()][0].body.x : FIELD.midX, way = near > FIELD.midX ? 1 : -1;
    this.at = { x: clamp(near, 26, FIELD.long - 26), z: side === 0 ? 0.5 : FIELD.wide - 0.5 };
    c.body.put(this.at.x, this.at.z, (out * Math.PI) / 2, "tap");
    c.body.clock = 0;
    const own = [...this.men.values()].filter((m) => m.index >= 0 && m.body.side === side);
    // The scorer leads them in.
    own.sort((a, b) => (a.index === cue.who ? -1 : b.index === cue.who ? 1 : a.index - b.index));
    own.forEach((m, i) => {
      const { body } = m;
      if (body.rise) body.rise = 0;
      if (i >= GREET.men) { body.put(this.at.x + way * (9 + (i % 3) * 1.3), clamp(this.at.z + out * (4 + (i % 4) * 1.6), 1, FIELD.wide - 1), way > 0 ? Math.PI : 0, i % 2 ? "clap" : "cheer"); return; }
      const pace = 2.3;
      body.put(this.at.x + way * pace * GREET.beat * (i + 1), this.at.z + out * (0.74 + 0.05 * (i % 2)), way > 0 ? Math.PI : 0);
      body.speed = pace;
      // Straight past him, an arm's length away: any slant would take them through him and his hand past them.
      body.go({ x: this.at.x - way * 12, z: body.z, yaw: way > 0 ? Math.PI : 0, act: "clap", pace }, 0);
    });
    // Nobody else walks through the picture.
    for (const m of this.men.values()) if (m.body.side !== side && Math.hypot(m.body.x - this.at.x, m.body.z - this.at.z) < 9) m.body.put(this.at.x + way * 16, clamp(this.at.z + out * 14, 1, FIELD.wide - 1), 0);
  }
  private cast: Cast | null = null;
  private low = { x: 0, z: 0 };
  private fest = { x: 0, z: 0 };
  /** Which way the middle of the field is, from the party: the cameras are there. */
  private way: 1 | -1 = 1;
  /** One side has scored and the other has let it. */
  private party(cue: SceneCue) {
    const up = [...this.men.values()].filter((m) => m.index >= 0), hero = up.find((m) => m.index === cue.who) ?? up.find((m) => m.body.side === cue.side);
    if (!hero || up.length < 22) { this.scene = null; return; }
    const joy = up.filter((m) => m.body.side === hero.body.side).map((m) => m.body), sad = up.filter((m) => m.body.side !== hero.body.side).map((m) => m.body);
    this.way = hero.body.x > FIELD.midX ? -1 : 1;
    const party = { x: clamp(hero.body.x, 6, FIELD.long - 6), z: clamp(hero.body.z, 8, FIELD.wide - 8) }, tap = cue.joy === "tap", ref = this.officials()[0]?.body ?? null;
    this.low = cue.rage === "coach" ? { x: clamp(party.x + this.way * 14, 24, FIELD.long - 24), z: hero.body.side === 0 ? FIELD.wide + 0.3 : -0.3 } : { x: party.x + this.way * 13, z: clamp(party.z, 12, FIELD.wide - 12) };
    const coach = cue.rage === "coach" ? this.coachOf(cue, cue.foe, hero.body.side === 0 ? 1 : 0).body : null;
    this.fest = party;
    if (tap) this.greet(cue); else this.at = party;
    this.cast = { hero: hero.body, joy: tap ? [] : joy, sad, coach, ref: cue.rage === "ref" ? ref : null };
    gather(this.cast, cue.joy!, cue.rage!, party, this.low, this.way);
    for (const m of up) m.view.group.visible = true;
  }
  private coachOf(cue: SceneCue, color = cue.color ?? "#22262A", side = cue.side ?? 0) {
    if (this.bosses) { const m = this.bosses.men[side]; this.coach = m; this.busy.add(m.body); m.view.group.visible = true; return m; }
    let c = this.coaches.get(color);
    if (!c) { c = this.person({ ...uni("plain", color, "#1B1E22"), helmet: color }, `coach${color.slice(1)}`, "coach", 3 + this.coaches.size, true); this.coaches.set(color, c); }
    this.coach = c;
    c.view.group.visible = true;
    return c;
  }
  /** Coaches who are in a scene and not on their own. */
  private busy = new Set<Body>();
  /** Who is in a short scene with the coach, the coach first. */
  private trio: Body[] = [];
  private tub: { can: THREE.Mesh; ice: THREE.Points } | null = null;
  private bit(cue: SceneCue) {
    const b = cue.bit!, plan = BIT[b], side = cue.side ?? 0, out = side === 0 ? 1 : -1, near = this.spot?.x ?? FIELD.midX;
    this.at = { x: clamp(near + (near > FIELD.midX ? -9 : 9), 36 * YARD, 84 * YARD), z: side === 0 ? -0.9 : FIELD.wide + 0.9 };
    const mine = [...this.men.values()].filter((m) => m.index >= 0 && m.body.side === side), first = b === "qbtalk" ? mine.find((m) => m.index === 0) : mine.find((m) => m.index === cue.who);
    const boss = this.coachOf(cue), men = [first ?? mine[0], ...mine.filter((m) => m !== (first ?? mine[0]))].slice(0, plan.men);
    if (men.length < plan.men || (b === "qbtalk" && !first)) { this.end(); return; }
    this.trio = [boss.body, ...men.map((m) => m.body)];
    this.trio.forEach((m, i) => { const p = plan.at[i], g = bitGoal(p, this.at, out); m.put(g.x!, g.z!, g.yaw!, p.act); m.clock = 0; });
    for (const m of men) m.view.group.visible = true;
    // Nobody else in the picture.
    for (const m of this.men.values()) if (!this.trio.includes(m.body) && Math.hypot(m.body.x - this.at.x, m.body.z - this.at.z) < 7) m.body.put(this.at.x + 11, clamp(this.at.z + out * 13, 2, FIELD.wide - 2), 0);
    if (b === "bath") this.fill();
  }
  /** A cooler full of ice water, over his head. */
  private fill() {
    if (!this.tub) {
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.46, 20, 1, true), new THREE.MeshStandardMaterial({ color: "#E8641E", roughness: 0.5, side: THREE.DoubleSide })), g = new THREE.BufferGeometry(), n = 480;
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const ice = new THREE.Points(g, new THREE.PointsMaterial({ color: "#DDF0FA", size: 0.075, transparent: true, opacity: 0.9, depthWrite: false }));
      ice.frustumCulled = false; can.castShadow = true;
      this.tub = { can, ice };
      this.group.add(can, ice);
    }
    this.tub.can.visible = true; this.tub.ice.visible = false;
  }
  private pour() {
    const { tub, trio } = this;
    if (!tub || trio.length < 2) return;
    const m = trio[1], o = m.out, l = P.handL * 7, r = P.handR * 7, u = smooth(clamp((this.st - BATH.pour + 0.25) / 0.5, 0, 1)), t = this.st - BATH.pour, [c] = trio;
    tub.can.position.set((o[l] + o[r]) / 2, (o[l + 1] + o[r + 1]) / 2 + 0.1, (o[l + 2] + o[r + 2]) / 2);
    // Toward him, over his head, until it is empty.
    const way = Math.sign(c.z - m.z) || 1;
    tub.can.rotation.set(way * 2.3 * u, 0, 0);
    tub.can.visible = this.st < 3.4;
    tub.ice.visible = t > 0 && t < 1.7;
    if (!tub.ice.visible) return;
    const at = tub.ice.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < at.count; i++) {
      const h = (k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }, a = t - h(1) * 0.65, fall = Math.max(0, a), hit = 0.32 + h(2) * 0.1;
      const y = 2.05 - 4.9 * fall * fall, off = fall > hit ? (fall - hit) * (1.2 + h(5)) : 0, q = h(3) * 6.283;
      at.setXYZ(i, c.x + (h(4) - 0.5) * 0.3 + Math.cos(q) * off, a < 0 ? -5 : Math.max(0.03, y + (off > 0 ? off * 0.9 : 0)), c.z - way * 0.12 + (h(6) - 0.5) * 0.26 + Math.sin(q) * off);
    }
    at.needsUpdate = true;
  }
  private judge: Body | null = null;
  private tirade(cue: SceneCue) {
    const side = cue.side ?? 0, out = side === 0 ? 1 : -1, c = this.coachOf(cue);
    // Clear of the chains and the markers, which stand level with the ball.
    const near = this.spot?.x ?? FIELD.midX;
    this.at = { x: clamp(near + (near > FIELD.midX ? -8 : 8), 20, FIELD.long - 20), z: side === 0 ? -0.5 : FIELD.wide + 0.5 };
    const face = out * Math.PI / 2;
    c.body.put(this.at.x + 1.6, this.at.z - out * 0.5, face, "storm");
    c.body.go({ x: this.at.x + 0.15, z: this.at.z, yaw: face, act: "yell", pace: 2.6 }, 0);
    this.officials();
    // The one who works that sideline gets to hear it.
    const judge = (this.judge = (this.crew.find((o) => o.post === (side === 0 ? "down" : "line")) ?? this.crew[0]).body);
    judge.put(this.at.x - 0.1, this.at.z + out * 1.05, -face, "listen");
  }
  /** Ends the scene. Whoever was carried off does not come back. */
  private end() {
    if (!this.scene) return;
    if (this.crew[0]) this.crew[0].view.speaking = false;
    if (this.screen) this.screen.visible = false;
    if (this.chains) this.chains.group.visible = false;
    if (this.tub) this.tub.can.visible = this.tub.ice.visible = false;
    this.trio = [];
    if (this.scene.kind === "flag") for (const f of this.flags) f.pick();
    if (this.hurt) { this.hurt.view.group.visible = this.st < 1; for (const x of this.medics) x.view.group.visible = false; }
    if (this.ride) this.ride.group.visible = false;
    if (this.coach && !this.bosses) this.coach.view.group.visible = false;
    for (const m of this.heap) m.lift = 0;
    this.heap = [];
    if (this.cast?.coach) for (const c of this.coaches.values()) if (c.body === this.cast.coach) c.view.group.visible = false;
    if (this.cast) for (const b of [...this.cast.joy, ...this.cast.sad]) { b.lift = 0; b.held = false; }
    this.cast = null;
    this.scene = null;
    this.busy.clear();
    this.hurt = null;
    this.pair = this.coach = null;
    this.placed = "";
  }
  get playing() {
    return this.scene !== null;
  }

  private drive(dt: number) {
    const { ride, scene, hurt } = this;
    if (!ride || !scene || !hurt || scene.kind !== "injury" || scene.ride === "walk") return;
    const r = RIDE[scene.ride!];
    const back = this.at.x > FIELD.midX ? 1 : -1;
    const park = { x: this.at.x + back * (scene.ride === "cart" ? 2.4 : 4.6), z: this.at.z + 1.2 };
    const from = { x: clamp(park.x + back * 46, -7, FIELD.long + 7), z: FIELD.midZ + 9 };
    const g = ride.group;
    const [px, pz] = [g.position.x, g.position.z];
    let yaw = atan2(park.z - from.z, park.x - from.x);
    if (this.st < r.stop) {
      const u = clamp((this.st - r.come + 1.6) / (r.stop - r.come + 1.6), 0, 1);
      const e = 1 - (1 - u) * (1 - u);
      g.position.set(mix(from.x, park.x, e), 0, mix(from.z, park.z, e));
    } else if (this.st < r.off) g.position.set(park.x, 0, park.z);
    else {
      // Round past the group and away along the near side.
      const u = clamp((this.st - r.off) / (sceneLength(scene) - r.off + 0.4), 0, 1);
      const e = u * u * 0.9 + u * 0.1;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const p1 = { x: park.x + c * 3, z: park.z + s * 3 + 7 }, p2 = { x: clamp(park.x + back * 30, -6, FIELD.long + 6), z: FIELD.wide + 3 };
      const v = 1 - e;
      g.position.set(v * v * park.x + 2 * v * e * p1.x + e * e * p2.x, 0, v * v * park.z + 2 * v * e * p1.z + e * e * p2.z);
      yaw = atan2(2 * v * (p1.z - park.z) + 2 * e * (p2.z - p1.z), 2 * v * (p1.x - park.x) + 2 * e * (p2.x - p1.x));
    }
    g.rotation.y = -yaw;
    const gone = Math.hypot(g.position.x - px, g.position.z - pz);
    if (gone < 3) for (const w of ride.wheels) w.rotation.z -= gone / ride.radius;
    flashLamps(ride, this.st);
    // Two men lift him on.
    const lift = r.on - 1.5;
    if (this.st > lift) {
      const u = smooth(clamp((this.st - lift) / 1.5, 0, 1));
      const [sx, sy] = ride.seat;
      const [tx, tz] = [g.position.x + Math.cos(yaw) * sx, g.position.z + Math.sin(yaw) * sx];
      const b = hurt.body;
      if (!b.held) { b.held = true; b.goal.act = scene.ride === "cart" ? "sit" : "lie"; this.lifted = { x: b.x, z: b.z }; }
      b.x = mix(this.lifted.x, tx, u);
      b.z = mix(this.lifted.z, tz, u);
      b.lift = mix(0, sy, u) + Math.sin(u * Math.PI) * 0.35;
      b.goal.yaw = scene.ride === "cart" ? yaw + Math.PI : yaw;
      if (scene.ride === "ambulance" && this.st > r.on + 0.5) hurt.view.group.visible = false;
      this.medics.forEach((m, i) => {
        if (this.st < r.on) m.body.go({ x: b.x + Math.cos(yaw) * 0.2, z: b.z + (i ? 0.75 : -0.75), yaw: i ? -Math.PI / 2 : Math.PI / 2, act: "spot", pace: 2.4 }, 0);
        else m.body.go({ ...benchAt(b.z < FIELD.midZ ? 0 : 1, m.body.x, m.body.seed), pace: 3 }, 0);
      });
    }
    void dt;
  }
  private lifted = { x: 0, z: 0 };
  private chains: Chains | null = null;
  /** The one who has been thrown out. */
  private out: Body | null = null;

  private direct(dt: number) {
    const { scene } = this;
    if (!scene) return;
    this.st += dt;
    if (scene.kind === "eject") {
      this.crew[0].body.goal.act = refereeAct(scene, this.st);
      if (this.out && this.st >= EJECT.walk && this.st - dt < EJECT.walk) { this.out.clock = 0; this.out.go({ x: this.at.x + 0.7, z: this.at.z - 16, yaw: -Math.PI / 2, act: "slump", pace: 1.25, watch: false }, 0); }
      return;
    }
    if (scene.kind === "measure") {
      const dir = scene.dir ?? 1, u = Math.min(1, this.st / MEASURE.there), in1 = u * u * (3 - 2 * u), side = -1.4 + (this.at.z + 1.4) * in1, tight = clamp((this.st - MEASURE.there) / (MEASURE.tight - MEASURE.there), 0, 1), past1 = this.at.x + dir * 0.142;
      this.chains!.set(past1, past1 + dir * (scene.made ? -0.07 : 0.16), side, dir, tight);
      this.chains!.rest(past1, this.at.z, dir);
      this.crew[0].body.goal.act = refereeAct(scene, this.st);
      return;
    }
    if (scene.kind === "flag" || scene.kind === "review") {
      const from = (scene.kind === "review" ? REVIEW.back : 0) + REFEREE_SPEAKS;
      if (scene.kind === "review") {
        if (this.st >= REVIEW.back && this.st - dt < REVIEW.back) { this.announce(); if (this.screen) this.screen.visible = false; }
        else if (this.st >= REVIEW.look && this.st < REVIEW.back) this.crew[0].body.goal.yaw = Math.PI / 2;
      }
      this.crew[0].body.goal.act = refereeAct(scene, this.st);
      this.crew[0].view.speaking = this.st > from && this.st < from + (scene.words ?? 8) / 2.5;
      return;
    }
    const past = (at: number) => this.st >= at && this.st - dt < at;
    if (scene.kind === "score" && this.cast) {
      if (past(CUT)) this.at = this.low;
      carryOn(this.cast, scene.joy!, scene.rage!, this.fest, this.low, this.way, this.st, past);
    }
    // The last of them is by: he claps them on.
    if ((scene.kind === "greet" || scene.joy === "tap") && this.coach && past(GREET.beat * (GREET.men + 0.5))) this.coach.body.go({ act: "clap" }, 0);
    if (scene.kind === "bit") {
      const out = scene.side === 1 ? -1 : 1;
      for (const b of BIT[scene.bit!].beats) { const m = this.trio[b.who]; if (m && past(b.t)) { m.clock = 0; m.go(bitGoal(b, this.at, out), 0); } }
      if (scene.bit === "bath") this.pour();
      return;
    }
    if (scene.kind === "tirade" && this.coach) {
      const { body } = this.coach, judge = this.judge!;
      if (past(2.3)) body.go({ act: "storm" }, 0);
      if (past(3.7)) { body.go({ act: "yell", x: body.x + 0.3 }, 0); judge.go({ act: "wave" }, 0); }
      if (past(4.7)) judge.go({ act: "fold" }, 0);
      if (past(5.4)) body.go({ act: "argue" }, 0);
      return;
    }
    if (scene.kind === "scuffle" && this.pair) {
      const [a, b] = this.pair.map((m) => m.body), { x, z } = this.at;
      if (past(SCUFFLE.grab)) for (const m of [a, b]) m.go({ act: "grapple" }, 0);
      if (this.st > SCUFFLE.grab && this.st < (scene.pile ? PILE.down : SCUFFLE.apart)) {
        // They turn each other round, half a step at a time.
        const w = (this.st - SCUFFLE.grab) * 0.5 + Math.sin(this.st * 3) * 0.12, d = 0.36 + 0.02 * Math.sin(this.st * 9);
        [a, b].forEach((m, i) => { const q = w + (i ? 0 : Math.PI); m.x = m.goal.x = x + Math.cos(q) * d; m.z = m.goal.z = z + Math.sin(q) * d; m.yaw = m.goal.yaw = q + Math.PI; });
      }
      if (scene.pile && this.st > PILE.down - 0.05) return this.pile(past);
      if (past(SCUFFLE.crowd)) {
        const by = [...this.men.values()].filter((m) => m.index >= 0 && !this.pair!.includes(m)).sort((p, q) => Math.hypot(p.body.x - x, p.body.z - z) - Math.hypot(q.body.x - x, q.body.z - z));
        by.forEach((m, i) => { const q = Math.PI / 2 + 0.85 + (((i * 7) % by.length) / Math.max(1, by.length - 1)) * (Math.PI * 2 - 1.7), r = i < 6 ? 1.75 : 3.1 + (i % 3) * 0.7; m.body.go({ x: x + Math.cos(q) * r, z: z + Math.sin(q) * r, yaw: atan2(-Math.sin(q), -Math.cos(q)), act: i < 6 ? "restrain" : i % 3 ? "argue" : "yell", pace: 6.2 }, m.body.seed * 0.3); });
        this.crew.slice(0, 4).forEach((c, i) => { c.body.put(x + (i - 1) * 4.5, z - 5, Math.PI / 2); c.body.go({ x: x + (i - 1) * 1.1, z: z - 0.9, yaw: Math.PI / 2, act: "wave", pace: 6 }, 0.2); });
      }
      if (past(SCUFFLE.apart)) {
        const w = Math.atan2(b.z - z, b.x - x);
        [a, b].forEach((m, i) => {
          const q = i ? w : w + Math.PI, [cx, cz] = [Math.cos(q), Math.sin(q)];
          m.go({ x: x + cx * 2.5, z: z + cz * 2.5, yaw: q + Math.PI, act: "yell", pace: 1.5 }, 0);
          // His own side has him: one in front with a hand on his chest, one behind with his arms round him.
          const own = [...this.men.values()].filter((o) => o.index >= 0 && !this.pair!.includes(o) && o.body.side === m.side).sort((p, r) => Math.hypot(p.body.x - m.x, p.body.z - m.z) - Math.hypot(r.body.x - m.x, r.body.z - m.z)).slice(0, 2);
          own.forEach((o, k) => o.body.go({ x: x + cx * (k ? 3.05 : 1.85), z: z + cz * (k ? 3.05 : 1.85), yaw: k ? q + Math.PI : q, act: "restrain", pace: 3.4 }, 0));
        });
        this.crew.slice(0, 4).forEach((c, i) => c.body.go({ x: x + (i - 1) * 0.8, z: z + (i % 2 ? 0.5 : -0.5), yaw: i ? 0 : Math.PI, act: i ? "wave" : "fold", pace: 4 }, 0));
      }
      if (past(6.2)) for (const m of [a, b]) m.go({ act: "hips" }, 0);
      return;
    }
    if (scene.ride === "walk" && this.hurt && this.st > RIDE.walk.on) {
      const b = this.hurt.body;
      const near = b.side === 0 ? -1 : 1;
      if (b.goal.act !== "lean") {
        b.rise = 0.7;
        b.goal.act = "lean";
        // He gets a hand from everybody.
        for (const m of this.men.values()) if (m !== this.hurt && m.index >= 0) m.body.go({ act: "clap" }, m.body.seed * 0.5);
      }
      b.go({ x: b.x, z: b.z + near * 8, yaw: near < 0 ? -Math.PI / 2 : Math.PI / 2, pace: 1.25 }, 0);
      this.medics.forEach((m, i) => { m.body.go({ x: b.x + (i ? 0.62 : -0.62), z: b.z + near * 0.6, yaw: b.yaw, act: "lean", pace: 1.6 }, 0); });
    }
    if (this.st > RIDE[scene.ride ?? "walk"].off && scene.ride !== "walk") for (const m of this.men.values()) if (m !== this.hurt && m.index >= 0 && m.body.goal.act === "kneel") m.body.go({ act: "clap" }, m.body.seed * 0.7);
    this.drive(dt);
  }

  /** One frame between plays. */
  update(dt: number, spot: Spot | null, offense: 0 | 1, ball: THREE.Object3D, hurry = false) {
    for (const v of this.unseen.splice(0)) v.group.visible = true;
    if (!this.active || !this.film) return;
    this.group.visible = true;
    this.t += dt;
    const arriving = this.arriving;
    if (arriving) this.left -= dt;
    else if (!this.scene || this.scene.kind === "flag" || this.scene.kind === "review" || this.scene.kind === "tirade" || (this.scene.kind === "bit" && !this.trio.length)) {
      // The scorers have their moment first.
      if (this.t > 3.6 && this.t - dt <= 3.6) this.placed = "";
      if (this.star && this.t > 3 && this.t - dt <= 3) { this.star = null; this.placed = ""; }
      this.send(spot, offense, hurry);
    }
    this.direct(dt);
    const all = [...this.men.values()].map((m) => m.body);
    const crew = this.officials();
    if (!arriving) for (const { body } of crew) {
      if (this.scene?.kind === "measure" && ["ref", "umpire", "down"].includes(body.crew!)) continue;
      if (this.scene?.kind === "eject" && body.crew === "ref") continue;
      if (((this.scene?.kind === "flag" || this.scene?.kind === "review") && ["ref", "umpire", "down"].includes(body.crew!)) || (this.scene?.kind === "scuffle") || (this.cast?.ref === body) || (this.scene?.kind === "tirade" && body === this.judge)) continue;
      const s = this.spot ?? spot;
      if (!s) continue;
      if (body.x === 0) { const g = postAt(s, body.crew as Post); body.put(g.x, g.z, g.yaw); }
      if (!this.scene && this.rule(body, spot)) continue;
      // The umpire puts the ball down where the next play starts, and whoever threw a flag goes and gets it.
      const down = body.crew === "umpire" && this.t > 0.6 && this.t < 5 && spot, mine = this.flags.find((f) => f.out && f.by === body.crew);
      if (mine && !this.scene && this.t > 9) { body.go({ x: mine.place.x, z: mine.place.z, act: "spot", pace: 6 }, 0); if (body.there) mine.pick(); continue; }
      body.go(down ? { x: spot.x + spot.dir * 0.75, z: spot.z, yaw: spot.dir > 0 ? Math.PI : 0, act: body.there ? "spot" : "stand", pace: 5.5, watch: false } : { ...postAt(s, body.crew as Post), watch: false }, 0);
    }
    const everyone = [...all, ...crew.map((c) => c.body), ...(this.hurt ? this.medics.map((m) => m.body) : []), ...(this.coach ? [this.coach.body] : [])];
    for (const m of this.men.values()) {
      m.body.update(dt, everyone);
      if (arriving && m.index >= 0) {
        // Into his stance once he is there, and not before. A man who cannot get there is helped at the very end.
        const { body } = m;
        const near = Math.hypot(body.x - body.goal.x, body.z - body.goal.z);
        if ((near < 0.3 && body.speed < 1.1 && !body.rise) || this.left < -GRACE) m.set = Math.min(1, (m.set ?? 0) + dt / (m.index === 0 ? 0.75 : 0.45)); // a quarterback takes his time getting into his own stance
        body.settle(smooth(m.set ?? 0), m.index * SIZE);
      }
      // On his way off, and still on the grass long after everybody else: he is off.
      const { body: b } = m, off = (z: number) => z < 0 || z > FIELD.wide;
      m.late = !this.scene && !b.there && off(b.goal.z) && !off(b.z) ? (m.late ?? 0) + dt : 0;
      if (m.late > LATE) b.put(b.goal.x, b.goal.z, b.goal.yaw, b.goal.act);
      if (m.index < 0 && m.body.there) m.view.group.visible = false;
      this.draw(m, ball);
    }
    for (const f of this.flags) f.update(dt);
    for (const c of crew) { c.body.update(dt, everyone); this.draw(c, ball); }
    // Both of them, when each has something to say about it.
    for (const c of this.coaches.values()) if (c === this.coach || c.body === this.cast?.coach) { c.body.update(dt, everyone); this.draw(c, ball); }
    if (this.bosses) {
      for (const m of this.bosses.men) if (this.busy.has(m.body)) { m.body.update(dt, everyone); m.act = m.body.goal.act; this.bosses.draw(m, ball.position); }
      this.bosses.update(dt, ball.position, this.stage.camera.position, !arriving, this.busy);
    }
    if (this.hurt) for (const m of this.medics) { m.body.update(dt, everyone); this.draw(m, ball); }
    // The ball: with whoever had it, then on the grass for the next snap.
    const log = this.film.log;
    if (arriving) {
      const o = frameSize(log.players.length) - 7;
      ball.position.set(log.data[o], log.data[o + 1], log.data[o + 2]);
      ball.quaternion.set(log.data[o + 3], log.data[o + 4], log.data[o + 5], log.data[o + 6]);
      ball.visible = true;
    } else if (this.t > 0.9) {
      ball.visible = !!spot && this.t > 3.1 && this.scene?.kind !== "injury";
      if (spot) { ball.position.set(spot.x, 0.1, spot.z); ball.quaternion.setFromAxisAngle(UP, 0); }
    }
    if (this.scene?.joy === "spike" && this.cast) {
      const p = spikedBall(this.st, this.fest, this.way, this.cast.hero.k);
      ball.visible = !!p && this.st < CUT;
      if (p) { ball.position.set(...p); ball.quaternion.setFromAxisAngle(UP, this.st > 0.7 ? this.st * 9 : 0); }
    }
    if (this.scene?.joy === "strike" && this.cast) {
      const p = bowledBall(this.st, this.fest, this.cast.hero.k);
      ball.visible = !!p && this.st < CUT;
      if (p) { ball.position.set(...p); ball.quaternion.setFromAxisAngle(UP, this.st > 1 ? this.st * 11 : 0); }
    }
    if (arriving && this.left <= this.long - 0.3 && [...this.men.values()].every((m) => m.index < 0 || (m.set ?? 0) >= 1)) this.ready();
  }
  private draw(m: { body: Body; view: PlayerView }, ball: THREE.Object3D) {
    const { out } = m.body;
    out[SIZE] = ball.position.x;
    out[SIZE + 1] = ball.position.y;
    out[SIZE + 2] = ball.position.z;
    m.view.pose(out, out, 0, 0);
  }
  /** Everybody is set: the film takes over. */
  private ready() {
    this.left = 0;
    this.long = 0;
    for (const [k, m] of this.men) if (m.index < 0) { m.view.group.visible = false; this.men.delete(k); }
    this.active = false;
  }
  private told = new Set<number>();
  private tossing: { body: Body; until: number } | null = null;
  /** While the film plays only the officials are ours: they follow the ball and keep out of the way. */
  follow(dt: number, ball: THREE.Vector3, where: (i: number) => { x: number; z: number } | null, film: Film | null = null, t = 0) {
    const s = this.spot;
    if (!s || !this.crew.length) return;
    this.group.visible = true;
    this.bosses?.update(dt, ball, this.stage.camera.position, false, this.busy);
    const kick = this.posts(film);
    // Somebody saw something: out it comes.
    if (film && dt > 0) for (const e of film.log.events) if (e.kind === "flag" && e.who !== undefined && e.t <= t && e.t > t - dt * 3) {
      const f = this.flags.find((x) => !x.out), at = where(e.who);
      if (!f || !at || this.told.has(e.t)) continue;
      this.told.add(e.t);
      const free = this.crew.filter((c) => !this.flags.some((x) => x.by === c.post)), { post, body } = free.find((c) => e.value !== undefined && c.post === POSTS[e.value]) ?? seenBy(free, at);
      f.throw(post, body, at);
      body.clock = 0;
      this.tossing = { body, until: t + 1.1 };
    }
    for (const f of this.flags) f.update(dt);
    for (const { body, view, post } of this.crew) {
      const g = followTo(s, post, ball, kick), wing = g.z < 0 || g.z > FIELD.wide;
      let { x, z } = g;
      for (let i = 0; i < 22; i++) {
        const p = where(i);
        if (!p) continue;
        const [dx, dz] = [body.x - p.x, body.z - p.z];
        const d = Math.hypot(dx, dz), room = wing ? 2.4 : 4;
        // On the sideline he steps back; in the open he gets out of the way whichever way is shortest.
        if (d < room && d > 0.01) { if (wing) z = g.z < 0 ? -2.6 : FIELD.wide + 2.6; else { x = body.x + (dx / d) * room; z = body.z + (dz / d) * room; } }
      }
      const toss = this.tossing?.body === body && t < this.tossing.until && t > this.tossing.until - 2;
      body.go({ x: toss ? body.x : clamp(x, -3, FIELD.long + 3), z: toss ? body.z : wing ? z : clamp(z, 1.5, FIELD.wide - 1.5), yaw: atan2(ball.z - body.z, ball.x - body.x), act: toss ? "toss" : g.act, pace: g.pace, watch: true }, 0);
      body.update(dt, []);
      const { out } = body;
      out[SIZE] = ball.x; out[SIZE + 1] = ball.y; out[SIZE + 2] = ball.z;
      view.pose(out, out, 0, 0);
    }
  }
  shot(aspect: number): Shot | null {
    return this.scene ? sceneShot(this.scene, this.st, this.at, aspect, this.scene.kind === "score" ? (this.scene.joy === "tap" && this.st < CUT ? (this.at.x > FIELD.midX ? 1 : -1) : this.way) : this.at.x > FIELD.midX ? 1 : -1) : null;
  }
  /** Out of sight for replays and ceremonies. */
  hide() {
    this.group.visible = false;
  }
  stop() {
    this.end();
    this.active = false;
    this.left = this.long = 0;
    for (const m of this.men.values()) if (m.index < 0) m.view.group.visible = false;
    this.men.clear();
  }
  dispose() {
    this.stop();
    for (const f of this.flags) f.dispose();
    this.bosses?.dispose();
    for (const x of [...this.crew, ...this.medics]) x.view.dispose();
    if (this.ride) dropVehicle(this.ride);
    this.stage.remove(this.group);
  }
}
const UP = new THREE.Vector3(0, 1, 0);
/** Where the ball lies across the field in the first frame. */
const d2 = (data: Float32Array, size: number) => data[size - 7 + 2];
