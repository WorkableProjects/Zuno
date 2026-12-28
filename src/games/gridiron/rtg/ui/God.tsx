/** God Mode for a life: everything that is his, and, on the last page, everything in the league around him. */
import { Redo2, Undo2, X, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Ask, Btn, Choice, Field } from "../../shell/parts";
import { Fold } from "./Fold";
import { Age, Beside, Health, Honors, Mates, Names, Ratings, Rival, Testing, ThisWeek, WhatIf } from "./GodMore";
import { Check, GodLeague, GodMan, Grid, Num, Pick, Row, Text } from "../../shell/GodScreen";
import { SITUATIONS, type Situation } from "../impact";
import { callsOf, CHECKS, hallVote, man, SHEET, togetherOf } from "../life";
import { ITEMS, programStars, type Shelf } from "../money";
import { become } from "../../gmGod";
import { FINDS } from "../abilities";
import { COLLEGES, collegeName } from "../schools";
import * as G from "../god";
import * as M from "../godMore";
import { useRoad } from "./bits";
import "../../shell/shell.css";

const PAGES = [["man", "Him"], ["life", "His life"], ["people", "Coach and people"], ["money", "Money and fame"], ["career", "Career"], ["legacy", "Legacy"], ["league", "The league"]] as const;
const big = (s: string) => s[0].toUpperCase() + s.slice(1);
const CHARTS = [[1, "He starts"], [2, "He competes"], [3, "He waits"]] as const;

/** Asked once: the mark on the save is for good. */
export function GodAsk({ onDone }: { onDone: () => void }) {
  const { l, touch, go } = useRoad(), on = !!l.god?.on;
  return (
    <div className="gx rd-gear rd-god-ask"><Ask label="God Mode" bad={!on} yes={on ? "Turn off" : "Turn on"} onNo={onDone} onYes={() => { G.setGod(l, !on); onDone(); touch(on ? "God Mode is off." : "God Mode is on."); if (!on) go("god"); }}>
      <p>{on ? "The tools go away. What you changed stays, and so does the God Mode mark on this life." : "You can change everything about him, his coach, his money, his road and the league he plays in. This life is marked God Mode for good."}</p>
    </Ask></div>
  );
}

export function GodPage() {
  const { l, touch, go } = useRoad(), [page, setPage] = useState<(typeof PAGES)[number][0]>("man"), [said, setSaid] = useState<{ text: string; bad: boolean } | null>(null), [log, setLog] = useState(false), [busy, setBusy] = useState<string | null>(null);
  const names = G.changesOf(l), later = G.undoneOf(l), box = useRef<HTMLDivElement>(null), c = l.world!, p = man(l);
  useEffect(() => { box.current?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true }); }, []);
  /** Makes a change, says what happened, and saves the life. */
  const set = (name: string, how: (x: typeof l) => string | void): boolean => {
    const no = G.change(l, name, how);
    setSaid({ text: no ?? name, bad: !!no });
    if (!no) touch();
    return !no;
  };
  const league = (name: string, next: typeof c): string | null => {
    const no = G.worldRefuses(l, next);
    if (no) return no;
    G.change(l, name, (x) => { become(x.world!, next); G.worldChanged(x); });
    touch();
    return null;
  };
  const back = (i?: number) => { const n = G.undo(l, i); setSaid({ text: n > 1 ? `${n} changes undone.` : "Undone.", bad: false }); touch(); };
  const run = async (to: G.Ahead, name: string) => {
    setBusy(name);
    await new Promise((r) => setTimeout(r, 30));
    const was = structuredClone(l);
    try { G.change(l, name, () => undefined); await G.playAhead(l, to, () => new Promise((r) => setTimeout(r))); } catch (e) { console.error(e); G.undo(l); Object.assign(l, was); setSaid({ text: "That did not work, and nothing has changed.", bad: true }); setBusy(null); touch(); return; }
    setBusy(null);
    touch();
    go(l.step === "week" ? "god" : null);
  };
  const part = { set, l, c, p };
  return (
    <div className="gx rd-gear rd-god" ref={box} role="dialog" aria-modal="true" aria-label="God Mode" data-nav-scope onKeyDown={(e) => { if (e.key === "Escape" && !e.defaultPrevented) { e.stopPropagation(); go(null); } }}>
      <div className="gx-god">
        <header className="rd-god-top">
          <h1 tabIndex={-1}><Zap size={24} aria-hidden="true" />God Mode</h1>
          <div className="gx-row">
            <Btn small look="quiet" onClick={() => { G.setGod(l, false); touch("God Mode is off. What you changed stays."); go(null); }}>Turn off</Btn>
            <Btn small look="quiet" disabled={!names.length} aria-expanded={log} onClick={() => setLog(!log)}>Changes</Btn>
            <Btn small disabled={!names.length} onClick={() => back()}><Undo2 size={17} aria-hidden="true" />Undo</Btn>
            <Btn small disabled={!later.length} onClick={() => { const n = G.redo(l); if (n) { setSaid({ text: `Done again: ${n}`, bad: false }); touch(); } }}><Redo2 size={17} aria-hidden="true" />Redo</Btn>
            <Btn small look="main" onClick={() => go(null)} aria-label="Back to your locker"><X size={18} aria-hidden="true" />Close</Btn>
          </div>
        </header>
        <div className="gx-god-top"><Choice label="What to change" value={page} options={PAGES} onChange={(v) => { setPage(v); setSaid(null); }} /><p className={`gx-god-said${said?.bad ? " is-bad" : ""}`} role={said?.bad ? "alert" : "status"}>{busy ? `${busy}. Playing it out...` : said?.text ?? "Changes are kept as you leave each field."}</p></div>
        {log && names.length > 0 && <Fold title="Changes" id="changes" start><ul className="gx-god-rows">{names.map((n, i) => <li key={i}><span>{n}</span><Btn small look="quiet" onClick={() => back(i)}>Go back to before this</Btn></li>).reverse()}</ul></Fold>}
        <fieldset className="rd-god-body" disabled={!!busy}>
          {page === "man" && <div className="gx-god-stack"><Ratings {...part} /><Age {...part} /><Health {...part} /><Fold title="Everything else about him"><GodMan c={c} id={l.man} make={league} /></Fold></div>}
          {page === "life" && <><Living {...part} /><Beside {...part} /></>}
          {page === "people" && <People {...part} />}
          {page === "money" && <Money {...part} />}
          {page === "career" && <Career {...part} run={run} />}
          {page === "legacy" && <Legacy {...part} />}
          {page === "league" && <div className="gx-god-stack"><Names {...part} /><Fold title="Everything in the league"><GodLeague c={c} make={league} pro={l.chapter === "pro"} start={l.man} /></Fold></div>}
        </fieldset>
      </div>
    </div>
  );
}

