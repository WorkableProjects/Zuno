/** Big moments. Each one shows something that has already happened and been saved. Any key or tap moves on. */
import { SafeScreen } from "../../../components/ui/SafeScreen";
import { BOWL } from "../gmWords";
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { signingFilm, type Film, type Mood } from "../gmFilms";
import { inventLook, myLook } from "../gmCoachLook";
import { atPodium, BOSS, dressedUp, kinOf } from "./people";
import { fullName, ovr } from "../gmPlayers";
import type { Career, Player, Team } from "../gmTypes";
import { gmUi, sceneCue } from "../gmUiSfx";
import { director, EASE, play, type RunningScene, type SceneSpec } from "./motion";
import { Mark, Portrait, Rating } from "./parts";
import { CrownScene, crownScene, RoundScene, roundScene, type CrownSceneData, type RoundSceneData } from "./RoundScene";
import { teamVars } from "./theme";

const Theatre = lazy(() => import("../field3d/Theatre"));
export interface TradeSceneData { give: string[]; get: string[]; givePlayers: number[]; getPlayers: number[]; other: number; giveValue: number; getValue: number }
export interface PersonSceneData { playerId: number; line: string; big?: string; team?: number; /** Draft night, worked out beforehand. */ film?: Film }
export interface GrowSceneData { playerId: number; label: string; from: number; to: number }

// ---------------------------------------------------------------------------
// Specs: how each moment is asked for

export const sceneFor = {
  trade: (d: TradeSceneData, other: string): SceneSpec => ({ id: "trade", full: 2800, summary: `Trade with ${other} complete. You sent ${d.give.join(", ") || "nothing"} and got ${d.get.join(", ") || "nothing"}.`, data: d }),
  signing: (d: PersonSceneData, name: string): SceneSpec => ({ id: "signing", full: 11200, short: 11200, summary: `${name} signs. ${d.line}`, data: d }),
  pick: (d: PersonSceneData, summary: string, mine: boolean): SceneSpec => { const ms = d.film ? d.film.ms : mine ? 6000 : 1700; return { id: mine ? "pick-mine" : "pick", full: ms, short: d.film ? ms : 2600, summary, data: d, replaces: !mine }; },
  title: (year: number, name: string): SceneSpec => ({ id: "title", full: 11000, short: 4000, summary: `${name} win the ${year} ${BOWL}. A banner now hangs in your stadium.`, data: { year } }),
  award: (d: PersonSceneData, summary: string): SceneSpec => ({ id: "award", full: 6500, short: 2800, summary, data: d }),
  hired: (coach: string, team: string): SceneSpec => ({ id: "hired", full: 5200, short: 2200, summary: `${coach} takes over the ${team}.`, data: { on: true } }),
  fired: (coach: string, team: string): SceneSpec => ({ id: "fired", full: 5200, short: 2600, summary: `The ${team} have let ${coach} go.`, data: { on: false } }),
  season: (year: number): SceneSpec => ({ id: "season", full: 6000, short: 2200, summary: `The ${year} season begins.`, data: { year } }),
  hall: (d: PersonSceneData, summary: string): SceneSpec => ({ id: "hall", full: 7000, short: 3000, summary, data: d }),
  kickoff: (away: number, home: number, summary: string): SceneSpec => ({ id: "kickoff", full: 1700, summary, data: { away, home } }),
  upgrade: (d: GrowSceneData, summary: string): SceneSpec => ({ id: "upgrade", full: 1600, summary, data: d }),
  ability: (d: PersonSceneData, summary: string): SceneSpec => ({ id: "ability", full: 2400, summary, data: d }),
  round: roundScene,
  crowned: crownScene,
};

// ---------------------------------------------------------------------------

export function SceneHost({ c }: { c: Career }) {
  const s = useSyncExternalStore(director.subscribe, director.snapshot, () => null);
  useEffect(() => { const cue = s && sceneCue(s.id); if (cue) gmUi(cue); }, [s?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!s) return;
    // Input always wins: the first press ends the scene and does nothing else.
    const skip = (e: Event) => { if (e instanceof KeyboardEvent && ["Shift", "Control", "Alt", "Meta", "Tab"].includes(e.key)) return; e.preventDefault(); e.stopPropagation(); director.skip(); };
    window.addEventListener("keydown", skip, true);
    return () => window.removeEventListener("keydown", skip, true);
  }, [s?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!s) return null;
  return (
    <div className={`gx-scene is-${s.id}${s.brief ? " is-brief" : ""}${s.still ? " is-still" : ""}`} data-gx-scene={s.id} key={s.key} style={{ ...teamVars(c.teams[c.userTeam]), "--len": `${s.ms}ms` } as CSSProperties} onClick={director.skip}>
      <p className="sr-only" role="status">{s.summary}</p>
      <Body s={s} c={c} />
      <button type="button" className="gx-scene-skip" data-pad-go="" onClick={director.skip}>Skip</button>
    </div>
  );
}

