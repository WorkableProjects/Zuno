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

/** Milliseconds the test picture may take. A graphics chip needs a few, a processor doing its work close to a hundred. */
const HEAVY = 25;
/** Times one small, busy picture. Safari names every machine "Apple GPU", so the name alone does not tell that nothing but the processor is drawing. */
function crawls(g: WebGL2RenderingContext): boolean {
  const program = g.createProgram()!;
  for (const [kind, text] of [
    [g.VERTEX_SHADER, "#version 300 es\nvoid main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(p, 0., 1.); }"],
    [g.FRAGMENT_SHADER, "#version 300 es\nprecision highp float; out vec4 o; void main() { vec2 p = gl_FragCoord.xy * .01; float v = 0.; for (int i = 0; i < 96; i++) { p = fract(p * 1.37 + v) + .1; v += sin(p.x * 7. + float(i)) * cos(p.y * 5.); } o = vec4(v); }"],
  ] as const) {
    const s = g.createShader(kind)!;
    g.shaderSource(s, text); g.compileShader(s); g.attachShader(program, s);
  }
  g.linkProgram(program);
  if (!g.getProgramParameter(program, g.LINK_STATUS)) return false;
  g.useProgram(program);
  g.viewport(0, 0, 512, 512);
  const one = new Uint8Array(4);
  // The first picture pays for the setting up. One quick one after it is enough to be let in.
  for (let i = 0; i < 4; i++) {
    const t = performance.now();
    g.drawArrays(g.TRIANGLES, 0, 3);
    g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, one);
    if (performance.now() - t < HEAVY) return false;
  }
  return true;
}

let gl: { webgl2: boolean; slow: boolean } | null = null;
function graphics() {
  if (gl) return gl;
  const probe = (caveat: boolean) => {
    try {
      const c = document.createElement("canvas");
      c.width = c.height = 512;
      const x = c.getContext("webgl2", { failIfMajorPerformanceCaveat: caveat });
      if (!x) return false;
      const info = x.getExtension("WEBGL_debug_renderer_info");
      const soft = !!info && /swiftshader|llvmpipe|software/i.test(String(x.getParameter(info.UNMASKED_RENDERER_WEBGL))), slow = caveat && !soft && crawls(x);
      x.getExtension("WEBGL_lose_context")?.loseContext();
      return caveat ? !soft && !slow : true;
    } catch { return false; }
  };
  const webgl2 = probe(false);
  return (gl = { webgl2, slow: webgl2 && !probe(true) });
}
export function deviceNow(): Device {
  const small = matchMedia("(max-width: 760px), (hover: none) and (pointer: coarse) and (max-width: 1100px)").matches;
  const choice = backdropChoice(), reduced = reducedMotion();
  // The graphics check opens a context, so it is left out for whoever chose the still picture. Phones and reduced motion get a 3D picture on the game's page, so they are asked too.
  const g = choice === "still" ? { webgl2: true, slow: false } : graphics();
  return { choice, reduced, small, ...g };
}
