/** A section that folds away. Which ones are open is remembered on this device, so a page looks the way it was left. */
import { ChevronRight } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

const KEY = "gridiron.road.godopen";
export function openFolds(): Record<string, boolean> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return v && typeof v === "object" ? (v as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}
export function keepFold(id: string, open: boolean) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...openFolds(), [id]: open }));
  } catch {
    /* optional */
  }
}

export function Fold({ title, id = title, start = false, aside, children }: { title: string; /** What it is remembered by, where the title changes. */ id?: string; /** Open the first time. */ start?: boolean; aside?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(() => openFolds()[id] ?? start), body = useId();
  return (
    <section className="gx-slab rd-fold">
      <header className="gx-slab-head">
        <h2><button type="button" className="rd-fold-btn" aria-expanded={open} aria-controls={body} onClick={() => { setOpen(!open); keepFold(id, !open); }}><ChevronRight size={18} aria-hidden="true" />{title}</button></h2>
        {aside && <div className="gx-slab-aside">{aside}</div>}
      </header>
      <div id={body} className="rd-fold-body" hidden={!open}>{open && children}</div>
    </section>
  );
}
