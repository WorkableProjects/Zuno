/** Everything that opens from the locker. */
import { ArrowDown, ArrowUp, Check, KeyRound, Lock, Minus, Plus } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { gmUi } from "../../gmUiSfx";
import { portraitUrl } from "../../shell/portrait";
import { BUILDS, buy, costOf, FEATS, fitOf, gateAt, overallOf, shut, useKey as unlock } from "../growth";
import { SITUATIONS, type Situation } from "../impact";
import { callsOf, canTalk, CHAPTER_NAMES, CHECKS, doJob, hallVote, hoursLeft, hoursOf, jobsNow, man, myTeam, race, role, schoolOf, seenNow, SHEET, starts, togetherOf, top25, type Job } from "../life";
import { aheads, playAhead, weeksAhead, type Ahead } from "../god";
import { boosts, dollars, forSale, haggle, programStars, purchase, starsWord, total, type Ask, type Shelf } from "../money";
import { answer, effectText, MATTERS, talkWith, type Talk, type Who } from "../people";
import { chartWord, range, recruitStars, WANTS } from "../recruit";
import { COLLEGES, collegeName, schemeOf } from "../schools";
import { recordOf } from "../world";
import { Abilities } from "./Extras";
import { Drill, Leaf, Meter, Press, SchoolCrest, useRoad } from "./bits";

const stars = (n: number) => <span className="rd-stars" role="img" aria-label={`${n} stars`}>{"★".repeat(Math.floor(n))}{n % 1 >= 0.5 ? "½" : ""}<i>{"★".repeat(5 - Math.ceil(n))}</i></span>;

export function WeekPage() {
  const { l, touch, go, play } = useRoad(), [doing, setDoing] = useState<Job | null>(null), left = hoursLeft(l), s = seenNow(l);
  const done = (well: number) => { const why = doJob(l, doing!.id, well); setDoing(null); touch(why ?? (well > 1.2 ? "That was as good as it gets." : well < 0.85 ? "Not your day. It still counts." : undefined)); };
  const again = () => { let n = 0; for (const id of l.before) if (hoursLeft(l) > 0 && !doJob(l, id)) n++; touch(n ? "The same week again." : "There was nothing to repeat."); };
  if (doing) return <Leaf title={doing.name} onClose={() => setDoing(null)}><Drill name={doing.name} cue={doing.best === "timing" ? "Let it go as he comes out of his break." : doing.best === "read" ? "Stop it when you have seen the coverage." : "Lift on the beat."} onDone={done} /></Leaf>;
  return (
    <Leaf title="The week" onClose={() => go(null)} aside={<p className="rd-hours"><b>{left}</b> of {hoursOf(l)} hours left</p>}>
      <p className="rd-lead">Practice and meetings are already in it. The rest is yours. Next: {s.opp}.</p>
      <ul className="rd-jobs">
        {jobsNow(l).map((j) => { const n = l.did.filter((x) => x === j.id).length; return (
          <li key={j.id} data-did={n || undefined}>
            <div><h2>{j.name}{n > 0 && <small> {n === 1 ? "done once" : `${n} times`}</small>}</h2><p>{j.about}</p><p className="rd-gives">{j.id === "work" ? `$${j.hours * 14}, ${effectText(j.does)}` : effectText(j.does)}{n === 1 ? ". A second time does less" : n > 1 ? ". Hardly helps any more" : ""}</p></div>
            <div className="rd-col"><Press disabled={left < j.hours} onClick={() => { if (j.best) setDoing(j); else { doJob(l, j.id); touch(); } }}>{j.hours} h</Press>{j.best && <Press quiet disabled={left < j.hours} onClick={() => { doJob(l, j.id); touch(); }}>Just do it</Press>}</div>
          </li>); })}
      </ul>
      <div className="rd-row is-end"><Press quiet onClick={() => go("people")}>Talk to somebody</Press>{l.before.length > 0 && l.did.length === 0 && <Press onClick={again}>Same as last week</Press>}<Press big onClick={() => play("play")}>Go to the game</Press></div>
    </Leaf>
  );
}

