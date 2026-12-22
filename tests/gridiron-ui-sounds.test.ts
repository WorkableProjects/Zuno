import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cutPlayer, franchiseTag, hireCoach, newCareer, playThrough, promotePs, restructure, signToPs, toggleIR } from "../src/games/gridiron/gmCareer";
import type * as Audio from "../src/lib/audio";
import type * as Sfx from "../src/lib/sfx";
import type * as Manager from "../src/lib/audioManager";
import type * as Ui from "../src/games/gridiron/gmUiSfx";

/** Just enough of Web Audio to count what was asked for. Every node accepts everything. */
let voices = 0;
let contexts = 0;
const param = () => new Proxy({ value: 0 } as Record<string, unknown>, { get: (o, k) => (k === "value" ? o.value : () => undefined) });
const node = (): unknown => {
  const own: Record<string, unknown> = {};
  return new Proxy(own, {
    get: (o, k) => {
      if (k in o) return o[k as string];
      if (k === "connect") return (to: unknown) => to;
      if (k === "start") return () => { voices++; };
      if (["stop", "disconnect"].includes(k as string)) return () => undefined;
      return (o[k as string] = param());
    },
  });
};
class FakeContext {
  state = "running"; sampleRate = 8000; currentTime = 0; destination = node();
  constructor() { contexts++; }
  createBuffer(_: number, n: number) { const d = new Float32Array(Math.max(1, n)); return { getChannelData: () => d }; }
  createGain = node; createBiquadFilter = node; createDynamicsCompressor = node; createConvolver = node; createWaveShaper = node; createOscillator = node; createBufferSource = node; createDelay = node;
  resume() { return Promise.resolve(); }
}

/** A page with one control on it. `is` lists the selectors the control answers to. */
const control = (is: string[], extra: Record<string, unknown> = {}, attrs: Record<string, string> = {}) => {
  const el: Record<string, unknown> = { tagName: "BUTTON", innerText: "", parentElement: null, getAttribute: (k: string) => attrs[k] ?? null, hasAttribute: (k: string) => k in attrs, ...extra };
  const hit = (sel: string) => sel.split(",").some((s) => is.includes(s.trim()));
  el.matches = hit;
  el.closest = (sel: string) => (hit(sel) ? el : null);
  return el as unknown as Element;
};

