/**
 * Title screen (room itself IS the menu; title label plate flies to top HUD line on play)
 * and the three save-slot picker with corrupt-slot reporting and .zuno.json export/import.
 */
import { useEffect, useRef, useState } from "react";
import { Download, FolderOpen, Play, Trash2, Upload } from "lucide-react";
import {
  deleteSave,
  download,
  exportFileName,
  exportText,
  importText,
  listSlots,
  loadSave,
  rawSlotText,
  SLOTS,
  writeSave,
  type SlotInfo,
  type StoredSave,
  defaultGameState,
} from "../persist/caSave";
import { formatDuration, formatMoney } from "./format";
import { LabelPlate } from "./primitives";

export function TitleScreen({
  latest,
  flying,
  onContinue,
  onSlots,
  onExit,
}: {
  latest: SlotInfo | null | undefined;
  flying: boolean;
  onContinue: () => void;
  onSlots: () => void;
  onExit: () => void;
}) {
  const btnRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btnRef.current?.focus({ preventScroll: true });
  }, [latest]);

  return (
    <div className={`ca-front${flying ? " is-flying" : ""}`}>
      <div className="ca-title-plate-wrap">
        <LabelPlate tone="ink" className="ca-title-plate">
          <h1 className="ca-title-wordmark">Cold Aisle</h1>
          <p className="ca-title-sub">Daylight machine room · Desk to sun ring</p>
        </LabelPlate>
      </div>

      <nav className="ca-front-menu" aria-label="Cold Aisle menu">
        <button ref={btnRef} type="button" className="ca-btn ca-btn-primary ca-play" onClick={onContinue}>
          <Play size={18} strokeWidth={2} aria-hidden="true" />
          <span>{latest ? `Continue · ${latest.label}` : "Enter room"}</span>
        </button>
        <button type="button" className="ca-btn" onClick={onSlots}>
          <FolderOpen size={18} strokeWidth={2} aria-hidden="true" />
          <span>Save slots</span>
        </button>
        <button type="button" className="ca-btn" onClick={onExit}>
          <span>Exit to Zuno</span>
        </button>
      </nav>
    </div>
  );
}