type Of = { set: (name: string, how: (x: import("../life").Life) => string | void) => boolean; l: import("../life").Life; c: NonNullable<import("../life").Life["world"]>; p: ReturnType<typeof man> };
function Gauge({ set, l, k, label }: Of & { k: G.Gauge; label: string }) {
  const v = Math.round(k === "together" ? togetherOf(l) : l[k] ?? 0);
  return <Num label={label} value={v} range={G.gaugeRange(k)} onSet={(n) => set(`${label}: ${Math.round(n)}`, G.setGauge(k, n))} />;
}

function Living(x: Of) {
  const { set, l } = x;
  return <div className="gx-god-stack">
    <WhatIf set={set} l={l} />
    <ThisWeek key={`${l.year}:${l.chapter}:${l.week}`} set={set} l={l} />
    <Fold title="All at once"><Row><Btn small look="main" onClick={() => set("Everything at the top", G.legend)}>Make him a legend</Btn><Btn small onClick={() => set("A fresh week", G.freshWeek)}>Give this week back</Btn><Btn small onClick={() => set("Every limit is open", G.openAll)}>Open every rating limit</Btn></Row></Fold>
    <Fold title="Rules of this life" start><ul className="gx-god-rows">{G.RULES.map(([k, name, about]) => <li key={k}><Check label={name} on={!!l.god!.rules[k]} onSet={(on) => set(`${name}: ${on ? "on" : "off"}`, (y) => { y.god!.rules[k] = on; })} /><span className="gx-dim">{about}</span></li>)}</ul></Fold>
    <Fold title="How he is"><Grid><Gauge {...x} k="energy" label="Energy" /><Gauge {...x} k="calm" label="Composure" /><Gauge {...x} k="study" label="Grades" /><Gauge {...x} k="chem" label="Timing with receivers" /><Gauge {...x} k="tape" label="Tape" /></Grid></Fold>
    <Fold title="Points to spend"><Grid>{([["skill", "Skill"], ["mind", "Mind"], ["body", "Body"]] as const).map(([k, n]) => <Num key={k} label={n} value={Math.round(l.bank[k])} range={G.RANGE.points} onSet={(v) => set(`${n} points: ${Math.round(v)}`, G.setPoints(k, v))} />)}</Grid></Fold>
    <Fold title="When it is loud"><Grid>{(Object.keys(SITUATIONS) as Situation[]).map((s) => <Num key={s} label={SITUATIONS[s]} value={Math.round(l.poise[s])} range={G.RANGE.poise} onSet={(v) => set(`${SITUATIONS[s]}: ${Math.round(v)}`, G.setPoise(s, v))} />)}</Grid></Fold>
  </div>;
}

