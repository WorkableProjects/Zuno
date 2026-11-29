import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { DRAWIT_TYPE, DRAW_FILE_LIMITS, type DrawItFile } from "../../game-files/schema/party";
import { isRecord, type BackgroundPreset } from "../../game-files/schema/common";
import { DRAW_LIMITS, DEFAULT_DRAW_SETTINGS } from "../../games/drawit/drawEngine";
import { PartyEditorFrame, readPartyDraft } from "../../games/party/PartyEditorFrame";
import { blankDrawItDraft, drawItDraftToFile, parseBulkWords } from "../../games/party/partyEditorModel";

interface Props {
  onBack: () => void;
  onHost: (text: string, filename: string) => void;
  onAppearance: (appearance: { accentColor: string; backgroundPreset: BackgroundPreset; coverImage: string | null }) => void;
}

const KEY = "zuno.draft.drawit";

function revive(saved: unknown): DrawItFile | null {
  if (!isRecord(saved) || saved.gameType !== DRAWIT_TYPE || !isRecord(saved.metadata) || !isRecord(saved.appearance) || !isRecord(saved.settings)) return null;
  if (!isRecord(saved.content) || !Array.isArray(saved.content.words) || !saved.content.words.every((w) => typeof w === "string")) return null;
  const d = saved as unknown as DrawItFile;
  return { ...d, settings: { ...DEFAULT_DRAW_SETTINGS, ...d.settings } };
}

