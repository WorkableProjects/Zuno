/**
 * What he does by hand when nobody is trying to tackle him: the combine, his pro day, the skills night of all-star week, and rookie camp.
 * Each drill is a small game of its own, run by a clock and by buttons going down and up. Nothing in here draws, so all of it can be tested.
 */
import type { AttrKey, Player } from "../gmTypes";

export type DKey = "a" | "b" | "x" | "y" | "both" | "left" | "right" | "up" | "down";
export type DrillId = "forty" | "bench" | "jump" | "shuttle" | "cone" | "passing" | "longball" | "race" | "pocket" | "hotread";
export type Pose = "stand" | "run" | "jump" | "bench" | "throw" | "set" | "dodge";
/** One man as the scene should show him. `u` is how far he is into whatever the pose does. */
export interface Actor { x: number; z: number; yaw: number; pose: Pose; speed: number; run: number; u: number; y?: number; /** Whose shirt: his own, another star's, or somebody with a pad. */ who: "me" | "star" | "mate" | "pad" }
export interface Meter { at: number; from: number; to: number; /** The best of it, inside the good part. */ best?: [number, number]; name: string }
export interface Target { key: DKey; name: string; x: number; z: number; /** 0 when it lights up, 1 when it is exactly right, more when it is late. */ ring: number; open?: boolean; state: "wait" | "lit" | "hit" | "miss" }
export interface Shown { men: Actor[]; ball: { x: number; y: number; z: number } | null; cones: Array<[number, number]>; meter: Meter | null; targets: Target[]; clock: number | null; prompt: DKey | null; left: string; camera: "side" | "front" | "back" | "low" }
export interface DrillDone { id: DrillId; value: number; text: string; score: number; letter: string }
export interface DrillInfo { id: DrillId; name: string; about: string; /** Buttons in braces are drawn as the buttons he holds. */ how: string; keys: DKey[]; /** What an A leaves him with for good. */ gift: Partial<Record<AttrKey, number>> }

export const DRILLS: Record<DrillId, DrillInfo> = {
  forty: { id: "forty", name: "The 40-yard dash", about: "Forty yards, one lane, every club with a watch.", how: "Wait for GO, then tap {cross} as fast as you can. {circle} at the line to lean.", keys: ["a", "b"], gift: { spd: 1 } },
  bench: { id: "bench", name: "Bench press", about: "225 pounds, as many times as you can.", how: "Press {l1} and {r1} together, or {cross}, when the bar is in the green. Outside it costs you strength.", keys: ["both", "a"], gift: { str: 3 } },
  jump: { id: "jump", name: "Broad jump", about: "From a stand, as far as you can. Three tries, the best one counts.", how: "Hold {cross} to load up. Let go in the gold.", keys: ["a"], gift: { agi: 1 } },
  shuttle: { id: "shuttle", name: "20-yard shuttle", about: "Five yards, ten back, five home.", how: "Touch the line: push the way you turn, right as you reach it.", keys: ["left", "right"], gift: { agi: 2 } },
  cone: { id: "cone", name: "Three-cone drill", about: "Around three cones without losing a step.", how: "Push the way each cut goes, right as you reach the cone.", keys: ["left", "right", "up", "down"], gift: { agi: 1 } },
  passing: { id: "passing", name: "Routes on air", about: "Nine throws to receivers coming out of their breaks.", how: "Press the button of the one who lights up, as the ring closes.", keys: ["a", "b", "x", "y"], gift: { tas: 1, tam: 1 } },
  longball: { id: "longball", name: "The long throw", about: "How far does it go? Three balls.", how: "Hold {cross} for power and let go in the gold. Then {cross} again for the height.", keys: ["a"], gift: { thp: 2, tad: 1 } },
  race: { id: "race", name: "Fastest man", about: "Forty yards against two of the best in your class.", how: "Wait for GO, then tap {cross} as fast as you can. {circle} at the line to lean.", keys: ["a", "b"], gift: { spd: 1 } },
  pocket: { id: "pocket", name: "Hold the pocket", about: "Coaches with pads come at you from everywhere.", how: "Push away from the pad before it gets to you.", keys: ["left", "right", "up"], gift: { agi: 1, awr: 1 } },
  hotread: { id: "hotread", name: "Hot reads", about: "Three receivers, two of them covered. The clock is running.", how: "Press the button of the one who is open.", keys: ["a", "b", "x"], gift: { awr: 2 } },
};
export type Event = "allstar" | "combine" | "proday" | "camp";
export const EVENTS: Record<Event, DrillId[]> = { allstar: ["passing", "longball", "race"], combine: ["forty", "bench", "jump", "shuttle", "cone", "passing"], proday: ["passing", "longball", "forty"], camp: ["pocket", "hotread", "passing", "shuttle"] };

