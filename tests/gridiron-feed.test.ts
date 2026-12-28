import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { feedPad, setKeyPlay } from "../src/games/gridiron/control/playPad";
import { bit, PadReader, type PadState } from "../src/games/gridiron/sim/control/pad";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
describe("a quick tap", () => {
  const page = new EventTarget();
  // A page that never gets to draw: no picture ever comes.
  beforeEach(() => { vi.stubGlobal("requestAnimationFrame", () => 1); vi.stubGlobal("cancelAnimationFrame", () => undefined); vi.stubGlobal("window", page); });
  afterEach(() => { setKeyPlay(false); vi.unstubAllGlobals(); });
  it("is heard on a controller even when no picture is drawn in between", async () => {
    const pad = { id: "Xbox Wireless Controller (Vendor: 045e)", connected: true, timestamp: 1, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }, heard: PadState[] = [];
    vi.stubGlobal("navigator", { getGamepads: () => [pad] });
    const stop = feedPad((s) => heard.push(s));
    await wait(40);
    pad.buttons[1] = { pressed: true, value: 1 };
    await wait(60);
    pad.buttons[1] = { pressed: false, value: 0 };
    await wait(40);
    stop();
    expect(heard.map((s) => (s.b & bit("circle")) !== 0)).toEqual([false, true, false]);
  });
  it("is heard on the keyboard even when it goes down and up at once", () => {
    vi.stubGlobal("navigator", { getGamepads: () => [] });
    setKeyPlay(true);
    const heard: PadState[] = [], stop = feedPad((s) => heard.push(s)), r = new PadReader();
    for (const type of ["keydown", "keyup"]) page.dispatchEvent(Object.assign(new Event(type), { code: "KeyL" }));
    stop();
    expect(heard.flatMap((s) => r.read(s, 1)).map((e) => e.k)).toEqual(["down", "up"]);
  });
});
