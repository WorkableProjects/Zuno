/** The officials: the whole rulebook, two flags at once, and a referee who is never cut off. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createGame, step, type GameState } from "../src/games/gridiron/gmEngine";
import { generateLeague } from "../src/games/gridiron/gmLeague";
import { enqueue, emptyQueue, advanceQueue, holdUntil, RANK } from "../src/games/gridiron/broadcast/eventQueue";
import { refereeWords, sceneLength, signalFor } from "../src/games/gridiron/field3d/scenePlan";
import { crewFor, DEAD_BALL, leanOn } from "../src/games/gridiron/sim/rules/fouls";
import { breaths, voiceScore } from "../src/games/gridiron/gmVoice";

const L = generateLeague(42);
describe("the rulebook", () => {
  it("calls about as many fouls as a real game has, of many kinds, and always leaves a legal ball", () => {
    const seen: Record<string, number> = {}, games = 150;
    let flags = 0;
    for (let i = 0; i < games; i++) {
      const g = createGame({ home: L.teams[i % 32], away: L.teams[(i + 9) % 32], players: L.players, seed: 900 + i });
      for (let k = 0; k < 500 && g.phase !== "final"; k++) {
        const r = step(g), pen = r?.spec.outcome.penalty;
        if (g.phase === "play") { expect(g.ballOn).toBeGreaterThanOrEqual(1); expect(g.ballOn).toBeLessThanOrEqual(99); expect(g.dist).toBeGreaterThanOrEqual(1); expect(g.dist).toBeLessThanOrEqual(100 - g.ballOn); }
        if (!pen) continue;
        flags++;
        seen[pen.name] = (seen[pen.name] ?? 0) + 1;
        if (DEAD_BALL.has(pen.name)) expect(Math.abs(pen.yards)).toBeLessThanOrEqual(5);
      }
      expect(g.phase).toBe("final");
    }
    if (process.env.SHOW) console.log(flags / games, Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, +(v / games).toFixed(2)])));
    expect(flags / games).toBeGreaterThan(8);
    expect(flags / games).toBeLessThan(18);
    for (const n of ["False start", "Offside", "Neutral zone infraction", "Encroachment", "Delay of game", "Illegal formation", "Too many men on the field", "Taunting", "Unsportsmanlike conduct"]) expect(seen[n] ?? 0, n).toBeGreaterThan(0);
  }, 60_000);
  it("the same crew works the whole game, and crews differ", () => {
    expect(crewFor(7)).toBe(crewFor(7));
    expect(new Set(Array.from({ length: 8 }, (_, i) => crewFor(i).referee)).size).toBe(8);
    expect(leanOn({ hands: 2, coverage: 3, safety: 4, order: 1 }, "Defensive holding")).toBe(3);
    expect(leanOn({ hands: 2, coverage: 3, safety: 4, order: 1 }, "Offensive holding")).toBe(2);
    expect(leanOn({ hands: 2, coverage: 3, safety: 4, order: 1 }, "Lowering the head to initiate contact")).toBe(4);
  });
});
describe("what he says", () => {
  it("sounds like a referee", () => {
    expect(refereeWords({ name: "False start", on: "off", yards: -5, num: 71, down: 3 })).toBe("False start, offense, number 71. Five-yard penalty. Still third down.");
    expect(refereeWords({ name: "Facemask", on: "def", yards: 15, autoFirst: true, num: 55, after: true, down: 1 })).toBe("Personal foul, facemask, defense, number 55. Fifteen-yard penalty, enforced at the end of the play. Automatic first down.");
    expect(refereeWords({ name: "Delay of game", on: "off", yards: -5, num: 12, down: 2 })).toBe("Delay of game, offense. Five-yard penalty. Still second down.");
    expect(refereeWords({ name: "Offensive holding", on: "off", yards: -4, num: 72, down: 1, half: true })).toContain("Half the distance to the goal.");
    expect(refereeWords({ name: "Offensive holding", on: "off", yards: 0, num: 72, down: 3, offset: { name: "Illegal contact", on: "def", num: 24 } })).toBe("There are fouls on both teams. Holding, offense, number 72. Illegal contact, defense, number 24. The penalties offset. Repeat third down.");
  });
  it("has a signal for each", () => {
    expect([signalFor("Taunting"), signalFor("Too many men on the field"), signalFor("Delay of game"), signalFor("Illegal use of hands"), signalFor("Encroachment")]).toEqual(["wide", "crown", "fold", "push", "hips"]);
  });
  it("takes it one breath at a time", () => expect(breaths("Holding, offense, number 72. Ten-yard penalty. Repeat second down.")).toEqual(["Holding, offense, number 72.", "Ten-yard penalty.", "Repeat second down."]));
  it("never sends his words away, and prefers a good voice to a robot", () => {
    const v = (name: string, localService = true, lang = "en-US") => voiceScore({ name, lang, localService });
    expect(v("Microsoft Guy Online (Natural)", false)).toBe(-1);
    expect(v("Evan (Enhanced)")).toBeGreaterThan(v("Alex"));
    expect(v("Alex")).toBeGreaterThan(v("Samantha"));
    expect(v("Samantha")).toBeGreaterThan(v("Fred"));
  });
});
describe("nobody cuts him off", () => {
  const item = (p: string, rank: 0 | 2 | 3, firm = false) => ({ rank, ms: 5000, hold: true, payload: p, firm });
  it("stays on air until he is done, and even a bigger graphic waits", () => {
    let q = enqueue(emptyQueue<string>(), [item("ref", RANK.segment, true)], 0);
    q = enqueue(q, [item("touchdown", RANK.takeover)], 1000);
    expect(q.active!.item.payload).toBe("ref");
    q = holdUntil(q, q.active!.item.id, 12_000);
    expect(advanceQueue(q, 11_900).active!.item.payload).toBe("ref");
    expect(advanceQueue(q, 12_100).active!.item.payload).toBe("touchdown");
    expect(enqueue(enqueue(emptyQueue<string>(), [item("card", RANK.segment)], 0), [item("touchdown", RANK.takeover)], 1000).active!.item.payload).toBe("touchdown");
  });
  it("is given time to read even without a voice", () => expect(sceneLength({ kind: "flag", words: 20 })).toBeGreaterThan(10));
});
describe("a voice on this device", () => {
  const said: string[] = [];
  beforeEach(() => {
    vi.useFakeTimers();
    said.length = 0;
    const speech = { getVoices: () => [{ name: "Alex", lang: "en-US", localService: true }], cancel: () => undefined, addEventListener: () => undefined, speak: (u: { text: string; onend: () => void }) => { said.push(u.text); if (!u.text.startsWith("Stuck")) setTimeout(() => u.onend(), 3000); } };
    vi.stubGlobal("window", { speechSynthesis: speech, setTimeout, clearTimeout, localStorage: { getItem: () => null } });
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined });
    vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(public text: string) {} });
  });
  it("is done after the last word, not before, and not when it hangs forever", async () => {
    const { announce } = await import("../src/games/gridiron/gmVoice");
    const done = vi.fn();
    expect(announce("One. Two. Three.", 1, done)).toBe(true);
    vi.advanceTimersByTime(8900);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(said).toEqual(["One.", "Two.", "Three."]);
    expect(done).toHaveBeenCalledTimes(1);
    const late = vi.fn();
    announce("Stuck.", 1, late);
    vi.advanceTimersByTime(20_000);
    expect(late).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
});
export type { GameState };
