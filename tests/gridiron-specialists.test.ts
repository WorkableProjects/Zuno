/** Special teams jobs the coach hands out, and kicking on any down. */
import { describe, expect, it } from "vitest";
import { createGame, kickoffMan, nextDecision, placeKicker, punterOf, step, type GameState } from "../src/games/gridiron/gmEngine";
import { generateLeague, teamPlayers } from "../src/games/gridiron/gmLeague";
import { callOf } from "../src/games/gridiron/gmSpecial";
import { assign, doing, picked, tidySpecialists } from "../src/games/gridiron/gmSpecialists";
import { bookFor } from "../src/games/gridiron/sim/plan/special";
import { eligible, setChart } from "../src/games/gridiron/shell/Depth";
import { SPECIAL_JOBS } from "../src/games/gridiron/gmTypes";

const league = () => { const l = generateLeague(11); return { ...l, me: l.teams[1], men: teamPlayers(l.teams[1].id, l.players).filter((p) => !p.ps && !p.injury) }; };
const start = (l: ReturnType<typeof league>, seed: number) => createGame({ home: l.me, away: l.teams[2], players: l.players, seed });
/** Play on until this side has the ball on an early down in its own half. */
function early(l: ReturnType<typeof league>, seed = 3, from = 0): GameState {
  const g = start(l, seed);
  for (let i = 0; i < 400 && g.phase !== "final"; i++) { if (nextDecision(g).kind === "play" && g.poss === 0 && g.ballOn > from && g.ballOn < (from ? 90 : 60)) return g; step(g); }
  return early(l, seed + 1, from);
}

describe("special teams jobs", () => {
  it("fills every job on Auto, and uses the men you name", () => {
    const l = league();
    for (const j of SPECIAL_JOBS) expect(doing(l.me, j, l.players), j).toBeTruthy();
    const [a, b] = l.men.filter((p) => p.pos === "CB");
    const legs = l.men.filter((p) => p.pos === "P")[0];
    assign(l.me, "kr", a.id); assign(l.me, "pr", b.id); assign(l.me, "kos", legs.id);
    const g = start(l, 4);
    expect(kickoffMan(g, 0)?.id).toBe(legs.id);
    expect(placeKicker(g, 0)?.pos).toBe("K");
    expect(punterOf(g, 0)?.id).toBe(legs.id);
    const seen = new Set<string>();
    for (let seed = 4; seed < 10 && seen.size < 3; seed++) {
      const game = start(l, seed);
      for (let i = 0; i < 400 && game.phase !== "final"; i++) {
        const r = step(game);
        if (!r || r.spec.special === undefined || r.spec.special === null) continue;
        const mine = r.spec.offTeam === l.me.id;
        if (r.spec.special === "kickoff" && mine && !game.out.includes(legs.id)) { expect(r.spec.offPlayers[0].id).toBe(legs.id); seen.add("kos"); }
        if (r.spec.special === "kickoff" && !mine && !game.out.includes(a.id)) { expect(r.spec.defPlayers[0].id).toBe(a.id); expect(new Set(r.spec.defPlayers.map((p) => p.id)).size).toBe(11); seen.add("kr"); }
        if (r.spec.special === "punt" && !mine && !game.out.includes(b.id)) { expect(r.spec.defPlayers[0].id).toBe(b.id); seen.add("pr"); }
      }
    }
    expect([...seen].sort()).toEqual(["kos", "kr", "pr"]);
  });
  it("never gives one man two jobs on the same play, and falls back when he is hurt or gone", () => {
    const l = league();
    const [a, b] = l.men.filter((p) => p.pos === "WR");
    assign(l.me, "kr", a.id);
    expect(assign(l.me, "kr2", a.id)).toEqual(["kr"]);
    assign(l.me, "pr", b.id);
    b.injury = { name: "Ankle", weeks: 2 } as never;
    expect(picked(l.me, "pr", l.players)).toBeUndefined();
    expect(doing(l.me, "pr", l.players)?.id).not.toBe(b.id);
    b.injury = null as never;
    expect(doing(l.me, "pr", l.players)?.id).toBe(b.id);
    b.teamId = 9;
    tidySpecialists(l.me, l.players);
    expect(l.me.specialists?.pr).toBeUndefined();
    assign(l.me, "kr2", null);
    expect(l.me.specialists).toBeUndefined();
  });
});

