/** The pages that hold everything up until he has done something: after a game, signing day, the road to the draft, the end of a year. */
import { SafeScreen } from "../../../../components/ui/SafeScreen";
import type { StadiumTeam } from "../../field3d/look";
import { clubLook } from "../life";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { gmUi } from "../../gmUiSfx";
import { draftFilm, signingFilm } from "../../gmFilms";
import { headLook } from "../../gmCoachLook";
import type { LeagueBuild } from "../../gmLeague";
import { play, reducedMotion } from "../../shell/motion";
import { BOSS, dressedUp, kinOf } from "../../shell/people";
import { callsOf, SHEET, CHECKS, CHAPTER_NAMES, doStop, draftNight, endSummer, goOn, hallVote, man, market, myTeam, newYear, race, retire, role, secondYear, sign, stopNow, STOPS, teamWord, turnPro, walkOnly } from "../life";
import { BUILDS, FEATS, overallOf } from "../growth";
import { dollars } from "../money";
import { range } from "../recruit";
import { COLLEGES, collegeName, schemeOf } from "../schools";
import { SITUATIONS, type Situation } from "../impact";
import { TeamLogo } from "../../screens/ui";
import { Leaf, Press, SchoolCrest, useRoad } from "./bits";
import { DrillPlay } from "./DrillPlay";
import { EVENTS, gifts } from "../drills";
import { Book, OfferList } from "./Pages";

const Theatre = lazy(() => import("../../field3d/Theatre"));

