/** The way up: job offers, your career in one page, the leagues beside yours, recruits, transfers and any other team's roster. */
import { useState } from "react";
import { userTeam } from "../gmCareer";
import { teamPlayers, teamRating } from "../gmLeague";
import { fullName, ovr } from "../gmPlayers";
import { potentialGrade, scoutedRange } from "../gmDraft";
import { freeAgents } from "../gmCareer";
import type { Career, Player, Team } from "../gmTypes";
import { BIG_GAME, bossOf, classOf, LEVEL_NAME, type Level } from "../gmWords";
import { NotReady, repWord, takeJob } from "../ladder/jobs";
import { askTransfer, chanceOf, LIMIT, offerPlace, placesLeft, pull, raceFor, reach, REACHES, refused, type Said } from "../ladder/recruit";
import { bestOf, COUNT, fieldIndex, GROUP_SIZE, groupOf, levelOf, LEVELS, lineOf, pastText, placeOf, poll, starName, tableOf, teamInfo, teamTitle, type PastRow } from "../ladder/sides";
import { conferenceTable, syncLeague } from "../ladder/season";
import { holdPros, prosReady } from "../ladder/world";
import { loadNfl } from "../nfl/league";
import { useGm } from "../screens/ui";
import { Ask, Bar, Btn, Choice, Empty, Flag, Mark, Person, PlayerName, Portrait, Rating, Ring, Scroller, Slab, Title, useDeal, useShell } from "./parts";
import { sceneFor } from "./Scenes";
import { plural, recordOf, table } from "./selectors";
import { teamVars } from "./theme";
import "./ladder.css";

const stars = (n: number) => `${n} ${n === 1 ? "star" : "stars"}`;
/** A team of any league, drawn from the lists. */
export function Crest({ c, level, team, size = 34 }: { c: Career; level: Level; team: number; size?: number }) {
  const t = teamInfo(c.ladder!, level, team);
  return <Mark team={{ name: t.name, abbr: t.abbr, colors: t.colors, logo: t.logo! }} size={size} />;
}

/** Offers, or after you have been let go, what is left. */
export function JobOffers() {
  const { c, update, go } = useGm();
  const { scene, save } = useShell();
  const l = c.ladder, [sure, setSure] = useState<number | null>(null), [busy, setBusy] = useState(false), [said, setSaid] = useState("");
  const root = useDeal("", 60);
  if (!l) return <div className="gx-page"><Title>Job offers</Title><Empty>This career began before other leagues were followed.</Empty></div>;
  const fired = c.phase === "resign" && c.jobSecurity <= 5, here = levelOf(c);
  const take = async (i: number) => {
    const o = l.offers[i];
    setBusy(true);
    try {
      if (o.level === "pro" && !prosReady(l)) holdPros(await loadNfl());
      // The button has to be drawn before a whole summer is played.
      await new Promise((ok) => setTimeout(ok, 30));
      takeJob(c, o.level, o.team, fired ? "fired" : "hired");
      update(`You are the new coach of the ${userTeam(c).name}.`);
      save();
      go("gameday");
      void scene(sceneFor.hired(c.coachName, userTeam(c).name));
    } catch (e) { setSaid(e instanceof NotReady || !(e instanceof Error) ? "The NFL rosters could not be loaded. Check your connection and try again." : "The NFL rosters could not be loaded. Check your connection and try again."); }
    setBusy(false);
    setSure(null);
  };
  return (
    <div className="gx-page" ref={root}>
      <Title note={<span>Reputation {Math.round(l.rep)}, {repWord(l.rep).toLowerCase()}</span>}>Job offers</Title>
      <p className="gx-lead">{fired ? `${bossOf(c)} has let you go. These schools and clubs would still have you.` : l.offers.length ? "Take one of these jobs, or stay. The offers lapse when you move on from the season review." : c.phase === "resign" ? "Nobody has called this year. Win, and they will." : "Offers come when a season ends. Your record, your titles and your name decide who calls."}</p>
      {said && <p className="gx-verdict is-bad" role="alert">{said}</p>}
      <ul className="ld-jobs">{l.offers.map((o, i) => {
        const t = teamInfo(l, o.level, o.team), x = l.sides[o.level], up = LEVELS.indexOf(o.level) - LEVELS.indexOf(here);
        return (
          <li key={`${o.level}${o.team}`} data-deal style={teamVars(t)}>
            <Crest c={c} level={o.level} team={o.team} size={96} />
            <div><p className="gx-dim">{LEVEL_NAME[o.level]}{up > 0 ? ", a step up" : up < 0 ? ", a step down" : ""}</p><h2>{t.city} {t.name}</h2><p>{t.group}. {x.w[o.team]}-{x.l[o.team]} this season, rated {Math.round(x.r[o.team])}, prestige {x.p[o.team].toFixed(1)} of 5.</p><p>{o.why}.</p>
              {sure === i ? <Ask label="Take the job" yes={busy ? "Packing" : "Take the job"} onNo={() => !busy && setSure(null)} onYes={() => { if (!busy) void take(i); }}><p>{o.level === here ? "You start at your new desk." : `You arrive for the ${c.year + 1} season. The summer here goes on without you.`} Your name, trophies and record come with you.</p></Ask>
                : <Btn look="main" disabled={busy} onClick={() => setSure(i)}>Take the job</Btn>}</div>
          </li>);
      })}</ul>
      {!fired && <div className="gx-row"><Btn onClick={() => go("coachbook")}>Your career</Btn><Btn look="quiet" onClick={() => go("gameday")}>Stay with the {userTeam(c).name}</Btn></div>}
    </div>
  );
}

