/** Gameday: two clubs face to face, the season along the top, and the three things you can do right now. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { isFired, OFFSEASON, phaseName, summerOf, rosterCounts, rosterLimit, userGame, userTeam, weekLabel } from "../gmCareer";
import { teamRating } from "../gmLeague";
import { ovr, shortName } from "../gmPlayers";
import type { ScheduledGame, Team } from "../gmTypes";
import { EASE, play, reducedMotion } from "./motion";
import { Bar, Btn, CountUp, Mark, PlayerName, Portrait, Rating, toneOf, useDeal, useHints, useShell, useTilt } from "./parts";
import { PlayoffWeek } from "./Playoffs";
import { JobOffers } from "./Ladder";
import { playoffsSet } from "./nav";
import { bossOf } from "../gmWords";
import { placeOf } from "../ladder/sides";
import { Pic, type PicName } from "./Pic";
import {
  advanceLabel, cash, focusGame, isOffseason, keyMatchup, myScore, oppOf, ordinal, divisionPlace, outcome, phaseHelp, plural, recordOf, roundLabel, stories, table, thisWeekGames, userGames, weekCards, whyItMatters,
} from "./selectors";
import { teamVars } from "./theme";
import { powerRankings, starsOf } from "./races";
import { forecast } from "./selectors";
import { clubOf } from "../gmOwner";
import { campOf } from "../gmCamp";
import { radioShow, type Line } from "../gmRadio";
import { hush, say } from "../gmVoice";
import { useGm } from "../screens/ui";

/** The strip and the matchup share the game being looked at with the frame, which tints the stadium to match. */
export type Look = { team: Team; side: "left" | "right" } | null;
export function Gameday({ onLook }: { onLook?: (t: Look) => void }) {
  const { c } = useGm();
  if (isFired(c)) return <Fired />;
  // Out of it, or resting: the week still has games, and they lead.
  if (c.phase === "playoffs" && !userGame(c) && playoffsSet(c)) return <PlayoffWeek />;
  return isOffseason(c) ? <Offseason /> : <Season key={`${c.year}-${c.week}`} onLook={onLook} />;
}

