import "./workshop.css";
/** Title screen with the three save slots, career import, and taking a new job. */
import { useShop } from "../gmShop";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, Plus, Trash2, Upload } from "lucide-react";
import type { GridironFile } from "../../../game-files/schema/gridiron";
import { newCareer } from "../gmCareer";
import { CONF_NAMES, DEFAULT_TEAMS, DIV_NAMES, generateLeague, starters, teamRating, type TeamSeed } from "../gmLeague";
import { fullName, ovr } from "../gmPlayers";
import { deleteCareer, importCareerText, loadCareerResult, migrateCareer, readIndex, rebuildIndex, saveCareerResult, SLOTS, type SavedCareer, type SlotInfo } from "../gmSave";
import type { Career, Player, Team } from "../gmTypes";
import { gmUi } from "../gmUiSfx";
import { Backdrop } from "./Backdrop";
import { EASE, MS, play } from "./motion";
import { Ask, Btn, Choice, CountUp, Mark, Rating, useDeal } from "./parts";
import { portraitUrl } from "./portrait";
import { ordinal } from "./selectors";
import { teamVars } from "./theme";
import { speak } from "../gmWords";
import { loadNfl, nflLeague, type NflData } from "../nfl/league";
import { NFL_CLUBS } from "../nfl/clubs";
import { AutoSetup } from "./AutoScreen";
import { DEFAULT_JOBS, setAuto, type AutoJobs } from "../gmAuto";
import { RulesEditor } from "./RulesScreen";
import { validateRules, type GameRules } from "../gmRules";
import { uiSize } from "./size";
import { firstJobs, openingFor, openProLadder, startLow } from "../ladder/jobs";
import { teamInfo } from "../ladder/sides";
import { holdPros, rulesAt } from "../ladder/world";
import type { Level } from "../gmWords";
import "./ladder.css";

const HOUSE: Pick<Team, "colors" | "name" | "city" | "abbr"> = { colors: ["#1f5a33", "#FAD63C"], name: "Gridiron", city: "", abbr: "GM" };

