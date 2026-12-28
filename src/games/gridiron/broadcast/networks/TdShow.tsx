/** A score, over the whole picture: the word in rows that light up letter by letter, the club in the package's own shape, and then the man who did it. */
import type { CSSProperties } from "react";
import type { Team } from "../../gmTypes";
import { TeamLogo } from "../../screens/ui";
import { portraitUrl } from "../../shell/portrait";
import type { BugEvent } from "../bugEvents";
import { LOOK } from "../hook/Hook";
import type { Package } from "../hook/plan";
import "./tdShow.css";

const v = (o: Record<string, string | number>) => o as CSSProperties;
export function TdShow({ e, team, pack }: { e: BugEvent; team: Team; pack: Package }) {
  const look = LOOK[pack], word = e.title.toUpperCase(), man = e.man, facts = [e.how, e.detail].filter(Boolean);
  const shapes = (from: string) => <svg className={from} viewBox="-400 -225 800 450" preserveAspectRatio="xMidYMid slice">{[5.2, 4.3, 3.4, 2.5, 1.7].map((k, i) => <g key={k} style={v({ "--k": k, "--i": i })}><path d={look.shape} /></g>)}</svg>;
  return (
    <div className="td-show" data-pack={pack} data-man={man ? "" : undefined} style={v({ "--lean": `${look.lean}deg`, "--len": word.length })}>
      <div className="td-rows">{[0, 1, 2].map((r) => <strong key={r} data-r={r}>{[...word].map((ch, i) => <b key={i} style={v({ "--i": i, "--at": (i * 5 + r * 3) % 9 })}>{ch === " " ? "\u00a0" : ch}</b>)}</strong>)}</div>
      <div className="td-club">{shapes("is-in")}<span><TeamLogo team={team} size={340} /></span></div>
      <div className="td-man">
        {shapes("is-back")}<span className="td-ghost"><TeamLogo team={team} size={420} /></span>
        {man && <img src={portraitUrl(man, team.colors)} alt="" />}
        <div className="td-say"><small>{word}</small>{man ? <strong style={v({ "--n": man.last.length })}><i>{man.first}</i>{man.last}</strong> : <strong style={v({ "--n": team.name.length })}><i>{team.city}</i>{team.name}</strong>}{man && <em>{man.pos} {man.num}, {team.name}</em>}{facts.map((f) => <span key={f}>{f}</span>)}</div>
      </div>
    </div>
  );
}
