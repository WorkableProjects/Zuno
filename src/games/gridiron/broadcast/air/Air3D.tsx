/** A place for the 3D of the three guests (hook/air3d.ts). Three.js is only fetched here, and a device that cannot draw it keeps what the package draws without it. */
import { useEffect, useRef } from "react";
import { again } from "../../../../lib/again";
import { reducedMotion } from "../../shell/motion";
import { deviceNow } from "../../shell/stillness";
import type { Shot } from "../hook/air3d";

const load = () => again(() => import("../hook/air3d"), undefined, () => undefined);
/** Before the first one is needed, so that a touchdown does not wait for a file. */
export const warm3D = () => { if (able()) void load().catch(() => undefined); };
let can: boolean | null = null;
const able = () => (can ??= typeof window !== "undefined" && typeof matchMedia === "function" && !reducedMotion() && (() => { const d = deviceNow(); return d.webgl2 && (!d.slow || d.choice === "live"); })());
export function Air3D({ className = "", ...shot }: Shot & { className?: string }) {
  const host = useRef<HTMLDivElement>(null), now = useRef(shot);
  useEffect(() => {
    const el = host.current, born = performance.now();
    if (!el || !able()) return;
    let gone = false, stop: (() => void) | null = null;
    load().then((m) => { if (!gone) stop = m.show3(el, now.current, born); }, () => undefined);
    return () => { gone = true; stop?.(); };
  }, []);
  return <div ref={host} className={`a3 is-${shot.mode} ${className}`} data-pack={shot.pack} aria-hidden="true" />;
}
