/** Shadows by floodlight: thrown by the lamps a stadium has, away from them, and never as a star that looks the same everywhere. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Contacts } from "../src/games/gridiron/field3d/finish";
import { banksOf, castsAt, mainBank, wayTo, type Bank, type Cast, type Lamp } from "../src/games/gridiron/field3d/lampLight";
import { P, PART_COUNT } from "../src/games/gridiron/sim/physics/body";

const MID: [number, number] = [55, 24], SUN: [number, number, number] = [0.34, 0.86, 0.4];
const masts: Lamp[] = [[-15, 50, -40, 15], [125, 50, -40, 15], [125, 50, 90, 15], [-15, 50, 90, 15]];
const ring = (n: number): Lamp[] => Array.from({ length: n }, (_, i) => [MID[0] + Math.cos((i / n) * Math.PI * 2) * 90, 40, MID[1] + Math.sin((i / n) * Math.PI * 2) * 70, 5]);
const room = () => Array.from({ length: 4 }, (): Cast => ({ bank: 0, dx: 0, dz: 0, share: 0, soft: 0 }));
const casts = (b: Bank[], main: number, x: number, z: number) => { const out = room(); castsAt(b, main, x, z, out); return out.filter((c) => c.share > 0.01); };

describe("the banks of a stadium", () => {
  it("are the lamps it has: four masts are four, a full ring is cut into stretches, and small glows are none", () => {
    expect(banksOf(masts, ...MID)).toHaveLength(4);
    const all = banksOf(ring(48), ...MID); expect(all.length).toBeGreaterThanOrEqual(8); expect(all.every((b) => b.wide > 10)).toBe(true);
    expect(banksOf([[0, 10, 0, 0.01]], ...MID)).toEqual([]); expect(banksOf([], ...MID)).toEqual([]);
    expect(all.reduce((s, b) => s + b.power, 0)).toBeCloseTo(48 * 5);
  });
});
describe("a shadow by floodlight", () => {
  const banks = banksOf(masts, ...MID), main = mainBank(banks, ...MID, SUN);
  it("falls away from its own lamp, and longer the further that lamp is", () => {
    for (const [x, z] of [[10, 5], [55, 24], [100, 45]]) for (const c of casts(banks, main, x, z)) { const b = banks[c.bank]; expect(c.bank).not.toBe(main); expect(c.dx * (x - b.x) + c.dz * (z - b.z)).toBeGreaterThan(0); expect(Math.abs(c.dx * (z - b.z) - c.dz * (x - b.x))).toBeLessThan(1e-6); }
    const one = (x: number) => casts(banks, main, x, 24).find((c) => c.bank === (main ? 0 : 1))!, long = (c: Cast) => Math.hypot(c.dx, c.dz), b = banks[main ? 0 : 1];
    const [near, far] = Math.abs(b.x - 5) < Math.abs(b.x - 105) ? [5, 105] : [105, 5]; expect(long(one(far))).toBeGreaterThan(long(one(near))); expect(one(near).share).toBeGreaterThan(one(far).share);
  });
  it("is not there when light comes from everywhere alike, and is softer from a long row than from a mast", () => {
    const round = banksOf(ring(96), ...MID), soft = casts(round, mainBank(round, ...MID, SUN), ...MID);
    expect(soft.reduce((s, c) => s + c.share, 0)).toBeLessThan(0.16); for (const c of soft) expect(c.soft).toBeGreaterThan(casts(banks, main, ...MID)[0].soft * 4);
  });
  it("never jumps while somebody runs from one end to the other", () => {
    const round = banksOf(ring(40), ...MID), m = mainBank(round, ...MID, SUN); let was: Map<number, number> | null = null;
    for (let x = 0; x <= 110; x += 0.25) { const now = new Map(casts(round, m, x, 20).map((c) => [c.bank, c.share])); if (was) for (const k of new Set([...was.keys(), ...now.keys()])) expect(Math.abs((was.get(k) ?? 0) - (now.get(k) ?? 0))).toBeLessThan(0.02); was = now; }
  });
  it("of the main bank points at that bank from wherever he stands, and never lies flat", () => {
    for (const [x, z] of [[0, 0], [110, 48]]) { const w = wayTo(banks[main], x, z, [0, 0, 0]); expect(Math.hypot(...w)).toBeCloseTo(1); expect(Math.sign(w[0])).toBe(Math.sign(banks[main].x - x)); expect(w[1]).toBeGreaterThan(0.4); }
  });
  it("is drawn from the pose he is in, one draw for all of them, and not at all by day", () => {
    const c = new Contacts(), joints = Array.from({ length: PART_COUNT }, () => new THREE.Matrix4().setPosition(50, 1, 20)); c.banks = banks; c.main = main;
    const shadows = c.mesh.children[1] as THREE.Mesh<THREE.InstancedBufferGeometry>, box = () => [...(shadows.geometry.getAttribute("aBox").array as Float32Array).slice(0, 4)];
    c.lamps = 0; c.set(() => ({ x: 50, z: 20, joints }), 22); expect(shadows.visible).toBe(false);
    c.lamps = 1; c.set(() => ({ x: 50, z: 20, joints }), 22); expect(shadows.geometry.instanceCount).toBe(66); const upright = box();
    joints[P.foreL].setPosition(53, 1.8, 20); c.set(() => ({ x: 50, z: 20, joints }), 22); expect(box()[2]).toBeGreaterThan(upright[2] + 1);
    expect(c.mesh.children).toHaveLength(2); c.dispose();
  });
});
