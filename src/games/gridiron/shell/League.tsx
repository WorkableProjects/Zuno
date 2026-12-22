/** League: standings, bracket, scores, leaders, awards, seasons, the Hall and the record book. */
import { useMemo, useState } from "react";
import { Eye } from "lucide-react";
import { leaders, playoffSeedMap } from "../gmCareer";
import { computeStandings, CONF_NAMES, DIV_NAMES, divisionOrder, playoffSeeds, recordText } from "../gmLeague";
import type { Player, ScheduledGame, StatLine } from "../gmTypes";
import { Score } from "./Gameday";
import { Btn, Choice, Club, Empty, Mark, PlayerName, Portrait, Scroller, Slab, Title, useClimb, useDeal, useOpenPlayer, useShell } from "./parts";
import { plural, roundLabel, table } from "./selectors";
import { Trophy } from "./Scenes";
import { teamVars } from "./theme";
import { useGm } from "../screens/ui";

export function Standings() {
  const { c } = useGm();
  const st = table(c);
  const played = c.schedule.some((g) => g.result);
  const seeds = c.phase === "playoffs" || c.week > 10 || c.week === 0 ? playoffSeedMap(c) : {};
  const mine = c.teams[c.userTeam].conf;
  const [conf, setConf] = useState<number>(mine);
  return (
    <div className="gx-page">
      <Title note={<Choice small label="Conference" value={conf} options={[[0, CONF_NAMES[0]], [1, CONF_NAMES[1]]]} onChange={setConf} />}>Standings</Title>
      {!played && <p className="gx-dim">No games played yet. Records fill in after week 1.</p>}
      <div className="gx-divs">{[0, 1, 2, 3].map((d) => <Division key={`${conf}${d}`} conf={conf} d={d} seeds={seeds} order={divisionOrder(conf, d, c.teams, st, c.schedule, c.seed)} />)}</div>
      <ul className="gx-legend" aria-label="Legend">
        <li><b className="gx-seed">1</b>Playoff seed. {Object.keys(seeds).length ? "Teams without a number are outside the field." : "Seeds show from week 11."}</li>
        <li>Ties break by head to head, division record, common games, conference record, then points. Seven teams in each conference make it and the top seed rests a week.</li>
      </ul>
    </div>
  );
}

function Division({ conf, d, seeds, order }: { conf: number; d: number; seeds: Record<number, number>; order: number[] }) {
  const { c, go } = useGm();
  const st = table(c);
  const root = useClimb(`${c.seed}-${conf}-${d}`, order.map(String));
  return (
    <section className="gx-slab gx-div" ref={root}>
      <Scroller label={`${CONF_NAMES[conf]} ${DIV_NAMES[d]} standings`}>
        <table className="gx-table"><caption>{DIV_NAMES[d]}</caption><thead><tr><th>Team</th><th className="is-n">W-L</th><th className="is-n">Div</th><th className="is-n">For</th><th className="is-n">Against</th><th className="is-n">Streak</th></tr></thead>
          <tbody>{order.map((id) => { const s = st[id], me = id === c.userTeam; return (
            <tr key={id} data-climb={id} className={me ? "is-you" : ""} style={teamVars(c.teams[id])}>
              <td>{me ? <span className="gx-club"><Mark team={c.teams[id]} size={34} /><span>{c.teams[id].name}<span className="sr-only"> (your team)</span></span></span> : <button type="button" className="gx-club" onClick={() => go(`trades:${id}`)} title={`Open the trade table with the ${c.teams[id].name}`}><Mark team={c.teams[id]} size={34} /><span>{c.teams[id].name}</span></button>}{seeds[id] && <b className="gx-seed" title={`Playoff seed ${seeds[id]}`}>{seeds[id]}</b>}</td>
              <td className="is-n"><b>{recordText(s)}</b></td><td className="is-n">{recordText({ w: s.divW, l: s.divL, t: s.divT })}</td><td className="is-n">{s.pf}</td><td className="is-n">{s.pa}</td><td className="is-n">{s.streak > 0 ? `W${s.streak}` : s.streak < 0 ? `L${-s.streak}` : ""}</td>
            </tr>); })}</tbody></table>
      </Scroller>
    </section>
  );
}

