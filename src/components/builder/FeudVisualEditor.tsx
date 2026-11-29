import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Copy, Plus, Trash2 } from "lucide-react";
import { FEUD_TYPE, FEUD_FILE_LIMITS } from "../../game-files/schema/party";
import { isRecord, type BackgroundPreset } from "../../game-files/schema/common";
import { DEFAULT_FEUD_SETTINGS, FEUD_LIMITS } from "../../games/feud/feudEngine";
import { PartyEditorFrame, readPartyDraft } from "../../games/party/PartyEditorFrame";
import { blankFeudDraft, blankFeudQuestion, draftId, feudDraftFromFile, feudDraftToFile, parseBulkAnswers, sortAnswers, type FeudDraft, type FeudDraftQuestion } from "../../games/party/partyEditorModel";
import { move } from "./editorModel";

interface Props {
  onBack: () => void;
  onHost: (text: string, filename: string) => void;
  onAppearance: (appearance: { accentColor: string; backgroundPreset: BackgroundPreset; coverImage: string | null }) => void;
}

const KEY = "zuno.draft.feud";

function revive(saved: unknown): FeudDraft | null {
  if (!isRecord(saved) || saved.gameType !== FEUD_TYPE || !isRecord(saved.metadata) || !isRecord(saved.appearance) || !isRecord(saved.settings)) return null;
  if (!isRecord(saved.content) || !Array.isArray(saved.content.questions)) return null;
  const ok = saved.content.questions.every((q) => isRecord(q) && typeof q.id === "string" && typeof q.prompt === "string" && Array.isArray(q.answers) && q.answers.every((a) => isRecord(a) && typeof a.text === "string" && typeof a.points === "string"));
  if (!ok) return null;
  const d = saved as unknown as FeudDraft;
  return { ...d, settings: { ...DEFAULT_FEUD_SETTINGS, ...d.settings } };
}

