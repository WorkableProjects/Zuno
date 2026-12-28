/** What players wear: sensible without anyone touching it, and entirely up to the coach when he wants. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { COLORS, defaultGear, gearOf, randomGear, readGear, setGear, SHELVES, wearOf, type Gear } from "../src/games/gridiron/gmGear";
import { generateLeague } from "../src/games/gridiron/gmLeague";
import { shapeOf } from "../src/games/gridiron/field3d/bodyShape";
import { limbUniforms } from "../src/games/gridiron/field3d/limbs";
import { BENCH, freshPiece, KINDS, onlyKind, readKind } from "../src/games/gridiron/gmPieces";
import { addOns, paintsOf, visorGeometry, Z, zoneOf } from "../src/games/gridiron/field3d/gear3d";
import { dress } from "../src/games/gridiron/field3d/suit";
import { ZONE } from "../src/games/gridiron/field3d/uniforms";
import { kitOf } from "../src/games/gridiron/field3d/kit";

const L = generateLeague(3);
const men = Object.values(L.players).filter((p) => p.teamId !== null);
const share = (list: typeof men, f: (g: Gear) => boolean) => list.filter((p) => f(gearOf(p))).length / list.length;
const at = (...pos: string[]) => men.filter((p) => pos.includes(p.pos));

describe("how players dress themselves", () => {
  it("gives everyone a look that stays the same, and hardly any two alike", () => {
    for (const p of men.slice(0, 50)) expect(defaultGear(p)).toEqual(defaultGear(p));
    const looks = new Set(men.map((p) => JSON.stringify(gearOf(p))));
    expect(looks.size / men.length).toBeGreaterThan(0.97);
  });
  it("suits the position", () => {
    expect(share(at("WR", "CB"), (g) => g.gloves === "both")).toBeGreaterThan(0.85);
    expect(share(at("QB"), (g) => g.gloves === "both")).toBeLessThan(0.3);
    expect(share(at("QB"), (g) => g.playcard)).toBeGreaterThan(0.6);
    expect(share(at("K", "P"), (g) => g.gloves !== "none" || g.visor !== "none" || g.sleeves !== "none")).toBe(0);
    expect(share(at("OT", "OG", "C"), (g) => g.mask === "cage" || g.mask === "bull")).toBeGreaterThan(0.75);
    expect(share(at("WR", "CB", "RB"), (g) => g.visor !== "none")).toBeGreaterThan(share(at("OT", "OG", "C"), (g) => g.visor !== "none") * 2);
  });
  it("keeps most of the field in ordinary colors", () => {
    const plain = ["team", "second", "white", "black", "silver"];
    expect(share(men, (g) => plain.includes(g.cleatColor) && plain.includes(g.gloveColor))).toBeGreaterThan(0.72);
  });
});

describe("a coach's choices", () => {
  it("saves only what he changed, and forgets a piece put back", () => {
    const p = { ...men[7] };
    delete p.gear;
    const own = defaultGear(p);
    const visor = own.visor === "gold" ? "ice" : "gold";
    setGear(p, { visor });
    expect(p.gear).toEqual({ visor });
    expect(gearOf(p)).toEqual({ ...own, visor });
    expect(JSON.parse(JSON.stringify(p)).gear).toEqual({ visor });
    setGear(p, { visor: own.visor });
    expect(p.gear).toBeUndefined();
  });
  it("ignores anything that is not gear", () => {
    expect(readGear({ visor: "laser", gloves: "both", hat: "yes", backplate: "true" })).toEqual({ gloves: "both" });
    expect(readGear("x")).toBeUndefined();
    const p = { ...men[3], gear: { visor: "laser" } as unknown as Partial<Gear> };
    expect(gearOf(p)).toEqual(defaultGear(p));
  });
  it("offers every piece in the editor", () => {
    expect(SHELVES.flatMap((s) => s.pieces.map((x) => x.key)).sort()).toEqual(Object.keys(defaultGear(men[0])).sort());
    expect(randomGear(men[0], 1)).not.toEqual(randomGear(men[0], 2));
  });
  it("covers up in the snow unless told otherwise", () => {
    const wr = at("WR", "CB", "RB");
    const cold = wr.filter((p) => wearOf(p, true).gear.sleeves === "both").length;
    expect(cold).toBeGreaterThan(wr.filter((p) => wearOf(p).gear.sleeves === "both").length);
    const p = { ...wr.find((x) => wearOf(x, true).gear.sleeves === "both" && defaultGear(x).sleeves !== "none")! };
    p.gear = { sleeves: "none" };
    expect(wearOf(p, true).gear.sleeves).toBe("none");
  });
});

describe("on the model", () => {
  const BONES = ["Hips", "Spine", "Spine1", "Head", "Neck", "Face_Jaw", ...["Left", "Right"].flatMap((s) => ["ForeArm", "Hand", "Leg", "UpLeg", "Foot"].map((b) => s + b))];
  const look = kitOf({ abbr: "NE", name: "Clippers", colors: ["#102A5C", "#C8102E"] }, false);
  it("builds every option without a broken corner", () => {
    const p = men[0];
    for (const s of SHELVES) for (const piece of s.pieces) for (const v of piece.options.length ? piece.options : [true, false]) {
      const g = addOns({ ...wearOf(p), gear: { ...gearOf(p), [piece.key]: v } }, look, BONES, shapeOf(73, 330))!;
      const a = g.getAttribute("position").array;
      expect(a.length % 9).toBe(0);
      expect(a.every(Number.isFinite), `${piece.key} ${String(v)}`).toBe(true);
      expect(g.getAttribute("position").count).toBeLessThan(9800);
    }
    expect(COLORS.length).toBe(12);
  });
  it("paints gloves, sleeves and skin where they belong, and leaves the uniform alone", () => {
    const zones = Uint8Array.from([Z.keep, Z.handL, Z.handR, Z.shoe, ZONE.jersey].flatMap((z) => [z, z, z]));
    const base = new THREE.BufferGeometry();
    // Out in the light, where nothing is in shade.
    const places = [[0, 1.6, 0.1], [0.75, 1.343, 0], [-0.75, 1.343, 0], [0.12, 0.05, 0.1], [0, 1.3, 0.16]].flatMap((p) => [p, p, p]).flat();
    base.setAttribute("rest", new THREE.Float32BufferAttribute(places, 3));
    base.setAttribute("position", new THREE.Float32BufferAttribute(places, 3));
    base.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(zones.length * 3).fill(0.5), 3));
    const wear = { ...wearOf(men[0]), skin: "#784a2e", gear: { ...gearOf(men[0]), gloves: "left", gloveColor: "red", cleats: "low", cleatColor: "gold" } as Gear };
    const out = dress({ geo: base, zones, pieces: Array.from(zones, () => "body" as const), cloth: () => 0 }, wear, look, shapeOf(73, 215)).getAttribute("color");
    const c = (tri: number) => "#" + new THREE.Color(out.getX(tri * 3), out.getY(tri * 3), out.getZ(tri * 3)).getHexString();
    expect(out.getX(0)).toBeCloseTo(0.5, 3);
    // Arms, hands and feet carry only shading too: their colours are painted per pixel from the gear he wears.
    for (const tri of [1, 2, 3]) expect(out.getX(tri * 3), c(tri)).toBeCloseTo(out.getY(tri * 3), 4);
    const inks = paintsOf(look);
    const paint = limbUniforms(wear, inks, new THREE.Color("#123456"));
    expect(`#${paint.uInk.value[0].getHexString()}`).toBe("#784a2e");
    expect(paint.uInk.value[1]).toBe(inks.red);
    expect(paint.uInk.value[8]).toBe(inks.gold);
    expect(paint.uOn.value[0].x + paint.uOn.value[0].y).toBe(1);
    // The uniform carries only shading: the club's paint goes on afterwards.
    expect(out.getX(12)).toBeCloseTo(out.getY(12), 4);
    expect(out.getX(12)).toBeGreaterThan(0.6);
    expect(zoneOf("attach-hat-mesh", "Head", new THREE.Vector3(0.58, 0.54, 0.49))).toBe(Z.mask);
  });
});

describe("gear built on the bench", () => {
  const BONES = ["Hips", "Spine", "Spine1", "Head", "Neck", "Face_Jaw", ...["Left", "Right"].flatMap((s) => ["ForeArm", "Arm", "Hand", "Leg", "UpLeg", "Foot"].map((b) => s + b))];
  const look = kitOf({ abbr: "NE", name: "Clippers", colors: ["#102A5C", "#C8102E"] }, false);
  const man = () => { const p = { ...men[0] }; delete p.gear; return p; };
  it("keeps what makes sense and fills in the rest", () => {
    expect(readGear({ made: { mask: { bars: 99, second: "#ABCDEF", brow: "nope", low: "x" }, hat: { big: true } } })!.made).toEqual({ mask: { ...readKind("mask", null), bars: 5, second: "#ABCDEF" } });
    expect(readGear({ made: { hat: {} } })).toBeUndefined();
    for (const k of KINDS) expect(readKind(k, readKind(k, null)), k).toEqual(readKind(k, null));
  });
  it("puts one thing on and leaves the others alone", () => {
    const p = man(), own = gearOf(p);
    setGear(p, freshPiece("gloves"));
    const { made, ...rest } = gearOf(p);
    expect(Object.keys(made!)).toEqual(["gloves"]);
    for (const k of Object.keys(own) as Array<keyof Gear>) if (!k.startsWith("glove")) expect(rest[k as keyof typeof rest], k).toEqual(own[k]);
    setGear(p, freshPiece("mask"));
    expect(Object.keys(gearOf(p).made!).sort()).toEqual(["gloves", "mask"]);
    // A facemask off the shelf takes the place of the built one, and only of that.
    setGear(p, { mask: "cage" });
    expect(Object.keys(gearOf(p).made!)).toEqual(["gloves"]);
    setGear(p, { ...own, made: null });
    expect(p.gear).toBeUndefined();
  });
  it("builds every setting of every thing without a broken corner", () => {
    for (const kind of KINDS) for (const d of BENCH[kind].dials) {
      const all = d.type === "pick" ? Object.keys(d.options) : d.type === "flag" ? [true, false] : d.type === "color" ? ["team", "#12ab34"] : [d.low, d.start, d.high];
      for (const v of all) {
        const p = man();
        setGear(p, onlyKind(kind, { ...freshPiece(kind), made: { [kind]: { ...readKind(kind, null), [d.key]: v } } as never }));
        const wear = wearOf(p), g = addOns(wear, look, BONES, shapeOf(73, 330))!, m = wear.gear.made!;
        expect((m[kind] as unknown as Record<string, unknown>)[d.key], `${kind} ${d.key}`).toBe(v);
        expect(g.getAttribute("position").array.every(Number.isFinite), `${kind} ${d.key} ${String(v)}`).toBe(true);
        expect(g.getAttribute("position").count, `${kind} ${d.key} ${String(v)}`).toBeLessThan(12000);
        const paint = limbUniforms(wear, paintsOf(look), new THREE.Color("#123456"));
        expect(paint.uInk.value.length).toBe(20);
        expect(paint.uInk.value.every((c) => c instanceof THREE.Color)).toBe(true);
        expect(paint.uMade.value.flatMap((x) => x.toArray()).every(Number.isFinite)).toBe(true);
      }
    }
  });
  it("has as many bars as were asked for, and a visor in both its tints", () => {
    const count = (bars: number) => { const p = man(); setGear(p, onlyKind("mask", { made: { mask: { ...readKind("mask", null), bars, uprights: "none" } } as never })); return addOns(wearOf(p), look, BONES)!.getAttribute("position").count; };
    const step = count(3) - count(2);
    expect(step).toBeGreaterThan(0);
    expect(count(5) - count(4)).toBe(step);
    const c = visorGeometry(BONES, { ...readKind("visor", null), color: "red", second: "blue" } as never, look).getAttribute("color"), y = visorGeometry(BONES, { ...readKind("visor", null), color: "red", second: "blue" } as never, look).getAttribute("position");
    let low = 0, high = 0;
    for (let i = 0; i < y.count; i++) { if (y.getY(i) < y.getY(low)) low = i; if (y.getY(i) > y.getY(high)) high = i; }
    expect(c.getX(low)).toBeGreaterThan(c.getZ(low));
    expect(c.getZ(high)).toBeGreaterThan(c.getX(high));
  });
});
