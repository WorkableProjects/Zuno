/** Road to Glory, from the first locker to the last. One save, one man; nothing in here opens or changes a franchise. */
import { again } from "../../../../lib/again";
import { useMenuMusic } from "../../gmMenuMusic";
import { MenuSong } from "../../shell/MenuSong";
import { arrivalFilm, gameBallFilm } from "../../gmFilms";
import { headLook } from "../../gmCoachLook";
import { Cutscene } from "../../field3d/Cutscene";
import { reducedMotion } from "../../shell/motion";
import { dressedUp, kinOf } from "../../shell/people";
import { ArrowLeft, Music2, Trash2, Zap } from "lucide-react";
import { reportEvent, syncTrophies } from "../../../../lib/achievements";
import { clubsBeaten } from "../../gmTrophies";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import "@fontsource/caveat/600.css";
import "@fontsource/special-elite";
import "@fontsource/graduate";
import "@fontsource/patrick-hand";
import "@fontsource-variable/figtree";
import "@fontsource-variable/saira/wdth.css";
import type { GameState } from "../../gmEngine";
import { generateLeague } from "../../gmLeague";
import type { Career, ScheduledGame } from "../../gmTypes";
import { gmUi } from "../../gmUiSfx";
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from "../../broadcast/settings";
import { findPlayPad, setKeyPlay } from "../../control/playPad";
import { Ctx, type GmCtx } from "../../screens/ui";
import { userGame } from "../../gmCareer";
import { loadOwn, ownerOf } from "../../gmOwnVoice";
import { SafeScreen } from "../../../../components/ui/SafeScreen";
import { callsOf, CHAPTER_NAMES, CHECKS, endStars, finish, goOn, isBig, matchDay, mayPlay, myTeam, SHEET, starDay, togetherOf, type Life } from "../life";
import { dropLife, listLives, LIVES, loadLife, saveLife, type LifeInfo } from "../save";
import { setHashes } from "../../gmBall";
import { headline, tales } from "../tales";
import { eraOf, Leaf, Press, RoadCtx, type Page, type Road } from "./bits";
import { Create } from "./Create";
import { Bridge, LookPage } from "./Extras";
import { CoachPage } from "./Coach";
import { OutPage } from "./Out";
import { holdRules } from "../god";
import { Locker } from "./Locker";
import { AheadPage, MoneyPage, PeoplePage, PhonePage, SeasonPage, StockPage, WeekPage, YouPage } from "./Pages";
import { After, Drafted, Finish, Signing, Stops, Summer, Transfer, YearEnd } from "./Steps";
import "./road.css";

const GameDay = lazy(() => again(() => import("../../screens/GameDay")).then((m) => ({ default: m.GameDay })));
const GodPage = lazy(() => import("./God").then((m) => ({ default: m.GodPage }))), GodAsk = lazy(() => import("./God").then((m) => ({ default: m.GodAsk })));
const nflLeague = async (seed: number) => { const m = await import("../../nfl/league"); return m.nflLeague(await m.loadNfl(), seed); };
const PAGES: Record<Page, () => React.ReactNode> = { week: () => <WeekPage />, phone: () => <PhonePage />, you: () => <YouPage />, people: () => <PeoplePage />, money: () => <MoneyPage />, stock: () => <StockPage />, season: () => <SeasonPage />, ahead: () => <AheadPage />, look: () => <LookPage />, coach: () => <CoachPage />, out: () => <OutPage />, god: () => <Suspense fallback={null}><GodPage /></Suspense> };

