/** The control sheets: ten situations down the side, and what every button does in each of them. */
import { useEffect, useRef, useState } from "react";
import { SHEETS, type Key, type Row, type SheetId } from "../sim/control/scheme";
import { usePad } from "../plays/usePad";
import { RowText } from "./Glyph";

/** Where on the drawing each button is, and on which side its words go. */
const SPOT: Record<string, [number, number]> = {
  l2: [128, 42], l1: [128, 66], r2: [472, 42], r1: [472, 66], touch: [300, 108], up: [122, 133], left: [100, 155], right: [144, 155], down: [122, 177], triangle: [478, 122], square: [444, 155], circle: [512, 155], cross: [478, 188],
  ls: [212, 226], l3: [212, 226], rs: [388, 226], r3: [388, 226],
};
const base = (k: Key) => (k.startsWith("ls") ? "ls" : k.startsWith("rs") ? "rs" : k);
const left = (r: Row) => (r.keys[0] === "l2" && r.keys[1] === "rs-up") || SPOT[base(r.keys[r.keys.length > 1 && r.note !== "double" ? r.keys.length - 1 : 0])][0] <= 300;

function Drawing({ lit }: { lit: Set<string> }) {
  const on = (k: string) => (lit.has(k) ? "cs-b is-on" : "cs-b");
  return (
    <svg className="cs-pad" viewBox="0 0 600 340" aria-hidden="true">
      <path className={on("l2")} d="M92 54c0-26 14-40 38-40s38 12 40 36l-2 8H92z" /><path className={on("r2")} d="M508 54c0-26-14-40-38-40s-38 12-40 36l2 8h76z" />
      <path className={on("l1")} d="M84 82c2-14 8-20 20-20h52c10 0 14 6 14 16z" /><path className={on("r1")} d="M516 82c-2-14-8-20-20-20h-52c-10 0-14 6-14 16z" />
      <path className="cs-shell" d="M88 84c22-14 52-12 88-10h248c36-2 66-4 88 10 26 18 50 98 56 166 4 44-8 76-32 76-22 0-36-22-54-46-14-20-24-30-44-30H162c-20 0-30 10-44 30-18 24-32 46-54 46-24 0-36-32-32-76 6-68 30-148 56-166z" />
      <path className="cs-dark" d="M182 184h236c8 34 34 40 62 60-18 4-24 6-42 6H162c-18 0-24-2-42-6 28-20 54-26 62-60z" />
      <path className={on("touch")} d="M194 78h212c6 0 8 4 7 10l-14 74c-2 8-6 12-14 12H215c-8 0-12-4-14-12l-14-74c-1-6 1-10 7-10z" />
      {([["up", "M113 121h18v15l-9 8-9-8z"], ["down", "M113 189h18v-15l-9-8-9 8z"], ["left", "M88 146v18h15l8-9-8-9z"], ["right", "M156 146v18h-15l-8-9 8-9z"]] as const).map(([k, d]) => <path key={k} className={on(k)} d={d} />)}
      {(["triangle", "square", "circle", "cross"] as const).map((k) => <circle key={k} className={on(k)} data-k={k} cx={SPOT[k][0]} cy={SPOT[k][1]} r="16" />)}
      <path className="cs-mark" d="M478 113l9 15h-18zM437 148h14v14h-14zM512 147a8 8 0 1 0 .1 0zM472 182l12 12M484 182l-12 12" />
      {(["ls", "rs"] as const).map((k) => <g key={k}><circle className="cs-well" cx={SPOT[k][0]} cy={SPOT[k][1]} r="36" /><circle className={lit.has(k) || lit.has(k === "ls" ? "l3" : "r3") ? "cs-b is-on" : "cs-b is-stick"} cx={SPOT[k][0]} cy={SPOT[k][1]} r="23" /></g>)}
    </svg>
  );
}

export function ControlSheets({ at, onClose }: { at?: SheetId; onClose: () => void }) {
  const [id, setId] = useState<SheetId>(at ?? "ballcarrier");
  const list = useRef<HTMLDivElement>(null);
  const sheet = SHEETS.find((s) => s.id === id)!;
  const step = (by: number) => {
    const n = (SHEETS.findIndex((s) => s.id === id) + by + SHEETS.length) % SHEETS.length;
    setId(SHEETS[n].id);
    list.current?.querySelectorAll<HTMLButtonElement>("button")[n]?.focus();
  };
  usePad((k) => { if (k === "up" || k === "lb") step(-1); else if (k === "down" || k === "rb") step(1); else if (k === "b" || k === "start") onClose(); });
  useEffect(() => {
    list.current?.querySelector<HTMLButtonElement>("[aria-selected=true]")?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const lit = new Set(sheet.rows.flatMap((r) => r.keys.map(base)));
  return (
    <div className="cs" role="dialog" aria-modal="true" aria-label="PlayStation 5 controls" data-nav-scope="">
      <div className="cs-list" role="tablist" aria-label="Situations" aria-orientation="vertical" ref={list} onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); step(e.key === "ArrowDown" ? 1 : -1); } }}>
        {SHEETS.map((s) => <button key={s.id} type="button" role="tab" aria-selected={s.id === id} tabIndex={s.id === id ? 0 : -1} onClick={() => setId(s.id)}>{s.name}</button>)}
      </div>
      <div className="cs-sheet" role="tabpanel" aria-label={sheet.name}>
        <ul className="cs-side">{sheet.rows.filter(left).map((r) => <li key={r.text + r.keys.join()}><RowText row={r} /></li>)}</ul>
        <Drawing lit={lit} />
        <ul className="cs-side is-right">{sheet.rows.filter((r) => !left(r)).map((r) => <li key={r.text + r.keys.join()}><RowText row={r} /></li>)}</ul>
      </div>
      <button type="button" className="cs-back" onClick={onClose}>Back</button>
    </div>
  );
}
