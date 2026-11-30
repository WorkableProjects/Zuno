import { useEffect, useRef, useState } from "react";
import { speciesById } from "../../data/kith";
import { deleteSave, download, exportFileName, exportText, importText, listSlots, loadSave, rawSlotText, writeSave, SLOTS, type SlotInfo } from "../../persist/kwSave";
import { LOOKS, NAME_MAX, newSave, type Difficulty, type KwSave } from "../../state/save";
import { areaName } from "../../data/areaNames";

export type Pending = { save: KwSave; warnings: string[] } | null;

const fmtTime = (ms: number) => {
  const m = Math.floor(ms / 60000);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
};

/** Title (UX §4.1): Continue / New Game / Load / Exit. */
export function Title({ onContinue, onNew, onLoad, onExit, latest }: { onContinue: () => void; onNew: () => void; onLoad: () => void; onExit: () => void; latest: SlotInfo | null | undefined }) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), [latest]);
  return (
    <div className="kw-front">
      <h1 className="kw-wordmark">Kithward</h1>
      <p className="kw-lede">The Waystones of Hollowvale have gone dark. Walk the valley, meet each kith's Want, and earn its Accord.</p>
      <nav className="kw-panel is-primary kw-menu" aria-label="Kithward">
        <ul className="kw-list">
          <li>
            <button ref={latest ? first : undefined} className="kw-btn" disabled={!latest} onClick={onContinue} aria-describedby={latest ? undefined : "kw-cont-why"}>
              Continue{latest ? ` · ${latest.name}` : ""}
            </button>
            {latest === null && <small id="kw-cont-why" className="kw-muted">No saved apprentice yet.</small>}
          </li>
          <li><button ref={latest ? undefined : first} className="kw-btn" onClick={onNew}>New game</button></li>
          <li><button className="kw-btn" onClick={onLoad}>Save slots</button></li>
          <li><button className="kw-btn" onClick={onExit}>Exit to Zuno</button></li>
        </ul>
      </nav>
    </div>
  );
}

