import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, CircleAlert, CircleCheck, Download, FilePlus2, FolderOpen } from "lucide-react";
import { BACKGROUND_PRESETS, LIMITS, formatBytes, type BackgroundPreset, type GameFile } from "../../game-files/schema/common";
import { validateGameFile } from "../../game-files/schema/validateGameFile";
import { ExportDialog } from "../../components/builder/ExportDialog";
import { loadGameFile } from "../../components/import/loadGame";
import { useEscape } from "../../components/navigation/spatialNav";
import { ConfirmDialog } from "../../components/ui/Dialog";
import "../../components/builder/builder.css";

const SWATCHES = ["#F59E0B", "#2563EB", "#16A34A", "#79B8FF", "#F06A9A", "#C58BFF", "#6FD3C1", "#8266E8"];
const PRESET_LABELS: Record<BackgroundPreset, string> = { aurora: "Aurora", horizon: "Horizon", tide: "Tide", spotlight: "Spotlight", vegas: "Vegas" };

export function readPartyDraft(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function writePartyDraft(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

interface Frame<D extends GameFile, F extends GameFile> {
  heading: string;
  gameType: string;
  /** localStorage key for the draft. */
  storageKey: string;
  draft: D;
  setDraft: (fn: (d: D) => D) => void;
  /** The cleaned file that is validated and exported. */
  file: F;
  /** Extra things to fix before export, beyond the file's own validation. */
  problems?: string[];
  titlePlaceholder: string;
  side: React.ReactNode;
  main: React.ReactNode;
  asideExtra?: React.ReactNode;
  onBack: () => void;
  onHost: (text: string, filename: string) => void;
  onAppearance: (a: { accentColor: string; backgroundPreset: BackgroundPreset; coverImage: string | null }) => void;
  /** Called with a validated file opened from disk. */
  onOpened: (file: F) => void;
  /** Called after the person confirms a fresh draft. */
  onReset: () => void;
}

/** The shared screen for the party-game editors: header, details, look, export check and dialogs. */
export function PartyEditorFrame<D extends GameFile, F extends GameFile>(p: Frame<D, F>) {
  const [dialog, setDialog] = useState<"export" | "new" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [storageFull, setStorageFull] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  useEscape(p.onBack, dialog === null);

  useEffect(() => {
    const t = window.setTimeout(() => setStorageFull(!writePartyDraft(p.storageKey, p.draft)), 400);
    return () => window.clearTimeout(t);
  }, [p.draft, p.storageKey]);

  const { accentColor, backgroundPreset } = p.draft.appearance;
  const { onAppearance } = p;
  useEffect(() => {
    onAppearance({ accentColor, backgroundPreset, coverImage: null });
  }, [accentColor, backgroundPreset, onAppearance]);

  const validation = useMemo(() => validateGameFile(p.file, p.gameType), [p.file, p.gameType]);
  const errors = [...(validation.ok ? [] : validation.errors), ...(p.problems ?? [])];
  const ready = errors.length === 0;
  const bytes = useMemo(() => new Blob([JSON.stringify(p.file)]).size, [p.file]);
  const patch = (fn: (d: D) => D) => p.setDraft(fn);

  const onOpenFile = async (picked: File | undefined) => {
    if (!picked) return;
    const result = await loadGameFile(picked, p.gameType);
    if (!result.ok) {
      setNotice(`${picked.name} could not be opened. ${result.errors[0]}`);
      return;
    }
    setNotice(null);
    p.onOpened(result.game.file as F);
  };

  return (
    <main className="screen editor game-scope" style={{ "--game": accentColor } as React.CSSProperties}>
      <header className="screen-bar" data-nav-row="0">
        <button type="button" className="icon-btn" aria-label="Back" onClick={p.onBack}>
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <span className="screen-bar-title">Visual Editor · {p.heading}</span>
        <span className="screen-bar-spacer" />
        <button type="button" className="btn btn-quiet btn-sm" onClick={() => setDialog("new")}>
          <FilePlus2 size={18} strokeWidth={1.5} />
          <span className="bar-label">New</span>
        </button>
        <button type="button" className="btn btn-quiet btn-sm" onClick={() => fileInput.current?.click()}>
          <FolderOpen size={18} strokeWidth={1.5} />
          <span className="bar-label">Open file</span>
        </button>
        <button type="button" className="btn btn-primary btn-sm" disabled={!ready} onClick={() => setDialog("export")}>
          <Download size={18} strokeWidth={1.5} />
          Export
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            void onOpenFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </header>

      {notice && (
        <div className="notice notice-error editor-notice" role="alert">
          <CircleAlert size={18} strokeWidth={1.5} />
          <p>{notice}</p>
        </div>
      )}

      <div className="editor-grid">
        <nav className="editor-side card" aria-label={p.heading}>
          {p.side}
        </nav>
        <section className="editor-main" aria-label="Editor">
          {p.main}
        </section>
        <aside className="editor-aside" aria-label="Game details">
          <section className="aside-block card">
            <h2 className="aside-title">Game</h2>
            <label className="field">
              <span className="field-label">Title</span>
              <input className="input" value={p.draft.metadata.title} maxLength={LIMITS.maxTitleLength} placeholder={p.titlePlaceholder} onChange={(e) => patch((d) => ({ ...d, metadata: { ...d.metadata, title: e.target.value } }))} />
            </label>
            <label className="field">
              <span className="field-label">Description</span>
              <textarea className="textarea" rows={2} value={p.draft.metadata.description} maxLength={400} onChange={(e) => patch((d) => ({ ...d, metadata: { ...d.metadata, description: e.target.value } }))} />
            </label>
            <label className="field">
              <span className="field-label">Author</span>
              <input className="input" value={p.draft.metadata.author} maxLength={80} onChange={(e) => patch((d) => ({ ...d, metadata: { ...d.metadata, author: e.target.value } }))} />
            </label>
          </section>

          {p.asideExtra}

          <section className="aside-block card">
            <h2 className="aside-title">Appearance</h2>
            <div className="field">
              <span className="field-label" id="party-accent-label">
                Accent color
              </span>
              <div className="swatches" role="radiogroup" aria-labelledby="party-accent-label">
                {SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={accentColor.toUpperCase() === c}
                    aria-label={c}
                    className={`swatch${accentColor.toUpperCase() === c ? " is-on" : ""}`}
                    style={{ "--swatch": c } as React.CSSProperties}
                    onClick={() => patch((d) => ({ ...d, appearance: { ...d.appearance, accentColor: c } }))}
                  />
                ))}
              </div>
            </div>
            <label className="field">
              <span className="field-label">Background</span>
              <select className="select" value={backgroundPreset} onChange={(e) => patch((d) => ({ ...d, appearance: { ...d.appearance, backgroundPreset: e.target.value as BackgroundPreset } }))}>
                {BACKGROUND_PRESETS.map((b) => (
                  <option key={b} value={b}>
                    {PRESET_LABELS[b]}
                  </option>
                ))}
              </select>
            </label>
          </section>

          <section className="aside-block card" aria-live="polite">
            <h2 className="aside-title">Ready to export</h2>
            {ready ? (
              <div className="notice notice-ok">
                <CircleCheck size={18} strokeWidth={1.5} />
                <p>Everything required is filled in</p>
              </div>
            ) : (
              <div className="notice notice-error">
                <CircleAlert size={18} strokeWidth={1.5} />
                <div>
                  <p className="notice-title">
                    {errors.length} {errors.length === 1 ? "thing" : "things"} left to fix
                  </p>
                  <ul className="error-list">
                    {errors.slice(0, 5).map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                    {errors.length > 5 && <li>And {errors.length - 5} more</li>}
                  </ul>
                </div>
              </div>
            )}
            <p className="meta">
              File size {formatBytes(bytes)} of {formatBytes(LIMITS.maxFileBytes)}
              {storageFull ? ". The draft is too large to keep in this browser; export it to save your work." : ""}
            </p>
          </section>
        </aside>
      </div>

      {dialog === "export" && <ExportDialog file={p.file} gameType={p.gameType} onHost={p.onHost} onClose={() => setDialog(null)} />}
      {dialog === "new" && (
        <ConfirmDialog
          title="Start a new file"
          text="The current draft will be cleared. Export it first if you want to keep it."
          confirmLabel="Clear draft"
          danger
          onConfirm={() => {
            try {
              localStorage.removeItem(p.storageKey);
            } catch {
              /* ignore */
            }
            setNotice(null);
            p.onReset();
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </main>
  );
}
