import { describe, expect, it } from "vitest";
import { readPad } from "../src/games/gridiron/control/playPad";
import { bit, kindOfPad } from "../src/games/gridiron/sim/control/pad";
import { inHand, standard } from "../src/lib/pads";

const pad = (index: number, id: string, held: number[] = [], more: object = {}) =>
  ({ index, id, connected: true, mapping: "standard", timestamp: 1, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: held.includes(i), touched: false, value: held.includes(i) ? 1 : 0 })), ...more }) as unknown as Gamepad;

describe("which controller is in his hands", () => {
  it("is the one a button was pressed on, not the first one in the list", () => {
    expect(inHand([pad(0, "Some headset"), null, pad(2, "Xbox Wireless Controller")])[0].index).toBe(0);
    expect(inHand([pad(0, "Some headset"), null, pad(2, "Xbox Wireless Controller", [0])])[0].index).toBe(2);
    expect(inHand([pad(0, "Some headset"), null, pad(2, "Xbox Wireless Controller")])[0].index).toBe(2);
    // Unplugged: whatever is left takes over.
    expect(inHand([pad(0, "Some headset")])[0].index).toBe(0);
    inHand([]);
  });
  it("is not one whose button is stuck", () => {
    inHand([pad(0, "Broken", [3]), pad(1, "Xbox")]);
    inHand([pad(0, "Broken", [3]), pad(1, "Xbox", [0])]);
    expect(inHand([pad(0, "Broken", [3]), pad(1, "Xbox")])[0].index).toBe(1);
    inHand([]);
  });
});
describe("whose buttons it has", () => {
  it("goes by the layout when the name says nothing", () => {
    for (const id of ["PowerA Enhanced Wired (Vendor: 20d6 Product: 2001)", "Core (Plus) Wired Controller (Vendor: 0e6f)", "8BitDo Ultimate", "Controller"]) expect(kindOfPad({ id, mapping: "standard" }), id).toBe("xbox");
    expect(kindOfPad({ id: "Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)", mapping: "standard" })).toBe("ps");
    expect(kindOfPad({ id: "Joystick", mapping: "" })).toBeNull();
    // View calls a timeout on all of them.
    expect(readPad(pad(0, "Controller", [8])).b).toBe(bit("touch"));
  });
  it("puts every button of an Xbox controller in its place when the browser does not", () => {
    const raw = (held: number[], axes = [0, 0, -1, 0, 0, -1, 0, 0]) => pad(0, "045e-02ea-Microsoft X-Box One S pad", [], { mapping: "", axes, buttons: Array.from({ length: 11 }, (_, i) => ({ pressed: held.includes(i), value: held.includes(i) ? 1 : 0 })) });
    const down = (p: Gamepad) => standard(p).buttons.flatMap((b, i) => (b.pressed ? [i] : []));
    expect(down(raw([]))).toEqual([]);
    expect(down(raw([], [0, 0, 0, 0, 0, 0, 0, 0]))).toEqual([]);
    expect(down(raw([0]))).toEqual([0]);
    expect(down(raw([6, 7]))).toEqual([8, 9]);
    expect(down(raw([], [0, 0, 1, 0, 0, 1, -1, 1]))).toEqual([6, 7, 13, 14]);
    expect(standard(raw([], [0.1, 0.2, -1, 0.3, 0.4, -1, 0, 0])).axes).toEqual([0.1, 0.2, 0.3, 0.4]);
  });
});
