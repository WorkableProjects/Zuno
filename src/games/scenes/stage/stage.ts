import baked from "./baked.json";
import { paint, vignette, type Baked, type Loaded, type Personal, type Pic, type World } from "./painter";
import { SCENES } from "./table";

/**
 * The scenes that are on: loads their pictures, keeps the last few, and draws each on its own canvas for as long as it is wanted.
 * The same code runs in the worker and, where there is none, on the page.
 */
export type FromPage =
  /** Somebody is likely to want this one next. */
  | { do: "warm"; name: string; root: string }
  | { do: "on"; id: number; name: string; root: string; canvas: HTMLCanvasElement | OffscreenCanvas; w: number; h: number; hour: number; light: boolean; fps: number; few: boolean; mine: Personal }
  | { do: "size"; id: number; w: number; h: number }
  | { do: "set"; id: number; fps?: number; few?: boolean; hold?: boolean }
  | { do: "point"; x: number; y: number }
  | { do: "off"; id: number };
/** The first picture of a scene is on its canvas, or it could not be loaded. */
export type ToPage = { id: number; ready: boolean };

const KEEP = 4;
const bakedAll = baked as unknown as Record<string, Baked>;
/** The scene without its theme: "jeopardy-light" is drawn like "jeopardy". */
export const sceneOf = (name: string) => SCENES[name.replace(/-light$/, "")];
export const fileOf = (root: string, name: string, part: "base" | "sheet" | "still") => `${root}scenes/${name}.${part}.webp?v=${__APP_VERSION__}`;

export function startStage(frame: (f: (t: number) => void) => number, tell: (m: ToPage) => void) {
  const store = new Map<string, Promise<Loaded>>();
  const make = (w: number, h: number) => {
    const canvas = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h });
    return { canvas: canvas as Pic, g: canvas.getContext("2d") as CanvasRenderingContext2D };
  };
  const picture = async (url: string): Promise<Pic> => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    return createImageBitmap(await r.blob());
  };
  const load = (root: string, name: string): Promise<Loaded> => {
    let p = store.get(name);
    if (!p) {
      const scene = sceneOf(name), b = bakedAll[name];
      p = Promise.all([picture(fileOf(root, name, "base")), b.sheet ? picture(fileOf(root, name, "sheet")) : null]).then(([base, sheet]) => ({ scene, base, sheet, cuts: b.cuts, vig: vignette(scene, name.endsWith("-light"), make) }));
      p.catch(() => store.delete(name));
    }
    // The one that was asked for last goes to the end; the oldest falls off.
    store.delete(name);
    store.set(name, p);
    for (const [k] of store) if (store.size > KEEP && ![...on.values()].some((s) => s.name === k)) store.delete(k);
    return p;
  };

  interface On { name: string; canvas: HTMLCanvasElement | OffscreenCanvas; g: CanvasRenderingContext2D; pic: Loaded | null; world: World; fps: number; hold: boolean; last: number; told: boolean }
  const on = new Map<number, On>();
  let ticking = false, tx = 0, ty = 0;
  const tick = (now: number) => {
    ticking = false;
    let more = false;
    for (const [id, s] of on) {
      if (!s.pic) continue;
      if (!s.hold) more = true;
      // Just begun, or held until now: its clock starts here.
      if (!s.last) s.last = now;
      const dt = (now - s.last) / 1000;
      if (s.told && (s.hold || dt < 1 / s.fps - 0.004)) continue;
      const step = Math.min(0.1, dt), k = 1 - Math.exp(-step * 5);
      s.last = now;
      s.world.t += step;
      s.world.px += (tx - s.world.px) * k;
      s.world.py += (ty - s.world.py) * k;
      paint(s.g, s.canvas.width, s.canvas.height, s.pic, s.world);
      if (!s.told) {
        s.told = true;
        tell({ id, ready: true });
      }
    }
    if (more) go();
  };
  const go = () => {
    if (ticking) return;
    ticking = true;
    frame(tick);
  };

  return (m: FromPage) => {
    if (m.do === "warm") void load(m.root, m.name).catch(() => undefined);
    else if (m.do === "point") { tx = m.x; ty = m.y; }
    else if (m.do === "off") on.delete(m.id);
    else if (m.do === "on") {
      m.canvas.width = m.w;
      m.canvas.height = m.h;
      const g = m.canvas.getContext("2d", { alpha: false }) as CanvasRenderingContext2D | null;
      if (!g) return tell({ id: m.id, ready: false });
      const s: On = { name: m.name, canvas: m.canvas, g, pic: null, fps: m.fps, hold: false, last: 0, told: false, world: { t: 0, px: 0, py: 0, hour: m.hour, light: m.light, few: m.few, mine: m.mine } };
      on.set(m.id, s);
      load(m.root, m.name).then((p) => { s.pic = p; go(); }, () => tell({ id: m.id, ready: false }));
    } else {
      const s = on.get(m.id);
      if (!s) return;
      if (m.do === "size") {
        s.canvas.width = m.w;
        s.canvas.height = m.h;
        // A new size empties the canvas; a held one is drawn again too.
        if (s.pic) paint(s.g, m.w, m.h, s.pic, s.world);
      } else {
        if (m.fps) s.fps = m.fps;
        if (m.few !== undefined) s.world.few = m.few;
        if (m.hold !== undefined) { s.hold = m.hold; s.last = 0; }
        go();
      }
    }
  };
}