function Season({ onLook }: { onLook?: (t: Look) => void }) {
  const { c } = useGm();
  const games = userGames(c);
  const now = focusGame(c);
  const [id, setId] = useState(now?.id ?? -1);
  const g = games.find((x) => x.id === id) ?? now;
  const opp = g ? oppOf(c, g) : null;
  useEffect(() => { onLook?.(opp && g ? { team: opp, side: g.away === opp.id ? "left" : "right" } : null); return () => onLook?.(null); }, [g?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useHints([["Arrows", "Season strip"]]);
  return (
    <div className="gx-gd">
      <Strip games={games} at={g?.id ?? -1} now={now?.id ?? -1} onPick={setId} />
      <div className="gx-hub">
        {g && opp ? <Matchup key={g.id} g={g} /> : <h1 className="gx-gd-none" tabIndex={-1} data-screen-title>No games on the schedule</h1>}
        <aside className="gx-hub-l" aria-label="Your club"><DivisionPanel /><ClubPanel /></aside>
        <aside className="gx-hub-r" aria-label="Your week"><TodoPanel /><StarsPanel /></aside>
      </div>
      <Actions g={g ?? null} back={() => now && setId(now.id)} />
    </div>
  );
}

/** The race you are in, four clubs deep. */
function DivisionPanel() {
  const { c, go } = useGm();
  const d = divisionPlace(c), st = table(c);
  return (
    <section className="gx-hp" data-deal>
      <button type="button" className="gx-hp-h" onClick={() => go("league")}><b>{d.name}</b><span>{ordinal(d.place)}</span></button>
      <ol className="gx-hp-div">{d.order.map((id) => <li key={id} className={id === c.userTeam ? "is-me" : ""} style={teamVars(c.teams[id])}><Mark team={c.teams[id]} size={22} /><b>{c.teams[id].name}</b><span>{recordOf(c, id)}</span><i className={st[id].streak > 0 ? "is-up" : st[id].streak < 0 ? "is-down" : ""}>{st[id].streak ? `${st[id].streak > 0 ? "W" : "L"}${Math.abs(st[id].streak)}` : ""}</i></li>)}</ol>
    </section>
  );
}
function ClubPanel() {
  const { c, go } = useGm();
  const job = Math.round(c.jobSecurity);
  if (c.level) { const p = c.ladder!.sides[c.level].p[placeOf(c, c.userTeam)]; return (
    <section className="gx-hp" data-deal>
      <button type="button" className="gx-hp-h" onClick={() => go("coach")}><b>The school</b><span>Prestige {p.toFixed(1)}</span></button>
      <dl className="gx-hp-bars">
        <div><dt>Job security</dt><dd>{job}</dd><Bar value={job} tone={toneOf(job, 60, 30)} /></div>
        <div><dt>Reputation</dt><dd>{Math.round(c.ladder!.rep)}</dd><Bar value={c.ladder!.rep} /></div>
      </dl>
      <p className="gx-dim">{c.goal}</p>
    </section>); }
  const club = clubOf(c);
  return (
    <section className="gx-hp" data-deal>
      <button type="button" className="gx-hp-h" onClick={() => go("owner")}><b>The club</b><span className={club.cash < 0 ? "is-bad" : ""}>{cash(club.cash)}</span></button>
      <dl className="gx-hp-bars">
        <div><dt>Job security</dt><dd>{job}</dd><Bar value={job} tone={toneOf(job, 60, 30)} /></div>
        <div><dt>Fans</dt><dd>{Math.round(club.fans)}</dd><Bar value={club.fans} tone={toneOf(club.fans, 60, 30)} /></div>
      </dl>
      <p className="gx-dim">{c.goal}</p>
    </section>
  );
}
/** What is waiting on you, most urgent first. */
function TodoPanel() {
  const { c, go } = useGm();
  const all = weekCards(c), list = all.slice(0, 4);
  return (
    <section className="gx-hp" data-deal>
      <button type="button" className="gx-hp-h" onClick={() => go("week")}><b>On your desk</b><span>{all.length || "Clear"}</span></button>
      {list.length ? <ul className="gx-hp-todo">{list.map((x) => <li key={x.id}><button type="button" onClick={() => go(x.go ?? "week")}><b>{x.title}</b>{x.figure && <span>{x.figure}</span>}</button></li>)}</ul> : <p className="gx-dim">Nothing needs you before kickoff.</p>}
    </section>
  );
}
/** Your best man at each thing so far. Before week one, your best players. */
function StarsPanel() {
  const { c, go } = useGm();
  const mine = Object.values(c.players).filter((p) => p.teamId === c.userTeam && !p.ps);
  const stat = (k: "pYds" | "rYds" | "recYds" | "sck") => mine.map((p) => ({ p, v: c.seasonStats[p.id]?.[k] ?? 0 })).sort((a, b) => b.v - a.v)[0];
  const rows = ([["Passing", stat("pYds")], ["Rushing", stat("rYds")], ["Receiving", stat("recYds")], ["Sacks", stat("sck")]] as const).filter(([, x]) => x && x.v > 0);
  const best = mine.slice().sort((a, b) => ovr(b) - ovr(a)).slice(0, 4);
  return (
    <section className="gx-hp" data-deal>
      <button type="button" className="gx-hp-h" onClick={() => go(rows.length ? "leaders" : "roster")}><b>{rows.length ? "Team leaders" : "Best players"}</b></button>
      <ul className="gx-hp-stars">{rows.length ? rows.map(([k, x]) => <li key={k}><Portrait player={x.p} size={34} /><p><PlayerName p={x.p} /><span>{k}</span></p><strong>{x.v.toLocaleString("en-US")}</strong></li>) : best.map((p) => <li key={p.id}><Portrait player={p} size={34} /><p><PlayerName p={p} /><span>{p.pos}</span></p><Rating p={p} /></li>)}</ul>
    </section>
  );
}

function Strip({ games, at, now, onPick }: { games: ScheduledGame[]; at: number; now: number; onPick: (id: number) => void }) {
  const { c } = useGm();
  const root = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    const el = root.current, on = el?.querySelector<HTMLElement>("[aria-checked=true]");
    if (!el || !on) return;
    const to = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
    el.scrollTo?.({ left: to, behavior: first.current || reducedMotion() ? "auto" : "smooth" });
    first.current = false;
  }, [at]);
  const step = (e: React.KeyboardEvent) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault(); e.stopPropagation();
    const n = games[Math.max(0, Math.min(games.length - 1, games.findIndex((g) => g.id === at) + d))];
    if (!n) return;
    onPick(n.id);
    root.current?.querySelector<HTMLElement>(`[data-g="${n.id}"]`)?.focus({ preventScroll: true });
  };
  return (
    <div className="gx-strip" ref={root} role="radiogroup" aria-label={`${c.year} season, game by game`} onKeyDown={step}>
      {games.map((g) => {
        const o = oppOf(c, g), s = myScore(c, g), home = g.home === c.userTeam || g.neutral;
        const r = s && outcome(s);
        return (
          <button key={g.id} type="button" role="radio" data-g={g.id} aria-checked={g.id === at} tabIndex={g.id === at ? 0 : -1} className={`gx-strip-g${g.id === now ? " is-now" : ""}`} style={teamVars(o)} onClick={() => onPick(g.id)}
            aria-label={`${roundLabel(g)}, ${home ? "home to" : "away at"} ${o.city} ${o.name}${s ? `, ${r === "W" ? "won" : r === "L" ? "lost" : "tied"} ${s[0]} to ${s[1]}` : ""}`}>
            <span>{g.id === now && !g.result ? "This week" : roundLabel(g).split(" ").slice(0, g.round ? 1 : 2).join(" ")}</span>
            <span className="gx-strip-o"><Mark team={o} size={30} /><b>{home ? "" : "@"}{o.abbr}</b></span>
            {s ? <span className={`gx-res is-${r}`}><b>{r}</b> {s[0]}-{s[1]}</span> : <span className="gx-dim">{recordOf(c, o.id)}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Matchup({ g, why }: { g: ScheduledGame; /** Said in place of what the game means to your club, when you are not in it. */ why?: string }) {
  const { c } = useGm();
  const away = c.teams[g.away], home = c.teams[g.home];
  const ra = useMemo(() => teamRating(away, c.players), [away, c]), rh = useMemo(() => teamRating(home, c.players), [home, c]);
  const duel = useMemo(() => (g.result || why ? null : keyMatchup(c, g)), [c, g, g.result, why]);
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    // Marks swing in from each side and lock; names slam up from the field.
    play(el.querySelector(".is-away .gx-mu-mark"), { opacity: 0, transform: "translateX(-46%) rotate(-16deg)" }, { opacity: 1, transform: "none" }, { ms: 620, ease: EASE.slam });
    play(el.querySelector(".is-home .gx-mu-mark"), { opacity: 0, transform: "translateX(46%) rotate(16deg)" }, { opacity: 1, transform: "none" }, { ms: 620, ease: EASE.slam });
    el.querySelectorAll(".gx-mu-name").forEach((x) => play(x, { opacity: 0, transform: "translateY(60%) scaleY(1.5)" }, { opacity: 1, transform: "none" }, { ms: 420, delay: 220, ease: EASE.slam }));
    el.querySelectorAll(".gx-sweep").forEach((x) => play(x, { opacity: 0.85, transform: "translateX(-140%) skewX(-20deg)" }, { opacity: 0, transform: "translateX(240%) skewX(-20deg)" }, { ms: 700, delay: 420 }));
  }, []);
  const side = (t: Team, home: boolean) => (
    <div className={`gx-mu-side ${home ? "is-home" : "is-away"}`} style={teamVars(t)}>
      <div className="gx-mu-mark"><Mark team={t} /><i className="gx-sweep" aria-hidden="true" /></div>
      <div className="gx-mu-name"><span>{t.city}</span><b style={{ "--n": t.name.length } as CSSProperties}>{t.name}</b><em>{recordOf(c, t.id)}{table(c)[t.id].streak ? `, ${table(c)[t.id].streak > 0 ? `won ${table(c)[t.id].streak}` : `lost ${-table(c)[t.id].streak}`}` : ""}</em>{t.coach && <small className="gx-mu-coach">{t.id === c.userTeam ? c.coachName === "Coach" ? "Your team" : `Coach ${c.coachName}` : t.coach.name}</small>}</div>
    </div>
  );
  const air = forecast(c, g);
  const chip = (label: string, a: number, b: number, i: number) => (
    <div className="gx-vs-row" key={label}><CountUp className={a > b ? "is-up" : ""} value={a} delay={i * 90} /><span>{label}</span><CountUp className={b > a ? "is-up" : ""} value={b} delay={i * 90} /></div>
  );
  return (
    <div className="gx-mu" ref={root}>
      <h1 className="sr-only" tabIndex={-1} data-screen-title>{`${roundLabel(g)}: ${away.city} ${away.name} ${g.neutral ? "against" : "at"} ${home.city} ${home.name}${g.result ? `, final ${g.result.score[1]} to ${g.result.score[0]}` : ""}`}</h1>
      {side(away, false)}
      <div className="gx-mu-mid">
        <p className="gx-mu-when">{roundLabel(g)}</p>
        {g.result ? (
          <div className="gx-mu-score"><CountUp value={g.result.score[1]} className={g.result.score[1] >= g.result.score[0] ? "is-up" : ""} /><span>{g.result.ot ? "Final, OT" : "Final"}</span><CountUp value={g.result.score[0]} className={g.result.score[0] >= g.result.score[1] ? "is-up" : ""} /></div>
        ) : <div className="gx-vs">{chip("Ovr", ra.ovr, rh.ovr, 0)}{chip("Off", ra.off, rh.off, 1)}{chip("Def", ra.def, rh.def, 2)}</div>}
        <p className="gx-dim">{g.neutral ? "Neutral field" : `${home.stadium}${home.dome ? ", indoors" : ""}`}</p>
        <p className="gx-mu-sky"><b>{air.time}</b>{home.dome ? "" : air.sky}</p>
      </div>
      {side(home, true)}
      <div className="gx-why">
        <p>{why ?? whyItMatters(c, g)}</p>
        {duel && (
          <div className="gx-duel">
            <Portrait player={duel.mine} size={56} plate /><p><b>Key matchup</b><PlayerName p={duel.mine} short /> <Rating p={duel.mine} /> <i>against</i> <PlayerName p={duel.theirs} short /> <Rating p={duel.theirs} /></p><Portrait player={duel.theirs} size={56} plate />
          </div>
        )}
        {g.result?.mvp != null && c.players[g.result.mvp] && <div className="gx-duel"><Portrait player={c.players[g.result.mvp]} size={56} plate /><p><b>Player of the game</b><PlayerName p={c.players[g.result.mvp]} /> <Rating p={c.players[g.result.mvp]} /></p></div>}
      </div>
    </div>
  );
}

export function ActionCard({ pic, title, note, onClick, disabled, main }: { pic: PicName; title: string; note: string; onClick: () => void; disabled?: boolean; main?: boolean }) {
  const { ref, ...tilt } = useTilt<HTMLButtonElement>(6);
  return (
    <button ref={ref} type="button" className={`gx-act${main ? " is-main" : ""}`} data-deal onClick={onClick} disabled={disabled} {...tilt}>
      <span className="gx-act-pic"><Pic name={pic} /></span>
      <span className="gx-act-t"><b>{title}</b><span>{note}</span></span>
    </button>
  );
}

function Actions({ g, back }: { g: ScheduledGame | null; back: () => void }) {
  const { c, go } = useGm();
  const { launch, advance, simWeek, openGame, busy } = useShell();
  const mineNow = !!g && g.week === c.week && g === thisWeekGames(c).find((x) => x.id === g.id);
  const bye = (c.phase === "regular" || c.phase === "playoffs") && !thisWeekGames(c).some((x) => x.home === c.userTeam || x.away === c.userTeam);
  const sig = `${g?.id}|${!!g?.result}|${c.week}`;
  const root = useDeal(sig, 70);
  const side = g?.home === c.userTeam ? 0 : 1;
  const others = thisWeekGames(c).filter((x) => !x.result && x !== g).length;
  let cards;
  if (bye) {
    cards = <>
      <ActionCard main pic="next" title="Advance" note={c.phase === "playoffs" ? "You have no game this week." : "You have the week off."} onClick={advance} disabled={busy} />
      <ActionCard pic="watch" title="Watch" note={others ? `${plural(others, "other game")} this week` : "Every score from this week"} onClick={() => go("scores")} />
      <ActionCard pic="recap" title="Weekly recap" note="Every score, who starred and the talking points" onClick={() => go("weekrecap")} />
    </>;
  } else if (g && mineNow && !g.result) {
    cards = <>
      <ActionCard main pic="coach" title="Coach" note="Call every play, or run them yourself on a PS5 or Xbox controller" onClick={() => launch(g, side)} disabled={busy} />
      <ActionCard pic="watch" title="Watch" note="See it live, with both sides coached for you" onClick={() => launch(g, null)} disabled={busy} />
      <ActionCard pic="sim" title={busy ? "Playing" : "Simulate"} note={others ? `Straight to the final score, here and in ${others} other games` : "Straight to the final score"} onClick={simWeek} disabled={busy} />
    </>;
  } else if (g?.result && mineNow) {
    cards = <>
      <ActionCard main pic="recap" title="Weekly recap" note={others ? `${others} games still to finish` : "Every score, who starred and what it means for you"} onClick={() => go("weekrecap")} />
      <ActionCard pic="box" title="Box score" note="Stats, scoring and highlights" onClick={() => openGame(g)} />
      <ActionCard pic="next" title="Advance" note={advanceLabel(c)} onClick={advance} disabled={busy} />
    </>;
  } else if (g) {
    cards = <>
      {g.result ? <ActionCard main pic="box" title="Box score" note="Stats, scoring and highlights" onClick={() => openGame(g)} /> : <ActionCard pic="practice" title="Scout them" note={c.level ? `See the ${oppOf(c, g).name} and their best players` : `Open the trade table and see the ${oppOf(c, g).name} roster`} onClick={() => go(`trades:${oppOf(c, g).id}`)} />}
      <ActionCard pic="phase" title="This week" note="Back to the game that is next" onClick={back} />
    </>;
  }
  return <div className="gx-acts" ref={root}>{cards}</div>;
}

// ---------------------------------------------------------------------------

function Offseason() {
  const { c, go } = useGm();
  const { advance, busy } = useShell();
  const t = userTeam(c);
  const card = weekCards(c).find((x) => x.kind === "phase")!;
  const root = useDeal(c.phase, 70);
  const k = rosterCounts(c, t.id);
  const last = c.history[c.history.length - 1];
  const open = campOf(c)?.battles.filter((b) => b.winner === undefined).length ?? 0;
  return (
    <div className="gx-off" ref={root}>
      <ol className="gx-phases" aria-label="Offseason calendar">
        {summerOf(c).map((p) => <li key={p} aria-current={p === c.phase ? "step" : undefined} className={OFFSEASON.indexOf(p) < OFFSEASON.indexOf(c.phase) ? "is-done" : ""}>{phaseName(c, p)}</li>)}
      </ol>
      <div className="gx-off-hero">
        <Mark team={t} className="gx-off-mark" />
        <div>
          <p className="gx-dim">{c.year} offseason</p>
          <h1 tabIndex={-1} data-screen-title>{phaseName(c, c.phase)}</h1>
          <p className="gx-lead">{phaseHelp(c)}</p>
          {c.phase === "cutdown" && <p>Active roster {k.active} of {rosterLimit(c)}. Practice squad {k.ps} of 16.</p>}
        </div>
        <div className="gx-off-fig"><b>{card.figure}</b><span>{card.figureNote}</span></div>
      </div>
      <div className="gx-acts">
        <ActionCard main pic={c.phase === "resign" ? "contract" : c.phase === "fa" ? "contract" : c.phase === "camp" ? "practice" : c.phase === "cutdown" ? "box" : "watch"} title={c.level ? (c.phase === "resign" && c.ladder?.offers.length ? "Job offers" : ({ resign: "Recruiting", fa: "Transfers", draft: "Your new players", camp: "Camp battles" } as Record<string, string>)[c.phase]) : { resign: "Re-sign players", combine: "Scout prospects", fa: "Sign players", draft: "Enter the draft room", camp: "Hire coaches", cutdown: "Trim the roster" }[c.phase as "fa"] ?? "Open"} note={card.body} onClick={() => go(card.go!)} />
        {c.phase === "camp" && !c.level ? <ActionCard pic="practice" title="Camp battles" note={open ? `${plural(open, "job")} still to win` : "Every job is settled"} onClick={() => go("camp")} /> : <ActionCard pic="recap" title="Season recap" note={last ? `${last.year}: ${last.userFinish.toLowerCase()}` : "Your first recap lands when a season ends"} onClick={() => go(last ? `recap:${last.year}` : "history")} />}
        <ActionCard pic="next" title={c.phase === summerOf(c).at(-1) ? "Start the season" : "Advance"} note={busy ? "Working on it" : advanceLabel(c)} onClick={advance} disabled={busy} />
      </div>
    </div>
  );
}

function Fired() {
  const { c } = useGm();
  if (c.ladder?.offers.length) return <JobOffers />;
  const t = userTeam(c);
  return (
    <div className="gx-off">
      <div className="gx-off-hero">
        <Mark team={t} className="gx-off-mark" />
        <div>
          <p className="gx-dim">{weekLabel(c)}</p>
          <h1 tabIndex={-1} data-screen-title>You're fired</h1>
          <p className="gx-lead">{bossOf(c)} has seen enough. Job security fell to {Math.round(c.jobSecurity)}. Start a new career from Save slots in the options.</p>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

/** The week in a run of slabs: your result, every score, who starred, who leads the races and who is in. */
/** The Monday call-in show. It reads itself out on a voice that lives on this device; the words are always there. */
function Radio({ lines }: { lines: Line[] }) {
  const [at, setAt] = useState(-1);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => () => hush(), []);
  useEffect(() => {
    if (at < 0) return;
    if (at >= lines.length) { setAt(-1); return; }
    list.current?.children[at]?.scrollIntoView?.({ block: "nearest", behavior: reducedMotion() ? "auto" : "smooth" });
    return say(lines[at].text, lines[at].who === "host" ? 1.18 : lines[at].who === "analyst" ? 0.7 : 0.9 + (at % 3) * 0.14, () => setAt((x) => x + 1));
  }, [at, lines]);
  if (!lines.length) return null;
  return (
    <section className="gx-slab gx-radio" data-deal>
      <header className="gx-slab-head"><h2>Monday call-in show</h2><Btn small onClick={() => { if (at >= 0) { hush(); setAt(-1); } else setAt(0); }}>{at >= 0 ? "Stop" : "Play the show"}</Btn></header>
      <ol ref={list} className="gx-radio-l" tabIndex={0} aria-label="What was said">{lines.map((l, i) => <li key={i} className={`is-${l.who}${i === at ? " is-on" : ""}`}><b>{l.name}</b><p>{l.text}</p></li>)}</ol>
    </section>
  );
}

export function WeekRecap() {
  const { c, go } = useGm();
  const { simWeek, openGame, busy, advance } = useShell();
  const games = thisWeekGames(c).length && thisWeekGames(c).some((g) => g.result) ? thisWeekGames(c) : c.schedule.filter((g) => g.week === c.week - 1);
  const done = games.filter((g) => g.result), left = games.length - done.length;
  const root = useDeal(`${done.length}`, 160);
  const mine = done.find((g) => g.home === c.userTeam || g.away === c.userTeam);
  const week = games[0];
  const mvp = mine?.result?.mvp != null ? c.players[mine.result.mvp] : undefined;
  const upset = done.map((g) => { const [h, a] = g.result!.score; const w = h > a ? g.home : g.away, l = w === g.home ? g.away : g.home; return { g, w, l, gap: teamRating(c.teams[l], c.players).ovr - teamRating(c.teams[w], c.players).ovr, tie: h === a }; }).filter((x) => !x.tie && x.gap >= 3).sort((a, b) => b.gap - a.gap)[0];
  const close = done.slice().sort((a, b) => Math.abs(a.result!.score[0] - a.result!.score[1]) - Math.abs(b.result!.score[0] - b.result!.score[1]))[0];
  const hurt = mine?.result?.injuries.filter((i) => c.players[i.playerId]) ?? [];
  const d = divisionPlace(c);
  const stars = useMemo(() => starsOf(c, done), [c.year, c.week, done.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const ranks = useMemo(() => powerRankings(c), [c.year, c.week, done.length]); // eslint-disable-line react-hooks/exhaustive-deps
  // Written once for a set of results, so the show does not restart when something else on the page changes.
  const show = useMemo(() => radioShow(c, games), [c.year, c.week, done.length]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!done.length) return (
    <div className="gx-page"><header className="gx-title"><h1 tabIndex={-1} data-screen-title>Weekly recap</h1></header><p className="gx-empty">No games have finished this week. The recap fills in as they do.</p></div>
  );
  return (
    <div className="gx-page gx-wr" ref={root}>
      <header className="gx-title"><h1 tabIndex={-1} data-screen-title>{roundLabel(week)} recap</h1>
        <div className="gx-title-note">{left > 0 ? <Btn onClick={simWeek} busy={busy} disabled={busy}>Finish the other {plural(left, "game")}</Btn> : week.week === c.week && <Btn look="main" onClick={advance} busy={busy} disabled={busy}>{advanceLabel(c)}</Btn>}</div></header>
      {mine && (() => {
        const s = myScore(c, mine)!, o = oppOf(c, mine), r = outcome(s);
        return (
          <button type="button" className="gx-wr-mine" data-deal style={teamVars(r === "L" ? o : userTeam(c))} onClick={() => openGame(mine)}>
            <span className={`gx-res is-${r}`}><b>{r}</b>{r === "W" ? "Win" : r === "L" ? "Loss" : "Tie"}</span><Mark team={userTeam(c)} size={96} /><strong>{s[0]}</strong><i>to</i><strong>{s[1]}</strong><Mark team={o} size={96} />
            <span className="gx-wr-line">{mine.result!.quarters[0].map((_, i) => <em key={i}>{i < 4 ? `Q${i + 1}` : "OT"} {mine.result!.quarters[mine.home === c.userTeam ? 0 : 1][i]}-{mine.result!.quarters[mine.home === c.userTeam ? 1 : 0][i]}</em>)}</span>
          </button>
        );
      })()}
      {week.round === undefined && <div className="gx-wk">
        {([["Offensive player of the week", stars.offense], ["Defensive player of the week", stars.defense]] as const).map(([name, x]) => x && x.p.teamId !== null && (
          <section key={name} className="gx-wk-star" data-deal style={teamVars(c.teams[x.p.teamId])}><Portrait player={x.p} size={168} /><div><h2>{name}</h2><PlayerName p={x.p} /><span>{x.p.pos}, {c.teams[x.p.teamId].name}</span><p>{x.line}</p></div></section>))}
        <section className="gx-slab gx-wk-power" data-deal><h2>Power rankings</h2>
          <ol>{[...ranks.slice(0, 8), ...(ranks.findIndex((r) => r.id === c.userTeam) > 7 ? [ranks.find((r) => r.id === c.userTeam)!] : [])].map((r) => <li key={r.id} className={r.id === c.userTeam ? "is-you" : ""}><b>{ranks.indexOf(r) + 1}</b><i className={r.up ? (r.up > 0 ? "is-up" : "is-down") : ""}>{r.up === null || r.up === 0 ? <span className="sr-only">Same place</span> : <><span aria-hidden="true">{r.up > 0 ? "▲" : "▼"}</span>{Math.abs(r.up)}<span className="sr-only"> {r.up > 0 ? "up" : "down"}</span></>}</i><Mark team={c.teams[r.id]} size={28} /><strong>{c.teams[r.id].name}</strong><em>{r.record}</em><span>{r.why}</span></li>)}</ol>
        </section>
      </div>}
      <Radio lines={show} />
      <div className={`gx-wr-grid${mvp ? "" : " is-short"}`}>
        {mvp && <section className="gx-slab gx-wr-star" data-deal style={mvp.teamId !== null ? teamVars(c.teams[mvp.teamId]) : undefined}><h2>Player of the game</h2><Portrait player={mvp} size={190} /><p><PlayerName p={mvp} /><span>{mvp.pos}, {ovr(mvp)} overall</span></p></section>}
        <section className="gx-slab" data-deal>
          <h2>Around the league</h2>
          <ul className="gx-wr-scores">{done.filter((g) => g !== mine).map((g) => <li key={g.id}><button type="button" onClick={() => openGame(g)}><Score g={g} /></button></li>)}</ul>
        </section>
        <section className="gx-slab" data-deal>
          <h2>Talking points</h2>
          <ul className="gx-lines">
            {upset && <li><b>Upset</b>{c.teams[upset.w].name} beat the {c.teams[upset.l].name}, rated {upset.gap} points higher.</li>}
            {close && <li><b>Closest game</b>{c.teams[close.away].name} {close.result!.score[1]}, {c.teams[close.home].name} {close.result!.score[0]}{close.result!.ot ? " in overtime" : ""}.</li>}
            <li><b>{c.level === "college" ? "Your conference" : c.level ? "Your district" : "Your division"}</b>You are {ordinal(d.place)} in the {d.name} at {recordOf(c, c.userTeam)}.</li>
            {hurt.length > 0 && <li><b>Injuries</b>{hurt.map((i) => `${shortName(c.players[i.playerId])} (${plural(i.weeks, "week")})`).join(", ")}.</li>}
            {stories(c).filter((s) => s.kind === "trades" && s.unread).slice(0, 1).map((s) => <li key={s.id}><b>Trade desk</b>{s.title}.</li>)}
          </ul>
          <div className="gx-row"><Btn small onClick={() => go("leaders")}>Stat races</Btn><Btn small onClick={() => go(c.phase === "playoffs" ? "playoffs" : "league")}>{c.phase === "playoffs" ? "Bracket" : "Playoff picture"}</Btn></div>
        </section>
      </div>
    </div>
  );
}

export function Score({ g }: { g: ScheduledGame }) {
  const { c } = useGm();
  const [h, a] = g.result?.score ?? [null, null];
  return (
    <span className="gx-score">
      <span className={a === null || a >= h! ? "is-win" : ""}><Mark team={c.teams[g.away]} size={26} /><b>{c.teams[g.away].abbr}</b><strong>{a ?? ""}</strong></span>
      <span className={h === null || h >= a! ? "is-win" : ""}><Mark team={c.teams[g.home]} size={26} /><b>{c.teams[g.home].abbr}</b><strong>{h ?? ""}</strong></span>
    </span>
  );
}
