import { afterEach, describe, expect, it, vi } from "vitest";
import { RETIRED } from "../src/lib/achievements";
import { sceneCrop } from "../src/components/console/TrophyArt";
import { CUSTOM_EMBLEMS, EMBLEMS } from "../src/components/console/trophyEmblems";
import { cleanCustom, onCustom, receiveCustom } from "../src/lib/customTrophies";
import { ACHIEVEMENTS } from "../src/lib/achievements";
import { addPlay, cleanStats, lastPlayed, playedAgo, playedFor } from "../src/lib/playStats";
import { closestNext, trophyCase } from "../src/lib/trophies";
import { noteFactor, SFX_NAMES } from "../src/lib/sfx";
import { neutralPad } from "../src/components/navigation/padNav";
import { askToQuit, closeSystemMenu, isSystemMenuOpen, openSystemMenu, QUIT_EVENT, subscribeSystemMenu } from "../src/lib/systemMenu";

describe("play time", () => {
  it("adds time and sessions to one game and leaves the others alone", () => {
    const a = addPlay({ rpg: { secs: 5, sessions: 1, last: 1 } }, "gridiron", 0, true, 10);
    const b = addPlay(a, "gridiron", 90, false, 20);
    expect(b).toEqual({ rpg: { secs: 5, sessions: 1, last: 1 }, gridiron: { secs: 90, sessions: 1, last: 20 } });
    expect(lastPlayed(b)).toBe("gridiron");
    expect(lastPlayed({})).toBeNull();
  });
  it("throws away anything that is not a count", () => {
    expect(cleanStats({ ok: { secs: 3, sessions: 2.7, last: 9 }, bad: { secs: "x", sessions: -1, last: NaN }, "no way": {}, n: null })).toEqual({ ok: { secs: 3, sessions: 2, last: 9 }, bad: { secs: 0, sessions: 0, last: 0 } });
    expect(cleanStats("nope")).toEqual({});
  });
  it("says it in words", () => {
    expect([20, 150, 3600, 5400, 67 * 3600 + 5].map(playedFor)).toEqual(["Under 1 min", "2 min", "1 h", "1.5 h", "67 h"]);
    const now = new Date(2026, 11, 26, 0, 30).getTime();
    expect(playedAgo(now - 3600_000, now)).toBe("Yesterday");
    expect(playedAgo(now - 60_000, now)).toBe("Today");
    expect(playedAgo(now - 5 * 86_400_000, now)).toBe("5 days ago");
  });
});

describe("trophies", () => {
  const all = Object.fromEntries(ACHIEVEMENTS.map((a, i) => [a.id, { count: a.goal, at: i + 1 }]));
  it("counts every achievement once and never loses a level", () => {
    const full = trophyCase(all);
    expect(Object.values(full.counts).reduce((x, y) => x + y)).toBe(ACHIEVEMENTS.length);
    let was = 0;
    for (let n = 0; n <= ACHIEVEMENTS.length; n++) {
      const c = trophyCase(Object.fromEntries(Object.entries(all).slice(0, n)));
      const at = c.level + c.toNext;
      expect(at).toBeGreaterThanOrEqual(was);
      expect(c.toNext).toBeLessThan(1);
      was = at;
    }
    expect(trophyCase({}).level).toBe(1);
  });
  it("offers what is nearest and nothing already won", () => {
    const next = closestNext({ "first-game": { count: 1, at: 1 }, marathon: { count: 49 }, regular: { count: 2 } }, 2);
    expect(next.map((x) => x.def.id)).toEqual(["marathon", "regular"]);
  });
});

describe("home sounds", () => {
  it("a row of tiles climbs a scale and turns back at the end instead of running off", () => {
    const up = Array.from({ length: 10 }, (_, i) => noteFactor(i));
    expect(up).toEqual([...up].sort((a, b) => a - b));
    expect(noteFactor(10)).toBeCloseTo(noteFactor(8));
    for (let i = -5; i < 60; i++) { expect(noteFactor(i)).toBeGreaterThan(0.6); expect(noteFactor(i)).toBeLessThan(2.3); }
  });
  it("has the voices the control center asks for", () => { for (const n of ["wake", "rest", "welcome"]) expect(SFX_NAMES).toContain(n); });
});

describe("control center", () => {
  afterEach(closeSystemMenu);
  it("tells whoever listens that it opened and closed", () => {
    const seen = vi.fn(), off = subscribeSystemMenu(() => seen(isSystemMenuOpen()));
    openSystemMenu("radio");
    closeSystemMenu();
    closeSystemMenu();
    off();
    expect(seen.mock.calls.flat()).toEqual([true, false]);
  });
  it("a game can go quietly, ask through Zuno, or ask by itself", () => {
    const target = new EventTarget();
    vi.stubGlobal("window", target);
    expect(askToQuit()).toBe(true);
    const q = { title: "Leave?", text: "It is lost.", label: "Quit" };
    const say = (e: Event) => void ((e as CustomEvent).detail.ask = q);
    target.addEventListener(QUIT_EVENT, say);
    expect(askToQuit()).toEqual(q);
    target.removeEventListener(QUIT_EVENT, say);
    target.addEventListener(QUIT_EVENT, (e) => e.preventDefault());
    expect(askToQuit()).toBe(false);
    vi.unstubAllGlobals();
  });
  it("hands games a controller with nothing pressed", () => {
    const p = neutralPad({ id: "x", index: 0, connected: true, mapping: "standard", timestamp: 1, axes: [1, -1], buttons: [{ pressed: true, touched: true, value: 1 }] } as unknown as Gamepad);
    expect(p.axes).toEqual([0, 0]);
    expect(p.buttons[0].pressed).toBe(false);
    expect(p.id).toBe("x");
  });
});

describe("Trophy pictures", () => {
  it("gives every trophy an emblem no other trophy has", () => {
    expect(ACHIEVEMENTS.filter((a) => !EMBLEMS[a.id]).map((a) => a.id)).toEqual([]);
    const all = ACHIEVEMENTS.length + RETIRED.length;
    expect(Object.keys(EMBLEMS).length).toBe(all);
    expect(new Set(Object.values(EMBLEMS)).size).toBe(all);
    // The place behind it is another one too.
    const spots = [...ACHIEVEMENTS, ...RETIRED].map((a) => sceneCrop(a.id)).filter(Boolean).map((c) => JSON.stringify(c));
    expect(new Set(spots).size).toBe(spots.length);
    const own = Object.values(CUSTOM_EMBLEMS);
    expect(new Set([...own, ...Object.values(EMBLEMS)]).size).toBe(own.length + all);
  });
});

describe("Trophies the admin makes", () => {
  const t = (tier: string, when = "now") => ({ label: "Night owl", text: "x", tier, emblem: "skull", when });
  it("keeps only well-formed ones", () => {
    expect(cleanCustom({ "c-a": t("secret"), "c-b": t("wood"), nope: t("gold"), "c-c": null, "c-d": { ...t("gold"), label: "" } }).map((x) => x.id)).toEqual(["c-a"]);
  });
  it("pops one meant for now at once, one meant for a login only then, and each only once", () => {
    const seen: string[] = [], off = onCustom((x) => seen.push(x.id));
    const all = { "c-now": t("secret"), "c-later": t("gold", "login") };
    receiveCustom(all, false);
    expect(seen).toEqual(["c-now"]);
    receiveCustom(all, true);
    receiveCustom(all, true);
    expect(seen).toEqual(["c-now", "c-later"]);
    off();
  });
});
