/**
 * Any controller through any menu. The stick or the arrows go to the nearest control that way, X presses it, Circle goes back,
 * L1 and R1 change section or tab, L2 and R2 change the smaller tabs, and the right stick scrolls. Menus that read the controller
 * themselves say so with `claimPad`, and this keeps its hands off for as long as they are there.
 */
import { useEffect } from "react";
import { isSystemMenuOpen, openSystemMenu, closeSystemMenu, subscribeSystemMenu } from "../../lib/systemMenu";
import { inHand } from "../../lib/pads";
import "./padNav.css";

export type Dir = "left" | "right" | "up" | "down";
interface Box { left: number; top: number; right: number; bottom: number }

/** Picks the best next stop from rectangles alone, so it can be tested without a browser. */
export function nearest(from: Box, to: Box[], dir: Dir): number {
  const cx = (from.left + from.right) / 2, cy = (from.top + from.bottom) / 2;
  let best = -1, score = Infinity;
  to.forEach((r, i) => {
    const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2;
    const ahead = dir === "right" ? r.left - from.right : dir === "left" ? from.left - r.right : dir === "down" ? r.top - from.bottom : from.top - r.bottom;
    const forward = dir === "right" ? x - cx : dir === "left" ? cx - x : dir === "down" ? y - cy : cy - y;
    if (forward <= 1 || ahead < -Math.min(12, (dir === "left" || dir === "right" ? from.right - from.left : from.bottom - from.top) / 2)) return;
    const overlap = dir === "left" || dir === "right" ? Math.min(from.bottom, r.bottom) - Math.max(from.top, r.top) : Math.min(from.right, r.right) - Math.max(from.left, r.left);
    const side = dir === "left" || dir === "right" ? Math.abs(y - cy) : Math.abs(x - cx);
    // Sideways stays in its own row for as long as there is something in it.
    const s = Math.max(0, ahead) + (overlap > 0 ? side * 0.25 : side * 2.2 + (dir === "left" || dir === "right" ? 5000 : 60));
    if (s < score) { score = s; best = i; }
  });
  return best;
}

const STOPS = 'button:not([disabled]), a[href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex="0"]';
const seen = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return r.width > 1 && r.height > 1 && !el.closest("[inert],[hidden]") && getComputedStyle(el).visibility !== "hidden";
};
/** One of a set (a tab, a radio button) is left out of the Tab order, but a stick has to be able to reach it. */
const reachable = (e: HTMLElement) => e.tabIndex >= 0 || /^(tab|radio)$/.test(e.getAttribute("role") ?? "");

/** What is on top right now: an open dialog, or else the page. */
export function padRoot(page: HTMLElement = document.body): HTMLElement {
  const open = Array.from(document.querySelectorAll<HTMLElement>('[data-nav-scope], [aria-modal="true"]')).filter((e) => !e.closest("[inert],[hidden]") && e.getClientRects().length > 0);
  return open[open.length - 1] ?? page;
}
const stopsIn = (root: HTMLElement) => Array.from(root.querySelectorAll<HTMLElement>(STOPS)).filter((e) => reachable(e) && seen(e) && !(e.getAttribute("role") === "region" && e.scrollWidth <= e.clientWidth + 1));
function go(el: HTMLElement) {
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: "nearest", inline: "nearest" });
  // Under a bar that stays put it is on the page but not in sight: bring it out from there.
  const b = el.getBoundingClientRect(), over = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2);
  if (over && !el.contains(over) && !over.contains(el) && !bar(el)) el.scrollIntoView({ block: "center", inline: "nearest" });
}
/** The bar that stays put while the page scrolls, if this is in one. */
function bar(el: HTMLElement): HTMLElement | null {
  for (let e: HTMLElement | null = el; e && e !== document.body; e = e.parentElement) {
    // A layer over the whole screen is a page, not a bar.
    if (/fixed|sticky/.test(getComputedStyle(e).position) && e.clientHeight < innerHeight * 0.5) return e;
  }
  return null;
}

