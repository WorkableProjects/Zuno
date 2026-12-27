/** Works out a whole play off the main thread, so the screen never waits for the physics. */
import plain from "jolt-physics/jolt-physics.wasm.wasm?url";
import simd from "../../../vendor/jolt/jolt-physics.wasm.wasm?url";
import { fingerprint, type PlayLog } from "./log/playlog";
import { loadJolt } from "./physics/load";
import type { PlayInput } from "./play/football";
import { runPlay, turnLog, type Played } from "./play/run";
import { LivePlay, type LiveBit, type LiveStart } from "./play/live";
import type { LiveSetup } from "./play/manual";
import type { PadState } from "./control/pad";
import { buildScene, SCENES, type SceneInfo } from "./physics/scenes";

const where = (fast: boolean) => (fast ? simd : plain);

export interface SimRequest {
  id: number;
  scene: SceneInfo["id"];
  seed: number;
}
/** A real snap. `turn` when the offense is going toward x = 0. */
export interface PlayRequest {
  id: number;
  play: PlayInput;
  turn: boolean;
}
export interface PlayReply {
  id: number;
  played: Played;
  ms: number;
}
/** A play with a person in it. It waits, everybody set, until it is told to go. */
export interface LiveRequest { id: number; live: PlayInput; turn: boolean; setup: LiveSetup }
export type LiveOrder = { id: number; order: "go" | "hold" | "stop" } | { id: number; pad: PadState };
export type LiveReply = { id: number; begun: LiveStart } | { id: number; bit: LiveBit } | { id: number; over: Played & { cut: number } };
export interface SimReply {
  id: number;
  log: PlayLog;
  print: string;
  /** Average cost of one 1/120 s step, and of the whole play, in ms. */
  stepMs: number;
  totalMs: number;
}

export interface SimFailure {
  id: number;
  error: string;
}

const post = (self as unknown as { postMessage(m: unknown, t: Transferable[]): void }).postMessage.bind(self);

let live: { id: number; play: LivePlay; timer: number; last: number } | null = null;
const drop = () => { if (!live) return; clearInterval(live.timer); live.play.destroy(); live = null; };
const buffers = (b: LiveBit) => b.frames.map((f) => f.buffer);
function beat() {
  if (!live) return;
  const now = performance.now(), dt = (now - live.last) / 1000;
  live.last = now;
  const { id, play } = live;
  let bit: LiveBit | null;
  try { bit = play.step(dt); } catch (err) { drop(); post({ id, error: String(err) } satisfies SimFailure, []); return; }
  if (bit) post({ id, bit } satisfies LiveReply, buffers(bit));
  if (!play.over) return;
  const over = play.done();
  drop();
  post({ id, over } satisfies LiveReply, [over.log.data.buffer, over.log.holder.buffer]);
}
function order(o: LiveOrder) {
  if (!live || live.id !== o.id) return;
  if ("pad" in o) return live.play.pad(o.pad);
  clearInterval(live.timer);
  live.timer = 0;
  if (o.order === "stop") return drop();
  if (o.order === "go") { live.last = performance.now(); live.timer = setInterval(beat, 5) as unknown as number; }
}

async function work(e: MessageEvent<SimRequest | PlayRequest | LiveRequest>) {
  if ("live" in e.data) {
    const engine = await loadJolt(where);
    drop();
    const play = new LivePlay(engine, e.data.live, e.data.turn, e.data.setup);
    live = { id: e.data.id, play, timer: 0, last: 0 };
    const begun = play.start();
    post({ id: e.data.id, begun } satisfies LiveReply, buffers(begun.bit));
    return;
  }
  if ("play" in e.data) {
    const engine = await loadJolt(where);
    const t = performance.now();
    const played = runPlay(engine, e.data.play);
    if (e.data.turn) turnLog(played.log);
    post({ id: e.data.id, played, ms: performance.now() - t } satisfies PlayReply, [played.log.data.buffer, played.log.holder.buffer]);
    return;
  }
  const { id, scene, seed } = e.data;
  const J = await loadJolt(where);
  const start = performance.now();
  const stage = buildScene(J, scene, seed);
  const log = stage.run(SCENES.find((s) => s.id === scene)!.seconds);
  stage.destroy();
  const totalMs = performance.now() - start;
  const reply: SimReply = { id, log, print: fingerprint(log), stepMs: stage.stepMs, totalMs };
  post(reply, [log.data.buffer, log.holder.buffer]);
}

self.onmessage = (e: MessageEvent<SimRequest | PlayRequest | LiveRequest | LiveOrder>) => {
  const d = e.data;
  if ("order" in d || "pad" in d) {
    try { order(d); } catch (err) { drop(); post({ id: d.id, error: String(err) } satisfies SimFailure, []); }
    return;
  }
  work(e as MessageEvent<SimRequest | PlayRequest | LiveRequest>).catch((err: unknown) => post({ id: e.data.id, error: String(err) } satisfies SimFailure, []));
};
