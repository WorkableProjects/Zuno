/** Which startup plays, and what is special about today. Kept apart from the show, so that it can be tested by itself. */
export type BootChoice = "full" | "short" | "off";
const KEY = "zuno.boot", DAY_KEY = "zuno.boot.day", PLAT_KEY = "zuno.boot.platinums";
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable: it asks again next time */ } };

export const loadBoot = (): BootChoice => { const v = read(KEY); return v === "short" || v === "off" ? v : "full"; };
export const saveBoot = (v: BootChoice) => write(KEY, v);
const dayOf = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

/** The full one once a day; after that, and when only the player changes, the short one. */
export function bootNow(again: boolean, now = new Date()): BootChoice {
  const v = loadBoot();
  return v === "full" && (again || read(DAY_KEY) === dayOf(now)) ? "short" : v;
}
export const bootSeen = (now = new Date()) => write(DAY_KEY, dayOf(now));

/** What else flies past today, or "": the season's sign, or a trophy when a platinum was earned since the last time. */
export function specialOf(now: Date, platinums: number): string {
  const before = Number(read(PLAT_KEY) ?? platinums);
  write(PLAT_KEY, String(platinums));
  if (platinums > before) return "🏆";
  const m = now.getMonth() + 1, d = now.getDate();
  if ((m === 12 && d >= 30) || (m === 1 && d <= 2)) return "🎆";
  if (m === 12 && d >= 18) return "❄️";
  if (m === 10 && d >= 25) return "🎃";
  if (m === 2 && d === 14) return "❤️";
  if (m === 7 && d === 4) return "🎇";
  if (m === 4 && d === 1) return "🐟";
  return "";
}
/** The tune: Zuno's own, or, with something held down while it starts, one of the two others. */
export function tuneOf(held: ReadonlySet<string>): 0 | 1 | 2 {
  if (held.has("z") || held.has("fingers") || held.has("shoulderL")) return 1;
  if (held.has("m") || held.has("shoulderR")) return 2;
  return 0;
}
