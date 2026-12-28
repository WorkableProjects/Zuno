/** NFL mode: the season worn by whatever is on screen: the round's mark, or a drift of the day's own shapes, over boards, lineups and replays. */
import type { CSSProperties } from "react";
import { ORNAMENT } from "../marks";
import { HOLIDAYS, type Theme } from "../themes";
import { roundMark } from "./stations";

export function SeasonMark({ theme, lane }: { theme: Theme; lane: "show" | "card" | "replay" | "unit" }) {
  const mark = roundMark(theme.id, theme.conf ?? 0), day = HOLIDAYS.has(theme.id);
  return (
    <div className={`gsn is-${lane}`} data-season={theme.id} aria-hidden="true">
      {lane === "show" && <><i className="gsn-top" /><i className="gsn-low" /></>}
      {mark && <img src={mark} alt="" />}
      {day && lane !== "card" && Array.from({ length: lane === "show" ? 14 : 7 }, (_, i) => <svg key={i} viewBox="0 0 40 40" style={{ "--i": i, "--x": `${(i * 61.8) % 100}%`, "--k": 0.6 + ((i * 37) % 10) / 14 } as CSSProperties}><path d={ORNAMENT[theme.id]} /></svg>)}
      {theme.id === "bowl" && lane !== "card" && Array.from({ length: 18 }, (_, i) => <b key={i} style={{ "--i": i, "--x": `${(i * 61.8) % 100}%` } as CSSProperties} />)}
    </div>
  );
}
