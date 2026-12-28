/** The playoffs section: the bracket, every game, one club's road to the Zuno Bowl, and the leaders. It reads the same for a club that is in, out, or was never there. */
import { BOWL, LEVEL } from "../gmWords";
import { useState, type CSSProperties } from "react";
import { Eye } from "lucide-react";
import { userGame } from "../gmCareer";
import { teamRating } from "../gmLeague";
import type { ScheduledGame, StatLine, Team } from "../gmTypes";
import { Matchup } from "./Gameday";
import { Btn, Choice, Empty, Mark, PlayerName, Portrait, Title, useDeal, useOpenPlayer, useShell } from "./parts";
import { halfOf, bracketOf, confName, eventOf, missingStats, playoffGames, playoffLeaders, regularRecord, roadOf, ROUND_TITLE, standingOf, statusLine, teamsLeft, winnerOf, type Bracket as Tree, type Leg, type Round, type Slot } from "./bracket";
import { Trophy } from "./Scenes";
import { advanceLabel, plural, ROUND_NAME } from "./selectors";
import { teamVars } from "./theme";
import { useGm } from "../screens/ui";

const mine = (g: ScheduledGame, id: number) => g.home === id || g.away === id;

export function PlayoffBracket() {
  const { c, go } = useGm();
  const b = bracketOf(c);
  const root = useDeal(`${c.week}`, 45);
  if (!b) return <NotYet />;
  const left = teamsLeft(c, b).length;
  return (
    <div className="gx-page po" ref={root}>
      <Title note={<Btn small onClick={() => go("road")}>{b.seeds[c.userTeam] ? "Your path" : "Path to the bowl"}</Btn>}>{c.year} playoffs</Title>
      <p className="po-status"><b>{statusLine(c, c.userTeam)}</b> {b.champion === null ? `${plural(left, "team")} left of ${b.field * 2}.` : b.champion === c.userTeam ? "" : `The ${c.teams[b.champion].name} are champions.`}</p>
      <div className="po-tree" data-field={b.field} role="group" aria-label="Playoff bracket">
        {b.rounds.map((r) => <RoundColumn key={r} r={r} b={b} />)}
      </div>
      <p className="gx-dim">The number beside a team is its seed. {LEVEL === "college" ? "" : "After each round the best seed left plays the lowest seed left. "} Open a finished game for its box score.</p>
    </div>
  );
}

function RoundColumn({ r, b }: { r: Round; b: Tree }) {
  const { c } = useGm();
  const now = eventOf(c) === r;
  if (r === "BOWL") return <section className={`po-round is-BOWL${now ? " is-now" : ""}`}><h2>{BOWL}</h2><BowlTie s={b.slots.find((x) => x.round === "BOWL")!} b={b} /></section>;
  return (
    <section className={`po-round is-${r}${now ? " is-now" : ""}`}>
      <h2>{ROUND_TITLE[r]}</h2>
      {([0, 1] as const).map((x) => (
        <div key={x} className={`po-side is-${x}`}>
          <h3>{r === "CONF" && LEVEL === "pro" ? `${confName(x)} title` : ROUND_TITLE[r]}<span>{confName(x)}</span></h3>
          {b.slots.filter((s) => s.round === r && s.conf === x).map((s) => <Tie key={s.key} s={s} b={b} />)}
        </div>
      ))}
    </section>
  );
}

/** What a press on a drawn game does: the box score once it is final, the preview before that. */
function useOpenTie(g: ScheduledGame | null) {
  const { go } = useGm();
  const { openGame } = useShell();
  return () => { if (g?.result) openGame(g); else if (g) go(`playoffgames:${g.id}`); };
}
const tieLabel = (g: ScheduledGame, teams: Team[], b: Tree, me: number) =>
  `${mine(g, me) ? "Your game. " : ""}${ROUND_NAME[g.round!]}: ${b.seeds[g.away]} seed ${teams[g.away].name} ${g.neutral ? "against" : "at"} ${b.seeds[g.home]} seed ${teams[g.home].name}${g.result ? `, final ${g.result.score[1]} to ${g.result.score[0]}. Open box score` : ". Open preview"}`;

