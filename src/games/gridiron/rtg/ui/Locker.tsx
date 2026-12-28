/**
 * Home. You stand in front of your locker, and the things in it are the way to everything. The same things hang in the same places from
 * the first day to the last; what it is made of tells you how far you have come.
 */
import { BookOpen, CalendarDays, Smartphone, FastForward, DoorOpen, Target } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { gmUi } from "../../gmUiSfx";
import { portraitUrl } from "../../shell/portrait";
import { play, reducedMotion } from "../../shell/motion";
import { Mark } from "../../shell/parts";
import { conditions } from "../../broadcast/themes";
import { gameSeed } from "../../gmCareer";
import { pickWeather } from "../../gmEngine";
import { clockWords, kickoffAt } from "../../gmSun";
import { overallOf } from "../growth";
import { callsOf, hoursLeft, isBig, man, mayPlay, myTeam, nextGame, postName, race, rankOf, role, starts } from "../life";
import { dollars, working } from "../money";
import { range, recruitStars } from "../recruit";
import { recordOf } from "../world";
import { DARES, knockNow, more } from "../more";
import { Press, useRoad } from "./bits";
import { Door, Poster } from "./Out";

function Helmet({ a, b, num, worn }: { a: string; b: string; num: number; worn: boolean }) {
  return (
    <svg viewBox="0 0 220 190" aria-hidden="true" className="rd-helmet">
      <defs><radialGradient id="rdh" cx="38%" cy="24%" r="80%"><stop offset="0" stopColor="#fff" stopOpacity={worn ? 0.22 : 0.62} /><stop offset="0.35" stopColor="#fff" stopOpacity="0.05" /><stop offset="1" stopColor="#000" stopOpacity="0.45" /></radialGradient></defs>
      <path d="M22 108C16 44 62 12 112 14c50 2 82 38 82 82 0 10-6 14-16 15l-26 2c-6 0-9 4-9 10v16c0 8-5 12-13 12H66c-10 0-16-5-20-13z" fill={a} />
      <path d="M92 15c10-2 24-2 34 0 8 24 12 52 12 82l-22 3c0-32-8-60-24-85z" fill={b} />
      <path d="M22 108C16 44 62 12 112 14c50 2 82 38 82 82 0 10-6 14-16 15l-26 2c-6 0-9 4-9 10v16c0 8-5 12-13 12H66c-10 0-16-5-20-13z" fill="url(#rdh)" />
      <circle cx="92" cy="112" r="9" fill="#111" /><circle cx="92" cy="112" r="4" fill="#777" />
      <text x="52" y="92" fontSize="34" fontWeight="800" fill={b} fontFamily="Saira Variable, sans-serif">{num}</text>
      <g fill="none" stroke={worn ? "#8b8f92" : "#e7ebee"} strokeWidth="7" strokeLinecap="round"><path d="M146 116h52q8 0 6 12l-6 34q-2 10-14 10h-40" /><path d="M140 144h62M150 116l-4 56M176 117l-2 54" /></g>
      {worn && <g stroke="#fff" strokeOpacity="0.5" strokeWidth="2" fill="none"><path d="M48 58l22-14M60 74l30-10M150 60l16 12M74 34l10 6" /></g>}
    </svg>
  );
}
const Thing = ({ className, label, note, onClick, children }: { className: string; label: string; note?: string; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" className={`rd-thing ${className}`} onClick={() => { gmUi("sheetOpen"); onClick(); }} aria-label={note ? `${label}. ${note}` : label}>
    {children}<span className="rd-tag" aria-hidden="true"><b>{label}</b>{note && <small>{note}</small>}</span>
  </button>
);

export function Locker() {
  const { l, go, play: start, era } = useRoad(), c = l.world!, p = man(l), t = myTeam(l), g = nextGame(l), root = useRef<HTMLDivElement>(null);
  const foe = g ? c.teams[g.home === c.userTeam ? g.away : g.home] : null, home = g?.home === c.userTeam, may = mayPlay(l), unread = l.phone.filter((m) => !m.read).length, rec = recordOf(c, c.userTeam);
  const seed = g ? gameSeed(c, g) : 0, sky = g ? conditions(pickWeather(c.teams[g.home], seed, g.week), seed, g.week).text : "", rank = l.chapter === "college" && foe ? rankOf(l, foe.id) : null, mineRank = l.chapter === "college" ? rankOf(l, 0) : null;
  const mates = (["WR", "RB", "LT"] as const).map((s) => c.players[t.depth[s]?.[0] ?? -1]).filter(Boolean), has = (id: string) => working(l).some((x) => x.id === id);
  const spend = l.bank.skill + l.bank.mind + l.bank.body, x = race(l), m = more(l), knock = knockNow(l), dare = DARES.find((d) => d.id === m.dare), [door, setDoor] = useState(false);
  useEffect(() => {
    if (reducedMotion()) return;
    root.current?.querySelectorAll<HTMLElement>("[data-hang]").forEach((el, i) => play(el, { transform: "translateY(-14px) rotate(2deg)", opacity: 0 }, { transform: "none", opacity: 1 }, { ms: 420, delay: 60 + i * 45 }));
  }, [l.week, l.chapter]);
  return (
    <div className="rd-room" ref={root} data-own={Object.keys(m.room).join(" ") || undefined} style={{ ...(m.room.light ? { "--room-light": m.room.light } : {}), ...(m.room.wood ? { "--room-wood": m.room.wood } : {}), ...(m.room.wall ? { "--room-wall": m.room.wall } : {}) } as React.CSSProperties}>
      <div className="rd-light" aria-hidden="true" />
      {m.room.poster && m.room.poster !== "none" && <div className="rd-onwall"><Poster id={m.room.poster} /></div>}
      {m.room.sign && <p className="rd-signpost">{m.room.sign}</p>}
      {door && <Door onDone={() => setDoor(false)} />}
      <div className="rd-locker">
        <section className="rd-door is-left" aria-label="Locker door">
          <div className="rd-vents" aria-hidden="true"><i /><i /><i /></div>
          {m.room.poster && m.room.poster !== "none" && <div className="rd-indoor" data-hang><Poster id={m.room.poster} /></div>}
          <Thing className="rd-clips" label={l.chapter === "hs" ? "Letters" : l.chapter === "pro" ? "Clippings" : "The boards"} note={l.chapter === "hs" ? `${l.offers.length} ${l.offers.length === 1 ? "offer" : "offers"}` : l.chapter === "pro" ? `${l.years} ${l.years === 1 ? "year" : "years"} left` : range(l).text} onClick={() => go("stock")}>
            <span data-hang className="rd-paper is-a"><b>{l.chapter === "hs" ? "★".repeat(Math.floor(recruitStars(l))) + (recruitStars(l) % 1 ? "½" : "") : l.chapter === "pro" ? dollars(l.salary * 1e6) : range(l).text}</b><small>{l.chapter === "hs" ? "What they say you are" : l.chapter === "pro" ? "a year" : "What the boards say"}</small></span>
            {l.moments[0] && <span data-hang className="rd-paper is-b"><small>{l.moments[0].when}</small><b>{l.moments[0].text}</b><small>against {l.moments[0].against}</small></span>}
          </Thing>
          <Thing className="rd-sched" label="Season" note={`${rec[0]}-${rec[1]}${mineRank ? `, number ${mineRank}` : ""}`} onClick={() => go("season")}>
            <span data-hang className="rd-list"><CalendarDays size={18} aria-hidden="true" />{c.schedule.filter((s) => s.home === c.userTeam || s.away === c.userTeam).slice(-Infinity).filter((s) => Math.abs(s.week - l.week) < 3).slice(0, 5).map((s) => { const o = c.teams[s.home === c.userTeam ? s.away : s.home], r = s.result && (s.home === c.userTeam ? s.result.score : [s.result.score[1], s.result.score[0]]); return <span key={s.id} data-now={s === g || undefined}><i>{s.week}</i><b>{s.home === c.userTeam ? "" : "at "}{o.abbr}</b><em>{r ? `${r[0] > r[1] ? "W" : "L"} ${r[0]}-${r[1]}` : ""}</em></span>; })}</span>
          </Thing>
        </section>

        <section className="rd-stall" aria-label="Your locker">
          <h1 className="rd-plate" data-hang><span>{p.last}</span><i>{p.num}</i></h1>
          <div className="rd-shelf">
            <Thing className="rd-t-phone" label="Phone" note={unread ? `${unread} new` : "Nothing new"} onClick={() => go("phone")}><span className="rd-phone" data-new={unread > 0 || undefined}><Smartphone size={26} aria-hidden="true" />{unread > 0 && <i>{unread}</i>}</span></Thing>
            <Thing className="rd-t-helmet" label="You" note={`Rated ${overallOf(p)}${spend > 11 ? `. ${spend} points to spend` : ""}`} onClick={() => go("you")}><Helmet a={t.colors[0]} b={t.colors[1]} num={p.num} worn={era === "hs"} /></Thing>
            <Thing className="rd-t-photos" label="People" note="Who you have" onClick={() => go("people")}><span className="rd-photos">{mates.slice(0, 2).map((m, i) => <span key={m.id} data-hang className={`rd-photo is-${i}`}><img src={portraitUrl(m, t.colors, "pleased")} alt="" /></span>)}{has("dog") && <span className="rd-photo is-2 is-dog"><i>the dog</i></span>}</span></Thing>
          </div>

          <article className="rd-card" data-hang aria-label="This week">
            <i className="rd-tape" aria-hidden="true" />
            {knock && <button type="button" className="rd-doorbell" onClick={() => { gmUi("sheetOpen"); setDoor(true); }}><DoorOpen size={24} aria-hidden="true" /><span><small>{knock.who}</small><b>{knock.title}</b></span></button>}
            <header><small>{l.chapter === "hs" ? "Friday night" : l.chapter === "college" ? "Saturday" : "Sunday"}, week {g?.week ?? l.week}</small><b>{postName(l) ?? (l.chapter === "hs" && l.week === 3 ? "Rivalry week" : l.chapter === "hs" && l.week === 4 ? "Homecoming" : isBig(l) ? "The big one" : home ? "Home" : "On the road")}</b></header>
            {foe ? <>
              <div className="rd-foe"><Mark team={foe} size={74} /><div><small>{g!.neutral ? "against" : home ? "vs" : "at"}</small><h2>{rank ? <sup>{rank}</sup> : null}{foe.city} {foe.name}</h2><p>{recordOf(c, foe.id).join("-")}, {clockWords(kickoffAt(seed, g!.week, g!.round).hour)}, {sky}</p></div></div>
              <p className="rd-say">{may.ok ? starts(l) ? `You start. ${hoursLeft(l)} ${hoursLeft(l) === 1 ? "hour" : "hours"} of the week ${hoursLeft(l) === 1 ? "is" : "are"} still yours.` : "" : may.why}</p>
              <div className="rd-row">
                <Press onClick={() => go("week")}><BookOpen size={20} aria-hidden="true" />The week, {hoursLeft(l)} h</Press>
                {may.ok ? <Press big autoFocus onClick={() => start("play")}>Suit up</Press> : <Press big autoFocus onClick={() => start("watch")}>To the sideline</Press>}
              </div>
              <button type="button" className="rd-dareline" onClick={() => { gmUi("sheetOpen"); go("out"); }}><Target size={18} aria-hidden="true" />{dare ? <span>Your dare: <b>{dare.text}</b></span> : starts(l) ? <span>Take a dare for this game{m.streak > 1 ? `. ${m.streak} in a row` : ""}</span> : <span>Out there: goals, contests and more</span>}</button>
              <button type="button" className="rd-leap" onClick={() => { gmUi("sheetOpen"); go("ahead"); }}><FastForward size={17} aria-hidden="true" />Jump ahead</button>
            </> : <><p className="rd-say">No game this week. Rest, and let somebody else be sore.</p><div className="rd-row"><Press onClick={() => go("week")}>The week, {hoursLeft(l)} h</Press><Press big autoFocus onClick={() => start("sim")}>On to next week</Press></div></>}
          </article>

          <button type="button" className="rd-hooks rd-thing" aria-label="Your look: gear, motion and how you run" onClick={() => { gmUi("sheetOpen"); go("look"); }}><svg aria-hidden="true" viewBox="0 0 200 190" className="rd-jersey"><path d="M52 14l28-10q20 14 40 0l28 10 40 34-22 32-16-10v112H50V70L34 80 12 48z" fill={t.colors[0]} /><path d="M80 4q20 14 40 0l-4 14q-16 12-32 0zM12 48l22 32 6-4-22-32zM188 48l-22 32-6-4 22-32z" fill={t.colors[1]} /><text x="100" y="128" textAnchor="middle" fontSize="70" fontWeight="800" fill={t.colors[1]} fontFamily="Saira Variable, sans-serif">{p.num}</text></svg></button>
        </section>

        <section className="rd-door is-right" aria-label="Inside of the door">
          <div className="rd-mirror" data-hang><img src={portraitUrl(p, t.colors, l.energy > 60 ? "pleased" : l.energy < 35 ? "annoyed" : "neutral")} alt="" /><span><b>{p.first} {p.last}</b><small>{role(l)}, age {p.age}</small></span></div>
          <div className="rd-tally" data-hang>
            <span><b>{Math.round(l.energy)}</b>energy</span><span><b>{Math.round(l.calm)}</b>composure</span>{(l.chapter === "hs" || l.chapter === "college") && <span data-low={l.study < 45 || undefined}><b>{Math.round(l.study)}</b>grades</span>}{l.chapter !== "hs" && <span><b>{x.me}</b>you, {x.him} {x.name.split(" ").pop()}</span>}
          </div>
          <Thing className="rd-t-coach" label="Your coach" note={`Trust ${Math.round(l.trust)}. ${{ coach: "He calls the plays", checks: "You may change a play", sheet: "The call sheet is yours" }[callsOf(l)]}`} onClick={() => go("coach")}><span className="rd-board"><i style={{ transform: `scaleX(${Math.min(1, l.trust / 100)})` }} /><b>{Math.round(l.trust)}</b><small>coach's trust</small></span></Thing>
          <Thing className="rd-t-wallet" label="Wallet" note={`${dollars(l.cash)}${l.pitches.length ? `, ${l.pitches.length} want to talk` : ""}`} onClick={() => go("money")}><span className="rd-wallet"><i /><b>{dollars(l.cash)}</b></span></Thing>
          {l.rings > 0 && <p className="rd-rings" data-hang>{"◆ ".repeat(Math.min(6, l.rings))}<small>{l.rings} {l.rings === 1 ? "ring" : "rings"}</small></p>}
        </section>
        <div className="rd-bench" aria-hidden="true"><i /><i /></div>
      </div>
    </div>
  );
}
