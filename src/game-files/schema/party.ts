import { BACKGROUND_PRESETS, CURRENT_SCHEMA_VERSION, isRecord, type GameFile, type ValidationResult } from "./common";
import { parseCommon } from "./shared";
import { BJ_LIMITS, DEFAULT_BJ_SETTINGS, type BjSettings } from "../../games/blackjack/bjEngine";
import { DEFAULT_DRAW_SETTINGS, DRAW_LIMITS, type DrawSettings } from "../../games/drawit/drawEngine";
import { DEFAULT_FEUD_SETTINGS, FEUD_LIMITS, type FeudSettings } from "../../games/feud/feudEngine";

/**
 * Files for the party games. They hold default settings plus optional
 * content: Draw It word packs and Feud survey questions. Blackjack files hold
 * settings only. Files with an empty content section stay valid.
 */
export const BLACKJACK_TYPE = "blackjack";
export const DRAWIT_TYPE = "drawit";
export const FEUD_TYPE = "feud";

/** A rule for one setting: a number range, a boolean, a text length limit or a list of allowed texts. */
type Rule = readonly [number, number] | "bool" | number | readonly string[];

export const FEUD_FILE_LIMITS = { questions: 200, promptMax: 140, answerMax: 60, minAnswers: 3, maxAnswers: 8, maxPoints: 100 } as const;
export const DRAW_FILE_LIMITS = { words: 2000, wordMin: 2, wordMax: 30 } as const;

export interface FeudFileAnswer {
  text: string;
  points: number;
}
export interface FeudFileQuestion {
  prompt: string;
  answers: FeudFileAnswer[];
}
export type BlackjackFile = GameFile<Record<string, never>, BjSettings>;
export type DrawItFile = GameFile<{ words: string[] }, DrawSettings>;
export type FeudFile = GameFile<{ questions: FeudFileQuestion[] }, FeudSettings>;

type ContentParser<C> = (content: Record<string, unknown>, errors: string[]) => C;

function makeValidator<S extends object, C>(gameType: string, defaults: S, spec: Partial<Record<keyof S, Rule>>, parseContent: ContentParser<C>) {
  return (raw: Record<string, unknown>): ValidationResult<GameFile<C, S>> => {
    const errors: string[] = [];
    const warnings: string[] = [];
    const { metadata, appearance } = parseCommon(raw, gameType, errors, warnings);
    let content = parseContent({}, []);
    if (!isRecord(raw.content)) errors.push("The file is missing its content section. It may be an empty object.");
    else content = parseContent(raw.content, errors);
    const settings = { ...defaults } as Record<string, unknown>;
    if (raw.settings !== undefined && raw.settings !== null) {
      if (!isRecord(raw.settings)) errors.push("The settings section must be an object.");
      else
        for (const [key, rule] of Object.entries(spec) as Array<[string, Rule]>) {
          const v = raw.settings[key];
          if (v === undefined || v === null) continue;
          if (rule === "bool") {
            if (typeof v !== "boolean") errors.push(`The ${key} setting must be true or false.`);
            else settings[key] = v;
          } else if (typeof rule === "number") {
            if (typeof v !== "string" || v.length > rule) errors.push(`The ${key} setting must be text of at most ${rule} characters.`);
            else settings[key] = v;
          } else if (typeof rule[0] === "string") {
            if (typeof v !== "string" || !(rule as readonly string[]).includes(v)) errors.push(`The ${key} setting must be one of ${(rule as readonly string[]).join(", ")}.`);
            else settings[key] = v;
          } else {
            const [lo, hi] = rule as readonly [number, number];
            if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) errors.push(`The ${key} setting must be a whole number from ${lo} to ${hi}.`);
            else settings[key] = v;
          }
        }
    }
    if (errors.length > 0) return { ok: false, errors };
    return { ok: true, warnings, file: { schemaVersion: CURRENT_SCHEMA_VERSION, gameType, metadata, appearance, content, settings: settings as S } };
  };
}

const noContent: ContentParser<Record<string, never>> = () => ({});

