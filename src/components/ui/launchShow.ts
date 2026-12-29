import { getEngine } from "../../games/registry";
import { gameFontStyle } from "../../games/gameFont";
import { isReducedMotion } from "../../lib/reducedMotion";
import { LOADERS } from "./launchLoaders";
import "./launchShow.css";

/**
 * Opening a game. Its icon lifts out of the row, over everything, flies to the middle and grows while the game's own curtain
 * closes behind it; there it does the one thing that belongs to that game; and the curtain opens on the first screen.
 *
 * It all happens in a layer of its own on top of the page, so nothing on the page can cut the icon off, and the page changes while
 * the curtain is shut, so nobody sees it being built. Under the icon the game's own loading sign (launchLoaders.ts) goes round until
 * the page is there. Only position, size, turn and opacity move. Any press hurries it along. With reduced motion it is a still
 * picture that fades in and out.
 */

/** How long a part of the curtain takes to close. The sound of each game lands as they meet (sfx.ts). */
const PART_MS = 290;
/** The soonest the curtain opens again: long enough to see the icon arrive, short enough that a ready game barely waits. */
const LEAST_MS = 1000, CALM_LEAST_MS = 450;
const REVEAL_MS = 300;
/** A page still not there by now says so, and by the second one the curtain opens on whatever there is. */
const SLOW_MS = 1800, GIVE_UP_MS = 15000;
/** What a page shows while its own code is still on the way. */
const BUSY = ".kw-loading, .up-loading, .ca-loading, [data-loading]";

