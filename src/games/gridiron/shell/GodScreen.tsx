/** God Mode: every value in a career, on the edits in gmGod. This file only draws forms; the checking all happens there. */
import { HexColor } from "./HexColor";
import { CadenceEditor } from "./CadenceEditor";
import { fateOf, WHEN_NAME, type FateWhen } from "../gmFate";
import { BOWL } from "../gmWords";
import { MIND, MIND_LIST, mindsOf } from "../gmPersona";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  applyEdits, become, crowdOf, SCENARIOS, type BulkChange, type Crowd, type Scenario, DEV_TRAITS, FOCUSES, goalsOf, LIMITS, MARKETS, PERSONAS, RECORD_KEYS, schemesFor, scoreLocked, STAT_LABELS, TWO_POINT,
  type ContractSpec, type GodEdit, type Place, type PlayerPatch, type TradeHalf,
} from "../gmGod";
import { capSpace } from "../gmCareer";
import { pickKey, pickLabel } from "../gmDraft";
import { teamPlayers } from "../gmLeague";
import { heightOf, weightOf } from "../gmPhysique";
import { ARCHETYPES, emptyStats, fullName, ovr } from "../gmPlayers";
import { validateRules } from "../gmRules";
import { StadiumDesigner } from "./StadiumEditor";
import { TeamStudio } from "./TeamStudio";
import { AbilityCard } from "./AbilityCard";
import { viewOf } from "./living";
import { abilitiesFor, abilityOf } from "../sim/abilities/defs";
import { ATTR_LABELS, COVERAGES, DEF_BASES, OFF_SCHEMES, POSITIONS, STAFF_ROLES, type AttrKey, type Career, type Coach, type Player, type Pos, type StaffRole, type StatLine, type Team } from "../gmTypes";
import { readRoster, writeRoster, type RosterPlan } from "../gmRosterFile";
import { useGm } from "../screens/ui";
import { LEVEL_NAME, type Level } from "../gmWords";
import { COUNT, levelOf, LEVELS, placeOf as leaguePlace, teamTitle } from "../ladder/sides";
import { holdPros, prosReady } from "../ladder/world";
import { loadNfl } from "../nfl/league";
import { cash } from "./selectors";
import { Ask, Btn, Choice, Empty, Field, Slab, Title } from "./parts";
import "./god.css";

type Apply = (edit: GodEdit | GodEdit[]) => boolean;
interface Part { c: Career; apply: Apply; /** A life in Road to Glory is edited: you coach nobody. */ road?: boolean }

/** What each edit was called, in step with `past`; and what has been taken back and can be done again. */
const named = new WeakMap<Career, string[]>();
const ahead = new WeakMap<Career, Array<{ career: Career; name: string }>>();
/** Careers as they were before each edit, newest last. Kept with the career object, so leaving the screen does not lose them. */
const past = new WeakMap<Career, Career[]>();
const UNDO_MAX = 20;

// ---------------------------------------------------------------------------
// Inputs. They hold what is being typed and hand it over on Enter or when focus leaves.

function useDraft(value: string, commit: (v: string) => boolean | void) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const done = () => { if (text !== value && commit(text) === false) setText(value); };
  return { value: text, onChange: (e: { target: { value: string } }) => setText(e.target.value), onBlur: done, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter") done(); } };
}
export function Num({ label, value, range, step, onSet }: { label: string; value: number; range: readonly [number, number]; step?: number; onSet: (v: number) => boolean | void }) {
  const d = useDraft(String(value), (v) => (v.trim() === "" || !Number.isFinite(Number(v)) ? false : onSet(Number(v))));
  return <Field label={label}><input type="number" min={range[0]} max={range[1]} step={step} {...d} /></Field>;
}
export function Text({ label, value, max = LIMITS.name, onSet }: { label: string; value: string; max?: number; onSet: (v: string) => boolean | void }) {
  return <Field label={label}><input type="text" maxLength={max} autoComplete="off" {...useDraft(value, onSet)} /></Field>;
}
export function Pick<T extends string | number>({ label, value, options, onSet }: { label: string; value: T; options: ReadonlyArray<readonly [T, string]>; onSet: (v: T) => void }) {
  return <Field label={label}><select value={String(value)} onChange={(e) => onSet(options.find(([v]) => String(v) === e.target.value)![0])}>{options.map(([v, l]) => <option key={String(v)} value={String(v)}>{l}</option>)}</select></Field>;
}
export const same = <T extends string>(list: readonly T[]) => list.map((x) => [x, x] as const);
export const Check = ({ label, on, onSet }: { label: string; on: boolean; onSet: (v: boolean) => void }) => <label className="gx-god-check"><input type="checkbox" checked={on} onChange={(e) => onSet(e.target.checked)} />{label}</label>;
const teamOptions = (c: Career) => c.teams.map((t) => [t.id, `${t.city} ${t.name}`] as const);
export const Grid = ({ children }: { children: ReactNode }) => <div className="gx-god-grid">{children}</div>;
export const Row = ({ children }: { children: ReactNode }) => <div className="gx-god-row">{children}</div>;

// ---------------------------------------------------------------------------

const TABS = [["players", "Players"], ["many", "Many at once"], ["teams", "Teams"], ["staff", "Staff"], ["money", "Money"], ["trades", "Trades"], ["league", "League"], ["way", "Your way up"]] as const;

/** The same tools on the league of a life in Road to Glory. Undoing belongs to the life, so `make` is given the whole change. */
export function GodLeague({ c, make, pro, start }: { c: Career; make: (name: string, next: Career) => string | null; pro: boolean; start: number }) {
  const tabs = TABS.filter(([id]) => id !== "way" && (pro || (id !== "money" && id !== "trades")));
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("players"), [said, setSaid] = useState<{ text: string; bad: boolean } | null>(null);
  const apply: Apply = (edit) => {
    const r = applyEdits(c, Array.isArray(edit) ? edit : [edit]), no = r.ok ? make(r.message, r.career) : r.reason;
    setSaid({ text: no ?? (r.ok ? [r.message, ...r.notes].join(" ") : ""), bad: !!no });
    return !no;
  };
  return (
    <div className="gx-god-stack">
      <div className="gx-god-row">
        <Choice small label="What to edit in the league" value={tab} options={tabs} onChange={(v) => { setTab(v); setSaid(null); }} />
        <p className={`gx-god-said${said?.bad ? " is-bad" : ""}`} role={said?.bad ? "alert" : "status"}>{said?.text}</p>
      </div>
      {tab === "players" && <Players c={c} apply={apply} start={start} />}
      {tab === "many" && <Many c={c} apply={apply} />}
      {tab === "teams" && <Teams c={c} apply={apply} road />}
      {tab === "staff" && <Staff c={c} apply={apply} />}
      {tab === "money" && <Money c={c} apply={apply} />}
      {tab === "trades" && <Trades c={c} apply={apply} />}
      {tab === "league" && <League c={c} apply={apply} />}
    </div>
  );
}
/** One man, with everything there is to change about him. */
/** His voice at the line, tried out on a copy: it is one change, with one undo, when it is kept. */
function Cadences({ p, apply }: { p: Player; apply: Apply }) {
  const [open, setOpen] = useState(false), [draft, setDraft] = useState<Player | null>(null), [touched, setTouched] = useState(false);
  return (
    <Slab title="What he says at the line" aside={<Btn small aria-expanded={open} onClick={() => { setOpen(!open); setDraft(structuredClone(p)); setTouched(false); }}>{open ? "Close" : "Change his cadence"}</Btn>}>
      {open && draft && <>
        <CadenceEditor p={draft} canEdit onChange={() => setTouched(true)} />
        <Row><Btn look="main" disabled={!touched} onClick={() => { if (apply({ op: "player.cadence", id: p.id, cadence: draft.cadence ?? null })) setTouched(false); }}>Give him this cadence</Btn>{p.cadence && <Btn look="quiet" onClick={() => { if (apply({ op: "player.cadence", id: p.id, cadence: null })) setOpen(false); }}>His own again</Btn>}</Row>
      </>}
    </Slab>
  );
}