export const letterOf = (score: number): string => (score >= 93 ? "A+" : score >= 85 ? "A" : score >= 76 ? "B+" : score >= 67 ? "B" : score >= 58 ? "C+" : score >= 48 ? "C" : score >= 35 ? "D" : "F");
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)), mix = (a: number, b: number, u: number) => a + (b - a) * u;
const ease = (u: number) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };
export const YD = 0.9144;
type Man = Pick<Player, "attrs">;

/** What every drill has: a clock, buttons, and a picture of itself. */
export abstract class Drill {
  t = 0;
  done: DrillDone | null = null;
  /** The last thing that happened, in words, and when. */
  said = ""; saidAt = -9;
  constructor(readonly id: DrillId, protected man: Man, protected rand: () => number) {}
  abstract press(k: DKey): void;
  release(_k: DKey): void {}
  protected abstract step(dt: number): void;
  abstract show(): Shown;
  tick(dt: number) { if (this.done) return; for (let left = Math.min(0.25, dt); left > 1e-9; left -= 1 / 120) { this.t += Math.min(left, 1 / 120); this.step(Math.min(left, 1 / 120)); if (this.done) return; } }
  protected say(x: string) { this.said = x; this.saidAt = this.t; }
  protected end(value: number, text: string, score: number) { const s = Math.round(clamp(score, 1, 99)); this.done = { id: this.id, value, text, score: s, letter: letterOf(s) }; }
}
const me = (x: Partial<Actor>): Actor => ({ x: 0, z: 0, yaw: 0, pose: "stand", speed: 0, run: 0, u: 0, who: "me", ...x });
const blank = (x: Partial<Shown>): Shown => ({ men: [], ball: null, cones: [], meter: null, targets: [], clock: null, prompt: null, left: "", camera: "side", ...x });

/** What he runs when his feet are perfect, and what it costs when they are not. */
export const fortyFor = (spd: number, effort: number, lean = 0): number => clamp(5.62 - spd * 0.0133, 4.2, 5.6) + (1 - clamp(effort, 0, 1)) * 0.62 - lean;
export const fortyScore = (time: number) => 100 - (time - 4.38) * 80;
const DASH = 40 * YD;
class Dash extends Drill {
  private go = 0; private x = 0; private v = 0; private run = 0; effort = 0; private sum = 0; private falls = 0; private lean = 0; private held = -1; private over = 0; time = 0;
  private rivals: Array<{ x: number; run: number; time: number }>;
  constructor(id: "forty" | "race", man: Man, rand: () => number) { super(id, man, rand); this.reset(); this.rivals = id === "race" ? [0, 1].map(() => ({ x: 0, run: 0, time: 4.5 + rand() * 0.3 })) : []; }
  private reset() { this.go = this.t + 2.1 + this.rand() * 1.3; this.x = this.v = this.run = this.effort = this.sum = 0; }
  press(k: DKey) {
    if (this.over) return;
    if (this.t < this.go) { if (k !== "a" || this.t < this.go - 1.5) return; if (this.falls++ < 2) { this.say("False start. Go again"); this.reset(); } return; }
    if (k === "a") { this.effort = Math.min(1.15, this.effort + 0.21); this.held = this.t; }
    if (k === "b" && !this.lean) { const short = DASH - this.x; this.lean = short > 0 && short < 2.4 ? 0.05 * (1 - Math.abs(short - 0.9) / 2) : -0.04; this.say(this.lean > 0.03 ? "What a lean" : this.lean > 0 ? "Leaned" : "Too early"); }
  }
  release(k: DKey) { if (k === "a") this.held = -1; }
  protected step(dt: number) {
    if (this.over) { this.over += dt; this.x += this.v * dt; this.v *= 1 - dt * 1.4; this.run += this.v * dt; if (this.over > 1.3) this.finish(); return; }
    if (this.t < this.go) return;
    const t = this.t - this.go;
    // The start itself is in his legs already.
    if (t <= dt) this.effort = Math.max(this.effort, 0.6);
    // Tapping keeps the legs going. Holding it down gets a good part of the way, for whoever cannot tap.
    this.effort = Math.max(this.held > 0 && this.t - this.held > 0.35 ? 0.72 : 0, this.effort - dt * 1.25);
    this.sum += Math.min(1, this.effort) * dt;
    const mean = t > 0.05 ? clamp((this.sum / t) * 1.06, 0, 1) : 0, T = fortyFor(this.man.attrs.spd, mean);
    // Out of the blocks it takes a man most of a second to get going.
    const shape = (s: number) => s - 0.62 * (1 - Math.exp(-s / 0.62)), want = DASH * (shape(t) / shape(T));
    this.v = Math.max(0, mix(this.v, (want - this.x) / dt, 0.35)); this.x = Math.max(this.x, want); this.run += this.v * dt;
    for (const r of this.rivals) { r.x = DASH * (shape(t) / shape(r.time)); r.run = r.x; }
    if (this.x >= DASH) { this.time = t - this.lean + (this.rand() - 0.5) * 0.02; this.over = dt; }
  }
  private finish() {
    const time = Math.round(clamp(this.time, 4.15, 6.4) * 100) / 100;
    if (this.id === "race") { const place = 1 + this.rivals.filter((r) => r.time < time).length; this.end(time, `${["Won it", "Second", "Third"][place - 1]} in ${time.toFixed(2)}`, fortyScore(time) * 0.4 + [62, 40, 20][place - 1]); } else this.end(time, `${time.toFixed(2)} seconds`, fortyScore(time));
  }
  show(): Shown {
    const t = this.t - this.go, set = this.t > this.go - 1.5, on = t >= 0;
    return blank({ men: [me({ x: this.x, z: 0, pose: on ? "run" : set ? "set" : "stand", speed: this.v, run: this.run }), ...this.rivals.map((r, i) => me({ who: "star", x: r.x, z: i ? 2.2 : -2.2, pose: on ? "run" : set ? "set" : "stand", speed: on ? 8 : 0, run: r.run }))], cones: [0, 10, 20, 30, 40].flatMap((y) => [[y * YD, -4], [y * YD, 4]] as Array<[number, number]>), meter: on && !this.over ? { at: Math.min(1, this.effort), from: 0.8, to: 1, name: "Legs" } : null, clock: on ? (this.over ? this.time : t) : 0, prompt: on && !this.over ? (DASH - this.x < 2.4 && !this.lean ? "b" : "a") : null, left: on ? `${Math.max(0, Math.ceil((DASH - this.x) / YD))} yards` : set ? "Set" : "On the line", camera: "side" });
  }
}

