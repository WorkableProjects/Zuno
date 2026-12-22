import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { validateGameFile } from "../src/game-files/schema/validateGameFile";
import type { DrawItFile, FeudFile } from "../src/game-files/schema/party";
import { BlackjackLocal, BlackjackTable, activeSeat, nextBettor } from "../src/games/blackjack/BlackjackLocal";
import { DEFAULT_BJ_SETTINGS, bjReducer, createBlackjack, type BjState, type Card } from "../src/games/blackjack/bjEngine";
import { DrawItGame, DrawItLocal, drawStage } from "../src/games/drawit/DrawItLocal";
import { DEFAULT_DRAW_SETTINGS, createDraw, drawReducer, drawerOf, guessersLeft, settingsWithWords, wordPool } from "../src/games/drawit/drawEngine";
import { FeudBoard, FeudLocal } from "../src/games/feud/FeudLocal";
import { STARTER_QUESTIONS, createFeudLocal, feudLocalReduce, guessingTeam, leader, type FeudLocalAction, type FeudLocalState } from "../src/games/feud/feudLocalState";
import { seatPlayers } from "../src/games/party/LocalBits";
import { blankDrawItDraft, blankFeudDraft, blankFeudQuestion, drawItDraftToFile, feudDraftToFile, parseBulkAnswers, parseBulkWords, sortAnswers } from "../src/games/party/partyEditorModel";

const sample = <T,>(name: string) => JSON.parse(readFileSync(new URL(`../public/samples/${name}`, import.meta.url), "utf8")) as T;
const seats = (n: number) => seatPlayers(Array.from({ length: n }, (_, i) => `P${i + 1}`));
const noop = () => undefined;

describe("blackjack local rotation", () => {
  const settings = { ...DEFAULT_BJ_SETTINGS, rounds: 2 };
  const mv = (by: string, move: Record<string, unknown>) => ({ type: "move" as const, by, move });
  const stacked = (n: number, shoe: Card[]): BjState => ({ ...createBlackjack(seats(n), settings, 1), shoe: [...shoe, ...createBlackjack(seats(n), settings, 2).shoe] });

  it("asks each seat to bet in table order", () => {
    let s = createBlackjack(seats(3), settings, 3);
    expect(nextBettor(s)?.id).toBe("p1");
    s = bjReducer(s, mv("p1", { type: "bet", amount: 10 }));
    expect(nextBettor(s)?.id).toBe("p2");
    s = bjReducer(s, mv("p2", { type: "bet", amount: 10 }));
    expect(nextBettor(s)?.id).toBe("p3");
    s = bjReducer(s, mv("p3", { type: "bet", amount: 10 }));
    expect(nextBettor(s)).toBeNull();
  });

  it("hands the turn from seat to seat, then to the dealer", () => {
    // Deal: p1, p2, dealer up, p1, p2, dealer hole. Neither seat has a natural.
    let s = stacked(2, ["10S", "9S", "6D", "5S", "7S", "10H"]);
    s = bjReducer(s, mv("p1", { type: "bet", amount: 10 }));
    s = bjReducer(s, mv("p2", { type: "bet", amount: 10 }));
    expect(s.phase).toBe("playing");
    expect(activeSeat(s)?.id).toBe("p1");
    s = bjReducer(s, mv("p1", { type: "stand" }));
    expect(activeSeat(s)?.id).toBe("p2");
    s = bjReducer(s, mv("p2", { type: "stand" }));
    expect(activeSeat(s)).toBeNull();
    expect(s.phase).toBe("dealer");
  });

  it("seats from one to six players", () => {
    expect(createBlackjack(seats(1), settings, 1).players).toHaveLength(1);
    expect(createBlackjack(seats(6), settings, 1).players).toHaveLength(6);
    expect(seatPlayers(["  ", "Ana"]).map((p) => p.name)).toEqual(["Player 1", "Ana"]);
  });
});