/** Builds Survey Feud questions: a prompt and 3 to 8 answers with points, kept sorted from top answer down. */
export function FeudVisualEditor({ onBack, onHost, onAppearance }: Props) {
  const [draft, setDraft] = useState<FeudDraft>(() => revive(readPartyDraft(KEY)) ?? blankFeudDraft());
  const [selected, setSelected] = useState(() => draft.content.questions[0]?.id ?? "");
  const [bulk, setBulk] = useState("");
  const questions = draft.content.questions;
  const index = questions.findIndex((q) => q.id === selected);
  const q = index === -1 ? null : questions[index];
  const file = useMemo(() => feudDraftToFile(draft), [draft]);
  const L = FEUD_FILE_LIMITS;

  const setQuestions = (fn: (l: FeudDraftQuestion[]) => FeudDraftQuestion[]) => setDraft((d) => ({ ...d, content: { questions: fn(d.content.questions) } }));
  const setQ = (id: string, fn: (q: FeudDraftQuestion) => FeudDraftQuestion) => setQuestions((l) => l.map((x) => (x.id === id ? fn(x) : x)));

  const add = () => {
    const next = blankFeudQuestion();
    setQuestions((l) => [...l, next]);
    setSelected(next.id);
  };
  const duplicate = () => {
    if (!q) return;
    const copy = { ...q, id: draftId(), answers: q.answers.map((a) => ({ ...a })) };
    setQuestions((l) => [...l.slice(0, index + 1), copy, ...l.slice(index + 1)]);
    setSelected(copy.id);
  };
  const remove = () => {
    if (!q) return;
    const next = questions[index + 1] ?? questions[index - 1];
    setQuestions((l) => l.filter((x) => x.id !== q.id));
    setSelected(next?.id ?? "");
  };
  const status = (x: FeudDraftQuestion) => {
    const filled = x.answers.filter((a) => a.text.trim()).length;
    return !x.prompt.trim() ? "Needs question" : `${filled} answers`;
  };
  const total = q ? q.answers.reduce((n, a) => n + (Number.isFinite(Number(a.points)) ? Number(a.points) : 0), 0) : 0;
  const problems = questions.length === 0 ? ["Add at least one question."] : [];

  return (
    <PartyEditorFrame
      heading="Survey Feud"
      gameType={FEUD_TYPE}
      storageKey={KEY}
      draft={draft}
      setDraft={setDraft}
      file={file}
      problems={problems}
      titlePlaceholder="Everyday surveys"
      onBack={onBack}
      onHost={onHost}
      onAppearance={onAppearance}
      onOpened={(f) => {
        const d = feudDraftFromFile(f);
        setDraft(d);
        setSelected(d.content.questions[0]?.id ?? "");
      }}
      onReset={() => {
        const d = blankFeudDraft();
        setDraft(d);
        setSelected(d.content.questions[0].id);
      }}
      side={
        <>
          <p className="side-label">Questions</p>
          <ul className="cat-list">
            {questions.map((x, n) => (
              <li key={x.id}>
                <button type="button" className={`cat-row${x.id === selected ? " is-on" : ""}`} aria-current={x.id === selected ? "true" : undefined} onClick={() => setSelected(x.id)}>
                  <span className="cat-n">{n + 1}</span>
                  <span className={`cat-name${x.prompt.trim() ? "" : " is-empty"}`}>{x.prompt.trim() || "Untitled question"}</span>
                  <span className="cat-count">{status(x)}</span>
                </button>
              </li>
            ))}
          </ul>
          {questions.length === 0 && <p className="meta side-empty">No questions yet.</p>}
          <button type="button" className="btn btn-quiet btn-sm side-add" disabled={questions.length >= L.questions} onClick={add}>
            <Plus size={18} strokeWidth={1.5} />
            Add question
          </button>
        </>
      }
      main={
        q ? (
          <>
            <div className="main-head">
              <label className="field main-title">
                <span className="field-label">Question {index + 1}: what the survey asked</span>
                <input className="input input-lg" value={q.prompt} maxLength={L.promptMax} placeholder="Name something you find in a school backpack" onChange={(e) => setQ(q.id, (x) => ({ ...x, prompt: e.target.value }))} />
              </label>
              <div className="tool-group">
                <button type="button" className="icon-btn icon-btn-sm" aria-label="Move question earlier" disabled={index === 0} onClick={() => setQuestions((l) => move(l, index, index - 1))}>
                  <ArrowUp size={18} strokeWidth={1.5} />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label="Move question later" disabled={index === questions.length - 1} onClick={() => setQuestions((l) => move(l, index, index + 1))}>
                  <ArrowDown size={18} strokeWidth={1.5} />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label="Duplicate question" disabled={questions.length >= L.questions} onClick={duplicate}>
                  <Copy size={18} strokeWidth={1.5} />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label="Delete question" onClick={remove}>
                  <Trash2 size={18} strokeWidth={1.5} />
                </button>
              </div>
            </div>

            <div className="clue-card card">
              <h2 className="main-heading">Answers and points</h2>
              <p className="field-hint">
                {L.minAnswers} to {L.maxAnswers} answers, 1 to {L.maxPoints} points each. Add alternatives with a slash, such as "car / automobile". They are saved from the top answer down.
              </p>
              <ol className="cat-list" aria-label="Answers">
                {q.answers.map((a, i) => (
                  <li key={i} className="clue-card-row">
                    <label className="field">
                      <span className="field-label">Answer {i + 1}</span>
                      <input className="input" value={a.text} maxLength={L.answerMax} onChange={(e) => setQ(q.id, (x) => ({ ...x, answers: x.answers.map((r, j) => (j === i ? { ...r, text: e.target.value } : r)) }))} />
                    </label>
                    <label className="field">
                      <span className="field-label">Points</span>
                      <input
                        className="input"
                        inputMode="numeric"
                        value={a.points}
                        aria-label={`Points for answer ${i + 1}`}
                        aria-invalid={a.points !== "" && !(Number.isInteger(Number(a.points)) && Number(a.points) >= 1 && Number(a.points) <= L.maxPoints)}
                        onChange={(e) => setQ(q.id, (x) => ({ ...x, answers: x.answers.map((r, j) => (j === i ? { ...r, points: e.target.value.replace(/[^0-9]/g, "").slice(0, 3) } : r)) }))}
                      />
                    </label>
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={`Remove answer ${i + 1}`} disabled={q.answers.length <= 1} onClick={() => setQ(q.id, (x) => ({ ...x, answers: x.answers.filter((_, j) => j !== i) }))}>
                      <Trash2 size={18} strokeWidth={1.5} />
                    </button>
                  </li>
                ))}
              </ol>
              <div className="tool-group">
                <button type="button" className="btn btn-secondary btn-sm" disabled={q.answers.length >= L.maxAnswers} onClick={() => setQ(q.id, (x) => ({ ...x, answers: [...x.answers, { text: "", points: "" }] }))}>
                  <Plus size={18} strokeWidth={1.5} />
                  Add answer
                </button>
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => setQ(q.id, (x) => ({ ...x, answers: sortAnswers(x.answers) }))}>
                  <ArrowUpDown size={18} strokeWidth={1.5} />
                  Sort by points
                </button>
              </div>
              <p className="meta">Total on the board: {total} points</p>
            </div>

            <div className="clue-card card">
              <h2 className="main-heading">Paste answers</h2>
              <label className="field">
                <span className="field-label">One answer per line, with points after it, such as "Pencil 32"</span>
                <textarea className="textarea" rows={5} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={"Pencil - 32\nNotebook - 26\nLunch - 18"} />
              </label>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!bulk.trim()}
                onClick={() => {
                  const rows = parseBulkAnswers(bulk);
                  if (rows.length) setQ(q.id, (x) => ({ ...x, answers: sortAnswers(rows) }));
                  setBulk("");
                }}
              >
                Replace answers with these
              </button>
            </div>
          </>
        ) : (
          <p className="meta main-empty">Add a question to start.</p>
        )
      }
      asideExtra={
        <section className="aside-block card">
          <h2 className="aside-title">Default rules</h2>
          <label className="field">
            <span className="field-label">Strikes per round</span>
            <select className="select" value={draft.settings.strikes} onChange={(e) => setDraft((d) => ({ ...d, settings: { ...d.settings, strikes: Number(e.target.value) } }))}>
              {Array.from({ length: FEUD_LIMITS.strikes[1] - FEUD_LIMITS.strikes[0] + 1 }, (_, i) => i + FEUD_LIMITS.strikes[0]).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </section>
      }
    />
  );
}