class Bench extends Drill {
  reps = 0; private left = 1; private phase = 0; private lift = 0; private cost: number; private half = 0;
  constructor(man: Man, rand: () => number) { super("bench", man, rand); this.cost = 1 / clamp(9 + (man.attrs.str - 45) * 0.34, 7, 34); }
  private bar() { return 0.5 - 0.5 * Math.cos(this.phase); }
  private width() { return clamp(0.17 + this.left * 0.13, 0.14, 0.3); }
  press(k: DKey) {
    if (this.t < 1 || this.lift > 0) return;
    if (k !== "a" && k !== "both") return;
    const off = Math.abs(this.bar() - 0.5) , ok = this.width() / 2;
    if (off <= ok) { this.reps++; this.left -= this.cost * (off < ok * 0.4 ? 0.82 : 1); this.lift = 0.62; this.say(off < ok * 0.4 ? "Clean" : ""); }
    else if (off <= ok + 0.16) { this.reps++; this.left -= this.cost * 2; this.lift = 0.75; this.say("Fought for it"); }
    else { this.left -= this.cost * 2.6; this.half = 0.4; this.say("Stuck"); }
  }
  protected step(dt: number) {
    if (this.lift > 0) { this.lift -= dt; return; }
    if (this.half > 0) { this.half -= dt; return; }
    this.phase += dt * (3.1 + this.reps * 0.05);
    this.left -= dt * 0.006;
    if (this.left <= 0 || this.t > 75) this.end(this.reps, `${this.reps} ${this.reps === 1 ? "rep" : "reps"}`, 24 + this.reps * 2.9);
  }
  show(): Shown {
    const w = this.width(), up = this.lift > 0 ? Math.sin(clamp(1 - this.lift / 0.62, 0, 1) * Math.PI) : this.half > 0 ? 0.3 * Math.sin((1 - this.half / 0.4) * Math.PI) : 0;
    return blank({ men: [me({ pose: "bench", u: up })], meter: { at: this.bar(), from: 0.5 - w / 2, to: 0.5 + w / 2, best: [0.5 - w * 0.2, 0.5 + w * 0.2], name: `Strength ${Math.max(0, Math.round(this.left * 100))}` }, prompt: this.lift > 0 ? null : "both", left: `${this.reps} ${this.reps === 1 ? "rep" : "reps"}`, camera: "low" });
  }
}

