/** Works out a whole play off the main thread, so the screen never waits for the physics. */
import wasm from "jolt-physics/jolt-physics.wasm.wasm?url";
import { fingerprint, type PlayLog } from "./log/playlog";
import { loadJolt } from "./physics/load";
import { buildScene, SCENES, type SceneInfo } from "./physics/scenes";

export interface SimRequest {
  id: number;
  scene: SceneInfo["id"];
  seed: number;
}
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

async function work(e: MessageEvent<SimRequest>) {
  const { id, scene, seed } = e.data;
  const J = await loadJolt(() => wasm);
  const start = performance.now();
  const stage = buildScene(J, scene, seed);
  const log = stage.run(SCENES.find((s) => s.id === scene)!.seconds);
  stage.destroy();
  const totalMs = performance.now() - start;
  const reply: SimReply = { id, log, print: fingerprint(log), stepMs: stage.stepMs, totalMs };
  post(reply, [log.data.buffer, log.holder.buffer]);
}

self.onmessage = (e: MessageEvent<SimRequest>) => {
  work(e).catch((err: unknown) => post({ id: e.data.id, error: String(err) } satisfies SimFailure, []));
};
