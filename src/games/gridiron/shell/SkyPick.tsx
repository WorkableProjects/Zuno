/** Picking the weather: the same list on the page before a game and, with God Mode, during one. Each sky moves the way it would. */
import type { CSSProperties } from "react";
import { Check, CloudRain, CloudSun, Snowflake, Sun, Wind } from "lucide-react";
import { OPEN_SKIES } from "../gmEngine";
import { dayNote, dayOf } from "../gmSky";
import type { Weather } from "../gmTypes";
import "./skyPick.css";

const ICON = { Clear: Sun, Rain: CloudRain, Snow: Snowflake, Wind } as const;
export type OpenSky = (typeof OPEN_SKIES)[number];
export const SkyIcon = ({ sky }: { sky: Weather }) => { const I = ICON[sky as OpenSky] ?? CloudSun; return <I className={`sp-icon is-${sky.toLowerCase()}`} aria-hidden="true" />; };
/** What each of them would really be in this game: rain can be a drizzle or a thunderstorm, and that belongs to the day. */
export const skyWords = (sky: Weather, seed: number, week: number) => { const d = dayOf(sky, seed, week); return { name: d.label, note: dayNote(d) ?? "Nothing in the way of the ball." }; };
export function SkyPick({ value, seed, week, roof, forecast, onPick, className = "sp-row" }: { value: Weather | undefined; seed: number; week: number; roof: boolean; /** Before a game the forecast can be left as it is. */ forecast?: string; onPick: (sky: OpenSky | undefined) => void; className?: string }) {
  if (roof) return <p className="sp-roof">This stadium has a roof. The weather stays outside.</p>;
  const row = (sky: OpenSky | undefined, name: string, note: string, i: number) => (
    <button key={sky ?? "auto"} type="button" role="radio" aria-checked={value === sky} className={className} style={{ "--i": i } as CSSProperties} {...(value === sky ? { "data-nav-default": "" } : {})} onClick={() => onPick(sky)}>
      {sky ? <SkyIcon sky={sky} /> : <CloudSun className="sp-icon" aria-hidden="true" />}<span className="mu-two sp-two"><b>{name}</b><small>{note}</small></span>{value === sky && <Check aria-hidden="true" />}
    </button>
  );
  return (
    <div className="gsp" role="radiogroup" aria-label="Weather">
      {forecast !== undefined && row(undefined, "Leave it to the sky", `Forecast: ${forecast}`, 0)}
      {OPEN_SKIES.map((s, i) => { const w = skyWords(s, seed, week); return row(s, s, w.name === s ? w.note : `${w.name}. ${w.note}`, i + 1); })}
    </div>
  );
}