export const jumpFor = (a: Man["attrs"], quality: number): number => Math.round(76 + (a.agi * 0.55 + a.spd * 0.3 + a.str * 0.15) * 0.62 * (0.55 + 0.45 * quality));
class Jump extends Drill {
  best = 0; private n = 0; private load = -1; private fly = -1; private far = 0;
  press(k: DKey) { if (k === "a" && this.fly < 0 && this.t > 0.6) this.load = 0; }
  release(k: DKey) {
    if (k !== "a" || this.load < 0) return;
    const at = this.power(), q = at > 0.97 ? 0.72 : clamp(1 - Math.abs(at - 0.89) / 0.55, 0.1, 1), inches = jumpFor(this.man.attrs, q);
    this.load = -1; this.fly = 0; this.far = inches; this.best = Math.max(this.best, inches);
    this.say(at > 0.97 ? "Too much" : q > 0.93 ? "Perfect" : q > 0.75 ? "Good" : "Left some there");
  }
  /** Fills in a second, and spills over if he waits too long. */
  private power() { return this.load < 0 ? 0 : Math.min(1, this.load / 1.05); }
  protected step(dt: number) {
    if (this.load >= 0) { this.load += dt; if (this.load > 1.5) this.release("a"); }
    if (this.fly >= 0 && (this.fly += dt) > 1.9) { this.fly = -1; if (++this.n >= 3) this.end(this.best, `${Math.floor(this.best / 12)} feet ${this.best % 12}`, 18 + (this.best - 92) * 2.35); }
    if (this.t > 60 && !this.done) this.end(this.best, `${Math.floor(this.best / 12)} feet ${this.best % 12}`, 18 + (this.best - 92) * 2.35);
  }
  show(): Shown {
    const m = this.far * 0.0254, u = this.fly < 0 ? 0 : clamp(this.fly / 0.62, 0, 1), x = this.fly < 0 ? 0 : m * u;
    return blank({ men: [me({ x, y: this.fly < 0 ? 0 : 0.62 * Math.sin(u * Math.PI), pose: "jump", u: this.fly < 0 ? -this.power() : this.fly < 0.62 ? u : 1 + clamp((this.fly - 0.62) / 0.5, 0, 1) })], cones: Array.from({ length: 6 }, (_, i) => [(i + 5) * 0.3048, 1.2] as [number, number]), meter: { at: this.power(), from: 0.8, to: 0.96, best: [0.86, 0.93], name: "Power" }, prompt: this.fly < 0 && this.t > 0.6 ? "a" : null, left: this.best ? `Best ${Math.floor(this.best / 12)}'${this.best % 12}"` : `Try ${this.n + 1} of 3`, camera: "side" });
  }
}

interface Leg { x: number; z: number; turn: DKey | null }
const COURSES: Record<"shuttle" | "cone", { legs: Leg[]; base: (agi: number) => number; score: (t: number) => number; cones: Array<[number, number]> }> = {
  // He starts facing us: five to one side, ten to the other, five home.
  shuttle: { legs: [{ x: 0, z: -5 * YD, turn: "right" }, { x: 0, z: 5 * YD, turn: "left" }, { x: 0, z: 0, turn: null }], base: (a) => clamp(5.02 - a * 0.0102, 3.9, 5.1), score: (t) => 100 - (t - 4.02) * 74, cones: [[0, -5 * YD], [0, 0], [0, 5 * YD]] },
  cone: { legs: [{ x: 5 * YD, z: 0, turn: "down" }, { x: 0, z: 0, turn: "up" }, { x: 5 * YD, z: 0, turn: "right" }, { x: 5 * YD, z: 5 * YD, turn: "left" }, { x: 5 * YD, z: 0, turn: "down" }, { x: 0, z: 0, turn: null }], base: (a) => clamp(8.35 - a * 0.0168, 6.5, 8.3), score: (t) => 100 - (t - 6.72) * 48, cones: [[0, 0], [5 * YD, 0], [5 * YD, 5 * YD]] },
};
class Course extends Drill {
  private c; private go: number; private leg = 0; private u = 0; private lost = 0; private hit: { off: number } | null = null; private run = 0; private slow = 0; private legT: number[]; clean = 0;
  constructor(id: "shuttle" | "cone", man: Man, rand: () => number) {
    super(id, man, rand);
    this.c = COURSES[id]; this.go = 1.6 + rand() * 0.8;
    const l = this.c.legs.map((g, i) => Math.hypot(g.x - (i ? this.c.legs[i - 1].x : 0), g.z - (i ? this.c.legs[i - 1].z : 0))), all = l.reduce((a, b) => a + b, 0);
    this.legT = l.map((x) => (x / all) * this.c.base(man.attrs.agi));
  }
  private at(u = this.u) { const a = this.leg ? this.c.legs[this.leg - 1] : { x: 0, z: 0 }, b = this.c.legs[this.leg]; return { x: mix(a.x, b.x, u), z: mix(a.z, b.z, u), yaw: Math.atan2(b.z - a.z, b.x - a.x) }; }
  press(k: DKey) {
    const turn = this.c.legs[this.leg]?.turn;
    if (this.t < this.go || !turn || this.hit || this.slow > 0) return;
    const early = (1 - this.u) * this.legT[this.leg];
    if (k !== turn) { if (early < 0.45) { this.hit = { off: 9 }; this.say("Wrong way"); } return; }
    if (early < 0.5) { this.hit = { off: early }; this.say(early < 0.13 ? "Sharp" : early < 0.28 ? "Good" : "Early"); }
  }
  protected step(dt: number) {
    if (this.t < this.go) return;
    if (this.slow > 0) { this.slow -= dt; return; }
    this.u += dt / this.legT[this.leg];
    this.run += dt * 6;
    if (this.u < 1) return;
    if (this.leg === this.c.legs.length - 1) { const time = Math.round((this.t - this.go) * 100) / 100; this.end(time, `${time.toFixed(2)} seconds`, this.c.score(time)); return; }
    // How the cut went decides how long he stands there.
    const off = this.hit?.off ?? 5, cost = off < 0.13 ? 0 : off < 0.28 ? 0.07 : off < 1 ? 0.17 : 0.34;
    if (!this.hit) this.say("Late");
    if (off < 0.13) this.clean++;
    this.lost += cost; this.slow = 0.02 + cost; this.leg++; this.u = 0; this.hit = null;
  }
  show(): Shown {
    const on = this.t >= this.go, p = this.at(), turn = this.c.legs[this.leg]?.turn, near = turn && (1 - this.u) * this.legT[this.leg] < 0.62 && !this.hit && this.slow <= 0;
    return blank({ men: [me({ x: p.x, z: p.z, yaw: on ? p.yaw : 0, pose: on ? (this.slow > 0.03 ? "set" : "run") : "set", speed: on ? 6 : 0, run: this.run })], cones: this.c.cones, clock: on ? this.t - this.go : 0, prompt: on && near ? turn : null, targets: on && turn && this.slow <= 0 ? [{ key: turn, name: "", x: this.c.legs[this.leg].x, z: this.c.legs[this.leg].z, ring: clamp(1 - ((1 - this.u) * this.legT[this.leg]) / 0.62, 0, 1.2), state: near ? "lit" : "wait" }] : [], left: on ? `Cut ${Math.min(this.leg + 1, this.c.legs.length)} of ${this.c.legs.length - 1}` : "Set", camera: "front" });
  }
}

