/** What a playoff week puts on: the band under the header and the scenery behind the screens. Each round adds to the last, and the Zuno Bowl takes over. */
import { BOWL, LEVEL } from "../gmWords";
import { memo, type CSSProperties } from "react";
import type { Career } from "../gmTypes";
import { Mark } from "./parts";
import { halfOf, bracketOf, confName, eventOf, playoffGames, standingOf, winnerOf, type Round } from "./bracket";
import { teamVars } from "./theme";

const WORD: Record<Round, string> = { get WC() { return LEVEL === "pro" ? "Wild Card weekend" : "First round"; }, get DIV() { return LEVEL === "pro" ? "Divisional weekend" : "Quarterfinals"; }, get CONF() { return LEVEL === "pro" ? "Championship Sunday" : "Semifinals"; }, get BOWL() { return BOWL; } };
const PAINT: Record<Round, string> = { get WC() { return LEVEL === "pro" ? "Wild Card" : "First round"; }, get DIV() { return LEVEL === "pro" ? "Divisional" : "Quarterfinal"; }, get CONF() { return LEVEL === "pro" ? "Championship" : "Semifinal"; }, get BOWL() { return BOWL; } };
const LINE: Record<Round, string> = { WC: "Lose and go home", DIV: "Eight teams, four games", get CONF() { return `Two trips to the ${BOWL}`; }, BOWL: "One game for the title" };

/** A row of every club in the field. The ones that are out are struck off, so the band itself counts down. */
export function EventBand({ event, c, here, onOpen }: { event: Round; c: Career; here: boolean; onOpen: () => void }) {
  const b = bracketOf(c)!;
  const bowl = event === "BOWL" ? b.slots.find((s) => s.round === "BOWL")!.game : null;
  const over = !eventOf(c), champ = b.champion;
  if (bowl) {
    const side = (id: number, x: 0 | 1) => <span className={`ev-club is-${x === 0 ? "home" : "away"}${champ !== null && champ !== id ? " is-out" : ""}`} style={teamVars(c.teams[id])}><Mark team={c.teams[id]} size={64} /><b>{c.teams[id].name}</b>{bowl.result && <strong>{bowl.result.score[x]}</strong>}</span>;
    return (
      <button type="button" className="gx-event is-bowl" onClick={onOpen} aria-current={here ? "true" : undefined} aria-label={`${BOWL}, ${c.year} season. ${c.teams[bowl.away].name} against ${c.teams[bowl.home].name}. ${champ !== null ? `${c.teams[champ].name} are champions. ` : ""}Open the bracket`}>
        {side(bowl.away, 1)}
        <span className="ev-word"><strong>{BOWL}</strong><i>{over && champ !== null ? `${c.year} champions: ${c.teams[champ].name}` : `${c.year}. ${LINE.BOWL}`}</i></span>
        {side(bowl.home, 0)}
      </button>
    );
  }
  const ids = Object.keys(b.seeds).map(Number).sort((x, y) => b.seeds[x] - b.seeds[y]);
  const row = (x: 0 | 1) => <span className={`ev-crests is-${x}`}>{ids.filter((id) => halfOf(c, id) === x).map((id) => <span key={id} className={`${standingOf(c, id, b).state === "out" ? "is-out" : ""}${id === c.userTeam ? " is-you" : ""}`}><Mark team={c.teams[id]} size={30} /></span>)}</span>;
  const done = playoffGames(c).filter((g) => g.round === event && winnerOf(g) !== null).length, all = playoffGames(c).filter((g) => g.round === event).length;
  return (
    <button type="button" className={`gx-event is-${event}`} onClick={onOpen} aria-current={here ? "true" : undefined} aria-label={`${WORD[event]}. ${LINE[event]}. ${done} of ${all} games final. Open the bracket`}>
      {row(0)}
      <span className="ev-word"><strong>{WORD[event]}</strong><i>{done ? `${done} of ${all} games final` : event === "CONF" ? LEVEL === "pro" ? `${confName(0)} and ${confName(1)} titles` : LINE[event] : LINE[event]}</i></span>
      {row(1)}
    </button>
  );
}

/** Fixed places for the foil: [left %, size, turn, seconds, delay]. */
const FOIL = Array.from({ length: 26 }, (_, i) => [(i * 38.2) % 100, 7 + (i % 4) * 4, (i * 97) % 360, 9 + ((i * 13) % 8), -((i * 29) % 16)] as const);

/** Painted on the stadium behind the menus. Flat field paint, plus moving light for the bigger weeks. */
export const EventScenery = memo(function EventScenery({ event, quiet, c }: { event: Round; quiet: boolean; c: Career }) {
  const g = event === "BOWL" ? playoffGames(c).find((x) => x.round === "BOWL") : null;
  return (
    <div className={`gx-dress is-${event}${quiet ? " is-quiet" : ""}`} aria-hidden="true" style={g ? ({ "--a": c.teams[g.away].colors[0], "--b": c.teams[g.home].colors[0] } as CSSProperties) : undefined}>
      {event === "CONF" && <><i className="ds-half is-0" /><i className="ds-half is-1" /></>}
      {event === "BOWL" && <><i className="ds-half is-0" /><i className="ds-half is-1" /></>}
      {event !== "WC" && [0, 1, 2, 3].slice(0, event === "DIV" ? 2 : 4).map((i) => <i key={i} className="ds-beam" style={{ "--i": i } as CSSProperties} />)}
      <div className="ds-turf">
        <i className="ds-lines" />
        <span className="ds-paint" style={{ "--n": PAINT[event].length } as CSSProperties}>{PAINT[event]}</span>
      </div>
      {event === "BOWL" && <div className="ds-foil">{FOIL.map(([x, s, r, t, d], i) => <i key={i} style={{ left: `${x}%`, width: s, height: s * 1.7, "--r": `${r}deg`, animationDuration: `${t}s`, animationDelay: `${d}s` } as CSSProperties} />)}</div>}
    </div>
  );
});
