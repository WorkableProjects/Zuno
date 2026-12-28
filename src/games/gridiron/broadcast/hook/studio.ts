/**
 * One 3D picture for everything a broadcast shows besides the field: the opening, five men on the mark, the ratings, the map.
 * Each of them used to make its own, and a computer that needs seconds to get a new one going missed the graphic it was for. This one
 * is made once a game, before the show starts, and handed from one to the next.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { canDraw3D } from "../../field3d/canDraw";
import { loadModels } from "../../field3d/film";
import type { PlayerView } from "../../field3d/playerView";
import type { Actor } from "./StarStage";

interface Studio { r: THREE.WebGLRenderer; canvas: HTMLCanvasElement; room: THREE.WebGLRenderTarget; lost: boolean; /** Kept on so that what was worked out for him is not thrown away. */ keep?: PlayerView }
let made: Studio | null = null, taken = false;

function make(): Studio | null {
  if (made && !made.lost) return made;
  try {
    const canvas = document.createElement("canvas"), r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    r.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.12;
    const pm = new THREE.PMREMGenerator(r), room = pm.fromScene(new RoomEnvironment(), 0.04);
    pm.dispose();
    const s: Studio = { r, canvas, room, lost: false };
    canvas.addEventListener("webglcontextlost", () => { s.lost = true; if (made === s) made = null; });
    return (made = s);
  } catch { return null; }
}
export interface Loan extends Studio { back: () => void }
/** Puts the picture into `host`. Null when this device cannot draw it. */
export function borrow(host: HTMLElement): Loan | null {
  // Two at once is rare (one board fading while the next comes): the second gets one of its own.
  const spare = taken ? made : null;
  if (taken) made = null;
  const s = make();
  if (!s) { made = spare; return null; }
  const own = !!spare;
  if (own) made = spare; else taken = true;
  s.canvas.style.cssText = "display:block;width:100%;height:100%";
  s.r.toneMappingExposure = 1.12;
  host.appendChild(s.canvas);
  let over = false;
  return { ...s, back: () => {
    if (over) return;
    over = true;
    s.r.setAnimationLoop(null);
    s.canvas.remove();
    if (own) { s.room.dispose(); s.r.dispose(); s.r.forceContextLoss(); } else taken = false;
  } };
}
/**
 * The light every one of these pictures is taken in. It is the same for all of them down to the number of lamps and the haze, because
 * a different set of lights would have the graphics card work every material out again.
 */
export function lights(scene: THREE.Scene, room: THREE.WebGLRenderTarget) {
  const key = new THREE.DirectionalLight("#FFF1DC", 2.6), left = new THREE.DirectionalLight("#fff", 4.6), right = new THREE.DirectionalLight("#fff", 4.6), spill = new THREE.PointLight("#fff", 0, 11, 1.6);
  scene.environment = room.texture;
  scene.environmentIntensity = 0.32;
  scene.fog = new THREE.Fog("#000", 900, 1000);
  key.position.set(4, 3.4, 1.6); left.position.set(-3, 2.2, -4); right.position.set(-3, 2.2, 4); spill.position.set(-2.2, 2.4, 0);
  scene.add(new THREE.HemisphereLight("#DCE8FF", "#20242A", 0.55), key, left, right, spill);
  return { left, right, spill };
}
const rest = () => new Promise<void>((go) => window.setTimeout(go, 0));
/** Gets everything ready that would otherwise be got ready on air. Always settles, also when nothing can be drawn. */
export async function warmUp(actors: readonly Actor[], dress: (model: THREE.Object3D, a: Actor) => PlayerView): Promise<boolean> {
  if (!canDraw3D()) return false;
  const s = make();
  if (!s) return false;
  const views: PlayerView[] = [];
  try {
    const [model, ball] = await loadModels(), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1.78, 0.1, 40);
    lights(scene, s.room);
    cam.position.set(6, 1.4, 0); cam.lookAt(0, 1, 0);
    scene.add(ball.clone());
    for (const [i, a] of actors.entries()) {
      const v = dress(model, a);
      views.push(v); scene.add(v.group);
      // The first two decide what has to be worked out; the others only bring their pictures.
      if (i === 1) await s.r.compileAsync(scene, cam);
      await rest();
    }
    await s.r.compileAsync(scene, cam);
    return !s.lost;
  } catch { return false; } finally { views.forEach((v, i) => { if (i || s.keep) v.dispose(); else s.keep = v; }); }
}
/** The game is over: the card gets its memory back. */
export function closeStudio() {
  if (!made || taken) return;
  made.keep?.dispose(); made.room.dispose(); made.r.dispose(); made.r.forceContextLoss(); made = null;
}
