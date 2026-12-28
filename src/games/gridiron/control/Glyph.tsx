/** The marks on the controller in his hands, drawn small: what to press, wherever the game says so. */
import { createContext, useContext } from "react";
import type { PadKind } from "../sim/control/pad";
import type { Key, Row } from "../sim/control/scheme";
import type { Pick } from "../sim/control/menus";
import { usePadKind } from "./playPad";
import "./control.css";

const FACE: Partial<Record<string, { name: string; d: string }>> = {
  cross: { name: "Cross", d: "M7.5 7.500l9 9M16.5 7.500l-9 9" }, circle: { name: "Circle", d: "M12 6.700a5.3 5.3 0 1 0 0 10.6 5.3 5.3 0 0 0 0-10.600z" },
  square: { name: "Square", d: "M7.4 7.400h9.200v9.200H7.400z" }, triangle: { name: "Triangle", d: "M12 6.300l5.7 9.900H6.300z" },
};
const WORD: Record<string, [string, string]> = {
  l1: ["L1", "L1"], r1: ["R1", "R1"], l2: ["L2", "L2"], r2: ["R2", "R2"], l3: ["L3", "Left stick press"], r3: ["R3", "Right stick press"], touch: ["Pad", "Touchpad"], options: ["Opt", "Options"], create: ["Crt", "Create"], ps: ["PS", "PS button"],
  ls: ["LS", "Left stick"], rs: ["RS", "Right stick"], "ls-lr": ["LS", "Left stick left or right"], "ls-down": ["LS", "Left stick down"], "rs-up": ["RS", "Right stick up"], "rs-down": ["RS", "Right stick down"], "rs-lr": ["RS", "Right stick left or right"], "rs-roll": ["RS", "Right stick rolled round"], "rs-high": ["RS", "Right stick up and to a side"], "rs-low": ["RS", "Right stick down and to a side"],
  up: ["▲", "Up"], down: ["▼", "Down"], left: ["◀", "Left"], right: ["▶", "Right"], rup: ["RS", "Right stick up"], rdown: ["RS", "Right stick down"], rleft: ["RS", "Right stick left"], rright: ["RS", "Right stick right"],
};
const TIP: Record<string, string> = { "ls-lr": "M1 12l3-3v6zM23 12l-3-3v6z", "rs-lr": "M1 12l3-3v6zM23 12l-3-3v6z", "rs-up": "M12 0l3 3.400H9z", rup: "M12 0l3 3.400H9z", "rs-down": "M12 24l3-3.400H9z", rdown: "M12 24l3-3.400H9z", "ls-down": "M12 24l3-3.400H9z", rleft: "M0 12l3.4-3v6z", rright: "M24 12l-3.4-3v6z", "rs-high": "M3.5 3.500l4 .6-3.4 3.400zM20.5 3.500l-4 .6 3.4 3.400z", "rs-low": "M3.5 20.500l4-.6-3.4-3.400zM20.5 20.500l-4-.6 3.4-3.400z", "rs-roll": "M4 16.500a9.6 9.6 0 0 0 16 0l1.8 1-.6-3.8-3.4 1.5 1.1.6a7.8 7.8 0 0 1-13.6 0z" };

/** Set where the buttons of one kind of controller are shown, whichever he holds. */
export const PadFor = createContext<PadKind | null>(null);
const LETTER: Partial<Record<string, string>> = { cross: "A", circle: "B", square: "X", triangle: "Y" };
const XBOX: Record<string, [string, string]> = { l1: ["LB", "Left bumper"], r1: ["RB", "Right bumper"], l2: ["LT", "Left trigger"], r2: ["RT", "Right trigger"], touch: ["View", "View"], create: ["View", "View"], options: ["Menu", "Menu"], l3: ["LS", "Left stick press"], r3: ["RS", "Right stick press"] };
/** What the same thing is on a keyboard. */
const TYPED: Record<string, string> = { cross: "K", circle: "L", square: "J", triangle: "I", l1: "U", r1: "O", l2: "H", r2: "Shift", r3: "P", touch: "T", options: "Esc", ls: "WASD", rs: "Arrows", "ls-lr": "A D", "ls-down": "S", "rs-up": "▲", "rs-down": "▼", "rs-lr": "◀ ▶", rup: "▲", rdown: "▼", rleft: "◀", rright: "▶", left: "1", right: "2", up: "3", down: "4", l3: "-" };
export function Glyph({ k, size = 26 }: { k: Key | Pick; size?: number }) {
  const own = usePadKind(), kind = useContext(PadFor) ?? own;
  if (kind === "keys" && TYPED[k]) { const w = TYPED[k], wide = Math.max(24, 12 + w.length * 8); return <svg className="cg" data-k={k} data-pad="keys" width={(size * wide) / 24} height={size} viewBox={`0 0 ${wide} 24`} role="img" aria-label={w}><rect x="1" y="2" width={wide - 2} height="20" rx="4" className="cg-disc" /><text x={wide / 2} y="16.8" className="cg-word" style={{ fontSize: w.length > 1 ? 11 : 14 }}>{w}</text></svg>; }
  return <PadGlyph k={k} size={size} xbox={kind === "xbox"} />;
}
function PadGlyph({ k, size, xbox }: { k: Key | Pick; size: number; xbox: boolean }) {
  const letter = xbox ? LETTER[k] : undefined;
  if (letter) return <svg className="cg" data-k={k} data-pad="xbox" width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={letter}><circle cx="12" cy="12" r="11" className="cg-disc" /><text x="12" y="17.2" className="cg-letter">{letter}</text></svg>;
  const f = FACE[k], w = (xbox ? XBOX[k] : undefined) ?? WORD[k], stick = /^(ls|rs|r(up|down|left|right)$)/.test(k);
  return (
    <svg className="cg" data-k={k} width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={f?.name ?? w?.[1] ?? k}>
      {f ? <><circle cx="12" cy="12" r="11" className="cg-disc" /><path d={f.d} className="cg-line" /></>
        : <>{stick ? <circle cx="12" cy="12" r="7.6" className="cg-ring" /> : k === "l2" || k === "r2" ? <path d="M3 20V10a7 7 0 0 1 7-7h4a7 7 0 0 1 7 7v10z" className="cg-ring" /> : <rect x="1.5" y="5" width="21" height="14" rx="4" className="cg-ring" />}
          <text x="12" y={stick ? 14.7 : k === "l2" || k === "r2" ? 16.5 : 15.3} className="cg-word" style={{ fontSize: stick ? 7.5 : w && w[0].length > 2 ? 8 : 9 }}>{w?.[0] ?? k}</text>
          {TIP[k] && <path d={TIP[k]} className="cg-tip" />}</>}
    </svg>
  );
}
const NOTE = { tap: "tap", hold: "hold", double: "double tap", flick: "flick" } as const;
export function RowText({ row, size }: { row: Row; size?: number }) {
  const any = row.note === "double" && row.keys.length > 1;
  return (
    <>
      <span className="cg-keys">{row.keys.map((k, i) => <span key={k + i}>{i > 0 && !any && <i>+</i>}<Glyph k={k} size={size} /></span>)}</span>
      <span className="cg-text">{row.text}{row.note && <small> {NOTE[row.note]}</small>}{row.more?.map((m) => <span key={m}>{m}</span>)}</span>
    </>
  );
}