/** Everything you have done as a coach, wherever it was. */
export function CareerBook() {
  const { c, go } = useGm();
  const l = c.ladder, root = useDeal("", 40);
  if (!l) return <div className="gx-page"><Title>Your career</Title><Empty>This career began before other leagues were followed. Its seasons are under League, Seasons.</Empty></div>;
  const sum = l.book.reduce((s, b) => [s[0] + b.w, s[1] + b.l, s[2] + b.t], [0, 0, 0]), titles = l.book.filter((b) => b.title).length, left = { hired: "Took another job", fired: "Let go", moved: "Moved on" } as const;
  return (
    <div className="gx-page" ref={root}>
      <Title note={<Btn small onClick={() => go("jobs")}>Job offers{l.offers.length ? ` (${l.offers.length})` : ""}</Btn>}>Coach {c.coachName === "Coach" ? "" : c.coachName}</Title>
      <div className="ld-top">
        <Slab title="Reputation"><Ring size={170} value={l.rep} label={repWord(l.rep)} note={l.was !== undefined && Math.round(l.was) !== Math.round(l.rep) ? `${l.rep > l.was ? "Up" : "Down"} from ${Math.round(l.was)} last year` : "Out of 100"} /></Slab>
        <Slab title="In all"><p className="gx-big">{sum[0]}-{sum[1]}{sum[2] ? `-${sum[2]}` : ""}</p><p>{plural(l.book.length, "season")}, {plural(titles, "title")}, {plural(new Set(l.book.map((b) => `${b.level}${b.team}`)).size, "team")}.</p><p>Now: {LEVEL_NAME[levelOf(c)]}, {userTeam(c).city} {userTeam(c).name}, {recordOf(c, c.userTeam)}.</p></Slab>
        <Slab title="Trophies">{c.trophies.length ? <ul className="gx-lines">{c.trophies.slice().reverse().slice(0, 8).map((t, i) => <li key={i}><b>{t.year}</b>{t.title}{BIG_GAME.test(t.title) ? <Flag tone="good">Title</Flag> : null}</li>)}</ul> : <Empty>The shelf is empty so far.</Empty>}</Slab>
      </div>
      {l.book.length ? <Scroller label="Every season you have coached"><table className="gx-table"><thead><tr><th>Year</th><th>Team</th><th>Level</th><th className="is-n">Record</th><th>Finish</th><th>After it</th></tr></thead><tbody>
        {l.book.slice().reverse().map((b) => <tr key={`${b.year}${b.level}`} style={teamVars(b)}><td>{b.year}</td><td><span className="gx-club"><Crest c={c} level={b.level} team={b.team} size={30} /><span>{b.name}</span></span></td><td>{LEVEL_NAME[b.level]}</td><td className="is-n"><b>{b.w}-{b.l}{b.t ? `-${b.t}` : ""}</b></td><td>{b.finish}</td><td>{b.out ? left[b.out] : ""}</td></tr>)}
      </tbody></table></Scroller> : <Empty>Your first season becomes the first line here.</Empty>}
      <Slab title="Where your players went">{l.gone.length ? <ul className="gx-lines">{l.gone.slice(0, 14).map((g) => { const s = g.team !== null && g.at !== levelOf(c) ? l.sides[g.at].stars.find((k) => k.id === g.id) : undefined, p = c.players[g.id]; return <li key={g.id}><b>{p ? <PlayerName p={p} /> : g.name}</b>{g.pos}, from {g.from}, {g.year}. {g.note}{s ? `. ${teamInfo(l, g.at, s.team).city}, rated ${s.ovr}` : ""}</li>; })}</ul> : <Empty>When a player of yours goes up a league, he is followed here.</Empty>}</Slab>
    </div>
  );
}

