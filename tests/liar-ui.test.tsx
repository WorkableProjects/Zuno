// @vitest-environment node
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { validateGameFile } from "../src/game-files/schema/validateGameFile";
import { LiarVisualEditor, liarDraftToFile, liarPromptProblem, newLiarDraft, reviveLiarDraft, splitPrompts } from "../src/components/builder/LiarVisualEditor";
import { RpgVisualEditor, newRpgDraft, rangeProblem, reviveRpgDraft, rpgDraftToFile } from "../src/components/builder/RpgVisualEditor";
import { createSession, liarReducer } from "../src/games/liar/liarEngine";
import { revealOutcome, pickLiarSound } from "../src/games/liar/useLiarSounds";
import { ScoreHistory, VoteReveal, scoreHistory } from "../src/games/liar/VoteReveal";

const turn = { statements: [{ text: "a", questions: ["q"] }, { text: "b", questions: ["q"] }, { text: "c", questions: ["q"] }], lieIndex: 1 };

/** Plays one full turn: ada tells, bo and cy vote. */
function played(votes: [number, number]) {
  let s = createSession(["Ada", "Bo", "Cy"], { rounds: 1, scoring: true, allowAbstain: false });
  s = liarReducer(s, { type: "submitTurn", turn });
  s = liarReducer(s, { type: "startVoting" });
  const [bo, cy] = [s.players[1].id, s.players[2].id];
  s = liarReducer(s, { type: "vote", voter: bo, vote: votes[0] });
  s = liarReducer(s, { type: "vote", voter: cy, vote: votes[1] });
  return liarReducer(s, { type: "closeVoting" });
}

describe("liar sounds", () => {
  it("reads the outcome of a reveal", () => {
    expect(revealOutcome({ b: 1, c: 1 }, 1)).toBe("caught");
    expect(revealOutcome({ b: 0, c: 2 }, 1)).toBe("fooled");
    expect(revealOutcome({ b: 1, c: 0 }, 1)).toBe("fooled");
    expect(revealOutcome({ b: "abstain" }, 1)).toBeNull();
    expect(revealOutcome(null, 1)).toBeNull();
    expect(revealOutcome({ a: 1, b: 0 }, 1, "a")).toBe("fooled");
  });
  it("maps changes to sounds", () => {
    const f = (phase: string, votes = 0, paused = false, teller = "a", tick = "-", out = "-") => `${phase}|${votes}|${paused}|${teller}|${tick}|${out}`;
    expect(pickLiarSound(f("discuss"), f("discuss", 0, true))).toBe("pause");
    expect(pickLiarSound(f("vote", 0), f("vote", 1))).toBe("vote");
    expect(pickLiarSound(f("discuss"), f("vote"))).toBe("select");
    expect(pickLiarSound(f("discuss", 0, false, "a", "6"), f("discuss", 0, false, "a", "5"))).toBe("tick");
    expect(pickLiarSound(f("discuss", 0, false, "a", "1"), f("discuss", 0, false, "a", "0"))).toBe("timeUp");
    expect(pickLiarSound(f("vote"), f("reveal", 0, false, "a", "-", "caught"))).toBe("correct");
    expect(pickLiarSound(f("vote"), f("reveal", 0, false, "a", "-", "fooled"))).toBe("wrong");
    expect(pickLiarSound(f("vote"), f("reveal"))).toBe("reveal");
    expect(pickLiarSound(f("reveal"), f("done"))).toBe("win");
    expect(pickLiarSound(f("discuss"), f("discuss"))).toBeNull();
  });
});

