/** How big the menus are drawn: the player's choice from Options, kept on this device. */
import { useSyncExternalStore } from "react";

const KEY = "gridiron.size";
export type UiSize = "compact" | "standard" | "large";
export const UI_SIZES: ReadonlyArray<readonly [UiSize, string]> = [["compact", "Compact"], ["standard", "Standard"], ["large", "Large"]];

const listeners = new Set<() => void>();
let held: UiSize | null = null;
export function uiSize(): UiSize {
  try { const v = localStorage.getItem(KEY); return v === "standard" || v === "large" ? v : "compact"; } catch { return held ?? "compact"; }
}
export function setUiSize(v: UiSize) {
  held = v;
  try { if (v === "compact") localStorage.removeItem(KEY); else localStorage.setItem(KEY, v); } catch { /* storage unavailable */ }
  listeners.forEach((f) => f());
}
const watch = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const useUiSize = (): UiSize => useSyncExternalStore(watch, uiSize, () => "compact");