/** One league from its list: tables, champions and its best players. */
export function OtherLeagues() {
  const { c, go } = useGm();
  const l = c.ladder, here = levelOf(c), [level, setLevel] = useState<Level>(LEVELS.find((x) => x !== here)!), [at, setAt] = useState(0);
  if (!l) return <div className="gx-page"><Title>Other leagues</Title><Empty>This career began before other leagues were followed.</Empty></div>;
  if (level === here) syncLeague(c);
  const x = l.sides[level], groups = Array.from({ length: COUNT[level] / GROUP_SIZE[level] }, (_, i) => i), g = at < groups.length ? at : 0, ids = tableOf(x, groupOf(level, g * GROUP_SIZE[level]));
  const row = (id: number, n?: number) => { const t = teamInfo(l, level, id); return <tr key={id} style={teamVars(t)} className={level === here && placeOf(c, c.userTeam) === id ? "is-you" : ""}>{n !== undefined && <td className="is-n">{n}</td>}<td><span className="gx-club"><Crest c={c} level={level} team={id} size={30} /><span>{t.city} {t.name}</span></span></td><td className="is-n"><b>{x.w[id]}-{x.l[id]}</b></td><td className="is-n">{Math.round(x.r[id])}</td><td className="is-n">{x.p[id].toFixed(1)}</td></tr>; };
  const head = (n?: boolean) => <thead><tr>{n && <th className="is-n">No.</th>}<th>Team</th><th className="is-n">W-L</th><th className="is-n">Rating</th><th className="is-n">Prestige</th></tr></thead>;
  const best = [...x.stars].sort((a, b) => b.ovr - a.ovr || a.id - b.id).slice(0, 12), lead = level === here ? null : bestOf(x, level, c.seed, c.year);
  return (
    <div className="gx-page">
      <Title note={<Choice small label="League" value={level} options={LEVELS.map((k) => [k, LEVEL_NAME[k]] as const)} onChange={(v) => { setLevel(v); setAt(0); }} />}>The three leagues</Title>
      <p className="gx-dim">{level === here ? "This is the league you coach in. It is played in full." : `Followed from ratings, a week at a time. ${x.done ? "The season is over." : `Week ${x.week}.`}`}</p>
      <div className="gx-two">
        <Slab title={teamInfo(l, level, g * GROUP_SIZE[level]).group} aside={<label className="gx-field"><span>Table</span><select value={g} onChange={(e) => setAt(Number(e.target.value))}>{groups.map((i) => <option key={i} value={i}>{teamInfo(l, level, i * GROUP_SIZE[level]).group}</option>)}</select></label>}>
          <Scroller label="Table"><table className="gx-table">{head()}<tbody>{ids.map((id) => row(id))}</tbody></table></Scroller></Slab>
        <Slab title={level === "college" ? "Top ten" : "Best teams"}><Scroller label="Best teams"><table className="gx-table">{head(true)}<tbody>{(level === "college" ? poll(x, 10) : tableOf(x, x.p.map((_, i) => i)).slice(0, 10)).map((id, i) => row(id, i + 1))}</tbody></table></Scroller></Slab>
        <Slab title="Champions">{x.champs.length ? <ul className="gx-lines">{x.champs.slice().reverse().slice(0, 12).map((h) => <li key={h.year}><b>{h.year}</b>{teamTitle(l, level, h.team)} {h.score[0]}-{h.score[1]} over {teamInfo(l, level, h.over).city}{h.best ? `. Best player: ${h.best.name}, ${teamInfo(l, level, h.best.team).city}, ${h.best.text}` : ""}</li>)}</ul> : <Empty>The first champion is crowned at the end of this season.</Empty>}</Slab>
        <Slab title="Best players">{level === here ? <Btn onClick={() => go("leaders")}>Stat leaders</Btn> : <ul className="gx-lines">{lead && x.week > 0 && <li><b>Best season so far</b>{starName(lead.s)}, {lead.s.pos}, {teamInfo(l, level, lead.s.team).city}</li>}{best.map((s) => <li key={s.id}><b>{starName(s)}</b>{s.pos}, {teamInfo(l, level, s.team).city}, {level === "pro" ? `age ${s.age}` : classOf(s.yrs).toLowerCase()}, rated {s.ovr}. {x.week > 0 ? pastText(s.pos, lineOf(c.seed, level, c.year, s, x.week)) : ""}</li>)}</ul>}</Slab>
      </div>
    </div>
  );
}

