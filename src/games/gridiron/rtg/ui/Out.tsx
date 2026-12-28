/** Everything beside the games: dares and goals, throwing for money, campus, business, the front office, the wall of firsts and the locker itself. */
import { lazy, Suspense, useState } from "react";
import { Check, Lock } from "lucide-react";
import { gmUi } from "../../gmUiSfx";
import { TeamLogo } from "../../screens/ui";
import { HexColor } from "../../shell/HexColor";
import { market, moveClub, myTeam, starts, teamWord } from "../life";
import { askOut, CLUBS, contestNow, daresNow, duelNow, mayDuel, settleDuel, darePays, donate, dress, extend, FUND, goalAt, HARD, HELP, invest, knockNow, MAJORS, makeRoom, MARKS, mayBet, more, open, POSTERS, sellOut, settleBet, suitors, take, VENTURES, venturesFor } from "../more";
import { dollars } from "../money";
import { effectText } from "../people";
import { Leaf, Press, useRoad } from "./bits";
import "./out.css";

const DrillPlay = lazy(() => import("./DrillPlay").then((m) => ({ default: m.DrillPlay })));
type Tab = "week" | "campus" | "business" | "office" | "wall" | "locker";
export function OutPage() {
  const { l, go } = useRoad(), tabs = ([["week", "Dares and goals"], ["campus", "Campus"], ["business", "Business"], ["office", "Front office"], ["wall", "The wall"], ["locker", "Your locker"]] as Array<[Tab, string]>).filter(([k]) => (k === "campus" ? l.chapter === "college" : k === "business" ? l.chapter === "college" || l.chapter === "pro" : k === "office" ? l.chapter === "pro" : true)), [tab, setTab] = useState<Tab>("week"), [bet, setBet] = useState<"bet" | "duel" | null>(null);
  if (bet) return <Bet duel={bet === "duel"} onDone={() => setBet(null)} />;
  return (
    <Leaf title="Out there" wide onClose={() => go(null)} aside={<p className="rd-hours"><b>{dollars(l.cash)}</b> to your name</p>}>
      <div className="rd-tabs" role="tablist">{tabs.map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{t}</button>)}</div>
      {tab === "week" && <Week onBet={setBet} />}{tab === "campus" && <Campus />}{tab === "business" && <Business />}{tab === "office" && <Office />}{tab === "wall" && <Wall />}{tab === "locker" && <Room />}
    </Leaf>
  );
}
export function Dares() {
  const { l, touch } = useRoad(), m = more(l), on = starts(l);
  return <ul className="ro-dares">{daresNow(l).map((d) => <li key={d.id}><button type="button" disabled={!on} aria-pressed={m.dare === d.id} data-hard={d.hard} onClick={() => { take(l, d.id); gmUi(m.dare ? "lockIn" : "back"); touch(); }}><i>{HARD[d.hard]}</i><b>{d.text}</b><small>{effectText(darePays(l, d))}</small></button></li>)}</ul>;
}
function Week({ onBet }: { onBet: (what: "bet" | "duel") => void }) {
  const { l } = useRoad(), m = more(l), c = contestNow(l), no = mayBet(l), rival = duelNow(l);
  return <>
    {rival && <><h2 className="rd-h">Win the job</h2><div className="ro-bet"><div><b>You against {rival.name}</b><p>After practice, one drill, everybody watching. Beat him and the coach trusts you more. That is how jobs change hands.</p></div><Press big disabled={!mayDuel(l)} onClick={() => onBet("duel")}>{mayDuel(l) ? "Call him out" : "Next week again"}</Press></div></>}
    <h2 className="rd-h">This week's dare</h2>
    <p className="rd-lead">{starts(l) ? `Take one, and make it in the game. A miss costs nothing but the streak.${m.streak ? ` You have made ${m.streak} in a row: they pay ${Math.min(100, m.streak * 15)}% more.` : ""}` : "Dares are for the man who plays. Win the job first."}{m.best > 1 ? ` Your best run is ${m.best}.` : ""}</p>
    <Dares />
    <h2 className="rd-h">What you want from this season</h2>
    <ul className="ro-goals">{m.goals.map((g) => { const at = goalAt(l, g); return <li key={g.id} data-done={g.done || undefined}><b>{g.done && <Check size={17} aria-hidden="true" />}{g.text}</b><i role="img" aria-label={`${Math.round(at)} of ${g.need}`}><u style={{ transform: `scaleX(${at / g.need})` }} /></i><span>{Math.round(at).toLocaleString("en-US")} of {g.need.toLocaleString("en-US")}</span><small>{effectText(g.pays)}{g.key ? ", and a key for any gate" : ""}</small></li>; })}</ul>
    {c && <><h2 className="rd-h">Throwing for money</h2>
      <div className="ro-bet"><div><b>{c.name}, for {dollars(c.bet)}</b><p>{c.against}. {c.line}</p><small>You go first in the book, so you do not know their score until you are done. You have won {m.wins}.</small></div><Press big disabled={!!no} onClick={() => onBet("bet")}>{no ?? "You are on"}</Press></div></>}
  </>;
}
function Bet({ duel, onDone }: { duel: boolean; onDone: () => void }) {
  const { l, touch } = useRoad(), [c] = useState(() => { const d = duel ? duelNow(l)! : null, b = contestNow(l); return d ? { id: d.id, name: "Win the job", against: d.name, them: d.them, title: `Against ${d.name}` } : { ...b!, title: `For ${dollars(b!.bet)}` }; }), [end, setEnd] = useState<{ won: boolean; text: string } | null>(null);
  if (end) return <Leaf title={duel ? (end.won ? "You had him" : "Not yet") : end.won ? "Easy money" : "Pay the man"} onClose={onDone}><p className="ro-end" data-won={end.won || undefined}>{end.text}</p><p className="rd-lead">{c.against}: {c.them.text}.</p><div className="rd-row is-end"><Press big autoFocus onClick={onDone}>All right</Press></div></Leaf>;
  return <Leaf title={c.name} wide><Suspense fallback={<p role="status">Walking out there</p>}><DrillPlay ids={[c.id]} title={c.title} venue={l.chapter === "hs" ? "field" : "camp"} seed={`bet${l.week}`} onDone={(list) => { const r = (duel ? settleDuel : settleBet)(l, list[0]?.score ?? 0); gmUi(r.won ? "award" : "back"); touch(); setEnd(r); }} /></Suspense></Leaf>;
}
function Campus() {
  const { l, touch } = useRoad(), m = more(l);
  const list = (all: typeof MAJORS, on: string | undefined, set: (k: string) => void) => <ul className="ro-cards">{Object.entries(all).map(([k, x]) => <li key={k}><button type="button" aria-pressed={on === k} onClick={() => { set(k); gmUi("lockIn"); touch(); }}><b>{x.name}</b><span>{x.about}</span><small>{effectText(x.week)} every week</small></button></li>)}</ul>;
  return <><h2 className="rd-h">What you study</h2>{list(MAJORS, m.major, (k) => { m.major = k; })}<h2 className="rd-h">Where you spend your evenings</h2>{list(CLUBS, m.club, (k) => { m.club = m.club === k ? undefined : k; })}</>;
}
function Business() {
  const { l, touch } = useRoad(), m = more(l), next = FUND.find(([n]) => m.fund < n), gifts = (l.chapter === "pro" ? [10000, 100000, 1000000] : [50, 500]).filter((n) => n <= Math.max(l.cash, 50) * 4);
  return <>
    <p className="rd-lead">What it is worth goes up and down every week, and some of them pay you while you play. It is game money.</p>
    <ul className="ro-cards">{venturesFor(l).map((v) => { const x = m.ventures.find((y) => y.id === v.id), up = x ? Math.round((x.worth / x.put - 1) * 100) : 0; return (
      <li key={v.id} data-own={!!x || undefined}><div><b>{v.name}</b><span>{v.about}</span><small>{v.pays ? `Pays about ${dollars((x?.worth ?? v.price) * v.pays)} a week` : "Pays nothing until you sell"}. {v.wild < 0.01 ? "Steady" : v.wild < 0.03 ? "It moves" : v.wild < 0.06 ? "It jumps" : "Hold on to your hat"}</small>{x && <em data-up={up >= 0 || undefined}>Worth {dollars(x.worth)}, {up >= 0 ? "up" : "down"} {Math.abs(up)}%</em>}
        <span className="rd-row"><Press disabled={l.cash < v.price} onClick={() => { const no = invest(l, v.id); touch(no ?? `${v.name}: you are in.`); }}>{x ? "Put in more" : "Buy in"}, {dollars(v.price)}</Press>{x && <Press quiet onClick={() => touch(`Sold for ${dollars(sellOut(l, v.id))}.`)}>Sell</Press>}</span></div></li>); })}</ul>
    <h2 className="rd-h">Your foundation</h2>
    <p className="rd-lead">You have given {dollars(m.fund)}.{next ? ` At ${dollars(next[0])}: ${next[1].toLowerCase()}. ${next[2]}.` : " All of it stands."}</p>
    <ul className="ro-built">{FUND.filter(([n]) => m.fund >= n).map(([, name, text]) => <li key={name}><b>{name}</b><span>{text}</span></li>)}</ul>
    <div className="rd-row">{gifts.map((n) => <Press key={n} disabled={l.cash < n} onClick={() => touch(donate(l, n) ?? "Thank you.")}>Give {dollars(n)}</Press>)}</div>
  </>;
}
function Office() {
  const { l, touch } = useRoad(), m = more(l), [said, setSaid] = useState(""), [where, setWhere] = useState(0), c = l.world!, list = suitors(l).slice(0, 12), used = (k: string) => m.askedIn === l.year && m.asked.includes(k), worth = market(l).ask;
  const say = (t: string) => { setSaid(t); touch(); };
  return <>
    {said && <blockquote className="ro-said" role="status">{said}</blockquote>}
    <p className="rd-lead">Each of these can be asked once a year. You earn {dollars(l.salary * 1e6)}, for {l.years} more {l.years === 1 ? "year" : "years"}.</p>
    <h2 className="rd-h">Give some back, so they can build</h2>
    <div className="ro-chips" role="group" aria-label="Where it goes">{HELP.map(([n, , why], i) => <button key={n} type="button" aria-pressed={where === i} onClick={() => setWhere(i)}><b>{n}</b><small>{why}</small></button>)}</div>
    <div className="rd-row">{[0.1, 0.25, 0.4].map((x) => <Press key={x} disabled={used("room") || l.salary < 2} onClick={() => say(makeRoom(l, x, where))}>Give up {dollars(Math.round(l.salary * x * 10) / 10 * 1e6)} a year</Press>)}</div>
    <h2 className="rd-h">A new contract now</h2>
    <p>Your agent says you are worth {dollars(worth * 1e6)} a year. They listen more when you are playing well.</p>
    <div className="rd-row"><Press disabled={used("extend")} onClick={() => say(extend(l, worth).text)}>Ask for {dollars(worth * 1e6)}, three more years</Press></div>
    <h2 className="rd-h">Ask to be traded</h2>
    <p>Until week nine. If it cannot be done, everybody knows that you asked.</p>
    <ul className="ro-clubs">{list.map((x) => { const t = c.teams[x.club]; return <li key={x.club}><TeamLogo team={t} size={34} /><span><b>{teamWord(t)}</b><small>{x.odds}% that it can be done</small></span><Press quiet disabled={used("out") || c.phase !== "regular" || l.week > 9} onClick={() => say(askOut(l, x.club, moveClub).text)}>Ask</Press></li>; })}</ul>
  </>;
}
function Wall() {
  const { l } = useRoad(), m = more(l), n = Object.keys(m.marks).length;
  return <><p className="rd-lead">{n} of {MARKS.length} firsts. Each one gives you a few points to spend, and stays.</p><ul className="ro-wall">{MARKS.map((x) => { const y = m.marks[x.id]; return <li key={x.id} data-done={!!y || undefined}><span aria-hidden="true">{y ? <Check size={20} /> : <Lock size={17} />}</span><b>{x.name}</b><small>{x.text}{y ? `, ${y}` : ""}</small></li>; })}</ul></>;
}
function Room() {
  const { l, touch } = useRoad(), r = more(l).room, set = (x: Parameters<typeof dress>[1]) => { dress(l, x); touch(); };
  return <>
    <p className="rd-lead">It is yours, so make it look like it.</p>
    <div className="ro-room"><label>Light<HexColor label="Light" value={r.light ?? "#ffd696"} on={!!r.light} onSet={(light) => set({ light })} /></label><label>Locker<HexColor label="Locker" value={r.wood ?? myTeam(l).colors[0]} on={!!r.wood} onSet={(wood) => set({ wood })} /></label><label>Wall<HexColor label="Wall" value={r.wall ?? "#6f7468"} on={!!r.wall} onSet={(wall) => set({ wall })} /></label>
      <label>Sign over the door<input type="text" maxLength={34} defaultValue={r.sign ?? ""} placeholder="Whatever you want to read every day" onBlur={(e) => set({ sign: e.target.value })} /></label></div>
    <h2 className="rd-h">On the back wall</h2>
    <div className="ro-posters">{Object.entries(POSTERS).map(([k, t]) => <button key={k} type="button" aria-pressed={(r.poster ?? "none") === k} onClick={() => set({ poster: k })}><Poster id={k} /><span>{t}</span></button>)}</div>
    {Object.keys(r).length > 0 && <div className="rd-row"><Press quiet onClick={() => { more(l).room = {}; touch("The way you found it."); }}>The way you found it</Press></div>}
  </>;
}
/** Drawn, so that it takes the colors of the club he plays for. */
export function Poster({ id }: { id: string }) {
  const { l } = useRoad(), t = myTeam(l), [a, b] = t.colors, num = l.world!.players[l.man].num;
  if (id === "none") return <svg viewBox="0 0 90 120" aria-hidden="true" className="ro-poster"><rect width="90" height="120" fill="none" stroke="currentcolor" strokeOpacity="0.4" strokeDasharray="5 5" /></svg>;
  return <svg viewBox="0 0 90 120" aria-hidden="true" className="ro-poster"><rect width="90" height="120" fill={id === "sky" ? "#0d1430" : id === "wave" ? "#efe6cf" : id === "route" ? "#20352a" : id === "map" ? "#e9e2cf" : id === "bolt" ? "#1a1a1f" : a} />
    {id === "route" && <g fill="none" stroke="#f2f4f1" strokeWidth="2.5" strokeLinecap="round"><path d="M8 88h74" /><circle cx="26" cy="88" r="4" /><circle cx="45" cy="88" r="4" /><circle cx="64" cy="88" r="4" /><path d="M26 82V44l16-16M64 82V60H46m0 0 6-5m-6 5 6 5M45 98v10" /><path d="m66 24 7 7m0-7-7 7M18 24l7 7m0-7-7 7" stroke="#f2b84b" /></g>}
    {id === "sky" && <g fill="#fff">{Array.from({ length: 34 }, (_, i) => <circle key={i} cx={(i * 37) % 88 + 1} cy={(i * 53) % 96 + 2} r={i % 5 ? 0.7 : 1.5} />)}<path d="M0 120V102l18-14 14 9 20-20 38 27v16z" fill="#05070f" /></g>}
    {id === "wave" && <g><circle cx="62" cy="34" r="15" fill="#c8322b" /><path d="M0 84c18-34 44-36 50-14-10-8-22 0-18 12 20 8 40-6 58 2v36H0z" fill="#1f4e79" /><path d="M0 98c24-8 44 10 90 0v22H0z" fill="#173a5a" /></g>}
    {id === "team" && <g><path d="M0 0h90L0 70z" fill={b} /><text x="45" y="84" textAnchor="middle" fontSize="38" fontWeight="900" fill="#fff" fontFamily="Graduate, serif">{t.abbr}</text></g>}
    {id === "first" && <text x="45" y="82" textAnchor="middle" fontSize="60" fontWeight="900" fill={b} stroke="#fff" strokeWidth="1.5" fontFamily="Graduate, serif">{num}</text>}
    {id === "map" && <g fill="none" stroke="#6b5a3a" strokeWidth="2"><path d="M14 104c8-24 30-20 26-40S62 44 58 22" strokeDasharray="4 4" /><circle cx="14" cy="104" r="4" fill="#c8322b" /><circle cx="40" cy="64" r="4" fill="#c8322b" /><path d="m52 12 12 12m0-12L52 24" stroke="#c8322b" strokeWidth="4" /></g>}
    {id === "bolt" && <path d="M54 8 22 66h20l-8 46 36-62H48z" fill="#ffe14a" />}
  </svg>;
}
/** Somebody is at the door. */
export function Door({ onDone }: { onDone: () => void }) {
  const { l, touch } = useRoad(), [k] = useState(() => knockNow(l)), [end, setEnd] = useState<ReturnType<typeof open>>(null);
  if (!k) return null;
  return (
    <div className="rd-talk" role="dialog" aria-modal="true" aria-label={k.title} data-nav-scope>
      <div>
        <p className="rd-who"><b>{k.who}</b></p><h2 className="ro-title">{k.title}</h2>
        <blockquote key={end ? "end" : "start"}>{end ? end.back : k.text}</blockquote>
        {end ? <><p className="ro-got" data-bad={!end.good || undefined}>{effectText(end.does)}</p><Press big autoFocus onClick={onDone}>All right</Press></>
          : <ul>{k.replies.map((a, n) => { const poor = (a.does.cash ?? 0) < 0 && l.cash < -(a.does.cash ?? 0); return <li key={a.say}><button type="button" autoFocus={n === 0} disabled={poor} onClick={() => { const r = open(l, n); if (r) { gmUi(r.good ? "confirm" : "back"); setEnd(r); touch(); } }}><b>{a.say}</b><small>{poor ? "You cannot afford it" : effectText(a.does)}{a.risk ? `. A gamble: ${a.risk.good} in 100` : ""}</small></button></li>; })}</ul>}
      </div>
    </div>
  );
}
export { VENTURES };
