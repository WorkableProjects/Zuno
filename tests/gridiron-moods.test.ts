import { describe, expect, it } from "vitest";
import { moodsAfter, type After } from "../src/games/gridiron/field3d/moods";

const spots = Array.from({ length: 22 }, (_, i) => ({ x: i < 11 ? 48 + (i > 5 ? 9 : i ? 1 : -4) : 51 + (i > 17 ? 8 : 0), z: 14 + (i % 11) * 2.2 }));
const base = (x: Partial<After>): After => ({ events: [], spots, dir: 1, gained: 4, needed: 10, passer: 0, seed: 1, ...x });
const many = (x: Partial<After>) => Array.from({ length: 60 }, (_, seed) => moodsAfter(base({ ...x, seed })));
describe("the seconds after a whistle", () => {
  it("points for a first down, and only for a first down", () => {
    const ev = [{ t: 3, kind: "down" as const, who: 8, by: 19 }];
    for (const m of many({ events: ev, gained: 12 })) expect(m.get(8)?.act).toBe("first");
    for (const m of many({ events: ev, gained: 4 })) expect([...m.values()].some((x) => x.act === "first")).toBe(false);
  });
  it("sends two of his line to a quarterback who has been sacked", () => {
    for (const m of many({ events: [{ t: 3, kind: "sack", who: 0, by: 13 }, { t: 3, kind: "down", who: 0, by: 13 }], gained: -6 })) { const up = [...m.entries()].filter(([, x]) => x.act === "grab" && x.by === 0); expect(up).toHaveLength(2); for (const [i] of up) expect(i).toBeLessThan(6); }
  });
  it("leaves a man with a ball he dropped, and his quarterback behind him", () => {
    for (const m of many({ events: [{ t: 2, kind: "drop", who: 7 }, { t: 2.2, kind: "incomplete" }] })) { expect(["slump", "crown"]).toContain(m.get(7)?.act); expect(m.get(0)).toMatchObject({ act: "clap", at: 7 }); }
  });
  it("often offers a hand to the man on the ground, from either side", () => {
    const hands = many({ events: [{ t: 3, kind: "down", who: 8, by: 19 }] }).map((m) => [...m.entries()].find(([, x]) => x.act === "grab" && x.by === 8)?.[0]);
    expect(hands.filter((i) => i !== undefined && i >= 11).length).toBeGreaterThan(8);
    expect(hands.filter((i) => i !== undefined && i < 11).length).toBeGreaterThan(8);
  });
  it("gives a man one thing to do, beside somebody who is really there, and leaves scores and kicks alone", () => {
    for (const events of [[{ t: 3, kind: "down", who: 8, by: 19 }], [{ t: 2, kind: "tip", who: 18 }, { t: 2.1, kind: "incomplete", who: 7 }], [{ t: 2, kind: "interception", who: 20 }]] as After["events"][]) for (const m of many({ events })) for (const [i, x] of m) { expect(i).toBeLessThan(22); if (x.by !== undefined) { expect(x.by).not.toBe(i); expect(x.far).toBeGreaterThan(0.8); } }
    for (const m of many({ events: [{ t: 3, kind: "touchdown", who: 8 }] })) expect(m.size).toBe(0);
  });
});
