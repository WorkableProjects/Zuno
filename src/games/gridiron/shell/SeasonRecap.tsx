/** The season in review. */
import { BOWL } from "../gmWords";
import { buildRecap } from "../gmRecap";
import { recordText } from "../gmLeague";
import type { Career, SeasonRecap as Recap } from "../gmTypes";
import { Btn, Club, Empty, Mark, PlayerName, Portrait, Slab, Title, useDeal } from "./parts";
import { Trophy } from "./Scenes";
import { teamVars } from "./theme";
import { useGm } from "../screens/ui";

const AWARDS: Array<[string, string]> = [["MVP", "MVP"], ["OPOY", "Offensive Player of the Year"], ["DPOY", "Defensive Player of the Year"], ["ROTY", "Rookie of the Year"], ["COY", "Coach of the Year"]];

/** Recap for a finished season. Falls back to a rebuilt one for saves that predate recaps. */
export function recapFor(c: Career, year: number): Recap | null {
  const found = c.recaps?.find((r) => r.year === year);
  if (found) return found;
  const rec = c.history.find((h) => h.year === year);
  return rec ? buildRecap(c, rec) : null;
}

export function SeasonRecap({ year }: { year?: number }) {
  const { c, go } = useGm();
  const root = useDeal(`${year}`, 130);
  const y = year ?? c.history[c.history.length - 1]?.year;
  const r = y === undefined ? null : recapFor(c, y);
  if (!r) return <div className="gx-page"><Title>Season recap</Title><Empty>Finish a season to see its recap.</Empty></div>;
  const [w, l, t] = r.userRecord;
  const champ = r.champion !== null ? c.teams[r.champion] : null;
  const won = r.champion === c.userTeam;
  const me = c.teams[c.userTeam];
  return (
    <div className="gx-page gx-recap" ref={root}>
      <Title>{r.year} season recap</Title>
      <section className="gx-recap-top" data-deal>
        {won ? <Trophy size={210} /> : <Mark team={me} size={190} />}
        <div><strong>{recordText({ w, l, t })}</strong><p>{r.userFinish}.</p>{champ && !won && <p className="gx-dim">The <Club team={champ} full /> won the {BOWL}.</p>}</div>
        <div className="gx-grade" role="img" aria-label={`Grade ${r.gmGrade}`}><span>{c.level ? "Coach grade" : "GM grade"}</span><b>{r.gmGrade}</b></div>
      </section>
      <div className="gx-recap-grid">
        <Slab title="Moments"><ol className="gx-moments">{r.moments.map((m, i) => <li key={i} data-deal>{m}</li>)}</ol></Slab>
        <Slab title="Team leaders">{r.leaders.length ? r.leaders.map((x) => { const p = c.players[x.playerId]; return <div key={x.stat} className="gx-lrow" data-deal>{p && <Portrait player={p} size={54} plate />}<span>{p ? <PlayerName p={p} /> : x.name}<i>{x.stat}</i></span><strong>{x.value}</strong></div>; }) : <Empty>Leader stats were not saved for this season.</Empty>}</Slab>
        <Slab title="Awards">{AWARDS.map(([k, label]) => { const a = r.awards[k]; if (!a) return null; const p = a.playerId !== null ? c.players[a.playerId] : undefined, tm = a.teamId !== null ? c.teams[a.teamId] : undefined; return <div key={k} className={`gx-lrow${a.teamId === c.userTeam ? " is-mine" : ""}`} data-deal style={tm ? teamVars(tm) : undefined}>{p ? <Portrait player={p} size={54} plate /> : tm ? <Mark team={tm} size={54} /> : null}<span>{p ? <PlayerName p={p} /> : a.name}<i>{label}{a.teamId === c.userTeam ? ", your team" : ""}</i></span></div>; })}</Slab>
      </div>
      <div className="gx-row"><Btn look="main" onClick={() => go("gameday")}>Continue</Btn><Btn look="quiet" onClick={() => go("history")}>All seasons</Btn></div>
    </div>
  );
}
