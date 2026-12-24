/** What a station of NFL mode puts in the middle of its transitions: the mark of the playoff round, the day's badge, or its own name. */
import { HolidayBadge } from "../HolidayTrim";
import { HOLIDAYS, type Theme } from "../themes";
import { roundMark, STATIONS } from "./stations";

export function NetMark({ theme }: { theme: Theme }) {
  if (!theme.tv) return null;
  const mark = roundMark(theme.id, theme.conf ?? 0);
  return (
    <span className={`net-mark is-${theme.tv}`}>
      {mark ? <img src={mark} alt="" /> : HOLIDAYS.has(theme.id) ? <HolidayBadge id={theme.id} /> : null}
      <b>{STATIONS[theme.tv].name}</b>
    </span>
  );
}
