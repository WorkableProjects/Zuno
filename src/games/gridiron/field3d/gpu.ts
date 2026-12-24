/** What kind of graphics chip draws the game, from the name the browser gives. Laptops with Windows often draw with the one built into the processor. */
export type Gpu = "fast" | "shared" | "none";
export function gpuOf(name: string): Gpu {
  if (/swiftshader|llvmpipe|basic render|software|softpipe/i.test(name)) return "none";
  if (/apple|nvidia|geforce|quadro|rtx|gtx|\barc\b|radeon (rx|pro)|\brx ?\d{3,4}/i.test(name)) return "fast";
  return /intel|\buhd\b|\biris\b|radeon|vega|mali|adreno|powervr|videocore/i.test(name) ? "shared" : "fast";
}
/** Where to begin, so the first minute is not spent finding out: a step of STEPS for automatic detail, a place in SHARES for a chosen one. */
export const START: Record<Gpu, { step: number; share: number }> = { fast: { step: 0, share: 0 }, shared: { step: 2, share: 1 }, none: { step: 4, share: 3 } };
export function gpuNow(gl: WebGLRenderingContext | WebGL2RenderingContext): Gpu {
  const x = gl.getExtension("WEBGL_debug_renderer_info");
  return gpuOf(String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ""));
}