/** Runs entrances for children marked data-in="direction delay". */
function useEnter(k: number) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    root.current?.querySelectorAll<HTMLElement>("[data-in]").forEach((el) => {
      const [how, delay = "0", ms = "520"] = el.dataset.in!.split(" ");
      const from: Record<string, string> = { left: "translateX(-60vw)", right: "translateX(60vw)", up: "translateY(46vh)", down: "translateY(-60vh)", slam: "scale(2.6)", stamp: "rotate(-24deg) scale(3.2)", grow: "scale(.5)", fade: "none", turn: "perspective(900px) rotateY(-78deg)" };
      play(el, { opacity: 0, transform: from[how] }, { opacity: 1, transform: how === "stamp" ? "rotate(-9deg)" : "none" }, { ms: Number(ms), delay: Number(delay), ease: how === "slam" || how === "stamp" ? EASE.slam : EASE.out });
    });
  }, [k]);
  return root;
}

function Body({ s, c }: { s: RunningScene; c: Career }) {
  const root = useEnter(s.key);
  const me = c.teams[c.userTeam];
  const q = s.brief || s.still ? 0.35 : 1;
  const at = (ms: number) => Math.round(ms * q);
  const wrap = (children: React.ReactNode, cls = "") => <div ref={root} className={`gx-sc${cls ? ` ${cls}` : ""}`} aria-hidden="true">{children}</div>;
  switch (s.id) {
    case "trade": return wrap(<Trade d={s.data as TradeSceneData} c={c} />);
    case "signing": {
      const d = s.data as PersonSceneData, p = c.players[d.playerId];
      if (p && films(s)) return <Signing p={p} c={c} line={d.line} />;
      return wrap(p && (
        <div className="gx-sc-sign">
          <div data-in="left 0"><Portrait player={p} size={300} mood="pleased" /></div>
          <div className="gx-sc-paper" data-in="up 90">
            <span>{me.city} {me.name}</span>
            <h2>{fullName(p)}</h2>
            <p>{d.line}</p>
            <div className="gx-sc-line"><Signature p={p} /><i /></div>
          </div>
        </div>
      ));
    }
    case "pick": case "pick-mine": {
      const d = s.data as PersonSceneData, p = c.players[d.playerId], t = c.teams[d.team ?? c.userTeam];
      const mine = s.id === "pick-mine";
      if (p && d.film && films(s)) return <DraftNight p={p} t={t} d={d} film={d.film} />;
      return wrap(p && (
        <div className="gx-sc-pick" style={teamVars(t)}>
          <div className="gx-sc-podium" data-in="up 0"><Mark team={t} size={mine ? 190 : 130} /><span>{d.big}</span></div>
          <div className="gx-sc-who" data-in={`turn ${at(mine ? 900 : 250)} 620`}><Portrait player={p} size={mine ? 320 : 210} /></div>
          <div className="gx-sc-name">
            <span data-in={`left ${at(mine ? 700 : 200)}`}>{t.city} select</span>
            <h2 data-in={`slam ${at(mine ? 1700 : 450)} 380`}>{fullName(p)}</h2>
            <p data-in={`fade ${at(mine ? 2200 : 600)}`}>{p.pos}, {p.college}</p>
          </div>
          {mine && <Jersey t={t} num={p.num} name={p.last} at={at(2800)} />}
        </div>
      ));
    }
    case "title": return wrap(<Title c={c} me={me} year={(s.data as { year: number }).year} at={at} still={s.still} />);
    case "award": {
      const d = s.data as PersonSceneData, p = c.players[d.playerId];
      return wrap(
        <div className="gx-sc-award">
          <i className="gx-sc-beam" data-in="fade 0 900" />
          <div className="gx-sc-envelope" data-in={`up 0 500`}><i /></div>
          {p && <div className="gx-sc-aw-face" data-in={`up ${at(1200)} 800`}><Portrait player={p} size={320} mood="pleased" /></div>}
          <div data-in={`grow ${at(2300)} 500`}><Trophy /></div>
          <span data-in={`fade ${at(300)}`}>{d.big}</span>
          <h2 data-in={`slam ${at(1900)} 380`}>{p ? fullName(p) : d.line}</h2>
          {p && <p data-in={`fade ${at(2500)}`}>{d.line}</p>}
        </div>,
      );
    }
    case "hired": case "fired": {
      const on = s.id === "hired";
      return wrap(
        <div className="gx-sc-door">
          <div className="gx-sc-doorway"><Mark team={me} size={150} /><div className={`gx-sc-plate${on ? "" : " is-off"}`} data-in={on ? `down ${at(900)} 520` : "fade 0"}><b>{c.coachName}</b><span>Head coach and general manager</span></div></div>
          <div className="gx-sc-name">
            <h2 data-in={`slam ${at(on ? 1700 : 1500)} 380`}>{on ? "The job is yours" : "Relieved of duties"}</h2>
            <p data-in={`fade ${at(2100)}`}>{on ? `${me.city} ${me.name}. Goal: ${c.goal.toLowerCase()}.` : `${me.city} have moved on. Job security fell to ${Math.round(c.jobSecurity)}.`}</p>
          </div>
        </div>,
      );
    }
    case "season": return wrap(
      <div className="gx-sc-season">
        <div className="gx-sc-banks">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} data-in={`fade ${at(300 + i * 420)} 160`}>{Array.from({ length: 10 }, (_, k) => <b key={k} />)}</i>)}</div>
        <h2 data-in={`slam ${at(3100)} 420`}>{(s.data as { year: number }).year}</h2>
        <p data-in={`fade ${at(3500)}`}>{me.city} {me.name}. Goal: {c.goal.toLowerCase()}.</p>
      </div>,
    );
    case "hall": {
      const d = s.data as PersonSceneData, p = c.players[d.playerId];
      return wrap(p && (
        <div className="gx-sc-hall">
          <div className="gx-sc-rafter" data-in={`up 0 ${at(3200) + 400}`}><Jersey t={me} num={p.num} name={p.last} at={0} /></div>
          <div data-in={`left ${at(400)}`}><Portrait player={p} size={280} /></div>
          <div className="gx-sc-name"><span data-in={`fade ${at(600)}`}>{d.big}</span><h2 data-in={`slam ${at(1500)} 420`}>{fullName(p)}</h2><p data-in={`fade ${at(2200)}`}>{d.line}</p></div>
        </div>
      ));
    }
    case "kickoff": {
      const d = s.data as { away: number; home: number }, a = c.teams[d.away], h = c.teams[d.home];
      return wrap(
        <div className="gx-sc-kick">
          <div style={teamVars(a)} data-in="left 0 420"><Mark team={a} size={300} /><h2>{a.name}</h2></div>
          <div style={teamVars(h)} data-in="right 0 420"><Mark team={h} size={300} /><h2>{h.name}</h2></div>
        </div>,
      );
    }
    case "upgrade": {
      const d = s.data as GrowSceneData, p = c.players[d.playerId];
      return wrap(p && (
        <div className="gx-sc-up">
          <Portrait player={p} size={220} mood="pleased" />
          <div className="gx-sc-chev">{[0, 1, 2].map((i) => <i key={i} data-in={`up ${at(120 + i * 130)} 300`} />)}</div>
          <div className="gx-sc-name"><span>{d.label}</span><h2><s>{d.from}</s> <b data-in={`slam ${at(500)} 320`}>{d.to}</b></h2><p>{fullName(p)}, now <Rating p={p} /></p></div>
        </div>
      ));
    }
    case "ability": {
      const d = s.data as PersonSceneData, p = c.players[d.playerId];
      return wrap(p && <div className="gx-sc-up"><Portrait player={p} size={220} mood="pleased" /><div className="gx-sc-badge"><i data-in="fade 0 900" /><b data-in={`grow ${at(900)} 420`}>{d.big?.slice(0, 1)}</b></div><div className="gx-sc-name"><h2>{d.big}</h2><p>{d.line}</p></div></div>);
    }
    case "round-WC": case "round-DIV": case "round-CONF": case "round-BOWL": return wrap(<RoundScene d={s.data as RoundSceneData} c={c} at={at} still={s.still} />);
    case "crowned": return wrap(<CrownScene d={s.data as CrownSceneData} c={c} at={at} still={s.still} />);
    default: return wrap(<h2>{s.summary}</h2>);
  }
}

