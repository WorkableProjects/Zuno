import { useEffect, useRef, useState } from "react";
import { itemById } from "../data/items";
import { sfx } from "../audio/kwSfx";
import { addItem, type KwSave } from "../state/save";

/** Hearth counter stock by seals earned (GAME_DESIGN §11). */
export function stockFor(seals: number): string[] {
  const base = ["plain-knot", "sweet-snack", "salty-snack", "bitter-snack", "tonic", "verve-tonic", "panacea"];
  const s1 = ["braided-knot", "tonic-plus", "cool-salve", "dry-cloth", "calm-tea", "wake-bell", "pruning-knife", "quiet-bell"];
  const s2 = ["silver-knot", "feast", "tonic-full", "moss-pad", "kite-feather"];
  const s3 = ["wick-stub", "lucky-pebble", "dew-vial", "bell-bead"];
  return [...base, ...(seals >= 1 ? s1 : []), ...(seals >= 2 ? s2 : []), ...(seals >= 3 ? s3 : [])];
}

/** Shop (UX §4.19): price and owned count, quantity stepper, total, confirm. Can't afford = disabled with a reason. */
export function Shop({ save, onClose }: { save: KwSave; onClose: () => void }) {
  const [sel, setSel] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [, bump] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.querySelector<HTMLButtonElement>("button")?.focus(), [sel]);
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (e.code === "Escape" || e.code === "KeyX") {
        e.preventDefault();
        if (sel) setSel(null);
        else onClose();
      }
    };
    window.addEventListener("keydown", kd);
    return () => window.removeEventListener("keydown", kd);
  }, [sel, onClose]);
  const it = sel ? itemById(sel) : null;
  const total = it ? it.price * qty : 0;
  return (
    <div className="kw-overlay" role="dialog" aria-label="Shop" ref={ref}>
      <div className="kw-panel is-primary kw-journal">
        <h2>Hearth counter · {save.coins} coins</h2>
        {!it ? (
          <ul className="kw-list">
            {stockFor(save.seals).map((id) => {
              const x = itemById(id)!;
              return (
                <li key={id}>
                  <button className="kw-btn" onClick={() => { setSel(id); setQty(1); }} aria-disabled={x.price > save.coins}>
                    <b>{x.name}</b> · {x.price} coins · owned {save.bag[id] ?? 0} <small className="kw-muted">{x.text}</small>
                  </button>
                </li>
              );
            })}
            <li><button className="kw-btn" onClick={onClose}>Done</button></li>
          </ul>
        ) : (
          <div className="kw-stack">
            <p><b>{it.name}</b>: {it.text}</p>
            <div className="kw-row" role="group" aria-label="Quantity">
              <button className="kw-btn" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="One fewer">−</button>
              <span aria-live="polite">×{qty}</span>
              <button className="kw-btn" onClick={() => setQty((q) => Math.min(99, q + 1))} aria-label="One more">+</button>
              <span>Total {total} coins</span>
            </div>
            {total > save.coins && <p className="kw-err">Not enough coins ({save.coins}).</p>}
            <div className="kw-row">
              <button className="kw-btn is-primary" disabled={total > save.coins} onClick={() => { save.coins -= total; addItem(save, it.id, qty); sfx("item", save); setSel(null); bump((x) => x + 1); }}>Buy</button>
              <button className="kw-btn" onClick={() => setSel(null)}>Back</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
