/**
 * Two rules that keep three.js from working out a material's program again while a game runs. One material must not dress both a body with
 * bones and a stiff piece: every change from one to the other starts over. And a clear surface with two sides is drawn in one pass
 * (`forceSinglePass`), because two passes turn it over, and that starts it over twice for every one of them in every picture.
 */
import * as THREE from "three";

const twins = new WeakMap<THREE.Material, THREE.Material>();
/** The same material, for pieces without bones. */
export function rigid<T extends THREE.Material>(m: T): T {
  let t = twins.get(m) as T | undefined;
  if (!t) { t = m.clone() as T; t.onBeforeCompile = m.onBeforeCompile; t.customProgramCacheKey = m.customProgramCacheKey; twins.set(m, t); }
  return t;
}