export function YouPage() {
  const { l, touch, go } = useRoad(), p = man(l), more = boosts(l), trust = (l.people.find((x) => x.who === "teach")?.mood ?? 50) / 100;
  const spend = (k: (typeof BUILDS)[number]["k"]) => { const r = buy(p, k, l.bank, l.open, l.seed, trust); if (r.ok) gmUi("confirm"); else gmUi("blocked"); touch(r.ok ? undefined : r.why); };
  return (
    <Leaf title={`${p.first} ${p.last}`} wide onClose={() => go(null)} aside={<><Press onClick={() => go("look")}>Your look</Press><p className="rd-hours"><b>{overallOf(p)}</b> overall</p></>}>
      <div className="rd-bank"><span><b>{l.bank.skill}</b>skill<small>from what you do in games</small></span><span><b>{l.bank.mind}</b>mind<small>from film and right decisions</small></span><span><b>{l.bank.body}</b>body<small>from training and rest</small></span>{l.keys > 0 && <span><b>{l.keys}</b>{l.keys === 1 ? "key" : "keys"}<small>opens a gate you choose</small></span>}</div>
      <ul className="rd-build">
        {BUILDS.map((b) => { const v = p.attrs[b.k], stuck = shut(v, b.k, l.open), cost = costOf(v, fitOf(p, b.k, l.seed), trust), can = !stuck && l.bank[b.from] >= cost, fit = fitOf(p, b.k, l.seed); return (
          <li key={b.k} data-past={v > 99 || undefined}>
            <b className="rd-num">{v}{more[b.k] ? <sup>+{more[b.k]}</sup> : null}</b>
            <div><h2>{b.name}{fit < 0.9 ? <small> comes easy to you</small> : fit > 1.2 ? <small> never came easy</small> : null}</h2><p>{b.does(v + (more[b.k] ?? 0))}</p>
              {stuck ? <p className="rd-gate"><Lock size={16} aria-hidden="true" />Gate at {gateAt(v)}. {FEATS[b.k].text}.</p> : <i className="rd-line"><u style={{ transform: `scaleX(${Math.min(1, v / 99)})` }} /></i>}</div>
            {stuck ? <Press disabled={!l.keys} onClick={() => { if (unlock(p, b.k, l.open)) { l.keys--; touch("The gate is open."); } }}><KeyRound size={18} aria-hidden="true" />Use a key</Press>
              : <Press disabled={!can} onClick={() => spend(b.k)} aria-label={`${b.name} up by one, ${cost} ${b.from} points`}><Plus size={18} aria-hidden="true" />{cost} {b.from}</Press>}
          </li>); })}
      </ul>
      <Abilities />
      <h2 className="rd-h">When it is loud</h2>
      <p className="rd-lead">How much of you is left. Each one grows by being in it, and a little by going over it in your head.</p>
      <div className="rd-meters">{(Object.keys(SITUATIONS) as Situation[]).map((s) => <div key={s} className="rd-loud"><Meter name={SITUATIONS[s]} value={l.poise[s]} most={99} /><Press quiet disabled={l.bank.mind < 5 || l.poise[s] >= 99} onClick={() => { l.bank.mind -= 5; l.poise[s] = Math.min(99, l.poise[s] + 2); gmUi("confirm"); touch(); }}>Go over it, 5 mind</Press></div>)}</div>
      <h2 className="rd-h">How you are</h2>
      <div className="rd-meters"><Meter name="Energy" value={l.energy} mark={50} note={l.energy < 50 ? "Tired legs are slower on game day" : "Fresh enough"} /><Meter name="Composure" value={Math.min(100, l.calm + total(l, "composure"))} /><Meter name="Timing with your receivers" value={l.chem} /><Meter name="Coach's trust" value={l.trust} note={{ coach: `At ${CHECKS} you may change the play at the line`, checks: `You may change the play at the line. At ${SHEET.trust}, with ${SHEET.games} games for him, you call them all: ${togetherOf(l)} so far`, sheet: "The call sheet is yours" }[callsOf(l)]} mark={callsOf(l) === "coach" ? CHECKS : SHEET.trust} />{(l.chapter === "hs" || l.chapter === "college") && <Meter name="Grades" value={l.study} mark={35} note="Below 35 you do not play" />}</div>
    </Leaf>
  );
}

