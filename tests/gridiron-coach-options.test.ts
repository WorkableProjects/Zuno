/** Everything a coach can be: every option has a name and is kept by a save, old looks open as they were, and clothes can be cut from any of it. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { COACH_SHELVES, dayOfWeather, forDay, inventLook, PLAIN, PRESETS, readLook, type CoachLook } from "../src/games/gridiron/gmCoachLook";
import { CLOTHS, OUTFIT } from "../src/games/gridiron/gmCoachOptions";
import { bearing } from "../src/games/gridiron/field3d/bearing";
import { shapeOf } from "../src/games/gridiron/field3d/bodyShape";
import { coachParts, coachWear } from "../src/games/gridiron/field3d/coachBody";
import { cutting, pantsOf, sew, skinRound, topOf, underOf } from "../src/games/gridiron/field3d/tailor";
import STAFF from "../src/games/gridiron/nfl/staff.json";
import { realLook } from "../src/games/gridiron/nfl/looks";

const pieces = COACH_SHELVES.flatMap((s) => s.pieces), base = PRESETS[0].look, form = shapeOf(72, 200);
const BONES = ["Hips", "Spine", "Spine1", "Spine2", "Neck", "Head", ...["Left", "Right"].flatMap((s) => ["Shoulder", "Arm", "ForeArm", "Hand", "UpLeg", "Leg", "Foot", "Knuckles"].map((b) => s + b))];
const team = { colors: ["#1B5E3B", "#ECEDE8"] as [string, string] };
const sound = (g: THREE.BufferGeometry) => Array.from(g.getAttribute("position").array).every(Number.isFinite);

describe("options for a coach", () => {
  it("has a great many, all with names, and a save keeps every one", () => {
    expect(pieces.length).toBeGreaterThan(90);
    for (const p of pieces) for (const o of p.options ?? []) {
      expect(p.names?.[o], `${p.key} ${o}`).toBeTruthy();
      const v = typeof base[p.key] === "number" ? Number(o) : o;
      expect(readLook({ ...base, [p.key]: v }, 1)[p.key], `${p.key} ${o}`).toBe(v);
    }
    for (const p of pieces) if (p.range) for (let v = p.range[0]; v <= p.range[1]; v++) expect(readLook({ ...base, [p.key]: v }, 1)[p.key]).toBe(v);
  });
  it("takes any color where a color can be chosen, and nothing that is not one", () => {
    for (const p of pieces.filter((x) => x.ink || x.tint || x.key.endsWith("Hex"))) {
      const key = p.tint ?? p.key;
      expect(readLook({ ...base, [key]: "#12abEF" }, 1)[key], key).toBe("#12abEF");
      expect(readLook({ ...base, [key]: "red; }" }, 1)[key], key).not.toBe("red; }");
    }
    expect(CLOTHS.length).toBeGreaterThan(12);
  });
  it("opens a look from before there was a choice as it was", () => {
    const old = { skin: 3, age: 2, hair: "side", beard: "full", hat: "cap", top: "polo", legs: "shorts", headset: true, watchKind: "gold" };
    const l = readLook(old, 9);
    expect(l).toMatchObject({ ...old, ...PLAIN });
    expect(readLook(JSON.parse(JSON.stringify(l)), 4)).toEqual(l);
  });
  it("keeps a second outfit for the weather, and only clothes in it", () => {
    const l = readLook({ ...base, days: { cold: { top: "puffer", hat: "knit", nose: 4, shoes: "sandals" }, snow: { top: "polo" }, heat: "x" } }, 1);
    expect(l.days).toEqual({ cold: { top: "puffer", hat: "knit" } });
    expect(forDay(l, "cold")).toMatchObject({ top: "puffer", hat: "knit", nose: base.nose });
    expect(forDay(l, null)).toBe(l);
    const polo: CoachLook = { ...base, top: "polo", legs: "shorts" };
    expect(forDay(polo, "cold")).toMatchObject({ top: "jacket", legs: "khaki", gloves: "black" });
    expect(forDay({ ...polo, weather: "same" }, "cold").top).toBe("polo");
    expect([dayOfWeather("Snow", 25), dayOfWeather("Rain", 50), dayOfWeather("Clear", 90), dayOfWeather("Clear", 60), dayOfWeather("Dome", 20)]).toEqual(["cold", "rain", "heat", null, null]);
    for (const k of OUTFIT) expect(pieces.some((p) => p.key === k), k).toBe(true);
  });
  it("draws the coaches nobody has dressed from what they already were", () => {
    for (let i = 0; i < 60; i++) { const l = inventLook("n", i); expect(readLook(l, 3)).toEqual(l); }
  });
  it("cuts clothes that are whole from every top, pair of pants and layer", () => {
    const cut = (l: CoachLook) => { const c = cutting(l), u = underOf(c), box = [-0.74, 0.74, 0.74, 1.54, -0.24, 0.26] as const; const g = sew([{ ...skinRound(topOf(c), box, 0.035), part: 0, kind: "top" }, { ...skinRound(pantsOf(c), [-0.25, 0.25, 0, 1.03, -0.2, 0.22], 0.035), part: 2, kind: "legs" }, ...(u ? [{ ...skinRound(u, box, 0.035), part: 1, kind: "top" as const }] : [])], BONES, form); expect(g.index!.count).toBeGreaterThan(600); expect(sound(g)).toBe(true); const w = g.getAttribute("skinWeight"); for (let i = 0; i < w.count; i += 7) expect(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i)).toBeCloseTo(1, 1); };
    for (const key of ["top", "pants", "under", "sleeve", "zip"] as const) for (const o of pieces.find((p) => p.key === key)!.options!) cut({ ...base, [key]: o });
  }, 30000);
  it("can build every one of the small things", () => {
    const make = (l: CoachLook) => { const w = coachWear(l, team), p = coachParts(l, w.look, w.wear.skin, form, BONES, false); for (const x of p.pieces) expect(sound(x.mesh.geometry)).toBe(true); for (const x of p.tied) expect(sound(x.geo)).toBe(true); };
    const small = pieces.filter((p) => p.options && !p.ink && !["top", "pants", "under", "sleeve", "zip", "pattern", "legs", "age", "voice", "manner", "habit", "weather"].includes(p.key));
    for (const p of small) for (const o of p.options!) make({ ...base, headset: true, watch: true, card: true, glasses: "square", [p.key]: o } as CoachLook);
    make({ ...base, tuck: true, belt: "brown", legs: "shorts", socks: "club", whistle: true, chain: "cross", top: "polo" });
  }, 60000);
  it("stands him straighter or lets him stoop without taking him apart", () => {
    const pose = new Float32Array(22 * 7); for (let i = 0; i < 22; i++) { pose[i * 7 + 1] = 0.1 * i; pose[i * 7 + 6] = 1; }
    const same = pose.slice(); bearing(same, 2); expect(same).toEqual(pose);
    bearing(pose, 0); expect(pose.every(Number.isFinite)).toBe(true); expect(pose).not.toEqual(same);
  });
  it("knows all 32 head coaches, each with something right in every field", () => {
    const heads = Object.values(STAFF as unknown as Record<string, Array<[string, number, number]>>).map((x) => x[0][0]);
    expect(heads).toHaveLength(32);
    for (const n of heads) { const k = realLook(n)!; expect(readLook(k, n)).toMatchObject(k); }
  });
});
