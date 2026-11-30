/** Largest integer scale at which a logical canvas fits the space (ART_STYLE §5). Never below 1. */
export function integerScale(availW: number, availH: number, logicalW: number, logicalH: number, max = 6): number {
  const s = Math.floor(Math.min(availW / logicalW, availH / logicalH));
  return Math.max(1, Math.min(max, s));
}
export const VIEW_W = 320;
export const VIEW_H = 192;
export const TILE = 16;
