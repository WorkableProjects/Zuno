import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, CircleAlert, Download, FilePlus2, FolderOpen, Plus, Trash2 } from "lucide-react";
import { BACKGROUND_PRESETS, CURRENT_SCHEMA_VERSION, isRecord } from "../../game-files/schema/common";
import { DEFAULT_LIAR_SETTINGS, LIAR_LIMITS, LIAR_TYPE, blankLiarFile, type LiarFile, type LiarQuestionPrompt } from "../../game-files/schema/liar";
import { validateGameFile } from "../../game-files/schema/validateGameFile";
import { loadGameFile } from "../import/loadGame";
import { useEscape } from "../navigation/spatialNav";
import { ConfirmDialog } from "../ui/Dialog";
import { ExportDialog } from "./ExportDialog";
import { DetailsAside, ReadyBlock, clearLocalDraft, readLocalDraft, writeLocalDraft } from "./simpleEditorParts";
import { move, slugify } from "./editorModel";
import "./builder.css";

export const LIAR_DRAFT_KEY = "zuno.draft.liar";

interface Props {
  onBack: () => void;
  /** Sends the exported text through the normal import and validation path. */
  onHost: (text: string, filename: string) => void;
  onAppearance: (appearance: { accentColor: string; backgroundPreset: (typeof BACKGROUND_PRESETS)[number]; coverImage: string | null }) => void;
}

let counter = 0;
const tempId = () => `lp-${Date.now().toString(36)}-${(counter++).toString(36)}`;

/** The editor works on the file shape itself. Ids are throwaway until export. */
export type LiarDraft = LiarFile;

export function newLiarDraft(): LiarDraft {
  const f = blankLiarFile();
  return { ...f, metadata: { ...f.metadata, title: "", description: "" }, content: { questionPrompts: [] } };
}

/** Accepts a saved draft only if it still has the expected outline. */
export function reviveLiarDraft(saved: unknown): LiarDraft | null {
  if (!isRecord(saved) || !isRecord(saved.metadata) || !isRecord(saved.appearance) || !isRecord(saved.settings) || !isRecord(saved.content)) return null;
  if (saved.gameType !== LIAR_TYPE || !Array.isArray(saved.content.questionPrompts)) return null;
  if (!saved.content.questionPrompts.every((p) => isRecord(p) && typeof p.id === "string" && typeof p.text === "string")) return null;
  return { ...(saved as unknown as LiarDraft), settings: { ...DEFAULT_LIAR_SETTINGS, ...(saved.settings as Partial<LiarDraft["settings"]>) } };
}

/** Clean, unique ids from the prompt text, trimmed text, in the shape LIAR files hold. */
export function liarDraftToFile(draft: LiarDraft): LiarFile {
  const used = new Set<string>();
  const prompts: LiarQuestionPrompt[] = draft.content.questionPrompts.map((p, i) => {
    const base = `prompt-${slugify(p.text).slice(0, 32) || i + 1}`;
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    return { id, text: p.text.trim() };
  });
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    gameType: LIAR_TYPE,
    metadata: { title: draft.metadata.title.trim(), description: draft.metadata.description.trim(), author: draft.metadata.author.trim(), coverImage: draft.metadata.coverImage },
    appearance: { ...draft.appearance },
    content: { questionPrompts: prompts },
    settings: { ...draft.settings },
  };
}

/** Per-prompt problems for the row messages: empty, too long, or a repeat of an earlier prompt. */
export function liarPromptProblem(list: LiarQuestionPrompt[], index: number): string | null {
  const text = list[index].text.trim();
  if (text === "") return "Write the question or remove this row.";
  if (text.length > LIAR_LIMITS.maxPromptLength) return `This is ${text.length} characters. The limit is ${LIAR_LIMITS.maxPromptLength}.`;
  if (list.slice(0, index).some((p) => p.text.trim().toLowerCase() === text.toLowerCase())) return "This repeats an earlier prompt.";
  return null;
}

/** Splits pasted text into one prompt per non-empty line. */
export function splitPrompts(text: string): string[] {
  return text.split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*]|\d+[.)])\s+/, "").trim()).filter((l) => l !== "");
}

