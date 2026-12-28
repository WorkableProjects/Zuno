import { describe, expect, it } from "vitest";
import { applyEdits } from "../src/games/gridiron/gmGod";
import { newCareer } from "../src/games/gridiron/gmCareer";
import { readStadium, stadiumOf, wordOf, wornBy } from "../src/games/gridiron/gmStadium";
import { kitOf } from "../src/games/gridiron/field3d/kit";
import { BODIES, PAINT_FRAGMENT_HEAD, PANTS, readUniform, SHELLS, SLEEVES, uniformOf, type Uniform } from "../src/games/gridiron/field3d/uniforms";
import { dressed } from "../src/games/gridiron/nfl/uniforms";

const c = newCareer({ seed: 5, teamId: 1, coachName: "Sam Reed", slot: 1 }), base = uniformOf(c.teams[1]);
const spare = (name: string, when: "night" | "rivals" | "playoffs" | "home" | "never", ink: `#${string}`) => ({ name, when, kit: { ...base.home, jersey: [ink, "b", "w"] as Uniform["home"]["jersey"] }, shell: base.shell, paint: "camo" as const });
const mine: Uniform = { ...base, collar: "round", collarInk: "#123456", belt: "k", back: "club", outline: 2, alts: [spare("Rivals", "rivals", "#aa1100"), spare("Night", "night", "#00aa11"), spare("January", "playoffs", "#1100aa")] };
describe("more uniforms", () => {
  it("has paint for every design it offers", () => {
    const [shell, rest] = PAINT_FRAGMENT_HEAD.split("vec3 jerseyPaint"), [jersey, pants] = rest.split("vec3 pantsPaint"), [body, sleeve] = jersey.split("int s = uCut.z");
    for (const [src, list, v] of [[shell, SHELLS, "k"], [body, BODIES, "k"], [sleeve, SLEEVES, "s"], [pants, PANTS, "k"]] as const) for (let i = 1; i < list.length; i++) expect(src, list[i]).toContain(`(${v} == ${i})`);
  });
  it("keeps a spare uniform with its rule, through God Mode and a file", () => {
    expect(readUniform(JSON.parse(JSON.stringify(mine)))).toEqual(mine);
    const r = applyEdits(c, [{ op: "team.set", id: 1, patch: { uniform: mine } } as never]);
    expect(r.ok && r.career.teams[1].uniform?.alts?.length).toBe(3);
    expect(readUniform({ ...mine, alts: [{ name: "x" }, mine.alts![0]], collar: "nope", outline: 9 })).toMatchObject({ alts: [mine.alts![0]] });
  });
  it("comes out when its rule says so, and only then", () => {
    const h = { ...c.teams[1], uniform: mine }, rival = c.teams.find((t) => t.id !== 1 && t.div === h.div && t.conf === h.conf)!, other = c.teams.find((t) => t.conf !== h.conf)!;
    const worn = (home: typeof h, away: typeof h, big: boolean, playoffs = false) => dressed(home, away, 7, big, playoffs).map((t) => t.wear);
    expect(worn(h, other, false)).toEqual([undefined, undefined]);
    expect(worn(h, rival, false)).toEqual([2, undefined]);
    expect(worn(h, other, true)).toEqual([3, undefined]);
    expect(worn(h, other, true, true)).toEqual([4, undefined]);
    expect(worn(other, h, true, true)).toEqual([undefined, 4]);
    expect(worn({ ...h, closet: { home: 3 } }, rival, false)[0]).toBe(3);
    expect(kitOf({ ...h, wear: 2 }, false)).toMatchObject({ jersey: "#aa1100" });
    expect(kitOf({ ...h, wear: 2 }, false).uni!.paint).toBe("camo");
  });
});
describe("more stadium", () => {
  it("reads the new parts, cleans the words, and dresses the crowd", () => {
    expect(wordOf("  go <b>bears!! ")).toBe("GO BBEARS");
    const s = readStadium({ goalInk: "#ff00ff", turfInk: "#0033aa", grass: "own", wordA: "north", wordB: "<>", crowd: "white", lineInk: "x", mow: "burst", zones: "diamonds" });
    expect(s).toEqual({ goalInk: "#ff00ff", turfInk: "#0033aa", grass: "own", wordA: "NORTH", crowd: "white", mow: "burst", zones: "diamonds" });
    const t = c.teams[1];
    expect(wornBy(stadiumOf(t), t.colors)).toBeNull();
    expect(wornBy({ ...stadiumOf(t), crowd: "own", crowdInk: "#ff8800" }, t.colors)).toBe("#ff8800");
  });
});
