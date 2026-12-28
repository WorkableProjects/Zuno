import { describe, expect, it, vi } from "vitest";

const fakeParam = () => ({
  value: 0,
  setValueAtTime() {},
  setTargetAtTime() {},
  linearRampToValueAtTime() {},
  exponentialRampToValueAtTime() {},
  cancelScheduledValues() {},
});

const fakeNode = () => {
  const node: any = {
    gain: fakeParam(),
    frequency: fakeParam(),
    delayTime: fakeParam(),
    pan: fakeParam(),
    Q: fakeParam(),
    type: "",
    buffer: null,
    connect() { return node; },
    disconnect() {},
  };
  return node;
};

const stopped: any[] = [];
const ac: any = {
  sampleRate: 48000,
  currentTime: 0,
  state: "running",
  createGain: () => fakeNode(),
  createBiquadFilter: () => fakeNode(),
  createConvolver: () => fakeNode(),
  createDelay: () => fakeNode(),
  createStereoPanner: () => fakeNode(),
  createOscillator: () => {
    const n = fakeNode();
    n.frequency = fakeParam();
    n.start = () => {};
    n.stop = () => stopped.push(n);
    return n;
  },
  createBufferSource: () => {
    const n = fakeNode();
    n.playbackRate = fakeParam();
    n.start = () => {};
    n.stop = () => stopped.push(n);
    return n;
  },
  createBuffer: (_channels: number, frames: number) => ({
    duration: frames / 48000,
    getChannelData: () => new Float32Array(frames),
  }),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
};

vi.mock("../src/lib/audio", () => ({
  getVolume: () => 0.8,
  isMuted: () => false,
  subscribeMuted: (fn: () => void) => () => {},
}));

vi.mock("../src/lib/sfx", () => ({
  getSfxContext: () => ac,
  isSfxEnabled: () => true,
  openSfxBed: (_level: number) => {
    const out = fakeNode();
    return { ac, out, stop: vi.fn() };
  },
  subscribeSfx: (_fn: () => void) => () => {},
  noiseSrc: (context: any) => context.createBufferSource(),
}));

vi.mock("../src/games/gridiron/gmSamples", () => ({ loadClips: () => Promise.resolve(), clip: () => ({ duration: 4 }), playClip: () => null }));

import { wallOf } from "../src/games/gridiron/gmAmbience";
import { GROUND } from "../src/games/gridiron/gmGround";
import { LINES } from "../src/games/gridiron/gmShouts";
import { crowdMood, parseSoundLevel, StadiumSound, detailFor, type Scene } from "../src/games/gridiron/gmAmbience";
import { cuesFor, heard, placed } from "../src/games/gridiron/gmFieldSfx";
import type { PlayScript, PlaySpec } from "../src/games/gridiron/gmTypes";

const scene = (o: Partial<Scene> = {}): Scene => ({
  phase: "presnap", kick: false, poss: 0, down: 1, ballOn: 30,
  quarter: 2, clock: 600, score: [0, 0], market: "Medium", playoff: false, neutral: false,
  ...o,
});

