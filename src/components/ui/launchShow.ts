import { getEngine } from "../../games/registry";
import { gameFontStyle } from "../../games/gameFont";
import { isReducedMotion } from "../../lib/reducedMotion";
import "./launchShow.css";

/**
 * Opening a game. Its icon lifts out of the row, over everything, flies to the middle and grows while the game's own curtain
 * closes behind it; there it does the one thing that belongs to that game; and the curtain opens on the first screen.
 *
 * It all happens in a layer of its own on top of the page, so nothing on the page can cut the icon off, and the page changes while
 * the curtain is shut, so nobody sees it being built. Only position, size, turn and opacity move. Any press hurries it along.
 */

/** Closed curtain, and the moment every game's sound lands on (sfx.ts). */
const SHUT_MS = 440;
/** The page changes here, behind the curtain, right after the icon has had its moment. */
const OPEN_MS = 760;
const REVEAL_MS = 420;
/** A page that is slow to build is waited for this long, and no longer. */
const PATIENCE_MS = 600;

type Curtain = "circle" | "cols" | "rows" | "doors" | "shutter" | "wave" | "blocks" | "fan";
interface Show {
  curtain: Curtain;
  /** What the icon does in the middle, from SHUT_MS on. */
  act: Keyframe[];
  /** How it leaves as the curtain opens. */
  exit: Keyframe[];
  steps?: number;
}
const LEAVE_BIG: Keyframe[] = [{ transform: "scale(1)", opacity: 1 }, { transform: "scale(1.9)", opacity: 0 }];
export const SHOWS: Record<string, Show> = {
  // A tile of the board turning over.
  jeopardy: { curtain: "cols", act: [{ transform: "rotateY(0)" }, { transform: "rotateY(200deg) scale(1.08)", offset: 0.6 }, { transform: "rotateY(360deg)" }], exit: LEAVE_BIG },
  // Stuck on somebody's forehead, and wobbling.
  headbands: { curtain: "circle", act: [{ transform: "rotate(0)" }, { transform: "translateY(4%) rotate(-11deg) scale(1.08, 0.94)", offset: 0.22 }, { transform: "rotate(9deg)", offset: 0.46 }, { transform: "rotate(-5deg)", offset: 0.7 }, { transform: "none" }], exit: [{ transform: "none", opacity: 1 }, { transform: "translateY(-120%) rotate(16deg)", opacity: 0 }] },
  // Two heartbeats, and a glitch.
  liar: { curtain: "doors", act: [{ transform: "none" }, { transform: "scale(1.1)", offset: 0.12 }, { transform: "none", offset: 0.28 }, { transform: "scale(1.13)", offset: 0.4 }, { transform: "none", offset: 0.58 }, { transform: "translateX(-3%) skewX(-8deg)", offset: 0.68 }, { transform: "translateX(3%) skewX(6deg)", offset: 0.8 }, { transform: "none" }], exit: LEAVE_BIG },
  // Rock, paper, slam.
  rpg: { curtain: "fan", act: [{ transform: "none" }, { transform: "translateY(-16%) rotate(-7deg)", offset: 0.24 }, { transform: "translateY(5%)", offset: 0.4 }, { transform: "translateY(-20%) rotate(7deg)", offset: 0.62 }, { transform: "translateY(6%) scale(1.16, 0.84)", offset: 0.82 }, { transform: "none" }], exit: LEAVE_BIG },
  // Dealt, and slid across the felt.
  blackjack: { curtain: "fan", act: [{ transform: "none" }, { transform: "rotateY(180deg) rotate(-5deg) translateY(-7%)", offset: 0.5 }, { transform: "rotateY(360deg)" }], exit: [{ transform: "none", opacity: 1 }, { transform: "translateX(140%) rotate(38deg)", opacity: 0 }] },
  // Scribbled on in a hurry.
  drawit: { curtain: "circle", act: [{ transform: "none" }, { transform: "rotate(-9deg) scale(1.16, 0.86)", offset: 0.2 }, { transform: "rotate(7deg) scale(0.9, 1.15)", offset: 0.44 }, { transform: "rotate(-4deg) scale(1.06, 0.95)", offset: 0.7 }, { transform: "none" }], exit: [{ transform: "none", opacity: 1 }, { transform: "scale(0.2) rotate(-90deg)", opacity: 0 }] },
  // An answer on the board, flipping round with a bang.
  feud: { curtain: "rows", act: [{ transform: "rotateX(0)" }, { transform: "rotateX(200deg) scale(1.1)", offset: 0.6 }, { transform: "rotateX(360deg)" }], exit: LEAVE_BIG },
  // The snap, and a kick through the uprights.
  gridiron: { curtain: "shutter", act: [{ transform: "none" }, { transform: "translateY(12%) rotate(-14deg) scale(1.05, 0.9)", offset: 0.4 }, { transform: "translateY(-6%) rotate(8deg) scale(0.96, 1.08)", offset: 0.75 }, { transform: "none" }], exit: [{ transform: "none", opacity: 1 }, { transform: "translateY(-150%) rotate(260deg) scale(0.35)", opacity: 0 }] },
  // In the water like a float.
  tidewater: { curtain: "wave", act: [{ transform: "none" }, { transform: "translateY(16%) rotate(-7deg)", offset: 0.24 }, { transform: "translateY(-8%) rotate(6deg)", offset: 0.52 }, { transform: "translateY(4%) rotate(-3deg)", offset: 0.78 }, { transform: "none" }], exit: [{ transform: "none", opacity: 1 }, { transform: "translateY(120%) rotate(-12deg)", opacity: 0 }] },
  // A Waystone catching light, one pixel step at a time.
  kithward: { curtain: "blocks", steps: 8, act: [{ transform: "none", opacity: 1 }, { transform: "scale(0.92)", opacity: 0.6, offset: 0.25 }, { transform: "scale(1.14)", opacity: 1, offset: 0.6 }, { transform: "none", opacity: 1 }], exit: LEAVE_BIG },
  // Bolted on, and hoisted.
  upcycle: { curtain: "shutter", act: [{ transform: "none" }, { transform: "rotate(16deg)", offset: 0.25 }, { transform: "rotate(16deg) scale(1.06)", offset: 0.38 }, { transform: "rotate(-3deg)", offset: 0.62 }, { transform: "scale(1.12, 0.88)", offset: 0.76 }, { transform: "none" }], exit: [{ transform: "none", opacity: 1 }, { transform: "translateY(-150%)", opacity: 0 }] },
};