const face = (who: Who) => ({ coach: "C", teach: "Q", caller: "O", agent: "A", wideout: "", rival: "", home: "♥", doctor: "+", school: "✎", press: "“", town: "⌂", friend: "☺" })[who];
export function PeoplePage() {
  const { l, touch, go } = useRoad(), [talk, setTalk] = useState<Talk | null>(null), [back, setBack] = useState<string | null>(null), c = l.world!, t = myTeam(l), s = seenNow(l);
  const pic = (who: Who) => { const id = who === "wideout" ? t.depth.WR?.[0] : who === "rival" ? (t.depth.QB ?? []).find((x) => x !== l.man) : undefined; return id !== undefined && c.players[id] ? portraitUrl(c.players[id], t.colors) : null; };
  const now = talk && l.people.find((p) => p.who === talk.who);
  return (
    <Leaf title="People" wide onClose={() => go(null)} aside={<p className="rd-hours"><b>{hoursLeft(l)}</b> hours left, half an hour a talk</p>}>
      <ul className="rd-people">
        {l.people.map((p) => { const src = pic(p.who), can = canTalk(l, p.who); return (
          <li key={p.who}><button type="button" disabled={!can} onClick={() => { setBack(null); setTalk(talkWith(l, p.who, s)); }}>
            <span className="rd-face" aria-hidden="true">{src ? <img src={src} alt="" /> : face(p.who)}</span>
            <span><b>{p.name}</b><small>{p.role}</small><em>{MATTERS[p.who]}</em></span>
            <i role="img" aria-label={`Mood ${Math.round(p.mood)} of 100`} data-mood={p.mood > 66 ? "good" : p.mood < 36 ? "bad" : undefined}><u style={{ transform: `scaleX(${p.mood / 100})` }} /></i>
            {!can && <small className="rd-spoke"><Check size={15} aria-hidden="true" />{p.seen === l.week ? "Talked this week" : "No time left"}</small>}
          </button></li>); })}
      </ul>
      {talk && now && (
        <div className="rd-talk" role="dialog" aria-modal="true" aria-label={`Talking with ${now.name}`} data-nav-scope onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setTalk(null); } }}>
          <div>
            <p className="rd-who"><b>{now.name}</b> {now.role}</p>
            <blockquote key={back ?? talk.line}>{back ?? talk.line}</blockquote>
            {back ? <Press big autoFocus onClick={() => setTalk(null)}>All right</Press> : <ul>{talk.answers.map((a, n) => <li key={a.say}><button type="button" autoFocus={n === 0} onClick={() => { l.hours += 0.5; setBack(answer(l, talk, n).back); touch(); }}><b>{a.say}</b><small>{effectText(a.does)}</small></button></li>)}</ul>}
          </div>
        </div>
      )}
    </Leaf>
  );
}