function Line({ id, seed, score, won, note }: { id: number | null; seed?: number; score?: number; won: boolean | null; note: string }) {
  const { c } = useGm();
  if (id === null) return <span className="po-line is-open"><i /><em>{note}</em></span>;
  const t = c.teams[id];
  return <span className={`po-line${won === true ? " is-win" : won === false ? " is-out" : ""}`} style={teamVars(t)}><i>{seed}</i><Mark team={t} size={30} /><b><span className="is-name">{t.name}</span><span className="is-abbr">{t.abbr}</span></b><strong>{score ?? ""}</strong></span>;
}

function Tie({ s, b }: { s: Slot; b: Tree }) {
  const { c } = useGm();
  const g = s.game, w = g ? winnerOf(g) : null;
  const open = useOpenTie(g);
  const rows = <><Line id={s.away} seed={b.seeds[s.away ?? -1]} score={g?.result?.score[1]} won={w === null ? null : w === s.away} note={s.note} />
    <Line id={s.home} seed={b.seeds[s.home ?? -1]} score={g?.result?.score[0]} won={w === null ? null : w === s.home} note={s.note} />
    {g?.result?.ot && <small>Overtime</small>}</>;
  if (!g) return <div className="po-tie is-empty" data-deal>{rows}</div>;
  return <button type="button" data-deal className={`po-tie${mine(g, c.userTeam) ? " is-mine" : ""}${g.result ? " is-done" : ""}`} onClick={open} aria-label={tieLabel(g, c.teams, b, c.userTeam)}>{rows}</button>;
}

function BowlTie({ s, b }: { s: Slot; b: Tree }) {
  const { c } = useGm();
  const g = s.game, w = g ? winnerOf(g) : null;
  const open = useOpenTie(g);
  const side = (id: number | null, score: number | undefined, x: 0 | 1) => {
    const t = id === null ? null : c.teams[id];
    return (
      <span className={`po-bowl-side${w !== null ? (w === id ? " is-win" : " is-out") : ""}`} style={t ? teamVars(t) : undefined}>
        {t ? <><Mark team={t} size={96} /><b>{t.name}</b><em>{b.seeds[t.id]} seed, {regularRecord(c, t.id)}</em></> : <><i className="po-q" /><b>{confName(x)}</b><em>Champion</em></>}
        {score !== undefined && <strong>{score}</strong>}
      </span>
    );
  };
  const body = <><Trophy size={120} />{side(s.away, g?.result?.score[1], 1)}{side(s.home, g?.result?.score[0], 0)}
    <span className="po-bowl-foot">{w !== null ? `${c.teams[w].name}, champions` : g ? "Winner takes the title" : LEVEL === "pro" ? "Set after the conference titles" : "Set after the semifinals"}</span></>;
  return g
    ? <button type="button" data-deal className={`po-bowl${mine(g, c.userTeam) ? " is-mine" : ""}`} onClick={open} aria-label={tieLabel(g, c.teams, b, c.userTeam)}>{body}</button>
    : <div className="po-bowl is-empty" data-deal>{body}</div>;
}

const NotYet = () => <div className="gx-page"><Title>Playoffs</Title><Empty>The bracket is drawn when the regular season ends.</Empty></div>;

// ---------------------------------------------------------------------------
// Games

const BIG: Array<[keyof StatLine, string]> = [["pYds", "pass yds"], ["rYds", "rush yds"], ["recYds", "rec yds"], ["sck", "sacks"]];

export function PlayoffGames({ at }: { at?: number }) {
  const { c } = useGm();
  const b = bracketOf(c);
  const games = playoffGames(c), here = games.find((g) => g.id === at);
  const last = b ? [...b.rounds].reverse().find((r) => games.some((g) => g.round === r)) : undefined;
  const [round, setRound] = useState<Round>(here?.round ?? last ?? "WC");
  const root = useDeal(round, 60);
  if (!b) return <NotYet />;
  const list = games.filter((g) => g.round === round).sort((x, y) => Number(mine(y, c.userTeam)) - Number(mine(x, c.userTeam)) || x.id - y.id);
  const open = b.slots.filter((s) => s.round === round && !s.game);
  return (
    <div className="gx-page po" ref={root}>
      <Title note={<Choice small label="Round" value={round} options={b.rounds.map((r) => [r, ROUND_TITLE[r]] as const)} onChange={setRound} />}>{round === "BOWL" ? BOWL + "" : `${ROUND_TITLE[round]} games`}</Title>
      <div className="po-games" data-n={list.length}>{list.map((g) => <GameCard key={g.id} g={g} b={b} picked={g.id === at} />)}</div>
      {open.length > 0 && <section className="gx-slab"><h2>{list.length ? "Still to be drawn" : "Not drawn yet"}</h2><ul className="gx-lines">{open.map((s) => <li key={s.key}><b>{s.home !== null ? c.teams[s.home].name : s.conf === null ? BOWL + "" : confName(s.conf)}</b>{s.home !== null && s.round !== "BOWL" ? `Host the ${s.note.toLowerCase()}.` : `${s.note}.`}</li>)}</ul></section>}
    </div>
  );
}

