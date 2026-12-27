import { useEffect, useRef, useState } from "react";
import { settled } from "../../lib/screenTransition";
import { reducedMotion } from "../gridiron/shell/motion";
import { deviceNow, liveAllowed } from "../gridiron/shell/stillness";

/** The 3D stadium over the drawing. The drawing stays for devices that cannot carry it, and for the still-backdrop choice. */
export function GridironLive() {
  const box = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const host = box.current;
    const device = host && typeof matchMedia === "function" ? deviceNow() : null;
    // Phones run it at low quality, and reduced motion gets one still picture, so neither rules it out here.
    if (!host || !device || !liveAllowed({ ...device, small: false, reduced: false })) return;
    const data = document.documentElement.dataset;
    const still = reducedMotion() || data.motion === "off" || data.motionAuto === "still";
    let gone = false;
    let stop: (() => void) | null = null;
    const start = () => {
      import("./gridiron/heroStage")
        .then((m) => (gone ? null : m.startHero(host, { still, onReady: () => setOn(true), onLost: () => setOn(false) })))
        .then((s) => {
          if (gone) s?.();
          else stop = s;
        })
        .catch(() => { /* the drawn stadium is still there */ });
    };
    // Building the ground takes the whole machine for a moment. It waits until the page has finished arriving, and then for a
    // quiet spell with nobody moving or pressing anything.
    let wait = 0;
    const quiet = ["pointermove", "pointerdown", "keydown", "wheel"] as const;
    const limit = performance.now() + 6000;
    const later = () => {
      window.clearTimeout(wait);
      wait = window.setTimeout(() => { hush(); start(); }, 450);
    };
    const nudge = () => { if (performance.now() < limit) later(); };
    const hush = () => quiet.forEach((k) => window.removeEventListener(k, nudge));
    void settled().then(() => { if (gone) return; quiet.forEach((k) => window.addEventListener(k, nudge, { passive: true })); later(); });
    return () => {
      gone = true;
      hush();
      window.clearTimeout(wait);
      stop?.();
      setOn(false);
    };
  }, []);
  return <div ref={box} className="ss-live" data-on={on || undefined} />;
}

