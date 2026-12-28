/** Scouting all year, and draft night when it comes: who is on the clock, the board, and every pick walking to the podium. */
import { useMemo, useState } from "react";
import { Star } from "lucide-react";
import { aiPick, athleticScore, combineLine, currentPick, draftOrder, draftPlayer, draftProgress, needProspects, pickKey, pickLabel, potentialGrade, rookieSalary, scout, scoutedRange, SCOUT_COST, teamNeeds, upcomingPicks } from "../gmDraft";
import { autoOf } from "../gmAuto";
import { OFFSEASON } from "../gmCareer";
import { teamPlayers } from "../gmLeague";
import { heightOf, heightText, weightOf } from "../gmPhysique";
import { fullName } from "../gmPlayers";
import { gmUi } from "../gmUiSfx";
import { POSITIONS, type Career, type Prospect } from "../gmTypes";
import { draftFilm } from "../gmFilms";
import { director } from "./motion";
import { Ask, Bar, Btn, Choice, Empty, Field, Flag, Mark, PlayerName, Portrait, Scroller, Slab, Title, useOpenPlayer, useShell } from "./parts";
import { cash, plural } from "./selectors";
import { callFor } from "../gmWarRoom";
import { sceneFor } from "./Scenes";
import { WarRoom } from "./WarRoom";
import { teamVars } from "./theme";
import { useGm } from "../screens/ui";

const range = ([a, b]: [number, number]) => (a === b ? `${a}` : `${a} to ${b}`);

