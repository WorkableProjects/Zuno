import { PART_COUNT } from "../src/games/gridiron/sim/physics/body";
import { beforeAll, describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { cueFor, isLive, STARS } from "../src/games/gridiron/broadcast/playoffShow";
import { finalShow, halftime, isSegment, makeShow, pregame } from "../src/games/gridiron/broadcast/director";
import { conditions, getTheme } from "../src/games/gridiron/broadcast/themes";
import { snapView } from "../src/games/gridiron/broadcast/view";
import { seenLive } from "../src/games/gridiron/broadcast/bugState";
import { SegmentLayer } from "../src/games/gridiron/broadcast/segments/SegmentLayer";
import { matchupColors } from "../src/games/gridiron/broadcast/situation";
import { ceremonyShot, coinPlace, LANDS, lengthOf, podiumAt, walkoutAt, walkoutLength, writePose } from "../src/games/gridiron/field3d/ceremonyPlan";
import { advance, newCareer } from "../src/games/gridiron/gmCareer";
import { createGame } from "../src/games/gridiron/gmEngine";
import { DEFAULT_RULES } from "../src/games/gridiron/gmRules";
import type { Career } from "../src/games/gridiron/gmTypes";
import { Ctx } from "../src/games/gridiron/screens/ui";
import { bracketOf, eventOf, missingStats, playoffLeaders, roadOf, standingOf, statusLine, teamsLeft, type Round } from "../src/games/gridiron/shell/bracket";
import { Gameday } from "../src/games/gridiron/shell/Gameday";
import { screenOffered, visibleSections } from "../src/games/gridiron/shell/nav";
import { PlayoffBracket, PlayoffGames, PlayoffLeaders, Road } from "../src/games/gridiron/shell/Playoffs";

const render = (el: unknown, c: Career, props: object = {}) =>
  renderToString(createElement(Ctx.Provider, { value: { c, update: () => {}, openPlayer: () => {}, go: () => {} } }, createElement(el as never, props))).replace(/<!-- -->/g, "");
const ROUNDS: Array<Round | "OVER"> = ["WC", "DIV", "CONF", "BOWL", "OVER"];
/** One season per field size, kept as it stood at the start of every round. */
const seasons: Record<number, Partial<Record<Round | "OVER", Career>>> = {};
const at = (teams: number, round: Round | "OVER") => structuredClone(seasons[teams][round]!);

beforeAll(() => {
  for (const teams of [8, 12, 14]) {
    const c = newCareer({ seed: 7, teamId: 2, coachName: "T", slot: 1, rules: { ...DEFAULT_RULES, playoffTeams: teams } });
    while (c.phase === "regular") advance(c);
    seasons[teams] = {};
    for (;;) {
      seasons[teams][eventOf(c) ?? "OVER"] = structuredClone(c);
      if (c.phase !== "playoffs") break;
      advance(c);
    }
  }
}, 300_000);

describe("the bracket", () => {
  it("draws every field size, with byes only where the rules give them", () => {
    for (const [teams, first, byes] of [[8, "DIV", 0], [12, "WC", 4], [14, "WC", 2]] as const) {
      const c = at(teams, first), b = bracketOf(c)!;
      expect(b.field * 2).toBe(teams);
      expect(Object.keys(b.seeds)).toHaveLength(teams);
      expect(Object.keys(b.seeds).map(Number).filter((id) => roadOf(c, id)[0].state === "bye")).toHaveLength(byes);
      expect(teamsLeft(c, b)).toHaveLength(teams);
      expect(teamsLeft(at(teams, "BOWL"))).toHaveLength(2);
    }
  });
  it("reads the same for a club that is in, out, resting or never made it, right through the offseason", () => {
    for (const teams of [8, 12, 14]) for (const r of ROUNDS) {
      if (!seasons[teams][r]) continue;
      const c = at(teams, r), b = bracketOf(c)!;
      const want = new Map<string, number>();
      for (const t of c.teams) want.set(standingOf(c, t.id, b).state, t.id);
      for (const [state, id] of want) {
        c.userTeam = id;
        for (const [name, el] of [["bracket", PlayoffBracket], ["games", PlayoffGames], ["road", Road], ["leaders", PlayoffLeaders], ["gameday", Gameday]] as const) {
          const html = render(el, c);
          expect(html, `${teams} ${r} ${state} ${name}`).not.toMatch(/undefined|NaN|\[object/);
          expect(html.match(/data-screen-title/g), `${teams} ${r} ${state} ${name}`).toHaveLength(1);
        }
        expect(statusLine(c, id).length).toBeGreaterThan(8);
      }
      if (r === "OVER") expect(want.has("champion")).toBe(true);
    }
  }, 120_000);
  it("a rested top seed is not told his season is over", () => {
    const c = at(14, "WC"), b = bracketOf(c)!;
    c.userTeam = Number(Object.keys(b.seeds).find((id) => b.seeds[Number(id)] === 1));
    const html = render(Gameday, c);
    expect(html).not.toContain("season is over");
    expect(html).toContain("Watch live");
  });
  it("keeps player lines for every playoff game", () => {
    const c = at(14, "OVER");
    expect(missingStats(c)).toBe(false);
    expect(playoffLeaders(c, "pYds")[0].v).toBeGreaterThan(200);
  });
  it("shows the section only once the field is set, and God beside it", () => {
    expect(visibleSections(false, false).map(([id]) => id)).not.toContain("playoffs");
    expect(visibleSections(true, true).slice(0, 2).map(([id]) => id)).toEqual(["gameday", "playoffs"]);
    expect(visibleSections(true, true)).toHaveLength(7);
    expect(screenOffered("road", false)).toBe(false);
  });
});

describe("playoff shows", () => {
  const show = (r: Round) => {
    const c = at(14, r), game = c.schedule.find((g) => g.round === r)!;
    const g = createGame({ home: c.teams[game.home], away: c.teams[game.away], players: c.players, seed: 3, week: game.week, playoff: true });
    const theme = getTheme(({ WC: "wildcard", DIV: "divisional", CONF: "conference", BOWL: "bowl" } as const)[r]);
    return { s: makeShow(c, game, theme, conditions("Clear", 3, 20), null), v: snapView(g), seen: { ...seenLive(g), score: [27, 20] as [number, number] }, theme, mvp: g.home.id };
  };
  const kinds = (items: ReturnType<typeof pregame>) => items.flatMap((i) => (isSegment(i.payload) ? [i.payload.kind] : []));
  it("does more each round", () => {
    const [wc, div, conf, bowl] = (["WC", "DIV", "CONF", "BOWL"] as const).map(show);
    expect(kinds(pregame(wc.s, wc.v, "full")).filter((k) => k === "walkout")).toHaveLength(1);
    expect(kinds(pregame(div.s, div.v, "full")).filter((k) => k === "walkout")).toHaveLength(2);
    expect(STARS.WC < STARS.DIV && STARS.DIV < STARS.CONF && STARS.CONF < STARS.BOWL).toBe(true);
    expect(kinds(pregame(bowl.s, bowl.v, "full"))).toContain("coin");
    expect(kinds(halftime(conf.s, conf.v, conf.seen, "full", [], () => ({}) as never))).not.toContain("halfshow");
    expect(kinds(halftime(bowl.s, bowl.v, bowl.seen, "full", [], () => ({}) as never))).toContain("halfshow");
    expect(kinds(finalShow(div.s, div.v, div.seen, null, "full"))).not.toContain("podium");
    expect(kinds(finalShow(conf.s, conf.v, conf.seen, null, "full"))).toContain("podium");
    expect(kinds(finalShow(bowl.s, bowl.v, bowl.seen, null, "full"))[0]).toBe("podium");
    expect(pregame(bowl.s, bowl.v, "off")).toEqual([]);
  });
  it("puts names over the 3D field, and a full board when there is none", () => {
    const { s, v, seen, theme } = show("BOWL");
    const colors = matchupColors(s.teams[0], s.teams[1]);
    for (const it of [...pregame(s, v, "full"), ...halftime(s, v, seen, "full", [], () => ({}) as never), ...finalShow(s, v, seen, null, "full")]) {
      if (!isSegment(it.payload) || !isLive(it.payload)) continue;
      const cue = cueFor(it.payload, "BOWL", 1, it.ms)!;
      expect(cue.rate).toBeCloseTo(1, 1);
      for (const live of [true, false]) {
        const html = renderToString(createElement(SegmentLayer, { item: { ...it, id: 1, queuedAt: 0 }, stage: { show: s, teams: s.teams, colors }, theme, reduced: !live, live, clear: "left", onSkip: () => {} }));
        expect(html).toContain("Skip");
        expect(html.includes('class="lv ')).toBe(live);
        expect(html).not.toMatch(/undefined|NaN|\[object/);
      }
    }
  });
});

describe("ceremonies", () => {
  const mouth: [number, number, number] = [-13, 0, 14.2];
  it("every pose keeps the feet on the ground and the head above them", () => {
    const out = new Float32Array(PART_COUNT * 7);
    for (const pose of ["run", "stand", "clap", "cheer", "lift", "flip"] as const) for (let t = 0; t < 4; t += 0.13) {
      writePose(out, { x: 3, z: 5, yaw: 1, pose, t }, 1.05);
      expect([...out].every(Number.isFinite)).toBe(true);
      const low = Math.min(out[10 * 7 + 1], out[13 * 7 + 1]);
      expect(low).toBeGreaterThan(0.03);
      expect(low).toBeLessThan(0.3);
      expect(out[3 * 7 + 1]).toBeGreaterThan(1.3);
    }
  });
  it("nobody jumps, runs through the goalpost or stands in anybody else", () => {
    for (let i = 0; i < 22; i++) for (let t = 0; t < walkoutLength(4); t += 1 / 30) {
      const a = walkoutAt(mouth, i, 4, t), b = walkoutAt(mouth, i, 4, t + 1 / 30);
      // Men waiting for their names are out of sight in the tunnel until they start.
      if (a.x > mouth[0] - 4) expect(Math.hypot(b.x - a.x, b.z - a.z), `man ${i} at ${t}`).toBeLessThan(0.6);
      if (Math.abs(a.x + 1) < 0.6) expect(Math.abs(a.z - 24.4)).toBeGreaterThan(0.4);
    }
    for (let i = 0; i < 17; i++) for (let j = 0; j < i; j++) { const [a, b] = [podiumAt(i, 5), podiumAt(j, 5)]; expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.6); }
  });
  it("the coin lands flat and every camera stays above the grass", () => {
    expect(coinPlace(LANDS).at[1]).toBeCloseTo(0.03, 2);
    for (const kind of ["walkout", "coin", "halfshow", "podium", "mvp"] as const) for (const aspect of [1.6, 0.46]) for (let t = 0; t < lengthOf({ kind, stars: 4 }); t += 0.1) {
      const s = ceremonyShot({ kind, stars: 4, round: "BOWL" }, t, mouth, aspect);
      expect([...s.eye, ...s.target, s.fov].every(Number.isFinite)).toBe(true);
      expect(s.eye[1]).toBeGreaterThan(0.4);
    }
  });
});