describe("returners from the depth chart", () => {
  it("lets anybody on the roster return, and the newest choice counts", () => {
    const l = league(), lineman = l.men.find((p) => p.pos === "OT")!, qb = l.men.find((p) => p.pos === "QB")!, wr = l.men.find((p) => p.pos === "WR")!;
    for (const p of l.men) for (const slot of ["KR", "PR"] as const) expect(eligible(p, slot)).toBe(true);
    // Named on the special teams page first, then changed in the chart: the chart wins.
    assign(l.me, "kr", wr.id); assign(l.me, "pr", wr.id); assign(l.me, "kr2", lineman.id);
    setChart(l.me, { ...l.me.depth, KR: [lineman.id, ...(l.me.depth.KR ?? [])], PR: [qb.id, ...(l.me.depth.PR ?? [])] });
    expect(doing(l.me, "kr", l.players)?.id).toBe(lineman.id);
    expect(doing(l.me, "kr2", l.players)?.id).not.toBe(lineman.id);
    expect(doing(l.me, "pr", l.players)?.id).toBe(qb.id);
    // And they really go back there in the game.
    const seen = new Set<string>();
    for (let seed = 4; seed < 12 && seen.size < 2; seed++) {
      const g = start(l, seed);
      for (let i = 0; i < 400 && g.phase !== "final"; i++) {
        const r = step(g);
        if (!r?.spec.special || r.spec.offTeam === l.me.id) continue;
        if (r.spec.special === "kickoff" && !g.out.includes(lineman.id)) { expect(r.spec.defPlayers[0].id).toBe(lineman.id); seen.add("kr"); }
        if (r.spec.special === "punt" && !g.out.includes(qb.id)) { expect(r.spec.defPlayers[0].id).toBe(qb.id); seen.add("pr"); }
      }
    }
    expect([...seen].sort()).toEqual(["kr", "pr"]);
    // Changing something else leaves a named man alone.
    assign(l.me, "pr", wr.id);
    setChart(l.me, { ...l.me.depth, WR: [...l.me.depth.WR!].reverse() });
    expect(doing(l.me, "pr", l.players)?.id).toBe(wr.id);
  });
});

describe("kicking on any down", () => {
  it("punts, tries a field goal and runs the fakes before fourth down", () => {
    const p = early(league());
    expect(p.down).toBeLessThan(4);
    const punt = step(p, { fourth: "punt" })!;
    expect(punt.spec.special).toBe("punt");
    expect(p.poss).toBe(1);
    const f = early(league(), 3, 62);
    expect(step(f, { fourth: "fg" })!.spec.special).toBe("fg");
    expect(f.phase === "kickoff" || f.poss === 1).toBe(true);
  });
  it("a fake that comes up short before the last down is only a down", () => {
    const fake = bookFor("punt").find((x) => x.plan.fake)!.plan;
    let checked = 0;
    for (let seed = 1; seed < 30 && checked < 3; seed++) {
      const g = early(league(), seed * 5);
      const [down, dist] = [g.down, g.dist];
      if (down > 2) continue;
      const r = step(g, { fourth: "punt", kick: callOf(fake) });
      if (!r || r.spec.outcome.kind === "penalty" || r.spec.outcome.yards >= dist || g.poss !== 0 || g.phase !== "play") continue;
      expect(g.down).toBe(down + 1);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });
  it("leaves the staff to their habits", () => {
    const g = start(league(), 8);
    for (let i = 0; i < 400 && g.phase !== "final"; i++) { const down = nextDecision(g).kind; const r = step(g); if (r && (r.spec.special === "punt" || r.spec.special === "fg")) expect(down).toBe("fourth"); }
  });
});
