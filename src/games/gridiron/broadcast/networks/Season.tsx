/**
 * A holiday or a playoff round, worn by whatever is on the screen. The shapes are the day's own; what they are made of belongs to the
 * package: cut from steel, drawn with the analyst's pen, bent out of neon, stuck on like stickers, piled up along the bottom.
 */
import type { CSSProperties } from "react";
import { ORNAMENT } from "../marks";
import { showOf, type Theme } from "../themes";
import { roundMark } from "./stations";
import "./season.css";

export type Where = "td" | "gate" | "gen" | "scores" | "open" | "studio";
const COUNT: Record<Where, number> = { td: 16, gate: 12, gen: 5, scores: 10, open: 16, studio: 12 };
export function SeasonDress({ theme, where }: { theme: Theme; where: Where }) {
  if (theme.id === "regular") return null;
  const d = ORNAMENT[theme.id] ?? ORNAMENT.july4, mark = where === "gen" || where === "scores" ? null : roundMark(theme.id, theme.conf ?? 0);
  return (
    <div className={`sz is-${where}`} data-pack={showOf(theme)} data-season={theme.id} aria-hidden="true" style={{ "--sa": theme.trim, "--sb": theme.trim2 } as CSSProperties}>
      <i className="sz-wire" />
      {Array.from({ length: COUNT[where] }, (_, i) => <span key={i} style={{ "--i": i, "--x": `${(i * 61.8 + 7) % 100}%`, "--r": ((i * 37) % 19) / 19, "--n": COUNT[where] } as CSSProperties}><svg viewBox="0 0 40 40"><path pathLength={1} d={d} /></svg></span>)}
      {mark && <img src={mark} alt="" />}
    </div>
  );
}
