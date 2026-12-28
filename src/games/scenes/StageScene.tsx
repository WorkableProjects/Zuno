import { useEffect, useRef, useState } from "react";
import { isReducedMotion } from "../../lib/reducedMotion";
import { fileOf, sceneOf, startStage, type FromPage, type ToPage } from "./stage/stage";
import { mineIn } from "./stage/mine";
import { SCENE_GAMES, variantAt } from "./stage/table";
import "./stageScene.css";

/**
 * A game's scene: its still picture on the first frame, and the moving one taking over from it without a visible change.
 * One worker draws them all (stage/stage.ts); a browser without one draws on the page.
 */
const ROOT = () => new URL(import.meta.env.BASE_URL, document.baseURI).href;
const isLight = () => document.documentElement.dataset.theme === "light";

/** The pictures of a game for this hour and this theme. */
export function sceneName(game: string, light = isLight(), hour = new Date().getHours()): string {
  const v = variantAt(game, hour);
  return light && !sceneOf(v).one ? `${v}-light` : v;
}
export const hasScene = (game: string | undefined): game is string => !!game && (SCENE_GAMES as readonly string[]).includes(game);

/**
 * Safari, and every browser on an iPhone. A canvas that a worker draws on can bring its page to a stop there: every version of 10.0 that
 * did so froze in the browser check on the way into a game. The page draws the scene itself, smaller and less often.
 */
const SAFARI = typeof navigator !== "undefined" && /^Apple/.test(navigator.vendor ?? "");
const heard = new Map<number, (ready: boolean) => void>();
let send: ((m: FromPage, move?: Transferable[]) => void) | null = null;
let worker = false;
function stage() {
  if (send) return send;
  const tell = (m: ToPage) => heard.get(m.id)?.(m.ready);
  if (!SAFARI && typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined" && "transferControlToOffscreen" in HTMLCanvasElement.prototype) {
    try {
      const w = new Worker(new URL("./stage/worker.ts", import.meta.url), { type: "module" });
      w.onmessage = (e: MessageEvent<ToPage>) => tell(e.data);
      worker = true;
      send = (m, move) => w.postMessage(m, move ?? []);
      follow();
      return send;
    } catch {
      /* not allowed here: the page draws */
    }
  }
  const here = startStage((f) => requestAnimationFrame(f), tell);
  send = (m) => here(m);
  follow();
  return send;
}
/** The pointer, once for all scenes. */
function follow() {
  let moved = -1e9;
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    moved = performance.now();
    send?.({ do: "point", x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 });
  }, { passive: true });
  // With keys, a finger or a controller it leans towards whatever is chosen.
  window.addEventListener("focusin", (e) => {
    if (performance.now() - moved < 400) return;
    const r = (e.target as Element | null)?.getBoundingClientRect?.();
    if (r?.width) send?.({ do: "point", x: ((r.left + r.width / 2) / innerWidth) * 2 - 1, y: ((r.top + r.height / 2) / innerHeight) * 2 - 1 });
  });
}

const stills = new Map<string, HTMLImageElement>();
/** Gets a scene ready before anybody asks for it: its still decoded, its parts in the worker. */
export function warmScene(game: string | undefined, parts = false) {
  if (!hasScene(game)) return;
  const name = sceneName(game);
  if (!stills.has(name)) {
    const i = new Image();
    i.src = fileOf(ROOT(), name, "still");
    void i.decode?.().catch(() => undefined);
    stills.set(name, i);
  }
  if (parts && moves()) stage()({ do: "warm", name, root: ROOT() });
}

