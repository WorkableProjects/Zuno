import type { LucideIcon, LucideProps } from "lucide-react";

/** A helmet with a club's letters on it, drawn the way the other emblems are, so it can stand wherever they do. */
export function helmetOf(abbr: string): LucideIcon {
  const Helmet = ({ size = 24, color = "currentColor", strokeWidth = 2, absoluteStrokeWidth: _a, fillOpacity, ref: _r, ...p }: LucideProps) => (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" {...p}>
      <path fillOpacity={fillOpacity} d="M11.500 3C6 3 2.500 7 2.500 12.300c0 2.500.7 4.700 1.700 6.200H10l1-3.300h10v-2.700C21 7 17 3 11.500 3z" />
      <path fill="none" d="M15.500 15.200v5.300h6M15.500 18h5.800" />
      <text x="11.800" y="12.600" textAnchor="middle" fontSize={abbr.length > 2 ? 6.6 : 7.8} fontWeight="800" fontFamily="var(--font-ui, sans-serif)" fill={color} stroke="none">{abbr}</text>
    </svg>
  );
  return Helmet as unknown as LucideIcon;
}