/** Save slots (UX §4.2): three journal cards with Play, Export, Import into, Delete. */
export function Slots({ onPlay, onNew, onBack, pending, clearPending }: { onPlay: (s: KwSave, notes: string[]) => void; onNew: (slot: number) => void; onBack: () => void; pending: Pending; clearPending: () => void }) {
  const [slots, setSlots] = useState<Array<SlotInfo | null> | null>(null);
  const [msg, setMsg] = useState<string[]>([]);
  const [incoming, setIncoming] = useState<Pending>(pending);
  const [confirmDel, setConfirmDel] = useState<number | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => setIncoming(pending), [pending]);
  const refresh = () => void listSlots().then(setSlots);
  useEffect(refresh, []);

  const open = async (slot: number) => {
    const r = await loadSave(slot);
    if (r.status === "ok") onPlay(r.save, r.notes);
    else setMsg([r.status === "corrupt" ? r.reason : "That slot is empty."]);
  };
  const place = async (slot: number) => {
    if (!incoming) return;
    const s = { ...incoming.save, slot };
    const r = await writeSave(s);
    if (!r.ok) return setMsg([r.error ?? "Could not save."]);
    setIncoming(null);
    clearPending();
    onPlay(s, incoming.warnings);
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const r = importText(await f.text());
    if (!r.ok) setMsg(r.errors);
    else {
      setIncoming({ save: r.save, warnings: r.warnings });
      setMsg([]);
      if (target !== null) void place(target);
    }
  };

  return (
    <div className="kw-front">
      <h1 className="kw-wordmark">Kithward</h1>
      {incoming && (
        <div className="kw-panel is-primary" role="status">
          <b>Loaded file: {incoming.save.name}, {incoming.save.seals} seals.</b>
          {incoming.warnings.map((w) => <p key={w} className="kw-muted">{w}</p>)}
          <p>Pick a slot to put it in. This replaces whatever is in that slot.</p>
          <button className="kw-btn" onClick={() => { setIncoming(null); clearPending(); }}>Cancel</button>
        </div>
      )}
      {msg.map((m) => <p key={m} className="kw-panel kw-err" role="alert">{m}</p>)}
      <div className="kw-slots">
        {SLOTS.map((slot, i) => {
          const info = slots?.[i] ?? null;
          const lead = info?.lead ? speciesById(info.lead)?.name : null;
          return (
            <section key={slot} className="kw-panel is-primary kw-slot" aria-label={`Slot ${slot}`}>
              <small className="kw-muted">Slot {slot}</small>
              {slots === null ? <p>Reading…</p> : info ? (
                info.corrupt ? (
                  <>
                    <h2>Unreadable save</h2>
                    <p className="kw-err">{info.corrupt}</p>
                    <div className="kw-row">
                      <button className="kw-btn" onClick={async () => { const t = await rawSlotText(slot); if (t) download(`kithward-slot${slot}-raw.json`, t); }}>Export raw</button>
                      {confirmDel === slot ? <button className="kw-btn is-danger" onClick={async () => { await deleteSave(slot); setConfirmDel(null); refresh(); }}>Yes, clear</button> : <button className="kw-btn" onClick={() => setConfirmDel(slot)}>Clear</button>}
                    </div>
                  </>
                ) : (
                  <>
                    <h2>{info.name}</h2>
                    <span className="kw-seals" aria-label={`${info.seals} of 5 Trial seals`}>{[0, 1, 2, 3, 4].map((n) => <i key={n} data-on={n < info.seals || undefined} />)}</span>
                    <small>Chapter {info.chapter} · {lead ? `Lead: ${lead} · ` : ""}{areaName(info.area)} · {fmtTime(info.playMs)}</small>
                    {info.updatedAt > 0 && <small className="kw-muted">Saved {new Date(info.updatedAt).toLocaleString()}</small>}
                    <div className="kw-row">
                      {incoming ? <button className="kw-btn is-primary" onClick={() => void place(slot)}>Replace with file</button> : <button className="kw-btn is-primary" onClick={() => void open(slot)}>Play</button>}
                      {!incoming && <button className="kw-btn" onClick={async () => { const r = await loadSave(slot); if (r.status === "ok") download(exportFileName(r.save), exportText(r.save)); }}>Export</button>}
                      {!incoming && <button className="kw-btn" onClick={() => { setTarget(slot); fileInput.current?.click(); }}>Import into</button>}
                      {confirmDel === slot ? (
                        <button className="kw-btn is-danger" onClick={async () => { await deleteSave(slot); setConfirmDel(null); refresh(); }}>Yes, delete</button>
                      ) : (
                        <button className="kw-btn" onClick={() => setConfirmDel(slot)}>Delete?</button>
                      )}
                    </div>
                  </>
                )
              ) : (
                <>
                  <h2 className="kw-muted">Empty</h2>
                  {incoming ? <button className="kw-btn is-primary" onClick={() => void place(slot)}>Put file here</button> : (
                    <div className="kw-row">
                      <button className="kw-btn is-primary" onClick={() => onNew(slot)}>New game</button>
                      <button className="kw-btn" onClick={() => { setTarget(slot); fileInput.current?.click(); }}>Import into</button>
                    </div>
                  )}
                </>
              )}
            </section>
          );
        })}
      </div>
      <div className="kw-row">
        <button className="kw-btn" onClick={() => { setTarget(null); fileInput.current?.click(); }}>Load a save file</button>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
        <button className="kw-btn" onClick={onBack}>Back</button>
      </div>
    </div>
  );
}

const DIFFS: Array<[Difficulty, string, string]> = [
  ["gentle", "Gentle", "More EXP, calmer foes, kith trust you sooner."],
  ["standard", "Standard", "The valley as intended."],
  ["wardened", "Wardened", "No items in Trials and a hard level cap. Can't be changed later."],
];

/** New game (UX §4.3): name, look, difficulty, then Begin. */
export function NewGame({ slot, onBegin, onBack }: { slot: number; onBegin: (s: KwSave) => void; onBack: () => void }) {
  const [name, setName] = useState("");
  const [look, setLook] = useState(0);
  const [diff, setDiff] = useState<Difficulty>("standard");
  return (
    <div className="kw-front">
      <h1 className="kw-wordmark">Kithward</h1>
      <form className="kw-panel is-primary kw-form" onSubmit={(e) => { e.preventDefault(); onBegin(newSave(name, slot, { look, difficulty: diff })); }}>
        <h2 style={{ margin: 0 }}>A new apprentice · slot {slot}</h2>
        <label className="kw-field">Name <input autoFocus value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} placeholder="Apprentice" /></label>
        <fieldset className="kw-field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend>Look</legend>
          <div className="kw-choice">{LOOKS.map((l, i) => <button type="button" key={l} className="kw-btn" aria-pressed={look === i} onClick={() => setLook(i)}>{l}</button>)}</div>
        </fieldset>
        <fieldset className="kw-field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend>Difficulty</legend>
          <div className="kw-choice">{DIFFS.map(([id, label]) => <button type="button" key={id} className="kw-btn" aria-pressed={diff === id} onClick={() => setDiff(id)}>{label}</button>)}</div>
          <small className="kw-muted">{DIFFS.find((d) => d[0] === diff)![2]}</small>
        </fieldset>
        <div className="kw-row"><button className="kw-btn is-primary" type="submit">Begin</button><button className="kw-btn" type="button" onClick={onBack}>Back</button></div>
      </form>
    </div>
  );
}