type Curtain = "circle" | "cols" | "rows" | "doors" | "shutter" | "wave" | "blocks" | "fan";
interface Show {
  curtain: Curtain;
  /** What the icon does in the middle, from SHUT_MS on. */
  act: Keyframe[];
  /** How it leaves as the curtain opens. */
  exit: Keyframe[];
  steps?: number;
}
const LEAVE_BIG: Keyframe[] = [{ transform: "scale(1)", opacity: 1 }, { transform: "scale(1.15)", opacity: 0 }];
export const SHOWS: Record<string, Show> = {
  // A tile of the board turning over.
  jeopardy: { curtain: "cols", act: [{ transform: "rotateY(0deg)" }, { transform: "rotateY(90deg) scale(1.08)", offset: 0.4 }, { transform: "rotateY(-90deg) scale(1.08)", offset: 0.4 }, { transform: "rotateY(0deg)" }], exit: LEAVE_BIG },
  // Stuck on somebody's forehead, and wobbling.
  headbands: { curtain: "circle", act: [{ transform: "rotate(0)" }, { transform: "translateY(4%) rotate(-11deg) scale(1.08, 0.94)", offset: 0.22 }, { transform: "rotate(9deg)", offset: 0.46 }, { transform: "rotate(-5deg)", offset: 0.7 }, { transform: "none" }], exit: [{ transform: "none", opacity: 1 }, { transform: "translateY(-16%) rotate(16deg)", opacity: 0 }] },
  // Two heartbeats, and a glitch.
  liar: { curtain: "doors", act: [{ transform: "none" }, { transform: "scale(1.1)", offset: 0.12 }, { transform: "none", offset: 0.28 }, { transform: "scale(1.13)", offset: 0.4 }, { transform: "none", offset: 0.58 }, { transform: "translateX(-3%) skewX(-8deg)", offset: 0.68 }, { transform: "translateX(3%) skewX(6deg)", offset: 0.8 }, { transform: "none" }], exit: LEAVE_BIG },
  // Rock, paper, slam.
  rpg: { curtain: "fan", act: [{ transform: "none" }, { transform: "translateY(-16%) rotate(-7deg)", offset: 0.24 }, { transform: "translateY(5%)", offset: 0.4 }, { transform: "translateY(-20%) rotate(7deg)", offset: 0.62 }, { transform: "translateY(6%) scale(1.16, 0.84)", offset: 0.82 }, { transform: "none" }], exit: LEAVE_BIG },
  // Dealt, and slid across the felt.
  blackjack: { curtain: "fan", act: [{ transform: "rotateY(0deg) translateY(0)" }, { transform: "rotateY(90deg) translateY(-7%)", offset: 0.45 }, { transform: "rotateY(-90deg) translateY(-7%)", offset: 0.45 }, { transform: "rotateY(0deg) translateY(0)" }], exit: [{ transform: "none", opacity: 1 }, { transform: "translateX(18%) rotate(14deg)", opacity: 0 }] },
  // Scribbled on in a hurry.
  drawit: { curtain: "circle", act: [{ transform: "none" }, { transform: "rotate(-9deg) scale(1.16, 0.86)", offset: 0.2 }, { transform: "rotate(7deg) scale(0.9, 1.15)", offset: 0.44 }, { transform: "rotate(-4deg) scale(1.06, 0.95)", offset: 0.7 }, { transform: "none" }], exit: [{ transform: "none", opacity: 1 }, { transform: "scale(0.6) rotate(-40deg)", opacity: 0 }] },
  // An answer on the board, flipping round with a bang.
  feud: { curtain: "rows", act: [{ transform: "rotateX(0deg)" }, { transform: "rotateX(90deg) scale(1.1)", offset: 0.4 }, { transform: "rotateX(-90deg) scale(1.1)", offset: 0.4 }, { transform: "rotateX(0deg)" }], exit: LEAVE_BIG },
  // The snap, and a kick through the uprights.
  gridiron: { curtain: "shutter", act: [{ transform: "none" }, { transform: "translateY(12%) rotate(-14deg) scale(1.05, 0.9)", offset: 0.4 }, { transform: "translateY(-6%) rotate(8deg) scale(0.96, 1.08)", offset: 0.75 }, { transform: "none" }], exit: [{ transform: "none", opacity: 1 }, { transform: "translateY(-14%) rotate(120deg) scale(0.6)", opacity: 0 }] },
  // In the water like a float.
  tidewater: { curtain: "wave", act: [{ transform: "none" }, { transform: "translateY(16%) rotate(-7deg)", offset: 0.24 }, { transform: "translateY(-8%) rotate(6deg)", offset: 0.52 }, { transform: "translateY(4%) rotate(-3deg)", offset: 0.78 }, { transform: "none" }], exit: [{ transform: "none", opacity: 1 }, { transform: "translateY(16%) rotate(-12deg)", opacity: 0 }] },
  // A Waystone catching light, one pixel step at a time.
  kithward: { curtain: "blocks", steps: 8, act: [{ transform: "none", opacity: 1 }, { transform: "scale(0.92)", opacity: 0.6, offset: 0.25 }, { transform: "scale(1.14)", opacity: 1, offset: 0.6 }, { transform: "none", opacity: 1 }], exit: LEAVE_BIG },
  // Bolted on, and hoisted.
  upcycle: { curtain: "shutter", act: [{ transform: "none" }, { transform: "rotate(16deg)", offset: 0.25 }, { transform: "rotate(16deg) scale(1.06)", offset: 0.38 }, { transform: "rotate(-3deg)", offset: 0.62 }, { transform: "scale(1.12, 0.88)", offset: 0.76 }, { transform: "none" }], exit: [{ transform: "none", opacity: 1 }, { transform: "translateY(-18%)", opacity: 0 }] },
  // Racked into place: slides down, latches with a click, and opens like cabinet doors.
  coldaisle: { curtain: "doors", act: [{ transform: "translateY(-10%)" }, { transform: "translateY(3%) scale(1.04, 0.96)", offset: 0.36 }, { transform: "translateY(0) scale(0.99, 1.02)", offset: 0.62 }, { transform: "none" }], exit: [{ transform: "none", opacity: 1 }, { transform: "translateY(12%) scale(0.9)", opacity: 0 }] },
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
      const p = part({ left: px(x), top: px(y), width: px(bw + 1), height: px(bh + 1) }, "scale(0)", "scale(0)", (Math.hypot(x + bw / 2 - at.x, y + bh / 2 - at.y) / far) * 180, (Math.hypot(x + bw / 2 - w / 2, y + bh / 2 - h / 2) / far) * 200);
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
const watchers = new Set<() => void>();
/** Told when a curtain goes up or comes down, so that nothing else drops in over it (TrophyNotice.tsx). */
export const onCurtain = (f: () => void) => { watchers.add(f); return () => void watchers.delete(f); };

const onScreen = (x: Element) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth; };
const within = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Plays the show and calls `open` behind the closed curtain. The curtain stays for as long as the page takes. False when there is
 * nothing to play it with (no icon, no browser): the caller then opens the game its own way.
 */
