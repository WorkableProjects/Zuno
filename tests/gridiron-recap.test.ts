import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { advance, newCareer, userTeam } from "../src/games/gridiron/gmCareer";
import { buildRecap, gradeFromScore, gradeScore } from "../src/games/gridiron/gmRecap";
import { History } from "../src/games/gridiron/screens/League";
import { Recap } from "../src/games/gridiron/screens/Recap";
import { Hub } from "../src/games/gridiron/screens/Hub";
import { Ctx } from "../src/games/gridiron/screens/ui";
import type { Career } from "../src/games/gridiron/gmTypes";

function season(seed = 5): Career {
  const c = newCareer({ seed, teamId: 3, coachName: "T", slot: 1 });
  for (let i = 0; i < 400 && !c.history.length; i++) advance(c);
  return c;
}
const render = (c: Career, el: Parameters<typeof createElement>[0], props: object = {}) =>
  renderToString(createElement(Ctx.Provider, { value: { c, update: () => {}, openPlayer: () => {}, go: () => {} } }, createElement(el as never, props))).replace(/<!-- -->/g, "");

describe("recap grading", () => {
  it("grade boundaries", () => {
    for (const [s, g] of [[100, "A+"], [90, "A+"], [89.9, "A"], [80, "A"], [72, "B+"], [64, "B"], [56, "C+"], [48, "C"], [36, "D"], [35.9, "F"], [0, "F"]] as const) expect(gradeFromScore(s)).toBe(g);
  });
  it("a title run grades above a losing missed-playoffs year", () => {
    const base = { t: 0, capSpace: 10 };
    const top = gradeScore({ ...base, w: 15, l: 2, finish: "Won the Zuno Bowl", goalMet: true, jobDelta: 15 });
    const bad = gradeScore({ ...base, w: 3, l: 14, finish: "Missed the playoffs", goalMet: false, jobDelta: -18 });
    expect(gradeFromScore(top)).toBe("A+");
    expect(gradeFromScore(bad)).toBe("F");
  });
});

describe("season end", () => {
  const c = season();
  it("appends a recap with 3-6 moments", () => {
    expect(c.recaps?.length).toBe(1);
    const r = c.recaps![0];
    expect(r.year).toBe(c.history[0].year);
    expect(r.gmGrade).toMatch(/^[A-DF]\+?$/);
    expect(r.moments.length).toBeGreaterThanOrEqual(3);
    expect(r.moments.length).toBeLessThanOrEqual(6);
  });
  it("leaders are the user's team stat leaders", () => {
    const r = buildRecap(c, c.history[0]);
    expect(r.leaders.length).toBeGreaterThan(0);
    for (const l of r.leaders) {
      expect(c.players[l.playerId].teamId).toBe(userTeam(c).id);
      const key = ({ "Passing yards": "pYds", "Rushing yards": "rYds", "Receiving yards": "recYds", Sacks: "sck", Interceptions: "dInt" } as const)[l.stat as "Sacks"];
      expect(c.seasonStats[l.playerId][key]).toBe(l.value);
      for (const p of Object.values(c.players)) if (p.teamId === userTeam(c).id && c.seasonStats[p.id]) expect(c.seasonStats[p.id][key]).toBeLessThanOrEqual(l.value);
    }
  });
  it("Recap, History and Hub render", () => {
    const html = render(c, Recap);
    for (const t of ["GM grade", "Awards", "Team leaders", "Moments", "Continue"]) expect(html).toContain(t);
    expect(render(c, Recap, { year: 1900 })).toContain("Finish a season");
    expect(render(c, History)).toContain("Trophy room");
    expect(render(c, Hub, { onPlay: () => {}, onWatch: () => {}, onAdvance: () => {} })).toContain("Open recap");
  });
});