export function Saves({ file, onRoad, onExit, onLoad, onShop }: { onShop: (bench: "plays" | "gear") => void;  file: GridironFile; onExit: () => void; onRoad: () => void; onLoad: (c: Career, fresh?: boolean) => void }) {
  const shop = useShop();
  const [index, setIndex] = useState<SlotInfo[]>(() => readIndex());
  const [creating, setCreating] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);
  const [confirm, setConfirm] = useState<{ kind: "delete" | "new" | "import"; slot: number } | null>(null);
  const [busySlot, setBusySlot] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [picked, setPicked] = useState<{ ok: true; career: SavedCareer; notes: string[] } | { ok: false; error: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  const root = useDeal(creating === null ? "slots" : "new", 90);

  useEffect(() => { if (msg?.bad || (picked && !picked.ok)) gmUi("blocked"); }, [msg, picked]);
  const pickFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const r = importCareerText(await f.text());
      setPicked(r.ok ? { ok: true, career: r.career, notes: r.warnings } : { ok: false, error: r.errors.join(" ") });
    } catch {
      setPicked({ ok: false, error: "That file could not be read." });
    }
    if (fileRef.current) fileRef.current.value = "";
  };
  const imported = useMemo(() => {
    if (picked) return picked;
    if (!file.content.career) return null;
    const m = migrateCareer(file.content.career);
    return m.ok ? m : { ok: false as const, error: m.error };
  }, [file, picked]);

  const refresh = useCallback(async () => { setIndex(await rebuildIndex()); setLoaded(true); }, []);
  useEffect(() => { void refresh(); }, [refresh, creating]);
  useEffect(() => { if (creating === null) head.current?.focus({ preventScroll: true }); }, [creating]);
  useLayoutEffect(() => { if (creating === null) play(head.current, { opacity: 0, transform: "translateY(40px) scaleY(1.4)" }, { opacity: 1, transform: "none" }, { ms: 520, ease: EASE.slam }); }, [creating]);

  const open = async (slot: number) => {
    if (busySlot !== null) return;
    setBusySlot(slot);
    const r = await loadCareerResult(slot);
    setBusySlot(null);
    if (r.status === "ok") onLoad(r.career);
    else if (r.status === "empty") setMsg({ text: `Slot ${slot} is empty.`, bad: true });
    else setMsg({ text: `Slot ${slot} couldn't be read: ${r.reason} You can delete it to start over.`, bad: true });
    if (r.status !== "ok") void refresh();
  };
  const doImport = async (slot: number) => {
    if (!imported || !imported.ok || busySlot !== null) return;
    setBusySlot(slot);
    setConfirm(null);
    const c: SavedCareer = { ...imported.career, slot };
    const r = await saveCareerResult(c);
    setBusySlot(null);
    if (r.ok) onLoad(c);
    else setMsg({ text: r.error ?? "Couldn't save the imported career.", bad: true });
  };
  const doDelete = async (slot: number) => {
    setConfirm(null);
    const ok = await deleteCareer(slot);
    setMsg(ok ? { text: `Slot ${slot} deleted.`, bad: false } : { text: `Slot ${slot} couldn't be fully deleted.`, bad: true });
    await refresh();
  };

  if (creating !== null) return (
    <NewCareer slot={creating} teams={file.content.league?.teams ?? DEFAULT_TEAMS} onBack={() => setCreating(null)}
      onStart={async (c) => {
        const r = await saveCareerResult(c);
        if (r.ok) onLoad(c, true);
        return r.ok ? null : { error: r.error ?? "Couldn't save.", proceed: () => onLoad(c, true) };
      }} />
  );

  const taken = (s: number) => index.some((x) => x.slot === s);
  return (
    <div className="gx gx-front" data-size={uiSize()} style={teamVars(HOUSE)}>
      <Backdrop spot="midfield" team={HOUSE} />
      <div className="gx-front-in" ref={root}>
        <header>
          <Btn look="quiet" onClick={onExit}><ArrowLeft size={18} aria-hidden="true" />Back to Zuno</Btn>
          <h1 ref={head} tabIndex={-1} data-screen-title className="gx-logo">Gridiron GM</h1>
          <p>Coach a high school, a college, or a club in the Zuno league or the NFL. Build a roster, call the plays and win it all.{file.content.league ? " This file brings its own league." : ""}</p>
        </header>
        {imported && (
          <section className="gx-slab gx-import" aria-labelledby="gx-imp-t">
            <h2 id="gx-imp-t">Imported career</h2>
            {imported.ok ? (
              <>
                <p><b>{imported.career.coachName}</b>, {imported.career.teams[imported.career.userTeam].city} {imported.career.teams[imported.career.userTeam].name}, {imported.career.year}{imported.career.phase === "regular" ? `, week ${imported.career.week}` : ""}{(imported.career.customPlays?.length ?? 0) > 0 ? `, ${imported.career.customPlays!.length} custom ${imported.career.customPlays!.length === 1 ? "play" : "plays"}` : ""}</p>
                {imported.notes.map((x) => <p key={x} className="gx-dim">{x}</p>)}
                <p className="gx-dim">Pick a slot for it. Nothing is overwritten until you confirm.</p>
                <div className="gx-row">{SLOTS.map((s) => <Btn key={s} disabled={busySlot !== null} onClick={() => (taken(s) ? setConfirm({ kind: "import", slot: s }) : void doImport(s))}>Load into slot {s}</Btn>)}</div>
              </>
            ) : <p className="gx-verdict is-bad" role="alert">This career can't be opened: {imported.error}</p>}
          </section>
        )}
        <button type="button" className="gx-road" data-deal onClick={onRoad}>
          <span aria-hidden="true" className="gx-road-door"><i /><i /><i /></span>
          <span><b>Road to Glory</b><small>Be the quarterback. High school, college, the draft and the pros, one life long.</small></span>
          <em>Open your locker</em>
        </button>
        <div className="gx-shop" data-deal>
          <button type="button" onClick={() => onShop("plays")}><svg viewBox="0 0 120 72" aria-hidden="true"><path d="M8 60h104" /><circle cx="30" cy="60" r="5" /><circle cx="60" cy="60" r="5" /><circle cx="90" cy="60" r="5" /><path d="M30 54V30l22-16m0 0-10 1m10-1-3 9M90 54V38H70m0 0 8-6m-8 6 8 6" /><path d="m56 26 8 8m0-8-8 8M96 14l8 8m0-8-8 8" /></svg><span><b>Draw up a play</b><small>{shop.plays.length ? `${shop.plays.length} of yours. ` : ""}In every franchise and every Road to Glory.</small></span></button>
          <button type="button" onClick={() => onShop("gear")}><svg viewBox="0 0 120 72" aria-hidden="true"><path d="M36 12c-15 0-24 11-24 25 0 8 2 14 5 18h17l3-9h19V36c0-14-8-24-20-24z" /><path d="M56 38h12v14H44M56 45h12" /><path d="M84 60V38l-4-12 5-2 4 9V14h5v17-19h5v19-15h5v18l5-7 4 3-7 16v14z" /></svg><span><b>Make gear</b><small>{shop.pieces.length + shop.outfits.length ? `${shop.pieces.length + shop.outfits.length} of yours. ` : ""}Build facemasks, visors, gloves, cleats and more, for any player in any mode.</small></span></button>
        </div>
        <h2 className="gx-road-or">Coach a franchise</h2>
        <ol className="gx-saveslots" aria-busy={!loaded}>
          {SLOTS.map((s) => {
            const info = index.find((x) => x.slot === s);
            const ask = confirm?.slot === s ? confirm : null;
            const seed = info && !info.corrupt ? [...DEFAULT_TEAMS, ...NFL_CLUBS].find((t) => info.team === `${t.city} ${t.name}`) : undefined;
            return (
              <li key={s} data-deal className={info ? (info.corrupt ? "is-bad" : "is-full") : "is-empty"} style={info && !info.corrupt ? teamVars({ colors: info.colors as [string, string] }) : undefined}>
                <span className="gx-slot-n" aria-hidden="true">{s}</span>
                {info && !info.corrupt && info.logo && <span className="gx-slot-mark" aria-hidden="true"><Mark team={{ name: seed?.name ?? info.team, abbr: info.abbr ?? "", colors: info.colors as [string, string], logo: info.logo }} size={190} /></span>}
                {info?.corrupt ? <><h2>Unreadable save</h2><p>{info.label}</p></>
                  : info ? <><h2><span>{seed ? seed.city : "Slot " + s}</span>{seed ? seed.name : info.team}</h2>{info.god && <p className="gx-god-mark">God Mode</p>}<p>Coach {info.coach}<br />{info.label}</p><p className="gx-dim">Saved {info.updatedAt ? new Date(info.updatedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "at an unknown time"}</p></>
                  : <><h2>Empty slot</h2><p>{loaded ? "Start a career here, at a school or in the pros." : "Checking this slot."}</p></>}
                {ask ? (
                  <Ask label={`Confirm for slot ${s}`} bad yes={ask.kind === "delete" ? "Delete" : "Replace"} onNo={() => setConfirm(null)} onYes={() => (ask.kind === "delete" ? void doDelete(s) : ask.kind === "import" ? void doImport(s) : (setConfirm(null), setCreating(s)))}>
                    <p>{ask.kind === "delete" ? `Delete slot ${s}? This can't be undone. Export it first if you want a copy.` : ask.kind === "new" ? `Start a new career in slot ${s}? The one here is replaced once the new one is saved.` : `Replace the career in slot ${s} with the imported one?`}</p>
                  </Ask>
                ) : (
                  <div className="gx-row">
                    {info && !info.corrupt && <Btn look="main" busy={busySlot === s} disabled={busySlot !== null} onClick={() => void open(s)}>{busySlot === s ? "Opening" : "Continue"}</Btn>}
                    <Btn look={info ? "quiet" : "main"} disabled={busySlot !== null} onClick={() => (info && !info.corrupt ? setConfirm({ kind: "new", slot: s }) : setCreating(s))}><Plus size={16} aria-hidden="true" />New career{info ? " here" : ""}</Btn>
                    {info && <Btn look="quiet" disabled={busySlot !== null} aria-label={`Delete slot ${s}`} onClick={() => setConfirm({ kind: "delete", slot: s })}><Trash2 size={16} aria-hidden="true" />Delete</Btn>}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        {msg && <p className={`gx-verdict is-${msg.bad ? "bad" : "good"}`} role={msg.bad ? "alert" : "status"}>{msg.text}</p>}
        <footer>
          <input ref={fileRef} type="file" accept=".json,application/json" hidden aria-label="Import career file" onChange={(e) => void pickFile(e.target.files?.[0])} />
          <Btn onClick={() => fileRef.current?.click()}><Upload size={16} aria-hidden="true" />Import career file</Btn>
          <p className="gx-dim">Careers save by themselves after every week and every game. A slot lives in this browser. To move one, export it from the options inside a career.</p>
        </footer>
      </div>
    </div>
  );
}

/** The first question of a new career: which league. */
export function PickLeague({ teams, own, state, onBack, onPick }: { teams: TeamSeed[]; own: boolean; state: "wait" | "failed" | null; onBack: () => void; onPick: (m: "zuno" | "nfl") => void }) {
  const head = useRef<HTMLHeadingElement>(null);
  const root = useDeal("league", 90);
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, []);
  const lists = useMemo(() => {
    const zuno = generateLeague(1, teams).teams;
    return { zuno, nfl: NFL_CLUBS.map((t, i) => ({ ...zuno[i], ...t, nfl: true, logo: { ...zuno[i].logo, image: { data: `nfl/${t.abbr}.webp` } } })) };
  }, [teams]);
  const marks = (kind: "zuno" | "nfl") => <span className="gx-league-marks" aria-hidden="true">{[13, 2, 17, 24, 6, 29, 9, 20].map((i) => <Mark key={i} team={lists[kind][i]} size={64} />)}</span>;
  return (
    <div className="gx gx-front" data-size={uiSize()} style={teamVars(HOUSE)}>
      <Backdrop spot="tunnel" team={HOUSE} />
      <div className="gx-front-in" ref={root}>
        <header>
          <Btn look="quiet" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" />Save slots</Btn>
          <h1 ref={head} tabIndex={-1} data-screen-title className="gx-logo">Choose your league</h1>
        </header>
        <div className="gx-leagues">
          <button type="button" data-deal disabled={state === "wait"} onClick={() => onPick("zuno")}>
            {marks("zuno")}
            <span><b>{own ? "Zuno league" : "This file's league"}</b>32 original teams with invented players. Every career starts with new ones.</span>
          </button>
          <button type="button" data-deal disabled={state === "wait"} onClick={() => onPick("nfl")}>
            {marks("nfl")}
            <span><b>NFL</b>{state === "wait" ? "Loading the rosters." : "32 real clubs with their players, uniforms, stadiums and coaches."}</span>
          </button>
        </div>
        <p className={state === "failed" ? "gx-verdict is-bad" : "gx-dim"} role="status">{state === "failed" ? "The NFL rosters could not be loaded. Check your connection and pick NFL again." : state === "wait" ? "Loading the NFL." : "A career stays in the league it starts in. The other save slots can use a different one."}</p>
      </div>
    </div>
  );
}

function NewCareer({ slot, teams, onBack, onStart }: { slot: number; teams: TeamSeed[]; onBack: () => void; onStart: (c: Career) => Promise<{ error: string; proceed: () => void } | null> }) {
  const [seed] = useState(() => Math.floor(Math.random() * 1e9));
  const [name, setName] = useState("");
  const [id, setId] = useState(0);
  const [rules, setRules] = useState<GameRules>(() => validateRules());
  const [jobs, setJobs] = useState<AutoJobs>(DEFAULT_JOBS);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [failure, setFailure] = useState<{ error: string; proceed: () => void } | null>(null);
  const timer = useRef<number | null>(null), cancelled = useRef(false), built = useRef<Career | null>(null);
  /** Nothing until he has said which league: that question has a screen to itself. */
  const [mode, setMode] = useState<"zuno" | "nfl" | null>(null);
  const [nfl, setNfl] = useState<NflData | "wait" | "failed" | null>(null);
  const own = teams === DEFAULT_TEAMS;
  const real = mode === "nfl" && nfl && typeof nfl === "object" ? nfl : null;
  const league = useMemo(() => (real ? nflLeague(real, seed) : generateLeague(seed, teams)), [seed, teams, real]);
  /** Where he begins. A school career leads to the pro league that was picked. */
  const [level, setLevel] = useState<Level>("pro"), school = level !== "pro";
  const opening = useMemo(() => (level === "pro" ? null : (real && holdPros(real), openingFor({ seed, slot, coachName: "", pro: real ? "nfl" : "zuno", clubs: teams, level }))), [level, seed, slot, teams, real]);
  const jobsOpen = useMemo(() => (opening && level !== "pro" ? firstJobs(opening.ladder!, level) : []), [opening, level]), [desk, setDesk] = useState(0), at = jobsOpen[Math.min(desk, jobsOpen.length - 1)];
  speak(real ? "nfl" : undefined);
  const pickLeague = (m: "zuno" | "nfl") => {
    if (starting) return;
    built.current = null; setFailure(null); setMode(m); setId(0);
    if (m === "nfl" && (nfl === null || nfl === "failed")) { setNfl("wait"); loadNfl().then(setNfl, () => { setNfl("failed"); setMode(null); }); }
  };
  const ratings = useMemo(() => league.teams.map((t) => teamRating(t, league.players)), [league]);
  const ranks = useMemo(() => league.teams.map((t) => 1 + ratings.filter((r) => r.ovr > ratings[t.id].ovr).length), [league, ratings]);
  const head = useRef<HTMLHeadingElement>(null), hero = useRef<HTMLDivElement>(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, [mode, real]);
  useEffect(() => { return () => { cancelled.current = true; if (timer.current !== null) window.clearTimeout(timer.current); }; }, []);
  useLayoutEffect(() => {
    play(hero.current?.querySelector(".gx-mark"), { opacity: 0, transform: "translateX(-30%) rotate(-12deg)" }, { opacity: 1, transform: "none" }, { ms: 480, ease: EASE.slam });
    play(hero.current?.querySelector("h2"), { opacity: 0, transform: "translateY(40%)" }, { opacity: 1, transform: "none" }, { ms: MS.move, delay: 60 });
  }, [id]);

  const start = () => {
    if (starting) return;
    cancelled.current = false;
    setStarting(true);
    setFailure(null);
    timer.current = window.setTimeout(async () => {
      try {
        if (!built.current && school) built.current = startLow({ seed, slot, coachName: name.trim() || "Coach", pro: real ? "nfl" : "zuno", clubs: teams, level, rules: rulesAt(level, rules, "pro"), team: at });
        if (!built.current) { built.current = newCareer({ seed, teamId: id, coachName: name.trim() || "Coach", slot, teams, rules, ...(real ? { league: nflLeague(real, seed) } : {}) }); if (real) holdPros(real); openProLadder(built.current, real ? "nfl" : "zuno", teams); }
        setAuto(built.current, jobs);
        if (cancelled.current) return;
        const f = await onStart(built.current);
        if (cancelled.current) return;
        if (f) setFailure(f);
      } catch { setFailure({ error: "Couldn't build the league. Try again.", proceed: () => undefined }); }
      setStarting(false);
    }, 20);
  };
  const cancel = () => { cancelled.current = true; if (timer.current !== null) window.clearTimeout(timer.current); built.current = null; setStarting(false); };
  const choose = (n: number) => { if (starting) return; built.current = null; setFailure(null); setId(n); };
  const changeRules = (next: GameRules) => { built.current = null; setRules(next); };

  const t = league.teams[id], r = ratings[id], ground = opening && level !== "pro" && at !== undefined ? { ...t, ...teamInfo(opening.ladder!, level, at) } as Team : t;
  const stars: Player[] = useMemo(() => [...starters(t, "QB", league.players), ...Object.values(league.players).filter((p) => p.teamId === id && !["QB", "K", "P", "LS"].includes(p.pos)).sort((a, b) => ovr(b) - ovr(a)).slice(0, 2)], [t, id, league]);
  const task = ranks[id] <= 6 ? "Built to win now" : ranks[id] <= 14 ? "A playoff team" : ranks[id] <= 24 ? "Somewhere in the middle" : "A rebuild";
  if (mode === null || (mode === "nfl" && !real)) return <PickLeague teams={teams} own={own} state={nfl === "wait" ? "wait" : nfl === "failed" ? "failed" : null} onBack={onBack} onPick={pickLeague} />;
  return (
    <div className="gx gx-front is-new" data-size={uiSize()} style={teamVars(ground)}>
      <Backdrop spot="tunnel" team={ground} />
      <div className="gx-new">
        <header><Btn look="quiet" onClick={onBack} disabled={starting}><ArrowLeft size={18} aria-hidden="true" />Save slots</Btn><h1 ref={head} tabIndex={-1} data-screen-title>Take a job</h1>{<Choice label="League" value={mode ?? "zuno"} options={[["zuno", own ? "Zuno league" : "File league"], ["nfl", "NFL"]]} onChange={pickLeague} />}<Choice label="Where you begin" value={level} options={[["hs", "High school"], ["college", "College"], ["pro", "The pros"]]} onChange={(v) => { if (starting) return; built.current = null; setFailure(null); setLevel(v); setDesk(0); }} /><span className="gx-dim" role="status">{nfl === "wait" ? "Loading the NFL." : nfl === "failed" ? "The NFL rosters could not be loaded. Try again." : real && !school ? `${real.players.length} players, rated by Madden NFL 27, ${real.week}.` : school ? `Win, and bigger schools call. ${real ? "The NFL" : "The Zuno league"} is at the top.` : ""}</span></header>
        {opening && level !== "pro" && at !== undefined ? <LowHero c={opening} level={level} team={at} /> : <div className="gx-new-hero" ref={hero}>
          <Mark key={t.id} team={t} />
          <div>
            <h2 style={{ "--n": t.name.length } as CSSProperties}><span>{t.city}</span>{t.name}</h2>
            <p>{task}. {ordinal(ranks[id])} of {league.teams.length} by rating, in the {CONF_NAMES[t.conf]} {DIV_NAMES[t.div]}.{t.coach ? ` You take over from ${t.coach.name}.` : ""}</p>
            <dl><div><dt>Overall</dt><dd><CountUp key={`o${id}`} value={r.ovr} /></dd></div><div><dt>Offense</dt><dd><CountUp key={`f${id}`} value={r.off} /></dd></div><div><dt>Defense</dt><dd><CountUp key={`d${id}`} value={r.def} /></dd></div><div><dt>Market</dt><dd>{t.market}</dd></div><div><dt>Owner patience</dt><dd>{t.ownerPatience}</dd></div></dl>
            <ul className="gx-new-stars">{stars.map((p) => <li key={p.id}><span className="gx-face is-plate"><img src={portraitUrl(p, t.colors)} alt="" /></span><span><b>{fullName(p)}</b><i>{p.pos}</i></span><Rating p={p} /></li>)}</ul>
          </div>
        </div>}
        {opening && level !== "pro" ? <div className="ld-start"><div className="gx-new-pick" role="radiogroup" aria-label="Schools that need a coach"><div>{jobsOpen.map((i, k) => { const s = teamInfo(opening.ladder!, level, i); return <button key={i} type="button" role="radio" aria-checked={i === at} aria-label={`${s.city} ${s.name}`} disabled={starting} style={teamVars(s)} onClick={() => { built.current = null; setDesk(k); }}><Mark team={{ ...s, logo: s.logo! }} size={44} /><b>{s.city}</b><i>{Math.round(opening.ladder!.sides[level].r[i])}</i></button>; })}</div></div></div> : <div className="gx-new-pick" role="radiogroup" aria-label="Franchises">
          {([0, 1] as const).map((conf) => <div key={conf}>{[0, 1, 2, 3].map((d) => <div key={d}>{league.teams.filter((x) => x.conf === conf && x.div === d).map((x) => (
            <button key={x.id} type="button" role="radio" aria-checked={x.id === id} aria-label={`${x.city} ${x.name}, ${ratings[x.id].ovr} overall`} disabled={starting} style={teamVars(x)} onClick={() => choose(x.id)}><Mark team={x} size={44} /><b>{x.abbr}</b><i>{ratings[x.id].ovr}</i></button>
          ))}</div>)}</div>)}
        </div>}
        <AutoSetup jobs={jobs} onChange={setJobs} level={level === "pro" ? undefined : level} />
        <div className="gx-new-rules">
          <Btn look="quiet" onClick={() => setRulesOpen((open) => !open)} aria-expanded={rulesOpen}>{rulesOpen ? "Close rules" : "Rules and options"}</Btn>
          {rulesOpen && <RulesEditor rules={rules} onChange={changeRules} school={school} />}
        </div>
        <footer>
          <label className="gx-field"><span>Coach name</span><input value={name} maxLength={40} autoComplete="off" disabled={starting} placeholder="Coach" onChange={(e) => { built.current = null; setName(e.target.value); }} /></label>
          <span className="gx-dim" aria-live="polite">{failure ? failure.error : starting ? "Building the league. This takes a moment." : `Goes into slot ${slot}.`}</span>
          {failure && <Btn look="quiet" onClick={() => failure.proceed()}>Continue without saving</Btn>}
          {starting && <Btn look="quiet" onClick={cancel}>Cancel</Btn>}
          <Btn look="main" className="gx-take" busy={starting} disabled={starting} onClick={start}>{starting ? "Building the league" : failure ? "Retry save" : school && opening && at !== undefined ? `Coach the ${teamInfo(opening.ladder!, level, at).name}` : `Coach the ${t.name}`}</Btn>
        </footer>
      </div>
    </div>
  );
}

/** The school a new coach is looking at. */
function LowHero({ c, level, team }: { c: Career; level: "hs" | "college"; team: number }) {
  const l = c.ladder!, t = teamInfo(l, level, team), x = l.sides[level], best = x.stars.filter((s) => s.team === team).sort((a, b) => b.ovr - a.ovr).slice(0, 3), rank = 1 + x.r.filter((r) => r > x.r[team]).length;
  return (
    <div className="gx-new-hero" style={teamVars(t)}>
      <Mark key={team} team={{ ...t, logo: t.logo! }} />
      <div>
        <h2 style={{ "--n": t.name.length } as CSSProperties}><span>{t.city}</span>{t.name}</h2>
        <p>{ordinal(rank)} of {x.r.length} by rating, in the {t.group}. A school that would take a coach nobody has heard of.</p>
        <dl><div><dt>Overall</dt><dd>{Math.round(x.r[team])}</dd></div><div><dt>Prestige</dt><dd>{x.p[team].toFixed(1)}</dd></div><div><dt>Season</dt><dd>{level === "hs" ? 10 : 12} games</dd></div></dl>
        <ul className="gx-new-stars">{best.map((s) => <li key={s.id}><span className="gx-face is-plate"><img src={portraitUrl({ id: s.id, pos: s.pos, age: s.age, num: 0 } as Player, t.colors)} alt="" /></span><span><b>{s.first} {s.last}</b><i>{s.pos}</i></span><Rating value={s.ovr} /></li>)}</ul>
      </div>
    </div>
  );
}
