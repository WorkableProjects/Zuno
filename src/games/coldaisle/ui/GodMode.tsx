/**
 * Cold Aisle 0.2 God Mode drawer for QA testing and bug hunting.
 * Dispatches every action through the simulation bus (never mutates state directly).
 * Aesthetic matches Cold Aisle's enamelled paper / ink / copper equipment plates.
 */
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Cpu, FastForward, Music, ShieldAlert, Wrench, Zap } from "lucide-react";
import type { Action, ActionResult, SimClient, View } from "../sim/api";
import { checkInvariants, type InvariantViolation } from "../sim/invariants";
import { MUSIC_TRACKS, type MusicTrackMeta } from "../audio/plan";
import type { EraId } from "../types";
import { formatDuration, formatMoney, formatNum } from "./format";
import { Drawer } from "./primitives";

const SPEEDS = [1, 5, 25, 100] as const;
const ERAS: readonly EraId[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export function GodModeDrawer({
  open,
  view,
  client,
  musicTrack,
  onMusicTrack,
  onAction,
  onClose,
}: {
  open: boolean;
  view: View;
  client: SimClient | null;
  musicTrack: MusicTrackMeta["id"] | "off";
  onMusicTrack: (track: MusicTrackMeta["id"] | "off") => void;
  onAction: (action: Action) => Promise<ActionResult>;
  onClose: () => void;
}) {
  const [audit, setAudit] = useState<{ checkedAt: number; violations: InvariantViolation[] } | null>(null);
  const [busy, setBusy] = useState(false);

  const speed = view.godMode?.speed ?? 1;
  const notation = view.settings.notation;

  const run = async (action: Action) => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction(action);
    } finally {
      setBusy(false);
    }
  };

  const runAudit = async () => {
    if (!client) return;
    const snap = await client.snapshot();
    setAudit({ checkedAt: snap.clock.tick, violations: checkInvariants(snap) });
  };

  return (
    <Drawer
      open={open}
      title="God mode"
      subtitle="QA progression accelerator · Cold Aisle 0.2"
      onClose={onClose}
    >
      <div className="ca-god">
        <div className="ca-god-status">
          <div>
            <small>Era / Played</small>
            <strong>Era {view.era} · {formatDuration(view.playedS)}</strong>
          </div>
          <div>
            <small>Cash / RP</small>
            <strong>{formatMoney(view.money, notation)} · {formatNum(view.researchPoints, notation)} RP</strong>
          </div>
          <div>
            <small>Shipping / Room</small>
            <strong>{view.shippingQueueCount ?? 0} queued · {view.roomObjectCount ?? 0} objs</strong>
          </div>
        </div>

        <section className="ca-god-section" aria-label="Simulation speed">
          <h3 className="ca-god-head"><FastForward size={14} aria-hidden="true" /> Simulation speed</h3>
          <div className="ca-god-row">
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                className={`ca-btn ca-btn-compact${speed === s ? " ca-btn-primary" : ""}`}
                aria-pressed={speed === s}
                disabled={busy}
                onClick={() => void run({ type: "godSetSpeed", speed: s })}
              >
                {s}x
              </button>
            ))}
          </div>
        </section>

        <section className="ca-god-section" aria-label="Time warp">
          <h3 className="ca-god-head"><Clock size={14} aria-hidden="true" /> Skip time</h3>
          <div className="ca-god-row">
            <button type="button" className="ca-btn ca-btn-compact" disabled={busy} onClick={() => void run({ type: "godAdvanceTime", seconds: 60 })}>+1m</button>
            <button type="button" className="ca-btn ca-btn-compact" disabled={busy} onClick={() => void run({ type: "godAdvanceTime", seconds: 600 })}>+10m</button>
            <button type="button" className="ca-btn ca-btn-compact" disabled={busy} onClick={() => void run({ type: "godAdvanceTime", seconds: 3600 })}>+1h</button>
          </div>
        </section>

        <section className="ca-god-section" aria-label="Resources">
          <h3 className="ca-god-head"><Zap size={14} aria-hidden="true" /> Grant resources</h3>
          <div className="ca-god-row">
            <button type="button" className="ca-btn ca-btn-compact" disabled={busy} onClick={() => void run({ type: "godGrantMoney", amount: 1_000 })}>+$1K</button>
            <button type="button" className="ca-btn ca-btn-compact" disabled={busy} onClick={() => void run({ type: "godGrantMoney", amount: 100_000 })}>+$100K</button>
            <button type="button" className="ca-btn ca-btn-compact" disabled={busy} onClick={() => void run({ type: "godGrantMoney", amount: 10_000_000 })}>+$10M</button>
            <button type="button" className="ca-btn ca-btn-compact" disabled={busy} onClick={() => void run({ type: "godGrantResearch", amount: 100 })}>+100 RP</button>
            <button type="button" className="ca-btn ca-btn-compact" disabled={busy} onClick={() => void run({ type: "godGrantResearch", amount: 10_000 })}>+10K RP</button>
          </div>
        </section>

        <section className="ca-god-section" aria-label="Era jump">
          <h3 className="ca-god-head"><Cpu size={14} aria-hidden="true" /> Jump to era</h3>
          <div className="ca-god-eras">
            {ERAS.map((era) => (
              <button
                key={era}
                type="button"
                className={`ca-btn ca-btn-compact${view.era === era ? " ca-btn-primary" : ""}`}
                aria-pressed={view.era === era}
                disabled={busy}
                onClick={() => void run({ type: "godSetEra", era })}
              >
                {era}
              </button>
            ))}
          </div>
        </section>

        <section className="ca-god-section" aria-label="Quick actions">
          <h3 className="ca-god-head"><Wrench size={14} aria-hidden="true" /> Bench, crates & model</h3>
          <div className="ca-god-grid">
            <button type="button" className="ca-btn ca-btn-compact" disabled={busy} onClick={() => void run({ type: "godFillBench" })}>Auto-build bench</button>
            <button type="button" className="ca-btn ca-btn-compact" disabled={busy} onClick={() => void run({ type: "godUnpackAll" })}>Unpack all ({view.crates.length})</button>
            <button type="button" className="ca-btn ca-btn-compact" disabled={busy || !view.training} onClick={() => void run({ type: "godCompleteTraining" })}>Finish training</button>
            <button type="button" className="ca-btn ca-btn-compact" disabled={busy} onClick={() => void run({ type: "godRepairAll" })}>Repair & cool all</button>
            <button type="button" className="ca-btn ca-btn-compact" disabled={busy} onClick={() => void run({ type: "deploy" })}>Deploy model</button>
            <button
              type="button"
              className="ca-btn ca-btn-compact"
              disabled={busy}
              onClick={() =>
                void run({
                  type: "queueShipping",
                  tier: "express",
                  sku: "test-rack-24u",
                  qty: 1,
                  weightKg: 55.8,
                  boxType: "pallet",
                  isPreBuilt: true,
                })
              }
            >
              Test express shipment
            </button>
          </div>
        </section>

        <section className="ca-god-section" aria-label="Gameplay music">
          <h3 className="ca-god-head"><Music size={14} aria-hidden="true" /> In-game music</h3>
          <div className="ca-god-row">
            <button
              type="button"
              className={`ca-btn ca-btn-compact${musicTrack === "midnight_meridian" ? " ca-btn-primary" : ""}`}
              aria-pressed={musicTrack === "midnight_meridian"}
              onClick={() => onMusicTrack("midnight_meridian")}
            >
              Midnight Meridian (-13 dB trim)
            </button>
            <button
              type="button"
              className={`ca-btn ca-btn-compact${musicTrack === "bubbles" ? " ca-btn-primary" : ""}`}
              aria-pressed={musicTrack === "bubbles"}
              onClick={() => onMusicTrack("bubbles")}
            >
              Bubbles
            </button>
            <button
              type="button"
              className={`ca-btn ca-btn-compact${musicTrack === "off" ? " ca-btn-primary" : ""}`}
              aria-pressed={musicTrack === "off"}
              onClick={() => onMusicTrack("off")}
            >
              Off
            </button>
          </div>
          <p className="ca-god-note">
            {MUSIC_TRACKS.map((t) => `${t.id}: ${t.integratedLufs} LUFS, peak ${t.truePeakDbfs} dBFS, trim ${t.gainTrim}`).join(" · ")}
          </p>
        </section>

        <section className="ca-god-section" aria-label="Invariant check">
          <h3 className="ca-god-head"><ShieldAlert size={14} aria-hidden="true" /> State invariants</h3>
          <div className="ca-god-row">
            <button type="button" className="ca-btn ca-btn-compact ca-btn-primary" onClick={() => void runAudit()}>
              Run check
            </button>
          </div>
          {audit && (
            <div className={`ca-god-audit${audit.violations.length ? " is-fail" : " is-ok"}`} role="status">
              {audit.violations.length === 0 ? (
                <span><CheckCircle2 size={14} aria-hidden="true" /> 0 violations at tick {audit.checkedAt}</span>
              ) : (
                <>
                  <strong><AlertTriangle size={14} aria-hidden="true" /> {audit.violations.length} violation(s) at tick {audit.checkedAt}</strong>
                  <ul>
                    {audit.violations.slice(0, 8).map((v, i) => (
                      <li key={i}><code>{v.code}</code> {v.message}</li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </section>
      </div>
    </Drawer>
  );
}
