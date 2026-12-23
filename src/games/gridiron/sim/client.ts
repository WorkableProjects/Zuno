/** Asks the worker for plays. One worker per game; answers come back in order, and a game that ends lets go of it. */
import type { PlayInput } from "./play/football";
import type { Played } from "./play/run";
import type { PlayReply, PlayRequest, SimFailure } from "./worker";

export class PlayRoom {
  private worker: Worker | null = null;
  private next = 1;
  private waiting = new Map<number, { ok: (p: Played) => void; no: (e: Error) => void; timer: number }>();
  /** Milliseconds the last few plays took, newest last. */
  readonly times: number[] = [];
  broken = false;

  private start(): Worker {
    if (this.worker) return this.worker;
    const w = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<PlayReply | SimFailure>) => {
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