const SHELVES: Shelf[] = ["Equipment", "Body", "Head", "Phone and tech", "Getting around", "A place", "Fun", "Style", "Giving"];
export function MoneyPage() {
  const { l, touch, go } = useRoad(), [shelf, setShelf] = useState<Shelf>("Equipment"), [said, setSaid] = useState<Record<string, string>>({}), list = forSale(l), kit = programStars(l);
  const ask = (id: string, a: Ask) => { const d = l.pitches.find((x) => x.id === id)!, r = haggle(l, d, a); setSaid((x) => ({ ...x, [id]: r.said })); touch(r.done ? r.said : undefined); };
  return (
    <Leaf title="Money" wide onClose={() => go(null)} aside={<p className="rd-hours"><b>{dollars(l.cash)}</b> to your name</p>}>
      <div className="rd-two">
        <section>
          <h2 className="rd-h">What they give you</h2>
          <p>{stars(kit)} {starsWord(kit)}.{kit >= 4 ? " New shoes in your locker: +1 agility." : ""}</p>
          {l.last?.slip && <><h2 className="rd-h">Last pay slip</h2><table className="rd-slip"><tbody>{l.last.slip.rows.map((r) => <tr key={r.what}><td>{r.what}</td><td data-bad={r.amount < 0 || undefined}>{dollars(r.amount)}</td></tr>)}<tr><th>Left over</th><th>{dollars(l.last.slip.left)}</th></tr></tbody></table></>}
        </section>
        <section>
          <h2 className="rd-h">Sponsors</h2>
          {l.chapter === "hs" && <p>Nobody pays a high school player. They start calling in college.</p>}
          {l.chapter !== "hs" && !l.pitches.length && !l.deals.length && <p>Nobody has called yet. A good game that people saw is what makes the phone ring.</p>}
          {l.pitches.map((d) => (
            <article key={d.id} className="rd-pitch"><h3>{d.brand}</h3><p>{d.who}. {d.why}.</p><p><b>{dollars(d.pay)} a week</b>, {d.weeks} weeks, {d.hours} h a week. {d.asks}.{d.gives === "cleats" ? " You wear their cleats: +1 agility, +1 speed." : d.gives === "car" ? " And a car." : ""}</p>{said[d.id] && <blockquote>{said[d.id]}</blockquote>}
              <div className="rd-row"><Press big onClick={() => ask(d.id, "sign")}>Sign</Press><Press onClick={() => ask(d.id, "money")}>Ask for more</Press><Press onClick={() => ask(d.id, "hours")}>Ask for fewer hours</Press><Press quiet onClick={() => ask(d.id, "no")}>No, thank you</Press></div></article>))}
          {l.deals.map((d) => <p key={d.id} className="rd-deal"><b>{d.brand}</b> {dollars(d.pay)} a week, {d.hours} h, {d.weeks} weeks to go</p>)}
        </section>
      </div>
      <h2 className="rd-h">What you can buy</h2>
      <p className="rd-lead">It helps a little, and it says how. Two of a kind never add up, and nothing you own beats what you do on the field.</p>
      <div className="rd-tabs" role="tablist">{SHELVES.filter((s) => list.some((x) => x.shelf === s)).map((s) => <button key={s} type="button" role="tab" aria-selected={s === shelf} onClick={() => setShelf(s)}>{s}</button>)}</div>
      <ul className="rd-shop">{list.filter((x) => x.shelf === shelf).map((x) => { const own = l.owned.find((o) => o.id === x.id); return (
        <li key={x.id} data-own={!!own || undefined}><div><h3>{x.name}</h3><p>{x.does}{x.upkeep ? `. ${dollars(x.upkeep)} a week to keep` : ""}</p></div>{own && !x.lasts && x.shelf !== "Giving" ? <span className="rd-spoke"><Check size={16} aria-hidden="true" />Yours</span> : <Press disabled={l.cash < x.price} onClick={() => { const why = purchase(l, x.id); if (!why) gmUi("confirm"); touch(why ?? `${x.name}. ${x.shelf === "Giving" ? "Thank you." : "Yours."}`); }}>{dollars(x.price)}{own?.left ? ` (${own.left} weeks left)` : ""}</Press>}</li>); })}</ul>
    </Leaf>
  );
}