export function DraftRoom({ start }: { start?: string }) {
  const { c, update, go } = useGm();
  const { scene, save } = useShell();
  const [pos, setPos] = useState("All");
  const [view, setView] = useState<"board" | "mine" | "results">("board");
  const [sel, setSel] = useState<number | null>(() => (start && c.prospects.some((p) => p.playerId === Number(start)) ? Number(start) : null));
  const [asking, setAsking] = useState<"pick" | "rest" | null>(null);
  const night = c.phase === "draft";
  const pk = currentPick(c);
  const theirs = autoOf(c).draft === "computer";
  const mineNow = !!pk && night && pk.owner === c.userTeam && !theirs;
  const board = c.prospects.filter((pr) => pos === "All" || c.players[pr.playerId].pos === pos).filter((pr) => view !== "mine" || pr.starred).sort((a, b) => a.rank - b.rank).slice(0, 120);
  const [hung, setHung] = useState(0);
  const call = useMemo(() => (night && !theirs && pk && pk.overall !== hung ? callFor(c) : null), [c, c.updatedAt, night, theirs, hung, pk?.overall]); // eslint-disable-line react-hooks/exhaustive-deps
  const chosen = c.prospects.find((p) => p.playerId === sel) ?? board[0];
  const needs = teamNeeds(c, c.userTeam);
  const fit = needProspects(c, c.userTeam, 3);
  const order = useMemo(() => (night ? [] : draftOrder(c)), [c, c.updatedAt, night]); // eslint-disable-line react-hooks/exhaustive-deps
  // The next draft is this league year's, until it has been held.
  const draftYear = c.year + (["camp", "cutdown"].includes(c.phase) ? 1 : 0);
  const mine = c.picks.filter((p) => p.owner === c.userTeam && p.year === draftYear && p.playerId === undefined);
  const done = draftProgress(c);

  /** How his night goes: twenty seconds in the first round, five at the end. */
  const filmOf = (label: string) => { const overall = Number(label.replace(/\D/g, "")); return draftFilm({ seed: c.seed, year: c.year, overall, round: c.picks.find((x) => x.year === c.year && x.overall === overall)?.round ?? 7 }); };
  /** Runs picks for the other clubs. `one` stops after a single pick and shows it. */
  const run = (stop: "one" | "mine" | "end") => {
    director.clear();
    let shown: { id: number; team: number; label: string } | null = null, rings = false;
    for (let guard = 0; guard < 300; guard++) {
      const p = currentPick(c);
      if (!p || (stop !== "end" && p.owner === c.userTeam && !(theirs && (stop === "one" || !shown)))) break;
      const id = aiPick(c, p.owner);
      if (id === null) break;
      draftPlayer(c, id);
      shown = { id, team: p.owner, label: `Pick ${p.overall}` };
      if (stop === "one") break;
      // Somebody is willing to move down for you: stop and pick up.
      if (stop === "mine" && !theirs && callFor(c)?.kind === "sells") { rings = true; break; }
    }
    if (shown) gmUi("pickIn");
    update(stop === "one" || !shown ? undefined : stop === "end" ? "The draft is complete." : rings ? "The phone is ringing." : "Your pick is up.");
    save();
    if (stop === "one" && shown) void scene(sceneFor.pick({ playerId: shown.id, line: "", big: shown.label, team: shown.team, film: filmOf(shown.label) }, `${c.teams[shown.team].name} select ${fullName(c.players[shown.id])}.`, false));
  };
  const take = () => {
    if (!chosen || !pk) return;
    const id = chosen.playerId, label = `Pick ${pk.overall}`;
    draftPlayer(c, id);
    gmUi("pickIn");
    setAsking(null);
    setSel(null);
    update(`You drafted ${fullName(c.players[id])}.`);
    save();
    void scene(sceneFor.pick({ playerId: id, line: "", big: label, team: c.userTeam, film: filmOf(label) }, `With ${label.toLowerCase()} you select ${fullName(c.players[id])}, ${c.players[id].pos}.`, true));
  };

  return (
    <div className="gx-page gx-draft">
      <Title note={<span className="gx-home-r"><b>{c.scoutPoints}</b><i>Scouting points</i><b>{mine.length}</b><i>Your picks</i></span>}>{night ? "Draft night" : "Scouting"}</Title>
      {night && pk && (
        <section className={`gx-clock${mineNow ? " is-mine" : ""}`} style={teamVars(c.teams[pk.owner])} aria-label="On the clock">
          <Mark team={c.teams[pk.owner]} size={104} />
          <div><span>Round {pk.round}, pick {pk.overall}</span><strong>{mineNow ? "You're on the clock" : `${c.teams[pk.owner].name} on the clock`}</strong>
            {mineNow && fit.length > 0 && <p>Best at your thinnest spots: {fit.map((pr) => `${c.players[pr.playerId].pos} ${fullName(c.players[pr.playerId])} (#${pr.rank})`).join(", ")}.</p>}</div>
          <div className="gx-row">
            {mineNow ? <><Btn look="main" onClick={() => setAsking("pick")} disabled={!chosen}>Draft {chosen ? c.players[chosen.playerId].last : ""}</Btn><Btn onClick={() => go("trades")}>Trade the pick</Btn></>
              : <><Btn look="main" onClick={() => run("mine")}>Run to your pick</Btn><Btn onClick={() => run("one")}>Next pick</Btn><Btn look="quiet" onClick={() => setAsking("rest")}>Run the rest</Btn></>}
          </div>
        </section>
      )}
      {night && !pk && <p className={`gx-verdict is-${done.total ? "good" : "warn"}`} role="status">{done.total ? "Every pick is in. Undrafted players become free agents when you advance." : "No club holds a pick in this year's draft, so nobody is on the clock. The whole class becomes free agents when you advance."}</p>}
      {night && pk && <WarRoom chosen={chosen} call={call} onAnswer={() => setHung(pk.overall ?? 0)} />}
      {asking === "pick" && chosen && pk && <Ask label="Confirm draft pick" yes="Confirm pick" onYes={take} onNo={() => setAsking(null)}><p>Draft {c.players[chosen.playerId].pos} {fullName(c.players[chosen.playerId])} with pick {pk.overall}? He signs for 4 years at {cash(rookieSalary(pk.overall!))}. It can't be undone.</p></Ask>}
      {asking === "rest" && <Ask label="Run the rest of the draft" bad yes="Pick for everyone" onNo={() => setAsking(null)} onYes={() => { setAsking(null); run("end"); }}><p>Pick for every team, yours included, until the draft ends?</p></Ask>}
      {night && (
        <ol className="gx-upnext" aria-label="Upcoming picks">{upcomingPicks(c, 12).map((u) => <li key={u.overall} className={u.owner === c.userTeam ? "is-mine" : ""} style={teamVars(c.teams[u.owner])}><b>{u.overall}</b><Mark team={c.teams[u.owner]} size={28} /><span>{c.teams[u.owner].abbr}{u.traded ? `, from ${c.teams[u.orig].abbr}` : ""}</span></li>)}</ol>
      )}
      <div className="gx-tools">
        <Choice small label="View" value={view} options={[["board", "Big board"], ["mine", "Starred"], ["results", night || c.picks.some((p) => p.year === c.year && p.playerId !== undefined) ? "Picks made" : "Your picks"]]} onChange={setView} />
        <Field label="Position"><select value={pos} onChange={(e) => setPos(e.target.value)}><option>All</option>{POSITIONS.map((x) => <option key={x}>{x}</option>)}</select></Field>
        <span className="gx-dim">{night && done.total ? `${done.made} of ${done.total} picks made. ` : ""}{teamPlayers(c.userTeam, c.players).length} on your roster, thinnest at {needs.join(", ")}.</span>
      </div>
      {view === "results" ? <Results c={c} mine={mine.map((p) => pickLabel(p, c.teams))} /> : (
        <div className="gx-boardsplit">
          <Scroller label={`${night ? c.year : draftYear} draft class`}>
            <table className="gx-table"><caption>{draftYear} draft class</caption><thead><tr><th className="is-n">Rank</th><th>Prospect</th><th>Pos</th><th className="is-n">Overall</th><th>Potential</th><th className="is-n">40</th><th className="is-n">Bench</th><th className="is-n">Vert</th><th className="is-n">Shuttle</th><th className="is-n">Cone</th><th className="is-n">Athletic</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>{board.map((pr) => { const p = c.players[pr.playerId], cl = combineLine(c, pr); return (
                <tr key={pr.playerId} className={chosen === pr ? "is-sel" : ""}>
                  <td className="is-n">{pr.rank}</td>
                  <td><StarBtn pr={pr} name={fullName(p)} /><button type="button" className="gx-name" aria-pressed={chosen === pr} onClick={() => setSel(pr.playerId)}>{fullName(p)}</button></td>
                  <td>{p.pos}</td><td className="is-n">{range(scoutedRange(c, pr))}</td><td>{potentialGrade(c, pr)}</td><td className="is-n">{cl.forty.toFixed(2)}</td><td className="is-n">{cl.bench}</td><td className="is-n">{cl.vertical}</td><td className="is-n">{cl.shuttle.toFixed(2)}</td><td className="is-n">{pr.combine.cone.toFixed(2)}</td><td className="is-n">{athleticScore(c, pr)}</td>
                  <td className="is-act">{pr.scouted < 3 && <Btn small disabled={c.scoutPoints < SCOUT_COST} aria-label={`Scout ${fullName(p)} for ${SCOUT_COST} points`} onClick={() => { scout(c, p.id); setSel(p.id); update(); }}>Scout ({SCOUT_COST})</Btn>}</td>
                </tr>
              ); })}</tbody></table>
            {!board.length && <Empty>{view === "mine" ? "Star a prospect to keep him here." : c.prospects.length ? "No prospects at this position." : "The next class arrives with the new season."}</Empty>}
          </Scroller>
          {chosen && <Report pr={chosen} />}
        </div>
      )}
      {!night && order.length > 0 && <p className="gx-dim">Draft order if the season ended today: {order.slice(0, 8).map((id, i) => `${i + 1} ${c.teams[id].abbr}`).join(", ")}.{OFFSEASON.includes(c.phase) ? "" : " The draft opens in the offseason."}</p>}
      <p className="gx-dim">Scouting narrows the overall range. The third trip reveals potential. Combine numbers are free for everyone.</p>
    </div>
  );
}

function StarBtn({ pr, name }: { pr: Prospect; name: string }) {
  const { update } = useGm();
  return <button type="button" className={`gx-star${pr.starred ? " is-on" : ""}`} aria-pressed={!!pr.starred} aria-label={`Star ${name}`} onClick={() => { pr.starred = !pr.starred; update(); }}><Star size={17} fill={pr.starred ? "currentColor" : "none"} aria-hidden="true" /></button>;
}

function Report({ pr }: { pr: Prospect }) {
  const { c, update } = useGm();
  const open = useOpenPlayer();
  const p = c.players[pr.playerId];
  const [lo, hi] = scoutedRange(c, pr);
  const cl = combineLine(c, pr);
  return (
    <Slab as="aside" className="gx-report gx-sticky" title="Scouting report" aside={<StarBtn pr={pr} name={fullName(p)} />}>
      <div className="gx-report-top"><Portrait player={p} size={150} plate /><div><h3>{fullName(p)}</h3><p>{p.pos}, age {p.age}<br />{heightText(heightOf(p))}, {weightOf(p)} lb<br />{p.college}</p><p>Ranked #{pr.rank} {pr.proDay ? <Flag tone="good">Pro day</Flag> : null}</p></div></div>
      <div className="gx-range" role="img" aria-label={`Overall between ${lo} and ${hi}`}><span>Overall</span><i><u style={{ left: `${lo}%`, width: `${Math.max(2, hi - lo)}%` }} /></i><b>{range([lo, hi])}</b></div>
      <ul className="gx-skills">{([["40 yards", cl.forty.toFixed(2), (5.4 - cl.forty) / 1.2], ["Bench", `${cl.bench}`, cl.bench / 36], ["Vertical", `${cl.vertical}`, (cl.vertical - 20) / 24], ["Shuttle", cl.shuttle.toFixed(2), (5 - cl.shuttle) / 1.1], ["Athletic score", `${athleticScore(c, pr)}`, athleticScore(c, pr) / 99]] as const).map(([l, t, v]) => <li key={l}><span>{l}</span><Bar value={v * 100} /><b>{t}</b></li>)}</ul>
      <p>Potential <b className="gx-pot">{potentialGrade(c, pr)}</b> <span className="gx-dim">{pr.scouted >= 3 ? "Fully scouted" : `${plural(3 - pr.scouted, "trip")} until it is known`}</span></p>
      <div className="gx-row">
        {pr.scouted < 3 && <Btn look="main" disabled={c.scoutPoints < SCOUT_COST} onClick={() => { scout(c, p.id); update(); }}>Scout him, {SCOUT_COST} points</Btn>}
        <Btn disabled={pr.scouted < 2} title={pr.scouted < 2 ? "Scout him twice to open his page" : undefined} onClick={(e) => open(p.id, e.currentTarget)}>Open his page</Btn>
      </div>
    </Slab>
  );
}

function Results({ c, mine }: { c: Career; mine: string[] }) {
  const made = c.picks.filter((p) => p.playerId !== undefined && p.year === c.year).sort((a, b) => a.overall! - b.overall!);
  return (
    <div className="gx-two">
      <Slab title="Picks made">{made.length ? <ol className="gx-made">{made.map((p) => { const pl = c.players[p.playerId!]; return <li key={pickKey(p)} className={p.owner === c.userTeam ? "is-mine" : ""}><b>{p.overall}</b><Mark team={c.teams[p.owner]} size={26} /><span>{c.teams[p.owner].abbr}</span>{pl ? <><PlayerName p={pl} /><i>{pl.pos}, {pl.college}</i></> : <i>No longer in the league</i>}</li>; })}</ol> : <Empty>No picks have been made this year.</Empty>}</Slab>
      <Slab title="Picks you still own">{mine.length ? <ul className="gx-lines">{mine.map((m) => <li key={m}>{m}</li>)}</ul> : <Empty>You have no picks left in this draft.</Empty>}</Slab>
    </div>
  );
}
