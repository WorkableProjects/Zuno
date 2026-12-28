import { describe, expect, it } from "vitest";
import { newCareer } from "../src/games/gridiron/gmCareer";
import { createGame } from "../src/games/gridiron/gmEngine";
import { applyEdits } from "../src/games/gridiron/gmGod";
import { exportCareerText, importCareerText } from "../src/games/gridiron/gmSave";
import { cadenceOf, callFor, CHECK_CALLS, NEW_PLAY, nextLine, ownCadence, readCadence, ROUTE_CALLS, split, WORDS, type Cadence } from "../src/games/gridiron/gmCadence";
import calls from "../src/games/gridiron/gmCalls.json";
import { CADENCES } from "../src/games/gridiron/nfl/cadences";
import PLAYERS from "../src/games/gridiron/nfl/players.json";
import { hotMenu } from "../src/games/gridiron/sim/control/menus";

const said = new Set((calls as Array<{ group: string; say: string }>).map((x) => `${x.group}:${x.say}`));
describe("cadences", () => {
  it("gives every quarterback one of his own, the same one each time, out of words that are recorded", () => {
    const seen = new Set<string>();
    for (let id = 1; id < 60; id++) {
      const c = ownCadence({ id });
      expect(c).toEqual(ownCadence({ id }));
      expect(readCadence(c)).toEqual(c);
      seen.add(JSON.stringify(c.lines.map((l) => l.words)));
      for (const l of c.lines) for (const w of l.words) expect(WORDS).toContain(w);
    }
    expect(seen.size).toBeGreaterThan(40);
    for (const w of WORDS) expect(said, w).toContain(`word:${w}`);
  });
  it("knows what the league's own say, and they are in the league", () => {
    const names = new Set((PLAYERS as unknown as { players: string[][] }).players.filter((p) => p[3] === "QB").map((p) => `${p[0]} ${p[1]}`));
    for (const [name, c] of Object.entries(CADENCES)) { expect(names, name).toContain(name); expect(readCadence(c)).toEqual(c); }
    expect(CADENCES["Dak Prescott"].lines[0].words[0]).toBe("Yeah, here we go!");
  });
  it("picks one at random by its odds, and not the same one twice running", () => {
    const c = cadenceOf({ id: 4, cadence: { voice: 0, pitch: 50, pace: 50, body: "none", lines: [{ id: 1, words: ["Set!", "Hut!"], odds: 5 }, { id: 2, words: ["Go!"], odds: 1 }, { id: 3, words: [], take: 7, name: "Mine", odds: 1 }] } });
    let last = -1, n = 0; const count: Record<number, number> = {}, r = () => (n = (n * 16807 + 11) % 2147483647) / 2147483647;
    for (let i = 0; i < 300; i++) { const l = nextLine(c, last, r); expect(l.id).not.toBe(last); last = l.id; count[l.id] = (count[l.id] ?? 0) + 1; }
    expect(count[1]).toBeGreaterThan(count[2]); expect(count[2]).toBeGreaterThan(10); expect(count[3]).toBeGreaterThan(10);
    expect(split(c.lines[0])).toEqual({ first: ["Set!"], last: "Hut!" });
    expect(split({ id: 1, words: ["Omaha!"], odds: 1 })).toEqual({ first: ["Omaha!"], last: "Hut!" });
  });
  it("throws out what is not a cadence, and keeps the rest", () => {
    expect(readCadence({ lines: [{ words: ["<b>"], odds: 3 }] })).toBeNull();
    expect(readCadence("x")).toBeNull();
    const c = readCadence({ voice: 99, pitch: -4, body: "dance", lines: [{ words: ["Set!", "nope", "Hut!"], odds: 40 }], own: { route: [1, "a"], bad: [2] } })!;
    expect(c).toMatchObject({ voice: 5, pitch: 0, body: "none", lines: [{ words: ["Set!", "Hut!"], odds: 5 }], own: { route: [1] } });
    expect(Object.keys(c.own!)).toEqual(["route"]);
  });
  it("has something recorded for every hot route and every change at the line", () => {
    for (const kind of ["wide", "slot", "end", "back"] as const) for (const leaf of [0, 1] as const) for (const o of hotMenu(kind, 8, leaf, "").options) if (o.route && !["stem", "smart"].includes(o.route)) expect(callFor(o.text), o.text).toMatchObject({ kind: "route" });
    for (const s of Object.values(ROUTE_CALLS)) expect(said, s).toContain(`route:${s}`);
    for (const s of [...Object.values(CHECK_CALLS), ...NEW_PLAY]) expect(said, s).toContain(`check:${s}`);
    expect(callFor("Player locked")).toBeNull();
  });
  it("can be given to any quarterback in a franchise with God Mode, is there after a save, and is his in a coached game", () => {
    const c = newCareer({ seed: 9, teamId: 1, coachName: "Sam Reed", slot: 1 }), qb = Object.values(c.players).find((p) => p.pos === "QB" && p.teamId === 7)!, mine: Cadence = { voice: 2, pitch: 60, pace: 40, body: "clap", lines: [{ id: 1, words: ["Omaha!", "Set!", "Hut!"], odds: 5 }, { id: 2, words: [], take: 3, name: "Mine", odds: 2 }] };
    const r = applyEdits(c, [{ op: "player.cadence", id: qb.id, cadence: mine }]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const back = importCareerText(exportCareerText(r.career)), saved = (back as { career?: typeof c }).career ?? (back as unknown as typeof c);
    expect(cadenceOf(saved.players[qb.id])).toEqual(mine);
    const g = createGame({ home: saved.teams[7], away: saved.teams[1], players: saved.players, seed: 3, rules: saved.rules });
    expect(cadenceOf(g.players[qb.id])).toEqual(mine);
    // Nothing but words that exist, and only for a man who takes the snap.
    expect(applyEdits(c, [{ op: "player.cadence", id: qb.id, cadence: { ...mine, lines: [] } }]).ok).toBe(false);
    expect(applyEdits(c, [{ op: "player.cadence", id: Object.values(c.players).find((p) => p.pos === "K")!.id, cadence: mine }]).ok).toBe(false);
    const own = applyEdits(r.career, [{ op: "player.cadence", id: qb.id, cadence: null }]);
    expect(own.ok && cadenceOf(own.career.players[qb.id])).toEqual(ownCadence(qb));
  });
});
