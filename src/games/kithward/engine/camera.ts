/** Camera centred on the player, clamped to map edges, no deadzone (GAME_DESIGN §4). All values in logical px. */
export function cameraFor(px: number, py: number, mapW: number, mapH: number, viewW: number, viewH: number): { x: number; y: number } {
  const clamp = (v: number, size: number, view: number) => (size <= view ? Math.round((size - view) / 2) : Math.max(0, Math.min(size - view, Math.round(v - view / 2))));
  return { x: clamp(px, mapW, viewW), y: clamp(py, mapH, viewH) };
}