export function GodMan({ c, id, make }: { c: Career; id: number; make: (name: string, next: Career) => string | null }) {
  const [said, setSaid] = useState<{ text: string; bad: boolean } | null>(null);
  const apply: Apply = (edit) => {
    const r = applyEdits(c, Array.isArray(edit) ? edit : [edit]), no = r.ok ? make(r.message, r.career) : r.reason;
    setSaid({ text: no ?? (r.ok ? [r.message, ...r.notes].join(" ") : ""), bad: !!no });
    return !no;
  };
  return <div className="gx-god-stack">{said && <p className={`gx-god-said${said.bad ? " is-bad" : ""}`} role={said.bad ? "alert" : "status"}>{said.text}</p>}<PlayerForm c={c} apply={apply} id={id} /></div>;
}

export function GodScreen({ player }: { player?: number }) {
  const { c, update } = useGm();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("players");
  const [said, setSaid] = useState<{ text: string; bad: boolean } | null>(null);
  const history = past.get(c) ?? [], names = named.get(c) ?? [], undone = ahead.get(c) ?? [];
  const [log, setLog] = useState(false);

  const apply: Apply = (edit) => {
    const r = applyEdits(c, Array.isArray(edit) ? edit : [edit]);
    if (!r.ok) { setSaid({ text: r.reason, bad: true }); return false; }
    past.set(c, [...history, structuredClone(c)].slice(-UNDO_MAX));
    named.set(c, [...names, r.message].slice(-UNDO_MAX));
    ahead.delete(c);
    become(c, r.career);
    setSaid({ text: [r.message, ...r.notes].join(" "), bad: false });
    update();
    return true;
  };
  /** Back to how things were before edit `i`, taking everything after it along. */
  const undo = (i = history.length - 1) => {
    const was = history[i];
    if (!was) return;
    const steps = [...history.slice(i + 1), structuredClone(c)];
    ahead.set(c, [...steps.map((career, k) => ({ career, name: names[i + k] ?? "" })), ...(ahead.get(c) ?? [])].slice(0, UNDO_MAX));
    past.set(c, history.slice(0, i));
    named.set(c, names.slice(0, i));
    become(c, was);
    setSaid({ text: steps.length > 1 ? `${steps.length} changes undone.` : "Undone.", bad: false });
    update();
  };
  const redo = () => {
    const [next, ...rest] = ahead.get(c) ?? [];
    if (!next) return;
    past.set(c, [...history, structuredClone(c)].slice(-UNDO_MAX));
    named.set(c, [...names, next.name].slice(-UNDO_MAX));
    ahead.set(c, rest);
    become(c, next.career);
    setSaid({ text: `Done again: ${next.name}`, bad: false });
    update();
  };

  if (!c.god?.on) return <div className="gx-page"><Title>God Mode</Title><Empty>God Mode is off. Turn it on from Options.</Empty></div>;
  return (
    <div className="gx-page gx-god">
      <Title note={<><Btn small look="quiet" disabled={!history.length} aria-expanded={log} onClick={() => setLog(!log)}>Changes</Btn><Btn small disabled={!undone.length} onClick={redo}>Redo</Btn><Btn small disabled={!history.length} onClick={() => undo()}>Undo{history.length ? ` (${history.length})` : ""}</Btn></>}>God Mode</Title>
      {log && history.length > 0 && <Slab title="Changes"><ul className="gx-god-rows">{names.map((n, i) => <li key={i}><span>{n}</span><Btn small look="quiet" onClick={() => undo(i)}>Go back to before this</Btn></li>).reverse()}</ul></Slab>}
      <div className="gx-god-top">
        <Choice label="What to edit" value={tab} options={TABS.filter(([id]) => (id === "way" ? !!c.ladder : !c.level || (id !== "money" && id !== "trades")))} onChange={(v) => { setTab(v); setSaid(null); }} />
        <p className={`gx-god-said${said?.bad ? " is-bad" : ""}`} role={said?.bad ? "alert" : "status"}>{said?.text ?? "Changes are kept as you leave each field."}</p>
      </div>
      {tab === "players" && <Players c={c} apply={apply} start={player} />}
      {tab === "many" && <Many c={c} apply={apply} />}
      {tab === "teams" && <Teams c={c} apply={apply} />}
      {tab === "staff" && <Staff c={c} apply={apply} />}
      {tab === "money" && <Money c={c} apply={apply} />}
      {tab === "trades" && <Trades c={c} apply={apply} />}
      {tab === "league" && <League c={c} apply={apply} />}
      {tab === "way" && c.ladder && <WayUp c={c} apply={apply} />}
    </div>
  );
}

