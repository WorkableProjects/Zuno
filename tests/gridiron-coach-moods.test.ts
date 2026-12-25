import { describe, expect, it } from "vitest";
import { greetingOf } from "../src/games/gridiron/broadcast/director";
import { acting } from "../src/games/gridiron/field3d/life";
import { GREET, sceneLength, sceneShot } from "../src/games/gridiron/field3d/scenePlan";
import { P } from "../src/games/gridiron/sim/physics/body";
import { cueOf } from "../src/games/gridiron/gmFieldSfx";

const team = (name: string) => ({ name, colors: ["#123456", "#ffffff"] });
const view = (plays: number, side: 0 | 1) => ({ teams: [team("Home"), team("Away")], drives: [{ team: side, plays, yards: 70, result: "Touchdown" }] }) as never;
const play = (outcome: object, poss: 0 | 1 = 0) => ({ poss, n: 4, spec: { outcome } }) as never;

describe("a coach and the men who scored", () => {
  it("meets them after a touchdown, whoever scored it, and not after anything else", () => {
    expect(greetingOf(play({ kind: "run", yards: 9 }), view(3, 0), 1, 0.2)).toBeNull();
    const run = greetingOf(play({ kind: "run", yards: 9, touchdown: true, carrierIdx: 6 }), view(9, 0), 1, 0.2)!.payload;
    expect(run.kind === "moment" && [run.scene.kind, run.side, run.scene.who]).toEqual(["greet", 0, 6]);
    expect(run.kind === "moment" && run.words).toContain("9 plays");
    const back = greetingOf(play({ kind: "interception", yards: 0, defTouchdown: true, defenderIdx: 7 }, 0), view(3, 0), 1, 0.9)!.payload;
    expect(back.kind === "moment" && [back.side, back.scene.who]).toEqual([1, 18]);
  });
  it("has time for every helmet, and a camera in front of them on either sideline", () => {
    expect(sceneLength({ kind: "greet" })).toBeGreaterThan(GREET.beat * (GREET.men + 1));
    for (const side of [0, 1] as const) { const s = sceneShot({ key: 1, kind: "greet", side }, 1, { x: 60, z: side ? 48 : 0.5 }, 1.6, 1); expect(Math.sign(s.eye[2] - (side ? 48 : 0.5))).toBe(side ? -1 : 1); }
  });
  it("puts a hand out once for each of them", () => {
    const at = (t: number) => acting("tap", t, 0.3)[P.armR];
    expect(at(GREET.beat)).not.toEqual(at(GREET.beat * 1.5));
    expect(at(GREET.beat * 2).map((x) => Math.round(x * 50))).toEqual(at(GREET.beat * 4).map((x) => Math.round(x * 50)));
  });
});
describe("the sound of a play in your own hands", () => {
  it("roars for the home side and goes quiet for the other", () => {
    expect(cueOf({ t: 1, kind: "touchdown" }, [50, 20], true)[0].name).toBe("roar");
    expect(cueOf({ t: 1, kind: "touchdown" }, [50, 20], false)[0].name).toBe("hush");
    expect(cueOf({ t: 1, kind: "contact", value: 1 }, [50, 20], true)).toEqual([]);
  });
});
