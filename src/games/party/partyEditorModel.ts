import { CURRENT_SCHEMA_VERSION, type GameFile } from "../../game-files/schema/common";
import { DRAW_FILE_LIMITS, DRAWIT_TYPE, FEUD_FILE_LIMITS, FEUD_TYPE, type DrawItFile, type FeudFile, type FeudFileAnswer } from "../../game-files/schema/party";
import { DEFAULT_DRAW_SETTINGS } from "../drawit/drawEngine";
import { DEFAULT_FEUD_SETTINGS } from "../feud/feudEngine";

/** Splits pasted text on new lines, commas and semicolons into clean, unique words of 2 to 30 characters. */
export function parseBulkWords(text: string, existing: readonly string[] = []): string[] {
  const seen = new Set(existing.map((w) => w.toLowerCase()));
  const out: string[] = [];
  for (const raw of text.split(/[\n,;]/)) {
    const w = raw.trim().replace(/\s+/g, " ").slice(0, DRAW_FILE_LIMITS.wordMax).trim();
    if (w.length >= DRAW_FILE_LIMITS.wordMin && !seen.has(w.toLowerCase())) {
      seen.add(w.toLowerCase());
      out.push(w);
    }
  }
  return out;
}

export function blankDrawItDraft(): DrawItFile {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    gameType: DRAWIT_TYPE,
    metadata: { title: "", description: "", author: "", coverImage: null },
    appearance: { accentColor: "#F59E0B", backgroundPreset: "aurora" },
    content: { words: [] },
    settings: { ...DEFAULT_DRAW_SETTINGS },
  };
}

/** The file as it will be saved: words trimmed, de-duplicated and capped. */
export function drawItDraftToFile(d: DrawItFile): DrawItFile {
  return {
    ...d,
    metadata: { ...d.metadata, title: d.metadata.title.trim(), description: d.metadata.description.trim(), author: d.metadata.author.trim() },
    content: { words: parseBulkWords(d.content.words.join("\n")).slice(0, DRAW_FILE_LIMITS.words) },
  };
}

/** Editing shape for a Feud answer: points stay text until the field is valid. */
export interface FeudDraftAnswer {
  text: string;
  points: string;
}
export interface FeudDraftQuestion {
  id: string;
  prompt: string;
  answers: FeudDraftAnswer[];
}
export type FeudDraft = Omit<FeudFile, "content"> & { content: { questions: FeudDraftQuestion[] } };

let n = 0;
export const draftId = () => `q-${Date.now().toString(36)}-${(n++).toString(36)}`;
export const blankFeudQuestion = (): FeudDraftQuestion => ({ id: draftId(), prompt: "", answers: Array.from({ length: FEUD_FILE_LIMITS.minAnswers }, () => ({ text: "", points: "" })) });

export function blankFeudDraft(): FeudDraft {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    gameType: FEUD_TYPE,
    metadata: { title: "", description: "", author: "", coverImage: null },
    appearance: { accentColor: "#2563EB", backgroundPreset: "spotlight" },
    content: { questions: [blankFeudQuestion()] },
    settings: { ...DEFAULT_FEUD_SETTINGS },
  };
}

export function feudDraftFromFile(f: FeudFile): FeudDraft {
  return { ...f, content: { questions: f.content.questions.map((q) => ({ id: draftId(), prompt: q.prompt, answers: q.answers.map((a) => ({ text: a.text, points: String(a.points) })) })) } };
}

/** Answers sorted from most to fewest points. Blank rows are kept at the end. */
export function sortAnswers(answers: readonly FeudDraftAnswer[]): FeudDraftAnswer[] {
  const pts = (a: FeudDraftAnswer) => (a.points.trim() === "" || !Number.isFinite(Number(a.points)) ? -1 : Number(a.points));
  return answers.map((a, i) => ({ a, i })).sort((x, y) => pts(y.a) - pts(x.a) || x.i - y.i).map((x) => x.a);
}

/** Drops blank rows and sorts what is left. Invalid rows stay so the validator can report them. */
export function feudDraftToFile(d: FeudDraft): FeudFile {
  return {
    ...d,
    metadata: { ...d.metadata, title: d.metadata.title.trim(), description: d.metadata.description.trim(), author: d.metadata.author.trim() },
    content: {
      questions: d.content.questions.map((q) => ({
        prompt: q.prompt.trim(),
        answers: sortAnswers(q.answers.filter((a) => a.text.trim() !== "" || a.points.trim() !== "")).map((a) => ({ text: a.text.trim(), points: a.points.trim() === "" ? NaN : Number(a.points) })) as FeudFileAnswer[],
      })),
    },
  } as FeudFile;
}

/** Lines like "Pepperoni - 40", "Cheese, 22" or "Mushrooms 15". Lines with no points get 10. */
export function parseBulkAnswers(text: string): FeudDraftAnswer[] {
  const out: FeudDraftAnswer[] = [];
  for (const line of text.split("\n")) {
    const t = line.trim();
    if (!t) continue;
    const m = /^(.*?)[\s,:;=-]+(\d{1,3})\s*(?:pts?|points?)?$/i.exec(t);
    out.push(m && m[1].trim() ? { text: m[1].trim().slice(0, FEUD_FILE_LIMITS.answerMax), points: m[2] } : { text: t.slice(0, FEUD_FILE_LIMITS.answerMax), points: "10" });
  }
  return out.slice(0, FEUD_FILE_LIMITS.maxAnswers);
}

export type { GameFile };