const SMOOTH = "cubic-bezier(0.5, 0, 0.15, 1)";
const SPRING = "cubic-bezier(0.34, 1.5, 0.64, 1)";
const LEAVE = "cubic-bezier(0.6, 0, 0.9, 0.35)";

const el = (cls: string, parent?: HTMLElement) => {
  const x = document.createElement("i");
  x.className = cls;
  parent?.appendChild(x);
  return x;
};
interface Part { node: HTMLElement; shut: Keyframe[]; open: Keyframe[]; wait: number; back: number }

/** The parts of a curtain, each with its way in and its way out. `at` is where the icon starts, in pixels. */
function curtainOf(kind: Curtain, box: HTMLElement, at: { x: number; y: number }, w: number, h: number): Part[] {
  const part = (style: Partial<CSSStyleDeclaration>, from: string, to: string, wait = 0, back = 0): Part => {
    const node = el("ls-part", box);
    Object.assign(node.style, style);
    return { node, shut: [{ transform: from }, { transform: "none" }], open: [{ transform: "none" }, { transform: to }], wait, back };
  };
  const px = (v: number) => `${v}px`;
  if (kind === "cols") {
    const n = w < 700 ? 4 : 6, cw = Math.ceil(w / n);
    return Array.from({ length: n }, (_, i) => part({ left: px(i * cw), width: px(cw + 1), height: "100%" }, "translateY(-101%)", "translateY(101%)", i * 26, i * 26));
  }
  if (kind === "rows") {
    const n = 5, rh = Math.ceil(h / n);
    return Array.from({ length: n }, (_, i) => part({ top: px(i * rh), height: px(rh + 1), width: "100%" }, `translateX(${i % 2 ? 101 : -101}%)`, `translateX(${i % 2 ? -101 : 101}%)`, i * 28, i * 28));
  }
  if (kind === "doors") return [part({ width: "50.1%", height: "100%" }, "translateX(-101%)", "translateX(-101%)"), part({ left: "50%", width: "50.1%", height: "100%" }, "translateX(101%)", "translateX(101%)")];
  if (kind === "shutter") return [part({ inset: "0" }, "translateY(101%)", "translateY(-101%)")];
  if (kind === "wave") {
    const water = part({ inset: "-12vh 0 0" }, "translateY(103%)", "translateY(103%)");
    water.node.classList.add("is-water");
    return [water];
  }
  if (kind === "fan") {
    // Cards from the bottom corner, one over the other.
    const n = 5, s = Math.hypot(w, h) * 1.2;
    return Array.from({ length: n }, (_, i) => part({ left: "-4vmin", top: `calc(${px(h - s)} + 4vmin)`, width: px(s), height: px(s), transformOrigin: "0 100%" }, `rotate(${92 + i * 4}deg)`, `rotate(${-92 - (n - i) * 4}deg)`, i * 24, (n - 1 - i) * 18));
  }
  if (kind === "blocks") {
    const nx = w < 700 ? 5 : 10, ny = w < 700 ? 9 : 6, bw = Math.ceil(w / nx), bh = Math.ceil(h / ny), far = Math.hypot(w, h);
    return Array.from({ length: nx * ny }, (_, i) => {
      const x = (i % nx) * bw, y = Math.floor(i / nx) * bh;
      const p = part({ left: px(x), top: px(y), width: px(bw + 1), height: px(bh + 1) }, "scale(0)", "scale(0)", (Math.hypot(x + bw / 2 - at.x, y + bh / 2 - at.y) / far) * 220, (Math.hypot(x + bw / 2 - w / 2, y + bh / 2 - h / 2) / far) * 300);
      return p;
    });
  }
  // A circle that grows out of the icon and closes again in the middle.
  const r = Math.hypot(Math.max(at.x, w - at.x), Math.max(at.y, h - at.y)) + 8, r2 = Math.hypot(w, h) / 2 + 8, size = Math.max(r, r2) * 2;
  const c = part({ left: px(w / 2 - size / 2), top: px(h / 2 - size / 2), width: px(size), height: px(size), borderRadius: "50%" }, "", "scale(0)");
  c.shut = [{ transform: `translate(${at.x - w / 2}px, ${at.y - h / 2}px) scale(0)` }, { transform: "none" }];
  return [c];
}

