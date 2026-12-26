import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS } from "../src/games/upcycle/upAchievements";
import { COSMETICS, DEFAULT_COSMETICS, earnedAtLeast, isUnlocked, requirementText, resolveCosmetics } from "../src/games/upcycle/upCosmetics";

const haveTier = (tiers: string[], n: number) => Object.fromEntries(ACHIEVEMENTS.filter((a) => tiers.includes(a.tier)).slice(0, n).map((a) => [a.id, 1]));

describe("UPCYCLE cosmetics", () => {
  it("has unique ids, a free default per slot, and every requirement is reachable", () => {
    expect(new Set(COSMETICS.map((c) => c.id)).size).toBe(COSMETICS.length);
    for (const [slot, id] of Object.entries(DEFAULT_COSMETICS)) expect(COSMETICS.find((c) => c.id === id && c.slot === slot)?.requires).toBeUndefined();
    const all = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, 1]));
    for (const c of COSMETICS) expect(isUnlocked(c, all), c.id).toBe(true);
  });
  it("unlocks by tier, counting higher tiers too", () => {
    const gold = COSMETICS.find((c) => c.id === "frame_gilded")!;
    expect(isUnlocked(gold, {})).toBe(false);
    expect(isUnlocked(gold, haveTier(["platinum"], 1))).toBe(true);
    expect(earnedAtLeast(haveTier(["gold", "platinum"], 3), "silver")).toBe(3);
    expect(requirementText(gold)).toBe("1 Gold or better trophy");
    // The emerald looks used to ask for a tier of their own: the late-game golds.
    const emerald = COSMETICS.find((c) => c.id === "frame_emerald")!, late = ACHIEVEMENTS.find((a) => a.late)!, early = ACHIEVEMENTS.find((a) => a.tier === "gold" && !a.late)!;
    expect(isUnlocked(emerald, { [early.id]: 1 })).toBe(false);
    expect(isUnlocked(emerald, { [late.id]: 1 })).toBe(true);
    expect(requirementText(emerald)).toBe("1 late-game Gold or better trophy");
  });
  it("falls back to the default when a chosen look is locked or unknown", () => {
    const r = resolveCosmetics({ lever: "lever_platinum", frame: "nope", particles: "particles_gold" }, {});
    expect(r.lever.id).toBe("lever_copper");
    expect(r.frame.id).toBe("frame_plain");
    expect(r.particles.id).toBe("particles_default");
  });
});
