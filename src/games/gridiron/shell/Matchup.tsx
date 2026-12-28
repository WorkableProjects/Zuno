/**
 * The last screen before a game: the two crests side by side in the middle, the best man of each club beside them in what he will really wear, and
 * under the crests everything there is to settle, on small tiles. Ready is always on top. What needs more room opens a page of its own in the
 * same place; a network is chosen with one press and shown with a second.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, Check, ChevronRight, Flame, Gamepad2, Headset, Mic, Play, Radio, Shirt, Swords, Zap } from "lucide-react";
import { quiet as hushBooth, say, warm } from "../broadcast/air/booth";
import { isAir } from "../broadcast/air/engine";
import { bugState, type Seen } from "../broadcast/bugState";
import { eventItem, type BugEvent } from "../broadcast/bugEvents";
import type { Package } from "../broadcast/hook/plan";
import { NETWORK_IDS, NETWORKS, pickNetwork, type NetworkId, type NetworkSetting } from "../broadcast/networks/networks";
import { GUESTS, pickStation, STATION_IDS, STATIONS, type Station, type StationSetting } from "../broadcast/networks/stations";
import { LeagueInline } from "../broadcast/networks/Deep";
import { Scorebug, themeVars } from "../broadcast/Scorebug";
import { loadSettings, saveSettings } from "../broadcast/settings";
import { matchupColors } from "../broadcast/situation";
import { conditions, pickThemeId, themeFor } from "../broadcast/themes";
import { ControlSheets } from "../control/Controls";
import { PsMark, XboxMark } from "../control/PadBadge";
import { usePadKind, usePlayPad } from "../control/playPad";
import type { Duel, Side } from "../field3d/duel";
import { closetOf, inkHex, uniformOf, type Ink } from "../field3d/uniforms";
import { again } from "../../../lib/again";
import { gameSeed } from "../gmCareer";
import { setGodMode } from "../gmGod";
import { wearOf } from "../gmGear";
import { startHook } from "../gmHook";
import { teamRating } from "../gmLeague";
import { heightOf, weightOf } from "../gmPhysique";
import { ovr } from "../gmPlayers";
import { kickoffAt } from "../gmSun";
import type { Player, ScheduledGame, Team } from "../gmTypes";
import { gmUi } from "../gmUiSfx";
import { dressed, setsOf } from "../nfl/uniforms";
import { TeamLogo, useGm } from "../screens/ui";
import { abilityOf } from "../sim/abilities/defs";
import { CountUp } from "./parts";
import { portraitUrl } from "./portrait";
import { forecast, recordOf } from "./selectors";
import { SkyIcon, SkyPick } from "./SkyPick";
import { deviceNow } from "./stillness";
import { teamVars } from "./theme";
import { Place, VERSUS, versusVars } from "./versus";
import "../broadcast/gameday.css";
import "./broadcastPick.css";
import "./matchup.css";

const v = (o: Record<string, string | number>) => o as CSSProperties;
const SEEN = { quarter: 2, clock: 512, down: 2, dist: 7, ballOn: 62, poss: 0, phase: "play", score: [17, 14], timeouts: [3, 2], challenges: [2, 2], perHalf: 3, periodOver: false } as unknown as Seen;
const Jersey = ({ shell, body, trim, number, pants }: { shell: string; body: string; trim: string; number: string; pants: string }) => <svg viewBox="0 0 60 74" aria-hidden="true"><path d="M20 3c-7 0-11 5-11 11 0 4 1 7 3 9h9l1-4h9V13c0-6-4-10-11-10z" fill={shell} transform="translate(9 0)" /><path d="M20 27h20l12 6-4 11-6-2v14H18V42l-6 2-4-11z" fill={body} /><path d="M9 39l4 1.500 1-3.500-4-1.700zM51 39l-4 1.500-1-3.500 4-1.700z" fill={trim} /><path d="M27 35h6v14h-6z" fill={number} /><path d="M18 57h24l1 14H33l-3-9-3 9H17z" fill={pants} /></svg>;
type Page = "main" | "network" | "sides" | "jerseys" | "stars" | "weather";

/** The best men of a club that can play, the ones with a takeover first. */
const bestOf = (c: { players: Record<number, Player> }, t: Team) => Object.values(c.players).filter((p) => p.teamId === t.id && !p.ps && !p.injury && !["K", "P", "LS"].includes(p.pos)).sort((a, b) => ovr(b) - ovr(a) || a.id - b.id);
const takeover = (p: Player) => (p.abilities ?? []).map(abilityOf).find((a) => a?.tier === "takeover");