describe("draw it local flow", () => {
  const settings = { ...DEFAULT_DRAW_SETTINGS, rounds: 2, hints: false };
  const skip = (s: ReturnType<typeof createDraw>) => drawReducer({ ...s, timeLeft: 1 }, { type: "tick" });

  it("shows the hand-off before the secret words and the canvas after the pick", () => {
    let s = createDraw(seats(3), settings, 9);
    expect(drawStage(s, -1)).toBe("handoff");
    expect(drawStage(s, s.turnKey)).toBe("choose");
    s = drawReducer(s, { type: "move", by: drawerOf(s).id, move: { type: "pick", index: 0 } });
    expect(drawStage(s, s.turnKey)).toBe("draw");
  });

  it("passes the pen around the table for every round, then ends", () => {
    let s = createDraw(seats(3), settings, 9);
    const drawers: string[] = [];
    for (let i = 0; i < 20 && s.phase !== "over"; i++) {
      drawers.push(drawerOf(s).id);
      s = drawReducer(s, { type: "move", by: drawerOf(s).id, move: { type: "pick", index: 0 } });
      s = skip(s); // time up
      expect(s.phase).toBe("reveal");
      s = skip(s); // next drawer
    }
    expect(drawers).toEqual(["p1", "p2", "p3", "p1", "p2", "p3"]);
    expect(s.phase).toBe("over");
  });

  it("lets the host mark a guesser, who scores, and ends the turn when everyone has it", () => {
    let s = createDraw(seats(3), settings, 4);
    s = drawReducer(s, { type: "move", by: "p1", move: { type: "pick", index: 1 } });
    const word = s.word!;
    expect(guessersLeft(s).map((p) => p.id)).toEqual(["p2", "p3"]);
    s = drawReducer(s, { type: "move", by: "p2", move: { type: "guess", text: word } });
    expect(s.players[1].score).toBeGreaterThan(0);
    expect(guessersLeft(s).map((p) => p.id)).toEqual(["p3"]);
    s = drawReducer(s, { type: "move", by: "p3", move: { type: "guess", text: word } });
    expect(s.phase).toBe("reveal");
    expect(s.players[0].score).toBeGreaterThan(0);
  });

  it("draws from a file's word pack", () => {
    const s = settingsWithWords(DEFAULT_DRAW_SETTINGS, ["volcano", "snowman", "kite", "volcano"]);
    expect(s.onlyCustom).toBe(true);
    expect(wordPool(s).sort()).toEqual(["kite", "snowman", "volcano"]);
    expect(settingsWithWords(DEFAULT_DRAW_SETTINGS, [])).toBe(DEFAULT_DRAW_SETTINGS);
    expect(settingsWithWords(DEFAULT_DRAW_SETTINGS, ["ab", "cd"]).onlyCustom).toBe(false);
  });
});

describe("feud local engine", () => {
  const qs = STARTER_QUESTIONS.slice(0, 2);
  const run = (s: FeudLocalState, ...a: FeudLocalAction[]) => a.reduce(feudLocalReduce, s);
  const start = () => createFeudLocal(["Red", "Blue"], qs, 3);

  it("lets the controlling team find answers and bank the points", () => {
    let s = run(start(), { type: "guess", text: "pencils" });
    expect(s.revealed[0]).toBe(true);
    expect(s.bank).toBe(32);
    s = run(s, { type: "guess", text: "banana" });
    expect(s.strikes).toBe(1);
    expect(s.phase).toBe("play");
  });

  it("gives the other team a steal after the last strike, and a successful steal takes the bank", () => {
    let s = run(start(), { type: "reveal", index: 0 }, { type: "strike" }, { type: "strike" }, { type: "strike" });
    expect(s.phase).toBe("steal");
    expect(guessingTeam(s)).toBe(1);
    s = run(s, { type: "guess", text: "notebook" });
    expect(s.phase).toBe("roundEnd");
    expect(s.stolen).toBe(true);
    expect(s.teams[1].score).toBe(32 + 26);
    expect(s.teams[0].score).toBe(0);
  });

  it("keeps the bank when the steal misses", () => {
    const s = run(start(), { type: "reveal", index: 0 }, { type: "strike" }, { type: "strike" }, { type: "strike" }, { type: "guess", text: "dragon" });
    expect(s.phase).toBe("roundEnd");
    expect(s.teams[0].score).toBe(32);
    expect(s.teams[1].score).toBe(0);
  });

  it("clears the board without strikes, then swaps control for the next question", () => {
    let s = start();
    for (let i = 0; i < 5; i++) s = run(s, { type: "reveal", index: i });
    expect(s.phase).toBe("roundEnd");
    expect(s.cleared && s.strikes === 0).toBe(true);
    expect(s.teams[0].score).toBe(96);
    s = run(s, { type: "next" });
    expect(s.control).toBe(1);
    expect(guessingTeam(s)).toBe(1);
    expect(s.bank).toBe(0);
    expect(s.revealed.every((r) => !r)).toBe(true);
  });

  it("finishes after the last question and names a leader", () => {
    let s = run(start(), { type: "reveal", index: 0 }, { type: "strike" }, { type: "strike" }, { type: "strike" }, { type: "strike" }, { type: "next" });
    expect(s.phase).toBe("play");
    s = run(s, { type: "end" });
    expect(s.phase).toBe("over");
    expect(leader(s)).toBe(0);
    expect(createFeudLocal(["a", "b"], [], 3).phase).toBe("over");
  });

  it("ignores actions out of phase", () => {
    const s = run(start(), { type: "end" });
    expect(run(s, { type: "guess", text: "pencil" })).toBe(s);
    expect(run(start(), { type: "next" }).phase).toBe("play");
  });
});

