/**
 * Runs one play at the speed of real life with a person in it, and hands over every picture as it is made. It owns no clock of its
 * own: whoever calls `step` says how much time has gone by, so a test can play a whole game in a moment.
 */
import { RECORD_EVERY } from "../physics/stage";
import { DT, HZ } from "../physics/units";
import { frameSize, type PlayLogEvent, type PlayLogPlayer } from "../log/playlog";
import type { JoltModule } from "../physics/world";
import type { PadState } from "../control/pad";
import type { PlayInput } from "./football";
import { LiveFootball, LiveKick, type LiveCall, type LiveSetup, type LiveState } from "./manual";
import { settle } from "./result";
import { isKick, turnFrames, type Played } from "./run";

/** What has happened since the last time. */
export interface LiveBit {
  frames: Float32Array[];
  holders: number[];
  /** Timed from the first picture, like the film. */
  events: PlayLogEvent[];
  state?: LiveState;
  calls?: LiveCall[];
  /** When the ball will leave his hand, or -1: the arm has to start back before it does. */
  leaves: number;
  /** Seconds into the film when the ball was snapped, once it has been. */
  snap: number;
  plan?: PlayInput["plan"];
  def?: PlayInput["def"];
}
export interface LiveStart { hz: number; players: PlayLogPlayer[]; bit: LiveBit }

/** Seconds everybody needs to fall into his stance: nobody sees those. */
const SETTLED = 0.5;
/** Pictures kept from before the snap once the play is over. */
const BEFORE = 1.6;

export class LivePlay {
  private f: InstanceType<typeof LiveFootball> | InstanceType<typeof LiveKick>;
  private owed = 0;
  private sent = 0;
  private told = 0;
  private from: number;
  private was = "";
  private changed = 0;
  private snapAt = -1;
  over = false;

  constructor(J: JoltModule, private inp: PlayInput, private turn: boolean, setup: LiveSetup) {
    this.f = new (isKick(inp) ? LiveKick : LiveFootball)(J, inp);
    while (this.f.t < SETTLED - DT / 2) this.f.tick();
    this.from = this.sent = Math.round((SETTLED * HZ) / RECORD_EVERY);
    this.f.setup(setup);
  }
  start(): LiveStart {
    // One picture to begin with: where everybody lines up.
    while (this.f.recorded() < this.sent + 2) this.f.tick();
    return { hz: HZ / RECORD_EVERY, players: this.f.men(), bit: this.bit() };
  }
  pad(s: PadState) { this.f.pad(s); }
  /** Moves on by `dt` seconds of real time. A device that cannot keep up plays slower instead of skipping. */
  step(dt: number): LiveBit | null {
    this.owed = Math.min(this.owed + dt, 0.09);
    let ticked = false;
    while (this.owed >= DT && !this.over) {
      this.owed -= DT;
      this.f.tick();
      ticked = true;
      const { f } = this;
      if (this.snapAt < 0 && f.since >= 0) this.snapAt = f.t;
      const tail = f.facts.end === "touchdown" || f.facts.sack >= 11 ? 3 : 1.7;
      if ((f.whistleAt >= 0 && f.t > f.whistleAt + tail) || f.worst.bad > 0) this.over = true;
    }
    return ticked ? this.bit() : null;
  }
  private bit(): LiveBit {
    const { f } = this, n = f.recorded(), size = frameSize(f.players.length), t0 = (this.from * RECORD_EVERY) / HZ;
    const { frames, holders } = f.since0(this.sent);
    this.sent = n;
    if (this.turn) for (const x of frames) turnFrames(x, size, 1);
    const events = f.events.slice(this.told).map((e) => ({ ...e, t: Math.max(0, e.t - t0) }));
    this.told = f.events.length;
    const now = JSON.stringify(f.state), fresh = now !== this.was;
    this.was = now;
    const out: LiveBit = { frames, holders, events, leaves: f.leaves < 0 ? -1 : f.leaves - t0, snap: this.snapAt < 0 ? -1 : this.snapAt - t0 };
    if (fresh) out.state = JSON.parse(now) as LiveState;
    if (f.calls.length) out.calls = f.calls.splice(0);
    if (f.state.changed !== this.changed) { this.changed = f.state.changed; out.plan = structuredClone(this.f.inp.plan); out.def = structuredClone(this.f.inp.def); }
    return out;
  }
  /** The film of it and what it comes to, exactly as any other play hands them over. `cut` is how much of the wait was left out. */
  done(): Played & { cut: number } {
    const { f } = this, hz = HZ / RECORD_EVERY, first = Math.max(this.from, Math.floor((f.pre - BEFORE) * hz));
    const log = f.film(first), t0 = first / hz;
    if (f.worst.bad > 0 && f.whistleAt < 0) f.facts.end = "dead";
    if (this.turn) turnFrames(log.data, frameSize(log.players.length), log.frames);
    const snap = f.pre - t0;
    return { log, snap, result: settle(f.facts, this.inp, log, snap), cut: t0 - this.from / hz };
  }
  destroy() { this.f.destroy(); }
}
