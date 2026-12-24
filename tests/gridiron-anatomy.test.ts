/** The sculpted body: closed the right way out, on the right bones, and a different man at every size. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { anatomyOf } from "../src/games/gridiron/field3d/anatomy";
import { morph, shapeOf } from "../src/games/gridiron/field3d/bodyShape";
import { Z } from "../src/games/gridiron/field3d/gear3d";
import { ZONE } from "../src/games/gridiron/field3d/uniforms";

const SIDE = ["Shoulder", "Arm", "ForeArm", "Hand", "UpLeg", "Leg", "Foot", "ToeBase", "Knuckles", "Fingertips", "Thumb"];
const BONES = ["Hips", ...["Left", "Right"].flatMap((s) => SIDE.map((b) => s + b))];
const body = anatomyOf(BONES, false);
const [pos, nor, zone, bone, weight] = ["position", "normal", "zone", "skinIndex", "skinWeight"].map((n) => body.getAttribute(n));

describe("the body", () => {
  it("is skin facing out: from the middle of every limb the surface looks away", () => {
    const [p, n, mid] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const seen: Record<string, [number, number]> = {};
    for (let v = 0; v < pos.count; v += 3) {
      p.fromBufferAttribute(pos, v); n.fromBufferAttribute(nor, v);
      const z = zone.getX(v), s = Math.sign(p.x) || 1;
      if (z === Z.sock || (z === ZONE.pants && p.y < 0.75)) mid.set(s * 0.104, p.y, 0);
      else if (z >= Z.armL && z <= Z.foreR && Math.abs(p.x) < 0.68) mid.set(p.x, 1.343, 0);
      else if (z === Z.shoe && p.z > 0.03) mid.set(s * 0.104, 0.03, p.z);
      else continue;
      const k = `${z}${s}`, c = (seen[k] ??= [0, 0]);
      c[p.sub(mid).dot(n) > 0 ? 0 : 1]++;
    }
    expect(Object.keys(seen).length).toBeGreaterThanOrEqual(10);
    for (const [k, [out, inn]] of Object.entries(seen)) expect(out / (out + inn), k).toBeGreaterThan(0.93);
  });
  it("hangs every corner on real bones of its own side, with weights that add up", () => {
    for (let v = 0; v < pos.count; v++) {
      let total = 0;
      for (let k = 0; k < 4; k++) {
        const w = weight.getComponent(v, k);
        total += w;
        const name = BONES[bone.getComponent(v, k)];
        if (w > 0.01 && name !== "Hips" && Math.abs(pos.getX(v)) > 0.02) expect(name.startsWith(pos.getX(v) > 0 ? "Left" : "Right")).toBe(true);
      }
      expect(total).toBeCloseTo(1, 4);
    }
  });
  it("is the same on both sides and stands on the ground", () => {
    const box = new THREE.Box3().setFromBufferAttribute(pos as THREE.BufferAttribute);
    expect(box.max.x).toBeCloseTo(-box.min.x, 3);
    expect(box.min.y).toBeGreaterThanOrEqual(0);
    expect(box.min.y).toBeLessThan(0.01);
    expect(pos.count / 3).toBeLessThan(12000);
  });
  it("shows more muscle on a strong man than on a heavy one, and grows with weight", () => {
    const [corner, back, tackle] = [shapeOf(70, 182), shapeOf(70, 220), shapeOf(77, 345)];
    expect(back.cut).toBeGreaterThan(corner.cut);
    expect(back.cut).toBeGreaterThan(tackle.cut * 2);
    const thigh = (s: ReturnType<typeof shapeOf>) => morph(s, "body", 0.104, 0.7, 0.1, [0, 0, 0])[2];
    expect(thigh(corner)).toBeLessThan(thigh(back));
    expect(thigh(back)).toBeLessThan(thigh(tackle));
  });
});
