import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, CircleAlert, Download, FilePlus2, FolderOpen, RotateCcw } from "lucide-react";
import { CURRENT_SCHEMA_VERSION, isRecord } from "../../game-files/schema/common";
import { DEFAULT_ITEM_COSTS, DEFAULT_RPG_SETTINGS, ITEM_COST_LIMITS, ITEM_IDS, RPG_LIMITS, RPG_TYPE, blankRpgFile, formatCoins, itemInfo, type ItemId, type RpgFile } from "../../game-files/schema/rpg";
import { validateGameFile } from "../../game-files/schema/validateGameFile";
import { TRAP_ITEMS } from "../../games/rpg/rpgEngine";
import { loadGameFile } from "../import/loadGame";
import { useEscape } from "../navigation/spatialNav";
import { ConfirmDialog } from "../ui/Dialog";
import { ExportDialog } from "./ExportDialog";
import { DetailsAside, ReadyBlock, clearLocalDraft, readLocalDraft, writeLocalDraft } from "./simpleEditorParts";
import type { BackgroundPreset } from "../../game-files/schema/common";
import "./builder.css";

export const RPG_DRAFT_KEY = "zuno.draft.rpg";

interface Props {
  onBack: () => void;
  onHost: (text: string, filename: string) => void;
  onAppearance: (appearance: { accentColor: string; backgroundPreset: BackgroundPreset; coverImage: string | null }) => void;
}

export type RpgDraft = RpgFile;

export function newRpgDraft(): RpgDraft {
  const f = blankRpgFile();
  return { ...f, metadata: { ...f.metadata, title: "", description: "" }, settings: { ...f.settings, itemCosts: { ...DEFAULT_ITEM_COSTS } } };
}

export function reviveRpgDraft(saved: unknown): RpgDraft | null {
  if (!isRecord(saved) || saved.gameType !== RPG_TYPE || !isRecord(saved.metadata) || !isRecord(saved.appearance) || !isRecord(saved.settings)) return null;
  const s = saved.settings as Partial<RpgDraft["settings"]>;
  return { ...(saved as unknown as RpgDraft), content: {}, settings: { ...DEFAULT_RPG_SETTINGS, ...s, itemCosts: { ...DEFAULT_ITEM_COSTS, ...(isRecord(s.itemCosts) ? s.itemCosts : {}) } } };
}

export function rpgDraftToFile(draft: RpgDraft): RpgFile {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    gameType: RPG_TYPE,
    metadata: { title: draft.metadata.title.trim(), description: draft.metadata.description.trim(), author: draft.metadata.author.trim(), coverImage: draft.metadata.coverImage },
    appearance: { ...draft.appearance },
    content: {},
    settings: { ...draft.settings, itemCosts: { ...draft.settings.itemCosts } },
  };
}

/** A short message when a whole-number field is outside its bounds, else null. */
export function rangeProblem(value: number, min: number, max: number): string | null {
  if (!Number.isInteger(value) || value < min || value > max) return `Use a whole number from ${min.toLocaleString("en-US")} to ${max.toLocaleString("en-US")}.`;
  return null;
}

type NumKey = "startingMoney" | "maxPlayers" | "selectSeconds" | "bettingSeconds" | "roundSeconds" | "resultsSeconds";
const NUMBERS: Array<{ key: NumKey; label: string; min: number; max: number; hint?: string }> = [
  { key: "startingMoney", label: "Starting money", min: RPG_LIMITS.minMoney, max: RPG_LIMITS.maxMoney, hint: "What every player begins with." },
  { key: "maxPlayers", label: "Most players", min: RPG_LIMITS.minPlayers, max: RPG_LIMITS.maxPlayers },
  { key: "selectSeconds", label: "Pick an opponent (seconds)", min: RPG_LIMITS.minSeconds, max: RPG_LIMITS.maxSeconds },
  { key: "bettingSeconds", label: "Betting (seconds)", min: RPG_LIMITS.minSeconds, max: RPG_LIMITS.maxSeconds },
  { key: "roundSeconds", label: "Each round (seconds)", min: RPG_LIMITS.minSeconds, max: RPG_LIMITS.maxSeconds },
  { key: "resultsSeconds", label: "Payout screen (seconds)", min: RPG_LIMITS.minSeconds, max: RPG_LIMITS.maxSeconds },
];

