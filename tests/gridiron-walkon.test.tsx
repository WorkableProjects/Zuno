/** Every later drive opens with the offense walking on over something worth reading, and never the same thing twice running. */
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import { walkOn, type SegmentOf } from "../src/games/gridiron/broadcast/director";
import { watch } from "../src/games/gridiron/broadcast/dev/watch";
import { SegmentLayer } from "../src/games/gridiron/broadcast/segments/SegmentLayer";
import { matchupColors } from "../src/games/gridiron/broadcast/situation";
import { getTheme } from "../src/games/gridiron/broadcast/themes";
import type { Seen } from "../src/games/gridiron/broadcast/bugState";
import type { View } from "../src/games/gridiron/broadcast/view";
import { newCareer } from "../src/games/gridiron/gmCareer";

const career = newCareer({ seed: 7, teamId: 2, coachName: "T", slot: 1 });
const league = [1, 2, 3, 4, 5].map((id) => ({ id, away: `A${id}`, home: `H${id}`, score: [id, id * 3] as [number, number], state: "Q2 4:10", final: false }));
it("has something new to say on every drive, true to what has been seen", () => {
  const starts: Array<{ v: View; seen: Seen }> = [];
  let last = -1;
  const { show } = watch(career, career.schedule[0], { seed: 31 }, "full", false, (b) => {
    if (b.to.phase === "play" && !b.to.periodOver && b.to.poss !== last) { last = b.to.poss; starts.push({ v: b.view, seen: b.to }); }
  });
  expect(starts.length).toBeGreaterThan(8);
  const topics = new Set<string>(), stage = { show, teams: starts[0].v.teams, colors: matchupColors(starts[0].v.teams[0], starts[0].v.teams[1]) };
  let before = "";
  starts.forEach(({ v, seen }, n) => {
    const i = walkOn(show, v, seen.poss, seen, league, n, before), d = i.payload as SegmentOf<"walkon">;
    expect(i.hold).toBe(true);
    expect(d.side).toBe(seen.poss);
    expect(d.facts.length).toBeGreaterThan(0);
    expect(d.facts.length).toBeLessThanOrEqual(4);
    for (const x of d.facts) expect(`${x.value} ${x.label}`).not.toMatch(/undefined|NaN|null/);
    expect(d.topic, `drive ${n}`).not.toBe(before);
    before = d.topic;
    topics.add(d.topic);
    if (d.topic === "yards") expect(d.facts[0].value).toBe(`${v.team[seen.poss].totalYds} to ${v.team[seen.poss ? 0 : 1].totalYds}`);
    const html = renderToString(createElement(SegmentLayer, { item: { ...i, id: 1, queuedAt: 0 }, stage, theme: getTheme("regular"), reduced: false, clear: "left", onSkip: () => {} } as never));
    expect(html).toContain(d.title.replace(/&/g, "&amp;"));
  });
  expect(topics.size).toBeGreaterThanOrEqual(5);
  // The very first word of a game, with nothing played and no other games on.
  const { v, seen } = starts[0];
  const empty = { ...v, drives: [], stats: {}, team: v.team.map((t) => Object.fromEntries(Object.keys(t).map((k) => [k, 0]))) } as never;
  expect((walkOn(show, empty, 0, seen, [], 3).payload as SegmentOf<"walkon">).topic).toBe("season");
}, 60_000);