/** College: your conference, and the best 25 of a hundred. */
export function CollegeTables() {
  const { c, go } = useGm();
  const l = c.ladder!;
  syncLeague(c);
  const st = table(c), x = l.sides.college, top = poll(x, 25, new Set(c.teams.map((t) => t.school!)));
  return (
    <div className="gx-page">
      <Title note={<Btn small onClick={() => go("leagues")}>Every conference</Btn>}>Standings and top 25</Title>
      <div className="gx-two">
        <Slab title={teamInfo(l, "college", placeOf(c, c.userTeam)).group}><Scroller label="Conference standings"><table className="gx-table"><thead><tr><th>School</th><th className="is-n">Conf</th><th className="is-n">All</th><th className="is-n">For</th><th className="is-n">Against</th></tr></thead><tbody>{conferenceTable(c).map((id) => <tr key={id} className={id === c.userTeam ? "is-you" : ""} style={teamVars(c.teams[id])}><td><button type="button" className="gx-club" onClick={() => go(`team:${id}`)}><Mark team={c.teams[id]} size={30} /><span>{c.teams[id].city}</span></button></td><td className="is-n"><b>{st[id].confW}-{st[id].confL}</b></td><td className="is-n">{recordOf(c, id)}</td><td className="is-n">{st[id].pf}</td><td className="is-n">{st[id].pa}</td></tr>)}</tbody></table></Scroller><p className="gx-dim">The first two play for the conference after week 12.</p></Slab>
        <Slab title="Top 25"><Scroller label="Top 25"><table className="gx-table"><thead><tr><th className="is-n">No.</th><th>School</th><th className="is-n">W-L</th></tr></thead><tbody>{top.map((p, i) => { const t = teamInfo(l, "college", p), f = fieldIndex(c, p); return <tr key={p} className={f === c.userTeam ? "is-you" : ""} style={teamVars(t)}><td className="is-n">{i + 1}</td><td><span className="gx-club"><Crest c={c} level="college" team={p} size={28} /><span>{t.city}</span></span></td><td className="is-n">{x.w[p]}-{x.l[p]}</td></tr>; })}</tbody></table></Scroller><p className="gx-dim">The first eight after the conference title games play for the national title. They come from the 32 schools on the main schedule. Six wins are enough for a bowl.</p></Slab>
      </div>
    </div>
  );
}

