/** Whether the menus may use the live stadium: the player's own choice first, then what the device can carry. */
import { reducedMotion } from "./motion";

const KEY = "gridiron.backdrop";
export type BackdropChoice = "auto" | "still" | "live";
export function backdropChoice(): BackdropChoice {
  try { const v = localStorage.getItem(KEY); return v === "still" || v === "live" ? v : "auto"; } catch { return "auto"; }
}
export function setBackdropChoice(v: BackdropChoice) {
  try { if (v === "auto") localStorage.removeItem(KEY); else localStorage.setItem(KEY, v); } catch { /* storage unavailable */ }
}

export interface Device { choice: BackdropChoice; reduced: boolean; small: boolean; webgl2: boolean; /** The browser can only draw 3D in software. */ slow: boolean }
/** Pure, so every case can be tested. Asking for the live stadium overrides only the speed check. */
export const liveAllowed = (d: Device): boolean => d.webgl2 && !d.reduced && !d.small && d.choice !== "still" && (d.choice === "live" || !d.slow);

let gl: { webgl2: boolean; slow: boolean } | null = null;
function graphics() {
  if (gl) return gl;
  const probe = (caveat: boolean) => {
    try {
      const x = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: caveat });
      if (!x) return false;
      const info = x.getExtension("WEBGL_debug_renderer_info");
      const soft = !!info && /swiftshader|llvmpipe|software/i.test(String(x.getParameter(info.UNMASKED_RENDERER_WEBGL)));
      x.getExtension("WEBGL_lose_context")?.loseContext();
      return caveat ? !soft : true;
    } catch { return false; }
  };
  const webgl2 = probe(false);
  return (gl = { webgl2, slow: webgl2 && !probe(true) });
}
export function deviceNow(): Device {
  const small = matchMedia("(max-width: 760px), (hover: none) and (pointer: coarse) and (max-width: 1100px)").matches;
  const choice = backdropChoice(), reduced = reducedMotion();
  // The graphics check opens a context, so it runs only when nothing else has already said no.
  const g = small || reduced || choice === "still" ? { webgl2: true, slow: false } : graphics();
  return { choice, reduced, small, ...g };
}