export function SlotPicker({
  incoming,
  clearIncoming,
  onPlay,
  onBack,
}: {
  incoming: { record: StoredSave; warnings: string[] } | null;
  clearIncoming: () => void;
  onPlay: (record: StoredSave, notes: string[]) => void;
  onBack: () => void;
}) {
  const [slots, setSlots] = useState<Array<SlotInfo | null> | null>(null);
  const [msg, setMsg] = useState<string[]>([]);
  const [confirmDel, setConfirmDel] = useState<number | null>(null);
  const [targetSlot, setTargetSlot] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = () => {
    void listSlots().then(setSlots);
  };
  useEffect(refresh, []);

  const openSlot = async (slot: number) => {
    const r = await loadSave(slot);
    if (r.status === "ok") onPlay(r.record, r.notes);
    else setMsg([r.status === "corrupt" ? r.reason : "That slot is empty."]);
  };

  const startFresh = async (slot: number) => {
    const record: StoredSave = {
      saveVersion: 1,
      slot,
      updatedAt: Date.now(),
      label: `Room ${slot}`,
      state: defaultGameState(104729 + slot * 97, `Bench-${slot}`),
    };
    await writeSave(record);
    onPlay(record, []);
  };

  const placeIncoming = async (slot: number) => {
    if (!incoming) return;
    const placed: StoredSave = { ...incoming.record, slot };
    const res = await writeSave(placed);
    if (!res.ok) return setMsg([res.error ?? "Could not save imported file."]);
    clearIncoming();
    onPlay(placed, incoming.warnings);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const res = importText(await file.text());
    if (!res.ok) return setMsg(res.errors);
    setMsg([]);
    const slot = targetSlot ?? 1;
    const placed: StoredSave = { ...res.record, slot };
    const w = await writeSave(placed);
    if (!w.ok) return setMsg([w.error ?? "Could not write imported save."]);
    onPlay(placed, res.warnings);
  };

  return (
    <div className="ca-front ca-front-slots">
      <LabelPlate tone="ink" className="ca-slots-head">
        <h2>Save slots</h2>
      </LabelPlate>

      {incoming && (
        <div className="ca-notice" role="status">
          <strong>Loaded file: {incoming.record.label} · Era {incoming.record.state.era}</strong>
          <p>Pick a slot to write it into.</p>
          <button type="button" className="ca-btn ca-btn-compact" onClick={clearIncoming}>
            Cancel
          </button>
        </div>
      )}

      {msg.map((m) => (
        <p key={m} className="ca-notice is-hot" role="alert">
          {m}
        </p>
      ))}

      <div className="ca-slots-grid">
        {SLOTS.map((slot, i) => {
          const info = slots?.[i] ?? null;
          return (
            <section key={slot} className="ca-slot" aria-label={`Slot ${slot}`}>
              <div className="ca-slot-top">
                <span>Slot {slot}</span>
                {info && !info.corrupt && <span>Era {info.era}</span>}
              </div>

              {slots === null ? (
                <p className="ca-muted">Reading storage...</p>
              ) : info ? (
                info.corrupt ? (
                  <>
                    <h3>Unreadable save</h3>
                    <p className="ca-slot-err">{info.corrupt}</p>
                    <div className="ca-slot-actions">
                      <button
                        type="button"
                        className="ca-btn ca-btn-compact"
                        onClick={async () => {
                          const raw = await rawSlotText(slot);
                          if (raw) download(`coldaisle-slot${slot}-raw.json`, raw);
                        }}
                      >
                        <Download size={15} /> Raw
                      </button>
                      {confirmDel === slot ? (
                        <button
                          type="button"
                          className="ca-btn ca-btn-compact ca-btn-hot"
                          onClick={async () => {
                            await deleteSave(slot);
                            setConfirmDel(null);
                            refresh();
                          }}
                        >
                          Confirm clear
                        </button>
                      ) : (
                        <button type="button" className="ca-btn ca-btn-compact" onClick={() => setConfirmDel(slot)}>
                          <Trash2 size={15} /> Clear
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <h3>{info.label}</h3>
                    <dl className="ca-slot-meta">
                      <div>
                        <dt>Cash</dt>
                        <dd>{formatMoney(info.money)}</dd>
                      </div>
                      <div>
                        <dt>Model</dt>
                        <dd>{info.modelName}</dd>
                      </div>
                      <div>
                        <dt>Time</dt>
                        <dd>{formatDuration(info.playedS)}</dd>
                      </div>
                    </dl>
                    <div className="ca-slot-actions">
                      {incoming ? (
                        <button type="button" className="ca-btn ca-btn-primary ca-btn-compact" onClick={() => void placeIncoming(slot)}>
                          Replace
                        </button>
                      ) : (
                        <button type="button" className="ca-btn ca-btn-primary ca-btn-compact" onClick={() => void openSlot(slot)}>
                          Play
                        </button>
                      )}
                      <button
                        type="button"
                        className="ca-btn ca-btn-compact"
                        onClick={async () => {
                          const r = await loadSave(slot);
                          if (r.status === "ok") download(exportFileName(r.record), exportText(r.record));
                        }}
                      >
                        <Download size={15} /> Export
                      </button>
                      {confirmDel === slot ? (
                        <button
                          type="button"
                          className="ca-btn ca-btn-compact ca-btn-hot"
                          onClick={async () => {
                            await deleteSave(slot);
                            setConfirmDel(null);
                            refresh();
                          }}
                        >
                          Yes, delete
                        </button>
                      ) : (
                        <button type="button" className="ca-btn ca-btn-compact" onClick={() => setConfirmDel(slot)}>
                          Delete
                        </button>
                      )}
                    </div>
                  </>
                )
              ) : (
                <>
                  <h3 className="ca-muted">Empty</h3>
                  <div className="ca-slot-actions">
                    {incoming ? (
                      <button type="button" className="ca-btn ca-btn-primary ca-btn-compact" onClick={() => void placeIncoming(slot)}>
                        Place file
                      </button>
                    ) : (
                      <>
                        <button type="button" className="ca-btn ca-btn-primary ca-btn-compact" onClick={() => void startFresh(slot)}>
                          New room
                        </button>
                        <button
                          type="button"
                          className="ca-btn ca-btn-compact"
                          onClick={() => {
                            setTargetSlot(slot);
                            fileRef.current?.click();
                          }}
                        >
                          <Upload size={15} /> Import
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </section>
          );
        })}
      </div>

      <div className="ca-slot-footer">
        <button
          type="button"
          className="ca-btn"
          onClick={() => {
            setTargetSlot(1);
            fileRef.current?.click();
          }}
        >
          <Upload size={16} /> Import .zuno.json
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            void handleFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button type="button" className="ca-btn" onClick={onBack}>
          Back
        </button>
      </div>
    </div>
  );
}