export function RpgVisualEditor({ onBack, onHost, onAppearance }: Props) {
  const [draft, setDraft] = useState<RpgDraft>(() => reviveRpgDraft(readLocalDraft(RPG_DRAFT_KEY)) ?? newRpgDraft());
  const [dialog, setDialog] = useState<"export" | "new" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  useEscape(onBack);

  useEffect(() => {
    const t = window.setTimeout(() => writeLocalDraft(RPG_DRAFT_KEY, draft), 400);
    return () => window.clearTimeout(t);
  }, [draft]);

  const { accentColor, backgroundPreset } = draft.appearance;
  const coverImage = draft.metadata.coverImage;
  useEffect(() => {
    onAppearance({ accentColor, backgroundPreset, coverImage });
  }, [accentColor, backgroundPreset, coverImage, onAppearance]);

  const file = useMemo(() => rpgDraftToFile(draft), [draft]);
  const validation = useMemo(() => validateGameFile(file, RPG_TYPE), [file]);
  const errors = validation.ok ? [] : validation.errors;
  const s = draft.settings;
  const setSettings = (change: Partial<RpgDraft["settings"]>) => setDraft((d) => ({ ...d, settings: { ...d.settings, ...change } }));
  const setCost = (id: ItemId, v: number) => setSettings({ itemCosts: { ...s.itemCosts, [id]: v } });

  const onOpenFile = async (picked: File | undefined) => {
    if (!picked) return;
    const result = await loadGameFile(picked, RPG_TYPE);
    if (!result.ok) {
      setNotice(`${picked.name} could not be opened. ${result.errors[0]}`);
      return;
    }
    setNotice(null);
    setDraft(result.game.file as RpgFile);
  };

  return (
    <main className="screen editor game-scope" style={{ "--game": accentColor } as React.CSSProperties}>
      <header className="screen-bar" data-nav-row="0">
        <button type="button" className="icon-btn" aria-label="Back" onClick={onBack}>
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <span className="screen-bar-title">Rock Paper Gamble editor</span>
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
        <section className="editor-main" aria-label="Rules and items">
          <h2 className="main-heading">Money and timers</h2>
          <div className="card prompt-bulk" style={{ padding: 16 }}>
            {NUMBERS.map(({ key, label, min, max, hint }) => {
              const problem = rangeProblem(s[key], min, max);
              return (
                <label key={key} className="field">
                  <span className="field-label">{label}</span>
                  <input className="input" type="number" inputMode="numeric" min={min} max={max} value={Number.isFinite(s[key]) ? s[key] : ""} aria-invalid={problem !== null} onChange={(e) => setSettings({ [key]: e.target.value === "" ? 0 : Number(e.target.value) })} />
                  {problem ? <span className="prompt-problem" role="status">{problem}</span> : hint && <span className="field-hint">{hint}</span>}
                </label>
              );
            })}
          </div>

          <h2 className="main-heading">Item shop</h2>
          <label className="switch">
            <span>
              Open the item shop
              <span className="field-hint switch-hint">Players buy items while choosing an opponent.</span>
            </span>
            <input type="checkbox" checked={s.items} onChange={(e) => setSettings({ items: e.target.checked })} />
            <span className="switch-track" />
          </label>
          {s.items && (
            <>
              <ul className="item-grid" aria-label="Item prices">
                {ITEM_IDS.map((id) => {
                  const { min, max } = ITEM_COST_LIMITS[id];
                  const problem = rangeProblem(s.itemCosts[id], min, max);
                  const info = itemInfo(id, s.itemCosts);
                  return (
                    <li key={id} className="item-row card">
                      <div>
                        <p className="item-name">
                          {info.name}
                          {TRAP_ITEMS.includes(id) && <span className="item-tag">Trap, needs 3 players</span>}
                        </p>
                        <p className="meta">{info.short}</p>
                        <p className="field-hint">{info.when}</p>
                      </div>
                      <label className="field">
                        <span className="field-label">Price ({formatCoins(min)} to {formatCoins(max)})</span>
                        <input className="input" type="number" inputMode="numeric" min={min} max={max} value={Number.isFinite(s.itemCosts[id]) ? s.itemCosts[id] : ""} aria-invalid={problem !== null} onChange={(e) => setCost(id, e.target.value === "" ? 0 : Number(e.target.value))} />
                        {problem && <span className="prompt-problem" role="status">{problem}</span>}
                      </label>
                    </li>
                  );
                })}
              </ul>
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => setSettings({ itemCosts: { ...DEFAULT_ITEM_COSTS } })}>
                <RotateCcw size={16} strokeWidth={1.5} />
                Reset prices
              </button>
            </>
          )}
        </section>

        <aside className="editor-aside" aria-label="Game details">
          <DetailsAside file={draft} onChange={(next) => setDraft(next as RpgDraft)} />
          <ReadyBlock errors={errors} />
        </aside>
      </div>

      {dialog === "export" && <ExportDialog file={file} gameType={RPG_TYPE} onHost={onHost} onClose={() => setDialog(null)} />}
      {dialog === "new" && (
        <ConfirmDialog
          title="Start a new game"
          text="The current draft will be cleared. Export it first if you want to keep it."
          confirmLabel="Clear draft"
          danger
          onConfirm={() => {
            clearLocalDraft(RPG_DRAFT_KEY);
            setDraft(newRpgDraft());
            setNotice(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </main>
  );
}