/** Who might come next year. */
export function Recruits() {
  const { c, update, go } = useGm();
  const b = c.ladder?.board, [id, setId] = useState<number | null>(null), [said, setSaid] = useState<Said | null>(null), [show, setShow] = useState<"all" | "mine" | "need">("all");
  if (!b || !c.prospects.length) { const fresh = teamPlayers(c.userTeam, c.players).filter((p) => p.yrs === 0).sort((x, y) => ovr(y) - ovr(x)); return <div className="gx-page"><Title>Recruiting</Title><p className="gx-lead">{c.phase === "draft" || c.phase === "camp" ? "Signing day is over. These are your new players." : "The next class is on the board when the season starts."}</p><Slab>{fresh.map((p) => <Person key={p.id} p={p} sub={`${p.pos}, ${stars(b?.rows[p.id]?.stars ?? 1)}`} right={<Rating p={p} />} />)}</Slab></div>; }
  const have = (p: Player) => teamPlayers(c.userTeam, c.players).filter((x) => x.pos === p.pos && x.yrs < 3).length;
  const list = c.prospects.filter((x) => b.rows[x.playerId] && c.players[x.playerId]).filter((x) => show === "all" || (show === "mine" ? b.rows[x.playerId].offer || b.rows[x.playerId].like > 0 : have(c.players[x.playerId]) < 2)), pr = c.prospects.find((x) => x.playerId === id) ?? list[0], p = pr && c.players[pr.playerId], row = pr && b.rows[pr.playerId], race = pr ? raceFor(c, pr.playerId) : [], top = Math.max(1, ...race.map((r) => r.score));
  const act = (r: Said) => { setSaid(r); update(); };
  return (
    <div className="gx-page">
      <Title note={<span>{c.scoutPoints} hours left this week, {plural(placesLeft(c), "place")} to offer</span>}>Recruiting</Title>
      <div className="gx-tools"><Choice small label="Show" value={show} options={[["all", "Everybody"], ["need", "Where you are thin"], ["mine", "On your list"]]} onChange={setShow} /><Btn small onClick={() => go("auto")}>Let the staff do it</Btn></div>
      <div className="ld-recruit">
        <ol className="ld-list" aria-label="Recruits">{list.map((x) => { const q = c.players[x.playerId], r = b.rows[x.playerId], [lo, hi] = scoutedRange(c, x), first = raceFor(c, x.playerId)[0]; return <li key={x.playerId}><button type="button" aria-pressed={x.playerId === pr?.playerId} onClick={() => { setId(x.playerId); setSaid(null); }}><i>{x.rank}</i><b>{fullName(q)}</b><span>{q.pos}, {stars(r.stars)}, {lo === hi ? lo : `${lo} to ${hi}`}</span><em>{r.offer ? (first.you ? "You lead" : "Offered") : first.you ? "Likes you" : ""}</em></button></li>; })}{!list.length && <li><Empty>Nobody fits that.</Empty></li>}</ol>
        {pr && p && row && <Slab title={fullName(p)} aside={<span>{p.pos}, {stars(row.stars)}</span>}>
          <div className="ld-man"><Portrait player={p} size={120} plate /><p>{p.archetype}. Rated {scoutedRange(c, pr)[0]} to {scoutedRange(c, pr)[1]}, potential {potentialGrade(c, pr)}.{p.before?.length ? ` Played for ${teamInfo(c.ladder!, "hs", p.before.at(-1)![2]).city}: ${pastText(p.pos, p.before.at(-1)!)}.` : ""} You have {plural(have(p), "man", "men")} at his position next year.</p></div>
          <h3>His list</h3>
          <ul className="gx-skills">{race.map((r) => <li key={r.place}><span>{r.you ? "You" : teamInfo(c.ladder!, c.level!, r.place).city}</span><Bar value={(r.score / top) * 100} tone={r.you ? "good" : "team"} label={`Score ${r.score}`} /><b>{Math.round(r.score)}</b></li>)}</ul>
          <p className="gx-dim">{pull(c, p).why.map(([k, v]) => `${k} ${v > 0 ? "+" : ""}${v}`).join(", ")}{row.like ? `, your time +${Math.round(row.like)}` : ""}. On signing day he picks the highest score that offered him a place.</p>
          <div className="gx-row"><Btn look={row.offer ? "line" : "main"} onClick={() => act(offerPlace(c, p.id, !row.offer))}>{row.offer ? "Take the offer back" : "Offer a place"}</Btn></div>
          <div className="gx-wcard-do">{REACHES.map((x) => <button key={x.id} type="button" className="gx-pick" disabled={c.scoutPoints < x.hours || (x.id === "home" && row.home) || (x.id === "campus" && row.campus) || (x.id === "tape" && pr.scouted >= 3)} onClick={() => act(reach(c, p.id, x.id))}><b>{x.name}</b><span>{plural(x.hours, "hour")}. {x.about}</span></button>)}</div>
          {said && <p className={`gx-verdict is-${said.ok ? "good" : "bad"}`} role="status">{said.message}</p>}
        </Slab>}
      </div>
    </div>
  );
}

