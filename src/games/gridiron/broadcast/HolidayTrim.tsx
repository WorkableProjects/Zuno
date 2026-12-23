/** What a holiday hangs on the scorebug: a band along the top, something under it, a badge in the middle, and corners. All drawn here. */
import type { CSSProperties, ReactNode } from "react";
import { HOLIDAYS, type ThemeId } from "./themes";

const Pumpkin = () => (
  <>
    <path d="M20 9c-1-4 1-7 5-8l1 3c-3 1-3 3-3 5z" fill="#4E6B2B" />
    <ellipse cx="10.500" cy="22" rx="8.500" ry="12" fill="#C9560F" /><ellipse cx="29.500" cy="22" rx="8.500" ry="12" fill="#C9560F" /><ellipse cx="20" cy="22" rx="10" ry="13" fill="#EC7A1C" />
    <path className="day-glow" d="M9 19l6-5 2 6zM31 19l-6-5-2 6zM8 24c4 2 6 1 8 0l2 3 2-2 2 2 2-3c2 1 4 2 8 0-2 7-7 10-12 10S10 31 8 24z" fill="#FFD75A" />
  </>
);
const BADGE: Partial<Record<ThemeId, ReactNode>> = {
  halloween: <Pumpkin />,
  christmas: (
    <>
      <path d="M19 20C10 22 4 17 2 9c3 2 5 1 6-1 2 3 5 3 7 1 0 4 2 6 5 6zM21 20c9 2 15-3 17-11-3 2-5 1-6-1-2 3-5 3-7 1 0 4-2 6-5 6zM20 21c-6 3-8 9-6 16 2-2 4-2 6 0 2-2 4-2 6 0 2-7 0-13-6-16z" fill="#1E7A45" stroke="#0E3A22" strokeWidth="1" />
      <circle cx="16" cy="20" r="4.200" fill="#D8333F" /><circle cx="24" cy="20" r="4.200" fill="#D8333F" /><circle cx="20" cy="15" r="4.200" fill="#E9505A" /><circle cx="18.800" cy="13.800" r="1.200" fill="#fff" />
    </>
  ),
  thanksgiving: (
    <>
      {[-60, -36, -12, 12, 36, 60].map((r, i) => <path key={r} d="M20 26C14 18 15 8 20 1c5 7 6 17 0 25z" transform={`rotate(${r} 20 28)`} fill={["#8E3B1B", "#C0561F", "#D9A441", "#C0561F", "#D9A441", "#8E3B1B"][i]} stroke="#3A2010" strokeWidth="0.800" />)}
      <ellipse cx="20" cy="29" rx="8" ry="9" fill="#6B3F20" /><circle cx="20" cy="20" r="4.400" fill="#7E4C28" /><path d="M20 21l4 1.500-4 2z" fill="#E8B23A" /><path d="M19 24c-1 3 0 4 1 4s2-1 1-4z" fill="#C4252F" /><circle cx="18.700" cy="19" r="0.900" fill="#fff" />
    </>
  ),
  stpatricks: (
    <>
      <path d="M22 22c1 6 3 11 8 16" stroke="#0E5A2B" strokeWidth="3" fill="none" strokeLinecap="round" />
      {[0, 90, 180, 270].map((r) => <path key={r} d="M20 20C11 17 8 9 12 5c3-3 7-1 8 3 1-4 5-6 8-3 4 4 1 12-8 15z" transform={`rotate(${r + 45} 20 20)`} fill="#2FA35A" stroke="#0E5A2B" strokeWidth="1" />)}
      <circle cx="20" cy="20" r="2.200" fill="#E8C25A" />
    </>
  ),
  july4: (
    <>
      <circle cx="20" cy="20" r="19" fill="#F4F5F1" /><circle cx="20" cy="20" r="16.500" fill="#C4232F" /><circle cx="20" cy="20" r="13" fill="#F4F5F1" /><circle cx="20" cy="20" r="11" fill="#1F3F8F" />
      <path d="M20 10.500l2.700 6.600 7.100.5-5.400 4.600 1.700 6.900-6.100-3.700-6.100 3.700 1.700-6.900-5.400-4.600 7.100-.5z" fill="#fff" />
    </>
  ),
};
const Bat = () => <path d="M20 9l2-4 1 3c3 0 7-3 15-3-4 3-4 7-4 10-3-2-6-1-7 1-2-1-4 0-7 4-3-4-5-5-7-4-1-2-4-3-7-1 0-3 0-7-4-10 8 0 12 3 15 3l1-3z" fill="currentColor" />;

export function HolidayTrim({ id }: { id: ThemeId }) {
  if (!HOLIDAYS.has(id)) return null;
  const v = (o: Record<string, string | number>) => o as CSSProperties;
  return (
    <div className={`day is-${id}`} aria-hidden="true">
      <i className="day-top" />
      <i className="day-under" />
      {id === "halloween" && [0, 1, 2].map((i) => <svg key={i} className="day-bat" viewBox="0 0 40 20" style={v({ "--i": i })}><Bat /></svg>)}
      {id === "july4" && [0, 1, 2].map((i) => (
        <svg key={i} className="day-burst" viewBox="-20 -20 40 40" style={v({ "--i": i })}>{Array.from({ length: 12 }, (_, k) => <path key={k} d="M0 -5V-18" transform={`rotate(${k * 30})`} stroke={["#F4F5F1", "#FF5A63", "#7FA4FF"][(k + i) % 3]} strokeWidth="2" strokeLinecap="round" />)}</svg>
      ))}
      <svg className="day-badge" viewBox="0 0 40 40">{BADGE[id]}</svg>
    </div>
  );
}
/** The same badge, big, for the boards. */
export const HolidayBadge = ({ id, className }: { id: ThemeId; className?: string }) => <svg className={className} viewBox="0 0 40 40" aria-hidden="true">{BADGE[id]}</svg>;