const ROUNDS: Array<[NonNullable<ScheduledGame["round"]>, string]> = [["WC", "Wild Card"], ["DIV", "Divisional"], ["CONF", "Conference"], ["BOWL", "Zuno Bowl"]];
export function Bracket() {
  const { c } = useGm();
  const { openGame } = useShell();
  const st = computeStandings(c.teams, c.schedule);
  const seeds = [0, 1].map((x) => playoffSeeds(x, c.teams, st, c.schedule, c.seed));
  const set = c.schedule.some((g) => g.round);
  const root = useDeal("", 70);
  const bowl = c.schedule.find((g) => g.round === "BOWL");
  const champ = bowl?.result ? c.teams[bowl.result.score[0] > bowl.result.score[1] ? bowl.home : bowl.away] : null;
  if (!set) return (
    <div className="gx-page"><Title>Playoff picture</Title>
      <p className="gx-lead">{c.schedule.some((g) => g.result) ? "If the season ended today, these teams would be in." : "The bracket is set after week 18. For now every team has the same chance."}</p>
      <div className="gx-two">{[0, 1].map((x) => <Slab key={x} title={CONF_NAMES[x]}><ol className="gx-field7">{seeds[x].map((id, i) => <li key={id} className={id === c.userTeam ? "is-you" : ""}><b className="gx-seed">{i + 1}</b><Club team={c.teams[id]} full size={34} /><span>{recordText(st[id])}{i === 0 ? ", rests a week" : ""}</span></li>)}</ol></Slab>)}</div></div>
  );
  return (
    <div className="gx-page" ref={root}>
      <Title>{c.year} playoffs</Title>
      <Scroller label="Playoff bracket">
        <div className="gx-bracket">
          {ROUNDS.map(([r, label], ri) => { const games = c.schedule.filter((g) => g.round === r).sort((a, b) => c.teams[a.home].conf - c.teams[b.home].conf || a.id - b.id); return (
            <div key={r} className={`gx-round is-${r}`}><h2>{label}</h2>
              <div>{games.map((g) => {
                const mine = g.home === c.userTeam || g.away === c.userTeam;
                const w = g.result ? (g.result.score[0] > g.result.score[1] ? g.home : g.away) : null;
                return (
                  <button key={g.id} type="button" data-deal className={`gx-tie${mine ? " is-mine" : ""}`} disabled={!g.result} onClick={() => openGame(g)} aria-label={`${mine ? "Your game. " : ""}${c.teams[g.away].name} at ${c.teams[g.home].name}${g.result ? `, final ${g.result.score[1]} to ${g.result.score[0]}. Open box score` : ", not played yet"}`}>
                    {[g.away, g.home].map((id, i) => { const s = seeds[c.teams[id].conf].indexOf(id) + 1; return <span key={id} style={teamVars(c.teams[id])} className={w === id ? "is-win" : w !== null ? "is-out" : ""}><i>{s > 0 ? s : ""}</i><Mark team={c.teams[id]} size={30} /><b>{c.teams[id].abbr}</b><strong>{g.result ? g.result.score[i === 0 ? 1 : 0] : ""}</strong></span>; })}
                  </button>);
              })}
              {!games.length && Array.from({ length: [6, 4, 2, 1][ri] }, (_, i) => <span key={i} className="gx-tie is-empty">To be decided</span>)}</div>
            </div>); })}
          <div className="gx-round is-champ"><h2>Champion</h2><div>{champ ? <div className="gx-champ" data-deal style={teamVars(champ)}><Trophy size={150} /><Mark team={champ} size={84} /><b>{champ.name}</b></div> : <span className="gx-tie is-empty">To be decided</span>}</div></div>
        </div>
      </Scroller>
      <p className="gx-dim">Open a finished game for its box score. The number beside a team is its seed.</p>
    </div>
  );
}