export default function RoadPlay({ onExit }: { onExit: () => void }) {
  const [life, setLife] = useState<{ l: Life; slot: number } | null>(null), [list, setList] = useState<Array<LifeInfo | null> | null>(null), [making, setMaking] = useState<number | null>(null), [drop, setDrop] = useState<number | null>(null), [msg, setMsg] = useState("");
  const refresh = useCallback(() => { void listLives().then(setList); }, []);
  useEffect(() => { if (!life) refresh(); }, [life, refresh]);
  if (life) return <Living key={life.slot + life.l.seed} l={life.l} slot={life.slot} onOut={() => setLife(null)} />;
  if (making !== null) return <div className="rd" data-era="hs"><Create league={() => nflLeague(7)} onBack={() => setMaking(null)} onMade={(l) => { void saveLife(making, l); setMaking(null); setLife({ l, slot: making }); }} /></div>;
  return (
    <div className="rd" data-era="hs">
      <Leaf title="Road to Glory" wide aside={<Press quiet onClick={onExit}><ArrowLeft size={20} aria-hidden="true" />Gridiron GM</Press>}>
        <p className="rd-lead">One quarterback, from the last year of high school to the Hall of Fame. You are not the coach. You are the one with the ball.</p>
        <ul className="rd-lives" aria-busy={!list}>{LIVES.map((slot, i) => { const x = list?.[i]; return (
          <li key={slot} style={x ? ({ "--a": x.colors[0], "--b": x.colors[1] } as React.CSSProperties) : undefined} data-full={!!x || undefined}>
            {x ? <><b>{x.name}</b><i>{x.num}</i><small>{x.where}. {CHAPTER_NAMES[x.chapter]}, age {x.age}</small>
              {drop === slot ? <div className="rd-row"><Press bad autoFocus onClick={() => { void dropLife(slot).then(() => { setDrop(null); refresh(); }); }}>Yes, clear it out</Press><Press quiet onClick={() => setDrop(null)}>Keep it</Press></div>
                : <div className="rd-row"><Press big onClick={() => { void loadLife(slot).then((l) => { if (l) setLife({ l, slot }); else setMsg("This life could not be read."); }); }}>Open the locker</Press><Press quiet onClick={() => setDrop(slot)} aria-label={`Clear out the locker of ${x.name}`}><Trash2 size={19} aria-hidden="true" /></Press></div>}</>
              : <><b>Empty locker</b><small>Nobody has used this one since the last man graduated.</small><div className="rd-row"><Press big disabled={!list} onClick={() => setMaking(slot)}>Move in</Press></div></>}
          </li>); })}</ul>
        {msg && <p role="alert">{msg}</p>}
      </Leaf>
    </div>
  );
}