/** Sets a field the way a hand would, so that whoever listens hears it. */
function put(el: HTMLInputElement | HTMLSelectElement, value: string) {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}
/** Left and right turn a slider or a list to its next value. */
function turn(el: Element | null, dir: Dir): boolean {
  if (dir !== "left" && dir !== "right") return false;
  const by = dir === "right" ? 1 : -1;
  if (el instanceof HTMLSelectElement) {
    let i = el.selectedIndex + by;
    while (el.options[i]?.disabled) i += by;
    if (el.options[i]) put(el, el.options[i].value);
    return true;
  }
  if (el instanceof HTMLInputElement && (el.type === "range" || el.type === "number")) {
    const step = Number(el.step) || 1, lo = el.min === "" ? -Infinity : Number(el.min), hi = el.max === "" ? Infinity : Number(el.max);
    const jump = Number.isFinite(hi - lo) ? Math.max(step, Math.round((hi - lo) / 25 / step) * step) : step;
    put(el, String(Math.min(hi, Math.max(lo, Number((Number(el.value) + by * jump).toFixed(6))))));
    return true;
  }
  return false;
}
const key = (el: Element, k: string) => !el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
/** A handle that has been picked up: the arrows move it, not the focus, until it is let go. */
let grabbed: Element | null = null;
const isHandle = (el: Element | null) => !!el?.matches('[role="slider"]:not(input), [data-pad-keys]');

export function movePad(dir: Dir, root: HTMLElement = padRoot()): boolean {
  const here = document.activeElement as HTMLElement | null;
  if (grabbed && grabbed === here) { key(grabbed, `Arrow${dir[0].toUpperCase()}${dir.slice(1)}`); return true; }
  grabbed = null;
  if (here && root.contains(here) && turn(here, dir)) return true;
  const stops = stopsIn(root);
  if (!stops.length) return false;
  if (!here || here === document.body || !root.contains(here) || !seen(here)) { go(stops.find((s) => s.hasAttribute("data-nav-default")) ?? stops[0]); return true; }
  // From such a bar, only what is in sight counts: the page goes on underneath it.
  const from = bar(here), sight = (s: HTMLElement) => { const b = s.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight; };
  const rest = stops.filter((s) => s !== here && !s.contains(here) && (!from || from.contains(s) || sight(s)));
  const i = nearest(here.getBoundingClientRect(), rest.map((e) => e.getBoundingClientRect()), dir);
  if (i < 0) return false;
  go(rest[i]);
  return true;
}
export function pressPad(root: HTMLElement = padRoot()) {
  const el = document.activeElement as HTMLElement | null;
  // A cutscene is on: the press is for its way out, whatever was chosen on the page behind it.
  const out = isSystemMenuOpen() ? undefined : Array.from(document.querySelectorAll<HTMLElement>("[data-pad-go]")).filter(seen).pop();
  if (out && !(el instanceof HTMLButtonElement && out.parentElement?.contains(el))) { out.click(); return; }
  if (!el || el === document.body || !root.contains(el)) {
    // Nothing is chosen yet. A screen that waits for any key takes this one; otherwise the first control lights up.
    if (!key(document.body, "Enter") && stopsIn(root).length) movePad("down", root);
    return;
  }
  if (isHandle(el)) { grabbed = grabbed === el ? null : el; return; }
  if (el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && !/^(checkbox|radio|button|submit|file|color)$/.test(el.type)) || el instanceof HTMLTextAreaElement) return;
  el.click();
}
export function backPad() {
  if (grabbed) { grabbed = null; return; }
  const el = document.activeElement ?? document.body;
  key(el, "Escape");
}
/** The next one in a set of tabs: the page's sections, or whatever tabs are on top. */
export function stepTabs(by: 1 | -1, root: HTMLElement = padRoot(), which = '[data-pad-tabs], [role="tablist"]'): boolean {
  const set = Array.from(root.querySelectorAll<HTMLElement>(which)).find((e) => seen(e));
  if (!set) return false;
  const list = Array.from(set.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]')).filter((e) => seen(e) && !e.hasAttribute("data-pad-skip"));
  if (list.length < 2) return false;
  const at = list.findIndex((e) => e.getAttribute("aria-current") === "page" || e.getAttribute("aria-current") === "true" || e.getAttribute("aria-selected") === "true");
  const to = list[(Math.max(0, at) + by + list.length) % list.length];
  to.click();
  to.scrollIntoView({ block: "nearest", inline: "nearest" });
  return true;
}
/** Slides whatever can be slid: the box the focus is in, or the page. */
function scroll(x: number, y: number) {
  let el: HTMLElement | null = (document.activeElement as HTMLElement | null) ?? null;
  const can = (e: HTMLElement) => { const o = getComputedStyle(e); return (Math.abs(y) > Math.abs(x) ? e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(o.overflowY) : e.scrollWidth > e.clientWidth + 2 && /auto|scroll/.test(o.overflowX)); };
  while (el && el !== document.body && !can(el)) el = el.parentElement;
  if (!el || el === document.body) el = Array.from(padRoot().querySelectorAll<HTMLElement>("*")).find((e) => e.clientHeight > innerHeight * 0.4 && can(e)) ?? (document.scrollingElement as HTMLElement);
  el?.scrollBy(x, y);
}

