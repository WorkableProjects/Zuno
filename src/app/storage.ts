import type { BackgroundPreset } from "../game-files/schema/common";

/** Small local preferences. No account, no server. Every read and write is guarded. */

/** Theme ids. The registry (labels, palettes, skins) lives in ./themes.ts. */
export type Theme = "dark" | "light" | "vice" | "ocean" | "zuno-special" | "anthropical";
export const THEME_IDS: readonly Theme[] = ["dark", "light", "vice", "ocean", "zuno-special", "anthropical"];

const KEYS = {
  theme: "zuno.theme",
  sidebar: "zuno.sidebar",
  lastTile: "zuno.lastTile",
  recent: "zuno.recent",
  draft: "zuno.draft.jeopardy",
  draftHeadbands: "zuno.draft.headbands",
};

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function loadTheme(): Theme {
  const v = read(KEYS.theme);
  return (THEME_IDS as readonly string[]).includes(v ?? "") ? (v as Theme) : "dark";
}
export function saveTheme(theme: Theme) {
  write(KEYS.theme, theme);
}

/** Whether the home sidebar is folded down to the logo and its toggle. */
export function loadSidebarCollapsed(): boolean {
  return read(KEYS.sidebar) === "collapsed";
}
export function saveSidebarCollapsed(collapsed: boolean) {
  write(KEYS.sidebar, collapsed ? "collapsed" : "expanded");
}

/** Where the launcher's navigation rail sits. */
export type RailPosition = "left" | "top" | "right" | "bottom";
export const RAIL_POSITIONS: readonly RailPosition[] = ["left", "top", "right", "bottom"];
export function loadRail(): RailPosition {
  const v = read("zuno.rail");
  return (RAIL_POSITIONS as readonly string[]).includes(v ?? "") ? (v as RailPosition) : "left";
}
export function saveRail(pos: RailPosition) {
  write("zuno.rail", pos);
}
/** Puts the rail placement on the root element, where the layout CSS reads it. */
export function applyRail(pos: RailPosition) {
  document.documentElement.dataset.rail = pos;
}

export type Device = "mobile" | "desktop";
/** Null until the user has answered the launch question. */
export function loadDevice(): Device | null {
  const v = read("zuno.device");
  return v === "mobile" || v === "desktop" ? v : null;
}
export function saveDevice(device: Device) {
  write("zuno.device", device);
}

export type Motion = "full" | "calm" | "off";
export function loadMotion(): Motion {
  const v = read("zuno.motion");
  return v === "calm" || v === "off" ? v : "full";
}
export function saveMotion(motion: Motion) {
  write("zuno.motion", motion);
}

/** Accessibility preferences. Applied as attributes on the root element; see styles/a11y.css. */
export type MotionPref = "system" | "reduced" | "full";
export type TextScale = 100 | 115 | 130;
export interface A11y {
  motion: MotionPref;
  text: TextScale;
  contrast: boolean;
  cvd: boolean;
}
export const MOTION_PREFS: readonly MotionPref[] = ["system", "reduced", "full"];
export const TEXT_SCALES: readonly TextScale[] = [100, 115, 130];
export const A11Y_KEYS = { motion: "zuno.a11y.motion", text: "zuno.a11y.text", contrast: "zuno.a11y.contrast", cvd: "zuno.a11y.cvd" } as const;

export function loadA11y(): A11y {
  const m = read(A11Y_KEYS.motion);
  const t = Number(read(A11Y_KEYS.text));
  return {
    motion: (MOTION_PREFS as readonly string[]).includes(m ?? "") ? (m as MotionPref) : "system",
    text: (TEXT_SCALES as readonly number[]).includes(t) ? (t as TextScale) : 100,
    contrast: read(A11Y_KEYS.contrast) === "on",
    cvd: read(A11Y_KEYS.cvd) === "on",
  };
}
export function saveA11y(a: A11y) {
  write(A11Y_KEYS.motion, a.motion);
  write(A11Y_KEYS.text, String(a.text));
  write(A11Y_KEYS.contrast, a.contrast ? "on" : "off");
  write(A11Y_KEYS.cvd, a.cvd ? "on" : "off");
}

