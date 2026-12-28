/**
 * Loads the physics engine. Kept apart so nothing pulls in the 2 MB file until a game (or the proof page) asks for it.
 *
 * There are two builds of the same engine: ours does four sums at a time (SIMD) and is more than twice as fast, the published one
 * is for the few browsers that cannot. Both give the same play, to the last bit.
 */
import type { JoltModule } from "./world";

/** The smallest program that adds four numbers at once. A browser that will not have it gets the slower engine. */
const FOUR = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);
export const fourAtATime = () => { try { return WebAssembly.validate(FOUR); } catch { return false; } };

let ready: Promise<JoltModule> | null = null;

/** `locate` says where the engine's file is, for the fast build (true) or the published one. */
export function loadJolt(locate?: (fast: boolean) => string): Promise<JoltModule> {
  return (ready ??= loadBuild(fourAtATime(), locate));
}
export async function loadBuild(fast: boolean, locate?: (fast: boolean) => string): Promise<JoltModule> {
  const m = fast ? await import("../../../../vendor/jolt/jolt-physics.wasm.js") : await import("jolt-physics/wasm");
  return (m.default as (o?: never) => Promise<JoltModule>)(locate ? ({ locateFile: () => locate(fast) } as never) : undefined);
}