/** Draw It word packs: optional `content.words`, trimmed and de-duplicated. */
export const parseDrawContent: ContentParser<{ words: string[] }> = (content, errors) => {
  const raw = content.words;
  if (raw === undefined || raw === null) return { words: [] };
  if (!Array.isArray(raw)) {
    errors.push("The words list must be a list of text entries.");
    return { words: [] };
  }
  if (raw.length > DRAW_FILE_LIMITS.words) errors.push(`The word pack can hold at most ${DRAW_FILE_LIMITS.words} words.`);
  const seen = new Set<string>();
  const words: string[] = [];
  raw.forEach((w, i) => {
    if (typeof w !== "string") {
      errors.push(`Word ${i + 1} must be text.`);
      return;
    }
    const t = w.trim().replace(/\s+/g, " ");
    if (t.length < DRAW_FILE_LIMITS.wordMin || t.length > DRAW_FILE_LIMITS.wordMax) {
      errors.push(`Word ${i + 1} must be ${DRAW_FILE_LIMITS.wordMin} to ${DRAW_FILE_LIMITS.wordMax} characters.`);
      return;
    }
    if (!seen.has(t.toLowerCase())) {
      seen.add(t.toLowerCase());
      words.push(t);
    }
  });
  return { words };
};

/** Feud questions: optional `content.questions`, each with 3 to 8 answers worth 1 to 100 points. */
export const parseFeudContent: ContentParser<{ questions: FeudFileQuestion[] }> = (content, errors) => {
  const raw = content.questions;
  if (raw === undefined || raw === null) return { questions: [] };
  if (!Array.isArray(raw)) {
    errors.push("The questions list must be a list of questions.");
    return { questions: [] };
  }
  const L = FEUD_FILE_LIMITS;
  if (raw.length > L.questions) errors.push(`The file can hold at most ${L.questions} questions.`);
  const questions: FeudFileQuestion[] = [];
  raw.forEach((q, i) => {
    const at = `Question ${i + 1}`;
    if (!isRecord(q)) {
      errors.push(`${at} must be an object with a prompt and answers.`);
      return;
    }
    const prompt = typeof q.prompt === "string" ? q.prompt.trim() : "";
    if (prompt.length < 3 || prompt.length > L.promptMax) errors.push(`${at} needs a prompt of 3 to ${L.promptMax} characters.`);
    if (!Array.isArray(q.answers) || q.answers.length < L.minAnswers || q.answers.length > L.maxAnswers) {
      errors.push(`${at} needs ${L.minAnswers} to ${L.maxAnswers} answers.`);
      return;
    }
    const answers: FeudFileAnswer[] = [];
    q.answers.forEach((a, j) => {
      if (!isRecord(a) || typeof a.text !== "string" || a.text.trim() === "" || a.text.trim().length > L.answerMax) {
        errors.push(`${at}, answer ${j + 1} needs text of 1 to ${L.answerMax} characters.`);
        return;
      }
      if (typeof a.points !== "number" || !Number.isInteger(a.points) || a.points < 1 || a.points > L.maxPoints) {
        errors.push(`${at}, answer ${j + 1} needs whole-number points from 1 to ${L.maxPoints}.`);
        return;
      }
      answers.push({ text: a.text.trim(), points: a.points });
    });
    answers.sort((x, y) => y.points - x.points);
    questions.push({ prompt, answers });
  });
  return { questions };
};

export const BLACKJACK_PAYS = ["3:2", "6:5"] as const;

export const validateBlackjack = makeValidator<BjSettings, Record<string, never>>(
  BLACKJACK_TYPE,
  DEFAULT_BJ_SETTINGS,
  {
    startingChips: BJ_LIMITS.chips,
    minBet: BJ_LIMITS.minBet,
    betSeconds: BJ_LIMITS.betSeconds,
    turnSeconds: BJ_LIMITS.turnSeconds,
    rounds: BJ_LIMITS.rounds,
    decks: BJ_LIMITS.decks,
    dealerHitsSoft17: "bool",
    blackjackPays: BLACKJACK_PAYS,
  },
  noContent,
);

export const validateDrawIt = makeValidator<DrawSettings, { words: string[] }>(
  DRAWIT_TYPE,
  DEFAULT_DRAW_SETTINGS,
  {
    rounds: DRAW_LIMITS.rounds,
    drawSeconds: DRAW_LIMITS.drawSeconds,
    customWords: 4000,
    onlyCustom: "bool",
    hints: "bool",
  },
  parseDrawContent,
);

export const validateFeud = makeValidator<FeudSettings, { questions: FeudFileQuestion[] }>(
  FEUD_TYPE,
  DEFAULT_FEUD_SETTINGS,
  {
    maxAnswers: FEUD_LIMITS.maxAnswers,
    writeSeconds: FEUD_LIMITS.writeSeconds,
    guessSeconds: FEUD_LIMITS.guessSeconds,
    strikes: FEUD_LIMITS.strikes,
  },
  parseFeudContent,
);

export function blankPartyFile(gameType: string, title: string, accentColor: string, settings: object): GameFile {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    gameType,
    metadata: { title, description: "", author: "", coverImage: null },
    appearance: { accentColor, backgroundPreset: BACKGROUND_PRESETS[0] },
    content: {},
    settings,
  };
}
