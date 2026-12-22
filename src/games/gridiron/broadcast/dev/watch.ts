/**
 * Runs a whole game through the broadcast without a screen: snap, play, what goes on air after it, and the breaks.
 * Used by the tests and by the screenshot page. Nothing in the app imports this folder.
 */
import { gameSeed } from "../../gmCareer";
import { createGame, step, type GameState, type PlayRecord } from "../../gmEngine";
import { buildNextScript } from "../../gmPlayScript";
import type { Career, PlayScript, ScheduledGame } from "../../gmTypes";
import { eventItem, eventsFor, injuryEvents } from "../bugEvents";
import { nextPeriod, seenAfter, seenAtPeriod, seenAtSnap, seenLive, type Seen } from "../bugState";
import { afterPlay, finalShow, halftime, makeShow, newMemory, overtime, playerOfTheGame, pregame, quarterBreak, type OnAir, type Show } from "../director";
import type { NewItem } from "../eventQueue";
import type { Level } from "../settings";
import { conditions, getTheme } from "../themes";
import { snapView, type View } from "../view";

export interface Beat { g: GameState; before: Seen; r: PlayRecord; at: Seen; to: Seen; vBefore: View; view: View; items: NewItem<OnAir>[] }
/** Runs a whole game the way the screen does: snap, play, after-play, breaks. */
export function watch(career: Career, sg: ScheduledGame, over: Partial<Parameters<typeof createGame>[0]>, level: Level, quick: boolean, on: (b: Beat) => void, onBreak?: (due: number, items: NewItem<OnAir>[], v: View, seen: Seen) => void, theme = getTheme("regular")) {
  const g = createGame({ home: career.teams[sg.home], away: career.teams[sg.away], players: career.players, seed: gameSeed(career, sg), week: sg.week, playoff: !!sg.round, ...over });
    const show: Show = makeShow(career, sg, theme, conditions(g.weather, g.seed, sg.week), null);
  const scripts = new Map<number, PlayScript>();
  const script = (r: PlayRecord) => scripts.get(r.n) ?? scripts.set(r.n, buildNextScript(r.spec, null)).get(r.n)!;
  let seen = seenLive(g);
  let view = snapView(g);
  let memory = newMemory();
  let period = 1;
  onBreak?.(0, pregame(show, view, level), view, seen);
  for (let i = 0; i < 900 && g.phase !== "final"; i++) {
    const due = nextPeriod(g);
    if (due > period) {
      const items = due === 3 ? halftime(show, view, seen, level, [], script) : due > 4 ? overtime(show, view, due, 0, level) : quarterBreak(show, view, seen, due - 1, level, []);
      onBreak?.(due, items, view, seen);
      period = due;
      seen = seenAtPeriod(g, due);
    }
    const before = seen;
    const vBefore = view;
    const log = g.log.length;
    const r = step(g);
    if (!r) {
      seen = seenLive(g);
      view = snapView(g);
      continue;
    }
    if (r.overturned) {
      seen = seenAfter(seenAtSnap(before, r), r);
      view = snapView(g);
      continue;
    }
    const called = (s: 0 | 1) => g.log.slice(log).filter((l) => l === `Timeout, ${(s === 0 ? g.home : g.away).name}.`).length;
    const at = seenAtSnap(before, r, [before.timeouts[0] - called(0), before.timeouts[1] - called(1)]);
    const to = seenAfter(at, r);
    view = snapView(g);
    const out = afterPlay({ show, level, quick, view, rec: r, at, to, memory, inDoubt: !!g.review, script });
    memory = out.memory;
    seen = to;
    on({ g, before, r, at, to, vBefore, view, items: [...[...eventsFor(r, at, to, view), ...injuryEvents(view.injuries.slice(vBefore.injuries.length), view)].map((e) => eventItem(e)), ...out.items] });
  }
  onBreak?.(99, finalShow(show, view, seenLive(g), playerOfTheGame(g), level), view, seenLive(g));
  return { g, view, show };
}
