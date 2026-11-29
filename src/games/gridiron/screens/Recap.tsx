import { buildRecap } from "../gmRecap";
import { recordText } from "../gmLeague";
import type { SeasonRecap } from "../gmTypes";
import { Panel, TeamTag, useGm } from "./ui";
import "./recap.css";

const AWARDS: Array<[string, string]> = [["MVP", "MVP"], ["OPOY", "Offensive Player of the Year"], ["DPOY", "Defensive Player of the Year"], ["ROTY", "Rookie of the Year"], ["COY", "Coach of the Year"]];

/** Recap for a finished season. Falls back to a rebuilt recap for saves that predate recaps. */
export function recapFor(c: ReturnType<typeof useGm>["c"], year: number): SeasonRecap | null {
  const found = c.recaps?.find((r) => r.year === year);
  if (found) return found;
  const rec = c.history.find((h) => h.year === year);
  return rec ? buildRecap(c, rec) : null;
}

export function Recap({ year }: { year?: number }) {
  const { c, go } = useGm();
  const y = year ?? c.history[c.history.length - 1]?.year;
  const r = y === undefined ? null : recapFor(c, y);
  if (!r) return <Panel title="Season recap"><p className="gr-empty">Finish a season to see its recap.</p></Panel>;
  const [w, l, t] = r.userRecord;
  const champ = r.champion !== null ? c.teams[r.champion] : null;
  return (
    <div className="gr-stack gr-recap">
      <div className="gr-recap-top">
        <div>
          <p className="meta">{r.year} season</p>
          <h2 className="gr-recap-record num">{recordText({ w, l, t })}</h2>
          <p>{r.userFinish}</p>
          {champ && <p className="meta">Zuno Bowl champions: <TeamTag team={champ} full /></p>}
        </div>
        <div className="gr-grade" role="img" aria-label={`GM grade ${r.gmGrade}`}>
          <span className="meta">GM grade</span>
          <strong>{r.gmGrade}</strong>
        </div>
      </div>
      <div className="gr-grid2">
        <Panel title="Awards">
          <ul className="gr-list">
            {AWARDS.map(([k, label]) => {
              const a = r.awards[k];
              if (!a) return null;
              const mine = a.teamId === c.userTeam;
              return (
                <li key={k}>
                  <span className="meta">{label}</span> <span className={mine ? "gr-recap-mine" : ""}>{a.name}</span>
                  {mine && <span className="meta"> · your team</span>}
                </li>
              );
            })}
          </ul>
        </Panel>
        <Panel title="Team leaders">
          {r.leaders.length ? (
            <ul className="gr-list">
              {r.leaders.map((x) => (
                <li key={x.stat}>
                  <span className="meta">{x.stat}</span> {x.name} <span className="num">{x.value}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="gr-empty">Leader stats were not saved for this season.</p>
          )}
        </Panel>
      </div>
      <Panel title="Moments">
        <ul className="gr-list">{r.moments.map((m, i) => <li key={i}>{m}</li>)}</ul>
      </Panel>
      <div className="gr-call-row">
        <button type="button" className="btn btn-primary" onClick={() => go("hub")}>Continue</button>
        <button type="button" className="btn btn-quiet" onClick={() => go("history")}>All seasons</button>
      </div>
    </div>
  );
}