function Living({ l, slot, onOut }: { l: Life; slot: number; onOut: () => void }) {
  const [, draw] = useState(0), [page, setPage] = useState<Page | null>(null), [live, setLive] = useState<{ game: ScheduledGame; side: 0 | 1; watch: boolean; stars?: Career } | null>(null), [toast, setToast] = useState(""), [ready, setReady] = useState(false), era = eraOf(l), t = myTeam(l), said = useRef(0);
  const [tuning, setTuning] = useState(false), [asking, setAsking] = useState(false);
  const touch = useCallback((say?: string) => {
    holdRules(l);
    draw((n) => n + 1);
    void saveLife(slot, l).then((ok) => { if (!ok) setToast("This could not be saved on this device."); });
    if (say) { setToast(say); const id = ++said.current; window.setTimeout(() => id === said.current && setToast(""), 3600); }
  }, [l, slot]);
  const go = useCallback((p: Page | null) => { setPage(p); if (p === "phone") window.setTimeout(() => { let any = false; for (const m of l.phone) if (!m.read) any = m.read = true; if (any) touch(); }, 1500); }, [l, touch]);
  const play: Road["play"] = (how) => {
    if (how === "star") {
      const had = findPlayPad() !== null, { c, game } = starDay(l);
      saveSettings({ ...DEFAULT_SETTINGS, ...loadSettings(), control: "play" });
      if (!had) setKeyPlay(true);
      setLive({ game, side: 0, watch: false, stars: c });
      return;
    }
    const g = userGame(l.world!);
    setPage(null);
    if (!g) { goOn(l); touch(); return; }
    if (how === "play" || how === "watch") { setReady(true); return; }
    finish(l, null);
    touch();
  };
  /** The walk in comes before a game he plays himself, once for each game; after it, or at once, the game. */
  const [walk, setWalk] = useState<{ watch: boolean } | null>(null), [ball, setBall] = useState(false), walked = useRef("");
  const start = (watch: boolean) => { const key = `${l.year}:${l.week}`; if (watch || reducedMotion() || loadSettings().level === "off" || walked.current === key) { kick(watch); return; } walked.current = key; setReady(false); setWalk({ watch }); };
  const cast = useMemo(() => { const p = l.world!.players[l.man], mates = (["WR", "RB", "TE"] as const).map((s) => l.world!.players[t.depth[s]?.[0] ?? -1]).filter(Boolean); return { man: dressedUp(p), one: kinOf(mates[0] ?? p, 1), two: kinOf(mates[1] ?? p, 2), three: kinOf(mates[2] ?? p, 1), coach: { look: { ...headLook(l.world!, t), headset: false, card: false, whistle: false } } } as never; }, [l.week, l.chapter]); // eslint-disable-line react-hooks/exhaustive-deps
  const kick = (watch: boolean) => {
    const g = userGame(l.world!)!, had = findPlayPad() !== null;
    setReady(false);
    ownerOf(l.man);
    void loadOwn();
    saveSettings({ ...DEFAULT_SETTINGS, ...loadSettings(), control: watch ? "coach" : "play" });
    if (!watch && !had) setKeyPlay(true);
    setLive({ game: g, side: g.home === l.world!.userTeam ? 0 : 1, watch });
  };
  const stars = live?.stars, done = useCallback((s: GameState) => { if (stars) endStars(l, s); else { finish(l, s); if (l.last?.played && l.last.grade.won && l.last.grade.grade >= 80 && loadSettings().level !== "off") setBall(true); } setLive(null); touch(); }, [l, touch, stars]);
  const day = useMemo(() => (live ? live.stars ?? matchDay(l) : null), [live, l]), lock = useMemo(() => (live ? { player: l.man, checks: callsOf(l) !== "coach", calls: !live.watch && !l.leaves && callsOf(l) === "sheet", tales: tales(l), hero: headline(l), film: l.did.includes("film"), only: !live.watch && !l.every } : undefined), [live, l]);
  // The marks on the field, and where the ball is spotted, belong to the level it is played at.
  setHashes(live ? t.level ?? "pro" : "pro");
  useEffect(() => () => setHashes(), []);
  const ctx = useMemo<GmCtx>(() => ({ c: day ?? l.world!, update: (m) => touch(m), openPlayer: () => undefined, go: () => undefined }), [day, l, l.world, page, l.week, touch]); // eslint-disable-line react-hooks/exhaustive-deps
  const road: Road = { l, touch, go, play, era }, may = mayPlay(l);
  // In the NFL every club he beats is a trophy. What this season already had when the life was opened joins quietly.
  const beaten = l.chapter === "pro" && !l.god && l.world ? clubsBeaten(l.world).join() : "", looked = useRef(false);
  useEffect(() => {
    const ids = beaten ? beaten.split(",") : [];
    if (looked.current) ids.forEach((id) => reportEvent("gridiron", id)); else syncTrophies(ids);
    looked.current = true;
  }, [beaten]);
  useMenuMusic(!live);
  useEffect(() => { if (l.step === "after") gmUi(l.last?.grade.won ? "award" : "back"); }, [l.step, l.last]);
  return (
    <Ctx.Provider value={ctx}><RoadCtx.Provider value={road}>
      {live ? <Suspense fallback={null}><SafeScreen what="The game" back="Back to your life" onBack={() => setLive(null)}><GameDay key={live.game.id} game={live.game} userSide={live.side} onDone={done} lock={lock} /></SafeScreen></Suspense> : (
        <div className="rd" data-era={era} data-rich={Math.round(l.chapter === "college" ? l.stars[l.college?.id ?? 0] ?? 3 : 3)} style={{ "--a": t.colors[0], "--b": t.colors[1] } as React.CSSProperties}>
          {l.step === "week" ? <Locker /> : <div className="rd-room" aria-hidden="true"><div className="rd-light" /></div>}
          {l.step === "week" && !page && <button type="button" className="rd-leave" onClick={onOut}><ArrowLeft size={18} aria-hidden="true" />Leave</button>}
          {l.step === "week" && !page && <button type="button" className="rd-leave is-god" data-on={l.god?.on || undefined} onClick={() => (l.god?.on ? go("god") : setAsking(true))}><Zap size={18} aria-hidden="true" />God Mode</button>}
          {l.step === "week" && !page && <button type="button" className="rd-leave is-music" onClick={() => setTuning(true)}><Music2 size={18} aria-hidden="true" />Music</button>}
          {tuning && <Leaf title="Menu music" onClose={() => setTuning(false)}><MenuSong /></Leaf>}
          {asking && <Suspense fallback={null}><GodAsk onDone={() => setAsking(false)} /></Suspense>}
          {l.step === "after" && <After />}
          {l.step === "signing" && <Signing />}
          {l.step === "transfer" && <Transfer />}
          {l.step === "stop" && <Stops key={l.stops.length} />}
          {l.step === "drafted" && <Drafted league={async () => (l.nfl ? nflLeague(7) : generateLeague(7))} />}
          {l.step === "summer" && <Summer />}
          {l.step === "yearend" && <YearEnd key={l.year} />}
          {l.step === "done" && <Finish onExit={onOut} />}
          {l.step === "week" && page && PAGES[page]()}
          {l.bridge && <Bridge />}
          {walk && <Cutscene film={arrivalFilm({ seed: l.seed + l.year * 40 + l.week, big: isBig(l), away: userGame(l.world!)?.away === l.world!.userTeam })} team={t as never} cast={cast} num={l.world!.players[l.man].num} name={l.world!.players[l.man].last} title="" onDone={() => { const { watch } = walk; setWalk(null); kick(watch); }} />}
          {ball && <Cutscene film={gameBallFilm({ seed: l.seed + l.year * 40 + l.week, big: (l.last?.grade.grade ?? 0) >= 92 })} team={t as never} cast={cast} num={l.world!.players[l.man].num} name={l.world!.players[l.man].last} title="" onDone={() => setBall(false)} />}
          {ready && <Leaf title={may.ok ? "The tunnel" : "The sideline"} onClose={() => setReady(false)}>
            <p className="rd-lead">{may.ok ? callsOf(l) === "sheet" && !l.leaves ? "The call sheet is yours. You call every play of your offense and you run it. Your coach keeps the defense and the kicking." : "Your coach calls the plays, and he calls them the way every coach does. You run them. The other ten do their jobs." : `${may.why} You can watch it, or let it run.`}</p>
            {may.ok && <p>{callsOf(l) === "coach" ? `Change the play at the line once he trusts you: ${CHECKS}, and you are at ${Math.floor(l.trust)}.` : callsOf(l) === "sheet" ? "You can still change the play at the line." : `He trusts you to change the play at the line. The whole call sheet is yours at trust ${SHEET.trust} and ${SHEET.games} games for him: you are at ${Math.floor(l.trust)}, with ${togetherOf(l)}.`} Tap a receiver for a lob, hold for a bullet. No controller? W A S D moves, Space snaps, I J K L and U throw, Shift runs.</p>}
            {may.ok && <fieldset className="rd-plays"><legend>What you see</legend>{([[false, "Only your plays", "Your offense. Defense and kicks are played ahead"], [true, "Every play", "You watch the defense and the kicks too"]] as const).map(([v, b, small]) => <button key={b} type="button" role="radio" aria-checked={!!l.every === v} onClick={() => { l.every = v; touch(); }}><b>{b}</b><small>{small}</small></button>)}</fieldset>}
            {may.ok && callsOf(l) === "sheet" && <fieldset className="rd-plays"><legend>Who calls the offense</legend>{([[false, "You", "The whole playbook, every down"], [true, "Your coach", "He sends it in, you can change it at the line"]] as const).map(([v, b, small]) => <button key={b} type="button" role="radio" aria-checked={!!l.leaves === v} onClick={() => { l.leaves = v; touch(); }}><b>{b}</b><small>{small}</small></button>)}</fieldset>}
            <div className="rd-row is-end"><Press quiet onClick={() => { setReady(false); finish(l, null); touch(); }}>Let it run</Press><Press quiet={may.ok} big={!may.ok} onClick={() => start(true)}>Watch</Press>{may.ok && <Press big autoFocus onClick={() => start(false)}>Play</Press>}</div>
          </Leaf>}
          {toast && <p className="rd-toast" role="status">{toast}</p>}
        </div>
      )}
    </RoadCtx.Provider></Ctx.Provider>
  );
}
