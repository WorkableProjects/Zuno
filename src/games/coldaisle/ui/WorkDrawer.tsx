import { useRef, type CSSProperties, type ReactNode } from "react";
import type { Action, View } from "../sim/api";
import type { SlotKind } from "../types";
import { PART_BY_ID } from "../data";
import { formatMoney, formatNum } from "./format";
import { benchProblem, formatBytes, partName } from "./guide";
import { Machines } from "./programs";
import { Drawer } from "./primitives";

export type DrawerTab = "bench" | "machines";
const TABS: readonly { id: DrawerTab; name: string }[] = [{ id: "bench", name: "Bench" }, { id: "machines", name: "Machines" }];
const SLOTS: readonly { slot: SlotKind; name: string; optional?: boolean }[] = [
  { slot: "chassis", name: "Chassis" }, { slot: "board", name: "Motherboard" }, { slot: "processor", name: "Processor" }, { slot: "cooler", name: "Cooler" },
  { slot: "memory", name: "Memory" }, { slot: "drive", name: "Drive" }, { slot: "psu", name: "Power supply" }, { slot: "cable", name: "Cable kit" },
  { slot: "network", name: "Network card", optional: true }, { slot: "accelerator", name: "Compute card", optional: true },
];
const RUNS = ["boardPower", "cpuPower", "acceleratorPower", "drivePower", "driveData", "frontPanel", "network"] as const;

type Props = { view: View; onAction: (action: Action) => void };

export function WorkDrawer({ open, view, tab, helper, onTab, onComputer, onClose, onAction }: Props & {
  open: boolean;
  tab: DrawerTab;
  helper: ReactNode;
  onTab: (tab: DrawerTab) => void;
  onComputer: () => void;
  onClose: () => void;
}) {
  return <Drawer open={open} title="Work" onClose={onClose}>
    {helper}
    <WorkTabs tab={tab} onTab={onTab} onComputer={onComputer} />
    <div key={tab} className="ca-work-page">
      {tab === "bench" && <Bench view={view} onAction={onAction} />}
      {tab === "machines" && <Machines view={view} onAction={onAction} byHand />}
    </div>
  </Drawer>;
}

export function WorkTabs({ tab, onTab, onComputer }: { tab: DrawerTab; onTab: (tab: DrawerTab) => void; onComputer: () => void }) {
  return <nav className="ca-work-tabs" aria-label="Work station" style={{ "--ca-at": TABS.findIndex((t) => t.id === tab) } as CSSProperties}>
      <i className="ca-tab-marker" aria-hidden="true" />
      {TABS.map((t) => <button key={t.id} type="button" className="ca-btn ca-btn-compact ca-tab" data-coach={`tab-${t.id}`} aria-pressed={tab === t.id} onClick={() => onTab(t.id)}>{t.name}</button>)}
      <button type="button" className="ca-btn ca-btn-compact" onClick={onComputer}>Computer</button>
    </nav>;
}