/** College, after the seniors have left: players who want another school. */
export function Transfers() {
  const { c, update } = useGm();
  const [said, setSaid] = useState<Said | null>(null), open = c.phase === "fa", list = open ? freeAgents(c).sort((a, b) => ovr(b) - ovr(a)) : [], n = teamPlayers(c.userTeam, c.players).length;
  return (
    <div className="gx-page">
      <Title note={<span>{n} of {LIMIT} on the team</span>}>Transfers</Title>
      <p className="gx-lead">{open ? "They have asked to leave their schools. You can ask each of them once, and he answers at once." : "Players change schools in the summer, after the seniors have left."}</p>
      {said && <p className={`gx-verdict is-${said.ok ? "good" : "bad"}`} role="status">{said.message}</p>}
      {open && <Scroller label="Players looking for a school"><table className="gx-table is-faces"><thead><tr><th>Player</th><th>Pos</th><th className="is-n">Ovr</th><th>Class</th><th>From</th><th className="is-n">Chance</th><th><span className="sr-only">Ask</span></th></tr></thead><tbody>{list.map((p) => { const from = p.before?.at(-1); return <tr key={p.id}><td><span className="gx-cell-p"><Portrait player={p} size={40} plate /><span><PlayerName p={p} /></span></span></td><td>{p.pos}</td><td className="is-n"><Rating p={p} /></td><td>{classOf(p.yrs)}</td><td>{p.college || (from ? teamInfo(c.ladder!, "college", from[2]).city : "")}</td><td className="is-n">{Math.round(chanceOf(c, p) * 100)}%</td><td className="is-act"><Btn small look="main" disabled={refused(c, p.id) || n >= LIMIT} onClick={() => { const r = askTransfer(c, p.id); setSaid(r); update(); }}>{refused(c, p.id) ? "Said no" : "Offer a place"}</Btn></td></tr>; })}</tbody></table></Scroller>}
    </div>
  );
}

/** Another school, as anybody can see it. */
export function TeamView({ at }: { at: number }) {
  const { c } = useGm();
  const t: Team = c.teams[at] ?? userTeam(c), men = teamPlayers(t.id, c.players).sort((a, b) => ovr(b) - ovr(a)), r = teamRating(t, c.players);
  return (
    <div className="gx-page" style={teamVars(t)}>
      <Title note={<span>{recordOf(c, t.id)}, {r.ovr} overall</span>}>{t.city} {t.name}</Title>
      <div className="gx-two"><Slab title="How they play"><Mark team={t} size={120} /><p>{t.offScheme} offense, {t.defBase} defense. Offense {r.off}, defense {r.def}.</p></Slab><Slab title="Best players">{men.slice(0, 14).map((p) => <Person key={p.id} p={p} sub={`${p.pos}, ${classOf(p.yrs).toLowerCase()}`} right={<Rating p={p} />} />)}</Slab></div>
    </div>
  );
}
/** What he did before this league, a line a season. */
export function Before({ p }: { p: Player }) {
  const { c } = useGm();
  if (!p.before?.length || !c.ladder) return null;
  return <Slab title="Before this">{<ul className="gx-lines">{p.before.slice().reverse().map((r: PastRow, i) => <li key={i}><b>{r[0]}</b>{teamInfo(c.ladder!, LEVELS[r[1]], r[2]).city}: {pastText(p.pos, r)}</li>)}</ul>}</Slab>;
}
