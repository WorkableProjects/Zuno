/** League: standings, bracket, scores, leaders, awards, seasons, the Hall and the record book. */
import { BIG_GAME, BOWL } from "../gmWords";
import { useMemo, useState } from "react";
import { Eye } from "lucide-react";
import { awardRace, gameSeed, leaders, playoffField, playoffSeedMap } from "../gmCareer";
import { computeStandings, CONF_NAMES, DIV_NAMES, divisionOrder, playoffSeeds, recordText } from "../gmLeague";
import { fullName, ovr } from "../gmPlayers";
import type { Career, Player, StatLine } from "../gmTypes";
import { ALL_CREWS, crewNo, type OfficialCrew } from "../sim/rules/fouls";
import { Score } from "./Gameday";
import { Btn, Choice, Club, Empty, Mark, PlayerName, Portrait, Rating, Scroller, Slab, Title, useClimb, useDeal, useOpenPlayer, useShell } from "./parts";
import { playoffsSet } from "./nav";
import { PlayoffBracket } from "./Playoffs";
import { plural, roundLabel, table } from "./selectors";
import { Trophy } from "./Scenes";
import { teamVars } from "./theme";
import { gameLine, inTheHunt } from "./races";
import { useGm } from "../screens/ui";
import "./gear.css";

const FIELD_NOTE: Record<number, string> = { 4: "Four teams in each conference make it.", 6: "Six teams on each side make it and the top two seeds rest a week.", 7: "Seven teams in each conference make it and the top seed rests a week." };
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
        <li>Ties break by head to head, {c.level ? "district" : "division"} record, common games, conference record, then points. {FIELD_NOTE[playoffField(c)]}</li>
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
              <td>{me ? <span className="gx-club"><Mark team={c.teams[id]} size={34} /><span>{c.teams[id].name}<span className="sr-only"> (your team)</span></span></span> : <button type="button" className="gx-club" onClick={() => go(`trades:${id}`)} title={c.level ? `See the ${c.teams[id].name}` : `Open the trade table with the ${c.teams[id].name}`}><Mark team={c.teams[id]} size={34} /><span>{c.teams[id].name}</span></button>}{seeds[id] && <b className="gx-seed" title={`Playoff seed ${seeds[id]}`}>{seeds[id]}</b>}</td>
              <td className="is-n"><b>{recordText(s)}</b></td><td className="is-n">{recordText({ w: s.divW, l: s.divL, t: s.divT })}</td><td className="is-n">{s.pf}</td><td className="is-n">{s.pa}</td><td className="is-n">{s.streak > 0 ? `W${s.streak}` : s.streak < 0 ? `L${-s.streak}` : ""}</td>
            </tr>); })}</tbody></table>
      </Scroller>
    </section>
  );
}

