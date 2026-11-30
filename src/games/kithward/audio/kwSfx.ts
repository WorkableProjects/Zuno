import type { KwSave } from "../state/save";

/** Synthesised SFX (WebAudio), no files. Filled out in step 12. */
export type KwSound = "move" | "hit" | "hitStrong" | "hitWeak" | "heal" | "faint" | "trust" | "miss" | "accord" | "win" | "read" | "step" | "bump" | "confirm" | "item" | "warp";
export function sfx(_s: KwSound, _save?: KwSave): void {}