/** The routes, from where he stands: how far down the field, how far to the side, and what it is worth. */
const ROUTES: Array<{ key: DKey; name: string; from: [number, number]; to: [number, number]; worth: number; rating: AttrKey }> = [
  { key: "x", name: "Out", from: [3, -4], to: [11, -7.5], worth: 1, rating: "tas" }, { key: "a", name: "Dig", from: [4, 4], to: [14, -1], worth: 2, rating: "tam" }, { key: "b", name: "Corner", from: [6, 5], to: [24, 11], worth: 2, rating: "tam" }, { key: "y", name: "Post", from: [9, -7], to: [31, -2], worth: 3, rating: "tad" },
];
class Passing extends Drill {
  private n = 0; private on: number; private since = 0; private throwT = -1; private ball: { q: number; route: number } | null = null; private rest = 1.4; points = 0; private most = 0; hits = 0;
  constructor(man: Man, rand: () => number) { super("passing", man, rand); this.on = 0; this.next(); }
  private window() { return 1.35 - this.n * 0.045; }
  private next() { this.on = Math.floor(this.rand() * ROUTES.length); this.since = 0; this.ball = null; this.throwT = -1; }
  press(k: DKey) {
    if (this.rest > 0 || this.ball) return;
    const r = ROUTES[this.on], ring = this.since / this.window(), wrong = k !== r.key;
    if (!["a", "b", "x", "y"].includes(k) || (ring < 0.35 && !wrong)) return;
    const off = Math.abs(ring - 1) * this.window(), arm = clamp((this.man.attrs[r.rating] - 40) / 55, 0, 1);
    // His arm decides how much of a miss still gets there.
    const q = wrong ? 0 : clamp(1.12 - off * mix(3.3, 1.9, arm) - (1 - arm) * 0.16 * r.worth * 0.6, 0, 1);
    this.go(q, wrong ? "That was not him" : q > 0.88 ? "On the money" : q > 0.6 ? "Complete" : q > 0.38 ? "He had to work for it" : off > 0.3 && ring > 1 ? "Late" : "Off target");
  }
  private go(q: number, words: string) { this.ball = { q, route: this.on }; this.throwT = 0; this.most += ROUTES[this.on].worth; this.points += ROUTES[this.on].worth * (q > 0.38 ? q : 0); if (q > 0.38) this.hits++; this.say(words); }
  protected step(dt: number) {
    if (this.rest > 0) { this.rest -= dt; return; }
    this.since += dt;
    if (!this.ball && this.since > this.window() * 1.38) this.go(0, "Held it too long");
    if (this.ball && (this.throwT += dt) > 1.55) { this.n++; if (this.n >= 9) { this.end(this.hits, `${this.hits} of 9`, 12 + (this.points / Math.max(1, this.most)) * 88); return; } this.next(); this.rest = 0.45; }
  }
  show(): Shown {
    const men = [me({ yaw: 0, pose: "throw", u: this.ball ? this.throwT : -1 })], lit = this.rest <= 0;
    let ball: Shown["ball"] = null;
    const targets: Target[] = ROUTES.map((r, i) => {
      const mineNow = lit && i === this.on, u = mineNow ? clamp(this.since / this.window(), 0, 1.4) : 0, x = mix(r.from[0], r.to[0], Math.min(1.15, u * 0.92)), z = mix(r.from[1], r.to[1], ease(Math.min(1.1, u * 0.95)));
      men.push(me({ who: "mate", x, z, yaw: mineNow ? Math.atan2(r.to[1] - r.from[1], r.to[0] - r.from[0]) : Math.PI, pose: mineNow && u < 1.1 ? "run" : "stand", speed: 6.5, run: this.since * 6.5 }));
      if (mineNow && this.ball && this.throwT > 0.28) { const f = clamp((this.throwT - 0.28) / (0.5 + r.worth * 0.16), 0, 1), miss = (1 - this.ball.q) * 3.2; ball = { x: mix(0.5, x + (this.ball.q > 0.38 ? 0 : miss), f), y: mix(1.9, this.ball.q > 0.38 ? 1.4 : 0.2, f) + Math.sin(f * Math.PI) * (0.6 + r.worth), z: mix(-0.3, z + (this.ball.q > 0.38 ? 0 : miss * 0.7), f) }; }
      return { key: r.key, name: r.name, x, z, ring: mineNow && !this.ball ? this.since / this.window() : 0, state: mineNow ? (this.ball ? (this.ball.q > 0.38 ? "hit" : "miss") : "lit") : "wait" } as Target;
    });
    return blank({ men, ball, targets, prompt: lit && !this.ball ? ROUTES[this.on].key : null, left: `Throw ${Math.min(9, this.n + 1)} of 9, ${this.hits} caught`, camera: "back" });
  }
}

