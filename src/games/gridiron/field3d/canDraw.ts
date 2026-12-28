/** Whether this device draws the field in 3D at all. The answer is kept: asking takes one of the few pictures a browser allows. */
let can: boolean | null = null;
export function canDraw3D(): boolean {
  if (can !== null) return can;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    can = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    can = false;
  }
  return can;
}
