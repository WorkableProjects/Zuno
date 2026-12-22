import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { newCareer } from "../src/games/gridiron/gmCareer";
import { watch } from "../src/games/gridiron/broadcast/dev/watch";
import { bugState, seenAtSnap } from "../src/games/gridiron/broadcast/bugState";
import type { BugEvent } from "../src/games/gridiron/broadcast/bugEvents";
import { isSegment, type OnAir, type Segment } from "../src/games/gridiron/broadcast/director";
import type { NewItem, QItem } from "../src/games/gridiron/broadcast/eventQueue";
import { Scorebug } from "../src/games/gridiron/broadcast/Scorebug";
import { SegmentLayer } from "../src/games/gridiron/broadcast/segments/SegmentLayer";
import { matchupColors } from "../src/games/gridiron/broadcast/situation";
import { conditions, getTheme, THEME_IDS } from "../src/games/gridiron/broadcast/themes";
import type { View } from "../src/games/gridiron/broadcast/view";

vi.setConfig({ testTimeout: 180000 });
const career = newCareer({ seed: 7, teamId: 2, coachName: "T", slot: 1 });
const q = (i: NewItem<OnAir>) => ({ ...i, id: 1, queuedAt: 0 }) as QItem<OnAir>;

describe("broadcast graphics", () => {
  it("draws every segment and event the director makes, with a spoken line for each", () => {
    const seen = new Set<string>();
    for (const [n, sg] of career.schedule.slice(0, 24).entries()) {
      const theme = getTheme(THEME_IDS[n % THEME_IDS.length], (n % 2) as 0 | 1);
      let view: View | null = null;
      const all: Array<{ i: NewItem<OnAir>; v: View }> = [];
      const { show } = watch(career, sg, { seed: 100 + n, playoff: n % 2 === 0 }, "full", false, (b) => b.items.forEach((i) => all.push({ i, v: b.view })), (_d, items, v) => ((view = v), items.forEach((i) => all.push({ i, v }))), theme);
      const colors = matchupColors(view!.teams[0], view!.teams[1]);
      const stage = { show, teams: view!.teams, colors };
      for (const { i, v } of all) {
        if (seen.has(i.payload.kind)) continue;
        seen.add(i.payload.kind);
        if (isSegment(i.payload)) {
          const s: Segment = i.payload;
          const html = renderToString(createElement(SegmentLayer, { item: q(i), stage, theme, reduced: false, clear: "left", onSkip: () => {} }));
          expect(s.say.length, s.kind).toBeGreaterThan(5);
          expect(html, s.kind).toContain("Skip");
          expect(html, s.kind).not.toMatch(/undefined|NaN|\[object/);
        } else {
          const last = v.plays[v.plays.length - 1];
          const bug = bugState({ seen: seenAtSnap({ ...last, phase: "play", timeouts: [3, 3], challenges: [2, 2], periodOver: false }, last), teams: v.teams, records: ["1-0", "0-1"] });
          const html = renderToString(createElement(Scorebug, { bug, teams: v.teams, colors, theme, cond: conditions("Rain", 1, 1), event: q(i) as QItem<BugEvent>, round: "Week 1", date: "Sun, Sep 13", scores: [], notes: [], reduced: false }));
          expect(html).toContain("Scorebug");
          expect(html, i.payload.kind).not.toMatch(/undefined|NaN|\[object/);
        }
      }
    }
    expect(seen.size).toBeGreaterThanOrEqual(32);
  });
});