/** The bench as a list, for a device that cannot show the room. Everybody else has BenchDesk. */
function Bench({ view, onAction }: Props) {
  const pasteFrom = useRef<{ x: number; at: number } | null>(null);
  const bench = view.bench, server = bench?.server;
  const money = (n: number) => formatMoney(n, view.settings.notation);
  const paste = (quality: number) => server && onAction({ type: "paste", serverUid: server.uid, quality });
  const cabled = !!server && RUNS.filter((r) => (r !== "acceleratorPower" || server.slots.accelerator.some(Boolean)) && (r !== "network" || server.slots.network)).every((r) => server.cables[r].plugged);
  return <section className="ca-work-section" aria-label="Bench">
    <div className="ca-work-chips">
      {view.servers.map((s) => <button key={s.uid} type="button" className={`ca-btn ca-btn-compact${s.uid === server?.uid ? " is-selected" : ""}`} aria-pressed={s.uid === server?.uid} onClick={() => onAction({ type: "selectServer", uid: s.uid })}>{s.name}{s.powered ? " (on)" : ""}</button>)}
      <button type="button" className="ca-btn ca-btn-compact" onClick={() => onAction({ type: "newServer" })}>New server</button>
    </div>
    {!server || !bench ? <p className="ca-work-note">The bench is empty. Start a server, then buy its parts.</p> : <>
      <p className="ca-work-note" role="status">{server.powered
        ? `Running: ${formatNum(bench.computeTF)} TF, ${bench.memoryGB > 0 ? `${formatBytes(bench.memoryGB)} of memory, ` : ""}${Math.round(server.temperature)} °C.`
        : bench.problems.length ? `${benchProblem(view)}.` : "Everything is in place. Power it on."}</p>
      {!server.powered && !server.closed && <div className="ca-slots">
        {SLOTS.map(({ slot, name, optional }) => {
          const held = server.slots[slot], many = Array.isArray(held), list = many ? held : [held];
          const full = list.length > 0 && list.every(Boolean), some = list.some(Boolean);
          const mine = view.inventory.filter((i) => PART_BY_ID.get(i.partId)?.slot === slot);
          return <div className={`ca-slot${some ? " is-full" : ""}`} key={slot}>
            <strong>{name}{optional ? " (extra)" : ""}</strong>
            {list.map((item, index) => item && <div className="ca-slot-row" key={item.uid}>
              <span>{partName(item.partId)}</span>
              <button type="button" className="ca-btn ca-btn-compact" onClick={() => onAction({ type: "removePart", serverUid: server.uid, slot, index })}>Take out</button>
            </div>)}
            {!full && mine.map((item) => <div className="ca-slot-row" key={item.uid}>
              <span>{partName(item.partId)}</span>
              <button type="button" className="ca-btn ca-btn-compact ca-btn-primary" data-coach={`fit-${slot}`} onClick={() => onAction({ type: "fitPart", serverUid: server.uid, partUid: item.uid })}>Fit</button>
            </div>)}
            {!some && mine.length === 0 && view.parts.filter((p) => p.unlocked && PART_BY_ID.get(p.partId)?.slot === slot).map((p) => <div className="ca-slot-row" key={p.partId}>
              <span>{partName(p.partId)}<small>{partFacts(p.partId)}</small></span>
              <button type="button" className="ca-btn ca-btn-compact" disabled={!p.affordable} aria-label={`Buy ${partName(p.partId)} for ${money(p.cost)}`} onClick={() => onAction({ type: "buyPart", partId: p.partId })}>{money(p.cost)}</button>
            </div>)}
          </div>;
        })}
      </div>}
      <div className="ca-work-actions">
        {!server.powered && !server.closed && <>
          {server.slots.cooler && <button type="button" className="ca-btn ca-paste-groove" style={{ "--ca-spread": server.paste ?? 0 } as CSSProperties}
            onPointerDown={(e) => { pasteFrom.current = { x: e.clientX, at: performance.now() }; e.currentTarget.setPointerCapture(e.pointerId); }}
            onPointerUp={(e) => {
              const from = pasteFrom.current;
              pasteFrom.current = null;
              if (!from) return;
              const travel = Math.abs(e.clientX - from.x), seconds = (performance.now() - from.at) / 1000;
              paste(Math.max(0.3, Math.min(1, (travel / 150) * Math.max(0, 1 - Math.abs(seconds - 0.55)))));
            }}
            onPointerMove={(e) => { if (pasteFrom.current) e.currentTarget.style.setProperty("--ca-spread", String(Math.min(1, Math.abs(e.clientX - pasteFrom.current.x) / 150))); }}
            onPointerCancel={() => { pasteFrom.current = null; }}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); paste(0.7); } }}
          >{server.paste === null ? "Drag across to spread the paste" : `Paste ${Math.round(server.paste * 100)}%. Drag to do it again`}</button>}
          {server.slots.cable && <button type="button" className="ca-btn" disabled={cabled} onClick={() => { for (const run of RUNS) onAction({ type: "cable", serverUid: server.uid, run, plugged: true, route: "tidy" }); }}>{cabled ? "Cables connected" : "Connect the cables"}</button>}
        </>}
        {!server.powered && <button type="button" className="ca-btn" data-coach="case" onClick={() => onAction({ type: "closeCase", serverUid: server.uid, closed: !server.closed })}>{server.closed ? "Open the case" : "Close the case"}</button>}
        {!server.powered && server.closed && !server.systemInstalled && <button type="button" className="ca-btn" onClick={() => onAction({ type: "installSystem", serverUid: server.uid })}>Install the system</button>}
        <button type="button" data-coach="power" className={`ca-btn${server.powered ? "" : " ca-btn-primary"}`} onClick={() => onAction({ type: "power", serverUid: server.uid, on: !server.powered })}>{server.powered ? "Power off" : "Power on"}</button>
      </div>
    </>}
  </section>;
}

/** The one or two facts that decide a part. */
export function partFacts(id: string): string {
  const p = PART_BY_ID.get(id);
  switch (p?.slot) {
    case "board": return `Socket ${p.socket}, memory gen ${p.memoryGen}`;
    case "processor": return `Socket ${p.socket}, ${formatNum(p.compute)} TF`;
    case "memory": return `Gen ${p.memoryGen}`;
    case "accelerator": return `${formatNum(p.compute)} TF, ${formatBytes(p.memoryGB)}`;
    case "drive": return formatBytes(p.storageTB * 1000);
    case "psu": return `${formatNum(p.capacityW)} W`;
    case "cooler": return `Removes ${formatNum(p.coolingW)} W`;
    case "chassis": return `${p.driveBays} drives, ${p.acceleratorBays} cards`;
    default: return "";
  }
}

