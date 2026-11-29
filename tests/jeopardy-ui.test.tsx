import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import type { JeopardyFile } from "../src/game-files/schema/jeopardy";
import { createSession, sessionReducer, type SessionAction, type SessionState } from "../src/games/jeopardy/jeopardyEngine";
import { Board, nextBoardCell } from "../src/games/jeopardy/Board";
import { Scoreboard } from "../src/games/jeopardy/Scoreboard";
import { JeopardyGame } from "../src/games/jeopardy/JeopardyGame";

const file = JSON.parse(readFileSync(new URL("../public/samples/science-review.zuno.json", import.meta.url), "utf8")) as JeopardyFile;
const teams = ["A", "B", "C"].map((name) => ({ name, members: [] as string[] }));
const cat = file.content.categories[0];
const run = (s: SessionState, ...a: SessionAction[]) => a.reduce((x, act) => sessionReducer(file, x, act), s);
const open = (qi: number): SessionAction => ({ type: "open", categoryId: cat.id, questionId: cat.questions[qi].id });
const noop = () => undefined;

describe("jeopardy ui render", () => {
  it("renders the board with every category and a cell per clue", () => {
    const html = renderToString(<Board file={file} state={createSession(teams, false)} dispatch={noop} />);
    for (const c of file.content.categories) expect(html).toContain(c.title.replace(/&/g, "&amp;"));
    expect((html.match(/data-cell=/g) ?? []).length).toBe(file.content.categories.reduce((n, c) => n + c.questions.length, 0));
  });

  it("renders the scoreboard and the full game shell with an undo button", () => {
    const s = createSession(teams, false);
    expect(renderToString(<Scoreboard state={s} dispatch={noop} />)).toContain("Scores");
    const html = renderToString(<JeopardyGame file={file} teams={teams} allowNegativeScores={false} timeLimitSeconds={30} onExit={noop} />);
    expect(html).toContain("Undo last action");
  });
});

describe("board keyboard movement", () => {
  const ok = (r: number, c: number) => !(r === 1 && c === 1);
  it("moves and skips disabled cells", () => {
    expect(nextBoardCell("ArrowRight", 0, 0, 3, 3, ok)).toEqual([0, 1]);
    expect(nextBoardCell("ArrowDown", 0, 1, 3, 3, ok)).toEqual([2, 1]);
    expect(nextBoardCell("ArrowLeft", 0, 0, 3, 3, ok)).toBeNull();
    expect(nextBoardCell("Enter", 0, 0, 3, 3, ok)).toBeNull();
  });
});

describe("score undo stack", () => {
  it("undoes the last score change and caps the stack at 10", () => {
    let s = run(createSession(teams, true), open(0), { type: "revealAnswer" }, { type: "mark", team: 0, mark: 1 });
    expect(s.teams[0].score).toBeGreaterThan(0);
    s = run(s, { type: "undo" });
    expect(s.teams[0].score).toBe(0);
    let t = createSession(teams, true);
    for (let i = 0; i < 15; i++) t = run(t, { type: "setScore", team: 0, score: i + 1 });
    expect(t.undo.length).toBe(10);
    for (let i = 0; i < 10; i++) t = run(t, { type: "undo" });
    expect(t.teams[0].score).toBe(5);
    expect(run(t, { type: "undo" })).toBe(t);
  });
});

describe("buzzer lock logic", () => {
  it("first buzz answers, later buzzes queue behind, clear resets", () => {
    let s = run(createSession(teams, false), open(0), { type: "openBuzzers" }, { type: "buzz", team: 1 });
    expect(s.cluePhase).toBe("answering");
    expect(s.buzzQueue).toEqual([1]);
    s = run(s, { type: "buzz", team: 1 });
    expect(s.buzzQueue).toEqual([1]);
    s = run(s, { type: "buzz", team: 2 });
    expect(s.buzzQueue[0]).toBe(1);
    s = run(s, { type: "clearBuzz" });
    expect(s.buzzQueue).toEqual([]);
  });
});