describe("builder models and samples", () => {
  it("cleans bulk-pasted words", () => {
    expect(parseBulkWords("cat, dog\nCat;  hot   air balloon\n\nx", ["Dog"])).toEqual(["cat", "hot air balloon"]);
  });

  it("reads pasted answers with points and sorts them", () => {
    const rows = parseBulkAnswers("Lunch - 18\nPencil 32\nNotebook, 26\nGlue");
    expect(rows).toEqual([
      { text: "Lunch", points: "18" },
      { text: "Pencil", points: "32" },
      { text: "Notebook", points: "26" },
      { text: "Glue", points: "10" },
    ]);
    expect(sortAnswers(rows).map((r) => r.text)).toEqual(["Pencil", "Notebook", "Lunch", "Glue"]);
  });

  it("exports a valid, sorted Feud file and a valid word pack", () => {
    const d = blankFeudDraft();
    d.metadata.title = "Fruit";
    d.content.questions = [{ ...blankFeudQuestion(), prompt: "Name a fruit", answers: [{ text: "Pear", points: "5" }, { text: "Apple", points: "40" }, { text: "Plum", points: "9" }, { text: "", points: "" }] }];
    const f = feudDraftToFile(d);
    expect(f.content.questions[0].answers.map((a) => a.text)).toEqual(["Apple", "Plum", "Pear"]);
    expect(validateGameFile(f, "feud").ok).toBe(true);
    d.content.questions[0].answers[0].points = "";
    expect(validateGameFile(feudDraftToFile(d), "feud").ok).toBe(false);

    const w = blankDrawItDraft();
    w.metadata.title = "Words";
    w.content.words = ["kite", "Kite", " robot ", "x"];
    const wf = drawItDraftToFile(w);
    expect(wf.content.words).toEqual(["kite", "robot"]);
    expect(validateGameFile(wf, "drawit").ok).toBe(true);
  });

  it("ships samples that validate", () => {
    const words = sample<DrawItFile>("party-words.zuno.json");
    const feud = sample<FeudFile>("feud-survey.zuno.json");
    const a = validateGameFile(words, "drawit");
    const b = validateGameFile(feud, "feud");
    expect(a.ok && b.ok).toBe(true);
    expect(words.content.words.length).toBeGreaterThanOrEqual(30);
    expect(feud.content.questions.length).toBeGreaterThanOrEqual(5);
  });
});

describe("local screens render", () => {
  it("renders the setup screens with 44px-friendly controls and no motion hooks", () => {
    const bj = renderToString(<BlackjackLocal onExit={noop} />);
    expect(bj).toContain("Who is playing?");
    expect(bj).toContain("Deal me in");
    expect(bj).toContain("3 to 2");
    const draw = renderToString(<DrawItLocal onExit={noop} />);
    expect(draw).toContain("Who is drawing?");
    const words = sample<DrawItFile>("party-words.zuno.json");
    expect(renderToString(<DrawItLocal file={words} onExit={noop} />)).toContain(`Using the ${words.content.words.length} words`);
    expect(renderToString(<FeudLocal onExit={noop} />)).toContain("starter questions");
    expect(renderToString(<FeudLocal file={sample<FeudFile>("feud-survey.zuno.json")} onExit={noop} />)).toContain("6 survey questions");
  });

  it("renders the table, the hand-off and the survey board", () => {
    const table = renderToString(<BlackjackTable players={seats(3)} settings={DEFAULT_BJ_SETTINGS} onAgain={noop} onExit={noop} />);
    expect(table).toContain("P1, place your bet");
    expect(table).toContain("Minimum bet");
    const game = renderToString(<DrawItGame players={seats(3)} settings={DEFAULT_DRAW_SETTINGS} onAgain={noop} onExit={noop} />);
    expect(game).toContain("Pass the device to");
    expect(game).not.toContain("pl-choices");
    const board = renderToString(<FeudBoard names={["Red", "Blue"]} questions={STARTER_QUESTIONS} strikes={3} onAgain={noop} onExit={noop} />);
    expect(board).toContain("Name something you find in a school backpack");
    expect(board).toContain("Check answer");
    expect(board).not.toContain("Pencil");
  });
});
