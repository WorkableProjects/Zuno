import { describe, expect, it } from "vitest";
import { newCareer, gameSeed } from "../src/games/gridiron/gmCareer";
import { createGame, step, type GameState, type PlayRecord } from "../src/games/gridiron/gmEngine";
import { COLOR_TEMPLATES, COMMENTARY_KEYS, PLAY_TEMPLATES, SITUATION_KEYS, commentaryFor, fill, keyFor, playerOfPlay, statLineFor } from "../src/games/gridiron/gmCommentary";

function plays(n = 600): PlayRecord[] {
  const c = newCareer({ seed: 7, teamId: 2, coachName: "T", slot: 1 });
  const sg = c.schedule.find((x) => x.home === c.userTeam || x.away === c.userTeam)!;
  const g: GameState = createGame({ home: c.teams[sg.home], away: c.teams[sg.away], players: c.players, seed: gameSeed(c, sg), week: sg.week, userTeam: null });
  const out: PlayRecord[] = [];
  for (let i = 0; i < n && g.phase !== "final"; i++) {
    const r = step(g);
    if (r) out.push(r);
  }
  return out;
}

describe("gridiron commentary", () => {
  const recs = plays();
  it("is deterministic for the same record and context", () => {
    for (const r of recs.slice(0, 80)) {
      const ctx = { off: "AAA", def: "BBB", diff: 3 };
      expect(commentaryFor(r, ctx)).toEqual(commentaryFor(r, ctx));
    }
  });
  it("has at least three variants for every key and situation, with no empty output or stray braces", () => {
    for (const k of COMMENTARY_KEYS) expect(PLAY_TEMPLATES[k].length).toBeGreaterThanOrEqual(3);
    for (const k of SITUATION_KEYS) expect(COLOR_TEMPLATES[k].length).toBeGreaterThanOrEqual(3);
    const seen = new Set<string>();
    for (const r of recs) {
      const out = commentaryFor(r, { off: "AAA", def: "BBB", diff: 0 });
      seen.add(out.key);
      expect(out.lead.length).toBeGreaterThan(0);
      expect(out.lead).not.toMatch(/[{}]/);
      expect(out.color ?? "").not.toMatch(/[{}]/);
      expect(out.lead).not.toMatch(/\p{Extended_Pictographic}/u);
    }
    expect(seen.size).toBeGreaterThan(8);
  });
  it("never repeats the previous lead when it is passed back, even for the same key", () => {
    // Force the same play through many indices: every variant should be reachable and none consecutive.
    const base = recs.find((r) => keyFor(r) === "runShort")!;
    let prev: string | undefined;
    const leads = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const { lead } = commentaryFor({ ...base, n: i }, { prev, seed: i, off: "AAA", def: "BBB" });
      expect(lead).not.toBe(prev);
      leads.add(lead);
      prev = lead;
    }
    expect(leads.size).toBeGreaterThanOrEqual(3);
    let p2: string | undefined;
    for (const r of recs) {
      const { lead } = commentaryFor(r, { prev: p2, off: "AAA", def: "BBB" });
      expect(lead).not.toBe(p2);
      p2 = lead;
    }
  });
  it("names the scorer in touchdown lines", () => {
    const tds = recs.filter((r) => r.spec.outcome.touchdown && !r.spec.outcome.defTouchdown);
    expect(tds.length).toBeGreaterThan(0);
    for (const r of tds) {
      const o = r.spec.outcome;
      const { lead } = commentaryFor(r, { off: "AAA", def: "BBB" });
      const scorer = r.spec.offPlayers[o.kind === "complete" ? o.targetIdx ?? 0 : o.carrierIdx ?? 0]?.name;
      if (scorer) expect(lead).toContain(scorer);
    }
  });
  it("builds a player-of-the-play stat line", () => {
    const line = statLineFor({ rec: 6, recYds: 112, recTd: 1 } as never, "rec");
    expect(line).toBe("6 rec, 112 yds, 1 TD");
    expect(fill("a {x} b {p}.", { p: "Z" })).toBe("a b Z.");
    expect(recs.some((r) => playerOfPlay(r) !== null)).toBe(true);
  });
});
