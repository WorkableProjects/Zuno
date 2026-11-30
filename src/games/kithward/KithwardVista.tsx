import { useEffect, useState, type ReactNode } from "react";
import { PALETTE, type PaletteKey } from "./art/palette";
import { isReducedMotion } from "../../lib/reducedMotion";
import "./kithwardVista.css";

/**
 * The Kithward backdrop (ART_STYLE §9): 1600×900 SVG scenes drawn as pixel-snapped rects (one virtual pixel = 10 units,
 * so 160×90), crossfading with a slow push-in. Only transform and opacity animate; loops use steps() timing.
 * Reduced motion (or the motion governor's "still") shows the first scene, still.
 */
const P = 10;
const W = 160;
const H = 90;
const HOLD_MS = 9000;
const c = (k: PaletteKey) => PALETTE[k];

type Rect = [x: number, y: number, w: number, h: number, k: PaletteKey];
const R = (rects: Rect[], key?: string) => (
  <g key={key}>
    {rects.map(([x, y, w, h, k], i) => (
      <rect key={i} x={x * P} y={y * P} width={w * P} height={h * P} fill={c(k)} />
    ))}
  </g>
);

/** Column heights → merged rects from the height down to `bottom`. */
function ridge(height: (x: number) => number, k: PaletteKey, bottom = H, from = -8, to = W + 8): Rect[] {
  const out: Rect[] = [];
  let start = from;
  let h = Math.round(height(from));
  for (let x = from + 1; x <= to; x++) {
    const hx = x === to ? NaN : Math.round(height(x));
    if (hx !== h) {
      out.push([start, h, x - start, bottom - h, k]);
      start = x;
      h = hx;
    }
  }
  return out;
}
/** Horizontal sky bands with a 2-colour checker between neighbours (dithering allowed on sky only). */
function sky(bands: Array<[PaletteKey, number]>): Rect[] {
  const out: Rect[] = [];
  let y = 0;
  bands.forEach(([k, h], i) => {
    out.push([-8, y, W + 16, h, k]);
    const next = bands[i + 1];
    if (next) for (let x = -8; x < W + 8; x += 2) out.push([x + (i % 2), y + h - 1, 1, 1, next[0]]);
    y += h;
  });
  return out;
}
const blob = (cx: number, cy: number, rx: number, ry: number, k: PaletteKey): Rect[] => {
  const out: Rect[] = [];
  for (let y = -ry; y <= ry; y++) {
    const w = Math.round(rx * Math.sqrt(1 - (y / (ry + 0.5)) ** 2));
    if (w > 0) out.push([cx - w, cy + y, w * 2, 1, k]);
  }
  return out;
};

/** A house: wall, roof, door, lit window. */
const house = (x: number, base: number, w: number, h: number, roof: PaletteKey, lit = true): Rect[] => [
  [x, base - h, w, h, "earth2"],
  [x, base - h, 1, h, "earth3"],
  ...Array.from({ length: Math.ceil(w / 2) + 1 }, (_, i): Rect => [x - 1 + i, base - h - 1 - i, w + 2 - i * 2, 1, roof]).filter((r) => r[2] > 0),
  [x + 1, base - 3, 2, 3, "earth0"],
  [x + w - 4, base - h + 2, 2, 2, lit ? "lamp3" : "night1"],
];

/** Mossbun sitting on a wall, 12×9 virtual px. */
const mossbun = (x: number, y: number): Rect[] => [
  [x + 2, y, 1, 4, "ink"], [x + 3, y + 1, 1, 3, "leaf2"], [x + 8, y, 1, 4, "ink"], [x + 7, y + 1, 1, 3, "leaf2"],
  [x + 1, y + 3, 10, 6, "ink"], [x + 2, y + 4, 8, 4, "leaf2"], [x + 2, y + 4, 4, 1, "leaf3"], [x + 2, y + 7, 8, 1, "stone1"],
  [x + 3, y + 5, 1, 1, "ink"], [x + 7, y + 5, 1, 1, "ink"],
];

/** Glimmerkoi, 10×6 virtual px. */
const koi = (x: number, y: number): Rect[] => [
  [x + 1, y + 1, 7, 4, "ink"], [x + 2, y + 2, 5, 2, "lamp2"], [x + 2, y + 2, 2, 1, "paper0"], [x + 8, y, 2, 6, "ink"], [x + 8, y + 1, 1, 4, "bloom2"],
  [x, y + 2, 1, 2, "ink"], [x + 3, y + 2, 1, 1, "ink"], [x + 4, y, 2, 1, "bloom2"],
];

const wheelFrame = (cx: number, cy: number, r: number, f: number): Rect[] => {
  const out: Rect[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + (f * Math.PI) / 16;
    for (let t = 1; t <= r; t++) out.push([Math.round(cx + Math.cos(a) * t), Math.round(cy + Math.sin(a) * t), 1, 1, t === r ? "earth3" : "earth1"]);
  }
  return out;
};

