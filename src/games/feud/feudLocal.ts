/**
 * Survey Feud for one screen: a host runs survey questions for two teams.
 * The controlling team guesses until it collects the strikes allowed, then the
 * other team gets one chance to steal the bank. Answer matching and the
 * survey shape come from the online engine.
 */
import { matchAnswer, type FeudAnswer } from "./feudEngine";

export interface LocalQuestion {
  prompt: string;
  answers: FeudAnswer[];
}

export type LocalPhase = "play" | "steal" | "roundEnd" | "over";

export interface LocalTeam {
  name: string;
  score: number;
}

export interface FeudLocalState {
  phase: LocalPhase;
  teams: [LocalTeam, LocalTeam];
  questions: LocalQuestion[];
  index: number;
  /** Which team plays this question. Alternates each round. */
  control: 0 | 1;
  revealed: boolean[];
  strikes: number;
  maxStrikes: number;
  /** Points on the table this round. */
  bank: number;
  /** Who took the bank, set when the round ends. */
  winner: 0 | 1 | null;
  /** True when the board was cleared by the controlling team with no steal needed. */
  cleared: boolean;
  stolen: boolean;
  log: string[];
}

export type FeudLocalAction =
  | { type: "guess"; text: string }
  | { type: "reveal"; index: number }
  | { type: "strike" }
  | { type: "next" }
  | { type: "end" };

export const LOCAL_FEUD_STRIKES = [1, 5] as const;

export function createFeudLocal(teamNames: readonly [string, string], questions: readonly LocalQuestion[], maxStrikes = 3): FeudLocalState {
  const qs = questions.filter((q) => q.answers.length > 0);
  return {
    phase: qs.length === 0 ? "over" : "play",
    teams: [
      { name: teamNames[0].trim() || "Team 1", score: 0 },
      { name: teamNames[1].trim() || "Team 2", score: 0 },
    ],
    questions: qs,
    index: 0,
    control: 0,
    revealed: qs[0]?.answers.map(() => false) ?? [],
    strikes: 0,
    maxStrikes,
    bank: 0,
    winner: null,
    cleared: false,
    stolen: false,
    log: [],
  };
}

export const currentQuestion = (s: FeudLocalState): LocalQuestion | null => s.questions[s.index] ?? null;
/** The team whose turn it is to guess right now. */
export const guessingTeam = (s: FeudLocalState): 0 | 1 => (s.phase === "steal" ? ((1 - s.control) as 0 | 1) : s.control);

function finish(s: FeudLocalState, winner: 0 | 1, cleared: boolean, stolen: boolean, line: string): FeudLocalState {
  const teams = s.teams.map((t, i) => (i === winner ? { ...t, score: t.score + s.bank } : t)) as [LocalTeam, LocalTeam];
  return { ...s, teams, phase: "roundEnd", winner, cleared, stolen, log: [line, ...s.log].slice(0, 30) };
}

function reveal(s: FeudLocalState, i: number): FeudLocalState {
  const q = currentQuestion(s);
  if (!q || i < 0 || i >= q.answers.length || s.revealed[i] || (s.phase !== "play" && s.phase !== "steal")) return s;
  const revealed = s.revealed.map((r, j) => r || j === i);
  const a = q.answers[i];
  const next: FeudLocalState = { ...s, revealed, bank: s.bank + a.points };
  if (s.phase === "steal") return finish(next, (1 - s.control) as 0 | 1, false, true, `${s.teams[1 - s.control].name} stole ${next.bank} with "${a.text}".`);
  if (revealed.every(Boolean)) return finish(next, s.control, true, false, `${s.teams[s.control].name} cleared the board for ${next.bank}.`);
  return { ...next, log: [`${s.teams[s.control].name}: "${a.text}" for ${a.points}.`, ...s.log].slice(0, 30) };
}

function strike(s: FeudLocalState): FeudLocalState {
  if (s.phase === "steal") return finish(s, s.control, false, false, `The steal missed. ${s.teams[s.control].name} keeps ${s.bank}.`);
  if (s.phase !== "play") return s;
  const strikes = s.strikes + 1;
  if (strikes >= s.maxStrikes) return { ...s, strikes, phase: "steal", log: [`${strikes} strike${strikes === 1 ? "" : "s"}. ${s.teams[1 - s.control].name} can steal.`, ...s.log].slice(0, 30) };
  return { ...s, strikes, log: [`Strike ${strikes} for ${s.teams[s.control].name}.`, ...s.log].slice(0, 30) };
}

function next(s: FeudLocalState): FeudLocalState {
  if (s.phase !== "roundEnd") return s;
  const index = s.index + 1;
  if (index >= s.questions.length) return { ...s, phase: "over" };
  return {
    ...s,
    phase: "play",
    index,
    control: (1 - s.control) as 0 | 1,
    revealed: s.questions[index].answers.map(() => false),
    strikes: 0,
    bank: 0,
    winner: null,
    cleared: false,
    stolen: false,
  };
}

export function feudLocalReduce(s: FeudLocalState, a: FeudLocalAction): FeudLocalState {
  switch (a.type) {
    case "reveal":
      return reveal(s, a.index);
    case "guess": {
      const q = currentQuestion(s);
      if (!q || (s.phase !== "play" && s.phase !== "steal")) return s;
      const hit = matchAnswer(a.text, q.answers, s.revealed);
      return hit === null ? strike(s) : reveal(s, hit);
    }
    case "strike":
      return strike(s);
    case "next":
      return next(s);
    case "end":
      return s.phase === "over" ? s : { ...s, phase: "over" };
  }
}

/** The team ahead, or null for a tie. */
export function leader(s: FeudLocalState): 0 | 1 | null {
  return s.teams[0].score === s.teams[1].score ? null : s.teams[0].score > s.teams[1].score ? 0 : 1;
}

/** A few built-in questions for files that carry none. */
export const STARTER_QUESTIONS: LocalQuestion[] = [
  { prompt: "Name something you find in a school backpack", answers: [{ text: "Pencil", points: 32 }, { text: "Notebook", points: 26 }, { text: "Lunch", points: 18 }, { text: "Calculator", points: 12 }, { text: "Water bottle", points: 8 }] },
  { prompt: "Name a popular pizza topping", answers: [{ text: "Pepperoni", points: 41 }, { text: "Cheese", points: 22 }, { text: "Mushrooms", points: 15 }, { text: "Sausage", points: 12 }, { text: "Olives", points: 6 }] },
  { prompt: "Name something people take to the beach", answers: [{ text: "Towel", points: 34 }, { text: "Sunscreen", points: 25 }, { text: "Umbrella", points: 17 }, { text: "Cooler", points: 14 }, { text: "Sunglasses", points: 8 }] },
];
