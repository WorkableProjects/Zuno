import { beforeEach, describe, expect, it } from "vitest";
import { createCustomPlay, draftFromBuiltIn, customPlaysOf, type CustomPlay } from "../src/games/gridiron/gmCustomPlays";
import { OFF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { getOffensivePlays, lendPlays } from "../src/games/gridiron/gmPlaybook";
import { dropOutfit, dropPiece, extraPlays, joinShops, readShop, savePiece, savePlays, saveOutfit, shopNow, writeShop, type Shop } from "../src/games/gridiron/gmShop";

const make = (name: string, have: CustomPlay[] = []): CustomPlay => { const r = createCustomPlay(have, { ...draftFromBuiltIn(OFF_CATALOG[3].id, have)!, name }); if (!r.ok) throw new Error(JSON.stringify(r.errors)); return r.play; };
const shop = (x: Partial<Shop>): Shop => ({ plays: [], outfits: [], pieces: [], when: {}, gone: {}, ...x });
describe("the workshop", () => {
  beforeEach(() => { savePlays([]); for (const o of shopNow().outfits) dropOutfit(o.id); });
  it("puts a play in every save, once, and leaves the save's own plays alone", () => {
    const mine = make("Zuno Special"), theirs = make("Sunday Best");
    savePlays([mine]);
    lendPlays(extraPlays);
    const save = { customPlays: [theirs] }, names = (c: object) => getOffensivePlays(c).filter((p) => p.origin === "custom").map((p) => p.name);
    expect(names(save)).toEqual(["Sunday Best", "Zuno Special"]);
    expect(customPlaysOf(save)).toHaveLength(1);
    expect(names({ customPlays: [mine] })).toEqual(["Zuno Special"]);
    savePlays([{ ...mine, enabled: false }]);
    expect(names(save)).toEqual(["Sunday Best"]);
  });
  it("joins two devices: the newer of each, and what was thrown away stays away", () => {
    const p = make("Alpha"), q = make("Beta", [p]), now = 10_000;
    const a = shop({ plays: [p, q], when: { [p.id]: 100, [q.id]: 100 } }), b = shop({ plays: [{ ...p, tagline: "Changed" }], when: { [p.id]: 200 }, gone: { [q.id]: 300 } });
    for (const both of [joinShops(a, b, now), joinShops(b, a, now)]) { expect(both.plays.map((x) => x.name)).toEqual(["Alpha"]); expect(both.plays[0].tagline).toBe("Changed"); }
    const back = joinShops(shop({ plays: [q], when: { [q.id]: 400 } }), b, now);
    expect(back.plays.map((x) => x.name).sort()).toEqual(["Alpha", "Beta"]);
    expect(joinShops(a, a, now)).toEqual(joinShops(a, readShop(writeShop(a)), now));
  });
  it("keeps an outfit with its own colors, renames it in place and forgets it when asked", () => {
    const o = saveOutfit("Friday", { gloves: "both", gloveColor: "#ff00aa" })!;
    expect(readShop(writeShop(shopNow())).outfits[0]).toEqual(o);
    saveOutfit("Friday", { gloves: "none" }, o.id);
    expect(shopNow().outfits).toHaveLength(1);
    dropOutfit(o.id);
    expect(shopNow().outfits).toEqual([]);
    expect(joinShops(shopNow(), shop({ outfits: [o] })).outfits).toEqual([]);
  });
  it("opens empty on nonsense", () => { for (const x of [null, "", "{", "[]", "5", '{"plays":5,"outfits":[{"id":1}],"when":{"a":"b"}}']) expect(readShop(x)).toEqual(shop({})); });
  it("keeps built pieces, joins two devices and remembers what was deleted", () => {
    for (const o of shopNow().pieces) dropPiece(o.id);
    const o = savePiece("gloves", "Night shift", { gloveColor: "#112233", visor: "gold" }, undefined, 1000)!;
    expect(o.gear.gloveColor).toBe("#112233");
    expect(o.gear.visor).toBeUndefined();
    expect(readShop(writeShop(shopNow())).pieces).toEqual([o]);
    // A shelf from before there were pieces still opens.
    expect(readShop(JSON.stringify({ plays: [], outfits: [] })).pieces).toEqual([]);
    const other = { ...o, name: "Newer", at: 2000 };
    expect(joinShops(shop({ pieces: [o] }), shop({ pieces: [other] }), 3000).pieces.map((x) => x.name)).toEqual(["Newer"]);
    expect(joinShops(shop({ pieces: [other] }), shop({ gone: { [o.id]: 2500 } }), 3000).pieces).toEqual([]);
    dropPiece(o.id);
    expect(shopNow().pieces).toEqual([]);
  });
});
