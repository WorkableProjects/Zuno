import { useEffect, useRef, useState } from "react";
import { KITH_SPRITES } from "../art/kith";
import { spriteDataUrl } from "../art/sprite";
import { REMAPS } from "../art/palette";
import { itemById } from "../data/items";
import { KITH } from "../data/kith";
import { displayName, statsOf } from "../kith/instance";
import { download, exportFileName, exportText } from "../persist/kwSave";
import type { KwSave } from "../state/save";
import type { SaveStatus } from "../KithwardPlay";

/** Small journal glyph + word for save state (TECHNICAL_PLAN §5). */
export function SaveGlyph({ status }: { status: SaveStatus }) {
  const label = status.kind === "saved" ? "Saved" : status.kind === "saving" ? "Saving…" : status.kind === "unsaved" ? "Not saved yet" : status.error ?? "Save failed";
  return <span className={`kw-savestat is-${status.kind}`} role="status">{label}</span>;
}

type Tab = "party" | "fieldbook" | "bag" | "save" | "settings";
const TABS: Array<[Tab, string]> = [["party", "Party"], ["fieldbook", "Fieldbook"], ["bag", "Bag"], ["save", "Save"], ["settings", "Settings"]];
let lastTab: Tab = "party";

/** Pause journal (UX §4.20): tabs on the journal's edge; remembers the last tab. Esc closes. */
export function Journal({ save, notes, status, onClose, onSave, onQuit, onChange }: { save: KwSave; notes: string[]; status: SaveStatus; onClose: () => void; onSave: () => void; onQuit: () => void; onChange: () => void }) {
  const [tab, setTab] = useState<Tab>(lastTab);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    lastTab = tab;
  }, [tab]);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("[aria-selected=true]")?.focus();
    const kd = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", kd);
    return () => {
      window.removeEventListener("keydown", kd);
      prev?.focus?.();
    };
  }, [onClose]);
  const seen = Object.values(save.fieldbook).filter((e) => e.seen).length;
  const friends = Object.values(save.fieldbook).filter((e) => e.befriended).length;
  return (
    <div className="kw-overlay kw-journal-wrap" role="dialog" aria-label="Journal" ref={ref}>
      <div className="kw-panel is-primary kw-journal">
        <div className="kw-tabs" role="tablist">
          {TABS.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className="kw-btn" onClick={() => setTab(id)}
              onKeyDown={(e) => {
                const i = TABS.findIndex((t) => t[0] === id);
                if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); setTab(TABS[(i + 1) % TABS.length][0]); (e.currentTarget.nextElementSibling as HTMLElement | null)?.focus(); }
                if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); setTab(TABS[(i + TABS.length - 1) % TABS.length][0]); (e.currentTarget.previousElementSibling as HTMLElement | null)?.focus(); }
              }}>{label}</button>
          ))}
          <button className="kw-btn" onClick={onClose}>Close</button>
        </div>
        <div className="kw-tabpanel" role="tabpanel">
          {notes.length > 0 && tab === "party" && notes.map((n) => <p key={n} className="kw-muted">{n}</p>)}
          {tab === "party" && (
            <ul className="kw-cards">
              {save.party.length === 0 && <li className="kw-muted">No kith yet. Elder Bryn is waiting.</li>}
              {save.party.map((k, i) => {
                const st = statsOf(k);
                return (
                  <li key={k.uid} className="kw-card">
                    <img className="kw-sprite" src={spriteDataUrl(KITH_SPRITES[k.species]?.front ?? KITH_SPRITES.cindle.front, 1, undefined, "", k.species)} width={48} height={48} alt="" />
                    <div>
                      <b>{displayName(k)}</b> <small>Lv {k.level}{i < 2 ? " · Field" : ""}{k.status ? ` · ${k.status}` : ""}</small>
                      <Bar label="HP" value={k.hp} max={st.hp} />
                      <Bar label="Verve" value={k.verve} max={st.verve} />
                    </div>
                    <div className="kw-row">
                      {i > 0 && <button className="kw-btn" onClick={() => { [save.party[i - 1], save.party[i]] = [save.party[i], save.party[i - 1]]; onChange(); }} aria-label={`Move ${displayName(k)} up`}>Up</button>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {tab === "fieldbook" && (
            <>
              <p>{seen} seen · {friends} befriended · {Math.round((friends / KITH.length) * 100)}% of this region</p>
              <ul className="kw-fb">
                {KITH.map((sp) => {
                  const e = save.fieldbook[sp.id];
                  return (
                    <li key={sp.id} className="kw-card">
                      <img className="kw-sprite" src={e?.seen ? spriteDataUrl(KITH_SPRITES[sp.id].front, 1, undefined, "", sp.id) : spriteDataUrl(KITH_SPRITES[sp.id].front, 1, REMAPS.silhouette, "sil", sp.id)} width={48} height={48} alt="" />
                      <div><b>{e?.seen ? sp.name : "???"}</b>{e?.seen && <p className="kw-muted">{sp.fieldbook}</p>}{e?.seen && <small>Wants: {sp.wants.join(", ")} · Taste: {sp.taste}</small>}</div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {tab === "bag" && (
            <ul className="kw-list">
              {Object.entries(save.bag).map(([id, n]) => <li key={id}><b>{itemById(id)?.name}</b> ×{n} <small className="kw-muted">{itemById(id)?.text}</small></li>)}
              <li>Coins: {save.coins}</li>
            </ul>
          )}
          {tab === "save" && (
            <div className="kw-row">
              <button className="kw-btn is-primary" onClick={onSave}>Save now</button>
              <button className="kw-btn" onClick={() => download(exportFileName(save), exportText(save))}>Export to file</button>
              <button className="kw-btn" onClick={onQuit}>Save and quit to title</button>
              <SaveGlyph status={status} />
            </div>
          )}
          {tab === "settings" && <Settings save={save} onChange={onChange} />}
        </div>
      </div>
    </div>
  );
}

function Bar({ label, value, max }: { label: string; value: number; max: number }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className="kw-bar" data-low={pct < 25 || undefined} data-mid={(pct >= 25 && pct < 50) || undefined} data-kind={label}>
      <span>{label}</span>
      <i role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}><b style={{ width: `${pct}%` }} /></i>
      <span>{value}/{max}</span>
    </div>
  );
}
export { Bar };

function Settings({ save, onChange }: { save: KwSave; onChange: () => void }) {
  const set = <K extends keyof KwSave["settings"]>(k: K, v: KwSave["settings"][K]) => {
    save.settings[k] = v;
    onChange();
  };
  const choice = <K extends keyof KwSave["settings"]>(k: K, label: string, opts: Array<[KwSave["settings"][K], string]>) => (
    <fieldset className="kw-field" style={{ border: 0, padding: 0 }}>
      <legend>{label}</legend>
      <div className="kw-choice">{opts.map(([v, l]) => <button key={String(v)} className="kw-btn" aria-pressed={save.settings[k] === v} onClick={() => set(k, v)}>{l}</button>)}</div>
    </fieldset>
  );
  return (
    <div className="kw-stack">
      {choice("textSpeed", "Text speed", [["slow", "Slow"], ["normal", "Normal"], ["fast", "Fast"]])}
      {choice("battleAnim", "Battle animations", [["full", "Full"], ["fast", "Fast"], ["off", "Off"]])}
      {choice("sfx", "Sound effects", [[true, "On"], [false, "Off"]])}
      {choice("touchSide", "Touch buttons", [["right", "A/B on right"], ["left", "A/B on left"]])}
      <button className="kw-btn" onClick={() => void document.querySelector(".kw-root")?.requestFullscreen?.().catch(() => {})}>Fullscreen</button>
      <p className="kw-muted">Motion, text size, contrast and colour-blind mode follow Zuno. Change them in Zuno Settings.</p>
    </div>
  );
}
