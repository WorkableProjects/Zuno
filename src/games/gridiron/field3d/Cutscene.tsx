/** One of the films over the whole screen, with its line underneath and a way out. Still, or without 3D, it is not shown at all. */
import { SafeScreen } from "../../../components/ui/SafeScreen";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { reducedMotion } from "../shell/motion";
import type { TheatreProps } from "./Theatre";
import "./cutscene.css";

const Theatre = lazy(() => import("./Theatre"));
export function Cutscene({ onDone, ...show }: Omit<TheatreProps, "onLine"> & { onDone: () => void }) {
  const [line, setLine] = useState(""), still = reducedMotion(), end = useRef(onDone), over = useRef(false);
  end.current = onDone;
  const leave = () => { if (!over.current) { over.current = true; end.current(); } };
  useEffect(() => {
    if (still) { leave(); return; }
    const id = window.setTimeout(leave, show.film.ms + 500), key = (e: KeyboardEvent) => { if (e.key === "Escape" || e.key === " " || e.key === "Enter") { e.preventDefault(); leave(); } };
    window.addEventListener("keydown", key);
    return () => { window.clearTimeout(id); window.removeEventListener("keydown", key); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (still) return null;
  return (
    <div className="gm-cut" role="dialog" aria-modal="true" aria-label={line || "A short scene"}>
      <SafeScreen what="The film" quiet onBack={onDone}><Suspense fallback={null}><Theatre {...show} onLine={setLine} /></Suspense></SafeScreen>
      {line && <p key={line} role="status">{line}</p>}
      <button type="button" autoFocus data-pad-go="" onClick={leave}>Skip</button>
    </div>
  );
}
