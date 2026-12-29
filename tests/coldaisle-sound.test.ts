import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { SimEvent } from "../src/games/coldaisle/sim/api";
import { CA_SOUND_FILES, createCaSound } from "../src/games/coldaisle/audio/caSound";
import { eventCue, layerGains, winningSources } from "../src/games/coldaisle/audio/plan";

const events: SimEvent[] = [
  { type: "partFitted", serverUid: 1, slot: "memory", index: 0 }, { type: "partRemoved", serverUid: 1, slot: "memory", index: 0 },
  { type: "refused", reason: "money" }, { type: "boot", serverUid: 1, code: "ok" }, { type: "throttle", serverUid: 1, on: true },
  { type: "burned", serverUid: 1, partId: "part" }, { type: "bought", what: "part", id: "part", count: 1 }, { type: "token", count: 1 },
  { type: "predicted", letter: "A" }, { type: "plot", plotId: "plot" }, { type: "campus", campusId: "campus" }, { type: "era", era: 2 },
  { type: "feature", feature: "blueprints" }, { type: "trainingDone", ii: 1 }, { type: "trainingCrashed" }, { type: "benchmark", ii: 1, rank: 1 },
  { type: "skill", skill: "chat", level: 1 }, { type: "blackout", on: true, onBackup: true }, { type: "incident", uid: 1, fixed: false },
  { type: "surge", phase: "start" }, { type: "forecast", won: true }, { type: "contract", uid: 1, status: "accepted" },
  { type: "answer", uid: 1, text: "x" }, { type: "reply", text: "x" }, { type: "fact", flag: null },
  { type: "missable", id: "firstTry", state: "won" }, { type: "offline", report: {} as SimEvent extends { type: "offline"; report: infer R } ? R : never },
  { type: "reset", layer: "release", gained: 1 },
];

describe("Cold Aisle sound", () => {
  it("names every sound file and credits each CC0 recording", () => {
    const files = readdirSync("public/sounds/coldaisle").filter((name) => name.endsWith(".mp3")).map((name) => name.slice(0, -4)).sort();
    expect([...CA_SOUND_FILES].sort()).toEqual(files);
    const credits = readFileSync("public/sounds/coldaisle/CREDITS.md", "utf8");
    for (const name of files) expect(credits).toContain(`| \`${name}.mp3\` |`);
    expect(existsSync("public/music/coldaisle/Cold Aisle.mp3")).toBe(true);
    expect(readFileSync("public/music/coldaisle/CREDITS.md", "utf8")).toContain("CC0 1.0");
  });

  it("has an explicit pure cue decision for each simulation event type", () => {
    const types = new Set(events.map((event) => event.type));
    expect(types.size).toBe(events.length);
    for (const event of events) {
      const result = eventCue(event);
      if (result) {
        expect(CA_SOUND_FILES).toContain(result.file);
        expect(result.gain).toBeGreaterThanOrEqual(0);
        expect(result.gain).toBeLessThanOrEqual(1);
      }
    }
  });

  it("keeps layer gains and positional voices bounded", () => {
    for (const value of Object.values(layerGains(null, null))) expect(value).toBeGreaterThanOrEqual(0);
    for (const value of Object.values(layerGains(null, null))) expect(value).toBeLessThanOrEqual(1);
    const voices = Array.from({ length: 20 }, (_, i) => ({ id: String(i), kind: "fan-small" as const, x: i, z: 0, load: 1, muffled: false }));
    expect(winningSources(voices, 0, 0)).toHaveLength(12);
    expect(winningSources(voices, 0, 0).map((voice) => voice.id)).not.toContain("19");
  });

  it("exposes the required sound engine factory", () => {
    expect(typeof createCaSound).toBe("function");
  });
});

