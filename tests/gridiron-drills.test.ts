import { describe, expect, it } from "vitest";
import { DRILLS, EVENTS, gifts, makeDrill, usual, type DKey, type Drill, type DrillId } from "../src/games/gridiron/rtg/drills";
import type { Player } from "../src/games/gridiron/gmTypes";

const man = (v: number) => ({ attrs: Object.fromEntries(["spd", "str", "agi", "awr", "thp", "tas", "tam", "tad"].map((k) => [k, v])) }) as unknown as Player;
const luck = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** Somebody with good hands: he does what the screen tells him, as it tells him. */
function play(d: Drill, good: boolean, dt = 1 / 60) {
  let held: DKey | null = null, last = -1;
  for (let n = 0; n < 60 * 120 && !d.done; n++) {
    d.tick(dt);
    if (!good || d.done) continue;
    const s = d.show();
    if (s.meter && (d.id === "jump" || d.id === "longball")) {
      if (s.meter.name === "Height") { if (s.meter.at > 0.58 && s.meter.at < 0.66) { d.press("a"); d.release("a"); } }
      else if (held && s.meter.at >= 0.87) { d.release("a"); held = null; } else if (!held && s.prompt) { d.press("a"); held = "a"; }
      continue;
    }
    if (d.id === "bench") { if (s.prompt && Math.abs(s.meter!.at - 0.5) < 0.05) d.press("both"); continue; }
    if (d.id === "forty" || d.id === "race") { if (s.prompt === "a" && d.t - last > 0.12) { d.press("a"); d.release("a"); last = d.t; } if (s.prompt === "b") d.press("b"); continue; }
    if (d.id === "hotread") { const t = s.targets.find((x) => x.open && x.state === "lit" && x.ring > 0.25); if (t) d.press(t.key); continue; }
    const t = s.targets.find((x) => x.state === "lit");
    if (d.id === "passing") { if (t && t.ring >= 0.98) d.press(t.key); continue; }
    if (d.id === "pocket") { if (s.prompt) d.press(s.prompt); continue; }
    if (s.prompt && t && t.ring > 0.85) d.press(s.prompt);
  }
  return d.done!;
}
const ALL = Object.keys(DRILLS) as DrillId[];

describe("the drills", () => {
  it("each come to an end, with a result, whether or not he does anything", () => {
    for (const id of ALL) for (const v of [35, 70, 99]) {
      const idle = play(makeDrill(id, man(v), luck(v)), false), done = play(makeDrill(id, man(v), luck(v)), true), let_ = usual(id, man(v), luck(v));
      for (const x of [idle, done, let_]) { expect(x, `${id} ${v}`).toBeTruthy(); expect(x.score).toBeGreaterThanOrEqual(1); expect(x.score).toBeLessThanOrEqual(99); expect(x.text).not.toMatch(/NaN|undefined/); }
      expect(done.score, `${id} ${v}: hands count`).toBeGreaterThan(idle.score);
    }
  });
  it("reward the man as well as the hands", () => {
    for (const id of ALL) expect(play(makeDrill(id, man(92), luck(3)), true).score, id).toBeGreaterThan(id === "pocket" || id === "hotread" ? 80 : play(makeDrill(id, man(45), luck(3)), true).score);
  });
  it("give an A to a star who does it right, in real numbers", () => {
    const f = play(makeDrill("forty", man(92), luck(4)), true);
    expect(f.value).toBeGreaterThan(4.2); expect(f.value).toBeLessThan(4.6);
    for (const id of ALL) if (id !== "race") expect(play(makeDrill(id, man(92), luck(5)), true).score, id).toBeGreaterThanOrEqual(85);
  });
  it("do not depend on how fast the computer draws", () => {
    for (const id of ["forty", "shuttle", "jump"] as DrillId[]) { const a = play(makeDrill(id, man(75), luck(6)), true, 1 / 144), b = play(makeDrill(id, man(75), luck(6)), true, 1 / 40); expect(Math.abs(a.score - b.score), id).toBeLessThan(16); }
  });
  it("call a false start and let him go again", () => {
    const d = makeDrill("forty", man(80), () => 0);
    while (d.t < 1.2) d.tick(1 / 60);
    d.press("a");
    expect(d.said).toMatch(/False start/);
    expect(d.show().clock).toBe(0);
    expect(play(d, true).score).toBeGreaterThan(50);
  });
  it("leave something for good after an A, and never open a limit", () => {
    const p = man(80), top = man(99), a = EVENTS.combine.map((id) => ({ id, value: 1, text: "", score: 90, letter: "A" }));
    expect(gifts(p, a).length).toBeGreaterThan(3);
    expect(p.attrs.str).toBe(83);
    expect(gifts(top, a)).toEqual([]);
    expect(gifts(man(80), a.map((x) => ({ ...x, score: 84 })))).toEqual([]);
  });
});