export default function Matchup({ game, side, onPick, onClose }: { game: ScheduledGame; side: 0 | 1; onPick: () => void; onClose: () => void }) {
  const { c, update } = useGm(), [saved, setSaved] = useState(loadSettings), pad = usePlayPad(), kind = usePadKind();
  const [page, setPage] = useState<Page>("main"), [whose, setWhose] = useState<0 | 1>(side), [sheets, setSheets] = useState(false), [show, setShow] = useState<{ id: NetworkId | Station; n: number } | null>(null);
  const [flat, setFlat] = useState(false), [ready, setReady] = useState(false), [going, setGoing] = useState(false), [asked, setAsked] = useState(false), [, redraw] = useState(0);
  const root = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), duel = useRef<Duel | null>(null), hush = useRef<(() => void) | null>(null);
  const teams = [c.teams[game.home], c.teams[game.away]] as [Team, Team], nfl = !!teams[0].nfl, colors = matchupColors(teams[0], teams[1]);
  const seed = gameSeed(c, game), best = useMemo(() => teams.map((t) => bestOf(c, t)), [c, game.id]), rate = useMemo(() => teams.map((t) => teamRating(t, c.players).ovr), [c, game.id]); // eslint-disable-line react-hooks/exhaustive-deps
  /** What the two of them will really have on. */
  const wearing = dressed(teams[0], teams[1], seed, !!game.round || kickoffAt(seed, game.week, game.round).slot === "night", !!game.round);
  const sides = [0, 1].map((i): Side => { const p = best[i][0]; return { man: { num: p.num, heightIn: heightOf(p), weightLb: weightOf(p) }, wear: wearOf(p), team: wearing[i], away: i === 1 }; }) as [Side, Side], key = JSON.stringify(wearing.map((t) => [t.wear, t.closet]));
  const latest = useRef(sides);
  latest.current = sides;
  useEffect(() => {
    // Without a graphics card two drawings stand in for them. The 3D itself is only fetched here.
    const device = deviceNow(), host = stage.current;
    if (!host || !device.webgl2 || (device.slow && device.choice !== "live")) { setFlat(true); return; }
    let gone = false, d: Duel | null = null;
    again(() => import("../field3d/duel"), undefined, () => undefined).then((m) => {
      if (gone) return;
      d = duel.current = m.Duel.at(host, latest.current, () => setReady(true), () => setFlat(true));
      if (!d) setFlat(true);
    }, () => !gone && setFlat(true));
    return () => { gone = true; duel.current = null; d?.dispose(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { duel.current?.dress(sides); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (duel.current) duel.current.covered = !!show; }, [show]);
  useEffect(() => () => { hush.current?.(); hushBooth(); }, []);

  const ids: Array<NetworkId | Station> = nfl ? STATION_IDS : [...NETWORK_IDS, ...GUESTS], chosen = nfl ? saved.station : saved.network;
  const look = (id: NetworkId | Station) => themeFor({ year: c.year, week: game.week, round: game.round, conf: teams[0].conf, ...(id in STATIONS ? { tv: id as Station } : { net: id as NetworkId }), today: new Date() });
  const keep = (x: Partial<typeof saved>) => { const s = { ...saved, ...x }; setSaved(s); saveSettings(s); };
  const quiet = () => { hush.current?.(); hush.current = null; };
  const network = (id: NetworkSetting | StationSetting) => {
    if (id !== chosen) { keep(nfl ? { station: id as StationSetting } : { network: id as NetworkSetting }); gmUi("tab"); return; }
    if (id === "auto") return;
    // The second press: what a touchdown looks and sounds like there.
    quiet(); gmUi("confirm");
    const stop = startHook(id as Package, look(id as Station).id, 0, 0.8), end = window.setTimeout(stop, 16_000);
    hush.current = () => { window.clearTimeout(end); stop(); };
    setShow((s) => ({ id: id as Station, n: (s?.n ?? 0) + 1 }));
  };
  const back = () => { if (sheets) return; if (show) { quiet(); setShow(null); } else if (page !== "main") { gmUi("tab"); setPage("main"); } else onClose(); };
  const start = () => { if (going) return; gmUi("confirm"); quiet(); setGoing(true); window.setTimeout(onPick, 460); };
  useEffect(() => {
    const down = (e: KeyboardEvent) => { if (e.key !== "Escape" || sheets) return; e.preventDefault(); e.stopPropagation(); back(); };
    window.addEventListener("keydown", down, true);
    return () => window.removeEventListener("keydown", down, true);
  });
  // The first thing on a new page has the focus, and coming back, the row it was opened from.
  const from = useRef<Page>("main");
  useEffect(() => { const el = root.current?.querySelector<HTMLElement>(page === "main" && from.current !== "main" ? `[data-page="${from.current}"]` : ".mu-page [data-nav-default], .mu-page button"); el?.focus({ preventScroll: true }); from.current = page; }, [page]);

  const part = saved.control === "coach" || (saved.control === "auto" && !pad) ? "coach" : "play", named = chosen === "auto" ? (nfl ? "Whoever has the game" : "Surprise me") : (chosen in STATIONS ? STATIONS[chosen as Station] : NETWORKS[chosen as NetworkId])?.name ?? "";
  /** Whose page this is: the one that was picked, or whoever really gets the game. */
  const theme0 = { year: c.year, week: game.week, round: game.round, conf: teams[0].conf, today: new Date() };
  const pack: Package = teams[0].level ?? (chosen !== "auto" ? chosen as Package : nfl ? pickStation({ seed: c.seed, year: c.year, game, slot: kickoffAt(seed, game.week, game.round).slot, awayConf: teams[1].conf, theme: pickThemeId(theme0) }) : pickNetwork({ seed: c.seed, year: c.year, week: game.week }));
  /** The sky over it: as it comes, or as it was picked. God Mode opens the same page from its own button. */
  const roof = !!teams[0].dome, sky = forecast(c, game).sky, over = game.sky && !roof ? game.sky : null, coming = forecast(c, { ...game, sky: undefined }).sky, god = !!c.god?.on;
  const putSky = (x: typeof game.sky) => { if (x) game.sky = x; else delete game.sky; gmUi("tab"); update(); redraw((n) => n + 1); };
  const putGod = () => {
    // The first time it marks the save for good, so it is asked once.
    if (!god && !c.god && !asked) { setAsked(true); gmUi("tab"); return; }
    setGodMode(c, !god); setAsked(false); gmUi(god ? "tab" : "confirm"); update(god ? "God Mode is off." : "God Mode is on."); redraw((n) => n + 1);
  };
  const closet = (i: 0 | 1) => {
    const t = teams[i], own = t.uniform ?? (nfl ? null : uniformOf(t)), hex = (n: Ink) => inkHex(n, t.colors), at = i ? "away" as const : "home" as const;
    const sets = nfl && !t.uniform ? setsOf(t.abbr).map((s, k) => ({ k, name: s.name, shell: s.shell[0], kit: s.home })) : own ? [{ k: 0, name: i ? "Road" : "Home", shell: own.shell[0], kit: i ? own.away : own.home }, ...closetOf(t).map((a, k) => ({ k: k + 2, name: a.name, shell: a.shell[0], kit: a.kit }))] : [];
    const picked = t.picksKit === false ? undefined : t.closet?.[at], worn = wearing[i].wear ?? (nfl && !t.uniform ? i : 0);
    const put = (k: number | undefined) => { t.closet = { ...t.closet, [at]: k }; if (k !== undefined) delete t.picksKit; gmUi("tab"); update(); redraw((n) => n + 1); };
    return { sets, picked, worn, hex, put };
  };
  const row = (id: Page, icon: ReactNode, name: string, value: string) => <button key={id} type="button" className="mu-row is-tile" data-page={id} onClick={() => { gmUi("tab"); setPage(id); }}>{icon}<span className="mu-two"><b>{name}</b><small>{value}</small></span><ChevronRight aria-hidden="true" /></button>;
  const pickRow = (on: boolean, name: string, about: string, go: () => void, more?: ReactNode, mark?: ReactNode, first = false) => <button key={name} type="button" role="radio" aria-checked={on} className="mu-row is-pick" {...(on || first ? { "data-nav-default": "" } : {})} onClick={go}>{mark}<span className="mu-two"><b>{name}</b><small>{about}</small></span>{more ?? (on && <Check aria-hidden="true" />)}</button>;
  const shown = closet(whose), touchdown: BugEvent = { kind: "touchdown", size: "takeover", side, title: "Touchdown", how: "38 yards", detail: "7 plays, 80 yards", scoreFrom: [10, 14] };

  const pages: Record<Page, () => ReactNode> = {
    main: () => <>
      <button type="button" className="mu-ready" data-nav-default onClick={start}><i aria-hidden="true" />Ready</button>
      <div className="mu-tiles">
        {row("network", <Radio aria-hidden="true" />, "Network", named)}
        {row("sides", part === "play" ? <Gamepad2 aria-hidden="true" /> : <Headset aria-hidden="true" />, "Sides", `${part === "play" ? "Play it" : "Coach it"}, ${saved.part === "both" ? "both sides" : `${saved.part} only`}`)}
        {row("jerseys", <Shirt aria-hidden="true" />, "Jerseys", shown.sets.find((s) => s.k === closet(side).worn)?.name ?? "Your club's choice")}
        {row("weather", <SkyIcon sky={roof ? "Dome" : over ?? "Dome"} />, "Weather", roof ? "Indoors" : over ? `${sky}, picked` : sky)}
        <label className="mu-row is-tile mu-diff" style={v({ "--at": saved.difficulty === "hard" ? 1 : 0 })}><Flame aria-hidden="true" /><span className="mu-two"><b>Difficulty</b><small>{saved.difficulty === "hard" ? "Hard, 1.7 times" : "Regular"}</small></span><i><i aria-hidden="true" /><input type="range" min={0} max={1} step={1} value={saved.difficulty === "hard" ? 1 : 0} aria-label="Difficulty" aria-valuetext={saved.difficulty === "hard" ? "Hard, 1.7 times harder" : "Regular"} onChange={(e) => { keep({ difficulty: e.target.value === "1" ? "hard" : "regular" }); gmUi("tab"); }} /></i></label>
        <button type="button" className="mu-row is-tile mu-talk mu-god" role="switch" aria-checked={god} data-asked={asked || undefined} onClick={putGod} onBlur={() => setAsked(false)}><Zap aria-hidden="true" /><span className="mu-two"><b>God Mode</b><small>{asked ? "Marks this save. Press again" : god ? "On" : "Off"}</small></span><i aria-hidden="true"><i /></i></button>
        <button type="button" className="mu-row is-tile" data-page="stars" aria-label={`To watch. Players to watch: ${best[side][0].last} against ${best[side ? 0 : 1][0].last}`} onClick={() => { gmUi("tab"); setPage("stars"); }}><Swords aria-hidden="true" /><span className="mu-two"><b>To watch</b><small>{best[side][0].last}, {best[side ? 0 : 1][0].last}</small></span><ChevronRight aria-hidden="true" /></button>
        <button type="button" className="mu-row is-tile" onClick={() => setSheets(true)}><Gamepad2 aria-hidden="true" /><span className="mu-two"><b>Controls</b><small>{pad ? (kind === "xbox" ? "Xbox ready" : "PS5 ready") : "Keys and pad"}</small></span><ChevronRight aria-hidden="true" /></button>
        {isAir(pack) && <button type="button" className="mu-row is-tile mu-talk" role="switch" aria-checked={saved.commentary} onClick={() => { const on = !saved.commentary; keep({ commentary: on }); gmUi("tab"); if (on) { warm(pack); say(pack, "open", 9); } else hushBooth(); }}><Mic aria-hidden="true" /><span className="mu-two"><b>Commentary</b><small>{saved.commentary ? "On" : "Off"}</small></span><i aria-hidden="true"><i /></i></button>}
      </div>
    </>,
    weather: () => <SkyPick value={over ?? undefined} seed={seed} week={game.week} roof={roof} forecast={coming} onPick={putSky} className="mu-row is-pick" />,
    network: () => <div className="mu-list" role="radiogroup" aria-label="Network">
      {pickRow(chosen === "auto", nfl ? "Whoever has the game" : "Surprise me", nfl ? "The station that would carry it" : "Another one every week", () => network("auto"))}
      {isAir(pack) && saved.commentary && <div className="mu-seg is-two" role="radiogroup" aria-label="Booth sound" style={v({ "--at": saved.booth === "voices" ? 1 : 0 })}><i aria-hidden="true" />{([["both", "With effects"], ["voices", "Voices first"]] as const).map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={saved.booth === k} onClick={() => { keep({ booth: k }); gmUi("tab"); }}>{t}</button>)}</div>}
      {ids.map((id) => { const x = id in STATIONS ? STATIONS[id as Station] : NETWORKS[id as NetworkId], on = chosen === id, t = look(id); return pickRow(on, x.name, x.about, () => network(id), on ? <em className="mu-again"><Play aria-hidden="true" />Press again to see it</em> : undefined, <i className="mu-dot" style={{ background: `linear-gradient(120deg, ${t.plate} 50%, ${t.trim} 50.500%)` }} aria-hidden="true" />); })}
    </div>,
    sides: () => <>
      <h3>How you play</h3>
      <div role="radiogroup" aria-label="Your part in this game">
        {pickRow(part === "coach", "Coach it", "You call the plays and your team runs them", () => { keep({ control: "coach" }); gmUi("tab"); }, undefined, <Headset aria-hidden="true" />)}
        {pickRow(part === "play", "Play it", pad ? `Your ${kind === "xbox" ? "Xbox" : "PS5"} controller is ready` : "Needs a PS5 or Xbox controller", () => { keep({ control: "play" }); gmUi("tab"); }, undefined, <span className="mu-pads"><PsMark size={20} /><XboxMark size={18} /></span>)}
      </div>
      <h3>Your side of the ball</h3>
      <div className="mu-seg" role="radiogroup" aria-label="Your side of the ball" style={v({ "--at": ["both", "offense", "defense"].indexOf(saved.part) })}><i aria-hidden="true" />{([["both", "Both"], ["offense", "Offense"], ["defense", "Defense"]] as const).map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={saved.part === k} onClick={() => { keep({ part: k }); gmUi("tab"); }}>{t}</button>)}</div>
      {saved.part !== "both" && <><h3>The rest of the game</h3><div className="mu-seg is-two" role="radiogroup" aria-label="The rest of the game" style={v({ "--at": saved.rest === "ahead" ? 0 : 1 })}><i aria-hidden="true" />{([["ahead", "Play it ahead"], ["watch", "Watch it"]] as const).map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={saved.rest === k} onClick={() => { keep({ rest: k }); gmUi("tab"); }}>{t}</button>)}</div></>}
    </>,
    jerseys: () => <>
      <div className="mu-seg is-two" role="radiogroup" aria-label="Whose jerseys" style={v({ "--at": whose === side ? 0 : 1 })}><i aria-hidden="true" />{([side, side ? 0 : 1] as Array<0 | 1>).map((i) => <button key={i} type="button" role="radio" aria-checked={whose === i} onClick={() => { setWhose(i); gmUi("tab"); }}>{teams[i].name}</button>)}</div>
      <div className="mu-kits" role="radiogroup" aria-label={`Jerseys of the ${teams[whose].name}`} key={whose}>
        <button type="button" role="radio" aria-checked={shown.picked === undefined} style={v({ "--i": 0 })} onClick={() => shown.put(undefined)}><span className="mu-auto"><TeamLogo team={teams[whose]} size={52} /></span><b>The club chooses</b></button>
        {shown.sets.map(({ k, name, shell, kit }, n) => <button key={k} type="button" role="radio" aria-checked={shown.picked === k} data-worn={shown.worn === k || undefined} style={v({ "--i": n + 1 })} onClick={() => shown.put(k)}><Jersey shell={shown.hex(shell)} body={shown.hex(kit.jersey[0])} trim={shown.hex(kit.jersey[1])} number={shown.hex(kit.number)} pants={shown.hex(kit.pants[0])} /><b>{name}</b></button>)}
      </div>
    </>,
    stars: () => <div className="mu-stars">{([side, side ? 0 : 1] as Array<0 | 1>).map((i) => <section key={i} style={teamVars(teams[i])}><h3>{teams[i].name}</h3><ul>{best[i].slice(0, 4).map((p, n) => { const a = takeover(p); return <li key={p.id} style={v({ "--i": n })}><img src={portraitUrl(p, teams[i].colors)} alt="" /><span className="mu-two"><b>{p.first} {p.last}</b><small>{p.pos} {p.num}{a ? `. ${a.name}: ${a.text}` : ""}</small></span><em>{ovr(p)}</em></li>; })}</ul></section>)}<button type="button" className="mu-row" data-nav-default onClick={back}><ArrowLeft aria-hidden="true" /><b>Back</b></button></div>,
  };
  const title: Record<Page, string> = { main: "", weather: "Weather", network: "Network", sides: "Sides", jerseys: "Jerseys", stars: "Players to watch" };
  const theme = show && look(show.id);
  return (
    <div className="mu" data-pack={pack} style={versusVars(VERSUS[pack])} ref={root} data-nav-scope data-side={side ? "left" : "right"} data-going={going || undefined} role="dialog" aria-modal="true" aria-label={`${teams[1].name} at ${teams[0].name}`}>
      <Place pack={pack} teams={teams} />
      {over && over !== "Clear" && <div className={`mu-sky is-${over.toLowerCase()}`} key={over} aria-hidden="true"><i /><i /></div>}
      <div className="mu-duel" ref={stage} data-ready={ready || undefined} aria-hidden="true" />
      {flat && <div className="mu-flat" aria-hidden="true">{([1, 0] as const).map((i) => <span key={i}><TeamLogo team={teams[i]} size={260} /><img src={portraitUrl(best[i][0], teams[i].colors)} alt="" /></span>)}</div>}
      <span className="mu-vs" aria-hidden="true">{nfl && <svg viewBox="690 155 590 730"><LeagueInline /></svg>}<b>at</b></span>
      {([1, 0] as const).map((i) => <div key={i} className={`mu-club${i ? "" : " is-r"}`} data-mine={i === side || undefined} style={teamVars(teams[i])}><p><em>{i ? "Away" : "Home"}</em>{teams[i].city}, {recordOf(c, teams[i].id)}</p><div><strong>{teams[i].name}</strong><span><small>Ovr</small><b><CountUp value={rate[i]} /></b></span></div><p className="mu-names">{best[i].slice(0, 3).map((p, k) => <span key={p.id} style={v({ "--i": k })}>{p.first[0]}. {p.last}</span>)}</p></div>)}
      <section className="mu-panel" aria-label="Before the game" inert={!!show}>
        <div className="mu-page" key={page} data-on={page} data-sub={page !== "main" || undefined}>
          {page !== "main" && <header><button type="button" onClick={back} aria-label="Back"><ArrowLeft aria-hidden="true" /></button><h2>{title[page]}</h2></header>}
          {pages[page]()}
        </div>
      </section>
      <footer className="mu-foot">{god && <button type="button" className="mu-godsky" onClick={() => { gmUi("tab"); setPage("weather"); }}><Zap aria-hidden="true" />God Mode<small>{roof ? "Indoors" : sky}</small></button>}<button type="button" onClick={back}><kbd>{pad ? (kind === "xbox" ? "B" : "○") : "Esc"}</kbd>{page === "main" ? "Leave" : "Back"}</button>{page === "network" && <span>One press chooses, a second one shows it</span>}</footer>
      {show && theme && (
        <button type="button" className="mu-show" autoFocus onClick={back} aria-label={`${(show.id in STATIONS ? STATIONS[show.id as Station] : NETWORKS[show.id as NetworkId]).name}, preview. Press to close`}>
          <span className="mu-screen"><span className="bp-shot gd" data-net={theme.net} data-preview="" key={show.n} style={{ ...themeVars(theme), "--h": teams[0].colors[0] } as CSSProperties}>
            <span className="bp-stands" /><span className="bp-turf"><i /></span><span className="bp-mid"><TeamLogo team={teams[0]} size={190} /></span>
            <Scorebug bug={bugState({ seen: { ...SEEN, poss: side } as Seen, teams, records: [recordOf(c, teams[0].id), recordOf(c, teams[1].id)], playClock: 18 })} teams={teams} colors={colors} theme={theme} cond={conditions("Clear", 5, game.week)} reduced={false} event={{ ...eventItem(touchdown), ms: 6200, id: show.n, queuedAt: 0 } as never} />
          </span></span>
        </button>
      )}
      {sheets && <ControlSheets onClose={() => setSheets(false)} />}
    </div>
  );
}