export const throwFor = (thp: number, power: number, height: number): number => Math.round((22 + thp * 0.55) * (0.62 + 0.38 * power) * (0.8 + 0.2 * height));
class LongBall extends Drill {
  best = 0; private n = 0; private load = -1; private power = -1; private aim = 0; private fly = -1; private far = 0;
  press(k: DKey) {
    if (k !== "a" || this.t < 0.7 || this.fly >= 0) return;
    if (this.power < 0) { this.load = 0; return; }
    const h = clamp(1 - Math.abs(this.height() - 0.62) / 0.5, 0, 1);
    this.far = throwFor(this.man.attrs.thp, this.power, h); this.best = Math.max(this.best, this.far); this.fly = 0;
    this.say(this.power > 0.93 && h > 0.85 ? "That is a rope to the moon" : h < 0.4 ? (this.height() > 0.62 ? "Straight up" : "Too flat") : this.power > 0.8 ? "Big throw" : "He has more than that");
  }
  release(k: DKey) { if (k === "a" && this.load >= 0) { const at = Math.min(1, this.load / 1.1); this.power = at > 0.97 ? 0.6 : clamp(1 - Math.abs(at - 0.89) / 0.6, 0.1, 1); this.load = -1; this.aim = this.t; } }
  private height() { return 0.5 - 0.5 * Math.cos((this.t - this.aim) * 3.6); }
  protected step(dt: number) {
    if (this.load >= 0) { this.load += dt; if (this.load > 1.6) this.release("a"); }
    if (this.fly >= 0 && (this.fly += dt) > 3.1) { this.fly = this.power = -1; if (++this.n >= 3) this.finish(); }
    if (this.t > 70 && !this.done) this.finish();
  }
  private finish() { this.end(this.best, `${this.best} yards`, 20 + (this.best - 40) * 2.3); }
  show(): Shown {
    const f = clamp((this.fly - 0.3) / 2.2, 0, 1), m = this.far * YD, aiming = this.power >= 0 && this.fly < 0;
    return blank({ men: [me({ pose: "throw", u: this.fly })], ball: this.fly > 0.3 ? { x: 0.5 + m * f, y: 1.9 + Math.sin(f * Math.PI) * m * 0.24 - 1.8 * f, z: -0.3 } : null, cones: Array.from({ length: 8 }, (_, i) => [(i + 1) * 10 * YD, 3] as [number, number]), meter: this.fly >= 0 ? null : aiming ? { at: this.height(), from: 0.5, to: 0.76, best: [0.57, 0.67], name: "Height" } : { at: this.load < 0 ? 0 : Math.min(1, this.load / 1.1), from: 0.8, to: 0.96, best: [0.86, 0.93], name: "Power" }, prompt: this.fly < 0 && this.t >= 0.7 ? "a" : null, left: this.best ? `Best ${this.best} yards` : `Ball ${this.n + 1} of 3`, camera: this.fly > 0.3 ? "side" : "back" });
  }
}

