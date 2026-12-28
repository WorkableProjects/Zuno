import { useSyncExternalStore } from "react";

/**
 * Whether the control center is open, and on which panel. It can open over anything (the menus or a running game), so its state
 * lives outside the component tree: a game reads `useSystemMenuOpen` to hold its clock while somebody is in there.
 */
export type SystemPanel = "radio" | "board" | "volume" | "chat" | "friends" | "trophies";

let open = false;
let panel: SystemPanel | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function openSystemMenu(to: SystemPanel | null = null) {
  open = true;
  panel = to;
  emit();
}
export function closeSystemMenu() {
  if (!open) return;
  open = false;
  panel = null;
  emit();
}
export function setSystemPanel(to: SystemPanel | null) {
  panel = to;
  emit();
}
export const isSystemMenuOpen = () => open;
const getPanel = () => panel;
export function subscribeSystemMenu(l: () => void): () => void {
  listeners.add(l);
  return () => void listeners.delete(l);
}
export const useSystemMenuOpen = () => useSyncExternalStore(subscribeSystemMenu, isSystemMenuOpen, () => false);
export const useSystemPanel = () => useSyncExternalStore(subscribeSystemMenu, getPanel, () => null);

/**
 * Asks the running game whether it can be left right now. A game with a dialog of its own (unsaved work) cancels the event and
 * shows it: the answer is false. A game that would only lose what is on screen puts a question in `detail.ask` for Zuno to show.
 */
export const QUIT_EVENT = "zuno:quit";
export interface QuitQuestion { title: string; text: string; label: string }
export function askToQuit(): boolean | QuitQuestion {
  const detail: { ask?: QuitQuestion } = {};
  return window.dispatchEvent(new CustomEvent(QUIT_EVENT, { cancelable: true, detail })) && (detail.ask ?? true);
}