export function LiarVisualEditor({ onBack, onHost, onAppearance }: Props) {
  const [draft, setDraft] = useState<LiarDraft>(() => reviveLiarDraft(readLocalDraft(LIAR_DRAFT_KEY)) ?? newLiarDraft());
  const [dialog, setDialog] = useState<"export" | "new" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [bulk, setBulk] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  useEscape(onBack);

  useEffect(() => {
    const t = window.setTimeout(() => writeLocalDraft(LIAR_DRAFT_KEY, draft), 400);
    return () => window.clearTimeout(t);
  }, [draft]);

  const { accentColor, backgroundPreset } = draft.appearance;
  const coverImage = draft.metadata.coverImage;
  useEffect(() => {
    onAppearance({ accentColor, backgroundPreset, coverImage });
  }, [accentColor, backgroundPreset, coverImage, onAppearance]);

  const file = useMemo(() => liarDraftToFile(draft), [draft]);
  const validation = useMemo(() => validateGameFile(file, LIAR_TYPE), [file]);
  const errors = validation.ok ? [] : validation.errors;
  const prompts = draft.content.questionPrompts;
  const setPrompts = (fn: (l: LiarQuestionPrompt[]) => LiarQuestionPrompt[]) => setDraft((d) => ({ ...d, content: { ...d.content, questionPrompts: fn(d.content.questionPrompts) } }));
  const setSettings = (change: Partial<LiarDraft["settings"]>) => setDraft((d) => ({ ...d, settings: { ...d.settings, ...change } }));
  const room = LIAR_LIMITS.maxPrompts - prompts.length;

  const addBulk = () => {
    const lines = splitPrompts(bulk).slice(0, Math.max(0, room));
    if (lines.length === 0) return;
    // A single blank starter row is replaced instead of left dangling.
    setPrompts((l) => [...l.filter((p) => p.text.trim() !== ""), ...lines.map((text) => ({ id: tempId(), text }))].slice(0, LIAR_LIMITS.maxPrompts));
    setBulk("");
  };

  const onOpenFile = async (picked: File | undefined) => {
    if (!picked) return;
    const result = await loadGameFile(picked, LIAR_TYPE);
    if (!result.ok) {
      setNotice(`${picked.name} could not be opened. ${result.errors[0]}`);
      return;
    }
    const opened = result.game.file as LiarFile;
    setNotice(null);
    setDraft({ ...opened, content: { questionPrompts: opened.content.questionPrompts.map((p) => ({ ...p, id: tempId() })) } });
  };

  const { minPlayers, maxPlayers } = draft.settings;

  return (
    <main className="screen editor game-scope" style={{ "--game": accentColor } as React.CSSProperties}>
      <header className="screen-bar" data-nav-row="0">
        <button type="button" className="icon-btn" aria-label="Back" onClick={onBack}>
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <span className="screen-bar-title">LIAR editor</span>
        <span className="screen-bar-spacer" />
        <button type="button" className="btn btn-quiet btn-sm" onClick={() => setDialog("new")}>
          <FilePlus2 size={18} strokeWidth={1.5} />
          <span className="bar-label">New</span>
        </button>
        <button type="button" className="btn btn-quiet btn-sm" onClick={() => fileInput.current?.click()}>
          <FolderOpen size={18} strokeWidth={1.5} />
          <span className="bar-label">Open file</span>
        </button>
        <button type="button" className="btn btn-primary btn-sm" disabled={!validation.ok} onClick={() => setDialog("export")}>
          <Download size={18} strokeWidth={1.5} />
          Export
        </button>
        <input ref={fileInput} type="file" accept=".json,application/json" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { void onOpenFile(e.target.files?.[0]); e.target.value = ""; }} />
      </header>

      {notice && (
        <div className="notice notice-error editor-notice" role="alert">
          <CircleAlert size={18} strokeWidth={1.5} />
          <p>{notice}</p>
        </div>
      )}

      <div className="editor-grid is-two">
        <section className="editor-main" aria-label="Question prompts">
          <h2 className="main-heading">Follow-up question prompts</h2>
          <p className="meta">Storytellers see these as one-tap ideas for follow-up questions. Statements are still written during the game, so this pack holds neutral questions. {prompts.length} of {LIAR_LIMITS.maxPrompts}.</p>
          <ol className="prompt-list">
            {prompts.map((p, i) => {
              const problem = liarPromptProblem(prompts, i);
              return (
                <li key={p.id} className="prompt-row card">
                  <span className="prompt-n">{i + 1}</span>
                  <label className="field">
                    <span className="sr-only">Prompt {i + 1}</span>
                    <input className="input" value={p.text} maxLength={LIAR_LIMITS.maxPromptLength + 40} placeholder="What happened next?" aria-invalid={problem !== null} onChange={(e) => setPrompts((l) => l.map((x) => (x.id === p.id ? { ...x, text: e.target.value } : x)))} />
                    {problem && <span className="prompt-problem" role="status">{problem}</span>}
                  </label>
                  <div className="tool-group">
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={`Move prompt ${i + 1} up`} disabled={i === 0} onClick={() => setPrompts((l) => move(l, i, i - 1))}>
                      <ArrowUp size={18} strokeWidth={1.5} />
                    </button>
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={`Move prompt ${i + 1} down`} disabled={i === prompts.length - 1} onClick={() => setPrompts((l) => move(l, i, i + 1))}>
                      <ArrowDown size={18} strokeWidth={1.5} />
                    </button>
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={`Delete prompt ${i + 1}`} onClick={() => setPrompts((l) => l.filter((x) => x.id !== p.id))}>
                      <Trash2 size={18} strokeWidth={1.5} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
          {prompts.length === 0 && <p className="meta main-empty">No prompts. That is fine: LIAR plays without any. Add some to give storytellers ideas.</p>}
          <button type="button" className="btn btn-secondary btn-sm" disabled={prompts.length >= LIAR_LIMITS.maxPrompts} onClick={() => setPrompts((l) => [...l, { id: tempId(), text: "" }])}>
            <Plus size={18} strokeWidth={1.5} />
            Add prompt
          </button>
          <div className="prompt-bulk">
            <label className="field">
              <span className="field-label">Paste several, one per line</span>
              <textarea className="textarea" rows={4} value={bulk} onChange={(e) => setBulk(e.target.value)} />
            </label>
            <button type="button" className="btn btn-quiet btn-sm" disabled={splitPrompts(bulk).length === 0 || room <= 0} onClick={addBulk}>
              Add {splitPrompts(bulk).length || ""} pasted {splitPrompts(bulk).length === 1 ? "prompt" : "prompts"}
            </button>
          </div>
        </section>

        <aside className="editor-aside" aria-label="Game details">
          <DetailsAside file={draft} onChange={(next) => setDraft(next as LiarDraft)} />
          <section className="aside-block card">
            <h2 className="aside-title">Rules</h2>
            <label className="field">
              <span className="field-label">Players, minimum</span>
              <input className="input" type="number" inputMode="numeric" min={LIAR_LIMITS.minPlayers} max={LIAR_LIMITS.maxPlayers} value={minPlayers} onChange={(e) => setSettings({ minPlayers: Number(e.target.value) })} />
            </label>
            <label className="field">
              <span className="field-label">Players, maximum</span>
              <input className="input" type="number" inputMode="numeric" min={LIAR_LIMITS.minPlayers} max={LIAR_LIMITS.maxPlayers} value={maxPlayers} onChange={(e) => setSettings({ maxPlayers: Number(e.target.value) })} />
              {minPlayers > maxPlayers && <span className="prompt-problem" role="status">The minimum cannot be larger than the maximum.</span>}
            </label>
            <label className="field">
              <span className="field-label">Default rounds ({LIAR_LIMITS.minRounds} to {LIAR_LIMITS.maxRounds})</span>
              <input className="input" type="number" inputMode="numeric" min={LIAR_LIMITS.minRounds} max={LIAR_LIMITS.maxRounds} value={draft.settings.defaultRounds} onChange={(e) => setSettings({ defaultRounds: Number(e.target.value) })} />
            </label>
            <label className="switch">
              <span>Keep score</span>
              <input type="checkbox" checked={draft.settings.scoringEnabled} onChange={(e) => setSettings({ scoringEnabled: e.target.checked })} />
              <span className="switch-track" />
            </label>
            <label className="switch">
              <span>Allow abstaining</span>
              <input type="checkbox" checked={draft.settings.allowAbstain} onChange={(e) => setSettings({ allowAbstain: e.target.checked })} />
              <span className="switch-track" />
            </label>
          </section>
          <ReadyBlock errors={errors} />
        </aside>
      </div>

      {dialog === "export" && <ExportDialog file={file} gameType={LIAR_TYPE} onHost={onHost} onClose={() => setDialog(null)} />}
      {dialog === "new" && (
        <ConfirmDialog
          title="Start a new pack"
          text="The current draft will be cleared. Export it first if you want to keep it."
          confirmLabel="Clear draft"
          danger
          onConfirm={() => {
            clearLocalDraft(LIAR_DRAFT_KEY);
            setDraft(newLiarDraft());
            setNotice(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </main>
  );
}