export function launchShow(gameType: string, open: () => void): boolean {
  if (typeof document === "undefined" || typeof document.body.animate !== "function" || running) return false;
  const tiles = [...document.querySelectorAll<HTMLElement>(`[data-morph="game:${CSS.escape(gameType)}"]`)];
  // The tile to lift off from. Scrolled away, there is none, and the icon arrives in the middle instead.
  const icon = tiles.find(onScreen);
  const pic = (icon ?? tiles[0])?.querySelector<HTMLImageElement>("img");
  const engine = getEngine(gameType);
  if (!pic || !engine) return false;
  const show = SHOWS[gameType] ?? SHOWS.jeopardy;
  const root = document.documentElement, calm = isReducedMotion(), few = root.dataset.motionAuto === "still";
  const w = innerWidth, h = innerHeight, r = pic.getBoundingClientRect();
  const restY = h * 0.36;
  const at = icon ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: w / 2, y: restY };

  const box = document.createElement("div");
  box.className = `ls${calm ? " is-calm" : ""}`;
  box.dataset.game = gameType;
  box.style.setProperty("--game", engine.appearance.accentColor);
  for (const [k, v] of Object.entries(gameFontStyle(gameType, "title"))) box.style.setProperty(k, String(v));
  const curtain = el("ls-curtain", box);
  const parts = calm ? [] : curtainOf(show.curtain, curtain, at, w, h);
  if (calm) el("ls-part", curtain).style.inset = "0";
  const glow = el("ls-glow", box);
  const bits = few || calm ? [] : Array.from({ length: 14 }, () => el("ls-bit", box));
  // The icon's box is as large as it gets, and starts small: scaled down it stays sharp, scaled up it would not.
  const big = Math.min(h * 0.36, w * 0.56), ratio = pic.naturalHeight / pic.naturalWidth || 1.14;
  const logo = el("ls-logo", box), inner = el("ls-act", logo);
  Object.assign(logo.style, { width: `${big / ratio}px`, height: `${big}px`, left: `${w / 2 - big / ratio / 2}px`, top: `${restY - big / 2}px` });
  const img = document.createElement("img");
  img.src = pic.currentSrc || pic.src;
  img.alt = "";
  inner.appendChild(img);
  // The loading sign and the name, one under the other below the icon.
  const load = el("ls-load", box), loadH = Math.min(h * 0.16, w * 0.3, 120);
  Object.assign(load.style, { top: `${restY + big / 2 + h * 0.03}px`, height: `${loadH}px` });
  load.innerHTML = `<svg viewBox="0 0 200 80" aria-hidden="true">${LOADERS[gameType] ?? LOADERS.jeopardy}</svg>`;
  const name = document.createElement("strong");
  name.className = "ls-name";
  name.style.top = `${restY + big / 2 + h * 0.05 + loadH}px`;
  [...engine.title].forEach((c) => (el("", name).textContent = c === " " ? "\u00a0" : c));
  box.appendChild(name);
  const note = document.createElement("span");
  note.className = "ls-note";
  note.setAttribute("role", "status");
  box.appendChild(note);
  // Where a press on a controller goes (padNav.ts), so that it never reaches the page under the curtain.
  const skip = document.createElement("button");
  Object.assign(skip, { type: "button", className: "ls-skip", tabIndex: -1 });
  skip.setAttribute("data-pad-go", "");
  skip.setAttribute("aria-label", `Opening ${engine.title}`);
  box.appendChild(skip);

  const all: Animation[] = [];
  const play = (n: HTMLElement, k: Keyframe[], o: KeyframeAnimationOptions) => { const a = n.animate(k, { fill: "both", ...o }); all.push(a); return a; };
  document.body.appendChild(box);
  root.dataset.launching = "";
  if (icon) icon.style.opacity = "0";

  const stepped = show.steps ? `steps(${show.steps})` : undefined;
  /** The curtain has met, and the page can change behind it. */
  const shutAt = calm ? 170 : Math.max(470, 60 + Math.max(0, ...parts.map((p) => p.wait)) + PART_MS);
  if (calm) {
    play(box, [{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
  } else {
    // Held inside the screen all the way, so that no part of the icon is ever cut off.
    const pose = (x: number, y: number, s: number, turn = 0) => {
      const hw = (big / ratio) * s * 0.55 + 2, hh = big * s * 0.55 + 2;
      return `translate(${within(x, Math.min(hw, w / 2), Math.max(w - hw, w / 2)) - w / 2}px, ${within(y, Math.min(hh, restY), Math.max(h - hh, restY)) - restY}px) scale(${s}) rotate(${turn}deg)`;
    };
    const small = icon ? Math.min(r.height / big, (r.width * ratio) / big) : 0.6, dx = at.x - w / 2, dy = at.y - restY;
    // A breath down before it jumps, and an arc, not a line.
    play(logo, [
      { transform: pose(at.x, at.y, small), opacity: icon ? 1 : 0, easing: "ease-out" },
      { transform: pose(at.x, at.y, small * 0.86), opacity: 1, offset: 0.16, easing: SMOOTH },
      { transform: pose(w / 2 + dx * 0.32, restY + dy * 0.5 - h * 0.03, small + (1 - small) * 0.66, dx < 0 ? 7 : -7), opacity: 1, offset: 0.66, easing: SPRING },
      { transform: pose(w / 2, restY, 1), opacity: 1 },
    ], { duration: 500 });
    for (const p of parts) play(p.node, p.shut, { duration: PART_MS, delay: 60 + p.wait, easing: stepped ?? SMOOTH });
    play(inner, show.act, { duration: 420, delay: 440, easing: stepped ?? "ease-in-out", fill: "none" });
    play(glow, [{ opacity: 0, transform: "scale(0.2)" }, { opacity: 1, transform: "scale(1.15)", offset: 0.4 }, { opacity: 0.7, transform: "scale(1)" }], { duration: 420, delay: 380, easing: "ease-out" });
    bits.forEach((b, i) => {
      const a = (i / bits.length) * Math.PI * 2 + (i % 2 ? 0.2 : -0.1), d = big * (0.72 + (i % 3) * 0.16);
      play(b, [{ opacity: 0, transform: "scale(0.2)" }, { opacity: 1, transform: `translate(${Math.cos(a) * d * 0.7}px, ${Math.sin(a) * d * 0.6}px) rotate(${i * 50}deg)`, offset: 0.4 }, { opacity: 0, transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) rotate(${i * 90}deg) scale(0.4)` }], { duration: 520, delay: 430 + (i % 4) * 14, easing: "cubic-bezier(0.1, 0.7, 0.3, 1)" });
    });
    play(load, [{ opacity: 0, transform: "translateY(20%)" }, { opacity: 1, transform: "none" }], { duration: 220, delay: 380 });
    [...name.children].forEach((c, i) => play(c as HTMLElement, [{ opacity: 0, transform: "translateY(70%) rotate(8deg)" }, { opacity: 1, transform: "none" }], { duration: 240, delay: 390 + i * 14, easing: SPRING }));
  }

  let opened = false, revealed = false, cancelled = false, readyFor = 0, openedAt = 0, hurried = false;
  const timers: number[] = [];
  const t0 = performance.now();
  const reveal = () => {
    if (revealed) return;
    revealed = true;
    window.clearInterval(watch);
    note.textContent = "";
    let ends: Promise<unknown>[];
    if (calm) {
      ends = [play(box, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 }).finished];
    } else {
      // The icon and all that goes with it are gone before the curtain moves, so none of it lies over the new page.
      play(inner, show.exit, { duration: 170, easing: stepped ?? LEAVE });
      for (const n of [load, name, glow, ...bits]) play(n, [{ opacity: n === glow ? 0.7 : n === load || n === name ? 1 : 0 }, { opacity: 0 }], { duration: 160, easing: LEAVE });
      ends = parts.map((p) => play(p.node, p.open, { duration: REVEAL_MS, delay: 160 + p.back, easing: stepped ?? SMOOTH }).finished);
    }
    // The game can be used once most of it can be seen.
    timers.push(window.setTimeout(() => { box.style.pointerEvents = "none"; skip.remove(); window.removeEventListener("keydown", key, true); }, calm ? 120 : 340));
    void Promise.allSettled(ends).then(end);
    // A page in the background stands still; it must not stay covered.
    timers.push(window.setTimeout(end, 2500));
  };
  const change = () => {
    if (opened || cancelled) return;
    opened = true;
    openedAt = performance.now();
    open();
    // The picture behind changes now too, while nobody can see it.
    delete root.dataset.launching;
    window.dispatchEvent(new Event("zuno:launch-end"));
  };
  // Ready means twice running with nothing still on its way. Timers, not frames: they go on in a page nobody is looking at.
  const look = () => {
    const now = performance.now();
    if (!opened) return;
    readyFor = document.querySelector(BUSY) || document.fonts?.status === "loading" ? 0 : readyFor + 1;
    if (now - openedAt > GIVE_UP_MS) return reveal();
    if (now - openedAt > SLOW_MS && !note.textContent) note.textContent = "Still loading";
    if (readyFor >= 3 && now - t0 >= (hurried ? shutAt + 60 : calm ? CALM_LEAST_MS : LEAST_MS)) reveal();
  };
  const hurry = () => {
    if (hurried || revealed) return;
    hurried = true;
    for (const a of all) a.updatePlaybackRate(2.4);
    if (!opened) timers.push(window.setTimeout(change, Math.max(0, (shutAt - (performance.now() - t0)) / 2.4)));
  };
  /** Back, before the page has changed: nothing is opened. */
  const cancel = () => {
    if (opened || cancelled) return;
    cancelled = true;
    delete root.dataset.launching;
    window.dispatchEvent(new Event("zuno:launch-end"));
    void play(box, [{ opacity: 1 }, { opacity: 0 }], { duration: 160 }).finished.then(end, end);
    timers.push(window.setTimeout(end, 400));
  };
  // No key gets through to the page under the curtain. Back, once the page is there, takes the curtain away and goes on to it.
  const key = (e: KeyboardEvent) => {
    if (e.key === "Escape" && opened && !e.repeat) return end();
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.key === "Escape" && !opened) cancel();
    else hurry();
  };
  function end() {
    if (running !== me) return;
    running = null;
    timers.forEach((t) => window.clearTimeout(t));
    window.clearInterval(watch);
    window.removeEventListener("keydown", key, true);
    // Playing did not leave the page after all (or it is back already): the icon is where it was.
    if (icon) icon.style.opacity = "";
    box.remove();
    watchers.forEach((f) => f());
  }
  const me = (running = { hurry });
  const watch = window.setInterval(look, 40);
  watchers.forEach((f) => f());
  window.addEventListener("keydown", key, true);
  skip.addEventListener("click", hurry);
  // The press that started this is still on its way up.
  timers.push(window.setTimeout(() => box.addEventListener("pointerdown", hurry), 120), window.setTimeout(change, shutAt));
  return true;
}