function People(x: Of) {
  const { set, l } = x, now = callsOf(l);
  return <div className="gx-god-stack">
    <Mates set={set} l={l} />
    <Rival set={set} l={l} />
    <Fold start title="The coach" aside={<strong>{{ coach: "He calls every play", checks: "Changes at the line", sheet: "The call sheet is his" }[now]}</strong>}>
      <Grid><Gauge {...x} k="trust" label="Coach's trust" /><Gauge {...x} k="together" label="Games for this coach" /></Grid>
      <Row>
        <Btn small onClick={() => set("The coach calls every play", (y) => { y.trust = Math.min(y.trust, CHECKS - 10); y.sheet = false; })}>Coach calls it all</Btn>
        <Btn small onClick={() => set("Changes at the line", (y) => { y.trust = CHECKS; y.sheet = false; })}>Changes at the line</Btn>
        <Btn small look="main" onClick={() => set("The call sheet is his", (y) => { y.trust = 100; y.together = Math.max(togetherOf(y), SHEET.games); y.sheet = true; })}>Give him the call sheet</Btn>
      </Row>
    </Fold>
    <Fold title="Everybody else" aside={<Btn small onClick={() => set("Everybody loves him", G.everybodyLoves)}>Everybody loves him</Btn>}>
      <ul className="gx-god-rows">{l.people.map((p) => <li key={p.who}><span>{p.role}</span><Row><Text label="Name" value={p.name} max={40} onSet={(v) => set(`${p.role} is ${v}`, G.setPersonName(p.who, v))} /><Num label="Mood" value={Math.round(p.mood)} range={G.RANGE.share} onSet={(v) => set(`${p.name}'s mood: ${Math.round(v)}`, G.setMood(p.who, v))} /></Row></li>)}</ul>
    </Fold>
  </div>;
}

function Money(x: Of) {
  const { set, l } = x, [brand, setBrand] = useState(""), [level, setLevel] = useState<1 | 2 | 3 | 4>(3), [pay, setPay] = useState(50000), [weeks, setWeeks] = useState(12), [cleats, setCleats] = useState(false);
  const shelves = [...new Set(ITEMS.map((i) => i.shelf))] as Shelf[];
  return <div className="gx-god-stack">
    <Fold title="Money and name" start><Grid><Gauge {...x} k="cash" label="Cash, $" /><Gauge {...x} k="fans" label="Fans" /><Gauge {...x} k="regard" label="Your name" /><Num label={l.chapter === "pro" ? "Stars of the club" : "Stars of the school"} step={0.5} value={programStars(l)} range={G.RANGE.stars} onSet={(v) => set("What the program has", G.setPrestige(v))} /></Grid></Fold>
    {l.chapter === "pro" && <Fold title="Contract"><Grid><Num label="Salary, $M a year" step={0.1} value={l.salary} range={G.RANGE.salary} onSet={(v) => set(`$${v}M a year`, G.setPay(v, Math.max(1, l.years)))} /><Num label="Years left" value={l.years} range={G.RANGE.years} onSet={(v) => set(`${v} years left`, G.setPay(l.salary, v))} /></Grid></Fold>}
    <Fold title="Sponsors">
      {l.deals.length > 0 && <ul className="gx-god-rows">{l.deals.map((d) => <li key={d.id}><span>{d.brand}</span><Row><Num label="$ a week" value={d.pay} range={G.RANGE.pay} onSet={(v) => set(`${d.brand} pays $${v}`, G.setDeal(d.id, { pay: v }))} /><Num label="Weeks" value={d.weeks} range={G.RANGE.weeks} onSet={(v) => set(`${d.brand}: ${v} weeks`, G.setDeal(d.id, { weeks: v }))} /><Num label="Hours" value={d.hours} range={G.RANGE.hours} step={0.5} onSet={(v) => set(`${d.brand}: ${v} hours`, G.setDeal(d.id, { hours: v }))} /><Btn small look="bad" onClick={() => set(`${d.brand} is over`, G.setDeal(d.id, null))}>End it</Btn></Row></li>)}</ul>}
      <Row><Field label="New sponsor"><input type="text" maxLength={40} value={brand} onChange={(e) => setBrand(e.target.value)} /></Field><Pick label="How big" value={level} options={G.LEVELS} onSet={(v) => setLevel(v)} /><Num label="$ a week" value={pay} range={G.RANGE.pay} onSet={setPay} /><Num label="Weeks" value={weeks} range={G.RANGE.weeks} onSet={setWeeks} /><Check label="He wears their cleats" on={cleats} onSet={setCleats} /><Btn small disabled={!brand.trim()} onClick={() => { if (set(`${brand.trim()} signs him`, G.newDeal(brand, level, pay, weeks, cleats))) setBrand(""); }}>Sign it</Btn></Row>
    </Fold>
    <Fold title="What he owns" aside={<><Btn small onClick={() => set("He owns everything", (y) => { for (const i of ITEMS) if (i.shelf !== "Giving") G.give(i.id, true)(y); })}>Give him everything</Btn><Btn small look="quiet" onClick={() => set("He owns nothing", (y) => { y.owned = []; })}>Take it all away</Btn></>}>
      {shelves.map((s) => <div key={s}><h3>{s}</h3><Row>{ITEMS.filter((i) => i.shelf === s).map((i) => <Check key={i.id} label={i.name} on={l.owned.some((o) => o.id === i.id)} onSet={(on) => set(`${i.name}: ${on ? "his" : "gone"}`, G.give(i.id, on))} />)}</Row></div>)}
    </Fold>
  </div>;
}