describe("vote reveal and score history", () => {
  it("renders every voter with the pick hidden until it opens, and everything when motion is reduced", () => {
    const s = played([1, 0]);
    const last = s.recap[0];
    const html = renderToString(<VoteReveal voters={s.players.slice(1)} votes={last.votes} lieIndex={1} />);
    expect(html).toContain("Bo");
    expect(html).toContain("Cy");
    // The server render is the "not yet revealed" frame: no pick leaks early.
    expect(html).not.toContain("Statement 1");
    const anon = renderToString(<VoteReveal voters={s.players.slice(1)} votes={last.votes} lieIndex={1} anonymous />);
    expect(anon).toContain("Voter 1");
    expect(anon).not.toContain("Bo");
  });
  it("builds one history row per scored turn with totals", () => {
    const s = played([1, 0]);
    const rows = scoreHistory(s.scoreLog, s.recap, s.players);
    expect(rows).toHaveLength(1);
    expect(rows[0].label).toContain("Ada");
    const bo = s.players[1].id;
    const ada = s.players[0].id;
    expect(rows[0].points[bo]).toBe(1);
    expect(rows[0].points[ada]).toBe(1);
    const html = renderToString(<ScoreHistory scoreLog={s.scoreLog} recap={s.recap} players={s.players} totals={s.scores} />);
    expect(html).toContain("Score history");
    expect(html).toContain("Total");
    expect(renderToString(<ScoreHistory scoreLog={[]} recap={[]} players={s.players} totals={{}} />)).toBe("");
  });
});

describe("LIAR editor model", () => {
  it("exports a valid file with unique clean ids and rejects bad prompts", () => {
    const d = newLiarDraft();
    d.metadata.title = "My pack";
    d.content.questionPrompts = [
      { id: "x", text: "  What happened next? " },
      { id: "y", text: "What happened next?" },
      { id: "z", text: "" },
    ];
    expect(liarPromptProblem(d.content.questionPrompts, 1)).toMatch(/repeats/);
    expect(liarPromptProblem(d.content.questionPrompts, 2)).toMatch(/Write the question/);
    expect(liarPromptProblem(d.content.questionPrompts, 0)).toBeNull();
    expect(validateGameFile(liarDraftToFile(d), "liar").ok).toBe(false);
    d.content.questionPrompts = d.content.questionPrompts.slice(0, 2);
    const file = liarDraftToFile(d);
    expect(new Set(file.content.questionPrompts.map((p) => p.id)).size).toBe(2);
    expect(file.content.questionPrompts[0].text).toBe("What happened next?");
    expect(validateGameFile(file, "liar").ok).toBe(true);
    expect(reviveLiarDraft(JSON.parse(JSON.stringify(d)))).not.toBeNull();
    expect(reviveLiarDraft({ nope: 1 })).toBeNull();
  });
  it("splits pasted lists and strips bullets", () => {
    expect(splitPrompts("- one\n2. two\n\n  three  \n")).toEqual(["one", "two", "three"]);
  });
  it("renders the editor", () => {
    const html = renderToString(<LiarVisualEditor onBack={() => undefined} onHost={() => undefined} onAppearance={() => undefined} />);
    expect(html).toContain("Follow-up question prompts");
    expect(html).toContain("Ready to export");
  });
});

describe("Rock Paper Gamble editor model", () => {
  it("exports a valid file and flags bad numbers", () => {
    const d = newRpgDraft();
    d.metadata.title = "High rollers";
    expect(validateGameFile(rpgDraftToFile(d), "rpg").ok).toBe(true);
    d.settings.itemCosts.mirror = 5;
    d.settings.startingMoney = 50;
    expect(validateGameFile(rpgDraftToFile(d), "rpg").ok).toBe(false);
    expect(rangeProblem(50, 100, 1000)).toMatch(/100/);
    expect(rangeProblem(100, 100, 1000)).toBeNull();
    expect(rangeProblem(1.5, 1, 10)).not.toBeNull();
    expect(reviveRpgDraft(JSON.parse(JSON.stringify(newRpgDraft())))).not.toBeNull();
    expect(reviveRpgDraft(null)).toBeNull();
  });
  it("renders every item with its price field", () => {
    const html = renderToString(<RpgVisualEditor onBack={() => undefined} onHost={() => undefined} onAppearance={() => undefined} />);
    for (const name of ["Atomic Bomb", "Landmine", "Mirror", "Spoils"]) expect(html).toContain(name);
    expect(html).toContain("Money and timers");
  });
});
