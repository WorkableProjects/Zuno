/** The countdown after the final whistle. */
import { expect, it } from "vitest";
import { finalShow, isSegment, playsOfTheGame, type SegmentOf } from "../src/games/gridiron/broadcast/director";
import { watch } from "../src/games/gridiron/broadcast/dev/watch";
import { greatest, worthOf, type View } from "../src/games/gridiron/broadcast/view";
import { newCareer } from "../src/games/gridiron/gmCareer";
import type { PlayRecord } from "../src/games/gridiron/gmEngine";
import { buildNextScript } from "../src/games/gridiron/gmPlayScript";
import { seenLive } from "../src/games/gridiron/broadcast/bugState";

const career = newCareer({ seed: 7, teamId: 2, coachName: "T", slot: 1 });
let view!: View;
const { show, g } = watch(career, career.schedule[2], { seed: 31 }, "full", false, (b) => { view = b.view; });
const script = (r: PlayRecord) => buildNextScript(r.spec, null);
it("counts down to the play of the game, best last", () => {
  const items = playsOfTheGame(view, { power: () => 0.3, script }), reel = items.map((i) => i.payload as SegmentOf<"replay">);
  expect(reel.map((d) => d.label)).toEqual(["No. 3 play of the game", "No. 2 play of the game", "Play of the game"]);
  expect(reel.every((d) => d.kind === "replay" && d.reel)).toBe(true);
  expect(items.every((i) => i.hold && i.ms > 2000)).toBe(true);
  expect(reel.map((d) => d.rec)).toEqual(greatest(view, 3, () => 0.3).reverse());
  expect(reel.some((d) => d.rec.spec.outcome.kind === "penalty")).toBe(false);
});
it("shows only what was filmed, and a hit nobody will forget can win it", () => {
  const some = view.plays.filter((r) => r.big && r.spec.outcome.kind !== "penalty" && !r.overturned)[0];
  expect(playsOfTheGame(view, { power: (r) => (r === some ? 0.9 : null), script }).map((i) => (i.payload as SegmentOf<"replay">).rec)).toEqual([some]);
  expect(playsOfTheGame(view, { power: () => null, script })).toEqual([]);
  expect(worthOf(some, 0.1, 1)).toBeGreaterThan(worthOf(some, 0.1, 0.2) + 0.4);
});
it("belongs to the full broadcast, right after the whistle", () => {
  const seen = seenLive(g), kinds = (level: "full" | "short", f = true) => finalShow(show, view, seen, null, level, f ? { power: () => 0.3, script } : undefined).map((i) => (isSegment(i.payload) ? i.payload.kind : ""));
  expect(kinds("full").slice(0, 3)).toEqual(["replay", "replay", "replay"]);
  expect(kinds("short")).not.toContain("replay");
  expect(kinds("full", false)).not.toContain("replay");
});