function Career({ set, l, c, run }: Of & { run: (to: G.Ahead, name: string) => Promise<void> }) {
  const [school, setSchool] = useState(0), [chart, setChart] = useState<1 | 2 | 3>(1), [club, setClub] = useState(l.fixed?.club ?? l.clubs[0]?.id ?? 0), [pick, setPick] = useState(l.fixed?.pick ?? 1), clubs = l.clubs.map((t) => [t.id, `${t.city} ${t.name}`] as const), jumps = G.aheads(l);
  const byName = [...COLLEGES].sort((a, b) => a.name.localeCompare(b.name)).map((s) => [s.id, `${collegeName(s)}, ${l.stars[s.id] ?? s.stars} stars`] as const);
  return <div className="gx-god-stack">
    <Testing set={set} l={l} event="combine" />
    <Testing set={set} l={l} event="proday" />
    <Fold title="Play ahead">{jumps.length ? <ul className="gx-god-rows">{jumps.map(([to, name, about]) => <li key={to}><div><b>{name}</b><br /><span className="gx-dim">{about}</span></div><Btn small onClick={() => void run(to, name)}>Go</Btn></li>)}</ul> : <p className="gx-dim">Finish the page you are on first.</p>}<p className="gx-dim">He lives it with ordinary choices. Undo brings you back to today.</p></Fold>
    {G.canOffer(l) && <Fold id="offers" start title={l.chapter === "hs" ? "Letters" : "Schools that would have him"} aside={<Btn small onClick={() => set("Every school wants him", G.everySchool)}>Every school wants him</Btn>}>
      <Row><Pick label="School" value={school} options={byName} onSet={setSchool} /><Pick label="His place" value={chart} options={CHARTS} onSet={setChart} /><Btn small onClick={() => set(`An offer from ${collegeName(COLLEGES[school])}`, G.offer(school, chart))}>Send an offer</Btn></Row>
      {l.offers.length > 0 && <ul className="gx-god-rows gx-god-tall">{l.offers.map((o) => <li key={o.school}><span>{collegeName(COLLEGES[o.school])}, {CHARTS[o.chart - 1][1].toLowerCase()}</span><Row><Pick label="His place" value={o.chart} options={CHARTS} onSet={(v) => set(`${COLLEGES[o.school].name}: a new place for him`, M.setOffer(o.school, { chart: v }))} /><Num label="$ a week" value={o.pays} range={[0, 1e6]} onSet={(v) => set(`${COLLEGES[o.school].name} pays $${v}`, M.setOffer(o.school, { pays: v }))} /><Pick label="Promise" value={o.promise?.kind ?? "none"} options={M.PROMISES.map((x) => [x[0], x[1]] as const)} onSet={(v) => set(`${COLLEGES[o.school].name}: the promise changes`, M.setOffer(o.school, { promise: v }))} /><Btn small look="quiet" onClick={() => set(`No offer from ${collegeName(COLLEGES[o.school])}`, G.takeOffer(o.school))}>Take it back</Btn></Row></li>)}</ul>}
    </Fold>}
    {(G.canDraft(l) || l.chapter === "hs") && <Fold title="The draft" aside={l.fixed && <strong>Decided: pick {l.fixed.pick}</strong>}>
      {G.canDraft(l) ? <><Row><Pick label="Club" value={club} options={clubs} onSet={setClub} /><Num label="Overall pick" value={pick} range={[1, 7 * l.clubs.length]} onSet={setPick} /><Btn small look="main" onClick={() => set(`Pick ${pick}, whatever happens`, G.draftTo(club, pick))}>Decide it</Btn>{l.fixed && <Btn small look="quiet" onClick={() => set("The draft is open again", G.freeDraft)}>Let them choose</Btn>}</Row>
        {l.stock.length > 0 && <><Row><Btn small onClick={() => set("Every club loves him", G.setLike("all", 100, 1))}>Every club loves him</Btn></Row><div className="gx-god-tall"><Grid>{l.stock.map((v) => { const t = l.clubs.find((y) => y.id === v.club); return t && <Num key={v.club} label={t.abbr} value={Math.round(v.like)} range={G.RANGE.share} onSet={(n) => set(`${t.city} likes him: ${Math.round(n)}`, G.setLike(v.club, n))} />; })}</Grid></div></>}</> : <p className="gx-dim">It can be decided once he is in college.</p>}
    </Fold>}
    {l.chapter === "pro" && l.drafted && <Fold title="Who drafted him"><Row><Pick label="Drafting club" value={l.drafted.club} options={clubs} onSet={(v) => set("The record says another club drafted him", M.setDrafted(v, l.drafted!.pick))} /><Num label="Overall pick, 0 for none" value={l.drafted.pick} range={[0, 7 * l.clubs.length]} onSet={(v) => set(`Drafted with pick ${Math.round(v)}`, M.setDrafted(l.drafted!.club, v))} /></Row></Fold>}
    <Names set={set} l={l} />
    {l.chapter === "pro" && <Fold title="His club"><Row><Pick label="Club" value={c.userTeam} options={c.teams.map((t) => [t.id, `${t.city} ${t.name}`] as const)} onSet={(id) => { set(`To ${c.teams[id].city} ${c.teams[id].name}`, G.toClub(id)); }} /></Row><p className="gx-dim">He goes there today, and the job is his. The coach there does not know him yet.</p></Fold>}
  </div>;
}