const COMES: Array<{ from: [number, number]; away: DKey; name: string }> = [{ from: [3, -6], away: "right", name: "left" }, { from: [3, 6], away: "left", name: "right" }, { from: [-6, 0], away: "up", name: "behind" }];
class Pocket extends Drill {
  private n = 0; private on = 0; private since = -0.9; private ok: number | null = null; kept = 0; private z = 0; private x = 0; private quick = 0;
  private time() { return Math.max(0.62, 1.5 - this.n * 0.075 + (this.man.attrs.awr - 60) * 0.004); }
  press(k: DKey) {
    if (this.since < 0.12 || this.ok !== null) return;
    if (k !== "left" && k !== "right" && k !== "up") return;
    this.ok = k === COMES[this.on].away ? this.since / this.time() : -1;
    if (this.ok >= 0) { this.kept++; this.quick += 1 - this.ok; this.say(this.ok < 0.5 ? "Felt it coming" : "Slid away"); } else this.say("Into it");
  }
  protected step(dt: number) {
    this.since += dt;
    const T = this.time(), c = COMES[this.on], u = this.ok !== null && this.ok >= 0 ? ease(((this.since / T) - this.ok) * 2.4) : 0;
    this.z = mix(this.z, u * (c.away === "right" ? 1.7 : c.away === "left" ? -1.7 : 0), 0.2); this.x = mix(this.x, u * (c.away === "up" ? 2 : 0), 0.2);
    if (this.since > T && this.ok === null) { this.ok = -1; this.say("Got him"); }
    if (this.since > T + 0.55) { if (++this.n >= 12) { this.end(this.kept, `${this.kept} of 12`, 10 + (this.kept / 12) * 72 + (this.quick / 12) * 30); return; } this.on = Math.floor(this.rand() * 3); this.since = -0.3 - this.rand() * 0.4; this.ok = null; }
  }
  show(): Shown {
    const c = COMES[this.on], u = clamp(this.since / this.time(), 0, 1.35), on = this.since > 0;
    return blank({ men: [me({ x: this.x, z: this.z, yaw: 0, pose: "set", speed: 0 }), ...COMES.map((k, i) => { const go = i === this.on && on; return me({ who: "pad", x: go ? mix(k.from[0], 0, u) : k.from[0], z: go ? mix(k.from[1], 0, u) : k.from[1], yaw: Math.atan2(-k.from[1], -k.from[0]), pose: go ? "run" : "stand", speed: 5, run: this.since * 5 }); })], prompt: on && this.ok === null ? c.away : null, left: `${Math.min(12, this.n + 1)} of 12, ${this.kept} away`, camera: "front" });
  }
}

class HotRead extends Drill {
  private n = 0; private open = 0; private since = -1; private got: boolean | null = null; right = 0; private quick = 0; private keys: DKey[] = ["x", "a", "b"];
  constructor(man: Man, rand: () => number) { super("hotread", man, rand); this.open = Math.floor(rand() * 3); }
  private time() { return Math.max(0.75, 2.1 - this.n * 0.12 + (this.man.attrs.awr - 60) * 0.008); }
  press(k: DKey) {
    if (this.since < 0.15 || this.got !== null || !this.keys.includes(k)) return;
    this.got = this.keys[this.open] === k;
    if (this.got) { this.right++; this.quick += clamp(1 - this.since / this.time(), 0, 1); this.say("That is the one"); } else this.say("Covered");
  }
  protected step(dt: number) {
    this.since += dt;
    if (this.got === null && this.since > this.time()) { this.got = false; this.say("Too slow"); }
    if (this.got !== null && (this.wait += dt) > 0.75) { this.wait = 0; if (++this.n >= 10) { this.end(this.right, `${this.right} of 10`, 8 + (this.right / 10) * 68 + (this.quick / 10) * 42); return; } this.open = Math.floor(this.rand() * 3); this.since = -0.45; this.got = null; }
  }
  private wait = 0;
  show(): Shown {
    const on = this.since > 0, spots: Array<[number, number]> = [[12, -6.5], [15, 0], [12, 6.5]], men = [me({ pose: "throw", u: this.got === null ? -1 : this.wait })], targets: Target[] = [];
    spots.forEach(([x, z], i) => {
      const free = i === this.open;
      men.push(me({ who: "mate", x, z, yaw: Math.PI, pose: "stand" }), me({ who: "pad", x: on ? (free ? x + 5.5 : x - 1) : x + 3.2, z: on && free ? z + 2 : z + 0.4, yaw: Math.PI, pose: "stand" }));
      targets.push({ key: this.keys[i], name: "", x, z, ring: on && this.got === null ? this.since / this.time() : 0, open: free, state: this.got !== null && free ? (this.got ? "hit" : "miss") : on ? "lit" : "wait" });
    });
    return blank({ men, targets, clock: on && this.got === null ? Math.max(0, this.time() - this.since) : null, left: `${Math.min(10, this.n + 1)} of 10, ${this.right} right`, camera: "back" });
  }
}