describe("gridiron stadium sound", () => {
  it("computes crowd mood from possession, down, field position, score and game state", () => {
    const base = crowdMood(scene({ phase: "live" }));
    const third = crowdMood(scene({ poss: 1, down: 3, ballOn: 85 }));
    const homeAtLine = crowdMood(scene({ poss: 0, phase: "presnap" }));
    expect(third.level).toBeGreaterThan(base.level);
    expect(third.tension).toBeGreaterThan(base.tension);
    expect(homeAtLine.level).toBeLessThan(base.level);
    expect(crowdMood(scene({ phase: "break" })).level).toBeLessThan(base.level);
  });

  it("maps on-field events to field and crowd cues, including tips", () => {
    const frames = Array.from({ length: 20 }, () => {
      const f = new Float32Array(46);
      f[44] = 60;
      f[45] = 26.7;
      return f;
    });
    const script: PlayScript = {
      dt: 0.1, frames, ballHeight: Array(20).fill(1), ball: Array(20).fill("held"),
      carrier: Array(20).fill(-1),
      events: [
        { t: 0, kind: "snap", text: "Snap", at: [60, 26.7] },
        { t: 1.2, kind: "throw", text: "Throw", at: [58, 20] },
        { t: 2.4, kind: "tip", text: "Tip", at: [63, 20] },
        { t: 2.8, kind: "incomplete", text: "Incomplete", at: [64, 20] },
        { t: 3.0, kind: "whistle", text: "Whistle", at: [64, 20] },
      ],
      reads: [], routes: [], blocks: [], zones: [], labels: [], names: [], positions: [], finalX: 64, spotY: 26.7,
    };
    const spec = {
      dir: 1, los: 50, special: null, off: { type: "pass" }, outcome: { kind: "incomplete", yards: 0, airYards: 20, deflected: true },
    } as unknown as PlaySpec;
    const cues = cuesFor({ script, spec, poss: 0, down: 3 });
    expect(cues.map((c) => c.name)).toContain("snap");
    expect(cues.map((c) => c.name)).toContain("throw");
    expect(cues.map((c) => c.name)).toContain("tip");
    expect(cues.map((c) => c.name)).toContain("bounce");
    expect(cues.map((c) => c.name)).toContain("whistle");
  });

  it("keeps replay and high-speed reactions from re-firing live crowd sounds", () => {
    const cue = { t: 1, name: "cheer" as const, power: 0.8 };
    expect(heard(cue, false, 1)).toBe(false);
    expect(heard({ t: 1, name: "hit", power: 0.8 }, false, 1)).toBe(true);
    expect(heard({ t: 1, name: "step", power: 0.8 }, true, 2)).toBe(false);
    const pos = placed([70, 40], [60, 26.7], "behind", 1);
    expect(pos.pan).toBeGreaterThan(0);
  });

  it("starts, stops and restarts safely, and off wins over mute state", async () => {
    vi.stubGlobal("window", { localStorage: { getItem: () => null, setItem: () => {} } });
    vi.stubGlobal("document", {
      hidden: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    const sound = new StadiumSound();
    sound.enter("Clear", "full");
    // The recordings arrive first.
    expect(sound.playing).toBe(false);
    await Promise.resolve();
    await Promise.resolve();
    expect(sound.playing).toBe(true);
    sound.setLevel("off");
    expect(sound.playing).toBe(false);
    sound.setLevel("full");
    expect(sound.playing).toBe(true);
    sound.leave();
    expect(sound.playing).toBe(false);
    vi.unstubAllGlobals();
  });

  it("skips cues behind the playhead and clears replay cue rate history", () => {
    const sound = new StadiumSound();
    const fired: string[] = [];
    (sound as any).fire = (c: { name: string }) => fired.push(c.name);
    sound.load([
      { t: 0.2, name: "snap", power: 0.6 },
      { t: 1.0, name: "hit", power: 0.8 },
    ], 0, { live: true, dir: 1 });
    sound.time(1.5);
    expect(fired).toEqual([]);
    sound.load([{ t: 0.4, name: "turf", power: 0.7 }], 0, { live: false, dir: 1 });
    sound.time(0);
    sound.time(0.35);
    expect(fired).toEqual(["turf"]);
  });

  it("holds what follows a big hit back for as long as the picture catches, and not when big hits are off", () => {
    const sound = new StadiumSound(), waits: number[] = [];
    (sound as any).fire = (_: unknown, wait: number) => waits.push(wait);
    const go = () => { sound.load([{ t: 2.1, name: "ohh", power: 1 }], 0, { live: true, dir: 1 }); sound.time(1.5); sound.time(1.98); };
    go();
    sound.catches([{ t: 2, kind: "hit", power: 1, who: 15, on: 6 }]);
    go();
    expect(waits[0]).toBeCloseTo(0.12, 6);
    expect(waits[1]).toBeGreaterThan(0.35);
  });

  it("picks what is heard between plays, exposes the and preference parser", () => {
    expect(parseSoundLevel("off")).toBe("off");
    expect(parseSoundLevel("low")).toBe("low");
    expect(parseSoundLevel("other")).toBe("full");
    expect(detailFor({ level: 0.8, bright: 0.8, tension: 0.8 }, "presnap", 0.1)).toBe("cheer");
    expect(detailFor({ level: 0.5, bright: 0.3, tension: 0 }, "between", 0.05)).toBe("drums");
    expect(detailFor({ level: 0.5, bright: 0.3, tension: 0 }, "between", 0.15)).toBe("voice");
    expect(detailFor({ level: 0.5, bright: 0.3, tension: 0 }, "between", 0.25)).toBe("fan");
    expect(detailFor({ level: 0.5, bright: 0.3, tension: 0 }, "between", 0.6)).toBe("easy");
    expect(detailFor({ level: 0.8, bright: 0.8, tension: 0.8 }, "presnap", 0.5)).toBe("tense");
    expect(detailFor({ level: 0.5, bright: 0.3, tension: 0 }, "between", 0.45)).toBe("beat");
    expect(detailFor({ level: 0.5, bright: 0.3, tension: 0 }, "between", 0.9)).toBe(null);
    expect(detailFor({ level: 0.8, bright: 0.8, tension: 0.8 }, "live", 0.1)).toBe(null);
  });
});

describe("a third down at home", () => {
  const scene = (more: Partial<Scene>): Scene => ({ phase: "presnap", kick: false, poss: 1, down: 1, ballOn: 40, quarter: 2, clock: 600, score: [7, 7], market: "Medium", playoff: false, neutral: false, ...more });
  it("brings the whole ground up, and nothing else does", () => {
    const third = crowdMood(scene({ down: 3 })), first = crowdMood(scene({})), ours = crowdMood(scene({ down: 3, poss: 0 }));
    expect(third.level).toBeGreaterThan(first.level + 0.25);
    expect(wallOf(third)).toBeGreaterThan(0.3); expect(wallOf(first)).toBe(0); expect(wallOf(ours)).toBe(0);
  });
  it("has plenty to choose from", () => {
    expect(GROUND.length).toBeGreaterThan(50);
    expect(LINES.length).toBeGreaterThan(200);
    for (const l of [...GROUND, ...LINES]) { expect(l.len).toBeGreaterThan(0.1); expect(l.at).toBeGreaterThanOrEqual(0); }
  });
});