/** What he set out to do and did, stamped one after another; everything else in plain lines. */
function Stamps({ notes }: { notes: string[] }) {
  const root = useRef<HTMLUListElement>(null), kinds = [["Dare made: ", "Dare made"], ["Goal reached: ", "Goal reached"], ["On the wall: ", "On the wall"]] as const, big = notes.flatMap((n) => { const k = kinds.find(([at]) => n.startsWith(at)); return k ? [{ name: k[1], text: n.slice(k[0].length) }] : []; });
  useEffect(() => { root.current?.querySelectorAll<HTMLElement>("li").forEach((el, i) => play(el, { transform: "scale(1.5) rotate(-7deg)", opacity: 0 }, { transform: "none", opacity: 1 }, { ms: 260, delay: 500 + i * 340 })); const ids = reducedMotion() ? [] : big.map((_, i) => window.setTimeout(() => gmUi("lockIn"), 640 + i * 340)); return () => ids.forEach((id) => window.clearTimeout(id)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <>{big.length > 0 && <ul className="ro-stamps" ref={root}>{big.map((b) => <li key={b.text}><i>{b.name}</i><b>{b.text.split(". ")[0]}</b><small>{b.text.split(". ").slice(1).join(". ")}</small></li>)}</ul>}{notes.filter((n) => !kinds.some(([at]) => n.startsWith(at))).map((n) => <p key={n} className="rd-lead">{n}.</p>)}</>;
}

/** What the game made of him: one grade, the plays behind it, and what it left him with. */
export function After() {
  const { l, touch } = useRoad(), x = l.last!, g = x.grade, won = g.won, felt = x.played ? l.trusts?.at(-1)?.by : undefined;
  return (
    <Leaf title={`${won ? "Won" : g.tied ? "Tied" : "Lost"} ${x.score[0]}-${x.score[1]}`} wide aside={<p className="rd-hours">against {x.against}</p>}>
      {x.played ? <>
        <div className="rd-grade"><b data-good={g.grade >= 75 || undefined}>{g.grade}</b><div><h2>{g.word}</h2><p>{g.impact} for what you did to the game, {g.stats} for the numbers. Seven parts to three.</p>{g.line && <p className="rd-lead">{g.line.pCmp} of {g.line.pAtt}, {g.line.pYds} yards, {g.line.pTd} {g.line.pTd === 1 ? "touchdown" : "touchdowns"}, {g.line.pInt} picked off{g.line.rAtt ? `, ${g.line.rYds} on the ground` : ""}</p>}</div></div>
        <h2 className="rd-h">The plays that made it</h2>
        <ol className="rd-plays">{g.plays.map((p) => <li key={p.n} data-good={p.good || undefined}><b>{p.worth > 0 ? "+" : ""}{p.worth}</b><div><span>{p.why}</span><small>{p.when}. {Math.abs(p.swing) >= 0.5 ? `The chance of winning went ${p.swing > 0 ? "up" : "down"} by ${Math.abs(Math.round(p.swing))} points.` : "It hardly moved the game."}{p.situations.length ? ` ${p.situations.map((s) => SITUATIONS[s]).join(", ")}.` : ""}</small></div></li>)}</ol>
        <p className="rd-lead">{(Object.keys(g.situations) as Situation[]).map((s) => `${SITUATIONS[s]}: ${g.situations[s]!.plays} ${g.situations[s]!.plays === 1 ? "play" : "plays"}`).join(". ")}.</p>
      </> : <p className="rd-lead">You did not play. You watched {race(l).name}, and you saw things.</p>}
      <h2 className="rd-h">What it left you</h2>
      <div className="rd-bank"><span><b>+{x.earned.skill}</b>skill</span><span><b>+{x.earned.mind}</b>mind</span><span><b>+{x.earned.body}</b>body</span>{x.slip && <span><b>{dollars(x.slip.left)}</b>this week</span>}</div>
      {felt !== undefined && <p className="rd-lead">Coach's trust: {Math.round(l.trust)}, {felt >= 0 ? "up" : "down"} {Math.abs(felt)}. {{ coach: `At ${CHECKS} you may change the play at the line.`, checks: `At ${SHEET.trust}, after ${SHEET.games} games for him, you call them all.`, sheet: "The call sheet is yours." }[callsOf(l)]}</p>}
      {x.gates.map((k) => <p key={k} className="rd-open">A gate is open: {BUILDS.find((b) => b.k === k)!.name}. {FEATS[k].text}. You did.</p>)}
      <Stamps notes={x.notes} />
      <div className="rd-row is-end"><Press big autoFocus onClick={() => { goOn(l); touch(); }}>{l.chapter === "pro" ? "Tuesday" : "Monday"}</Press></div>
    </Leaf>
  );
}

/** A film from the stage, the green room or the coach's office, with a way out. */
function Show({ kind, onDone }: { kind: "draft" | "sign"; onDone: () => void }) {
  const { l } = useRoad(), p = man(l), d = l.drafted, t: StadiumTeam = kind === "sign" ? myTeam(l) : clubLook(l, d!.club), [line, setLine] = useState(""), still = reducedMotion();
  const film = useMemo(() => (kind === "draft" ? draftFilm({ seed: l.seed, year: l.year, overall: d?.pick || 224, round: d?.round || 7 }) : signingFilm({ mood: l.chapter === "pro" ? "kid" : "star", seed: l.seed + l.year })), []); // eslint-disable-line react-hooks/exhaustive-deps
  const cast = useMemo(() => ({ man: dressedUp(p), boss: BOSS, one: kinOf(p, 0), two: kinOf(p, 1), three: kinOf(p, 2), agent: kinOf(p, 2), coach: { look: headLook(l.world!, myTeam(l)) } }) as never, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (still) { onDone(); return; } const id = window.setTimeout(onDone, film.ms + 300); return () => window.clearTimeout(id); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (still) return null;
  return <SafeScreen what="The film" quiet onBack={onDone}><div className="rd-show"><Suspense fallback={null}><Theatre film={film} team={t} cast={cast} num={p.num} name={`${p.first} ${p.last}`} title={kind === "draft" ? (d?.pick ? `Pick ${d.pick}` : "Signed") : "Signed"} onLine={setLine} /></Suspense>{line && <p>{line}</p>}<Press data-pad-go="" onClick={onDone}>Skip</Press></div></SafeScreen>;
}

export function Signing() {
  const { l, touch } = useRoad(), [hat, setHat] = useState<number | null>(null), s = hat === null ? null : COLLEGES[hat];
  if (s) return (
    <Leaf title={`${s.name}!`} aside={null}>
      <div className="rd-hat" style={{ "--a": s.colors[0], "--b": s.colors[1] } as React.CSSProperties}><i>{s.abbr}</i></div>
      <p className="rd-lead">The gym goes loud. Your mother has both hands over her mouth. The hat is a little too big, and nobody has ever minded less.</p>
      <p>Two years behind older men come first. You will grow in them. Then it is your turn.</p>
      <div className="rd-row is-end"><Press quiet onClick={() => setHat(null)}>Take it off again</Press><Press big autoFocus onClick={() => { sign(l, hat!); touch(`${collegeName(s)}`); }}>Sign it</Press></div>
    </Leaf>
  );
  return (
    <Leaf title="Signing day" wide aside={<p className="rd-hours">{l.offers.length} on the table</p>}>
      <p className="rd-lead">The table in the gym, a paper tablecloth, and the hats. {walkOnly(l) ? "Nobody called with a place for you. Two small schools have a jersey for a man who asks." : "Everybody who is going to call has called."}</p>
      <OfferList onSign={setHat} />
    </Leaf>
  );
}
export function Transfer() {
  const { l, touch } = useRoad(), b = l.book.at(-1)!, broke = l.vows.some((v) => v.kept === false);
  return (
    <Leaf title="Stay or go" wide>
      <p className="rd-lead">{b.team}, {b.record.join("-")}. {b.note}. {b.games ? `Your grade for the year is ${b.grade}.` : "You did not play."} The boards say {range(l).text}.{broke ? " A promise was broken, and everybody would understand." : ""}</p>
      <ul className="rd-offers">{l.offers.map((o) => { const s = COLLEGES[o.school]; return <li key={o.school} data-open style={{ "--a": s.colors[0], "--b": s.colors[1] } as React.CSSProperties}><div className="rd-side"><SchoolCrest school={s} size={44} /><span><b>{collegeName(s)}</b><small>{o.chart === 1 ? "The job is yours" : "You compete for it"}. {schemeOf(o.school)}. {o.pays ? `${dollars(o.pays)} a week` : "No share"}</small></span><Press onClick={() => { secondYear(l, o.school); touch(`${s.name} it is.`); }}>Go there</Press></div></li>; })}</ul>
      <div className="rd-row is-end"><Press big autoFocus onClick={() => { secondYear(l, null); touch("Unfinished business."); }}>Stay</Press></div>
    </Leaf>
  );
}

const ANSWERS = [
  { q: "Draw it up for us. What did you see?", a: ["Two safeties, so I knew the middle was open before the snap", "He was open, so I threw it", "The coach called it"], best: 0 },
  { q: "Tell us about a day it went wrong.", a: ["The line had a bad day", "I forced one, then I forced another. I do not do that any more", "I do not think about losses"], best: 1 },
  { q: "You are up three with two minutes to go. Third and seven. What do you want?", a: ["The deep ball. Put them away", "A run, and trust the defense", "Something quick with a way out, and I stay in bounds"], best: 2 },
  { q: "Our quarterback has been here for eleven years. How do you feel about sitting?", a: ["I came to play", "I would ask him for his notebook", "It is up to you"], best: 1 },
] as const;
/** The five stops. Together they can move him by about half a round. */
export function Stops() {
  const { l, touch, play } = useRoad(), s = stopNow(l), [n, setN] = useState(0), [sum, setSum] = useState(0), [go, setGo] = useState(false), [trips, setTrips] = useState<number[]>([]), [film, setFilm] = useState(false), p = man(l);
  const end = (score: number, words: string) => { doStop(l, score, words); setGo(false); setN(0); setSum(0); touch(); };
  if (!s) {
    if (film && l.drafted) return <Show kind="draft" onDone={() => { l.step = "drafted"; touch(); }} />;
    return (
      <Leaf title="Draft night" wide>
        <p className="rd-lead">Your own table. Your mother has a new dress. The phone lies in the middle, face up, and everybody pretends not to look at it.</p>
        <p>The boards say <b>{range(l).text}</b>. {l.stops.map((x) => `${x.title}: ${x.score}`).join(". ")}.</p>
        <p>Nobody can tell you who calls, or when. It could be a club that never showed its hand.</p>
        <div className="rd-row is-end"><Press big autoFocus onClick={() => { draftNight(l); setFilm(true); }}>Sit down</Press></div>
      </Leaf>
    );
  }
  if (go && (s.id === "combine" || s.id === "proday" || s.id === "allstar")) {
    const event = s.id;
    return <DrillPlay key={event} ids={EVENTS[event]} title={s.title} venue={event === "combine" ? "hall" : event === "proday" ? "field" : "stadium"} seed={event} onDone={(list) => {
      const got = gifts(p, list), mean = list.reduce((a, b) => a + b.score, 0) / list.length, best = [...list].sort((a, b) => b.score - a.score)[0];
      l.drills = { ...l.drills, [event]: list };
      const words = `${best.text}${got.length ? `. ${got.map((g) => `+${g.by} ${BUILDS.find((b) => b.k === g.k)?.name.toLowerCase() ?? g.k}`).join(", ")}` : ""}`;
      if (event === "allstar") { l.star = { night: Math.round(mean) }; setGo(false); touch(words); } else end(mean, words);
    }} />;
  }
  return (
    <Leaf title={s.title} wide aside={<p className="rd-hours">Stop {l.stops.length + 1} of {STOPS.length}. {range(l).text}</p>}>
      <p className="rd-lead">{s.about}</p>
      {s.id === "allstar" && l.star ? <><p>The skills night is done: {l.star.night} of 100. Tomorrow is the game, East against West, and every club has somebody in the stands.</p><div className="rd-row is-end"><Press quiet onClick={() => end(l.star!.night * 0.5 + 27, "A good night, and a seat for the game")}>Let the game go by</Press><Press big autoFocus onClick={() => play("star")}>Play the game</Press></div></>
        : !go ? <div className="rd-row is-end"><Press quiet onClick={() => end(55, "Did what was asked")}>Let it go by</Press><Press big autoFocus onClick={() => setGo(true)}>{s.id === "talks" ? "Sit down" : s.id === "visits" ? "Pack a bag" : "Get ready"}</Press></div>
        : s.id === "talks" ? (() => { const q = ANSWERS[(n + (l.seed % 4)) % 4], m = l.moments[0]; return n >= 3 ? <div><p>They close the folder. Somebody at the end of the table is still writing.</p><div className="rd-row is-end"><Press big autoFocus onClick={() => end(34 + sum * 17 + p.attrs.awr * 0.12, sum >= 3 ? "The room went quiet, the good way" : sum === 2 ? "Solid in the room" : "They wanted to hear more")}>Shake hands</Press></div></div>
          : <div className="rd-quiz"><p>{n === 0 && m ? `They put a still from the ${m.against} game on the wall. ${m.when}: ${m.text.toLowerCase()}. ` : ""}{q.q}</p><ul>{q.a.map((a, i) => <li key={a}><Press onClick={() => { setSum(sum + (i === q.best ? 1 : 0)); setN(n + 1); }}>{a}</Press></li>)}</ul></div>; })()
        : s.id === "visits" ? <div><p>Five clubs have asked. You can make three of them.</p><ul className="rd-clubs">{[...l.stock].sort((a, b) => b.like - a.like).slice(0, 5).map((v) => { const t = l.clubs.find((c) => c.id === v.club)!; return <li key={v.club}><span className="rd-dot" style={{ background: t.colors[0], borderColor: t.colors[1] }} aria-hidden="true" /><div><b>{t.city} {t.name}</b><small>They like you. How much, they do not say.</small></div><Press aria-pressed={trips.includes(v.club)} onClick={() => setTrips(trips.includes(v.club) ? trips.filter((x) => x !== v.club) : trips.length < 3 ? [...trips, v.club] : trips)}>{trips.includes(v.club) ? "Going" : "Go"}</Press></li>; })}</ul>
          <div className="rd-row is-end"><Press big disabled={trips.length < 1} onClick={() => { for (const v of l.stock) if (trips.includes(v.club)) { v.know = Math.min(1, v.know + 0.25); v.like = Math.min(100, v.like + 2 + l.trust * 0.02); } end(56 + l.regard * 0.2 + l.calm * 0.08, `Saw ${trips.length} ${trips.length === 1 ? "building" : "buildings"}, and remembered the names`); }}>Fly</Press></div></div>
        : null}
    </Leaf>
  );
}

export function Drafted({ league }: { league: () => Promise<LeagueBuild | null> }) {
  const { l, touch } = useRoad(), d = l.drafted!, t = l.clubs.find((c) => c.id === d.club)!, [busy, setBusy] = useState(false);
  return (
    <Leaf title={d.pick ? `Pick ${d.pick}` : "The phone rang after all"} wide>
      <div className="rd-hat" style={{ "--a": t.colors[0], "--b": t.colors[1] } as React.CSSProperties}><i>{t.abbr}</i></div>
      <p className="rd-lead">{d.pick ? `Round ${d.round}. The ${t.city} ${t.name}.` : `Seven rounds, and nobody said your name. Then ${t.city} called. A chance is a chance.`}{d.passed.length ? ` ${d.passed.length} ${d.passed.length === 1 ? "club" : "clubs"} thought about it and went another way. You will remember which: ${d.passed.slice(0, 3).map((id) => l.clubs.find((c) => c.id === id)!.city).join(", ")}.` : ""}</p>
      <div className="rd-row is-end"><Press big autoFocus disabled={busy} onClick={() => { setBusy(true); void league().then((x) => { turnPro(l, x); touch(); }); }}>{busy ? "On the plane" : "Go and sign"}</Press></div>
    </Leaf>
  );
}
export function Summer() {
  const { l, touch } = useRoad(), [seen, setSeen] = useState(false), [work, setWork] = useState(false), x = race(l);
  if (!seen) return <Show kind="sign" onDone={() => setSeen(true)} />;
  if (work) return <DrillPlay ids={EVENTS.camp} title="Rookie camp" venue="camp" seed="camp" onDone={(list) => { const mean = list.reduce((a, b) => a + b.score, 0) / list.length, got = gifts(man(l), list); l.drills = { ...l.drills, camp: list }; endSummer(l, 20 + mean * 0.75); touch(`Out of camp: ${role(l).toLowerCase()}.${got.length ? ` ${got.map((g) => `+${g.by} ${BUILDS.find((b) => b.k === g.k)?.name.toLowerCase() ?? g.k}`).join(", ")}.` : ""}`); }} />;
  return (
    <Leaf title="Rookie summer" wide aside={<p className="rd-hours">{teamWord(myTeam(l))}</p>}>
      {<>
        <p className="rd-lead">{dollars(l.salary * 1e6)} a year for four years. A locker between a man with grey in his beard and {x.name}, who was here first.</p>
        <p>Camp and three preseason games decide what you are in the first week. The staff has you at <b>{x.me}</b>, and {x.name} at <b>{x.him}</b>. Nobody here promises you anything.</p>
        <div className="rd-row is-end"><Press quiet onClick={() => { endSummer(l, 55); touch(`Out of camp: ${role(l).toLowerCase()}.`); }}>Let camp go by</Press><Press big autoFocus onClick={() => setWork(true)}>To camp</Press></div></>}
    </Leaf>
  );
}
export function YearEnd() {
  const { l, touch } = useRoad(), b = l.book.at(-1)!, p = man(l), up = l.years <= 1, m = useMemo(() => (up ? market(l) : null), [l.year]), [ask, setAsk] = useState(0), [said, setSaid] = useState(""), [busy, setBusy] = useState(false), h = hallVote(l), age = p.age; // eslint-disable-line react-hooks/exhaustive-deps
  const next = (pick: Parameters<typeof newYear>[1]) => { setBusy(true); window.setTimeout(() => { newYear(l, pick); touch(`${l.year}. Year ${l.book.filter((x) => x.chapter === "pro").length + 1}.`); }, 40); };
  const mine = m ? Math.round((m.ask * (ask ? 1.08 : 1)) * 10) / 10 : 0;
  return (
    <Leaf title={`The end of ${b.year}`} wide aside={<p className="rd-hours">Age {age}, rated {overallOf(p)}</p>}>
      <p className="rd-lead">{b.team}, {b.record.join("-")}. {b.games ? `Grade ${b.grade}. ${b.line.pYds} yards, ${b.line.pTd} touchdowns, ${b.line.pInt} picked off.` : "You watched it."} {l.awards.filter((a) => a.endsWith(`${b.year}`)).join(". ")}</p>
      {busy ? <p role="status">The winter goes by.</p> : m ? <>
        <h2 className="rd-h">Your contract is up</h2>
        <ul className="rd-offers">
          <li data-open><div className="rd-side"><span><b>Stay with {myTeam(l).city}</b><small>{dollars(mine * 1e6)} a year, {m.years} years{said ? `. ${said}` : ""}</small></span><Press disabled={ask > 0} onClick={() => { const ok = l.trust > 45 && l.regard + l.trust > 70; setAsk(1); setSaid(ok ? "They came up a little" : "They laughed, kindly"); if (!ok) setAsk(0.0001); }}>Ask for more</Press><Press big onClick={() => next({ club: l.world!.userTeam, pay: ask === 1 ? mine : m.ask, years: m.years })}>Sign</Press></div></li>
          {m.from.map((o) => { const t = l.world!.teams[o.club]; return <li key={o.club} data-open style={{ "--a": t.colors[0], "--b": t.colors[1] } as React.CSSProperties}><div className="rd-side"><span className="rd-mark" aria-hidden="true"><TeamLogo team={t} size={44} /></span><span><b>{teamWord(t)}</b><small>{dollars(o.pay * 1e6)} a year, {o.years} years. {"★".repeat(Math.round(o.stars))} program. You start</small></span><Press onClick={() => next(o)}>Go there</Press></div></li>; })}
        </ul></> : <p>{l.years - 1} {l.years - 1 === 1 ? "year" : "years"} left at {dollars(l.salary * 1e6)}.</p>}
      <p className="rd-lead">If you stopped today the Hall of Fame would give you {h.share}%. It takes 80.</p>
      {!busy && <div className="rd-row is-end"><Press quiet onClick={() => { retire(l); touch(); }}>Stop here</Press>{!m && <Press big autoFocus onClick={() => next(null)}>Another year</Press>}</div>}
    </Leaf>
  );
}
export function Finish({ onExit }: { onExit: () => void }) {
  const { l } = useRoad(), h = hallVote(l), p = man(l);
  useEffect(() => { document.querySelectorAll(".rd-life li").forEach((el, i) => play(el, { transform: "translateX(-24px)", opacity: 0 }, { transform: "none", opacity: 1 }, { ms: 400, delay: Math.min(3000, i * 90) })); }, []);
  return (
    <Leaf title={`${p.first} ${p.last}`} wide aside={<p className="rd-hours">{l.book.length} seasons</p>}>
      <div className="rd-grade"><b data-good={h.in || undefined}>{h.share}%</b><div><h2>{h.in ? "The Hall of Fame. First name, last name, number." : "Not the Hall. A life, all the same."}</h2><p>{h.why.join(". ")}. It takes 80.</p></div></div>
      <Book />
      <h2 className="rd-h">All of it</h2>
      <ol className="rd-diary rd-life">{l.diary.map((d, i) => <li key={i}><b>{d.year}</b>{d.text} <small>{CHAPTER_NAMES[d.chapter]}</small></li>)}</ol>
      <div className="rd-row is-end"><Press big autoFocus onClick={onExit}>Close the locker</Press></div>
    </Leaf>
  );
}