export function StockPage() {
  const { l, go } = useRoad(), c = l.world!;
  const club = (id: number) => l.clubs.find((x) => x.id === id);
  if (l.chapter === "hs") return (
    <Leaf title="Letters" wide onClose={() => go(null)} aside={stars(recruitStars(l))}>
      <p className="rd-lead">Your tape stands at {Math.round(l.tape)}. It moves with every game, and schools watch it. Signing day comes when the season is over.</p>
      {l.offers.length ? <OfferList /> : <p>No letters yet. The first ones come after they have seen you play.</p>}
    </Leaf>
  );
  if (l.chapter === "pro" || l.chapter === "over") { const h = hallVote(l), x = race(l); return (
    <Leaf title="Clippings" wide onClose={() => go(null)}>
      <h2 className="rd-h">Your contract</h2><p><b>{dollars(l.salary * 1e6)}</b> a year, {l.years} {l.years === 1 ? "year" : "years"} left.</p>
      <h2 className="rd-h">Your place</h2><p>{role(l)}. The staff has you at <b>{x.me}</b> and {x.name} at <b>{x.him}</b>.</p>
      <h2 className="rd-h">If it ended today</h2><p>The Hall of Fame would give you <b>{h.share}%</b>. It takes 80. {h.why.join(". ")}.</p>
      <Best />
    </Leaf>); }
  const n = range(l), views = [...l.stock].sort((a, b) => b.like - a.like), x = race(l);
  return (
    <Leaf title="The boards" wide onClose={() => go(null)} aside={<p className="rd-hours"><b>{n.text}</b></p>}>
      <Trail />
      {l.chapter === "college" && <p className="rd-lead">{starts(l) ? "The job is yours" : `${x.name} has the job`}: the staff has you at {x.me} and him at {x.him}. {l.vows.map((v) => `Promised: ${v.text.toLowerCase()}${v.kept === undefined ? "" : v.kept ? " (kept)" : " (broken)"}.`).join(" ")}</p>}
      <h2 className="rd-h">What each club thinks</h2>
      <p className="rd-lead">Every one of them has its own opinion and changes it after each game.</p>
      <ul className="rd-clubs">{views.map((v) => { const t = club(v.club); return t && (
        <li key={v.club}><span className="rd-dot" style={{ background: t.colors[0], borderColor: t.colors[1] }} aria-hidden="true" /><div><b>{t.city} {t.name}</b><small>Want {WANTS[v.wants]}. {v.know > 0.6 ? "They know you well" : v.know > 0.3 ? "They have seen you" : "They hardly know you"}. {v.last}</small></div>
          <i><u style={{ transform: `scaleX(${v.like / 100})` }} /></i><em data-way={v.move > 0.3 ? "up" : v.move < -0.3 ? "down" : undefined}>{v.move > 0.3 ? <ArrowUp size={17} aria-label="Up" /> : v.move < -0.3 ? <ArrowDown size={17} aria-label="Down" /> : <Minus size={17} aria-label="No change" />}{Math.round(v.like)}</em></li>); })}</ul>
      {c && <Best />}
    </Leaf>
  );
}
function Trail() {
  const { l } = useRoad(), list = l.trail.slice(-24), [on, setOn] = useState(list.length - 1);
  if (list.length < 2) return <p>The line starts after your second game.</p>;
  const x = (i: number) => 34 + (i / (list.length - 1)) * 650, y = (r: number) => 14 + ((r - 1) / 7.4) * 170, at = list[on] ?? list[list.length - 1];
  return (
    <figure className="rd-trail">
      <svg viewBox="0 0 700 200" role="img" aria-label={`Your draft range over time, now ${range(l).text}`}>
        {[1, 2, 3, 4, 5, 6, 7].map((r) => <g key={r}><line x1="30" x2="690" y1={y(r)} y2={y(r)} /><text x="4" y={y(r) + 5}>{r}</text></g>)}
        <path className="is-band" d={`M${list.map((t, i) => `${x(i)} ${y(t.early)}`).join("L")}L${[...list].reverse().map((t, i) => `${x(list.length - 1 - i)} ${y(t.late)}`).join("L")}Z`} />
        {list.map((t, i) => <circle key={i} cx={x(i)} cy={(y(t.early) + y(t.late)) / 2} r={i === on ? 8 : 5} data-on={i === on || undefined} onPointerEnter={() => setOn(i)} onClick={() => setOn(i)} />)}
      </svg>
      <figcaption>{at.why}</figcaption>
    </figure>
  );
}
function Best() {
  const { l } = useRoad();
  return <><h2 className="rd-h">Plays people remember</h2>{l.moments.length ? <ul className="rd-plain">{l.moments.slice(0, 8).map((m, i) => <li key={i}><b>{m.text}</b> {m.when}, against {m.against}, {m.year}</li>)}</ul> : <p>They are still to come.</p>}</>;
}
export function OfferList({ onSign }: { onSign?: (school: number) => void }) {
  const { l } = useRoad(), [open, setOpen] = useState<number | null>(null);
  return (
    <ul className="rd-offers">{l.offers.map((o) => { const s = COLLEGES[o.school]; return (
      <li key={o.school} style={{ "--a": s.colors[0], "--b": s.colors[1] } as React.CSSProperties} data-open={open === o.school || undefined}>
        <button type="button" aria-expanded={open === o.school} onClick={() => setOpen(open === o.school ? null : o.school)}><SchoolCrest school={s} size={44} /><span><b>{collegeName(s)}</b><small>{stars(s.stars)} {s.conf}, {s.region}</small></span><em>{chartWord(o)}</em></button>
        {open === o.school && <div><p>They run a {schemeOf(o.school)} offense, and it fits you {o.fit >= 75 ? "well" : o.fit >= 55 ? "well enough" : "badly"} ({o.fit}). {o.miles} miles from home. {o.pros} of theirs play for money now. The share is {o.pays ? `${dollars(o.pays)} a week` : "nothing"}.</p>{o.promise && <blockquote>{o.promise.text}.<small>{o.promise.by}. The game writes it down</small></blockquote>}{onSign && <Press big onClick={() => onSign(o.school)}>Put on the hat</Press>}</div>}
      </li>); })}</ul>
  );
}