/** Prestige, reputation, offers, any job there is, and who won in the other leagues. */
function WayUp({ c, apply }: Part) {
  const l = c.ladder!, [level, setLevel] = useState<Level>(levelOf(c)), [team, setTeam] = useState(leaguePlace(c, c.userTeam)), [busy, setBusy] = useState(false);
  const teams = Array.from({ length: COUNT[level] }, (_, i) => [i, teamTitle(l, level, i)] as const).sort((a, b) => a[1].localeCompare(b[1])), x = l.sides[level], at = Math.min(team, COUNT[level] - 1), here = level === levelOf(c) && at === leaguePlace(c, c.userTeam);
  const take = async () => { setBusy(true); try { if (level === "pro" && !prosReady(l)) holdPros(await loadNfl()); } catch { /* the edit says so */ } await new Promise((ok) => setTimeout(ok, 30)); apply({ op: "ladder.job", level, team: at }); setBusy(false); };
  return (
    <div className="gx-god-stack">
      <Slab title="You"><Grid><Num label="Reputation" value={Math.round(l.rep)} range={LIMITS.share} onSet={(value) => apply({ op: "ladder.rep", value })} />{c.level && <Num label="Prestige of your school" value={x.p.length && l.sides[c.level].p[leaguePlace(c, c.userTeam)]} step={0.1} range={[1, 5]} onSet={(value) => apply({ op: "ladder.prestige", level: c.level!, team: leaguePlace(c, c.userTeam), value })} />}</Grid></Slab>
      <Slab title="Any team, any league">
        <Grid><Pick label="League" value={level} options={LEVELS.map((k) => [k, LEVEL_NAME[k]] as const)} onSet={(v) => { setLevel(v); setTeam(0); }} /><Pick label="Team" value={at} options={teams} onSet={setTeam} /><Num key={`${level}${at}`} label="Prestige" value={x.p[at]} step={0.1} range={[1, 5]} onSet={(value) => apply({ op: "ladder.prestige", level, team: at, value })} /></Grid>
        <Row><Btn small look="main" disabled={here || busy} onClick={() => void take()}>{busy ? "Moving" : "Take this job"}</Btn><Btn small disabled={here || busy} onClick={() => apply({ op: "ladder.offer", level, team: at })}>Make them offer it</Btn></Row>
        <p className="gx-dim">A job in another league starts with its next season. The rest of this one is played without you.</p>
      </Slab>
      <Slab title={`Champions, ${LEVEL_NAME[level].toLowerCase()}`}>{x.champs.length ? <ul className="gx-god-rows">{x.champs.slice().reverse().slice(0, 12).map((h) => <li key={h.year}><b>{h.year}</b><Row><Pick label="Champion" value={h.team} options={teams} onSet={(v) => apply({ op: "ladder.champion", level, year: h.year, team: v, over: h.over })} /><Pick label="Beat" value={h.over} options={teams} onSet={(v) => apply({ op: "ladder.champion", level, year: h.year, team: h.team, over: v })} /></Row></li>)}</ul> : <Empty>No season has finished yet.</Empty>}</Slab>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Players

const SHOWN = 80;
function Players({ c, apply, start }: Part & { start?: number }) {
  const [q, setQ] = useState("");
  const [team, setTeam] = useState<string>(start !== undefined ? "all" : String(c.userTeam));
  const [pos, setPos] = useState<Pos | "All">("All");
  const [id, setId] = useState(start ?? c.teams[c.userTeam].depth.QB?.[0] ?? -1);
  const [create, setCreate] = useState(false);
  const words = q.trim().toLowerCase();
  const list = useMemo(() => {
    const drafted = new Set(c.prospects.map((p) => p.playerId));
    return Object.values(c.players)
      .filter((p) => (team === "retired" ? p.retired : !p.retired) && (team === "all" || team === "retired" || (team === "draft" ? drafted.has(p.id) : team === "fa" ? p.teamId === null && !drafted.has(p.id) : p.teamId === Number(team))))
      .filter((p) => (pos === "All" || p.pos === pos) && (!words || fullName(p).toLowerCase().includes(words) || String(p.num) === words))
      .map((p) => ({ p, o: ovr(p) })).sort((a, b) => b.o - a.o || a.p.id - b.p.id);
  }, [c, c.updatedAt, team, pos, words]); // eslint-disable-line react-hooks/exhaustive-deps
  const p = c.players[id] ?? list[0]?.p;
  const made = (edit: GodEdit) => { const next = c.nextId; if (apply(edit) && c.players[next]) { setId(next); setCreate(false); } };

  return (
    <div className="gx-god-split">
      <Slab title="Find a player" aside={<Btn small onClick={() => setCreate(true)}>New player</Btn>}>
        {create && <NewPlayer c={c} onNo={() => setCreate(false)} onYes={(pos2, target, to) => made({ op: "player.create", player: { pos: pos2, overall: target }, to })} />}
        <Field label="Name or number"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <Pick label="Where" value={team} options={[["all", "Everyone"], ["fa", c.level ? "No team" : "Free agents"], ["draft", c.level ? "Recruits" : "Draft class"], ["retired", "Retired"], ...teamOptions(c).map(([v, l]) => [String(v), l] as const)]} onSet={setTeam} />
        <Pick label="Position" value={pos} options={same(["All", ...POSITIONS] as const)} onSet={setPos} />
        <ul className="gx-god-list">
          {list.slice(0, SHOWN).map(({ p: x, o }) => (
            <li key={x.id}><button type="button" aria-pressed={x.id === p?.id} onClick={() => setId(x.id)}><b>{fullName(x)}</b><span>{x.pos}{x.teamId !== null ? `, ${c.teams[x.teamId].abbr} #${x.num}` : ""}</span><strong>{o}</strong></button></li>
          ))}
        </ul>
        {!list.length ? <Empty>No players match.</Empty> : list.length > SHOWN && <p className="gx-dim">{SHOWN} of {list.length} shown. Search to narrow it down.</p>}
      </Slab>
      {p ? <PlayerForm key={p.id} c={c} apply={apply} id={p.id} copy={() => made({ op: "player.duplicate", id: p.id })} /> : <Slab><Empty>Pick a player to edit.</Empty></Slab>}
    </div>
  );
}

const placeOf = (v: string): Place => (v === "fa" || v === "draft" ? v : v.endsWith("ps") ? { team: parseInt(v, 10), ps: true } : { team: Number(v) });
function NewPlayer({ c, onYes, onNo }: { c: Career; onYes: (pos: Pos, target: number, to: Place) => void; onNo: () => void }) {
  const [pos, setPos] = useState<Pos>("QB");
  const [target, setTarget] = useState(80);
  const [to, setTo] = useState("fa");
  return (
    <Ask label="New player" yes="Create" onNo={onNo} onYes={() => onYes(pos, target, placeOf(to))}>
      <p>He gets a name, a build and a contract to suit. Change any of it afterward.</p>
      <Pick label="Position" value={pos} options={same(POSITIONS)} onSet={setPos} />
      <Num label="Overall" value={target} range={LIMITS.rating} onSet={setTarget} />
      <Pick label="Goes to" value={to} options={[["fa", "Free agency"], ["draft", "Draft class"], ...teamOptions(c).map(([v, l]) => [String(v), l] as const)]} onSet={setTo} />
    </Ask>
  );
}

const HIDDEN: Array<[keyof PlayerPatch & ("pot" | "injProne" | "clutch" | "work" | "morale" | "fatigue" | "wear" | "growth"), string, readonly [number, number]]> = [
  ["pot", "Potential", LIMITS.rating], ["morale", "Morale", LIMITS.share], ["clutch", "Clutch", LIMITS.share], ["work", "Work ethic", LIMITS.share],
  ["injProne", "Injury prone", LIMITS.share], ["fatigue", "Fatigue", LIMITS.share], ["wear", "Wear", LIMITS.share], ["growth", "Upgrade points", LIMITS.growth],
];
function PlayerForm({ c, apply, id, copy }: Part & { id: number; copy?: () => void }) {
  const p = c.players[id];
  const [ask, setAsk] = useState<"retire" | "delete" | null>(null);
  const [award, setAward] = useState("");
  const [like, setLike] = useState<string | null>(null);
  const alike = like && like.trim().length > 1 ? Object.values(c.players).filter((x) => x.id !== id && fullName(x).toLowerCase().includes(like.trim().toLowerCase())).sort((a, b) => ovr(b) - ovr(a)).slice(0, 6) : [];
  const set = (patch: PlayerPatch) => apply({ op: "player.set", id, patch });
  const prospect = c.prospects.find((x) => x.playerId === id);
  const at = prospect ? "draft" : p.teamId === null ? "fa" : `${p.teamId}${p.ps ? "ps" : ""}`;
  const toggle = <T extends string>(list: readonly T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  const have = p.abilities ?? [];
  return (
    <div className="gx-god-stack">
      <Slab title={fullName(p)} aside={<strong className="gx-god-ovr">{p.pos} {ovr(p)}</strong>}>
        <Row>
          <Pick label="Team" value={at} options={[["fa", c.level ? "No team" : "Free agency"], ["draft", c.level ? "Recruits" : "Draft class"], ...c.teams.flatMap((t) => [[String(t.id), `${t.city} ${t.name}`], ...(c.level ? [] : [[`${t.id}ps`, `${t.abbr} practice squad`]])] as Array<[string, string]>)]} onSet={(v) => apply({ op: "player.move", id, to: placeOf(v) })} />
          <Num label="Set overall" value={ovr(p)} range={LIMITS.rating} onSet={(target) => apply({ op: "player.overall", id, target })} />
          <Btn small onClick={() => apply({ op: "player.max", id })}>Max him out</Btn>
          {copy && <Btn small onClick={copy}>Duplicate</Btn>}
          <Btn small onClick={() => setLike(like === null ? "" : null)}>Make him play like...</Btn>
          {copy && !p.retired && <Btn small look="bad" onClick={() => setAsk("retire")}>Retire</Btn>}
          {copy && <Btn small look="bad" onClick={() => setAsk("delete")}>Delete</Btn>}
        </Row>
        <Grid>
          <Text label="First name" value={p.first} onSet={(first) => set({ first })} />
          <Text label="Last name" value={p.last} onSet={(last) => set({ last })} />
          <Pick label="Position" value={p.pos} options={same(POSITIONS)} onSet={(pos) => set({ pos })} />
          <Pick label="Type" value={p.archetype} options={same([...new Set([p.archetype, ...ARCHETYPES[p.pos].map(([name]) => name)])])} onSet={(archetype) => set({ archetype })} />
          <Num label="Number" value={p.num} range={LIMITS.num} onSet={(num) => set({ num })} />
          <Num label="Age" value={p.age} range={LIMITS.age} onSet={(age) => set({ age })} />
          <Num label="Years in league" value={p.yrs} range={LIMITS.yrs} onSet={(yrs) => set({ yrs })} />
          <Num label="Height, inches" value={heightOf(p)} range={LIMITS.height} onSet={(heightIn) => set({ heightIn })} />
          <Num label="Weight, lb" value={weightOf(p)} range={LIMITS.weight} onSet={(weightLb) => set({ weightLb })} />
          <Text label="College" value={p.college} max={LIMITS.text} onSet={(college) => set({ college })} />
        </Grid>
      </Slab>
      {like !== null && <Slab title={`${fullName(p)} plays like`}>
        <Field label="Whose game"><input type="search" value={like} onChange={(e) => setLike(e.target.value)} placeholder="A player's name" /></Field>
        <ul className="gx-god-list">{alike.map((x) => <li key={x.id}><button type="button" onClick={() => { if (apply({ op: "player.like", id, from: x.id })) setLike(null); }}><b>{fullName(x)}</b><span>{x.pos}{x.teamId !== null ? `, ${c.teams[x.teamId].abbr}` : ""}</span><strong>{ovr(x)}</strong></button></li>)}</ul>
      </Slab>}
      {ask && (
        <Ask label={ask === "retire" ? "Retire player" : "Delete player"} bad yes={ask === "retire" ? "Retire" : "Delete"} onNo={() => setAsk(null)} onYes={() => { apply({ op: ask === "retire" ? "player.retire" : "player.delete", id }); setAsk(null); }}>
          <p>{ask === "retire" ? `${fullName(p)} leaves the league and keeps his history.` : `${fullName(p)} is taken out of the league. If records or old games name him, he is kept as retired.`} Undo brings him back.</p>
        </Ask>
      )}
      <Slab title="Ratings"><Grid>{(Object.keys(ATTR_LABELS) as AttrKey[]).map((k) => <Num key={k} label={ATTR_LABELS[k]} value={p.attrs[k]} range={LIMITS.rating} onSet={(v) => set({ attrs: { [k]: v } })} />)}</Grid></Slab>
      {p.pos === "QB" && <Cadences key={id} p={p} apply={apply} />}
      <Slab title="Behind the ratings">
        <Grid>
          <Pick label="Development" value={p.dev} options={same(DEV_TRAITS)} onSet={(dev) => set({ dev })} />
          <Pick label="Wants most" value={p.focus ?? FOCUSES[0]} options={same(FOCUSES)} onSet={(focus) => set({ focus })} />
          {HIDDEN.map(([k, label, range]) => <Num key={k} label={label} value={Math.round(p[k] ?? 0)} range={range} onSet={(v) => set({ [k]: v })} />)}
          <Check label="Captain" on={!!p.captain} onSet={(captain) => set({ captain })} />
        </Grid>
        <h3>Personality</h3>
        <Row>{PERSONAS.map((x) => <Check key={x} label={x} on={!!p.persona?.includes(x)} onSet={() => set({ persona: toggle(p.persona ?? [], x) })} />)}</Row>
        <h3>On his mind</h3>
        <Row>{MIND_LIST.map((x) => { const now = mindsOf(p); return <Check key={x} label={MIND[x].name} on={now.some((m) => m.id === x)} onSet={(yes) => set({ minds: yes ? [{ id: x, weeks: 8, ...(x === "grudge" ? { team: c.teams.find((t) => t.id !== p.teamId)!.id } : {}) }, ...now].slice(0, 3) : now.filter((m) => m.id !== x) })} />; })}</Row>
        {mindsOf(p).filter((m) => m.id === "grudge").map((m) => <Grid key="g"><Pick label="Grudge against" value={m.team ?? 0} options={teamOptions(c)} onSet={(team) => set({ minds: mindsOf(p).map((y) => (y.id === "grudge" ? { ...y, team } : y)) })} /></Grid>)}
        <section className="ab-set is-takeovers"><h3 className="ab-h">Takeover<small>One at most. Earned during a game.</small></h3>
          <div className="ab-grid">{abilitiesFor(p.pos, "takeover").map((a) => <AbilityCard key={a.id} a={viewOf(a)} on={have.includes(a.id)} onPick={() => set({ abilities: have.includes(a.id) ? have.filter((x) => x !== a.id) : [...have.filter((x) => abilityOf(x)?.tier !== "takeover"), a.id] })} />)}</div></section>
        <section className="ab-set is-abilities"><h3 className="ab-h">Abilities<small>{have.filter((x) => abilityOf(x)?.tier === "ability").length} chosen of {abilitiesFor(p.pos, "ability").length}</small></h3>
          <div className="ab-grid">{abilitiesFor(p.pos, "ability").map((a) => <AbilityCard key={a.id} a={viewOf(a)} on={have.includes(a.id)} onPick={() => set({ abilities: toggle(have, a.id) })} />)}</div></section>
      </Slab>
      {!c.level && <ContractForm key={JSON.stringify(p.contract)} c={c} apply={apply} id={id} />}
      <InjuryForm key={JSON.stringify(p.injury)} c={c} apply={apply} id={id} />
      {prospect && (
        <Slab title="Draft stock">
          <Grid>
            <Num label="Rank" value={prospect.rank} range={[1, c.prospects.length]} onSet={(rank) => apply({ op: "prospect.set", id, patch: { rank } })} />
            <Num label="Scouting level" value={prospect.scouted} range={[0, 3]} onSet={(scouted) => apply({ op: "prospect.set", id, patch: { scouted } })} />
            {(["forty", "bench", "vertical", "cone"] as const).map((k) => <Num key={k} label={{ forty: "40 yards, s", bench: "Bench reps", vertical: "Vertical, in", cone: "Three cone, s" }[k]} value={prospect.combine[k]} step={k === "forty" || k === "cone" ? 0.01 : 0.5} range={[0, 60]} onSet={(v) => apply({ op: "prospect.set", id, patch: { combine: { [k]: v } } })} />)}
          </Grid>
        </Slab>
      )}
      <StatsForm c={c} apply={apply} id={id} />
      <Slab title="Awards and draft">
        {p.awards.length > 0 && <ul className="gx-god-rows">{p.awards.map((a, i) => <li key={`${a}-${i}`}><span>{a}</span><Btn small look="quiet" aria-label={`Remove ${a}`} onClick={() => set({ awards: p.awards.filter((_, k) => k !== i) })}>Remove</Btn></li>)}</ul>}
        <Row>
          <Field label="New award"><input type="text" maxLength={LIMITS.text} value={award} onChange={(e) => setAward(e.target.value)} placeholder={`${c.year} MVP`} /></Field>
          <Btn small disabled={!award.trim()} onClick={() => { if (set({ awards: [...p.awards, award.trim()] })) setAward(""); }}>Add award</Btn>
        </Row>
        {p.draft ? (
          <Grid>
            {(["year", "round", "pick"] as const).map((k) => <Num key={k} label={{ year: "Drafted in", round: "Round", pick: "Overall pick" }[k]} value={p.draft![k]} range={[1, 2200]} onSet={(v) => set({ draft: { ...p.draft!, [k]: v } })} />)}
            <Pick label="Drafted by" value={p.draft.teamId} options={teamOptions(c)} onSet={(teamId) => set({ draft: { ...p.draft!, teamId } })} />
            <Btn small look="quiet" onClick={() => set({ draft: null })}>Make him undrafted</Btn>
          </Grid>
        ) : !prospect && <Row><Btn small onClick={() => set({ draft: { year: c.year - p.yrs, round: 1, pick: 1, teamId: p.teamId ?? c.userTeam } })}>Give him a draft slot</Btn></Row>}
      </Slab>
    </div>
  );
}

function ContractForm({ c, apply, id }: Part & { id: number }) {
  const p = c.players[id];
  const [spec, setSpec] = useState<ContractSpec>(() => ({ years: p.contract.years.map((y) => ({ ...y })), tagged: !!p.contract.tagged, rookie: !!p.contract.rookie }));
  const year = (i: number, patch: Partial<ContractSpec["years"][number]>) => setSpec({ ...spec, years: spec.years.map((y, k) => (k === i ? { ...y, ...patch } : y)) });
  return (
    <Slab title="Contract" aside={<Btn small onClick={() => apply({ op: "player.contract", id, contract: spec })}>Save contract</Btn>}>
      {spec.years.length ? spec.years.map((y, i) => (
        <Row key={i}>
          <b className="gx-god-year">{c.year + i}</b>
          <Num label="Cap hit, $M" value={y.cap} step={0.1} range={LIMITS.capHit} onSet={(cap) => year(i, { cap })} />
          <Num label="Guaranteed, $M" value={y.guar} step={0.1} range={LIMITS.capHit} onSet={(guar) => year(i, { guar })} />
        </Row>
      )) : <Empty>No contract.</Empty>}
      <Row>
        <Btn small look="quiet" disabled={spec.years.length >= LIMITS.contractYears} onClick={() => setSpec({ ...spec, years: [...spec.years, { ...(spec.years[spec.years.length - 1] ?? { cap: 1, guar: 0 }) }] })}>Add a year</Btn>
        <Btn small look="quiet" disabled={!spec.years.length} onClick={() => setSpec({ ...spec, years: spec.years.slice(0, -1) })}>Drop last year</Btn>
        <Check label="Franchise tag" on={!!spec.tagged} onSet={(tagged) => setSpec({ ...spec, tagged })} />
        <Check label="Rookie deal" on={!!spec.rookie} onSet={(rookie) => setSpec({ ...spec, rookie })} />
      </Row>
    </Slab>
  );
}

function InjuryForm({ c, apply, id }: Part & { id: number }) {
  const inj = c.players[id].injury;
  const [name, setName] = useState(inj?.name ?? "Ankle sprain");
  const [weeks, setWeeks] = useState(inj?.weeks || 2);
  const [ir, setIr] = useState(inj?.ir ?? false);
  return (
    <Slab title="Health" aside={inj && <Btn small onClick={() => apply({ op: "player.injury", id, injury: null })}>Heal him</Btn>}>
      <Row>
        <Field label="Injury"><input type="text" maxLength={LIMITS.text} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Num label="Weeks out" value={weeks} range={LIMITS.weeks} onSet={setWeeks} />
        <Check label="Injured reserve" on={ir} onSet={setIr} />
        <Btn small look="quiet" onClick={() => apply({ op: "player.injury", id, injury: { name, weeks, ir } })}>{inj ? "Change injury" : "Injure him"}</Btn>
      </Row>
    </Slab>
  );
}

function StatsForm({ c, apply, id }: Part & { id: number }) {
  const p = c.players[id];
  const [year, setYear] = useState(c.year);
  const now = year === c.year;
  const line = p.career.find((x) => x.year === year);
  const stats: StatLine = { ...emptyStats(), ...(now ? c.seasonStats[id] : line?.stats) };
  const years = [...new Set([c.year, ...Array.from({ length: Math.min(12, Math.max(p.yrs, 1)) }, (_, i) => c.year - 1 - i), ...p.career.map((x) => x.year)])].sort((a, b) => b - a);
  const set = (patch: Partial<StatLine>) => apply({ op: "player.stats", id, year: now ? null : year, stats: { ...stats, ...patch }, ...(!now && { team: line?.teamId ?? p.teamId ?? c.userTeam }) });
  return (
    <Slab title="Stats">
      <Row>
        <Pick label="Season" value={year} options={years.map((y) => [y, y === c.year ? `${y}, this season` : String(y)] as const)} onSet={setYear} />
        {(now ? c.seasonStats[id] : line) && <Btn small look="quiet" onClick={() => apply({ op: "player.stats", id, year: now ? null : year, stats: null })}>Clear this season</Btn>}
      </Row>
      <Grid>{(Object.keys(STAT_LABELS) as Array<keyof StatLine>).map((k) => <Num key={`${year}-${k}`} label={STAT_LABELS[k]} value={stats[k]} range={[0, 9999]} onSet={(v) => set({ [k]: v })} />)}</Grid>
    </Slab>
  );
}

// ---------------------------------------------------------------------------
// Many at once

const CHANGES: Array<[string, string, readonly [number, number] | null, number]> = [
  ["add", "Raise or lower overall by", [-60, 60], 5], ["overall", "Set overall to", LIMITS.rating, 85], ["pot", "Raise or lower potential by", [-60, 60], 5], ["age", "Change age by", [-20, 20], -2],
  ["growth", "Give upgrade points", [0, 999], 10], ["morale", "Set morale to", LIMITS.share, 100], ["pay", "Set pay to this % of what it is", [0, 500], 50], ["dev", "Set development to", null, 0], ["fresh", "Heal and rest them", null, 0], ["ability", "Give an ability", null, 0],
];
function Many({ c, apply }: Part) {
  const [team, setTeam] = useState<string>(String(c.userTeam)), [group, setGroup] = useState<"all" | "offense" | "defense" | Pos>("all");
  const [min, setMin] = useState(1), [max, setMax] = useState(999), [younger, setYounger] = useState(50);
  const [kind, setKind] = useState("add"), [n, setN] = useState(5), [dev, setDev] = useState(DEV_TRAITS[1]), [club, setClub] = useState(c.userTeam), [other, setOther] = useState(c.teams.find((t) => t.id !== c.userTeam)!.id), [sure, setSure] = useState<Scenario | null>(null);
  const who: Crowd = { ...(team === "all" ? {} : { team: team === "fa" ? "fa" as const : Number(team) }), group, min, max, younger };
  const list = crowdOf(c, who), top = list.map((p) => ({ p, o: ovr(p) })).sort((a, b) => b.o - a.o).slice(0, 6);
  const skills = abilitiesFor(POSITIONS.includes(group as Pos) ? (group as Pos) : "QB", "ability"), [skill, setSkill] = useState(""), chosen = skills.some((a) => a.id === skill) ? skill : skills[0]?.id;
  const [, , range] = CHANGES.find(([k]) => k === kind)!;
  const change: BulkChange = kind === "dev" ? { dev } : kind === "fresh" ? { fresh: true } : kind === "ability" ? { ability: chosen } : { [kind]: n };
  return (
    <div className="gx-god-stack">
      <Slab title="Change many players" aside={<strong>{list.length} player{list.length === 1 ? "" : "s"}</strong>}>
        <Grid>
          <Pick label="Who" value={team} options={[["all", "Every team"], ["fa", "Free agents"], ...teamOptions(c).map(([v, l]) => [String(v), l] as const)]} onSet={setTeam} />
          <Pick label="Which of them" value={group} options={[["all", "Everyone"], ["offense", "Offense"], ["defense", "Defense"], ...same(POSITIONS)]} onSet={setGroup} />
          <Num label="Overall from" value={min} range={LIMITS.rating} onSet={setMin} />
          <Num label="Overall to" value={max} range={LIMITS.rating} onSet={setMax} />
          <Num label="Oldest" value={younger} range={LIMITS.age} onSet={setYounger} />
        </Grid>
        {top.length > 0 && <p className="gx-dim">{top.map(({ p, o }) => `${fullName(p)} ${o}`).join(", ")}{list.length > top.length ? ` and ${list.length - top.length} more` : ""}</p>}
        <Row>
          <Pick label="Change" value={kind} options={CHANGES.map(([k, l]) => [k, l] as const)} onSet={(k) => { setKind(k); setN(CHANGES.find(([x]) => x === k)![3]); }} />
          {range && <Num key={kind} label="Amount" value={n} range={range} onSet={setN} />}
          {kind === "dev" && <Pick label="Development" value={dev} options={same(DEV_TRAITS)} onSet={setDev} />}
          {kind === "ability" && <Pick label="Ability" value={chosen ?? ""} options={skills.map((a) => [a.id, a.name] as const)} onSet={setSkill} />}
          <Btn small look="main" disabled={!list.length} onClick={() => apply({ op: "players.bulk", who, change })}>Change {list.length}</Btn>
        </Row>
        {kind === "ability" && !POSITIONS.includes(group as Pos) && <p className="gx-dim">Pick a position above to see its abilities.</p>}
      </Slab>
      <Slab title="Rewrite the league">
        <ul className="gx-god-rows">{SCENARIOS.map(([id, name, text]) => (
          <li key={id}><span><b>{name}</b><br />{text}</span>
            {(id === "super" || id === "mirror") && <Pick label="Team" value={club} options={teamOptions(c)} onSet={setClub} />}
            <Btn small look={sure === id ? "main" : "quiet"} onClick={() => { if (sure !== id) { setSure(id); return; } setSure(null); apply({ op: "league.scenario", id, team: club }); }}>{sure === id ? "Yes, do it" : "Do it"}</Btn></li>
        ))}</ul>
      </Slab>
      <Slab title="Trade two whole rosters">
        <Row><Pick label="One team" value={club} options={teamOptions(c)} onSet={setClub} /><Pick label="The other" value={other} options={teamOptions(c)} onSet={setOther} /><Btn small look="main" disabled={club === other} onClick={() => apply({ op: "team.swap", a: club, b: other })}>Swap them</Btn></Row>
        <p className="gx-dim">Every man changes club, with his contract. The colors, the building, the coaches and the picks stay.</p>
      </Slab>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Teams

const PLAN: Array<["passRatio" | "aggression" | "blitz" | "tempo", string]> = [["passRatio", "Pass share"], ["aggression", "Fourth-down nerve"], ["blitz", "Blitz"], ["tempo", "Tempo"]];
function Teams({ c, apply, road }: Part) {
  const [id, setId] = useState(c.userTeam);
  const t = c.teams[id];
  const set = (patch: Extract<GodEdit, { op: "team.set" }>["patch"]) => apply({ op: "team.set", id, patch });
  return (
    <div className="gx-god-stack">
      <Slab title={`${t.city} ${t.name}`}>
        <Row>
          <Pick label="Team" value={id} options={teamOptions(c)} onSet={setId} />
          {!road && <Btn small disabled={id === c.userTeam} onClick={() => apply({ op: "team.control", id })}>{id === c.userTeam ? "You coach them" : "Coach this team"}</Btn>}
          <Btn small onClick={() => apply({ op: "team.max", id })}>Max every player</Btn>
          <Btn small onClick={() => apply({ op: "heal.all", team: id })}>Heal everyone</Btn>
          <Btn small onClick={() => apply({ op: "morale.max", team: id })}>Max morale</Btn>
          <Btn small look="quiet" onClick={() => apply({ op: "team.depth", id })}>Rebuild depth chart</Btn>
        </Row>
        <Grid key={id}>
          <Text label="Stadium" value={t.stadium} max={LIMITS.text} onSet={(stadium) => set({ stadium })} />
          <Pick label="Market" value={t.market} options={same(MARKETS)} onSet={(market) => set({ market })} />
          <Num label={c.level ? "Patience" : "Owner patience"} value={t.ownerPatience} range={LIMITS.share} onSet={(ownerPatience) => set({ ownerPatience })} />
          <Check label="Plays indoors" on={t.dome} onSet={(dome) => set({ dome })} />
        </Grid>
      </Slab>
      <TeamStudio key={id} c={c} t={t} set={set}
        text={<Grid><Text label="City" value={t.city} onSet={(city) => set({ city })} /><Text label="Name" value={t.name} onSet={(name) => set({ name })} /><Text label="Short name" value={t.abbr} max={4} onSet={(abbr) => set({ abbr })} /></Grid>}
        colour={<Grid><Colour label="Main color" value={t.colors[0]} onSet={(v) => set({ colors: [v, t.colors[1]] })} /><Colour label="Second color" value={t.colors[1]} onSet={(v) => set({ colors: [t.colors[0], v] })} /></Grid>} />
      <Slab title={`The stadium of the ${t.name}`}><StadiumDesigner key={id} c={c} t={t} onChange={(p) => set(p)} /></Slab>
      <Slab title="How they play">
        <Grid key={id}>
          <Pick label="Offense" value={t.offScheme} options={same(OFF_SCHEMES)} onSet={(offScheme) => set({ offScheme })} />
          <Pick label="Defense" value={t.defBase} options={same(DEF_BASES)} onSet={(defBase) => set({ defBase })} />
          <Pick label="Coverage" value={t.coverage} options={same(COVERAGES)} onSet={(coverage) => set({ coverage })} />
          <Pick label="Two-point tries" value={t.plan.twoPoint} options={same(TWO_POINT)} onSet={(twoPoint) => set({ plan: { twoPoint } })} />
          {PLAN.map(([k, label]) => <Num key={k} label={label} value={t.plan[k]} range={LIMITS.share} onSet={(v) => set({ plan: { [k]: v } })} />)}
        </Grid>
      </Slab>
    </div>
  );
}
const Colour = ({ label, value, onSet }: { label: string; value: string; onSet: (v: string) => boolean }) => <Field label={label}><HexColor label={label} value={value} onSet={onSet} /></Field>;

// ---------------------------------------------------------------------------
// Staff

function Staff({ c, apply }: Part) {
  const [where, setWhere] = useState<number>(c.userTeam);
  const [role, setRole] = useState<StaffRole>("OC");
  const pool = where < 0;
  const coaches: Array<[StaffRole, Coach | undefined]> = pool ? c.coachPool.map((x) => [x.role, x]) : STAFF_ROLES.map((r) => [r, c.teams[where].staff[r]]);
  return (
    <div className="gx-god-stack">
      <Slab title="Staff">
        <Row>
          <Pick label="Show" value={where} options={[[-1, "Coaches without a job"], ...teamOptions(c)]} onSet={setWhere} />
          <Pick label="New coach" value={role} options={same(STAFF_ROLES)} onSet={setRole} />
          <Btn small onClick={() => apply({ op: "coach.create", coach: { role, rating: 80 }, team: pool ? null : where })}>Create coach</Btn>
        </Row>
        {pool && <p className="gx-dim">Hiring a coach sends whoever holds that job on your team back here.</p>}
      </Slab>
      {coaches.map(([r, x]) => (x ? <CoachForm key={x.id} c={c} apply={apply} coach={x} pool={pool} /> : <Slab key={r} title={r}><Empty>Nobody has this job.</Empty></Slab>))}
      {!coaches.length && <Slab><Empty>Every coach has a job.</Empty></Slab>}
    </div>
  );
}
function CoachForm({ c, apply, coach: x, pool }: Part & { coach: Coach; pool: boolean }) {
  const [ask, setAsk] = useState(false);
  const set = (patch: Extract<GodEdit, { op: "coach.set" }>["patch"]) => apply({ op: "coach.set", id: x.id, patch });
  const schemes = schemesFor(x.role);
  return (
    <Slab title={`${x.role}, ${x.name}`} aside={pool ? <Btn small onClick={() => apply({ op: "coach.hire", id: x.id, team: c.userTeam })}>Hire</Btn> : <Btn small look="quiet" onClick={() => apply({ op: "coach.fire", id: x.id })}>Fire</Btn>}>
      <Grid>
        <Text label="Name" value={x.name} max={LIMITS.text} onSet={(name) => set({ name })} />
        <Pick label="Job" value={x.role} options={same(STAFF_ROLES)} onSet={(role) => set({ role })} />
        <Num label="Rating" value={x.rating} range={LIMITS.coachRating} onSet={(rating) => set({ rating })} />
        <Num label="Development" value={x.dev} range={LIMITS.coachDev} onSet={(dev) => set({ dev })} />
        <Num label="Salary, $M" value={x.salary} step={0.1} range={LIMITS.coachSalary} onSet={(salary) => set({ salary })} />
        <Num label="Age" value={x.age} range={LIMITS.coachAge} onSet={(age) => set({ age })} />
        {schemes.length > 0 && <Pick label="Scheme" value={x.scheme ?? schemes[0]} options={same(schemes)} onSet={(scheme) => set({ scheme })} />}
        <Btn small look="bad" onClick={() => setAsk(true)}>Delete coach</Btn>
      </Grid>
      {ask && <Ask label="Delete coach" bad yes="Delete" onNo={() => setAsk(false)} onYes={() => { setAsk(false); apply({ op: "coach.delete", id: x.id }); }}><p>{x.name} is removed from the game. Undo brings him back.</p></Ask>}
    </Slab>
  );
}

// ---------------------------------------------------------------------------
// Money

function Money({ c, apply }: Part) {
  const { update } = useGm();
  const [id, setId] = useState(c.userTeam);
  const dead = c.deadCap[id] ?? [];
  const capped = c.rules?.salaryCap !== false;
  return (
    <div className="gx-god-stack">
      <Slab title="The league">
        <Grid>
          <Num label="Salary cap, $M" value={c.cap} step={0.1} range={LIMITS.cap} onSet={(cap) => apply({ op: "career.set", patch: { cap } })} />
          <Check label="Teams have a salary cap" on={capped} onSet={(salaryCap) => { c.rules = validateRules({ ...c.rules, salaryCap }); update(); }} />
          <Check label="No cap for my team" on={!!c.god?.noCap} onSet={(on) => apply({ op: "god.noCap", on })} />
        </Grid>
      </Slab>
      <Slab title="One team" aside={<span>{capped && !(id === c.userTeam && c.god?.noCap) ? `${cash(capSpace(c, id))} free` : "No limit"}</span>}>
        <Row><Pick label="Team" value={id} options={teamOptions(c)} onSet={setId} /></Row>
        <Grid key={id}>
          <Num label="Extra cap room, $M" value={c.god?.relief?.[id] ?? 0} step={0.1} range={LIMITS.relief} onSet={(amount) => apply({ op: "team.relief", id, amount })} />
          {[0, 1, 2].map((i) => <Num key={i} label={`Dead money ${c.year + i}, $M`} value={dead[i] ?? 0} step={0.1} range={LIMITS.deadCap} onSet={(v) => apply({ op: "team.deadCap", id, years: Array.from({ length: Math.max(3, dead.length) }, (_, k) => (k === i ? v : dead[k] ?? 0)) })} />)}
        </Grid>
      </Slab>
      <p className="gx-dim">Contracts are on each player under Players.</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Trades

const none: TradeHalf = { players: [], picks: [] };
function Trades({ c, apply }: Part) {
  const [ids, setIds] = useState<[number, number]>([c.userTeam, c.userTeam === 0 ? 1 : 0]);
  const [gives, setGives] = useState<[TradeHalf, TradeHalf]>([none, none]);
  const empty = gives.every((g) => !g.players.length && !g.picks.length);
  const team = (s: 0 | 1, id: number) => { setIds(s ? [ids[0], id] : [id, ids[1]]); setGives(s ? [gives[0], none] : [none, gives[1]]); };
  const flip = (s: 0 | 1, k: "players" | "picks", x: number | string) => {
    const list = gives[s][k] as Array<number | string>;
    const half = { ...gives[s], [k]: list.includes(x) ? list.filter((y) => y !== x) : [...list, x] } as TradeHalf;
    setGives(s ? [gives[0], half] : [half, gives[1]]);
  };
  return (
    <div className="gx-god-stack">
      <Slab title="Force a trade" aside={<Btn small look="main" disabled={empty || ids[0] === ids[1]} onClick={() => { if (apply({ op: "trade", a: ids[0], b: ids[1], aGives: gives[0], bGives: gives[1] })) setGives([none, none]); }}>Make the trade</Btn>}>
        <p className="gx-dim">Nobody can say no, and the deadline does not matter.</p>
      </Slab>
      <div className="gx-god-pair">
        {([0, 1] as const).map((s) => (
          <Slab key={s} title={`${c.teams[ids[s]].name} send`}>
            <Pick label="Team" value={ids[s]} options={teamOptions(c).filter(([v]) => v !== ids[s ? 0 : 1])} onSet={(v) => team(s, v)} />
            <div className="gx-god-tall">
              {teamPlayers(ids[s], c.players, true).map((p) => ({ p, o: ovr(p) })).sort((a, b) => b.o - a.o).map(({ p, o }) => <Check key={p.id} label={`${o} ${p.pos} ${fullName(p)}`} on={gives[s].players.includes(p.id)} onSet={() => flip(s, "players", p.id)} />)}
              {c.picks.filter((k) => k.owner === ids[s] && k.playerId === undefined).map((k) => <Check key={pickKey(k)} label={`Pick ${pickLabel(k, c.teams)}`} on={gives[s].picks.includes(pickKey(k))} onSet={() => flip(s, "picks", pickKey(k))} />)}
            </div>
          </Slab>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// League

function PlayerPick({ c, label, value, onSet }: { c: Career; label: string; value: number | null; onSet: (id: number) => void }) {
  const [q, setQ] = useState("");
  const w = q.trim().toLowerCase();
  const hits = w.length < 2 ? [] : Object.values(c.players).filter((p) => fullName(p).toLowerCase().includes(w)).slice(0, 6);
  return (
    <div className="gx-god-find">
      <Field label={label}><input type="search" value={q} placeholder={value !== null && c.players[value] ? fullName(c.players[value]) : "Type a name"} onChange={(e) => setQ(e.target.value)} /></Field>
      {hits.map((p) => <Btn key={p.id} small look="quiet" onClick={() => { onSet(p.id); setQ(""); }}>{fullName(p)}, {p.pos}</Btn>)}
    </div>
  );
}

function League({ c, apply }: Part) {
  const [week, setWeek] = useState(Math.max(1, c.week - (c.phase === "regular" ? 1 : 0)));
  const [record, setRecord] = useState(RECORD_KEYS[0]);
  const [value, setValue] = useState(5000);
  const [who, setWho] = useState<number | null>(null);
  const [title, setTitle] = useState(`${BOWL} champions`);
  const [year, setYear] = useState(c.year);
  const [hall, setHall] = useState<number | null>(null);
  const weeks = [...new Set(c.schedule.map((g) => g.week))].sort((a, b) => a - b);
  const games = c.schedule.filter((g) => g.week === week);
  const set = (patch: Extract<GodEdit, { op: "career.set" }>["patch"]) => apply({ op: "career.set", patch });
  const held = c.records[record];
  return (
    <div className="gx-god-stack">
      <Slab title="Your career">
        <Row>
          <Btn small onClick={() => apply({ op: "heal.all" })}>Heal the whole league</Btn>
          <Btn small onClick={() => apply({ op: "morale.max" })}>Max morale everywhere</Btn>
        </Row>
        <Grid>
          <Text label="Coach name" value={c.coachName} max={40} onSet={(coachName) => set({ coachName })} />
          <Num label="Job security" value={Math.round(c.jobSecurity)} range={LIMITS.share} onSet={(jobSecurity) => set({ jobSecurity })} />
          <Num label={c.level ? "Recruiting hours this week" : "Scouting points"} value={c.scoutPoints} range={LIMITS.scoutPoints} onSet={(scoutPoints) => set({ scoutPoints })} />
          <Pick label={c.level ? "The season's goal" : "Owner's goal"} value={c.goal} options={same([...new Set([c.goal, ...goalsOf(c)])])} onSet={(goal) => set({ goal })} />
        </Grid>
      </Slab>
      <RosterFile c={c} apply={apply} />
      <ForceWins c={c} apply={apply} />
      <Slab title="Scores">
        <Row><Pick label="Week" value={week} options={weeks.map((w) => [w, String(w)] as const)} onSet={setWeek} /></Row>
        <ul className="gx-god-rows">
          {games.map((g) => {
            const why = scoreLocked(c, g);
            const r = g.result?.score;
            return (
              <li key={g.id}>
                <span>{c.teams[g.away].abbr} at {c.teams[g.home].abbr}</span>
                {why || !r ? <span className="gx-dim">{why ?? "Not played yet"}</span> : (
                  <Row>
                    <Num label={c.teams[g.away].abbr} value={r[1]} range={LIMITS.score} onSet={(away) => apply({ op: "game.score", id: g.id, home: r[0], away })} />
                    <Num label={c.teams[g.home].abbr} value={r[0]} range={LIMITS.score} onSet={(home) => apply({ op: "game.score", id: g.id, home, away: r[1] })} />
                  </Row>
                )}
              </li>
            );
          })}
        </ul>
      </Slab>
      {!c.level && <Slab title="Draft" aside={c.prospects.length > 0 && <Btn small onClick={() => apply({ op: "prospects.reveal" })}>Scout everyone fully</Btn>}>
        <p className="gx-dim">Who owns each pick. Prospects are under Players, in the draft class.</p>
        <PickOwners c={c} apply={apply} />
      </Slab>}
      <Slab title="Records">
        <ul className="gx-god-rows">{Object.entries(c.records).map(([k, r]) => <li key={k}><span>{k}: {r.value}, {r.name} ({r.year})</span><Btn small look="quiet" aria-label={`Remove ${k}`} onClick={() => apply({ op: "record.remove", key: k })}>Remove</Btn></li>)}</ul>
        <Row>
          <Pick label="Record" value={record} options={same(RECORD_KEYS)} onSet={setRecord} />
          <Num label="Value" value={value} range={[0, 99999]} onSet={setValue} />
          <Num label="Year" value={year} range={[1900, c.year]} onSet={setYear} />
          <PlayerPick c={c} label="Held by" value={who ?? held?.playerId ?? null} onSet={setWho} />
          <Btn small disabled={who === null && !held} onClick={() => apply({ op: "record.set", key: record, value, year, player: who ?? held!.playerId })}>Set record</Btn>
        </Row>
      </Slab>
      <Slab title="Trophies and Hall of Fame">
        <ul className="gx-god-rows">
          {c.trophies.map((t, i) => <li key={`${t.year}-${i}`}><span>{t.year} {t.title}</span><Btn small look="quiet" aria-label={`Remove ${t.year} ${t.title}`} onClick={() => apply({ op: "trophy.remove", index: i })}>Remove</Btn></li>)}
          {c.hallOfFame.map((h) => <li key={h.playerId}><span>{h.name}, {h.pos}, Hall of Fame {h.year}</span><Btn small look="quiet" aria-label={`Remove ${h.name}`} onClick={() => apply({ op: "hall.remove", player: h.playerId })}>Remove</Btn></li>)}
        </ul>
        <Row>
          <Field label="Trophy"><input type="text" maxLength={LIMITS.text} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          <Num label="Year" value={year} range={[1900, c.year]} onSet={setYear} />
          <Btn small disabled={!title.trim()} onClick={() => apply({ op: "trophy.add", year, title: title.trim() })}>Add trophy</Btn>
        </Row>
        <Row>
          <PlayerPick c={c} label="Player" value={hall} onSet={setHall} />
          <Btn small disabled={hall === null} onClick={() => { if (hall !== null) apply({ op: "hall.add", player: hall, year }); }}>Put him in the Hall of Fame</Btn>
        </Row>
      </Slab>
    </div>
  );
}

/** Who wins is already written: one game at a time, or a team's weeks, regular season, playoffs or whole year. */
function ForceWins({ c, apply }: Part) {
  const [team, setTeam] = useState(c.userTeam), [win, setWin] = useState<"win" | "lose">("win"), [when, setWhen] = useState<FateWhen>("season"), [from, setFrom] = useState(Math.min(18, Math.max(1, c.week))), [to, setTo] = useState(18), [every, setEvery] = useState<"this" | "every">("this");
  const open = c.schedule.filter((g) => !g.result), weeks = [...new Set(open.map((g) => g.week))].sort((a, b) => a - b);
  const [wk, setWk] = useState<number | null>(null), week = wk !== null && weeks.includes(wk) ? wk : weeks[0];
  const f = c.god?.fates, rules = f?.rules ?? [], clubs = c.teams.slice().sort((a, b) => a.city.localeCompare(b.city)).map((t) => [t.id, `${t.city} ${t.name}`] as const);
  return (
    <Slab title="Force wins" aside={(rules.length > 0 || Object.keys(f?.games ?? {}).length > 0) && <Btn small look="quiet" onClick={() => apply({ op: "fate.clear" })}>Clear everything</Btn>}>
      <p className="gx-dim">Decide games before they are played, for any team. Simulated games come out that way by themselves. In a game you coach or watch, that side plays better and better until it is ahead. A single game beats a rule, and a narrower rule beats a wider one.</p>
      <Row>
        <Pick label="Team" value={team} options={clubs} onSet={setTeam} />
        <Pick label="They" value={win} options={[["win", "Win"], ["lose", "Lose"]]} onSet={setWin} />
        <Pick label="When" value={when} options={(Object.keys(WHEN_NAME) as FateWhen[]).map((k) => [k, WHEN_NAME[k]] as const)} onSet={setWhen} />
        {when === "weeks" && <><Num label="From week" value={from} range={[1, 22]} onSet={setFrom} /><Num label="To week" value={to} range={[1, 22]} onSet={setTo} /></>}
        <Pick label="Season" value={every} options={[["this", `${c.year} only`], ["every", "Every season"]]} onSet={setEvery} />
        <Btn small look="main" onClick={() => apply({ op: "fate.add", team, win: win === "win", when, ...(when === "weeks" ? { from, to } : {}), every: every === "every" })}>Add</Btn>
      </Row>
      {rules.length > 0 && <ul className="gx-god-rows">{rules.map((r) => <li key={r.id}><span><b>{c.teams[r.team].name} {r.win ? "win" : "lose"}</b>: {r.when === "weeks" ? `weeks ${r.from} to ${r.to}` : WHEN_NAME[r.when].toLowerCase()}, {r.year ?? "every season"}</span><Btn small look="quiet" aria-label={`Remove the rule for the ${c.teams[r.team].name}`} onClick={() => apply({ op: "fate.remove", id: r.id })}>Remove</Btn></li>)}</ul>}
      {week !== undefined && <>
        <Row><Pick label="Game by game, week" value={week} options={weeks.map((w) => [w, String(w)] as const)} onSet={setWk} /></Row>
        <ul className="gx-god-rows">{open.filter((g) => g.week === week).map((g) => {
          const own = f?.year === c.year ? f.games[g.id] : undefined, side = fateOf(c, g), due = side === null ? null : side === 0 ? g.home : g.away;
          return <li key={g.id}><span>{c.teams[g.away].name} at {c.teams[g.home].name}{due !== null && own === undefined ? <i className="gx-dim">, {c.teams[due].name} by rule</i> : null}</span>
            <Choice small label={`Who wins, ${c.teams[g.away].name} at ${c.teams[g.home].name}`} value={own === g.away ? "away" : own === g.home ? "home" : "none"} options={[["away", c.teams[g.away].abbr], ["none", "Open"], ["home", c.teams[g.home].abbr]]} onChange={(v) => apply({ op: "fate.game", id: g.id, winner: v === "away" ? g.away : v === "home" ? g.home : null })} /></li>;
        })}</ul>
      </>}
    </Slab>
  );
}

/** Bring in a league somebody made elsewhere, or take this one out as a starting point. */
function RosterFile({ c, apply }: Part) {
  const [text, setText] = useState("");
  const [found, setFound] = useState<RosterPlan | null>(null);
  const [error, setError] = useState("");
  const look = (raw: string) => {
    setText(raw);
    setFound(null);
    setError("");
    if (!raw.trim()) return;
    const r = readRoster(c, raw);
    if (r.ok) setFound(r.plan);
    else setError(r.reason);
  };
  const save = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(writeRoster(c), null, 1)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `gridiron-roster-${c.year}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  return (
    <Slab title="Custom roster" aside={<Btn small onClick={save}>Save this league as a file</Btn>}>
      <p className="gx-dim">Names, colors, players and ratings for any number of teams. The easiest way to make one is to save this league, change the file, and load it here. Teams and players the file leaves out stay as they are.</p>
      <Row>
        <Field label="Roster file"><input type="file" accept=".json,application/json" onChange={(e) => { const f = e.target.files?.[0]; if (f) void f.text().then(look); }} /></Field>
      </Row>
      <Field label="Or paste it"><textarea className="gx-god-paste" rows={4} spellCheck={false} value={text} onChange={(e) => look(e.target.value)} /></Field>
      {error && <p className="gx-god-said is-bad" role="alert">{error}</p>}
      {found && (
        <Row>
          <span role="status">{found.say}</span>
          <Btn small look="main" onClick={() => { if (apply(found.edits)) look(""); }}>Load it</Btn>
        </Row>
      )}
    </Slab>
  );
}

function PickOwners({ c, apply }: Part) {
  const [orig, setOrig] = useState(c.userTeam);
  const team: Team = c.teams[orig];
  const picks = c.picks.filter((k) => k.orig === orig && k.playerId === undefined).sort((a, b) => a.year - b.year || a.round - b.round);
  return (
    <>
      <Row><Pick label="Picks that began with" value={orig} options={teamOptions(c)} onSet={setOrig} /></Row>
      {picks.length ? <Grid>{picks.map((k) => <Pick key={pickKey(k)} label={`${k.year} round ${k.round}`} value={k.owner} options={teamOptions(c)} onSet={(owner) => apply({ op: "pick.owner", key: pickKey(k), owner })} />)}</Grid> : <Empty>{`The ${team.name} have no picks left to give.`}</Empty>}
    </>
  );
}
