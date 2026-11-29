import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import type { HeadbandsFile } from "../src/game-files/schema/headbands";
import { createSession, deckOf, formatDuration, passesLeft, recapRows, sessionReducer, type Rules, type SessionAction, type SessionState } from "../src/games/headbands/headbandsEngine";
import { Recap } from "../src/games/headbands/Recap";
import { RoundTimer } from "../src/games/headbands/RoundTimer";
import { HeadbandsGame } from "../src/games/headbands/HeadbandsGame";

const file = JSON.parse(readFileSync(new URL("../public/samples/everyday-things.zuno.json", import.meta.url), "utf8")) as HeadbandsFile;
const deck = deckOf(file.content.identities);
const ids = file.content.identities;
const rules: Rules = { continueAfterYes: false, unlimitedGuesses: false };
const players = [
  { name: "Ada", identityId: ids[0].id },
  { name: "Bo", identityId: ids[1].id },
];
const run = (s: SessionState, ...a: SessionAction[]) => a.reduce((x, act) => sessionReducer(deck, x, act), s);
const noop = () => undefined;

describe("headbands recap", () => {
  it("computes time-to-guess and passes used", () => {
    let s = createSession(players, "text", rules);
    s = run(s, { type: "skip" }); // Ada passes, turn moves to Bo
    s = run(s, { type: "markCorrect", playerId: "p2", reason: "test" });
    const t0 = 1_000_000;
    s = { ...s, players: s.players.map((p) => (p.id === "p2" ? { ...p, startedAt: t0, solvedAt: t0 + 74_600 } : p)) };
    const rows = recapRows(s);
    expect(rows.map((r) => r.name)).toEqual(["Ada", "Bo"]);
    expect(rows[0]).toMatchObject({ solved: false, seconds: null, passes: 1 });
    expect(rows[1]).toMatchObject({ solved: true, seconds: 75, passes: 0 });
    expect(formatDuration(75)).toBe("1:15");
  });

  it("renders the recap with time and passes", () => {
    let s = createSession(players, "text", rules);
    s = run(s, { type: "skip" }, { type: "end" });
    const html = renderToString(<Recap file={file} state={s} onReveal={noop} onAgain={noop} onExit={noop} />).replace(/<!-- -->/g, "");
    expect(html).toContain("1 pass used");
    expect(html).toContain("No time recorded");
  });
});

describe("headbands pass limit and timer", () => {
  it("blocks skipping once the pass limit is used", () => {
    let s = createSession(players, "text", { ...rules, maxPasses: 1 });
    expect(passesLeft(s, s.players[0])).toBe(1);
    s = run(s, { type: "skip" }); // Ada passes
    s = run(s, { type: "skip" }); // Bo passes
    const before = s;
    expect(s.current).toBe("p1");
    expect(passesLeft(s, s.players[0])).toBe(0);
    s = run(s, { type: "skip" });
    expect(s.turn).toBe(before.turn);
    expect(s.players[0].passes).toBe(1);
    expect(passesLeft(createSession(players, "text", rules), s.players[0])).toBe(Infinity);
  });

  it("renders the round timer and the game shell", () => {
    expect(renderToString(<RoundTimer seconds={90} paused={false} onExpire={noop} />)).toContain("1:30");
    const html = renderToString(<HeadbandsGame file={file} start={{ mode: "text", rules: { ...rules, roundSeconds: 60 }, players }} onAgain={noop} onExit={noop} />);
    expect(html).toContain("1:00");
  });
});
