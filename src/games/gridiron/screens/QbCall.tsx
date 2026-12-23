/** What you tell your quarterback before the snap: his legs, his pump fake, and how much of himself to risk. */
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { shortName } from "../gmPlayers";
import type { Player } from "../gmTypes";
import type { QbOrders } from "../sim/brain/pocket";
import "./qb.css";

const RUN = [["stay", "Stay home", "Throws it or throws it away. Runs only for his life."], ["", "His call", "Leaves when the pocket breaks down or a lane opens."], ["go", "Take off", "Runs as soon as he sees room."]] as const;
const PUMP = [["", "His call", "Shows it now and then, when he has time and somebody is sitting on the route."], ["yes", "Pump it", "Shows the first read once before he throws. Needs protection."]] as const;
const SLIDE = [["early", "Get down", "Slides before anyone is near him, even short of the marker."], ["", "His call", "Slides once he has what he can get safely."], ["fight", "Every yard", "No sliding. More yards, more hits, more fumbles."]] as const;

/** The orders in a few words, for the button. */
export function ordersText(o: QbOrders): string {
  const out = [o.run === "stay" ? "Stay home" : o.run === "go" ? "Take off" : "", o.pump ? "Pump it" : "", o.slide === "early" ? "Get down" : o.slide === "fight" ? "Every yard" : ""].filter(Boolean);
  return out.join(", ") || "His call";
}

function Row<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: ReadonlyArray<readonly [T, string, string]>; onChange: (v: T) => void }) {
  const at = Math.max(0, options.findIndex(([v]) => v === value));
  return (
    <fieldset className="qb-row">
      <legend>{label}</legend>
      <div role="radiogroup" aria-label={label}>
        {options.map(([v, name], i) => (
          <button key={v} type="button" role="radio" aria-checked={i === at} tabIndex={i === at ? 0 : -1} onClick={() => onChange(v)} onKeyDown={(e) => {
            const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
            if (!by) return;
            e.preventDefault();
            e.stopPropagation();
            const to = (at + by + options.length) % options.length;
            onChange(options[to][0]);
            (e.currentTarget.parentElement?.children[to] as HTMLElement | undefined)?.focus();
          }}>{name}</button>
        ))}
      </div>
      <p>{options[at][2]}</p>
    </fieldset>
  );
}

/** The three orders on their own, shared with the play editor. */
export function QbOrdersForm({ orders, onOrders }: { orders: QbOrders; onOrders: (o: QbOrders) => void }) {
  const put = (p: Partial<QbOrders>) => {
    const next: QbOrders = { ...orders, ...p };
    for (const k of Object.keys(next) as Array<keyof QbOrders>) if (!next[k]) delete next[k];
    onOrders(next);
  };
  return (
    <>
      <Row label="Legs" value={orders.run ?? ""} options={RUN} onChange={(v) => put({ run: v || undefined })} />
      <Row label="Pump fake" value={orders.pump ? "yes" : ""} options={PUMP} onChange={(v) => put({ pump: v === "yes" || undefined })} />
      <Row label="When he runs" value={orders.slide ?? ""} options={SLIDE} onChange={(v) => put({ slide: v || undefined })} />
    </>
  );
}

export function QbCall({ player, orders, onOrders }: { player: Player | undefined; orders: QbOrders; onOrders: (o: QbOrders) => void }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      setOpen(false);
      root.current?.querySelector("button")?.focus();
    };
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc, true);
    return () => { window.removeEventListener("pointerdown", away); window.removeEventListener("keydown", esc, true); };
  }, [open]);
  const set = Object.keys(orders).length > 0;
  return (
    <div className="qb-call" ref={root}>
      <button type="button" className={`btn btn-quiet${set ? " is-on" : ""}`} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span>Quarterback</span><strong>{ordersText(orders)}</strong><ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <div id={id} className="qb-pop" role="group" aria-label="Orders for the quarterback">
          {player && <header><b>{player.num}</b><span><strong>{shortName(player)}</strong><small>Speed {player.attrs.spd}, awareness {player.attrs.awr}, agility {player.attrs.agi}</small></span></header>}
          <QbOrdersForm orders={orders} onOrders={onOrders} />
          <footer><span>Holds for every snap until you change it.</span><button type="button" className="btn btn-quiet" disabled={!set} onClick={() => onOrders({})}>Clear</button></footer>
        </div>
      )}
    </div>
  );
}