export function Scores() {
  const { c } = useGm();
  const { openGame, launch, simWeek, busy } = useShell();
  const weeks = [...new Set(c.schedule.map((g) => g.week))].sort((a, b) => a - b);
  const now = weeks.includes(c.week) ? c.week : weeks[weeks.length - 1];
  const [week, setWeek] = useState(now);
  const games = c.schedule.filter((g) => g.week === week);
  const left = week === c.week ? games.filter((g) => !g.result).length : 0;
  const root = useDeal(`${week}`, 25);
  return (
    <div className="gx-page" ref={root}>
      <Title note={left > 0 ? <Btn onClick={simWeek} busy={busy} disabled={busy}>Play all {plural(left, "game")} left</Btn> : undefined}>Scores</Title>
      <div className="gx-tools"><label className="gx-field"><span>Week</span><select value={week} onChange={(e) => setWeek(Number(e.target.value))}>{weeks.map((w) => <option key={w} value={w}>{roundLabel(c.schedule.find((g) => g.week === w)!)}{w === c.week ? " (now)" : ""}</option>)}</select></label></div>
      <ul className="gx-scoregrid">{games.map((g) => {
        const mine = g.home === c.userTeam || g.away === c.userTeam;
        return <li key={g.id} data-deal className={mine ? "is-mine" : ""}><Score g={g} /><div>{g.result ? <Btn small onClick={() => openGame(g)}>Box score</Btn> : week === c.week ? (mine ? <span className="gx-dim">Your game</span> : <Btn small onClick={() => launch(g, null)}><Eye size={15} aria-hidden="true" />Watch live</Btn>) : <span className="gx-dim">{roundLabel(g)}</span>}{g.result?.ot && <span className="gx-dim">Overtime</span>}</div></li>;
      })}</ul>
      {!games.length && <Empty>The schedule isn't set yet.</Empty>}
    </div>
  );
}

const STATS: Array<[keyof StatLine, string]> = [["pYds", "Passing yards"], ["pTd", "Passing touchdowns"], ["rYds", "Rushing yards"], ["rTd", "Rushing touchdowns"], ["recYds", "Receiving yards"], ["rec", "Receptions"], ["sck", "Sacks"], ["dInt", "Interceptions"], ["tkl", "Tackles"], ["fgm", "Field goals"]];
export function Leaders() {
  const { c } = useGm();
  const [scope, setScope] = useState<"league" | "team">("league");
  const open = useOpenPlayer();
  return (
    <div className="gx-page">
      <Title note={<Choice small label="Scope" value={scope} options={[["league", "League"], ["team", "Your team"]]} onChange={setScope} />}>Stat leaders</Title>
      <p className="gx-dim">{c.year} season totals for {scope === "league" ? "the whole league" : "your team"}. Career records are under Records.</p>
      <div className="gx-leads">{STATS.map(([k, label]) => {
        const rows = leaders(c, k, 5, scope === "team" ? c.userTeam : undefined);
        const [top] = rows;
        const vars = top?.p.teamId != null ? teamVars(c.teams[top.p.teamId]) : undefined;
        return (
          <section key={k} className="gx-lead5" style={vars}><h2>{label}</h2>
            {top ? <>
              <button type="button" className="gx-lead5-top" onClick={(e) => open(top.p.id, e.currentTarget.querySelector(".gx-face"))}><Portrait player={top.p} /><span><b>{top.p.last}</b><i>{top.p.pos}, {top.p.teamId !== null ? c.teams[top.p.teamId].abbr : "FA"}</i></span><strong>{top.v}</strong></button>
              <ol>{rows.slice(1).map(({ p, v }) => { const at = rows.findIndex((r) => r.v === v) + 1, tied = rows.filter((r) => r.v === v).length > 1; return <li key={p.id}><i aria-label={`Rank ${at}${tied ? ", tied" : ""}`}>{tied ? "T" : ""}{at}</i><PlayerName p={p} /><span>{p.teamId !== null ? c.teams[p.teamId].abbr : "FA"}</span><b>{v}</b></li>; })}</ol>
            </> : <Empty>{scope === "team" ? "None of your players has one yet." : "Leaders appear after week 1."}</Empty>}
          </section>);
      })}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------

const AWARD: Record<string, string> = { MVP: "MVP", OPOY: "Offensive player", DPOY: "Defensive player", ROTY: "Rookie", COY: "Coach", AllPro: "All-Pro team" };
export function Awards() {
  const { c } = useGm();
  const [f, setF] = useState("all");
  const seasons = c.history.slice().reverse();
  const [year, setYear] = useState(seasons[0]?.year ?? 0);
  const keys = Object.keys(AWARD).filter((k) => f === "all" || f === k);
  if (!seasons.length) return <div className="gx-page"><Title>Awards</Title><div className="gx-allclear"><Trophy size={190} /><Empty>Awards are handed out when a season ends.</Empty></div></div>;
  const s = seasons.find((x) => x.year === year) ?? seasons[0];
  return (
    <div className="gx-page">
      <Title>Awards</Title>
      <div className="gx-tools"><label className="gx-field"><span>Season</span><select value={s.year} onChange={(e) => setYear(Number(e.target.value))}>{seasons.map((x) => <option key={x.year}>{x.year}</option>)}</select></label><Choice small label="Award filter" value={f} options={[["all", "All"], ...Object.entries(AWARD)] as Array<[string, string]>} onChange={setF} /></div>
      <div className="gx-awards">{keys.filter((k) => k !== "AllPro").map((k) => {
        const a = s.awards[k], p = a?.playerId != null ? c.players[a.playerId] : undefined, t = a?.teamId != null ? c.teams[a.teamId] : undefined;
        return <article key={k} style={t ? teamVars(t) : undefined} className={k === "MVP" ? "is-mvp" : ""}>{p ? <Portrait player={p} /> : t ? <Mark team={t} /> : <Trophy size={150} />}<div><h2>{AWARD[k]}{k === "MVP" || k === "AllPro" ? "" : " of the Year"}</h2>{p ? <PlayerName p={p} /> : <b>{a?.name ?? "Not awarded"}</b>}<span>{t ? `${t.name}${a.teamId === c.userTeam ? ", your team" : ""}` : ""}</span></div></article>;
      })}</div>
      {keys.includes("AllPro") && <Slab title={`${s.year} All-Pro team`}><ul className="gx-allpro">{s.allPro.map((id) => c.players[id] && <li key={id}><Portrait player={c.players[id]} size={56} plate /><span><PlayerName p={c.players[id]} /><i>{c.players[id].pos}</i></span></li>)}</ul></Slab>}
    </div>
  );
}

export function Seasons() {
  const { c, go } = useGm();
  return (
    <div className="gx-page">
      <Title>Seasons and trophies</Title>
      <Slab title="Trophy room">{c.trophies.length ? <ul className="gx-cabinet">{c.trophies.map((t, i) => <li key={i} className={/Zuno Bowl/.test(t.title) ? "is-title" : ""}><Trophy size={/Zuno Bowl/.test(t.title) ? 130 : 96} /><b>{t.year}</b><span>{t.title}</span></li>)}</ul> : <Empty>No trophies yet. Division titles and Zuno Bowls land here.</Empty>}</Slab>
      {c.history.length ? (
        <Scroller label="Past seasons"><table className="gx-table"><thead><tr><th>Year</th><th>Your record</th><th>Finish</th><th>Champion</th><th>MVP</th><th>Coach of the Year</th><th><span className="sr-only">Recap</span></th></tr></thead><tbody>
          {c.history.slice().reverse().map((h) => <tr key={h.year}><td>{h.year}</td><td>{recordText({ w: h.userRecord[0], l: h.userRecord[1], t: h.userRecord[2] })}</td><td>{h.userFinish}</td><td>{h.champion !== null ? <Club team={c.teams[h.champion]} full /> : ""}</td><td>{h.awards.MVP?.name ?? ""}</td><td>{h.awards.COY?.name ?? ""}</td><td className="is-act"><Btn small onClick={() => go(`recap:${h.year}`)} aria-label={`${h.year} season recap`}>Recap</Btn></td></tr>)}
        </tbody></table></Scroller>
      ) : <Empty>Finish a season to start the history.</Empty>}
    </div>
  );
}

const CAREER_COLS: Record<string, Array<[keyof StatLine, string]>> = {
  QB: [["gp", "Games"], ["pYds", "Pass yards"], ["pTd", "Pass TD"], ["pInt", "INT"]], RB: [["gp", "Games"], ["rYds", "Rush yards"], ["rTd", "Rush TD"], ["rec", "Catches"]], REC: [["gp", "Games"], ["rec", "Catches"], ["recYds", "Rec yards"], ["recTd", "Rec TD"]],
  DEF: [["gp", "Games"], ["tkl", "Tackles"], ["sck", "Sacks"], ["dInt", "INT"]], K: [["gp", "Games"], ["fgm", "FG made"], ["fga", "FG tried"], ["xpm", "XP made"]], OTHER: [["gp", "Games"]],
};
const careerGroup = (pos: string) => (pos === "QB" ? "QB" : pos === "RB" ? "RB" : pos === "WR" || pos === "TE" ? "REC" : pos === "K" || pos === "P" ? "K" : ["DE", "DT", "OLB", "MLB", "CB", "FS", "SS"].includes(pos) ? "DEF" : "OTHER");
export function careerTotals(p: Player): StatLine {
  const out = {} as Record<string, number>;
  for (const row of p.career) for (const [k, v] of Object.entries(row.stats)) out[k] = (out[k] ?? 0) + (v as number);
  return out as unknown as StatLine;
}

export function HallOfFame() {
  const { c } = useGm();
  const list = c.hallOfFame.slice().sort((a, b) => b.year - a.year);
  return (
    <div className="gx-page">
      <Title note={<span>{plural(list.length, "member")}</span>}>Hall of Fame</Title>
      {!list.length && <div className="gx-allclear"><Trophy size={190} /><Empty>Great careers end here. Players are inducted five years after they retire.</Empty></div>}
      <div className="gx-hall">{list.map((h) => {
        const p = c.players[h.playerId], tot = p ? careerTotals(p) : null;
        return <article key={h.playerId}>{p ? <Portrait player={p} size={150} /> : <Trophy size={110} />}<div><h2>{p ? <PlayerName p={p} /> : h.name}</h2><span className="gx-dim">{h.pos}, class of {h.year}{p ? `, ${plural(p.career.length, "season")}` : ""}</span>{tot && <dl>{CAREER_COLS[careerGroup(h.pos)].map(([k, l]) => <div key={k}><dt>{l}</dt><dd>{tot[k] ?? 0}</dd></div>)}</dl>}{p && p.awards.length > 0 && <p>{p.awards.slice(0, 5).join(", ")}{p.awards.length > 5 ? ` and ${p.awards.length - 5} more` : ""}</p>}{!p && <p className="gx-dim">Career details are no longer on file.</p>}</div></article>;
      })}</div>
    </div>
  );
}

const CAREER_RECORDS: Array<[keyof StatLine, string]> = [["pYds", "Passing yards"], ["pTd", "Passing touchdowns"], ["rYds", "Rushing yards"], ["recYds", "Receiving yards"], ["sck", "Sacks"], ["dInt", "Interceptions"]];
export function Records() {
  const { c } = useGm();
  const season = Object.entries(c.records).filter(([k]) => !/\(career\)|\(game\)/.test(k));
  const career = useMemo(() => {
    const all = Object.values(c.players).filter((p) => p.career.length).map((p) => ({ p, t: careerTotals(p) }));
    return CAREER_RECORDS.map(([k, label]) => { let top: { p: Player; v: number } | null = null; for (const x of all) { const v = x.t[k] ?? 0; if (v > 0 && (!top || v > top.v)) top = { p: x.p, v }; } return top ? { label, ...top } : null; }).filter((x): x is NonNullable<typeof x> => !!x);
  }, [c, c.history.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const row = (label: string, v: number, who: React.ReactNode, sub: string) => <li key={label}><strong>{v}</strong><span><b>{label}</b>{who}<i>{sub}</i></span></li>;
  return (
    <div className="gx-page">
      <Title>Records</Title>
      <div className="gx-two">
        <Slab title="Your club, single season">{season.length ? <ul className="gx-records">{season.map(([k, r]) => row(k.replace(/ \(season\)$/, "").replace("TDs", "touchdowns"), r.value, c.players[r.playerId] ? <PlayerName p={c.players[r.playerId]} /> : r.name, `${r.year}`))}</ul> : <Empty>Records are set at the end of each season.</Empty>}</Slab>
        <Slab title="Career leaders, whole league">{career.length ? <ul className="gx-records">{career.map((x) => row(x.label, x.v, <PlayerName p={x.p} />, `${x.p.pos}${x.p.retired ? ", retired" : ""}`))}</ul> : <Empty>Career totals appear after the first season.</Empty>}</Slab>
      </div>
    </div>
  );
}