/** A film needs a screen that moves and can draw. */
let draws: boolean | null = null;
const films = (s: RunningScene) => { if (s.still) return false; if (draws === null) { try { draws = !!document.createElement("canvas").getContext("webgl2"); } catch { draws = false; } } return draws; };
function DraftNight({ p, t, d, film }: { p: Player; t: Team; d: PersonSceneData; film: Film }) {
  const [line, setLine] = useState(""), cast = useMemo(() => ({ man: dressedUp(p), boss: BOSS, one: kinOf(p, 0), two: kinOf(p, 1), three: kinOf(p, 2) }), [p]);
  const late = Math.max(1200, film.ms - 4600);
  return (
    <div className="gx-film" style={teamVars(t)}>
      <SafeScreen what="The film" quiet onBack={() => undefined}><Suspense fallback={null}><Theatre film={film} team={t} cast={cast} num={p.num} name={fullName(p)} title={d.big ?? "The pick"} onLine={setLine} /></Suspense></SafeScreen>
      {line && <span className="gx-film-line" key={line}>{line}</span>}
      <div className="gx-film-name" style={{ "--late": `${late}ms` } as CSSProperties}><Mark team={t} size={92} /><div><span>{d.big}, {t.city} {t.name}</span><h2>{fullName(p)}</h2><p>{p.pos}, {p.college}</p></div></div>
    </div>
  );
}
/** What kind of deal it is, from what is true about him. */
function dealOf(c: Career, p: Player): Mood {
  if (p.ps || ovr(p) < 62) return "kid";
  if (p.career.filter((x) => x.teamId === c.userTeam).length >= 4) return "favorite";
  return p.age >= 32 ? "veteran" : ovr(p) >= 84 ? "star" : "solid";
}
function Signing({ p, c, line }: { p: Player; c: Career; line: string }) {
  const t = c.teams[c.userTeam], [said, setSaid] = useState(""), film = useMemo(() => signingFilm({ mood: dealOf(c, p), seed: p.id * 31 + c.year }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const cast = useMemo(() => ({ man: { ...atPodium(p), look: { ...atPodium(p).look, hat: "none" as const } }, coach: { look: { ...myLook(c), headset: false, card: false, whistle: false } }, agent: { look: { ...inventLook("agent", p.id), top: "suit" as const, topColor: "navy" as const, legs: "navy" as const, shoes: "dress" as const, hat: "none" as const, headset: false, card: false, whistle: false } } }), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="gx-film" style={teamVars(t)}>
      <SafeScreen what="The film" quiet onBack={() => undefined}><Suspense fallback={null}><Theatre film={film} team={t} cast={cast} num={p.num} name={fullName(p)} title="Signed" onLine={setSaid} /></Suspense></SafeScreen>
      {said && <span className="gx-film-line" key={said}>{said}</span>}
      <div className="gx-film-name" style={{ "--late": `${film.ms - 3200}ms` } as CSSProperties}><Mark team={t} size={92} /><div><span>{t.city} {t.name}</span><h2>{fullName(p)}</h2><p>{line}</p></div></div>
    </div>
  );
}

/** An invented signature: one looping stroke drawn from the player's id, revealed left to right. */
function Signature({ p }: { p: Player }) {
  let x = 14, d = "M14 46";
  for (let i = 0; i < Math.min(9, p.last.length + 2); i++) {
    const k = ((p.id * 31 + i * 17 + p.last.charCodeAt(i % p.last.length)) % 17) / 17;
    d += ` C${x + 4} ${8 + k * 26} ${x + 20 + k * 8} ${6 + k * 20} ${x + 17} ${40 + k * 8} S${x + 26} ${56 - k * 14} ${x + 32} ${42 - k * 12}`;
    x += 30;
  }
  return <svg className="gx-sc-sig" viewBox="0 0 320 70" aria-hidden="true"><path d={`${d} L${x + 26} 34`} fill="none" stroke="#1b3fae" strokeWidth="3.2" strokeLinecap="round" /></svg>;
}

function Trade({ d, c }: { d: TradeSceneData; c: Career }) {
  const me = c.teams[c.userTeam], them = c.teams[d.other];
  const total = d.giveValue + d.getValue || 1;
  const side = (t: Team, ids: number[], lines: string[], dir: string) => (
    <div className="gx-sc-side" style={teamVars(t)}>
      <header data-in={`${dir} 0`}><Mark team={t} size={74} /><b>{t.name} get</b></header>
      <div className="gx-sc-cards">{ids.slice(0, 4).map((id, i) => c.players[id] && <div key={id} data-in={`${dir === "left" ? "right" : "left"} ${180 + i * 90} 620`}><Portrait player={c.players[id]} size={128} /><b>{c.players[id].last}</b><span>{c.players[id].pos} {ovr(c.players[id])}</span></div>)}</div>
      <p data-in="fade 700">{lines.slice(ids.length ? ids.length : 0).join(", ") || (ids.length ? "" : "Nothing back")}</p>
    </div>
  );
  return (
    <div className="gx-sc-trade">
      {side(me, d.getPlayers, d.get, "left")}
      <div className="gx-sc-scale" data-in="fade 400"><i style={{ transform: `rotate(${((d.getValue - d.giveValue) / total) * -26}deg)` }} /></div>
      {side(them, d.givePlayers, d.give, "right")}
      <strong className="gx-sc-stamp" data-in="stamp 1150 300">Done deal</strong>
    </div>
  );
}

function Jersey({ t, num, name, at }: { t: Team; num: number; name: string; at: number }) {
  return (
    <svg className="gx-sc-jersey" data-in={`up ${at} 700`} viewBox="0 0 240 260" aria-hidden="true" style={teamVars(t)}>
      <path d="M78 16 Q120 40 162 16 L214 44 L236 118 L196 130 L186 98 V250 H54 V98 L44 130 L4 118 L26 44Z" fill="var(--t-solid)" stroke="var(--t-trim)" strokeWidth="6" strokeLinejoin="round" />
      <path d="M10 98 L47 112 M230 98 L193 112" stroke="var(--t-trim)" strokeWidth="9" />
      <text x="120" y="82" textAnchor="middle" fontSize="27" className="gx-bd-t" fill="#F2F4F1">{name.slice(0, 12)}</text>
      <text x="120" y="196" textAnchor="middle" fontSize="118" className="gx-bd-t" fill="#F2F4F1">{num}</text>
    </svg>
  );
}

export function Trophy({ size = 200 }: { size?: number }) {
  return (
    <svg className="gx-trophy" width={size * 0.7} height={size} viewBox="0 0 140 200" aria-hidden="true">
      <path d="M22 196 H118 L108 168 H32Z" fill="#6f5a1c" /><path d="M36 168 H104 L88 116 H52Z" fill="#c79a34" /><path d="M70 168 H104 L88 116 H70Z" fill="#8d6c22" />
      <g transform="rotate(-24 70 64)"><path d="M10 64 C28 24 112 24 130 64 C112 104 28 104 10 64Z" fill="#f0cf6a" /><path d="M130 64 C112 104 28 104 10 64 C40 80 100 80 130 64Z" fill="#b8892a" /><path d="M48 58 H92 M56 50 V66 M64 50 V66 M72 50 V66 M80 50 V66" stroke="#7c5c17" strokeWidth="3.4" strokeLinecap="round" /><path d="M30 46 Q60 30 92 34" stroke="#fff6d5" strokeWidth="5" strokeLinecap="round" fill="none" /></g>
    </svg>
  );
}

function Title({ c, me, year, at, still }: { c: Career; me: Team; year: number; at: (n: number) => number; still: boolean }) {
  const cols = [me.colors[0], me.colors[1], "#F2F4F1", "#FAD63C"];
  return (
    <div className="gx-sc-title">
      {!still && <div className="gx-sc-confetti">{Array.from({ length: 70 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 101}%`, background: cols[i % 4], animationDelay: `${(i * 173) % 2600}ms`, animationDuration: `${2600 + (i * 311) % 2200}ms` }} />)}</div>}
      <div data-in={`up ${at(500)} 1100`}><Trophy size={330} /></div>
      <h2 data-in={`slam ${at(1500)} 420`}>Champions</h2>
      <p data-in={`fade ${at(2100)}`}>{me.city} {me.name}, {year}</p>
      <svg className="gx-sc-banner" data-in={`up ${at(3200)} 1600`} viewBox="0 0 92 150" aria-hidden="true"><path d="M2 2 H90 V146 L46 124 L2 146Z" fill="var(--t-solid)" stroke="var(--t-trim)" strokeWidth="3" /><text x="46" y="52" textAnchor="middle" className="gx-bd-t" fontSize="20" fill="#F2F4F1">Champions</text><text x="46" y="94" textAnchor="middle" className="gx-bd-t" fontSize="42" fill="#F2F4F1">{year}</text></svg>
      <span data-in={`fade ${at(4300)}`}>Coach {c.coachName}</span>
    </div>
  );
}