interface Scene {
  id: string;
  name: string;
  draw: () => ReactNode;
}

const SCENES: Scene[] = [
  {
    id: "brookfield-dawn",
    name: "Brookfield · dawn",
    draw: () => (
      <>
        {R(sky([["night1", 12], ["night2", 10], ["hum1", 8], ["bloom2", 10], ["lamp3", 30], ["paper0", 20]]))}
        <g className="kwv-far">{R([...blob(118, 52, 9, 9, "lamp3"), ...ridge((x) => 46 + 6 * Math.sin(x / 13) + 3 * Math.sin(x / 5), "night2")])}</g>
        <g className="kwv-mid">
          {R(ridge((x) => 56 + 4 * Math.sin(x / 17 + 1), "leaf1"))}
          {R([...house(18, 58, 10, 7, "lamp0"), ...house(34, 59, 8, 6, "earth1"), ...house(100, 58, 9, 7, "lamp0", false)])}
          {R([[60, 46, 14, 14, "stone1"], [60, 46, 2, 14, "stone2"], [58, 44, 18, 3, "earth1"], [65, 52, 3, 4, "lamp3"]])}
          <g className="kwv-wheel">
            {[0, 1, 2, 3].map((f) => <g key={f} className={`kwv-f kwv-f${f}`}>{R([...blob(80, 56, 8, 8, "earth0"), ...blob(80, 56, 6, 6, "water1"), ...wheelFrame(80, 56, 8, f)])}</g>)}
          </g>
        </g>
        <g className="kwv-mist">{R(Array.from({ length: 14 }, (_, i): Rect => [i * 13 - 8 + (i % 3) * 2, 59 + (i % 3), 6 + ((i * 5) % 7), 1, i % 2 ? "paper0" : "paper1"]))}</g>
        <g className="kwv-near">
          {R([...ridge((x) => 66 + 2 * Math.sin(x / 9), "leaf2"), [-8, 74, W + 16, 3, "water1"], [-8, 74, W + 16, 1, "water2"]])}
          {R([[100, 64, 40, 6, "stone1"], [100, 64, 40, 1, "stone3"], ...Array.from({ length: 10 }, (_, i): Rect => [100 + i * 4, 66, 1, 4, "stone0"])])}
          <g className="kwv-bob">{R(mossbun(118, 55))}</g>
        </g>
        <g className="kwv-fore">{R([...ridge((x) => 80 + 3 * Math.sin(x / 4) + 2 * Math.sin(x / 2.3), "leaf3"), ...ridge((x) => 84 + 2 * Math.sin(x / 3), "leaf1")])}</g>
      </>
    ),
  },
  {
    id: "lantern-ford-dusk",
    name: "Lantern Ford · dusk",
    draw: () => (
      <>
        {R(sky([["night0", 10], ["night1", 10], ["hum0", 10], ["bloom0", 8], ["bloom1", 8], ["lamp1", 10], ["lamp2", 34]]))}
        <g className="kwv-far">{R(ridge((x) => 44 + 5 * Math.sin(x / 11), "night1"))}</g>
        <g className="kwv-mid">
          {R([[-8, 52, W + 16, 38, "water0"], ...Array.from({ length: 18 }, (_, i): Rect => [(i * 37) % W, 56 + ((i * 7) % 30), 6 + (i % 3) * 3, 1, "water1"])])}
          {[20, 52, 96, 128].map((x, i) => (
            <g key={x}>
              {R([[x + 1, 48, 1, 12, "earth0"], [x + 8, 48, 1, 12, "earth0"], [x - 1, 47, 12, 1, "earth1"], ...house(x, 47, 10, 8, i % 2 ? "earth1" : "lamp0")])}
            </g>
          ))}
        </g>
        <g className="kwv-near">
          {[14, 44, 76, 110, 140].map((x, i) => (
            <g key={x} className={`kwv-lantern kwv-d${i % 3}`}>{R([[x, 30, 1, 6, "ink"], [x - 1, 36, 3, 3, "lamp3"], [x - 1, 62, 3, 1, "lamp2"], [x, 64, 1, 1, "lamp2"], [x - 2, 66, 5, 1, "lamp1"]])}</g>
          ))}
          {R([[-8, 28, W + 16, 1, "ink"]])}
          <g className="kwv-rise">{R(koi(66, 70))}</g>
        </g>
        <g className="kwv-fore">{R([...ridge((x) => 82 + 2 * Math.sin(x / 5), "leaf0"), [0, 76, 2, 8, "leaf1"], [150, 74, 2, 10, "leaf1"], [152, 72, 1, 4, "leaf2"]])}</g>
      </>
    ),
  },
  {
    id: "fernhollow-noon",
    name: "Fernhollow · noon",
    draw: () => (
      <>
        {R(sky([["water3", 20], ["paper0", 70]]))}
        <g className="kwv-far">{R(ridge((x) => 30 + 6 * Math.sin(x / 9), "leaf1"))}</g>
        <g className="kwv-mid">
          {R([[20, 0, 8, 90, "paper0"], [70, 0, 6, 90, "paper0"], [120, 0, 10, 90, "paper0"]].map(([x, y, w, h, k]) => [x, y, w, h, k] as Rect))}
          {R([...ridge((x) => 54 + 5 * Math.sin(x / 6 + 2), "leaf2"), ...[10, 44, 90, 140].flatMap((x): Rect[] => [[x, 30, 3, 40, "earth1"], ...blob(x + 1, 30, 9, 8, "leaf0")])])}
        </g>
        <g className="kwv-near kwv-bob">{R(Array.from({ length: 12 }, (_, i): Rect => [(i * 29) % W, 20 + ((i * 17) % 50), 1, 1, "paper0"]))}</g>
        <g className="kwv-fore">{R([...ridge((x) => 76 + 4 * Math.sin(x / 3), "leaf3"), ...ridge((x) => 84 + 2 * Math.sin(x / 5), "leaf1")])}</g>
      </>
    ),
  },
  {
    id: "gloamcave",
    name: "Gloamcave",
    draw: () => (
      <>
        {R([[-8, 0, W + 16, H, "night0"]])}
        <g className="kwv-far">{R([...ridge((x) => 6 + 6 * Math.abs(Math.sin(x / 7)), "stone0", 20), ...ridge((x) => 70 + 4 * Math.sin(x / 8), "stone0")])}</g>
        <g className="kwv-mid kwv-lantern">{R(Array.from({ length: 20 }, (_, i): Rect => [(i * 41) % W, 60 + ((i * 13) % 20), 2, 1, i % 2 ? "leaf3" : "water3"]))}</g>
        <g className="kwv-rise">{R([[60, 50, 3, 3, "lamp3"], [59, 51, 5, 1, "lamp2"], [61, 49, 1, 5, "lamp2"]])}</g>
      </>
    ),
  },
  {
    id: "skyrest-night",
    name: "Skyrest · night",
    draw: () => (
      <>
        {R(sky([["night0", 30], ["night1", 30], ["night2", 30]]))}
        {R([...blob(120, 18, 7, 7, "paper0"), ...Array.from({ length: 30 }, (_, i): Rect => [(i * 53) % W, (i * 23) % 50, 1, 1, "pure"])])}
        <g className="kwv-far">{R(Array.from({ length: 6 }, (_, i): Rect => [i * 30 - 4, 62 + (i % 2) * 3, 26, 4, "stone3"]))}</g>
        <g className="kwv-mid">{R([[70, 40, 6, 24, "stone1"], [72, 42, 2, 4, "lamp3"], [72, 48, 2, 4, "lamp3"], [72, 54, 2, 4, "lamp3"], [50, 60, 46, 4, "stone2"], [48, 58, 4, 8, "stone1"], [94, 58, 4, 8, "stone1"]])}</g>
        <g className="kwv-near kwv-bob">{R([[110, 22, 4, 2, "hum2"], [106, 20, 4, 3, "hum1"], [114, 20, 4, 3, "hum1"]])}</g>
      </>
    ),
  },
];