let on: Record<string, Array<(e: unknown) => void>>;
let dialogs: number, mutated: () => void;
let audio: typeof Audio, sfx: typeof Sfx, manager: typeof Manager, ui: typeof Ui, board: typeof import("../src/lib/soundboard"), stop: () => void;
const fire = (type: string, e: object) => (on[type] ?? []).forEach((f) => f(e));
const click = (el: Element) => { fire("click", { target: el }); vi.advanceTimersByTime(30); };
/** Sources started while `run` happened. */
const heard = (run: () => void) => { const was = voices; run(); return voices - was; };
const wait = (ms = 400) => vi.advanceTimersByTime(ms);

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  voices = 0; contexts = 0; dialogs = 0; on = {};
  const store = new Map<string, string>([["zuno.welcomed", "1"]]);
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  const listen = (t: string, f: (e: unknown) => void) => void (on[t] ??= []).push(f);
  const drop = (t: string, f: (e: unknown) => void) => void (on[t] = (on[t] ?? []).filter((x) => x !== f));
  vi.stubGlobal("localStorage", storage);
  vi.stubGlobal("sessionStorage", storage);
  vi.stubGlobal("window", { AudioContext: FakeContext, setTimeout: (f: () => void, ms: number) => setTimeout(f, ms), clearTimeout, addEventListener: () => undefined, removeEventListener: () => undefined });
  vi.stubGlobal("document", { body: {}, addEventListener: listen, removeEventListener: drop, querySelectorAll: () => ({ length: dialogs }), querySelector: () => (dialogs ? {} : null) });
  vi.stubGlobal("MutationObserver", class { constructor(f: () => void) { mutated = f; } observe() {} disconnect() {} });
  audio = await import("../src/lib/audio");
  sfx = await import("../src/lib/sfx");
  manager = await import("../src/lib/audioManager");
  ui = await import("../src/games/gridiron/gmUiSfx");
  board = await import("../src/lib/soundboard");
  stop = manager.installAudioManager();
  wait(1000);
});
afterEach(() => { stop(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("a game's own sound set", () => {
  it("answers for the delegated listener while registered and lets go afterwards", () => {
    const play = vi.fn(() => true), off = sfx.registerSfxSet({ play });
    const b = control(["button"]);
    expect(heard(() => click(b))).toBe(0);
    expect(play).toHaveBeenCalledExactlyOnceWith("click", b);
    off();
    wait();
    expect(heard(() => click(b))).toBeGreaterThan(0);
    expect(play).toHaveBeenCalledTimes(1);
    expect(sfx.activeSfxSet()).toBeNull();
  });
  it("covers sounds the app plays itself, and passes on what it declines", () => {
    const off = sfx.registerSfxSet({ play: (n) => n !== "airhorn" });
    expect(heard(() => sfx.playSfx("navigate"))).toBe(0);
    expect(heard(() => sfx.playSfx("airhorn"))).toBeGreaterThan(0);
    off();
  });
  it("never falls back to Zuno when a set throws", () => {
    const off = sfx.registerSfxSet({ play: () => { throw new Error("no"); } });
    expect(heard(() => sfx.playSfx("click"))).toBe(0);
    off();
  });
  it("removes the right set whatever order they leave in, twice over", () => {
    const a = vi.fn(() => true), b = vi.fn(() => true);
    const offA = sfx.registerSfxSet({ play: a }), offB = sfx.registerSfxSet({ play: b });
    offA(); offA();
    sfx.playSfx("click");
    expect(b).toHaveBeenCalledTimes(1);
    offB();
    expect(sfx.activeSfxSet()).toBeNull();
  });
});

describe("Gridiron's set", () => {
  let off: () => void;
  beforeEach(() => { off = sfx.registerSfxSet(ui.gmUiSet); });
  afterEach(() => off());

  it("has a design for every cue it can be asked for", () => {
    const names = new Set<string>(ui.GM_UI_NAMES);
    for (const n of ["hover", "press", "confirm", "back", "tab", "toggleOn", "toggleOff", "step", "blocked", "sheetOpen", "sheetClose", "save", "advance", "sign", "release", "tradeYes", "tradeNo", "counter", "pickIn", "swap", "lockIn", "playSaved", "news", "award", "title"]) expect(names).toContain(n);
    for (const n of sfx.SFX_NAMES) { const cue = ui.cueFor(n); if (cue) expect(names).toContain(cue); }
    for (const s of ["title", "award", "hall", "ability", "upgrade", "hired", "season", "fired"]) expect(names).toContain(ui.sceneCue(s));
  });
  it("makes a sound for every cue on the one shared context", () => {
    for (const n of ui.GM_UI_NAMES) { wait(5000); expect(heard(() => ui.gmUi(n)), n).toBeGreaterThan(0); }
    expect(contexts).toBe(1);
  });
  it("remaps every Zuno voice instead of falling back", () => {
    expect(sfx.SFX_NAMES.filter((n) => ui.cueFor(n) === null)).toEqual([]);
  });
  it("remaps every soundboard cue to the Gridiron palette", () => {
    for (const n of ["airhorn", "applause", "boing", "drumroll", "rimshot", "sadTrombone", "win", "wrong"] as const) {
      expect(ui.cueFor(n)).not.toBeNull();
      expect(ui.GM_UI_NAMES).toContain(ui.cueFor(n));
    }
  });
  it("sends soundboard presses through the Gridiron set instead of a clip", () => {
    wait(5000);
    expect(heard(() => board.playBoardSound("airhorn"))).toBeGreaterThan(0);
  });
  it("tells controls apart", () => {
    expect(ui.cueFor("click", control(["button", ".gx-tabs button"]))).toBe("tab");
    expect(ui.cueFor("select", control(["[role=tab]"]))).toBe("tab");
    expect(ui.cueFor("click", control(["button", ".gx-btn.is-main"]))).toBe("confirm");
    expect(ui.cueFor("click", control(["button", ".gp-card-btn"]))).toBe("lockIn");
    expect(ui.cueFor("click", control(["button"]))).toBe("press");
    expect(ui.cueFor("open")).toBe("message");
    dialogs = 1;
    expect(ui.cueFor("open")).toBe("sheetOpen");
  });
  it("plays one sound per press: a cue for what happened silences the press", () => {
    const b = control(["button"]);
    const alone = heard(() => { ui.gmUi("tradeYes"); });
    wait(1000);
    expect(heard(() => { fire("click", { target: b }); ui.gmUi("tradeYes"); vi.advanceTimersByTime(30); })).toBe(alone);
    wait(1000);
    // A dialog opening from a press counts once too.
    const open = heard(() => { dialogs = 1; mutated(); });
    wait(1000);
    dialogs = 0;
    mutated();
    wait(1000);
    expect(heard(() => { fire("click", { target: b }); dialogs = 1; mutated(); vi.advanceTimersByTime(30); })).toBe(open);
  });
  it("rate-limits repeats and lets small cues give way", () => {
    ui.gmUi("save");
    expect(heard(() => { ui.gmUi("save"); ui.gmUi("tab"); })).toBe(0);
    wait(1000);
    expect(heard(() => ui.gmUi("save"))).toBeGreaterThan(0);
  });
  it("respects data-sfx=none, disabled controls and the corner controls", () => {
    for (const el of [control(["button", "[data-sfx]"], {}, { "data-sfx": "none" }), control(["button"], { disabled: true }), control(["button", ".corner"])]) {
      wait();
      expect(heard(() => click(el))).toBe(0);
    }
  });
  it("ticks its own tabs on hover and leaves other buttons quiet", () => {
    const over = (el: Element) => fire("pointerover", { pointerType: "mouse", target: el });
    expect(heard(() => over(control([".gx-tabs button"])))).toBeGreaterThan(0);
    wait();
    expect(heard(() => over(control(["button"])))).toBe(0);
  });
  it("is silent with effects off, muted or at zero volume", () => {
    const b = control(["button"]);
    const all = () => { wait(5000); for (const n of ui.GM_UI_NAMES) ui.gmUi(n); click(b); };
    sfx.setSfxEnabled(false);
    expect(heard(all)).toBe(0);
    sfx.setSfxEnabled(true);
    audio.setMuted(true);
    expect(heard(all)).toBe(0);
    audio.setMuted(false);
    audio.setVolume(0);
    expect(heard(all)).toBe(0);
    audio.setVolume(0.7);
    expect(heard(all)).toBeGreaterThan(0);
  });
});

describe("roster answers", () => {
  it("reads success and refusal from the messages the game really gives", () => {
    const c = newCareer({ seed: 7, teamId: 2, coachName: "T", slot: 1 });
    const mine = Object.values(c.players).filter((p) => p.teamId === 2 && !p.ps), cue = (m: string) => ui.answerCue(m);
    const long = mine.find((p) => p.contract.years.length > 2 && p.contract.years[0].cap > 12)!, short = mine.find((p) => p.contract.years.length === 1)!;
    expect(cue(restructure(c, long.id))).toBe("confirm");
    expect(cue(restructure(c, short.id))).toBe("blocked");
    expect(cue(franchiseTag(c, short.id))).toBe("blocked");
    c.phase = "resign";
    expect(cue(franchiseTag(c, short.id))).toBe("sign");
    expect(cue(franchiseTag(c, mine.find((p) => p.contract.years.length === 1 && p !== short)!.id))).toBe("blocked");
    expect(cue(toggleIR(c, long.id))).toBe("blocked");
    expect(cue(playThrough(c, long.id))).toBe("blocked");
    expect(cue(hireCoach(c, c.coachPool[0].id))).toBe("sign");
    const ps = Object.values(c.players).find((p) => p.teamId === 2 && p.ps)!;
    expect(cue(promotePs(c, ps.id))).toBe("blocked");
    expect(cue(cutPlayer(c, long.id))).toBe("release");
    expect(cue(promotePs(c, ps.id))).toBe("confirm");
    const young = Object.values(c.players).find((p) => p.teamId === null && p.yrs <= 3)!;
    expect(["sign", "blocked"]).toContain(cue(signToPs(c, young.id)));
    for (const m of [undefined, "", "Trade accepted.", "Week 4", "The draft is complete.", "The 2027 season begins.", "Final: NYC 20, BOS 17"]) expect(ui.answerCue(m)).toBeNull();
  });
});