function Legacy(x: Of) {
  const { set, l } = x, [title, setTitle] = useState(""), [award, setAward] = useState(""), [story, setStory] = useState(""), hall = hallVote(l);
  const list = (k: "titles" | "awards", name: string, value: string, change: (v: string) => void, hint: string) => <Fold id={k} title={name}>
    {l[k].length > 0 && <ul className="gx-god-rows">{l[k].map((t, i) => <li key={`${t}${i}`}><span>{t}</span><Btn small look="quiet" onClick={() => set(`${t} is gone`, G.setTitles(k, l[k].filter((_, n) => n !== i)))}>Remove</Btn></li>)}</ul>}
    <Row><Field label={`New ${k === "titles" ? "title" : "award"}`}><input type="text" maxLength={60} value={value} placeholder={hint} onChange={(e) => change(e.target.value)} /></Field><Btn small disabled={!value.trim()} onClick={() => { if (set(value.trim(), G.setTitles(k, [...l[k], value]))) change(""); }}>Add</Btn></Row>
  </Fold>;
  return <div className="gx-god-stack">
    <Honors set={set} l={l} />
    <Fold title="Hall of Fame" aside={<strong>{hall.share}% would vote for him</strong>}><Grid><Gauge {...x} k="rings" label="Rings" /></Grid><p className="gx-dim">It takes 80%. {hall.why.join(". ")}.</p></Fold>
    {list("titles", "Titles", title, setTitle, `${l.year} state champions`)}
    {list("awards", "Awards", award, setAward, `${l.year} MVP`)}
    <Fold title="What he is known for"><p className="gx-dim">These open abilities. Learn and name them on the page about you.</p><Grid>{[...new Map(FINDS.map((f) => [f.deed, f.how])).entries()].map(([k, how]) => <Num key={k} label={big(how)} value={Math.round(l.deeds[k] ?? 0)} range={G.RANGE.deed} onSet={(v) => set(`${big(how)}: ${Math.round(v)}`, G.setDeed(k, v))} />)}</Grid></Fold>
    <Fold title="His story"><Row><Field label="New line"><input type="text" maxLength={140} value={story} onChange={(e) => setStory(e.target.value)} /></Field><Btn small disabled={!story.trim()} onClick={() => { if (set("A new line in his story", G.tellStory(story))) setStory(""); }}>Write it</Btn></Row>
      <ul className="gx-god-rows gx-god-tall">{l.diary.map((d, i) => <li key={i}><span>{d.year}. {d.text}</span><Btn small look="quiet" onClick={() => set("A line is gone from his story", G.cutStory(i))}>Remove</Btn></li>).reverse()}</ul></Fold>
  </div>;
}