let owners = 0;
/** Takes the controller for a menu of its own. Call what it returns to give it back. */
export function claimPad(): () => void {
  owners++;
  let done = false;
  return () => { if (!done) { done = true; owners--; } };
}

/**
 * While the control center is open the controller belongs to it. Every game reads `navigator.getGamepads` itself, so for that time
 * they are handed the same controllers with nothing pressed; when it closes, that goes on until every button has been let go, so
 * the press that closed it does nothing in the game.
 */
const NEUTRAL: GamepadButton = { pressed: false, touched: false, value: 0 };
export const neutralPad = (p: Gamepad): Gamepad => ({ id: p.id, index: p.index, connected: p.connected, mapping: p.mapping, timestamp: p.timestamp, axes: p.axes.map(() => 0), buttons: p.buttons.map(() => NEUTRAL) }) as unknown as Gamepad;
let realPads: (() => (Gamepad | null)[]) | null = null;
function guardPads(): () => void {
  const real = navigator.getGamepads.bind(navigator);
  let holding = isSystemMenuOpen();
  realPads = real;
  const off = subscribeSystemMenu(() => { if (isSystemMenuOpen()) holding = true; });
  navigator.getGamepads = () => {
    const pads = real();
    if (holding && !isSystemMenuOpen() && !Array.from(pads).some((p) => p?.buttons.some((b) => b.pressed))) holding = false;
    return holding ? Array.from(pads, (p) => p && neutralPad(p)) : pads;
  };
  return () => { off(); delete (navigator as { getGamepads?: unknown }).getGamepads; realPads = null; };
}
/** The button in the middle (PS, Xbox), where the browser passes it on. */
const HOME_BUTTON = 16;

/** Repeats while held, after a moment. */
const FIRST = 380, AGAIN = 120;
/** Installs the one reader for every menu. Call once, at the app root. Costs nothing until a controller is connected. */
export function usePadNav() {
  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.getGamepads) return;
    const unguard = guardPads();
    let id = 0, was = 0;
    const held = new Map<string, number>();
    const pads = () => inHand(realPads?.() ?? navigator.getGamepads());
    const lit = (on: boolean) => { if (on) document.documentElement.dataset.pad = ""; else delete document.documentElement.dataset.pad; };
    const act: Record<string, () => void> = {
      b16: () => (isSystemMenuOpen() ? closeSystemMenu() : openSystemMenu()),
      b0: () => pressPad(), b1: backPad, b4: () => void stepTabs(-1), b5: () => void stepTabs(1), b6: () => void stepTabs(-1, undefined, '[role="tablist"]'), b7: () => void stepTabs(1, undefined, '[role="tablist"]'),
      up: () => void movePad("up"), down: () => void movePad("down"), left: () => void movePad("left"), right: () => void movePad("right"),
    };
    const look = () => {
      const p = pads()[0], t = performance.now();
      if (!p) { window.clearInterval(id); id = 0; return; }
      const dt = Math.min(0.05, (t - was) / 1000);
      was = t;
      const [x = 0, y = 0, rx = 0, ry = 0] = p.axes, on = (i: number) => !!p.buttons[i]?.pressed;
      const now: Record<string, boolean> = { b16: on(HOME_BUTTON), b0: on(0), b1: on(1), b4: on(4), b5: on(5), b6: on(6), b7: on(7), up: on(12) || y < -0.6, down: on(13) || y > 0.6, left: on(14) || x < -0.6, right: on(15) || x > 0.6 };
      for (const k of Object.keys(now)) {
        const next = held.get(k);
        if (!now[k]) { held.delete(k); continue; }
        if (next !== undefined && (k[0] === "b" || t < next)) continue;
        held.set(k, t + (next === undefined ? FIRST : AGAIN));
        lit(true);
        if (k === "b16" || !owners || isSystemMenuOpen()) act[k]();
      }
      if ((!owners || isSystemMenuOpen()) && (Math.abs(rx) > 0.25 || Math.abs(ry) > 0.25)) { lit(true); scroll(rx * 1100 * dt, ry * 1100 * dt); }
    };
    // More often than pictures are drawn: a quick tap on a slow computer is still a tap.
    const start = () => { if (!id) id = window.setInterval(look, 8); };
    const mouse = (e: PointerEvent) => { if (e.movementX || e.movementY || e.type === "pointerdown") lit(false); };
    window.addEventListener("gamepadconnected", start);
    window.addEventListener("pointermove", mouse);
    window.addEventListener("pointerdown", mouse);
    if (pads().length) start();
    return () => {
      unguard();
      window.removeEventListener("gamepadconnected", start);
      window.removeEventListener("pointermove", mouse);
      window.removeEventListener("pointerdown", mouse);
      window.clearInterval(id);
      lit(false);
    };
  }, []);
}
