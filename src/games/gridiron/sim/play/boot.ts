/**
 * A kick by hand: where it is aimed, where the foot meets the ball, how the ball turns, and the meter that decides how well it is
 * struck. Pure: thumbs in, a kick out. The leg, the wind and the bodies are somebody else's business.
 */
import { clamp, sin } from "../math";
import type { PadEvent } from "../control/pad";
import type { Spin } from "../plan/special";

export type KickStyle = "multi" | "classic";
export type BootUse = "punt" | "kickoff" | "onside" | "fg" | "pat";
/** An onside kick has to be one of these: a high hop, along the ground, over their heads, or one that turns back. */
export const HOPS = [["hop", "High hop"], ["roll", "Along the ground"], ["pop", "Over their heads"], ["turn", "Comes back"]] as const;
export type Hop = (typeof HOPS)[number][0];
const SPINS: Record<"punt" | "kickoff" | "place", ReadonlyArray<readonly [Spin, string]>> = {
  punt: [["spiral", "Spiral"], ["back", "Backspin"], ["roll", "End over end"], ["knuckle", "Knuckleball"]],
  kickoff: [["roll", "End over end"], ["back", "Backspin"], ["knuckle", "Knuckleball"], ["spiral", "Spiral"]],
  place: [["back", "End over end"], ["knuckle", "Knuckleball"]],
};
/** Ready-made kicks, a press apart: name, aim, share of his reach, loft, spin. */
const READY: Record<"punt" | "kickoff", ReadonlyArray<{ name: string; aim?: number; far?: number; at?: number; loft: number; spin: Spin }>> = {
  punt: [{ name: "Deep", aim: 0, far: 0.94, loft: 48, spin: "spiral" }, { name: "Left corner", aim: -0.98, at: 96, loft: 50, spin: "spiral" }, { name: "Right corner", aim: 0.98, at: 96, loft: 50, spin: "spiral" }, { name: "Pin them, backspin", aim: 0, at: 91, loft: 58, spin: "back" }, { name: "Sky", aim: 0, far: 0.72, loft: 64, spin: "spiral" }, { name: "Low and running", aim: 0.3, far: 0.82, loft: 30, spin: "roll" }],
  kickoff: [{ name: "Deep", aim: 0, far: 1, loft: 45, spin: "roll" }, { name: "Left corner", aim: -0.86, at: 97, loft: 46, spin: "back" }, { name: "Right corner", aim: 0.86, at: 97, loft: 46, spin: "back" }, { name: "Sky", aim: 0.2, at: 90, loft: 62, spin: "roll" }, { name: "Squib", aim: 0.25, far: 0.58, loft: 19, spin: "roll" }, { name: "Pooch", aim: -0.5, at: 76, loft: 58, spin: "back" }],
};
export interface BootState {
  use: BootUse;
  /** Left to right, -1 to 1: a sideline on a kick downfield, about twelve degrees on a place kick. */
  aim: number;
  /** Yards from the ball to where it should come down; on a place kick, to the posts. */
  far: number;
  loft: number;
  /** Struck off centre: -1 pulls it left, 1 right. */
  curve: number;
  spin: Spin;
  hop: Hop;
  /** A punter who runs before he kicks. */
  run: -1 | 0 | 1;
  /** What the kind of ball is called, and the ready-made kick it came from. */
  ball: string;
  ready: string;
  /** Two meters, one for accuracy and one for power, or the old single bar for both. */
  style: KickStyle;
  /** Two meters: where the arrow is, -1 to 1, and how far to either side of the middle is green. */
  sway: number;
  green: number;
  phase: "aim" | "power" | "touch" | "gone";
  /** The meter: how full, how full it has to be to get there, and once stopped, how far off the sweet spot he hit it (-1.5 to 1.5). */
  power: number;
  need: number;
  needle: number;
  touch: number;
  said: string;
}
export const SWEET = 0.13, OVER = 0.96;
export class Boot {
  readonly s: BootState;
  private n = 0;
  private stale = 0;
  private clock = 0;
  private held = false;
  constructor(use: BootUse, private readonly o: { /** Yards he can kick it. */ reach: number; /** Yards from the ball to the goal line. */ goal: number; /** 0 to 1. */ acc: number; /** To the posts. */ posts?: number; /** Share of his leg a place kick at this loft needs. */ needAt?: (loft: number) => number; icy?: number; style?: KickStyle }) {
    const place = use === "fg" || use === "pat", first = place || use === "onside" ? null : READY[use as "punt" | "kickoff"][0];
    this.s = { use, aim: 0, far: place ? o.posts ?? 30 : use === "onside" ? 12 : 0, loft: place ? 38 : 45, curve: 0, spin: place ? "back" : "roll", hop: "hop", run: 0, ball: "", ready: "", style: o.style ?? "multi", sway: 0, green: 0.11 + 0.13 * o.acc, phase: "aim", power: 0, need: 1, needle: 0, touch: 0, said: "" };
    if (first) this.take(0);
    this.settle();
  }
  private get place() { return this.s.use === "fg" || this.s.use === "pat"; }
  private get kinds() { return SPINS[this.place ? "place" : this.s.use === "punt" ? "punt" : "kickoff"]; }
  /** Past the end line there is nothing to aim at, and nothing past his leg either. */
  private get most() { return Math.min(this.o.reach, this.o.goal + 9); }
  private take(n: number) {
    const list = READY[this.s.use as "punt" | "kickoff"], x = list[(this.n = (n + list.length) % list.length)], s = this.s;
    s.aim = x.aim ?? 0; s.loft = x.loft; s.spin = x.spin; s.curve = 0; s.ready = x.name;
    // "At the 96" means four yards from their goal line, or as near to it as his leg goes.
    s.far = clamp(x.at !== undefined ? this.o.goal - (100 - x.at) : x.far! * this.o.reach, 10, this.most);
    if (s.use === "punt" && x.at === undefined) s.far = Math.min(s.far, Math.max(18, this.o.goal - 8));
  }
  private settle() {
    const s = this.s;
    s.ball = s.use === "onside" ? HOPS.find((h) => h[0] === s.hop)![1] : this.kinds.find((k) => k[0] === s.spin)?.[1] ?? "";
    s.need = this.place ? clamp(this.o.needAt?.(s.loft) ?? 0.8, 0.05, 1.2) : s.use === "onside" ? 0.6 : clamp(s.far / this.o.reach, 0.05, 1);
  }
  /** Buttons. True when it was one of his. */
  press(e: PadEvent): boolean {
    const s = this.s;
    if (s.phase === "gone") return false;
    // Two meters: press in the green, keep it down while the power fills, and let go. A quick tap leaves it filling until the next one.
    if (s.style === "multi" && e.k === "up" && e.b === "cross" && s.phase === "power" && this.held) {
      this.held = false;
      if (e.held >= 0.2) this.strike(s.touch);
      return true;
    }
    if (e.k !== "down") return false;
    if (s.style === "multi" && e.b === "cross") {
      if (s.phase === "aim") { const off = Math.abs(s.sway); s.touch = Math.sign(s.sway) * (off <= s.green ? (0.2 * off) / s.green : 0.24 + (1.36 * (off - s.green)) / (1 - s.green)); s.phase = "power"; s.power = 0; this.held = true; }
      else this.strike(s.touch);
      return true;
    }
    if (e.b === "cross") {
      if (s.phase === "aim") { s.phase = "power"; s.power = s.needle = 0; }
      else if (s.phase === "power") { if (s.power > 0.08) { s.phase = "touch"; s.needle = s.power; } }
      else this.strike((s.needle - SWEET) / 0.14);
      return true;
    }
    if (e.b === "circle" && s.phase !== "aim") { s.phase = "aim"; s.power = s.needle = 0; return true; }
    if (s.phase !== "aim") return false;
    if (e.b === "l1" || e.b === "r1") {
      const by = e.b === "l1" ? -1 : 1;
      if (s.use === "onside") s.hop = HOPS[(HOPS.findIndex((h) => h[0] === s.hop) + by + HOPS.length) % HOPS.length][0];
      else s.spin = this.kinds[(this.kinds.findIndex((k) => k[0] === s.spin) + by + this.kinds.length) % this.kinds.length][0];
    } else if (e.b === "triangle" && !this.place && s.use !== "onside") this.take(this.n + 1);
    else if (e.b === "square") { if (s.use === "punt") s.run = s.run === 0 ? 1 : s.run === 1 ? -1 : 0; else { s.aim = 0; s.curve = 0; } }
    else if (e.b === "left" || e.b === "right") s.aim = clamp(s.aim + (e.b === "left" ? -0.02 : 0.02), -1.1, 1.1);
    else if (e.b === "up" || e.b === "down") { const by = e.b === "up" ? 1 : -1; if (this.place) s.loft = clamp(s.loft + by, 26, 56); else s.far = clamp(s.far + by, 8, this.most); }
    else return false;
    this.settle();
    return true;
  }
  /** Sticks and time. `slow` is the fine aim; `ls` and `rs` have up and right positive. */
  tick(dt: number, ls: { x: number; y: number }, rs: { x: number; y: number }, slow: boolean) {
    const s = this.s, k = dt * (slow ? 0.25 : 1), quick = 1 + 0.28 * (this.o.icy ?? 0);
    if (s.style === "multi") {
      // The arrow never stands still: side to side, slower for a man with a steady leg.
      if (s.phase === "aim") { this.clock += (dt * quick) / (1.5 + 0.75 * this.o.acc); s.sway = sin(this.clock * Math.PI * 2); }
      else if (s.phase === "power") { s.power = Math.min(1, s.power + (dt * quick) / (0.95 + 0.3 * this.o.acc)); if (s.power >= 1 && (this.stale += dt) > 0.3) this.strike(s.touch); return; }
    }
    if (s.phase === "aim") {
      s.aim = clamp(s.aim + ls.x * Math.abs(ls.x) * k * (this.place ? 0.85 : 1.1), -1.1, 1.1);
      if (this.place) s.loft = clamp(s.loft + ls.y * k * 16, 26, 56); else if (s.use !== "onside") s.far = clamp(s.far + ls.y * Math.abs(ls.y) * k * 34, 8, this.most);
      s.curve = clamp(s.curve + rs.x * k * 1.4, -1, 1);
      // Under the ball sends it up; on top of it keeps it down.
      if (!this.place) s.loft = clamp(s.loft - rs.y * k * 26, 19, 66); else s.loft = clamp(s.loft - rs.y * k * 16, 26, 56);
      if (Math.abs(ls.x) + Math.abs(ls.y) + Math.abs(rs.x) + Math.abs(rs.y) > 0.4) s.ready = "";
      this.settle();
    } else if (s.phase === "power") {
      // A steady man has a steady meter. When it matters it runs away from everybody a little.
      s.power += (dt / (1.02 + 0.34 * this.o.acc)) * (1 + 0.28 * (this.o.icy ?? 0));
      if (s.power >= 1) { s.power = 1; this.stale += dt; if (this.stale > 0.12) { s.phase = "touch"; s.needle = 1; } }
    } else if (s.phase === "touch") {
      s.needle -= (dt / (0.86 + 0.3 * this.o.acc)) * (1 + 0.28 * (this.o.icy ?? 0));
      if (s.needle <= -0.06) this.strike(-1.35);
    }
  }
  private strike(miss: number) {
    const s = this.s, over = Math.max(0, s.power - OVER) / (1 - OVER);
    s.phase = "gone";
    // As hard as he possibly can is harder to hit clean.
    s.touch = clamp(miss * (1 + 0.5 * over), -1.6, 1.6);
    s.said = Math.abs(s.touch) < 0.22 ? "Pure" : Math.abs(s.touch) < 0.6 ? "Good contact" : s.touch > 0 ? "Pushed it" : "Pulled it";
  }
  /** Time is up: he kicks it as he has done it a thousand times. */
  itself(noise: () => number) { if (this.s.phase === "gone") return; this.s.power = clamp(this.s.need, 0.2, 1); this.strike(noise() * (1.1 - 0.7 * this.o.acc)); }
}
/** Share of the mark a full-blooded or timid swing reaches, and how far off line it starts, in metres aside for every metre on. */
export const swung = (s: BootState): { share: number; off: number; bend: number } => ({ share: s.power / Math.max(0.05, s.need), off: s.touch * 0.062, bend: clamp(s.curve + s.touch * 0.3, -1.25, 1.25) });
