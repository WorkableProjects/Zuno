/**
 * Slide-out rack drawers: the Ten Limits breakdown and the Bench / Room inspector.
 */
import type { ReactNode } from "react";
import type { View } from "../sim/api";
import type { LimitId } from "../types";
import { LIMIT_META } from "./fixtures";
import { formatMoney, formatNum } from "./format";
import { Dial, Drawer } from "./primitives";

const ORDER: readonly LimitId[] = [
  "cooling", "power", "memory", "compute", "bandwidth", "intelligence", "storage", "data", "space", "trust",
];

export function LimitsDrawer({
  open,
  view,
  helper,
  onClose,
}: {
  open: boolean;
  view: View;
  helper: ReactNode;
  onClose: () => void;
}) {
  const n = view.settings.notation;
  return (
    <Drawer open={open} title="Ten limits" subtitle="The tightest bar holds back the whole room." onClose={onClose}>
      {helper}
      <div className="ca-limits-list">
        {ORDER.map((id) => {
          const lim = view.limits[id];
          const meta = LIMIT_META[id];
          const pct = Math.min(100, Math.round(lim.share * 100));
          const isTight = view.tightest === id;
          const isHot = meta.temp && lim.share >= 0.78;
          return (
            <div key={id} className={`ca-limit-row${isTight ? " is-tight" : ""}${isHot ? " is-hot" : ""}`}>
              <div className="ca-lr-head">
                <span className="ca-lr-name">
                  {meta.label}
                  {isTight && <em className="ca-lr-tag">Tightest</em>}
                </span>
                <span className="ca-lr-num">
                  {pct}% · {formatNum(lim.used, n)} / {formatNum(lim.cap, n)} {meta.unit}
                </span>
              </div>
              <div className="ca-bar" aria-hidden="true">
                <i style={{ transform: `scaleX(${Math.max(0.02, Math.min(1, lim.share))})` }} />
              </div>
            </div>
          );
        })}
      </div>
    </Drawer>
  );
}

export function BenchDrawer({
  open,
  view,
  onClose,
  onExpandPlot,
  onFocusHero,
  onFocusModel,
}: {
  open: boolean;
  view: View;
  onClose: () => void;
  onExpandPlot: (plotId: string) => void;
  onFocusHero: () => void;
  onFocusModel: () => void;
}) {
  const bench = view.bench;
  const nextPlot = view.layout.plots.find((p) => !p.owned && p.open);
  return (
    <Drawer open={open} title={bench?.server.name ?? "Bench"} subtitle="Hand-built tower beside the high window." onClose={onClose}>
      <div className="ca-dials">
        <Dial value={bench?.server.temperature ?? 62} max={105} label="Core temp" unit="°C" warnAt={0.78} />
        <Dial value={Math.round((bench?.fanLoad ?? 0.5) * 100)} max={100} label="Fan load" unit="%" warnAt={0.85} />
      </div>

      <div className="ca-spec-grid">
        <div>
          <small>Compute</small>
          <strong>{bench?.computeTF ?? 0} TF</strong>
        </div>
        <div>
          <small>Memory</small>
          <strong>{bench?.memoryGB ?? 0} GB</strong>
        </div>
        <div>
          <small>Draw / Supply</small>
          <strong>
            {bench?.drawW ?? 0} / {bench?.supplyW ?? 0} W
          </strong>
        </div>
        <div>
          <small>PUE</small>
          <strong>{view.rates.pue.toFixed(2)}</strong>
        </div>
      </div>

      <div className="ca-drawer-actions">
        <button type="button" className="ca-btn" onClick={onFocusHero}>
          Inspect Rig 01
        </button>
        <button type="button" className="ca-btn" onClick={onFocusModel}>
          Inspect model
        </button>
        {nextPlot && (
          <button
            type="button"
            className="ca-btn ca-btn-primary"
            onClick={() => onExpandPlot(nextPlot.id)}
          >
            Buy plot · {formatMoney(nextPlot.cost, view.settings.notation)}
          </button>
        )}
      </div>
    </Drawer>
  );
}
