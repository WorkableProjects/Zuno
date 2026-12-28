import { expect, it } from "vitest";
import { frameSize, PART_FLOATS } from "../src/games/gridiron/sim/log/playlog";
import { P } from "../src/games/gridiron/sim/physics/body";
import { runPlay } from "../src/games/gridiron/sim/play/run";
import { buildPlan } from "../src/games/gridiron/sim/plan/build";
import { BOOK } from "../src/games/gridiron/sim/plan/book";
import { runMoves } from "../src/games/gridiron/sim/play/moves";
import { FIELD_W } from "../src/games/gridiron/sim/play/football";
import { DEF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { jolt, snap } from "./gridironSim";

it("a runner on one side of the field has the ball in the arm by that sideline, and in the middle leaves it where it is", async () => {
  const J = await jolt();
  const tosses = BOOK.filter((b) => /-(toss|stretch)/.test(b.id)).slice(0, 9);
  let changes = 0, wide = 0, outside = 0;
  for (const p of tosses) for (const side of [1, -1] as const) for (const seed of [3, 8]) {
    const { log } = runPlay(J, snap(buildPlan({ ...p.call, side }), DEF_CATALOG[seed % 5].call, seed), 0), size = frameSize(log.players.length);
    for (const e of log.events) if (e.kind === "hand") {
      changes++;
      const f = Math.min(log.frames - 1, Math.round((e.t + 0.4) * log.hz)), at = (part: number) => { const o = f * size + e.who! * P_COUNT * PART_FLOATS + part * PART_FLOATS; return log.data.subarray(o, o + 3); }, ball = log.data.subarray((f + 1) * size - PART_FLOATS, (f + 1) * size);
      const gap = (a: Float32Array) => Math.hypot(a[0] - ball[0], a[1] - ball[1], a[2] - ball[2]);
      if (e.t + 0.4 > (log.frames - 1) / log.hz || log.holder[f] !== e.who || log.events.some((x) => x.kind === "hand" && x !== e && Math.abs(x.t - e.t) < 0.5)) continue;
      // The ball really is in that hand.
      expect(gap(at(e.value ? P.handL : P.handR)), `${p.id} ${side} ${seed}`).toBeLessThan(gap(at(e.value ? P.handR : P.handL)));
      const z = at(P.pelvis)[2] - FIELD_W / 2;
      if (Math.abs(z) > 7) { wide++; if (z > 0 === (e.value === 0)) outside++; }
    }
  }
  console.log({ changes, wide, outside });
  expect(changes).toBeGreaterThan(3);
  expect(outside).toBeGreaterThanOrEqual(wide * 0.9);
}, 120_000);

it("the free hand is the one that holds people off", () => {
  const me = { spd: .7, agi: .7, str: .8, bcv: .7, weight: 220, tired: 0, tak: .5, awr: .5 } as unknown as Parameters<typeof runMoves>[0];
  const scene = (side: number, free: 1 | -1) => ({ free, threat: { ahead: 1, side, closing: 2, low: false, skills: me }, crowd: 0, roomL: 3, roomR: 3, speed: 6, toGoal: 30, toMarker: 5, down: 1, protect: false });
  const arm = (side: number, free: 1 | -1) => runMoves(me, scene(side, free)).some((m) => m.move === "stiffarm");
  expect([arm(-1, 1), arm(1, 1), arm(1, -1), arm(-1, -1)]).toEqual([true, false, true, false]);
});
const P_COUNT = 22;