/** Only reduced motion and "Background motion: off" stand still. A slow computer gets fewer pictures and fewer things. */
const moves = () => !isReducedMotion() && document.documentElement.dataset.motion !== "off";
const slow = () => document.documentElement.dataset.motionAuto === "still";
const held = () => { const d = document.documentElement.dataset; return document.hidden || "vt" in d || "launching" in d; };
/** Every picture is soft and in motion: more points than this cost time and show nothing. */
const sizeNow = () => {
  const most = slow() ? 640 : SAFARI ? 960 : 1600, k = Math.min(1, most / Math.max(1, innerWidth)) * (slow() ? 1 : Math.min(1.5, devicePixelRatio || 1)), w = Math.min(most, Math.round(innerWidth * k));
  return { w, h: Math.max(1, Math.round((w * innerHeight) / Math.max(1, innerWidth))) };
};
const FPS = { full: 60, slow: 15, calm: 24 };
const fpsNow = () => (slow() ? FPS.slow : SAFARI || document.documentElement.dataset.motion === "calm" ? FPS.calm : FPS.full);
const LIVE_AFTER_MS = 360;
let ids = 0;

export function StageScene({ game, paused = false }: { game: string; paused?: boolean }) {
  const [light, setLight] = useState(isLight), name = sceneName(game, light);
  const box = useRef<HTMLDivElement>(null), id = useRef(0), pausedNow = useRef(paused);
  const [live, setLive] = useState(false);
  pausedNow.current = paused;
  useEffect(() => { if (id.current) stage()({ do: "set", id: id.current, hold: paused || held() }); }, [paused]);

  useEffect(() => {
    const seen = new MutationObserver(() => setLight(isLight()));
    seen.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => seen.disconnect();
  }, []);

  useEffect(() => {
    const host = box.current;
    if (!host || typeof HTMLCanvasElement === "undefined") return;
    let gone = false, me = 0, canvas: HTMLCanvasElement | null = null;
    const stop = () => {
      if (me) { stage()({ do: "off", id: me }); heard.delete(me); }
      canvas?.remove();
      canvas = null;
      me = id.current = 0;
      setLive(false);
    };
    const start = () => {
      if (gone || me || !moves()) return;
      // A canvas can be given to the worker only once, so each scene gets a new one.
      canvas = document.createElement("canvas");
      canvas.className = "ss-canvas";
      host.appendChild(canvas);
      me = id.current = ++ids;
      const at = stage(), pic = worker ? canvas.transferControlToOffscreen() : canvas, mine = me;
      heard.set(mine, (ready) => { if (gone || me !== mine) return; if (ready) setLive(true); else stop(); });
      at({ do: "on", id: me, name, root: ROOT(), canvas: pic, ...sizeNow(), hour: new Date().getHours(), light, fps: fpsNow(), few: slow(), mine: mineIn(game) }, worker ? [pic as OffscreenCanvas] : undefined);
      at({ do: "set", id: me, hold: pausedNow.current || held() });
    };
    // The change from one game to the next is over by then, and a game that is only passed over never gets one.
    const soon = window.setTimeout(start, LIVE_AFTER_MS);
    let was = "";
    const size1 = () => { const z = sizeNow(), k = `${z.w}x${z.h}`; if (me && k !== was) { was = k; stage()({ do: "size", id: me, ...z }); } };
    const seen = new MutationObserver(() => {
      if (!moves()) return stop();
      if (!me) { window.clearTimeout(wait); wait = window.setTimeout(start, LIVE_AFTER_MS); return; }
      stage()({ do: "set", id: me, fps: fpsNow(), few: slow(), hold: pausedNow.current || held() });
      size1();
    });
    seen.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion", "data-motion-auto", "data-vt", "data-launching"] });
    let wait = 0;
    const size = () => { window.clearTimeout(wait); wait = window.setTimeout(size1, 120); };
    const hide = () => { if (me) stage()({ do: "set", id: me, hold: pausedNow.current || held() }); };
    window.addEventListener("resize", size);
    document.addEventListener("visibilitychange", hide);
    return () => {
      gone = true;
      stop();
      seen.disconnect();
      window.clearTimeout(soon);
      window.clearTimeout(wait);
      window.removeEventListener("resize", size);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [name, game, light]);

  return (
    <div ref={box} className="ss" data-scene={game} data-live={live || undefined} style={{ "--focus": `${sceneOf(name).focus * 100}%` } as React.CSSProperties}>
      <img className="ss-still" src={fileOf(import.meta.env.BASE_URL, name, "still")} alt="" draggable={false} decoding="sync" />
    </div>
  );
}
