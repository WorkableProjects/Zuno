/**
 * Single top HUD line (cash, tokens/s, tightest limit button opening the ten limits drawer),
 * plus the title plate target and save indicator.
 */
import { AlertTriangle, Cpu, Gauge, Monitor, Save, SlidersHorizontal, Zap } from "lucide-react";
import type { View } from "../sim/api";
import type { SaveStatus } from "../persist/useAutosave";
import { LIMIT_META } from "./fixtures";
import { formatMoney, formatNum } from "./format";
import { LabelPlate, Meter } from "./primitives";

export function Hud({
  view,
  saveStatus,
  onOpenLimits,
  onOpenComputer, onOpenRoom,
  onOpenGod,
  onSave,
  onExit,
  arriving = false,
}: {
  view: View;
  saveStatus: SaveStatus;
  onOpenLimits: () => void;
  onOpenRoom: () => void;
  onOpenComputer: () => void;
  onOpenGod?: () => void;
  onSave: () => void;
  onExit: () => void;
  arriving?: boolean;
}) {
  const tight = view.limits[view.tightest];
  const meta = LIMIT_META[view.tightest];
  const hot = view.tightest === "cooling" && tight.share >= 0.78;
  const pct = Math.round(tight.share * 100);
  const notation = view.settings.notation;

  return (
    <header className="ca-hud" aria-label="Machine room status">
      <div className={`ca-hud-brand${arriving ? " is-arriving" : ""}`}>
        <LabelPlate tone="ink" className="ca-brand-plate">
          <span className="ca-brand-name">Cold Aisle</span>
          <span className="ca-brand-era">Era {view.era}</span>
        </LabelPlate>
      </div>

      <div className="ca-hud-meters">
        <Meter label="Cash" value={formatMoney(view.money, notation)} tone="copper" />
        <Meter label="Tokens / s" value={formatNum(view.rates.tokensPerS, notation)} tone="ink" />
        <button
          type="button"
          className={`ca-limit-chip${hot ? " is-hot" : ""}`}
          data-coach="limits"
          key={view.tightest}
          onClick={onOpenLimits}
          aria-label={`Tightest limit: ${meta.label} ${tight.cap <= 0 ? "with none yet" : `at ${pct} percent`}. Open all ten limits.`}
        >
          {hot ? <AlertTriangle size={16} strokeWidth={2} aria-hidden="true" /> : <Gauge size={16} strokeWidth={2} aria-hidden="true" />}
          <span className="ca-lc-text">
            <small>Tightest limit</small>
            <strong>
              {meta.label} · {tight.cap <= 0 ? "none yet" : `${pct}%`}
            </strong>
          </span>
        </button>
      </div>

      <div className="ca-hud-actions">
        <button type="button" className="ca-btn ca-btn-compact" data-coach="computer" onClick={onOpenComputer} aria-label="Open the computer">
          <Monitor size={16} strokeWidth={2} aria-hidden="true" />
          <span className="ca-hide-sm">Computer</span>
        </button>
        <button type="button" className="ca-btn ca-btn-compact" data-coach="bench" onClick={onOpenRoom} aria-label="Open the bench">
          <Cpu size={16} strokeWidth={2} aria-hidden="true" />
          <span className="ca-hide-sm">Bench</span>
        </button>
        {onOpenGod && (
          <button
            type="button"
            className={`ca-btn ca-btn-compact ca-god-btn${(view.godMode?.speed ?? 1) > 1 ? " is-fast" : ""}`}
            onClick={onOpenGod}
            aria-label="Open God mode"
            title="God mode (G)"
          >
            <Zap size={16} strokeWidth={2} aria-hidden="true" />
            <span className="ca-hide-sm">{(view.godMode?.speed ?? 1) > 1 ? `${view.godMode!.speed}x` : "God"}</span>
          </button>
        )}
        <button
          type="button"
          className="ca-btn ca-btn-compact"
          onClick={onSave}
          aria-label={`Save status: ${saveStatus.kind}`}
          title={saveStatus.error ?? `Save: ${saveStatus.kind}`}
        >
          <Save size={16} strokeWidth={2} aria-hidden="true" />
          <span className="ca-hide-sm">{saveStatus.kind === "saving" ? "Saving" : saveStatus.kind === "error" ? "Error" : "Saved"}</span>
        </button>
        <button type="button" className="ca-btn ca-btn-compact" onClick={onExit} aria-label="Return to title">
          <SlidersHorizontal size={16} strokeWidth={2} aria-hidden="true" />
          <span className="ca-hide-sm">Menu</span>
        </button>
      </div>
    </header>
  );
}