export const VISTA_SCENES = SCENES.map((s) => s.id);

/**
 * `scene` pins one scene (in-game letterbox, matched to the area and time of day); otherwise scenes cycle.
 * `still` forces the reduced-motion presentation.
 */
export function KithwardVista({ scene, className = "", caption = false }: { scene?: string; className?: string; caption?: boolean }) {
  const pinned = scene ? Math.max(0, SCENES.findIndex((s) => s.id === scene)) : null;
  const [i, setI] = useState(0);
  const [still, setStill] = useState(() => isReducedMotion());
  useEffect(() => {
    const check = () => setStill(isReducedMotion() || document.documentElement.dataset.motionAuto === "still");
    check();
    const mo = typeof MutationObserver !== "undefined" ? new MutationObserver(check) : null;
    mo?.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion", "data-motion-auto"] });
    return () => mo?.disconnect();
  }, []);
  useEffect(() => {
    if (pinned !== null || still) return;
    let id = 0;
    const start = () => {
      window.clearInterval(id);
      if (!document.hidden) id = window.setInterval(() => setI((x) => (x + 1) % SCENES.length), HOLD_MS);
    };
    start();
    document.addEventListener("visibilitychange", start);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", start);
    };
  }, [pinned, still]);
  const on = pinned ?? (still ? 0 : i);
  return (
    <div className={`kwv ${className}`} data-still={still || undefined} aria-hidden="true">
      {SCENES.map((s, k) => (
        <svg key={s.id} className="kwv-scene" data-on={k === on || undefined} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges">
          {s.draw()}
        </svg>
      ))}
      {caption && <div className="kwv-caption">{SCENES[on].name}</div>}
    </div>
  );
}