export function SeasonPage() {
  const { l, go } = useRoad(), c = l.world!, polls = useMemo(() => (l.chapter === "college" ? top25(l) : []), [l, l.week, l.chapter]), mine = l.chapter === "college" ? schoolOf(l, 0) : -1; // eslint-disable-line react-hooks/exhaustive-deps
  const table = [...c.teams].map((t) => ({ t, r: recordOf(c, t.id) })).sort((a, b) => b.r[0] - a.r[0] || a.r[1] - b.r[1]).slice(0, 16), line = c.seasonStats[l.man];
  return (
    <Leaf title={`${l.year}`} wide onClose={() => go(null)}>
      {line && <p className="rd-lead">This season: {line.pCmp} of {line.pAtt} for {line.pYds} yards, {line.pTd} touchdowns, {line.pInt} picked off. {line.rYds} on the ground.</p>}
      <div className="rd-two">
        <section><h2 className="rd-h">Your games</h2><ul className="rd-plain">{c.schedule.filter((g) => g.home === c.userTeam || g.away === c.userTeam).map((g) => { const h = g.home === c.userTeam, o = c.teams[h ? g.away : g.home], r = g.result && (h ? g.result.score : [g.result.score[1], g.result.score[0]]); return <li key={g.id}>{h ? "" : "at "}<b>{o.city}</b> {r ? `${r[0] > r[1] ? "won" : "lost"} ${r[0]}-${r[1]}` : g.week === l.week ? "next" : `week ${g.week}`}</li>; })}</ul></section>
        <section>{polls.length ? <><h2 className="rd-h">The Top 25</h2><ol className="rd-poll">{polls.map((x) => <li key={x.school} data-me={x.school === mine || undefined}><b>{l.renamed?.[x.school]?.city ?? COLLEGES[x.school].name}</b><span>{x.w}-{x.l}</span></li>)}</ol></> : <><h2 className="rd-h">The table</h2><ol className="rd-poll">{table.map((x) => <li key={x.t.id} data-me={x.t.id === c.userTeam || undefined}><b>{x.t.city}</b><span>{x.r.join("-")}</span></li>)}</ol></>}</section>
      </div>
      <Book />
      {l.step === "week" && <><h2 className="rd-h">In a hurry</h2><p className="rd-lead">Go straight to a week, the playoffs, signing day or the draft.</p><div className="rd-row"><Press onClick={() => go("ahead")}>Jump ahead</Press></div></>}
    </Leaf>
  );
}
/** Somewhere further on in his life, with the weeks between lived by the same rules. */
export function AheadPage() {
  const { l, go, touch } = useRoad(), [run, setRun] = useState(""), halt = useRef(false), weeks = weeksAhead(l), list = aheads(l).filter(([id]) => id !== "game");
  const off = async (to: Ahead) => {
    halt.current = false;
    const word = () => `${l.year}, ${CHAPTER_NAMES[l.chapter].toLowerCase()}, week ${l.week}`;
    setRun(word());
    await playAhead(l, to, async () => { setRun(word()); await new Promise((ok) => window.setTimeout(ok, 0)); return !halt.current; });
    setRun(""); touch(); go(null);
  };
  return (
    <Leaf title="Jump ahead" onClose={run ? undefined : () => go(null)}>
      {run ? <div className="rd-ahead-run"><p role="status">{run}</p><Press big autoFocus onClick={() => { halt.current = true; }}>Stop here</Press></div> : <>
        <p className="rd-lead">The games on the way are played for you, and you practice as you usually do. You are back the moment something has to be decided.</p>
        <ul className="rd-ahead">{list.map(([id, name, about]) => <li key={id}><button type="button" onClick={() => void off(id)}><b>{name}</b><span>{about}</span></button></li>)}</ul>
        {weeks.length > 0 && <><h2 className="rd-h">Or to a week</h2><div className="rd-weeks">{weeks.map((w) => <button key={w} type="button" aria-label={`Week ${w}`} onClick={() => void off(`w${w}`)}>{w}</button>)}</div></>}
      </>}
    </Leaf>
  );
}
export function Book() {
  const { l } = useRoad();
  return <>
    {l.book.length > 0 && <><h2 className="rd-h">Every year so far</h2><div className="rd-scroll"><table className="rd-book"><thead><tr><th>Year</th><th>Team</th><th>Record</th><th>Grade</th><th>Yards</th><th>TD</th><th>INT</th><th>What it was</th></tr></thead><tbody>{l.book.map((b, i) => <tr key={i}><td>{b.year}</td><td>{b.team}</td><td>{b.record.join("-")}</td><td>{b.grade || "-"}</td><td>{b.line.pYds}</td><td>{b.line.pTd}</td><td>{b.line.pInt}</td><td>{b.note}</td></tr>)}</tbody></table></div></>}
    {(l.titles.length > 0 || l.awards.length > 0) && <><h2 className="rd-h">On the shelf</h2><ul className="rd-plain">{[...l.titles, ...l.awards].map((t, i) => <li key={i}><b>{t}</b></li>)}</ul></>}
  </>;
}
export function PhonePage() {
  const { l, go } = useRoad();
  return (
    <Leaf title="Phone" onClose={() => go(null)}>
      {l.phone.length ? <ul className="rd-msgs">{l.phone.map((m) => <li key={m.id} data-new={!m.read || undefined} data-tone={m.tone}><b>{m.from}</b><p>{m.text}</p><small>{m.year}, week {m.week}</small></li>)}</ul> : <p>Nobody has written yet.</p>}
      <h2 className="rd-h">What happened</h2>
      <ol className="rd-diary">{[...l.diary].reverse().slice(0, 40).map((d, i) => <li key={i}><b>{d.year}</b>{d.text}</li>)}</ol>
    </Leaf>
  );
}
