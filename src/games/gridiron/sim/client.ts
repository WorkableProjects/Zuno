/** Asks the worker for plays. One worker per game; answers come back in order, and a game that ends lets go of it. */
import type { PlayInput } from "./play/football";
import type { Played } from "./play/run";
import type { PadState } from "./control/pad";
import type { LiveBit, LiveStart } from "./play/live";
import type { LiveSetup } from "./play/manual";
import type { LiveOrder, LiveReply, LiveRequest, PlayReply, PlayRequest, SimFailure } from "./worker";

/** A play somebody is in. `over` settles when it ends: null when it was called off. */
export interface LiveLine {
  begun: LiveStart;
  go(): void;
  hold(): void;
  stop(): void;
  pad(s: PadState): void;
  /** Called with everything new, as it comes. */
  hear: (b: LiveBit) => void;
  over: Promise<(Played & { cut: number }) | null>;
}

export class PlayRoom {
  private worker: Worker | null = null;
  private next = 1;
  private waiting = new Map<number, { ok: (p: Played) => void; no: (e: Error) => void; timer: number }>();
  /** Milliseconds the last few plays took, newest last. */
  readonly times: number[] = [];
  broken = false;

  private onLive: ((m: LiveReply | SimFailure | null) => void) | null = null;

  private start(): Worker {
    if (this.worker) return this.worker;
    const w = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<PlayReply | SimFailure | LiveReply>) => {
      if (this.liveId === e.data.id) return this.onLive?.(e.data as LiveReply | SimFailure);
      if ("begun" in e.data || "bit" in e.data || "over" in e.data) return;
      const one = this.waiting.get(e.data.id);
      if (!one) return;
      this.waiting.delete(e.data.id);
      window.clearTimeout(one.timer);
      if ("error" in e.data) one.no(new Error(e.data.error));
      else {
        this.times.push(e.data.ms);
        if (this.times.length > 12) this.times.shift();
        one.ok(e.data.played);
      }
    };
    w.onerror = () => this.fail(new Error("The simulation could not start in this browser."));
    this.worker = w;
    return w;
  }
  private fail(why: Error) {
    this.broken = true;
    if (import.meta.env?.DEV) console.warn("Simulation stopped:", why.message);
    this.drop(why);
  }
  private drop(why: Error) {
    this.onLive?.(null);
    for (const one of this.waiting.values()) {
      window.clearTimeout(one.timer);
      one.no(why);
    }
    this.waiting.clear();
    this.worker?.terminate();
    this.worker = null;
  }

  /** `turn` when the offense goes toward the left end zone, so the film comes back in field coordinates. */
  play(inp: PlayInput, turn: boolean): Promise<Played> {
    if (this.broken || typeof Worker === "undefined") return Promise.reject(new Error("No simulation in this browser."));
    return new Promise((ok, no) => {
      const id = this.next++;
      // A phone may need a while. Past this, something is wrong and the quick model takes over.
      const timer = window.setTimeout(() => this.fail(new Error("The play took too long to work out.")), 45_000);
      this.waiting.set(id, { ok, no, timer });
      try {
        this.start().postMessage({ id, play: inp, turn } satisfies PlayRequest);
      } catch (e) {
        this.fail(e as Error);
      }
    });
  }
  private liveId = 0;
  /** A play with a person in it. Settles once everybody is lined up. */
  live(inp: PlayInput, turn: boolean, setup: LiveSetup): Promise<LiveLine> {
    if (this.broken || typeof Worker === "undefined") return Promise.reject(new Error("No simulation in this browser."));
    return new Promise((ok, no) => {
      const id = this.next++;
      this.liveId = id;
      let end: (p: (Played & { cut: number }) | null) => void = () => undefined;
      const over = new Promise<(Played & { cut: number }) | null>((r) => (end = r));
      const send = (m: LiveOrder | LiveRequest) => this.worker?.postMessage(m);
      let line: LiveLine | null = null;
      const close = (p: (Played & { cut: number }) | null) => { if (this.liveId === id) { this.liveId = 0; this.onLive = null; } end(p); if (!line) no(new Error("The play was called off.")); };
      this.onLive = (m) => {
        if (!m || "error" in m) return close(null);
        if ("over" in m) return close(m.over);
        if ("bit" in m) return line?.hear(m.bit);
        line = { begun: m.begun, go: () => send({ id, order: "go" }), hold: () => send({ id, order: "hold" }), stop: () => { send({ id, order: "stop" }); close(null); }, pad: (s) => send({ id, pad: s }), hear: () => undefined, over };
        ok(line);
      };
      try { this.start().postMessage({ id, live: inp, turn, setup } satisfies LiveRequest); } catch (e) { this.onLive = null; this.liveId = 0; no(e as Error); }
    });
  }
  /** Start loading the engine before the first snap needs it. */
  warm() {
    if (!this.broken && typeof Worker !== "undefined") this.start();
  }
  /** Forgets every play still being worked out, so the next one asked for is the next one done. */
  reset() {
    if (!this.waiting.size) return;
    this.drop(new Error("The game moved on."));
    this.warm();
  }
  /** Lets the worker go. Asking for another play starts a new one. */
  close() {
    this.drop(new Error("The game is over."));
  }
}
