import { describe, expect, it } from "vitest";
import { generatePlayer } from "../src/games/gridiron/gmPlayers";
import { rngFor } from "../src/games/gridiron/gmRandom";
import { gearOf, inkOf, readGear, setGear } from "../src/games/gridiron/gmGear";
import { paintsOf } from "../src/games/gridiron/field3d/gear3d";
import { hexOf } from "../src/games/gridiron/shell/HexColor";

describe("any color by its code", () => {
  it("reads what people type and nothing else", () => {
    expect(["f80", "#F80", " ff8800 ", "#FF8800"].map(hexOf)).toEqual(Array(4).fill("#ff8800"));
    expect(["", "red", "#ff88", "#gggggg", "ff88001"].map(hexOf)).toEqual(Array(5).fill(null));
  });
  it("is worn on the field, kept with the player, and refused where it is not a color", () => {
    const p = generatePlayer(rngFor("hex"), { pos: "WR", quality: 80, id: 4, teamId: 1 });
    setGear(p, { gloves: "both", gloveColor: "#12ab9f" });
    expect(gearOf(p).gloveColor).toBe("#12ab9f");
    expect(readGear(JSON.parse(JSON.stringify(p.gear)))?.gloveColor).toBe("#12ab9f");
    expect(inkOf("#12ab9f", ["#000000", "#ffffff"])).toBe("#12ab9f");
    const ink = paintsOf({ helmet: "#111111", stripe: "#eeeeee", colors: ["#aa0000", "#ffffff"] } as never);
    expect(ink["#12ab9f"].getHexString()).toBe("12ab9f");
    expect(ink.team.getHexString()).toBe("aa0000");
    expect(readGear({ gloveColor: "#12", gloves: "#12ab9f", cleats: "#12ab9f" })).toBeUndefined();
  });
});
