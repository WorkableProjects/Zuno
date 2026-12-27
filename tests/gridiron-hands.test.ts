/** Hands: returners get to kicks, receivers catch with both hands, and the referee's arm goes the right way. */
import { describe, expect, it } from "vitest";
import { DEF_CATALOG, OFF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { Styles } from "../src/games/gridiron/field3d/style";
import { REFEREE_SPEAKS, refereeAct, sceneLength, type SceneCue } from "../src/games/gridiron/field3d/scenePlan";
import { planOf } from "../src/games/gridiron/plays/pickList";
import { frameSize } from "../src/games/gridiron/sim/log/playlog";
import { PART_COUNT, P, scaleOf } from "../src/games/gridiron/sim/physics/body";
import { runPlay } from "../src/games/gridiron/sim/play/run";
import { jolt, kick, snap } from "./gridironSim";

describe("returners", () => {
  it.each(["punt", "kickoff"] as const)("fields nearly every ordinary %s that can be fielded", async (kind) => {
    const J = await jolt();
    let [chances, got] = [0, 0];
    for (let seed = 1; seed <= 12; seed++) {
      const { log } = runPlay(J, kick(kind, seed, kind === "punt" ? 30 : 35));
      const has = (...k: string[]) => log.events.some((e) => k.includes(e.kind));
      // Out of the end zone or over the sideline is nobody's to catch.
      if (has("touchback") && !has("catch")) continue;
      chances++;
      if (has("catch", "faircatch", "recovery")) got++;
    }
    expect(chances).toBeGreaterThan(5);
    expect(got / chances).toBeGreaterThan(0.85);
  }, 180_000);
});

describe("receivers", () => {
  it("have both palms on the ball when they catch it", async () => {
    const J = await jolt();
    const size = frameSize(22);
    const passes = OFF_CATALOG.filter((p) => /short|medium|deep/.test((p as { call: { type: string } }).call.type));
    const near: number[] = [], far: number[] = [];
    for (let i = 0; i < 60 && near.length < 9; i++) {
      const { log } = runPlay(J, snap(planOf(passes[(i * 11) % passes.length] as never)!, (DEF_CATALOG[(i * 7) % DEF_CATALOG.length] as never as { call: never }).call, i));
      const c = log.events.find((e) => e.kind === "catch");
      if (!c) continue;
      const looks = new Styles(log, "hands", log.players.map((p) => scaleOf({ heightIn: p.heightIn, weightLb: p.weightLb, speed: 0, strength: 0, agility: 0 })));
      const t = c.t + 0.08, f = Math.round(t * log.hz), who = c.who!;
      const d = log.data.slice(f * size, (f + 1) * size);
      looks.apply(d.subarray(who * PART_COUNT * 7, who * PART_COUNT * 7 + PART_COUNT * 7), who, f / log.hz, log.holder[f] === who);
      const ball = size - 7;
      const palm = (part: number, s: number) => {
        const q = who * PART_COUNT * 7 + part * 7;
        const [x, y, z, w] = [d[q + 3], d[q + 4], d[q + 5], d[q + 6]];
        const v = s * 0.14;
        return Math.hypot(d[q] + v * (1 - 2 * (y * y + z * z)) - d[ball], d[q + 1] + v * 2 * (x * y + z * w) - d[ball + 1], d[q + 2] + v * 2 * (x * z - y * w) - d[ball + 2]);
      };
      const [l, r] = [palm(P.foreL, 1), palm(P.foreR, -1)];
      near.push(Math.min(l, r));
      far.push(Math.max(l, r));
    }
    const mid = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];
    expect(near.length).toBeGreaterThan(6);
    expect(mid(near)).toBeLessThan(0.16);
    expect(mid(far)).toBeLessThan(0.22);
  }, 180_000);
});

describe("the referee", () => {
  const cue = (more: Partial<SceneCue>): SceneCue => ({ key: 1, kind: "flag", signal: "hold", against: 0, dir: 1, words: 14, ...more });
  const arm = (more: Partial<SceneCue>) => refereeAct(cue(more), REFEREE_SPEAKS + 3);
  it("points back against the offense and on against the defense, whichever way they are going", () => {
    expect(arm({ against: 0, dir: 1 })).toBe("point");
    expect(arm({ against: 0, dir: -1 })).toBe("first");
    expect(arm({ against: 1, dir: 1 })).toBe("first");
    expect(arm({ against: 1, dir: -1 })).toBe("point");
    expect(arm({ declined: true })).toBe("wave");
  });
  it("switches his microphone on before he signals, and has time to finish", () => {
    expect(refereeAct(cue({}), 0.5)).toBe("mic");
    expect(sceneLength(cue({ words: 30 }))).toBeGreaterThan(REFEREE_SPEAKS + 8);
  });
});