export function makeDrill(id: DrillId, man: Man, rand: () => number = Math.random): Drill {
  if (id === "forty" || id === "race") return new Dash(id, man, rand);
  if (id === "bench") return new Bench(man, rand);
  if (id === "jump") return new Jump(id, man, rand);
  if (id === "shuttle" || id === "cone") return new Course(id, man, rand);
  if (id === "passing") return new Passing(man, rand);
  if (id === "longball") return new LongBall(id, man, rand);
  if (id === "pocket") return new Pocket(id, man, rand);
  return new HotRead(man, rand);
}
/** A result said outright, with the words and the mark that go with it (God Mode). */
export const DRILL_RANGE: Record<DrillId, [number, number]> = { forty: [4.15, 6.4], race: [4.15, 6.4], bench: [0, 45], jump: [80, 150], shuttle: [3.6, 5.5], cone: [6.2, 9], passing: [0, 9], longball: [30, 90], pocket: [0, 12], hotread: [0, 10] };
export function resultOf(id: DrillId, v: number): DrillDone {
  const [lo, hi] = DRILL_RANGE[id], timed = id === "forty" || id === "race" || id === "shuttle" || id === "cone", value = timed ? Math.round(clamp(v, lo, hi) * 100) / 100 : Math.round(clamp(v, lo, hi));
  const [text, score] = id === "forty" || id === "race" ? [`${value.toFixed(2)} seconds`, fortyScore(value)] : id === "shuttle" || id === "cone" ? [`${value.toFixed(2)} seconds`, COURSES[id].score(value)]
    : id === "bench" ? [`${value} reps`, 24 + value * 2.9] : id === "jump" ? [`${Math.floor(value / 12)} feet ${value % 12}`, 18 + (value - 92) * 2.35] : id === "longball" ? [`${value} yards`, 20 + (value - 40) * 2.3]
    : [`${value} of ${hi}`, 12 + (value / hi) * 88];
  const s = Math.round(clamp(score as number, 1, 99));
  return { id, value, text: text as string, score: s, letter: letterOf(s) };
}
/** How a drill goes when he lets it run: what his ratings say, and a little luck. */
export function usual(id: DrillId, man: Man, rand: () => number): DrillDone {
  const a = man.attrs, luck = (rand() - 0.5) * 12;
  const done = (value: number, text: string, score: number): DrillDone => { const s = Math.round(clamp(score, 1, 99)); return { id, value, text, score: s, letter: letterOf(s) }; };
  if (id === "forty" || id === "race") { const t = Math.round(fortyFor(a.spd, 0.78 + luck * 0.01) * 100) / 100; return done(t, `${t.toFixed(2)} seconds`, fortyScore(t)); }
  if (id === "bench") { const n = Math.round(clamp(7 + (a.str - 45) * 0.28 + luck * 0.3, 3, 32)); return done(n, `${n} reps`, 24 + n * 2.9); }
  if (id === "jump") { const n = jumpFor(a, 0.7 + luck * 0.02); return done(n, `${Math.floor(n / 12)} feet ${n % 12}`, 18 + (n - 92) * 2.35); }
  if (id === "shuttle" || id === "cone") { const c = COURSES[id], t = Math.round((c.base(a.agi) + 0.3 - luck * 0.012) * 100) / 100; return done(t, `${t.toFixed(2)} seconds`, c.score(t)); }
  if (id === "longball") { const n = throwFor(a.thp, 0.78 + luck * 0.01, 0.8); return done(n, `${n} yards`, 20 + (n - 40) * 2.3); }
  if (id === "passing") { const s = 30 + ((a.tas + a.tam + a.tad) / 3 - 40) * 0.75 + luck; const n = Math.round(clamp(s / 11.5, 1, 9)); return done(n, `${n} of 9`, s); }
  const s = 34 + (a.awr - 40) * 0.7 + luck, most = id === "pocket" ? 12 : 10, n = Math.round(clamp((s / 100) * most, 1, most));
  return done(n, `${n} of ${most}`, s);
}
/** What an A in a drill leaves behind. Never past a limit that has to be earned. */
export function gifts(p: Player, list: DrillDone[]): Array<{ k: AttrKey; by: number }> {
  const out: Array<{ k: AttrKey; by: number }> = [];
  for (const d of list) if (d.score >= 85) for (const [k, by] of Object.entries(DRILLS[d.id].gift) as Array<[AttrKey, number]>) {
    const room = Math.max(0, 99 - p.attrs[k]), got = Math.min(by, room);
    if (got > 0) { p.attrs[k] += got; const had = out.find((x) => x.k === k); if (had) had.by += got; else out.push({ k, by: got }); }
  }
  return out;
}