let running: { hurry: () => void } | null = null;
export const isLaunching = () => running !== null;

/**
 * Plays the show and calls `open` behind the closed curtain. False when there is no show to play (less motion, no icon, no
 * browser): the caller then opens the game its own way.
 */
export function launchShow(gameType: string, open: () => void): boolean {
  if (typeof document === "undefined" || typeof document.body.animate !== "function" || isReducedMotion() || running) return false;
  const icon = [...document.querySelectorAll<HTMLElement>(`[data-morph="game:${CSS.escape(gameType)}"]`)].find((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; });
  const pic = icon?.querySelector<HTMLImageElement>("img");
  const engine = getEngine(gameType);
  if (!icon || !pic || !engine) return false;
  const show = SHOWS[gameType] ?? SHOWS.jeopardy;
  const root = document.documentElement, few = root.dataset.motionAuto === "still";
  const w = innerWidth, h = innerHeight, r = pic.getBoundingClientRect();
  const at = { x: r.left + r.width / 2, y: r.top + r.height / 2 };

  const box = document.createElement("div");
  box.className = "ls";
  box.setAttribute("aria-hidden", "true");
  box.dataset.game = gameType;
  box.style.setProperty("--game", engine.appearance.accentColor);
  for (const [k, v] of Object.entries(gameFontStyle(gameType, "title"))) box.style.setProperty(k, String(v));
  const curtain = el("ls-curtain", box);
  const parts = curtainOf(show.curtain, curtain, at, w, h);
  const glow = el("ls-glow", box);
  const bits = few ? [] : Array.from({ length: 14 }, () => el("ls-bit", box));
  // The icon's box is as large as it gets, and starts small: scaled down it stays sharp, scaled up it would not.
  const big = Math.min(h * 0.46, w * 0.62), ratio = pic.naturalHeight / pic.naturalWidth || 1.14;
  const logo = el("ls-logo", box), inner = el("ls-act", logo);
  Object.assign(logo.style, { width: `${big / ratio}px`, height: `${big}px`, left: `${w / 2 - big / ratio / 2}px`, top: `${h * 0.44 - big / 2}px` });
  const img = document.createElement("img");
  img.src = pic.currentSrc || pic.src;
  img.alt = "";
  inner.appendChild(img);
  const name = document.createElement("strong");
  name.className = "ls-name";
  [...engine.title].forEach((c) => (el("", name).textContent = c === " " ? "\u00a0" : c));
  box.appendChild(name);

  const all: Animation[] = [];
  const play = (n: HTMLElement, k: Keyframe[], o: KeyframeAnimationOptions) => { const a = n.animate(k, { fill: "both", ...o }); all.push(a); return a; };
  document.body.appendChild(box);
  root.dataset.launching = "";
  icon.style.opacity = "0";

  const small = Math.min(r.height / big, (r.width * ratio) / big), dx = at.x - w / 2, dy = at.y - h * 0.44;
  // A breath down before it jumps, and an arc, not a line.
  play(logo, [
    { transform: `translate(${dx}px, ${dy}px) scale(${small})`, easing: "ease-out" },
    { transform: `translate(${dx}px, ${dy}px) scale(${small * 0.86})`, offset: 0.16, easing: SMOOTH },
    { transform: `translate(${dx * 0.32}px, ${dy * 0.5 - h * 0.05}px) scale(${small + (1 - small) * 0.66}) rotate(${dx < 0 ? 7 : -7}deg)`, offset: 0.66, easing: SPRING },
    { transform: "none" },
  ], { duration: SHUT_MS + 60 });
  const stepped = show.steps ? `steps(${show.steps})` : undefined;
  for (const p of parts) play(p.node, p.shut, { duration: SHUT_MS - 150, delay: 60 + p.wait, easing: stepped ?? SMOOTH });
  play(inner, show.act, { duration: OPEN_MS - SHUT_MS + 60, delay: SHUT_MS - 40, easing: stepped ?? "ease-in-out", fill: "none" });
  play(glow, [{ opacity: 0, transform: "scale(0.2)" }, { opacity: 1, transform: "scale(1.15)", offset: 0.4 }, { opacity: 0.7, transform: "scale(1)" }], { duration: 420, delay: SHUT_MS - 60, easing: "ease-out" });
  bits.forEach((b, i) => {
    const a = (i / bits.length) * Math.PI * 2 + (i % 2 ? 0.2 : -0.1), d = big * (0.72 + (i % 3) * 0.16);
    play(b, [{ opacity: 0, transform: "scale(0.2)" }, { opacity: 1, transform: `translate(${Math.cos(a) * d * 0.7}px, ${Math.sin(a) * d * 0.6}px) rotate(${i * 50}deg)`, offset: 0.4 }, { opacity: 0, transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) rotate(${i * 90}deg) scale(0.4)` }], { duration: 520, delay: SHUT_MS - 10 + (i % 4) * 14, easing: "cubic-bezier(0.1, 0.7, 0.3, 1)" });
  });
  [...name.children].forEach((c, i) => play(c as HTMLElement, [{ opacity: 0, transform: "translateY(70%) rotate(8deg)" }, { opacity: 1, transform: "none" }], { duration: 260, delay: SHUT_MS - 30 + i * 16, easing: SPRING }));

  let opened = false, revealed = false;
  const timers: number[] = [];
  const reveal = () => {
    if (revealed) return;
    revealed = true;
    // The game can be used from here on.
    box.style.pointerEvents = "none";
    play(inner, show.exit, { duration: REVEAL_MS * 0.8, easing: stepped ?? LEAVE });
    play(name, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(40%)" }], { duration: 180, easing: LEAVE });
    play(glow, [{ opacity: 0.7 }, { opacity: 0 }], { duration: 200 });
    const ends = parts.map((p) => play(p.node, p.open, { duration: REVEAL_MS - 80, delay: 90 + p.back, easing: stepped ?? SMOOTH }).finished);
    void Promise.allSettled(ends).then(end);
    // A page in the background stands still; it must not stay covered.
    timers.push(window.setTimeout(end, 2500));
  };
  const change = () => {
    if (opened) return;
    opened = true;
    open();
    // The picture behind changes now too, while nobody can see it.
    delete root.dataset.launching;
    window.dispatchEvent(new Event("zuno:launch-end"));
    // Three frames: the page is built, drawn and on the screen.
    let frames = 0;
    const wait = () => (++frames >= 3 ? reveal() : requestAnimationFrame(wait));
    requestAnimationFrame(wait);
    timers.push(window.setTimeout(reveal, PATIENCE_MS));
  };
  const hurry = () => {
    for (const a of all) a.updatePlaybackRate(2.4);
    if (!opened) timers.push(window.setTimeout(change, Math.max(0, (SHUT_MS + 90 - (performance.now() - t0)) / 2.4)));
  };
  const key = (e: KeyboardEvent) => { if (!e.repeat) hurry(); };
  const end = () => {
    if (running !== me) return;
    running = null;
    timers.forEach((t) => window.clearTimeout(t));
    window.removeEventListener("keydown", key, true);
    // Playing did not leave the page after all (or it is back already): the icon is where it was.
    icon.style.opacity = "";
    box.remove();
  };
  const t0 = performance.now();
  const me = (running = { hurry });
  // The press that started this is still on its way up.
  timers.push(window.setTimeout(() => { box.addEventListener("pointerdown", hurry); window.addEventListener("keydown", key, true); }, 120), window.setTimeout(change, OPEN_MS));
  return true;
}