/** Builds a Draw It word pack: add words one at a time or paste a whole list. */
export function DrawItVisualEditor({ onBack, onHost, onAppearance }: Props) {
  const [draft, setDraft] = useState<DrawItFile>(() => revive(readPartyDraft(KEY)) ?? blankDrawItDraft());
  const [one, setOne] = useState("");
  const [bulk, setBulk] = useState("");
  const [filter, setFilter] = useState("");
  const [added, setAdded] = useState<string | null>(null);
  const words = draft.content.words;
  const file = useMemo(() => drawItDraftToFile(draft), [draft]);
  const shown = useMemo(() => words.map((w, i) => ({ w, i })).filter((x) => x.w.toLowerCase().includes(filter.trim().toLowerCase())), [words, filter]);
  const setWords = (fn: (w: string[]) => string[]) => setDraft((d) => ({ ...d, content: { words: fn(d.content.words) } }));
  const room = DRAW_FILE_LIMITS.words - words.length;

  const addText = (text: string) => {
    const fresh = parseBulkWords(text, words).slice(0, Math.max(0, room));
    if (fresh.length) setWords((w) => [...w, ...fresh]);
    const skipped = text.split(/[\n,;]/).filter((x) => x.trim()).length - fresh.length;
    setAdded(`Added ${fresh.length} word${fresh.length === 1 ? "" : "s"}${skipped > 0 ? `, skipped ${skipped} duplicate or invalid` : ""}.`);
    return fresh.length;
  };

  const problems = words.length < 3 ? ["Add at least 3 words."] : [];
  const setSettings = (change: Partial<DrawItFile["settings"]>) => setDraft((d) => ({ ...d, settings: { ...d.settings, ...change } }));

  return (
    <PartyEditorFrame
      heading="Draw It"
      gameType={DRAWIT_TYPE}
      storageKey={KEY}
      draft={draft}
      setDraft={setDraft}
      file={file}
      problems={problems}
      titlePlaceholder="Animals and nature"
      onBack={onBack}
      onHost={onHost}
      onAppearance={onAppearance}
      onOpened={(f) => setDraft({ ...f, content: { words: [...f.content.words] } })}
      onReset={() => setDraft(blankDrawItDraft())}
      side={
        <>
          <p className="side-label">Words</p>
          <label className="field">
            <span className="field-label">Find a word</span>
            <input className="input" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search" />
          </label>
          <ul className="cat-list" aria-label="Words in this pack">
            {shown.map(({ w, i }) => (
              <li key={`${i}-${w}`}>
                <div className="cat-row">
                  <span className="cat-n">{i + 1}</span>
                  <span className="cat-name">{w}</span>
                  <button type="button" className="icon-btn icon-btn-sm" aria-label={`Remove ${w}`} onClick={() => setWords((l) => l.filter((_, j) => j !== i))}>
                    <Trash2 size={16} strokeWidth={1.5} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {words.length === 0 && <p className="meta side-empty">No words yet. Add some on the right.</p>}
          {words.length > 0 && shown.length === 0 && <p className="meta side-empty">No word matches.</p>}
          <p className="meta side-empty">
            {words.length} of {DRAW_FILE_LIMITS.words} words
          </p>
        </>
      }
      main={
        <>
          <div className="main-head">
            <h2 className="main-heading">Word pack</h2>
          </div>
          <p className="field-hint">These replace Draw It's built-in words when the pack has 3 or more. Words are 2 to 30 characters.</p>
          <form
            className="clue-card card"
            onSubmit={(e) => {
              e.preventDefault();
              if (one.trim() && addText(one) >= 0) setOne("");
            }}
          >
            <label className="field">
              <span className="field-label">Add a word</span>
              <input className="input input-lg" value={one} maxLength={DRAW_FILE_LIMITS.wordMax} placeholder="lighthouse" onChange={(e) => setOne(e.target.value)} />
            </label>
            <button type="submit" className="btn btn-secondary btn-sm" disabled={!one.trim() || room <= 0}>
              <Plus size={18} strokeWidth={1.5} />
              Add word
            </button>
          </form>

          <div className="clue-card card">
            <h2 className="main-heading">Paste a list</h2>
            <label className="field">
              <span className="field-label">One word per line, or separated by commas</span>
              <textarea className="textarea" rows={8} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={"volcano\nbirthday cake\nsnowman"} />
            </label>
            <div className="tool-group">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!bulk.trim() || room <= 0}
                onClick={() => {
                  addText(bulk);
                  setBulk("");
                }}
              >
                Add these words
              </button>
              <button type="button" className="btn btn-quiet btn-sm" disabled={words.length < 2} onClick={() => setWords((l) => [...l].sort((a, b) => a.localeCompare(b)))}>
                Sort A to Z
              </button>
              <button type="button" className="btn btn-quiet btn-sm" disabled={words.length === 0} onClick={() => setWords(() => [])}>
                Clear all
              </button>
            </div>
            <p className="field-hint" role="status">
              {added ?? "Duplicates are skipped."}
            </p>
          </div>
        </>
      }
      asideExtra={
        <section className="aside-block card">
          <h2 className="aside-title">Default rules</h2>
          <label className="field">
            <span className="field-label">Rounds</span>
            <select className="select" value={draft.settings.rounds} onChange={(e) => setSettings({ rounds: Number(e.target.value) })}>
              {Array.from({ length: DRAW_LIMITS.rounds[1] }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Seconds to draw</span>
            <input
              className="input"
              inputMode="numeric"
              value={String(draft.settings.drawSeconds)}
              aria-invalid={draft.settings.drawSeconds < DRAW_LIMITS.drawSeconds[0] || draft.settings.drawSeconds > DRAW_LIMITS.drawSeconds[1]}
              onChange={(e) => setSettings({ drawSeconds: Number(e.target.value.replace(/[^0-9]/g, "")) })}
            />
            <span className="field-hint">
              {DRAW_LIMITS.drawSeconds[0]} to {DRAW_LIMITS.drawSeconds[1]}
            </span>
          </label>
          <label className="switch">
            <span>Letter hints as time runs out</span>
            <input type="checkbox" checked={draft.settings.hints} onChange={(e) => setSettings({ hints: e.target.checked })} />
            <span className="switch-track" />
          </label>
        </section>
      }
    />
  );
}