function GameCard({ g, b, picked }: { g: ScheduledGame; b: Tree; picked: boolean }) {
  const { c, go } = useGm();
  const { openGame, launch, busy } = useShell();
  const w = winnerOf(g), me = mine(g, c.userTeam), live = c.phase === "playoffs" && g.week === c.week && !g.result;
  const mvp = g.result?.mvp != null ? c.players[g.result.mvp] : undefined;
  const row = (id: number, x: 0 | 1) => {
    const t = c.teams[id], r = teamRating(t, c.players);
    return (
      <div className={`po-g-team${w !== null ? (w === id ? " is-win" : " is-out") : ""}`} style={teamVars(t)}>
        <Mark team={t} size={64} />
        <span><i>{b.seeds[id]} seed, {regularRecord(c, id)}</i><b>{t.name}</b>{!g.result && <em>{r.ovr} overall, {r.off} offense, {r.def} defense</em>}{g.result && <em>{g.result.quarters[x].join("  ")}</em>}</span>
        {g.result && <strong>{g.result.score[x]}</strong>}
      </div>
    );
  };
  // Before kickoff the leaders are the season's best on each side; afterwards they are the game's.
  const best = (k: keyof StatLine) => {
    if (g.result) return playoffLeaders(c, k, 1, [g])[0];
    const ids = Object.keys(c.seasonStats).map(Number).filter((id) => { const p = c.players[id]; return p && (p.teamId === g.home || p.teamId === g.away); });
    const top = ids.sort((x, y) => c.seasonStats[y][k] - c.seasonStats[x][k])[0];
    return top !== undefined && c.seasonStats[top][k] > 0 ? { p: c.players[top], v: c.seasonStats[top][k] } : undefined;
  };
  return (
    <article className={`po-g${me ? " is-mine" : ""}${picked ? " is-picked" : ""}`} data-deal aria-label={`${c.teams[g.away].name} ${g.neutral ? "against" : "at"} ${c.teams[g.home].name}`}>
      {row(g.away, 1)}{row(g.home, 0)}
      <div className="po-g-more">
        <h3>{g.result ? (g.result.ot ? "Final in overtime. Leaders" : "Final. Leaders") : "Season leaders"}</h3>
        <ul>{BIG.map(([k, l]) => { const x = best(k); return x && <li key={k} style={x.p.teamId !== null ? teamVars(c.teams[x.p.teamId]) : undefined}><PlayerName p={x.p} short /><span>{x.p.teamId !== null ? c.teams[x.p.teamId].abbr : ""}</span><b>{x.v}</b><i>{l}</i></li>; })}</ul>
        {mvp && <p>Player of the game: <PlayerName p={mvp} /></p>}
      </div>
      <div className="po-g-act">
        <span className="gx-dim">{g.neutral ? "Neutral field" : c.teams[g.home].stadium}</span>
        {g.result ? <Btn onClick={() => openGame(g)} data-autofocus={picked || undefined}>Box score</Btn>
          : live ? <>{me && <Btn look="main" onClick={() => go("gameday")}>Go to Gameday</Btn>}<Btn look={me ? "line" : "main"} disabled={busy} onClick={() => launch(g, null)}><Eye size={16} aria-hidden="true" />Watch live</Btn></> : null}
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------
// Path

const LEG_WORD: Record<Leg["state"], string> = { bye: "Rested", won: "Won", lost: "Lost", next: "Next", later: "To come", never: "Did not get here" };

/** One club's road drawn down a field: a round every stretch of grass, and the Zuno Bowl painted in the end zone. */
export function Road({ at }: { at?: number }) {
  const { c } = useGm();
  const b = bracketOf(c);
  const start = at ?? (b?.seeds[c.userTeam] ? c.userTeam : b?.champion ?? (b ? Number(Object.keys(b.seeds).sort((x, y) => b.seeds[Number(x)] - b.seeds[Number(y)])[0]) : 0));
  const [id, setId] = useState(start);
  const root = useDeal(`${id}`, 80);
  const { openGame } = useShell();
  if (!b) return <NotYet />;
  const t = c.teams[id], legs = roadOf(c, id), s = standingOf(c, id, b);
  const reached = legs.filter((l) => l.state === "won" || l.state === "bye").length;
  const all = Object.keys(b.seeds).map(Number).sort((x, y) => halfOf(c, x) - halfOf(c, y) || b.seeds[x] - b.seeds[y]);
  return (
    <div className="gx-page po" ref={root}>
      <Title note={<label className="gx-field"><span>Team</span><select value={id} onChange={(e) => setId(Number(e.target.value))}>{([0, 1] as const).map((x) => <optgroup key={x} label={confName(x)}>{all.filter((i) => halfOf(c, i) === x).map((i) => <option key={i} value={i}>{b.seeds[i]}. {c.teams[i].city} {c.teams[i].name}{i === c.userTeam ? " (you)" : ""}</option>)}</optgroup>)}</select></label>}>Path to the {BOWL}</Title>
      {!b.seeds[c.userTeam] && <p className="gx-dim">{statusLine(c, c.userTeam)} Pick any team in the field to follow its road.</p>}
      <div className="po-road-top" style={teamVars(t)}><Mark team={t} size={84} /><span><b>{t.city} {t.name}</b><i>{confName(halfOf(c, id))} No. {b.seeds[id]} seed, {regularRecord(c, id)}</i></span><p>{statusLine(c, id)}</p></div>
      <ol className="po-road" style={{ ...teamVars(t), "--legs": legs.length } as CSSProperties} data-state={s.state}>
        {legs.map((l, i) => {
          const o = l.game ? c.teams[l.game.home === id ? l.game.away : l.game.home] : null;
          const r = l.game?.result, score = r ? (l.game!.home === id ? r.score : [r.score[1], r.score[0]]) : null;
          return (
            <li key={l.round} className={`is-${l.state} is-${l.round}`} data-deal>
              <h2>{ROUND_TITLE[l.round]}</h2>
              {i === reached && s.state !== "champion" && <i className="po-ball" aria-hidden="true" />}
              <strong>{LEG_WORD[l.state]}{score ? ` ${score[0]}-${score[1]}` : ""}</strong>
              {o && <span className="po-road-o"><Mark team={o} size={46} /><span><b>{o.name}</b><i>{l.game!.neutral ? "Neutral field" : l.game!.home === id ? "At home" : "On the road"}, {b.seeds[o.id]} seed</i></span></span>}
              {l.state === "bye" && <p>The top {b.field === 7 ? "seed rests" : "two seeds rest"} this week.</p>}
              {l.state === "later" && <div className="po-could"><p>Could meet</p><span>{l.could.map((x) => <Mark key={x} team={c.teams[x]} size={30} />)}</span><p className="gx-dim">{l.could.map((x) => c.teams[x].abbr).join(", ")}</p></div>}
              {r && <Btn small onClick={() => openGame(l.game!)}>Box score</Btn>}
            </li>
          );
        })}
        <li className={`po-zone${s.state === "champion" ? " is-champ" : ""}`} aria-label={s.state === "champion" ? "Champions" : "The title"}><span>{s.state === "champion" ? "Champions" : BOWL}</span></li>
      </ol>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Leaders

const STATS: Array<[keyof StatLine, string]> = [["pYds", "Passing yards"], ["pTd", "Passing touchdowns"], ["rYds", "Rushing yards"], ["rTd", "Rushing touchdowns"], ["recYds", "Receiving yards"], ["recTd", "Receiving touchdowns"], ["tkl", "Tackles"], ["sck", "Sacks"], ["dInt", "Interceptions"], ["fgm", "Field goals"]];
export function PlayoffLeaders() {
  const { c } = useGm();
  const b = bracketOf(c);
  const [only, setOnly] = useState<"all" | "left">("all");
  const open = useOpenPlayer();
  if (!b) return <NotYet />;
  const left = new Set(teamsLeft(c, b)), any = playoffGames(c).some((g) => g.result);
  return (
    <div className="gx-page po">
      <Title note={b.champion === null ? <Choice small label="Teams" value={only} options={[["all", "All teams"], ["left", "Still playing"]]} onChange={setOnly} /> : undefined}>Playoff leaders</Title>
      <p className="gx-dim">{any ? "Totals from playoff games only." : "No playoff game has finished yet."}{missingStats(c) ? " Some games were played before this save kept player stats for every playoff game." : ""}</p>
      {any && <div className="gx-leads">{STATS.map(([k, label]) => {
        const rows = playoffLeaders(c, k, 99).filter((r) => only === "all" || (r.p.teamId !== null && left.has(r.p.teamId))).slice(0, 5), [top] = rows;
        return (
          <section key={k} className="gx-lead5" style={top?.p.teamId != null ? teamVars(c.teams[top.p.teamId]) : undefined}><h2>{label}</h2>
            {top ? <><button type="button" className="gx-lead5-top" onClick={(e) => open(top.p.id, e.currentTarget.querySelector(".gx-face"))}><Portrait player={top.p} /><span><b>{top.p.last}</b><i>{top.p.pos}, {top.p.teamId !== null ? c.teams[top.p.teamId].abbr : "FA"}, {plural(top.gp, "game")}</i></span><strong>{top.v}</strong></button>
              <ol>{rows.slice(1).map(({ p, v }, i) => <li key={p.id}><i>{i + 2}</i><PlayerName p={p} /><span>{p.teamId !== null ? c.teams[p.teamId].abbr : "FA"}</span><b>{v}</b></li>)}</ol></> : <Empty>Nobody has one yet.</Empty>}
          </section>);
      })}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Gameday when your club is not playing

/** The week belongs to whoever is still in it. The best game leads, and every one can be watched. */
export function PlayoffWeek() {
  const { c, go } = useGm();
  const { launch, openGame, advance, busy } = useShell();
  const b = bracketOf(c)!, round = eventOf(c);
  const games = playoffGames(c).filter((g) => g.round === round);
  const lead = games.slice().sort((x, y) => Number(!!x.result) - Number(!!y.result) || b.seeds[x.home] + b.seeds[x.away] - b.seeds[y.home] - b.seeds[y.away])[0];
  const [id, setId] = useState(lead?.id ?? -1);
  const g = games.find((x) => x.id === id) ?? lead;
  if (!g || userGame(c)) return null;
  const why = g.result ? `The ${c.teams[winnerOf(g)!].name} ${round === "BOWL" ? "are champions" : "go through"}.` : round === "BOWL" ? "One game for the title." : "The loser's season ends here.";
  return (
    <div className="gx-gd po-week">
      <div className="po-week-pick" role="group" aria-label="Games this round">
        {games.map((x) => <button key={x.id} type="button" aria-pressed={x.id === g.id} onClick={() => setId(x.id)} aria-label={`${c.teams[x.away].name} ${x.neutral ? "against" : "at"} ${c.teams[x.home].name}${x.result ? ", final" : ""}`}><Mark team={c.teams[x.away]} size={28} /><b>{x.result ? `${x.result.score[1]}-${x.result.score[0]}` : `${b.seeds[x.away]} at ${b.seeds[x.home]}`}</b><Mark team={c.teams[x.home]} size={28} /></button>)}
        <p>{statusLine(c, c.userTeam)}</p>
      </div>
      <Matchup key={g.id} g={g} why={why} />
      <div className="po-week-act">
        {g.result ? <Btn look="main" onClick={() => openGame(g)}>Box score</Btn> : <Btn look="main" disabled={busy} onClick={() => launch(g, null)}><Eye size={18} aria-hidden="true" />Watch live</Btn>}
        <Btn onClick={() => go("playoffs")}>Bracket</Btn>
        <Btn onClick={advance} disabled={busy} busy={busy}>{advanceLabel(c)}</Btn>
      </div>
    </div>
  );
}
