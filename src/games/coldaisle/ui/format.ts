/**
 * Deterministic number formatting for Cold Aisle HUD and plates.
 * Reads values strictly from View; never computes simulation rules.
 */
const SUFFIXES = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc"] as const;

export function formatNum(n: number, notation: "short" | "scientific" = "short"): string {
  if (!Number.isFinite(n)) return "0";
  const abs = Math.abs(n);
  if (abs === 0) return "0";
  if (notation === "scientific" && abs >= 1000) return n.toExponential(2);
  if (abs < 1000) return abs < 10 ? n.toFixed(abs % 1 === 0 ? 0 : 1) : Math.round(n).toString();
  let tier = Math.floor(Math.log10(abs) / 3);
  if (tier >= SUFFIXES.length) return n.toExponential(2);
  const scaled = n / Math.pow(1000, tier);
  const digits = Math.abs(scaled) >= 100 ? 0 : Math.abs(scaled) >= 10 ? 1 : 2;
  return `${scaled.toFixed(digits)}${SUFFIXES[tier]}`;
}

export function formatMoney(n: number, notation: "short" | "scientific" = "short"): string {
  if (n < 0) return `-$${formatNum(Math.abs(n), notation)}`;
  return `$${formatNum(n, notation)}`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}