export function Bracket() {
  const { c } = useGm();
  const st = computeStandings(c.teams, c.schedule), field = playoffField(c);
  const seeds = [0, 1].map((x) => playoffSeeds(x, c.teams, st, c.schedule, c.seed).slice(0, field));
  // Once the field is set this is the playoffs section's own bracket.
  if (playoffsSet(c)) return <PlayoffBracket />;
  return (
    <div className="gx-page"><Title>Playoff picture</Title>
      <p className="gx-lead">{c.schedule.some((g) => g.result) ? "If the season ended today, these teams would be in." : "The bracket is set after week 18. For now every team has the same chance."}</p>
      <div className="gx-two">{[0, 1].map((x) => <Slab key={x} title={CONF_NAMES[x]}><ol className="gx-field7">{seeds[x].map((id, i) => <li key={id} className={id === c.userTeam ? "is-you" : ""}><b className="gx-seed">{i + 1}</b><Club team={c.teams[id]} full size={34} /><span>{recordText(st[id])}{i < (field === 7 ? 1 : field === 6 ? 2 : 0) ? ", rests a week" : ""}</span></li>)}</ol></Slab>)}</div>
      {c.schedule.some((g) => g.result) && <div className="gx-two">{[0, 1].map((x) => <Slab key={x} title="In the hunt"><ol className="gx-hunt">{inTheHunt(c, x, field).slice(0, 6).map((h) => <li key={h.id} className={`${h.id === c.userTeam ? "is-you" : ""}${h.out ? " is-out" : ""}`}><Club team={c.teams[h.id]} full /><span>{h.record}</span><b>{h.out ? "Out" : h.behind === 0 ? "Level, loses the tiebreak" : `${h.behind % 1 ? h.behind.toFixed(1) : h.behind} back`}</b></li>)}</ol></Slab>)}</div>}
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

const RACE = [["MVP", "Most valuable player"], ["OPOY", "Offensive player"], ["DPOY", "Defensive player"], ["ROTY", "Rookie"]] as const;
/** The chase for every trophy as it stands: the leader, and who can still catch him. */
function AwardRace() {
  const { c } = useGm();
  const open = useOpenPlayer();
  const race = useMemo(() => awardRace(c), [c, c.week, c.schedule]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!race.MVP.length) return <div className="gx-allclear"><Trophy size={190} /><Empty>Awards are handed out when a season ends. The races open after week 1: what a player does counts, and so does winning.</Empty></div>;
  return (
    <div className="gx-race">{RACE.map(([k, name]) => {
      const [top, ...rest] = race[k].slice(0, 5);
      if (!top) return null;
      return (
        <section key={k} style={top.teamId !== null ? teamVars(c.teams[top.teamId]) : undefined} className={k === "MVP" ? "is-mvp" : ""}>
          <h2>{name}{k === "MVP" ? "" : " of the Year"}</h2>
          <button type="button" className="gx-race-top" onClick={(e) => open(top.id, e.currentTarget.querySelector(".gx-face"))}><Portrait player={top} size={k === "MVP" ? 230 : 150} /><span><i>Leads the race</i><b>{fullName(top)}</b><em>{top.pos}, {c.teams[top.teamId!].name}</em><u>{gameLine(top, c.seasonStats[top.id])}</u></span></button>
          <ol start={2}>{rest.map((p, i) => <li key={p.id}><i>{i + 2}</i><PlayerName p={p} /><span>{c.teams[p.teamId!].abbr}</span><em>{gameLine(p, c.seasonStats[p.id]).split(", ").slice(0, 2).join(", ")}</em></li>)}</ol>
        </section>);
    })}</div>
  );
}

const AWARD: Record<string, string> = { MVP: "MVP", OPOY: "Offensive player", DPOY: "Defensive player", ROTY: "Rookie", COY: "Coach", AllPro: "Team of the year" };
export function Awards() {
  const { c } = useGm();
  const [f, setF] = useState("all");
  const seasons = c.history.slice().reverse();
  const [year, setYear] = useState(seasons[0]?.year ?? 0);
  const keys = Object.keys(AWARD).filter((k) => f === "all" || f === k);
  const racing = (c.phase === "regular" || c.phase === "playoffs") && c.schedule.some((g) => g.result);
  if (!seasons.length) return <div className="gx-page"><Title>Awards</Title><AwardRace /></div>;
  const s = seasons.find((x) => x.year === year) ?? seasons[0];
  return (
    <div className="gx-page">
      <Title>Awards</Title>
      {racing && <><h2 className="gx-h2">{c.year}, the race so far</h2><AwardRace /><h2 className="gx-h2">Past winners</h2></>}
      <div className="gx-tools"><label className="gx-field"><span>Season</span><select value={s.year} onChange={(e) => setYear(Number(e.target.value))}>{seasons.map((x) => <option key={x.year}>{x.year}</option>)}</select></label><Choice small label="Award filter" value={f} options={[["all", "All"], ...Object.entries(AWARD)] as Array<[string, string]>} onChange={setF} /></div>
      <div className="gx-awards">{keys.filter((k) => k !== "AllPro").map((k) => {
        const a = s.awards[k], p = a?.playerId != null ? c.players[a.playerId] : undefined, t = a?.teamId != null ? c.teams[a.teamId] : undefined;
        return <article key={k} style={t ? teamVars(t) : undefined} className={k === "MVP" ? "is-mvp" : ""}>{p ? <Portrait player={p} /> : t ? <Mark team={t} /> : <Trophy size={150} />}<div><h2>{AWARD[k]}{k === "MVP" || k === "AllPro" ? "" : " of the Year"}</h2>{p ? <PlayerName p={p} /> : <b>{a?.name ?? "Not awarded"}</b>}<span>{t ? `${t.name}${a.teamId === c.userTeam ? ", your team" : ""}` : ""}</span></div></article>;
      })}</div>
      {keys.includes("AllPro") && <Slab title={`${s.year} ${c.level === "hs" ? "All-State" : c.level ? "All-American" : "All-Pro"} team`}><ul className="gx-allpro">{s.allPro.map((id) => c.players[id] && <li key={id}><Portrait player={c.players[id]} size={56} plate /><span><PlayerName p={c.players[id]} /><i>{c.players[id].pos}</i></span></li>)}</ul></Slab>}
    </div>
  );
}

/** The first chapter, while it is still being written. */
function SoFar() {
  const { c } = useGm();
  const { openGame } = useShell();
  const games = c.schedule.filter((g) => g.home === c.userTeam || g.away === c.userTeam).sort((a, b) => a.week - b.week);
  if (!games.length) return <Empty>Finish a season to start the history.</Empty>;
  return (
    <Slab title={`${c.year}, so far`} aside={<b>{recordText(computeStandings(c.teams, c.schedule)[c.userTeam])}</b>}>
      <ol className="gx-sofar">{games.map((g) => {
        const home = g.home === c.userTeam, opp = c.teams[home ? g.away : g.home], s = g.result ? (home ? g.result.score : [g.result.score[1], g.result.score[0]]) : null, r = s ? (s[0] > s[1] ? "W" : s[0] < s[1] ? "L" : "T") : null;
        return <li key={g.id} className={r ? `is-${r}` : g.week === c.week ? "is-next" : ""}><button type="button" disabled={!g.result} onClick={() => openGame(g)}><i>{roundLabel(g)}</i><Mark team={opp} size={46} /><b>{s ? `${r} ${s[0]}-${s[1]}` : g.week === c.week ? "Up next" : home ? "Home" : "Away"}</b><span>{home ? "" : "at "}{opp.name}</span></button></li>;
      })}</ol>
      <p className="gx-dim">When the season is over it becomes the first line in your history.</p>
    </Slab>
  );
}
export function Seasons() {
  const { c, go } = useGm();
  return (
    <div className="gx-page">
      <Title>Seasons and trophies</Title>
      <Slab title="Trophy room">{c.trophies.length ? <ul className="gx-cabinet">{c.trophies.map((t, i) => <li key={i} className={BIG_GAME.test(t.title) ? "is-title" : ""}><Trophy size={BIG_GAME.test(t.title) ? 130 : 96} /><b>{t.year}</b><span>{t.title}</span></li>)}</ul> : <Empty>No trophies yet. Division titles and {BOWL}s land here.</Empty>}</Slab>
      {c.history.length ? (
        <Scroller label="Past seasons"><table className="gx-table"><thead><tr><th>Year</th><th>Your record</th><th>Finish</th><th>Champion</th><th>MVP</th><th>Coach of the Year</th><th><span className="sr-only">Recap</span></th></tr></thead><tbody>
          {c.history.slice().reverse().map((h) => <tr key={h.year}><td>{h.year}</td><td>{recordText({ w: h.userRecord[0], l: h.userRecord[1], t: h.userRecord[2] })}</td><td>{h.userFinish}</td><td>{h.champion !== null ? <Club team={c.teams[h.champion]} full /> : ""}</td><td>{h.awards.MVP?.name ?? ""}</td><td>{h.awards.COY?.name ?? ""}</td><td className="is-act"><Btn small onClick={() => go(`recap:${h.year}`)} aria-label={`${h.year} season recap`}>Recap</Btn></td></tr>)}
        </tbody></table></Scroller>
      ) : <SoFar />}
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
  const watch = useMemo(() => Object.values(c.players).filter((p) => !p.retired && p.teamId !== null && !["K", "P", "LS"].includes(p.pos) && p.yrs >= 5).sort((a, b) => ovr(b) + b.awards.length * 4 + b.yrs * 0.8 - (ovr(a) + a.awards.length * 4 + a.yrs * 0.8)).slice(0, 10), [c]);
  const list = c.hallOfFame.slice().sort((a, b) => b.year - a.year);
  return (
    <div className="gx-page">
      <Title note={<span>{plural(list.length, "member")}</span>}>Hall of Fame</Title>
      {!list.length && <p className="gx-lead">Great careers end here, five years after a player retires. Nobody is in yet. These are the ones building a case.</p>}
      <div className="gx-two gx-watch">{!list.length && watch.map((p) => <article key={p.id} style={p.teamId !== null ? teamVars(c.teams[p.teamId]) : undefined}><Portrait player={p} size={92} plate /><div><PlayerName p={p} /><span>{p.pos}, age {p.age}, {p.teamId !== null ? c.teams[p.teamId].name : "free agent"}</span><i>{p.yrs > 0 ? `${plural(p.yrs, "season")} in the league` : "Rookie"}{p.awards.length ? `, ${plural(p.awards.length, "honor")}` : ""}</i></div><Rating p={p} /></article>)}</div>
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
  const games = c.schedule.filter((g) => g.result && !g.round && (g.home === c.userTeam || g.away === c.userTeam)).length, all = c.schedule.filter((g) => !g.round && (g.home === c.userTeam || g.away === c.userTeam)).length;
  const marks = STATS.flatMap(([k, label]) => { const [top] = leaders(c, k, 1, c.userTeam); return top && top.v > 0 && games ? [{ label, p: top.p, v: top.v, pace: Math.round((top.v / games) * all) }] : []; });
  const league = STATS.flatMap(([k, label]) => { const [top] = leaders(c, k, 1); return top && top.v > 0 ? [{ label, p: top.p, v: top.v }] : []; });
  const row = (label: string, v: number, who: React.ReactNode, sub: string) => <li key={label}><strong>{v}</strong><span><b>{label}</b>{who}<i>{sub}</i></span></li>;
  return (
    <div className="gx-page">
      <Title>Records</Title>
      <div className="gx-two">
        <Slab title="Your club, single season">{season.length ? <ul className="gx-records">{season.map(([k, r]) => row(k.replace(/ \(season\)$/, "").replace("TDs", "touchdowns"), r.value, c.players[r.playerId] ? <PlayerName p={c.players[r.playerId]} /> : r.name, `${r.year}`))}</ul> : <><p className="gx-dim">The first marks go in the book when this season ends. This is what they would be.</p><ul className="gx-records">{marks.map((m) => row(m.label, m.v, <PlayerName p={m.p} />, `On pace for ${m.pace}`))}</ul>{!marks.length && <Empty>Nothing to write down before week 1.</Empty>}</>}</Slab>
        <Slab title="Career leaders, whole league">{career.length ? <ul className="gx-records">{career.map((x) => row(x.label, x.v, <PlayerName p={x.p} />, `${x.p.pos}${x.p.retired ? ", retired" : ""}`))}</ul> : <><p className="gx-dim">Career totals start with the end of this season. For now, the best in the league this year.</p><ul className="gx-records">{league.map((x) => row(x.label, x.v, <PlayerName p={x.p} />, `${x.p.pos}, ${x.p.teamId !== null ? c.teams[x.p.teamId].name : "free agent"}`))}</ul></>}</Slab>
      </div>
    </div>
  );
}

/** What one crew has called this season, from the games that have been played. */
export function crewBook(c: Career): Array<{ crew: OfficialCrew; n: number; games: number; flags: number; yards: number; mine: number; looked: number; changed: number }> {
  const book = ALL_CREWS.map((crew, n) => ({ crew, n, games: 0, flags: 0, yards: 0, mine: 0, looked: 0, changed: 0 }));
  for (const g of c.schedule) {
    if (!g.result?.team) continue;
    const b = book[crewNo(gameSeed(c, g))];
    b.games++;
    if (g.result.reviews) { b.looked += g.result.reviews[0]; b.changed += g.result.reviews[1]; }
    for (const t of g.result.team) { b.flags += t.penalties; b.yards += t.penYds; }
    if (g.home === c.userTeam || g.away === c.userTeam) b.mine += g.result.team[g.home === c.userTeam ? 0 : 1].penalties;
  }
  return book;
}
const HABIT: Array<[keyof OfficialCrew["lean"], string]> = [["hands", "Holding"], ["coverage", "Coverage"], ["safety", "Rough hits"], ["order", "Before the snap"]];
/** The crews: how each one sees a game. The habits are real, and the same crew works every snap of a game. */
export function Crews() {
  const { c } = useGm();
  const book = crewBook(c), next = c.schedule.find((g) => !g.result && g.week >= c.week && (g.home === c.userTeam || g.away === c.userTeam)), yours = next ? crewNo(gameSeed(c, next)) : -1, per = (x: number, n: number) => (n ? (x / n).toFixed(1) : "-");
  const list = [...book].sort((a, b) => Number(b.n === yours) - Number(a.n === yours) || b.flags / Math.max(1, b.games) - a.flags / Math.max(1, a.games));
  return (
    <div className="gx-page">
      <Title note={next ? <span>{book[yours].crew.referee} has your next game</span> : undefined}>Officials</Title>
      <div className="gx-crews">{list.map((b) => (
        <Slab key={b.n} title={b.crew.referee} aside={b.n === yours ? <span className="gx-crew-next">Your next game</span> : undefined}>
          <p>{b.crew.about}</p>
          <dl className="gx-crew-nums"><div><dt>Games</dt><dd>{b.games}</dd></div><div><dt>Flags a game</dt><dd>{per(b.flags, b.games)}</dd></div><div><dt>Yards a game</dt><dd>{per(b.yards, b.games)}</dd></div><div><dt>Overturned</dt><dd>{b.looked ? `${b.changed} of ${b.looked}` : "None yet"}</dd></div><div><dt>On your team</dt><dd>{b.mine}</dd></div></dl>
          <ul className="gx-crew-lean">{HABIT.map(([k, label]) => { const v = b.crew.lean[k], word = v > 1.02 ? "Calls it more" : v < 0.98 ? "Lets it go" : "Average"; return <li key={k}><span>{label}</span><i aria-hidden="true"><u style={{ transform: `scaleX(${Math.min(1, Math.max(0.06, (v - 0.8) / 0.4))})` }} /></i><b>{word}</b></li>; })}</ul>
        </Slab>
      ))}</div>
      <p className="gx-dim">Counted from this season's games. A crew that calls something more throws that flag on a smaller foul.</p>
    </div>
  );
}
