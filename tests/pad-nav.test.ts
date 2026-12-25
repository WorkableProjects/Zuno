import { describe, expect, it } from "vitest";
import { nearest } from "../src/components/navigation/padNav";

const box = (left: number, top: number, width: number, height: number) => ({ left, top, right: left + width, bottom: top + height });

describe("moving through a menu with a controller", () => {
  it("goes along its own row before it goes to a closer control in another", () => {
    const name = box(70, 470, 140, 24), card = box(220, 314, 134, 90), coach = box(660, 464, 145, 34);
    expect(nearest(name, [card, coach], "right")).toBe(1);
    expect(nearest(name, [card], "right")).toBe(0);
  });
  it("goes to what is below, and nowhere when there is nothing", () => {
    const from = box(0, 0, 100, 40);
    expect(nearest(from, [box(300, 60, 100, 40), box(0, 90, 100, 40)], "down")).toBe(1);
    expect(nearest(from, [box(0, 90, 100, 40)], "up")).toBe(-1);
  });
});
