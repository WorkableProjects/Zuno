/**
 * Cold Aisle UI material primitives: enamelled equipment labels with corner screws,
 * rolling meter digits, analog dials, sliding rack drawers, build trays, part cards, and toast rail.
 */
import { useEffect, useRef, useState, type DragEvent as ReactDragEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { isReducedMotion } from "../../../lib/reducedMotion";

/** Corner screw decorative SVG shared by enamel plates and drawers. */
function Screw() {
  return (
    <span className="ca-screw" aria-hidden="true">
      <i />
    </span>
  );
}

/** Enamelled metal label plate with real edges and corner screws. */
export function LabelPlate({
  children,
  tone = "paper",
  screws = true,
  className = "",
}: {
  children: ReactNode;
  tone?: "paper" | "ink" | "copper" | "cold" | "hot";
  screws?: boolean;
  className?: string;
}) {
  return (
    <div className={`ca-plate ca-plate-${tone} ${className}`}>
      {screws && (
        <>
          <Screw />
          <Screw />
        </>
      )}
      <div className="ca-plate-body">{children}</div>
      {screws && (
        <>
          <Screw />
          <Screw />
        </>
      )}
    </div>
  );
}

/** Meter with rolling numeric feel on value change (transform + opacity only). */
export function Meter({
  value,
  label,
  unit,
  tone = "ink",
}: {
  value: string;
  label: string;
  unit?: string;
  tone?: "ink" | "copper" | "cold" | "hot";
}) {
  const rollRef = useRef<HTMLSpanElement>(null);
  const prevRef = useRef(value);

  useEffect(() => {
    if (prevRef.current === value) return;
    prevRef.current = value;
    const el = rollRef.current;
    if (!el) return;
    el.classList.remove("is-roll");
    void el.offsetWidth;
    el.classList.add("is-roll");
  }, [value]);

  return (
    <div className={`ca-meter ca-meter-${tone}`}>
      <span className="ca-meter-label">{label}</span>
      <span className="ca-meter-read">
        <span ref={rollRef} className="ca-meter-value">
          {value}
        </span>
        {unit && <span className="ca-meter-unit">{unit}</span>}
      </span>
    </div>
  );
}

/** Analog enamel dial gauge (temperature, power share, cooling load). */
export function Dial({
  value,
  max,
  label,
  unit,
  warnAt = 0.78,
}: {
  value: number;
  max: number;
  label: string;
  unit: string;
  warnAt?: number;
}) {
  const share = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  const angle = -125 + share * 250;
  const hot = share >= warnAt;
  return (
    <div className="ca-dial" data-hot={hot || undefined} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <svg viewBox="0 0 88 64" width="88" height="64" aria-hidden="true">
        <path d="M12 52 A34 34 0 1 1 76 52" fill="none" stroke="rgba(21,34,43,0.16)" strokeWidth="6" strokeLinecap="round" />
        <path
          d="M12 52 A34 34 0 1 1 76 52"
          fill="none"
          stroke={hot ? "#E4572E" : "#2F7FD1"}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray="146"
          strokeDashoffset={146 * (1 - share)}
        />
        <g transform={`translate(44 46) rotate(${angle})`}>
          <line x1="0" y1="4" x2="0" y2="-28" stroke="#15222B" strokeWidth="2.5" strokeLinecap="round" />
          <circle r="4.5" fill="#B8743A" stroke="#15222B" strokeWidth="1.5" />
        </g>
      </svg>
      <div className="ca-dial-read">
        <strong>
          {Math.round(value)}
          <span>{unit}</span>
        </strong>
        <small>{label}</small>
      </div>
    </div>
  );
}

/** Keeps a panel for the time it needs to leave. */
export function useLeaving(open: boolean, ms: number): { here: boolean; leaving: boolean } {
  const [here, setHere] = useState(open);
  if (open && !here) setHere(true);
  useEffect(() => {
    if (open || !here) return;
    const id = window.setTimeout(() => setHere(false), isReducedMotion() ? 0 : ms);
    return () => window.clearTimeout(id);
  }, [open, here, ms]);
  return { here: here || open, leaving: here && !open };
}

/** Rack drawer that slides along rails from the right edge. */
export function Drawer({
  open,
  title,
  subtitle,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  // The page draws itself anew several times a second: the focus is only taken when the drawer opens.
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    const id = window.setTimeout(() => closeRef.current?.focus({ preventScroll: true }), 40);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(id);
    };
  }, [open]);

  const { here, leaving } = useLeaving(open, 180);
  if (!here) return null;
  return (
    <aside className={`ca-drawer${leaving ? " is-leaving" : ""}`} inert={leaving} role="dialog" aria-label={title} aria-modal="false">
      <div className="ca-drawer-head">
        <div>
          <h2 className="ca-drawer-title">{title}</h2>
          {subtitle && <p className="ca-drawer-sub">{subtitle}</p>}
        </div>
        <button ref={closeRef} type="button" className="ca-icon-btn" onClick={onClose} aria-label={`Close ${title}`}>
          <X size={18} strokeWidth={2} />
        </button>
      </div>
      <div className="ca-drawer-body">{children}</div>
    </aside>
  );
}

/** Bottom parts & build tray resting along the bottom edge. */
export function Tray({ children, ariaLabel = "Build tray" }: { children: ReactNode; ariaLabel?: string }) {
  return (
    <nav className="ca-tray" aria-label={ariaLabel}>
      <div className="ca-tray-rail">{children}</div>
    </nav>
  );
}

/** Physical part card pulled from the tray. */
export function PartCard({
  name,
  brand,
  slot,
  stat,
  price,
  affordable = true,
  active = false,
  reason,
  onClick,
  draggable = false,
  onDragStart,
  onDragEnd,
}: {
  name: string;
  brand: string;
  slot: string;
  stat: string;
  price: string;
  affordable?: boolean;
  active?: boolean;
  reason?: string;
  onClick: () => void;
  draggable?: boolean;
  onDragStart?: (event: ReactDragEvent<HTMLButtonElement>) => void;
  onDragEnd?: (event: ReactDragEvent<HTMLButtonElement>) => void;
}) {
  return (
    <button
      type="button"
      className={`ca-partcard${active ? " is-active" : ""}${!affordable ? " is-short" : ""}`}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onClick}
      aria-pressed={active}
      title={reason}
    >
      <span className="ca-pc-top">
        <span className="ca-pc-slot">{slot}</span>
        <span className="ca-pc-price">{price}</span>
      </span>
      <strong className="ca-pc-name">{name}</strong>
      <span className="ca-pc-stat">{stat}</span>
      <span className="ca-pc-brand">{brand}</span>
    </button>
  );
}

export interface ToastItem {
  id: number;
  text: string;
  tone?: "paper" | "cold" | "hot" | "copper";
  leaving?: boolean;
}

/** Rail toast notifications tucked beneath the top HUD line. */
export function ToastRail({ items, onDismiss }: { items: readonly ToastItem[]; onDismiss: (id: number) => void }) {
  if (!items.length) return null;
  return (
    <div className="ca-toasts" aria-live="polite">
      {items.map((t) => (
        <button key={t.id} type="button" className={`ca-toast ca-toast-${t.tone ?? "paper"}${t.leaving ? " is-leaving" : ""}`} onClick={() => onDismiss(t.id)}>
          <span>{t.text}</span>
          <X size={14} strokeWidth={2} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
