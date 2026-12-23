/** The editor's field: everything on it can be dragged, tapped, or moved with the arrow keys. */
import { useRef, type ReactNode } from "react";
import type { Pt } from "../sim/plan/types";
import type { Frame } from "./art";
import { Turf, viewBox } from "./PlayArt";

export interface Handle {
  id: string;
  at: Pt;
  /** Read aloud, and what the arrow keys will move. */
  label: string;
  shape: "man" | "point" | "zone";
  selected?: boolean;
}
export const WHOLE: Frame = { x: -26.67, y: -9.4, w: 53.34, h: 27.4 };
export const CLOSE: Frame = { x: -10, y: -7.8, w: 20, h: 10.3 };

export function FieldCanvas({ f, toGo, los = 35, handles, picking, label, onSelect, onMove, onDrop, onTap, onKey, children }: {
  f: Frame; toGo: number; los?: number; handles: Handle[];
  /** Waiting for the coach to choose a man. */
  picking: boolean; label: string;
  onSelect: (id: string) => void;
  onMove: (id: string, to: Pt) => void;
  /** The drag is over: keep where it ended. */
  onDrop: () => void;
  onTap: (at: Pt) => void;
  onKey: (id: string, key: "add" | "delete") => void;
  children: ReactNode;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string | null; from: Pt; moved: boolean; off: Pt; pointer: number } | null>(null);
  const place = (e: React.PointerEvent): Pt => {
    const m = svg.current!.getScreenCTM()!.inverse();
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return { x: p.x, y: -p.y };
  };
  /** The nearest handle a finger could have meant. Points on the chosen path win over the men they pass. */
  const hit = (p: Pt, touch: boolean): Handle | null => {
    const box = svg.current!.getBoundingClientRect();
    const perPx = f.w / box.width;
    let best: Handle | null = null;
    let score = Infinity;
    for (const h of handles) {
      const d = Math.hypot(h.at.x - p.x, h.at.y - p.y);
      const reach = Math.max(h.shape === "man" ? 1.1 : 0.9, (touch ? 24 : 13) * perPx);
      const s = d - (h.shape !== "man" ? 0.5 : h.selected ? 0.15 : 0);
      if (d <= reach && s < score) { best = h; score = s; }
    }
    return best;
  };
  return (
    <svg
      ref={svg} className={`gp-field${picking ? " is-picking" : ""}`} viewBox={viewBox(f)} role="group" aria-label={label}
      onPointerDown={(e) => {
        if (e.button) return;
        const p = place(e);
        const h = hit(p, e.pointerType !== "mouse");
        drag.current = { id: h?.id ?? null, from: p, moved: false, off: h ? { x: h.at.x - p.x, y: h.at.y - p.y } : { x: 0, y: 0 }, pointer: e.pointerId };
        svg.current!.setPointerCapture(e.pointerId);
        if (h) {
          onSelect(h.id);
          svg.current!.querySelector<SVGGElement>(`[data-handle="${h.id}"]`)?.focus({ preventScroll: true });
        }
        e.preventDefault();
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.pointer !== e.pointerId) return;
        const p = place(e);
        const slack = (5 * f.w) / svg.current!.getBoundingClientRect().width;
        if (!d.moved && Math.hypot(p.x - d.from.x, p.y - d.from.y) < slack) return;
        d.moved = true;
        // Half yards by hand, anything at all with Shift held.
        const snap = (v: number) => (e.shiftKey ? v : Math.round(v * 2) / 2);
        if (d.id && !picking) onMove(d.id, { x: snap(p.x + d.off.x), y: snap(p.y + d.off.y) });
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        if (!d || d.pointer !== e.pointerId) return;
        if (d.id && d.moved) onDrop();
        else if (!d.id && !d.moved && !picking) onTap(place(e));
      }}
      onPointerCancel={() => { if (drag.current?.moved) onDrop(); drag.current = null; }}
    >
      <Turf f={f} on={{ los, toGo }} />
      {children}
      {handles.map((h) => (
        <g
          key={h.id} data-handle={h.id} className={`gp-handle is-${h.shape}${h.selected ? " is-sel" : ""}`} transform={`translate(${h.at.x.toFixed(2)} ${(-h.at.y).toFixed(2)})`} tabIndex={0} role="button" aria-label={h.label} aria-pressed={h.shape === "man" ? !!h.selected : undefined}
          onFocus={() => { if (!drag.current && !picking) onSelect(h.id); }}
          onKeyDown={(e) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const step = e.shiftKey ? 0.2 : 1;
            const by: Record<string, Pt> = { ArrowLeft: { x: -step, y: 0 }, ArrowRight: { x: step, y: 0 }, ArrowUp: { x: 0, y: step }, ArrowDown: { x: 0, y: -step } };
            const go = by[e.key];
            if (go && !picking) { onMove(h.id, { x: h.at.x + go.x, y: h.at.y + go.y }); onDrop(); }
            else if (e.key === "Enter" || e.key === " ") onSelect(h.id);
            else if ((e.key === "+" || e.key === "=" || e.key === "p") && !picking) onKey(h.id, "add");
            else if ((e.key === "Delete" || e.key === "Backspace") && !picking) onKey(h.id, "delete");
            else return;
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          {h.shape === "man" ? <circle r={1.25} /> : h.shape === "zone" ? <><circle r={0.85} /><path d="M-1.4 0h2.8M0 -1.4v2.8" /></> : <circle r={0.62} />}
        </g>
      ))}
    </svg>
  );
}
