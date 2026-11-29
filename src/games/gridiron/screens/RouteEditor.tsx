import { useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ROUTE_MAX_POINTS, ROUTE_X_MAX, ROUTE_Y_MAX, ROUTE_Y_MIN, routeReceivers } from "../gmRoutes";
import type { CustomRoutes, RouteWaypoint } from "../gmTypes";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const W = ROUTE_X_MAX * 2;
const H = ROUTE_Y_MAX - ROUTE_Y_MIN;
// SVG space: x = yards from the left edge, y flips so downfield is up.
const sx = (x: number) => x + ROUTE_X_MAX;
const sy = (y: number) => ROUTE_Y_MAX - y;

interface Props {
  formation: string;
  personnel: string;
  routes: CustomRoutes | undefined;
  onChange: (routes: CustomRoutes | undefined) => void;
}

function normalize(list: Array<RouteWaypoint[] | null>): CustomRoutes | undefined {
  const out = [...list];
  while (out.length && (!out[out.length - 1] || out[out.length - 1]!.length === 0)) out.pop();
  return out.length ? out.map((r) => (r && r.length ? r : null)) : undefined;
}

/** Free-form route editor: pick a receiver, then click, tap or use the keyboard to add up to four waypoints. */
export function RouteEditor({ formation, personnel, routes, onChange }: Props) {
  const uid = useId();
  const slots = useMemo(() => routeReceivers(formation, personnel), [formation, personnel]);
  const [sel, setSel] = useState(0);
  const [cursor, setCursor] = useState<RouteWaypoint>({ x: 0, y: 8 });
  const [note, setNote] = useState("");
  const svgRef = useRef<SVGSVGElement>(null);
  const cur = Math.min(sel, Math.max(0, slots.length - 1));
  const list: Array<RouteWaypoint[] | null> = slots.map((_, i) => routes?.[i] ?? null);
  const mine = list[cur] ?? [];
  const count = list.filter((r) => r && r.length).length;

  const update = (next: Array<RouteWaypoint[] | null>) => onChange(normalize(next));
  const add = (p: RouteWaypoint) => {
    if (!slots.length) return;
    if (mine.length >= ROUTE_MAX_POINTS) {
      setNote(`${slots[cur].label} already has ${ROUTE_MAX_POINTS} points. Undo one to change the route.`);
      return;
    }
    const pt = { x: Math.round(clamp(p.x, -ROUTE_X_MAX, ROUTE_X_MAX)), y: Math.round(clamp(p.y, ROUTE_Y_MIN, ROUTE_Y_MAX)) };
    const next = [...list];
    next[cur] = [...mine, pt];
    update(next);
    setCursor(pt);
    setNote(`${slots[cur].label}: point ${mine.length + 1} at ${pt.x} across, ${pt.y} deep.`);
  };
  const undo = () => {
    if (!mine.length) return;
    const next = [...list];
    next[cur] = mine.slice(0, -1);
    update(next);
    setNote(`Removed the last point of ${slots[cur].label}.`);
  };
  const clearOne = () => {
    const next = [...list];
    next[cur] = null;
    update(next);
    setNote(`Cleared ${slots[cur].label}.`);
  };
  const clearAll = () => {
    onChange(undefined);
    setNote("Cleared all routes.");
  };

  const fromPointer = (e: PointerEvent<SVGSVGElement>): RouteWaypoint | null => {
    const r = svgRef.current?.getBoundingClientRect();
    if (!r || !r.width || !r.height) return null;
    return { x: ((e.clientX - r.left) / r.width) * W - ROUTE_X_MAX, y: ROUTE_Y_MAX - ((e.clientY - r.top) / r.height) * H };
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    const step = e.shiftKey ? 5 : 1;
    const move = (dx: number, dy: number) => {
      e.preventDefault();
      setCursor((c) => ({ x: clamp(c.x + dx, -ROUTE_X_MAX, ROUTE_X_MAX), y: clamp(c.y + dy, ROUTE_Y_MIN, ROUTE_Y_MAX) }));
    };
    if (e.key === "ArrowLeft") move(-step, 0);
    else if (e.key === "ArrowRight") move(step, 0);
    else if (e.key === "ArrowUp") move(0, step);
    else if (e.key === "ArrowDown") move(0, -step);
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      add(cursor);
    } else if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      undo();
    }
  };

  if (!slots.length) return <p className="meta">This personnel has no receivers to draw routes for.</p>;
  const yardLines = [0, 10, 20, 30, 40];

  return (
    <div className="gr-re" role="group" aria-labelledby={`${uid}-h`}>
      <h3 className="gr-re-h" id={`${uid}-h`}>Draw routes <span className="meta">(optional)</span></h3>
      <div className="gr-re-recs" role="radiogroup" aria-label="Receiver to draw">
        {slots.map((s, i) => (
          <button key={i} type="button" role="radio" aria-checked={i === cur} className={`gr-re-btn${i === cur ? " is-on" : ""}`} onClick={() => setSel(i)}>
            {s.label}
            <span className="meta">{list[i]?.length ? `${list[i]!.length} pt${list[i]!.length === 1 ? "" : "s"}` : "no route"}</span>
          </button>
        ))}
      </div>
      <svg
        ref={svgRef}
        className="gr-re-field"
        viewBox={`0 0 ${W} ${H}`}
        role="application"
        aria-label={`Route field for ${slots[cur].label}. Arrow keys move the cursor, Enter adds a point, Backspace removes the last point.`}
        tabIndex={0}
        onKeyDown={onKey}
        onPointerDown={(e) => {
          const p = fromPointer(e);
          if (p) add(p);
        }}
      >
        {yardLines.map((y) => (
          <g key={y}>
            <line className="gr-re-grid" x1={0} x2={W} y1={sy(y)} y2={sy(y)} />
            <text className="gr-re-lbl" x={0.6} y={sy(y) - 0.5}>{y === 0 ? "Line" : `${y}`}</text>
          </g>
        ))}
        <line className="gr-re-los" x1={0} x2={W} y1={sy(0)} y2={sy(0)} />
        {slots.map((s, i) => {
          const pts = list[i] ?? [];
          const path = [{ x: s.x, y: s.y }, ...pts].map((p) => `${sx(p.x)},${sy(p.y)}`).join(" ");
          return (
            <g key={i} className={i === cur ? "gr-re-sel" : "gr-re-other"}>
              {pts.length > 0 && <polyline className="gr-re-route" points={path} />}
              {pts.map((p, j) => <circle key={j} className="gr-re-pt" cx={sx(p.x)} cy={sy(p.y)} r={j === pts.length - 1 ? 0.9 : 0.6} />)}
              <rect className="gr-re-rec" x={sx(s.x) - 1.1} y={sy(s.y) - 1.1} width={2.2} height={2.2} />
              <text className="gr-re-tag" x={sx(s.x)} y={sy(s.y) + 3.2} textAnchor="middle">{s.label}</text>
            </g>
          );
        })}
        <g className="gr-re-cursor" aria-hidden="true">
          <circle cx={sx(cursor.x)} cy={sy(cursor.y)} r={1.2} />
          <line x1={sx(cursor.x) - 1.8} x2={sx(cursor.x) + 1.8} y1={sy(cursor.y)} y2={sy(cursor.y)} />
          <line x1={sx(cursor.x)} x2={sx(cursor.x)} y1={sy(cursor.y) - 1.8} y2={sy(cursor.y) + 1.8} />
        </g>
      </svg>
      <div className="gr-re-bar">
        <button type="button" className="btn btn-secondary btn-sm gr-re-act" onClick={() => add(cursor)} disabled={mine.length >= ROUTE_MAX_POINTS}>Add point at cursor</button>
        <button type="button" className="btn btn-quiet btn-sm gr-re-act" onClick={undo} disabled={!mine.length}>Undo last point</button>
        <button type="button" className="btn btn-quiet btn-sm gr-re-act" onClick={clearOne} disabled={!mine.length}>Clear {slots[cur].label}</button>
        <button type="button" className="btn btn-quiet btn-sm gr-re-act" onClick={clearAll} disabled={!count}>Clear all</button>
      </div>
      <p className="meta" role="status" aria-live="polite">{note || `Click or tap the field to add up to ${ROUTE_MAX_POINTS} points per receiver. Cursor: ${cursor.x} across, ${cursor.y} deep.`}</p>
    </div>
  );
}
