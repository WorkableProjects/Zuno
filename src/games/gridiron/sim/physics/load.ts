/** Loads the physics engine. Kept apart so nothing pulls in the 2 MB file until a game (or the proof page) asks for it. */
import type { JoltModule } from "./world";

let ready: Promise<JoltModule> | null = null;

export function loadJolt(locate?: () => string): Promise<JoltModule> {
  ready ??= import("jolt-physics/wasm").then((m) => m.default(locate ? ({ locateFile: locate } as never) : undefined) as Promise<JoltModule>);
  return ready;
}
