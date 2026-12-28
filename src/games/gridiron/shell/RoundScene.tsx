/** The start of each playoff round and the crowning of a champion. Every round is a bigger show than the last. */
import { BOWL, LEVEL } from "../gmWords";
import type { CSSProperties } from "react";
import type { Career } from "../gmTypes";
import type { SceneSpec } from "./motion";
import { Mark } from "./parts";
import { bracketOf, playoffGames, ROUND_TITLE, statusLine, type Round } from "./bracket";
import { teamVars } from "./theme";

export interface RoundSceneData { round: Round }
export interface CrownSceneData { champion: number; year: number; score: string; over: number }
const HOW: Record<Round, [full: number, short: number, title: string]> = { WC: [5600, 2600, "Wild Card"], DIV: [6000, 2600, "Divisional"], CONF: [7000, 3000, "Championship Sunday"], get BOWL(): [number, number, string] { return [10500, 4200, BOWL]; } };

export const roundScene = (round: Round, summary: string): SceneSpec => ({ id: `round-${round}`, full: HOW[round][0], short: HOW[round][1], summary, data: { round } satisfies RoundSceneData });
export const crownScene = (d: CrownSceneData, name: string): SceneSpec => ({ id: "crowned", full: 7000, short: 3200, summary: `${name} win the ${d.year} ${BOWL}, ${d.score}.`, data: d });

type At = (ms: number) => number;
const Banks = ({ at }: { at: At }) => <div className="rs-banks">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} data-in={`fade ${at(150 + i * 260)} 120`}>{Array.from({ length: 10 }, (_, k) => <b key={k} />)}</i>)}</div>;
const Foil = ({ cols }: { cols: string[] }) => <div className="gx-sc-confetti">{Array.from({ length: 80 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 101}%`, background: cols[i % cols.length], animationDelay: `${(i * 173) % 2600}ms`, animationDuration: `${2600 + (i * 311) % 2200}ms` }} />)}</div>;

export function RoundScene({ d, c, at, still }: { d: RoundSceneData; c: Career; at: At; still: boolean }) {
  const { round } = d, b = bracketOf(c), games = playoffGames(c).filter((g) => g.round === round), title = LEVEL === "pro" ? HOW[round][2] : ROUND_TITLE[round];
  if (!b || !games.length) return null;
  const words = title.split(" ");
  if (round === "BOWL") {
    const g = games[0], a = c.teams[g.away], h = c.teams[g.home];
    return (
      <div className="rs is-BOWL">
        <Banks at={at} />
        <div className="rs-half is-away" style={teamVars(a)} data-in={`left ${at(2000)} 520`}><Mark team={a} size={420} /><b>{a.name}</b></div>
        <div className="rs-half is-home" style={teamVars(h)} data-in={`right ${at(2000)} 520`}><Mark team={h} size={420} /><b>{h.name}</b></div>
        <div className="rs-plate" data-in={`slam ${at(3600)} 420`}><i /><h2><span>{BOWL.split(" ")[0]}</span><span>{BOWL.split(" ")[1]}</span></h2><i /></div>
        <p data-in={`up ${at(4500)} 500`}>{c.year} season. {statusLine(c, c.userTeam)}</p>
        {!still && <Foil cols={["#d9b65b", "#f8f1dc", "#a98a3a", a.colors[0], h.colors[0]]} />}
      </div>
    );
  }
  return (
    <div className={`rs is-${round}`}>
      {round === "CONF" && <><i className="rs-metal is-0" data-in={`left 0 560`} /><i className="rs-metal is-1" data-in={`right 0 560`} /></>}
      <div className="rs-yards">{Array.from({ length: 11 }, (_, i) => <i key={i} data-in={`up ${at(i * 45)} 420`} />)}</div>
      <h2 style={{ "--n": Math.max(...words.map((w) => w.length)) } as CSSProperties}>{words.map((w, i) => <span key={w} data-in={`slam ${at(500 + i * 360)} 380`}>{w}</span>)}</h2>
      <div className="rs-games">{games.map((g, i) => <div key={g.id} className={g.home === c.userTeam || g.away === c.userTeam ? "is-mine" : ""} data-in={`${c.teams[g.home].conf ? "right" : "left"} ${at(1500 + i * 170)} 460`}><span style={teamVars(c.teams[g.away])}><i>{b.seeds[g.away]}</i><Mark team={c.teams[g.away]} size={70} /><b>{c.teams[g.away].name}</b></span><span style={teamVars(c.teams[g.home])}><i>{b.seeds[g.home]}</i><Mark team={c.teams[g.home]} size={70} /><b>{c.teams[g.home].name}</b></span></div>)}</div>
      <p data-in={`fade ${at(2900)}`}>{statusLine(c, c.userTeam)}</p>
    </div>
  );
}

/** Another club wins it. Your own title has a scene of its own. */
export function CrownScene({ d, c, at, still }: { d: CrownSceneData; c: Career; at: At; still: boolean }) {
  const t = c.teams[d.champion];
  return (
    <div className="rs is-crown" style={teamVars(t)}>
      <div className="rs-crown-mark" data-in={`grow ${at(200)} 700`}><Mark team={t} size={360} /></div>
      <h2 style={{ "--n": Math.max(9, t.name.length) } as CSSProperties}><span data-in={`slam ${at(1100)} 420`}>{t.name}</span></h2>
      <p data-in={`fade ${at(1700)}`}>{d.year} champions. {d.score} over the {c.teams[d.over].name}.</p>
      {!still && <Foil cols={[t.colors[0], t.colors[1], "#d9b65b", "#f2f4f1"]} />}
    </div>
  );
}