/**
 * The value of data-motion. "reduced" and "full" come from the accessibility choice. Otherwise the older
 * background choice (full, calm, off) decides, except that plain "full" reads as "system" so the
 * prefers-reduced-motion media rule can still apply.
 */
export function motionAttr(pref: MotionPref, bg: Motion): string {
  if (pref === "reduced") return "reduced";
  if (pref === "full") return "full";
  return bg === "full" ? "system" : bg;
}

/** Puts every accessibility attribute on the root element. */
export function applyA11y(a: A11y = loadA11y(), bg: Motion = loadMotion()) {
  const d = document.documentElement;
  d.dataset.motion = motionAttr(a.motion, bg);
  d.dataset.contrast = a.contrast ? "high" : "normal";
  d.dataset.cvd = a.cvd ? "safe" : "off";
  d.style.setProperty("--text-scale", String(a.text / 100));
}
/** Puts the background motion choice on the root element, where the backdrop CSS reads it. */
export function applyMotion(motion: Motion) {
  applyA11y(loadA11y(), motion);
}

export function loadSfxOn(): boolean {
  return read("zuno.sfx") !== "off";
}
export function saveSfxOn(on: boolean) {
  write("zuno.sfx", on ? "on" : "off");
}

export function loadLastTile(): string | null {
  return read(KEYS.lastTile);
}
export function saveLastTile(id: string) {
  write(KEYS.lastTile, id);
}

/**
 * A remembered game. It is only a shortcut: opening one always runs the full
 * validator again, and when the file text was too large to keep, the user is
 * asked to pick the file again.
 */
export interface RecentGame {
  id: string;
  gameType: string;
  filename: string;
  title: string;
  description: string;
  author: string;
  accentColor: string;
  backgroundPreset: BackgroundPreset;
  coverImage: string | null;
  summary: string;
  savedAt: number;
  text: string | null;
}

const MAX_RECENT = 6;
const MAX_KEPT_TEXT = 300_000;
const MAX_KEPT_COVER = 200_000;

export function loadRecent(): RecentGame[] {
  const raw = read(KEYS.recent);
  if (!raw) return [];
  try {
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.filter((r) => r && typeof r.id === "string" && typeof r.title === "string" && typeof r.filename === "string");
  } catch {
    return [];
  }
}

export function rememberGame(entry: Omit<RecentGame, "id" | "savedAt">): RecentGame[] {
  const id = `${entry.gameType}:${entry.filename}:${entry.title}`;
  const kept: RecentGame = {
    ...entry,
    id,
    savedAt: Date.now(),
    text: entry.text && entry.text.length <= MAX_KEPT_TEXT ? entry.text : null,
    coverImage: entry.coverImage && entry.coverImage.length <= MAX_KEPT_COVER ? entry.coverImage : null,
  };
  let list = [kept, ...loadRecent().filter((r) => r.id !== id)].slice(0, MAX_RECENT);
  // Storage can be full. Drop kept file text, oldest first, until it fits.
  while (!write(KEYS.recent, JSON.stringify(list))) {
    const idx = list.map((r) => r.text !== null || r.coverImage !== null).lastIndexOf(true);
    if (idx === -1) break;
    list = list.map((r, i) => (i === idx ? { ...r, text: null, coverImage: null } : r));
  }
  return list;
}

export function forgetGame(id: string): RecentGame[] {
  const list = loadRecent().filter((r) => r.id !== id);
  write(KEYS.recent, JSON.stringify(list));
  return list;
}

type DraftKind = "jeopardy" | "headbands";
const draftKey = (kind: DraftKind) => (kind === "headbands" ? KEYS.draftHeadbands : KEYS.draft);

export function loadDraft(kind: DraftKind = "jeopardy"): unknown {
  const raw = read(draftKey(kind));
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
export function saveDraft(draft: unknown, kind: DraftKind = "jeopardy"): boolean {
  return write(draftKey(kind), JSON.stringify(draft));
}
export function clearDraft(kind: DraftKind = "jeopardy") {
  try {
    localStorage.removeItem(draftKey(kind));
  } catch {
    /* ignore */
  }
}

/** First-run tour. Set once the tour has been finished or closed. */
export const TOUR_KEY = "zuno.tour.done";
export function loadTourDone(): boolean {
  return read(TOUR_KEY) === "1";
}
export function saveTourDone() {
  write(TOUR_KEY, "1");
}
