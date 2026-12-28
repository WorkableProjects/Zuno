import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import "@fontsource-variable/saira/wdth.css";
import { ArrowDown, ArrowUp, FlipHorizontal2, ListFilter, Star, X } from "lucide-react";
import { coverName, type DefPlayDef } from "../gmPlayCatalog";
import { gmUi } from "../gmUiSfx";
import type { DefPlan, PlayPlan } from "../sim/plan/types";
import { DecisionArt, type DecisionPicture } from "../plays/DecisionArt";
import { PlayArt, type OnField } from "../plays/PlayArt";
import {
  NO_FILTER, STANDARD_PLAN, defPlanOf, filterPlays, flippedPlay, formationOf, isOff, move, personnelOf, planOf, rowsOf, sectionsFor, situationText, suggest, TAG_LABEL, tabsFor, wantedTags,
  type PickSit, type PlayDef, type PlayFilter, type Tab, type Unit, DIRECT, MORE } from "../plays/pickList";
import type { TrickSetup } from "../plays/trickCalls";
import { movePad, pressPad } from "../../../components/navigation/padNav";
import { Glyph } from "../control/Glyph";
import { usePlayPad } from "../control/playPad";
import { anyPad, aroundCards, usePad } from "../plays/usePad";
import { defText, planText } from "../plays/words";
import "../plays/picker.css";

export { TAG_LABEL, filterPlays, situationText, suggest, wantedTags, isOff };
export type { PickSit, PlayDef, PlayFilter, Unit };

/** One idea from the coordinator. `success` is the evaluator's estimate, 0 to 1. */
export interface Suggestion {
  id: string;
  name: string;
  call: PlayDef["call"];
  score: number;
  success: number;
  why: string;
}
/** The last snap, both sides of it. */
export interface PreviousPlay {
  off: { name: string; plan?: PlayPlan };
  def: { name: string; plan?: DefPlan };
  result: string;
  /** Good, bad or neither for the team calling now. */
  good?: boolean;
}
export type PlayCounts = Record<string, { n: number; yards: number }>;
export interface AbilityHint {
  /** A player whose ability suits this play. `who` is his place in the plan, for the ring on the card. */
  good?: { text: string; who?: number };
  /** A defender whose ability beats it. */
  bad?: { text: string; who?: number };
}
/** Fourth down, the try after a touchdown, a kickoff or a challenge: the same three cards, one choice each. */
export interface PickDecision {
  kind: "fourth" | "pat" | "kickoff" | "challenge" | "penalty";
  title: string;
  text?: string;
  options: Array<{ id: string; name: string; text: string; tag?: string; art: DecisionPicture; stat?: { value: string; label: string }; disabled?: boolean; advice?: string }>;
  onChoose: (id: string) => void;
}

interface Prefs {
  starred: string[];
  recent: string[];
  tab: Partial<Record<Unit, string>>;
}
function readPrefs(key: string): Prefs {
  const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? "null") as Partial<Prefs> | null;
    return { starred: strings(raw?.starred), recent: strings(raw?.recent), tab: raw?.tab && typeof raw.tab === "object" ? raw.tab : {} };
  } catch {
    return { starred: [], recent: [], tab: {} };
  }
}

export interface PlayPickerProps<T extends PlayDef> {
  unit: Unit;
  plays: T[];
  /** Every play the coach has made, switched off or not. Left out, they are found among `plays`. */
  own?: T[];
  sit: PickSit;
  /** localStorage key for per-device favorites and recents. */
  storageKey: string;
  onPick: (p: T) => void;
  onCoordinator: () => void;
  coordinatorLabel: string;
  /** The coordinator's list, best first. Without it the tab goes by situation and shows no estimate. */
  suggestions?: Suggestion[];
  previous?: PreviousPlay;
  counts?: PlayCounts;
  abilityHint?: (p: T) => AbilityHint | null | undefined;
  decision?: PickDecision;
  /** Yards from the offense's left sideline, so the art sits on the right hash. */
  ballY?: number;
  /** Defense: the formation across the line, once it is known. */
  look?: PlayPlan;
  /** Names for the Player tab, by place in the plan. */
  playerName?: (plan: PlayPlan, i: number) => string | undefined;
  /** NFL mode: the club's own playbook, on a tab of its own. */
  club?: { name: string; ids: readonly string[] };
  /** Kicks the coach can call instead of a play, on any down. They get a tab of their own. */
  kicks?: Array<{ id: string; name: string; text: string; art: DecisionPicture; value?: string; onPick: () => void }>;
  /** How far along a trick play's setup is. */
  setup?: (p: T) => TrickSetup | null | undefined;
}

const yards = (n: number) => `${n < 0 ? "−" : ""}${Math.abs(n).toFixed(1)}`;
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export function PlayPicker<T extends PlayDef>(props: PlayPickerProps<T>) {
  return props.decision ? <Decision decision={props.decision} /> : <Picker {...props} />;
}

/** The team's own answer to who calls what: one line of reason, one key. */
function Coach({ label, name, why, success, unit, onCall }: { label: string; name?: string; why: string; success?: number; unit: Unit; onCall: () => void }) {
  return (
    <button type="button" className="gp-coach" data-key="0" aria-keyshortcuts="0" onClick={onCall}>
      <kbd>0</kbd>
      <span className="gp-coach-who">{unit === "offense" ? "Offensive" : "Defensive"} coordinator</span>
      <strong>{name ?? "Coordinator call"}</strong>
      <span className="gp-coach-why">{name ? why : label}</span>
      {success !== undefined && <span className="gp-odds"><b>{Math.round(success * 100)}%</b> success</span>}
    </button>
  );
}

function Previous({ p }: { p: PreviousPlay }) {
  return (
    <section className={`gp-prev${p.good === undefined ? "" : p.good ? " is-good" : " is-bad"}`} aria-label="Previous play">
      <h3>Previous play</h3>
      <div className="gp-prev-calls">
        <span>{p.off.plan && <PlayArt plan={p.off.plan} aspect={1.6} />}<b>{p.off.name}</b></span>
        <i aria-hidden="true">against</i>
        <span>{p.def.plan && <PlayArt plan={p.off.plan ?? STANDARD_PLAN} def={p.def.plan} aspect={1.6} />}<b>{p.def.name}</b></span>
      </div>
      <p>{p.result}</p>
    </section>
  );
}

/** Rows on either side of the one in view that are ready to be scrolled to. */
const NEAR = 3;
function Card<T extends PlayDef>({ play, plan, def, on, n, selected, starred, flipped, count, hint, setup, why, success, show, onPick, onStar, onSelect, onHover, refTo, aspect }: {
  play: T; plan: PlayPlan; def?: DefPlan; on: OnField; n: number; selected: boolean; starred: boolean; flipped: boolean; count?: { n: number; yards: number }; hint?: AbilityHint | null; setup?: TrickSetup | null; why: string; success?: number;
  /** Cards far from the one in view wait with an empty field. */
  show: boolean; onPick: () => void; onStar: () => void; onSelect: () => void; onHover: () => void; refTo: (el: HTMLButtonElement | null) => void; aspect: number;
}) {
  const id = useId();
  const off = isOff(play);
  const kind = off ? (play.call.type === "run" ? "run" : "pass") : play.call.call === "Blitz" ? "run" : "def";
  const tag = off ? (kind === "run" ? "Run" : "Pass") : play.call.call;
  const avg = count?.n ? count.yards / count.n : 0;
  const times = count?.n ? `Called ${count.n === 1 ? "once" : `${count.n} times`} today, ${yards(avg)} yards ${off ? "a play" : "allowed"}.` : "Not called today.";
  return (
    <div className={`gp-card is-${kind}${selected ? " is-sel" : ""}`}>
      <button ref={refTo} type="button" className="gp-card-btn" data-key={n} data-play={play.id} aria-keyshortcuts={String(n)} tabIndex={selected ? 0 : -1} aria-current={selected || undefined} aria-label={`${play.name}, ${tag.toLowerCase()}, ${formationOf(play)}`} aria-describedby={id} onClick={onPick} onFocus={onSelect} onPointerEnter={(e) => e.pointerType === "mouse" && onHover()}>
        <span className="gp-card-art">
          {show && <PlayArt plan={plan} def={def} on={on} aspect={aspect} animate={selected} mark={hint?.good?.who} />}
          <kbd aria-hidden="true">{n}</kbd>
          {success !== undefined && <span className="gp-odds"><b>{Math.round(success * 100)}%</b> success</span>}
        </span>
        <span className="gp-card-foot">
          <span className="gp-tag">{tag}</span>
          <strong>{play.name}</strong>
          <span className="gp-card-form">{off ? `${play.call.formation}, ${play.call.personnel}` : `${play.call.front ? `${play.call.front} front` : play.call.pkg}, ${coverName(play.call)}`}{play.origin === "custom" ? ", your play" : ""}{flipped ? ", flipped" : ""}</span>
          <span className="gp-card-num" aria-hidden="true">{count?.n ? <><b>{count.n}</b> called <b>{yards(avg)}</b> avg</> : "New today"}</span>
        </span>
        <span className="gp-note">{setup ? (
          <span className={`gp-setup${setup.ready ? " is-ready" : ""}`}><meter min={0} max={1} value={setup.level} aria-hidden="true" />{setup.ready ? "Set up. " : "Not set up. "}{setup.text}</span>
        ) : hint?.good || hint?.bad ? (
          <span className="gp-hint">
            {hint.good && <span className="is-good"><ArrowUp size={14} aria-hidden="true" />{hint.good.text}</span>}
            {hint.bad && <span className="is-bad"><ArrowDown size={14} aria-hidden="true" />{hint.bad.text}</span>}
          </span>
        ) : <span className="gp-why">{why}</span>}</span>
        <span id={id} className="gp-sr">{def ? defText(def) : planText(plan)} {times} {success !== undefined ? `Estimated to work ${Math.round(success * 100)} percent of the time.` : ""}</span>
      </button>
      <button type="button" className="gp-star" tabIndex={selected ? 0 : -1} aria-pressed={starred} aria-label={`${starred ? "Remove" : "Add"} ${play.name} ${starred ? "from" : "to"} favorites`} title="S" onClick={onStar}><Star size={17} aria-hidden="true" fill={starred ? "currentColor" : "none"} /></button>
    </div>
  );
}

function Picker<T extends PlayDef>({ unit, plays, own: given, sit, storageKey, onPick, onCoordinator, coordinatorLabel, suggestions, previous, counts, abilityHint, ballY, look, playerName, setup, club, kicks }: PlayPickerProps<T>) {
  const kicking = !!kicks?.length;
  const tabs = useMemo((): Array<[Tab, string]> => { const l = [...tabsFor(unit, club?.name)] as Array<[Tab, string]>; if (kicking) l.splice(1, 0, ["kicks", "Kicks"]); return l; }, [unit, club?.name, kicking]);
  const [prefs, setPrefs] = useState<Prefs>(() => readPrefs(storageKey));
  const [tab, setTab] = useState<Tab>(() => tabs.find(([t]) => t === prefs.tab[unit])?.[0] ?? "suggested");
  const onKicks = tab === "kicks" && kicking;
  const [filter, setFilter] = useState<PlayFilter>(NO_FILTER);
  const [open, setOpen] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [sel, setSel] = useState(0);
  const [rowInView, setRowInView] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const cards = useRef(new Map<number, HTMLButtonElement>());
  const filterBtn = useRef<HTMLButtonElement>(null);
  const uid = useId();

  const save = (next: Prefs) => {
    setPrefs(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* storage can be unavailable: favorites then last for this session only */
    }
  };

  const filtering = !!(filter.query.trim() || filter.formation || filter.personnel || filter.mine);
  const own = useMemo(() => given ?? plays.filter((p) => p.origin === "custom"), [given, plays]);
  // A search looks through everything there is, whichever tab is open, and puts your own plays first.
  const everything = useMemo(() => [...own, ...plays.filter((p) => p.origin !== "custom")], [own, plays]);
  const seeking = !!filter.query.trim() || filter.mine;
  const kept = useMemo(() => filterPlays(seeking || tab === "mine" ? everything : plays, filter), [everything, plays, filter, seeking, tab]);
  const ideas = useMemo(() => {
    const m = new Map<string, { why: string; success?: number }>();
    if (suggestions?.length) {
      const order: T[] = [];
      for (const s of suggestions) {
        const base = plays.find((p) => p.id === s.id);
        if (!base) continue;
        order.push(base);
        m.set(base.id, { why: s.why, success: s.success });
      }
      return { order, m };
    }
    const got = suggest(plays, sit);
    for (const g of got) m.set(g.play.id, { why: g.why.length ? `Fits ${g.why.map((t) => TAG_LABEL[t].toLowerCase()).join(" and ")}.` : g.play.tagline });
    return { order: got.map((g) => g.play), m };
  }, [suggestions, plays, sit]);

  const sections = useMemo(() => {
    if (tab === "kicks") return [];
    if (tab === "suggested" && !filtering) return [{ name: suggestions?.length ? "Coordinator's list" : "For this situation", plays: ideas.order }];
    if (tab === "club" && !seeking) return [{ name: `What the ${club?.name} are known for`, plays: (club?.ids ?? []).flatMap((id) => kept.filter((p) => p.id === id)) }];
    if (tab === "suggested" || (seeking && tab !== "mine")) return [{ name: "Matches", plays: kept }];
    return sectionsFor(tab, kept, prefs.starred, prefs.recent, playerName).filter((s) => s.plays.length);
  }, [club, tab, filtering, seeking, suggestions, ideas, kept, prefs.starred, prefs.recent, playerName]);
  const rows = useMemo(() => rowsOf(sections), [sections]);
  const flat = useMemo(() => rows.flatMap((r) => r.plays), [rows]);
  const at = Math.min(sel, Math.max(0, flat.length - 1));
  const row = Math.max(0, rows.findIndex((r) => at >= r.first && at < r.first + r.plays.length));

  // The art is framed for the shape the cards really have.
  const [aspect, setAspect] = useState(1.95);
  useEffect(() => {
    const box = list.current;
    if (!box || typeof ResizeObserver === "undefined") return;
    const see = () => {
      const a = box.querySelector(".gp-card-art");
      if (a?.clientHeight) setAspect(Math.round((a.clientWidth / a.clientHeight) * 20) / 20);
    };
    const o = new ResizeObserver(see);
    o.observe(box);
    see();
    return () => o.disconnect();
  }, []);

  // Where a key press is taking the list. Until it arrives, the rows it passes are not the coach's doing.
  const heading = useRef<{ row: number; until: number } | null>(null);
  const showRow = useCallback((r: number, near = true) => {
    const box = list.current;
    const el = box?.children[r] as HTMLElement | undefined;
    if (!box || !el) return;
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    heading.current = { row: r, until: performance.now() + 900 };
    box.scrollTo({ top: el.offsetTop - box.offsetTop, behavior: near && !calm ? "smooth" : "auto" });
  }, []);
  const wanted = useRef<number | null>(null);
  useEffect(() => { if (wanted.current === null) return; const el = cards.current.get(wanted.current); if (el) { wanted.current = null; el.focus({ preventScroll: true }); } });
  const select = (i: number, focus = true) => {
    setSel(i);
    const r = rows.findIndex((x) => i >= x.first && i < x.first + x.plays.length);
    setRowInView(Math.max(0, r));
    if (r !== row || rowInView !== r) showRow(r, Math.abs(r - rowInView) < 4);
    if (!focus) return;
    // A card further away is only built once its row is near: it gets the focus as soon as it is there.
    const el = cards.current.get(i);
    if (el) el.focus({ preventScroll: true }); else wanted.current = i;
  };
  /**
   * Pointing at a card marks it and nothing more. Cards also slide under a pointer that is not moving, when the list scrolls
   * or a menu above it closes, and that must never send the list anywhere.
   */
  const hover = (i: number) => {
    if (i === at || (heading.current && performance.now() < heading.current.until)) return;
    setSel(i);
  };
  const changeTab = (t: Tab) => {
    setTab(t);
    setSel(0);
    setRowInView(0);
    if (list.current) list.current.scrollTop = 0;
    save({ ...prefs, tab: { ...prefs.tab, [unit]: t } });
  };
  // Play type and formation have tabs of their own. The other ways to look through the book share one, which opens the one used last.
  const direct = DIRECT[unit], main = (t: Tab) => ["suggested", "starred", "club", "kicks", "mine"].includes(t) || direct.includes(t);
  const views = tabs.filter(([t]) => !main(t));
  const lastView = useRef<Tab>(views[0]?.[0] ?? "situation");
  const inMore = !main(tab);
  if (inMore) lastView.current = tab;
  const named = (t: Tab) => tabs.filter(([x]) => x === t);
  const front: Array<[Tab, string]> = [...named("suggested"), ...named("starred"), ...named("club"), ...direct.flatMap(named), ...named("mine"), ...named("kicks"), [lastView.current, MORE]];
  const stepTab = (by: number) => changeTab(front[(front.findIndex(([t]) => t === tab) + by + front.length) % front.length][0]);
  const setF = (p: Partial<PlayFilter>) => {
    setFilter({ ...filter, ...p });
    setSel(0);
    setRowInView(0);
    if (list.current) list.current.scrollTop = 0;
  };
  /** To the next heading (Shotgun, I-Form, Inside Run...), or back to the one before. */
  const jump = (to: number, focus = false) => { const r = rows.find((x) => x.section === (to + sections.length) % Math.max(1, sections.length)); if (r) select(r.first, focus); };
  const pick = (p: T | undefined) => {
    if (!p) return;
    gmUi("lockIn");
    save({ ...prefs, recent: [p.id, ...prefs.recent.filter((x) => x !== p.id)].slice(0, 9) });
    onPick(flipped ? flippedPlay(p) : p);
  };
  const star = (p: T | undefined) => p && save({ ...prefs, starred: prefs.starred.includes(p.id) ? prefs.starred.filter((x) => x !== p.id) : [...prefs.starred, p.id] });
  const canFlip = unit === "offense";

  const section = rows[rowInView]?.section ?? 0;
  /** Everything a key or a controller button can ask for. Returns false when it is not ours. */
  const act = (key: string): boolean => {
    if (onKicks && /^[1-3]$/.test(key)) kicks![Number(key) - 1]?.onPick();
    else if (/^[1-3]$/.test(key)) pick(rows[rowInView]?.plays[Number(key) - 1]);
    else if (key === "0") onCoordinator();
    else if (key === "ArrowLeft" || key === "ArrowRight" || key === "ArrowUp" || key === "ArrowDown") select(move(rows, at, key.slice(5).toLowerCase() as "left"));
    else if (key === "Enter") pick(flat[at]);
    else if (key === "q") stepTab(-1);
    else if (key === "e") stepTab(1);
    else if (key === "[" || key === "]") jump(section + (key === "]" ? 1 : -1), true);
    else if (key === "f" && canFlip) setFlipped((x) => !x);
    else if (key === "s") star(flat[at]);
    else if (key === "/") setOpen(true);
    else if (key === "Escape" && (open || filtering)) {
      if (open) { setOpen(false); filterBtn.current?.focus(); }
      else setF(NO_FILTER);
    } else return false;
    return true;
  };
  const latest = useRef(act);
  latest.current = act;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (typing(t)) {
        if (e.key !== "Escape") return;
      } else if (t?.closest?.("[role=dialog],[role=alertdialog]") && !t.closest(".gp-picker")) return;
      // A focused button answers Enter itself, and tabs use their own arrows.
      if (e.key === "Enter" && t?.closest("button,a,summary")) return;
      if (e.key.startsWith("Arrow") && t?.closest("[role=tablist]")) return;
      if (!latest.current(e.key.length === 1 ? e.key.toLowerCase() : e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  usePad((k) => {
    if (aroundCards(k, list.current, row === 0 || onKicks)) return;
    if (onKicks && (k === "a" || k === "left" || k === "right" || k === "down")) { if (k === "a" && list.current?.contains(document.activeElement)) pressPad(); else movePad(k === "a" ? "down" : k, list.current!); return; }
    const key = { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown", a: "Enter", b: "Escape", x: "f", y: "s", lb: "q", rb: "e", lt: "[", rt: "]", start: "0" }[k];
    latest.current(key);
  });
  // With a controller in hand the first card is where he starts, not whatever was pressed last.
  const pad = usePlayPad();
  useEffect(() => { if (anyPad()) list.current?.querySelector<HTMLElement>(".is-sel button, .gp-kick")?.focus({ preventScroll: true }); }, []);
  // The heading he is in is always in sight.
  const heads = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = heads.current, el = box?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (box && el) box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2 });
  }, [section, tab, sections.length]);

  const onScroll = () => {
    const box = list.current;
    if (!box) return;
    // Every row is as tall as the first one, so nobody has to be measured for it.
    const tall = (box.firstElementChild as HTMLElement | null)?.offsetHeight || 1, best = Math.min(box.children.length - 1, Math.round(box.scrollTop / tall)), gap = Math.abs(best * tall - box.scrollTop);
    const h = heading.current;
    if (h && performance.now() < h.until) {
      if (best === h.row && gap < 4) heading.current = null;
      return;
    }
    if (best === rowInView || !rows[best]) return;
    setRowInView(best);
    // Swiping to a row takes the selection with it.
    if (gap < 4) setSel(rows[best].first + Math.min(at - (rows[row]?.first ?? 0), rows[best].plays.length - 1));
  };

  const on: OnField = { los: sit.ballOn, toGo: sit.dist, ballY };
  const plan = look ?? STANDARD_PLAN;
  const top = suggestions?.[0];
  const empty = filtering ? "No plays match. Clear the filters to see them all." : tab === "mine" ? `You have not made any ${unit === "offense" ? "plays" : "defensive calls"} yet. Draw one in the Playbook between games, and it will be here.` : tab === "starred" ? "No favorites yet. Press S on a play to keep it here." : tab === "recent" ? "Plays you call show up here." : "Nothing here.";
  const forms = [...new Set(plays.map(formationOf))];
  const pers = [...new Set(plays.map(personnelOf))];
  const mine = own.length;

  return (
    <div className="gp gp-picker" data-unit={unit}>
      <div className="gp-top">
        <Coach label={coordinatorLabel} name={top?.name} why={top?.why ?? ""} success={top?.success} unit={unit} onCall={onCoordinator} />
        {previous && <Previous p={previous} />}
      </div>
      <div className="gp-deck">
        <div className="gp-bar">
          <button type="button" className="gp-step" aria-label="Previous tab" title="Q" onClick={() => stepTab(-1)}><kbd>Q</kbd></button>
          <div className="gp-tabs" role="tablist" aria-label={`${unit === "offense" ? "Offensive" : "Defensive"} play lists`}>
            {front.map(([t, l], i) => (
              <button key={t} type="button" role="tab" id={`${uid}-${t}`} aria-selected={tab === t} aria-controls={`${uid}-panel`} tabIndex={tab === t ? 0 : -1} onClick={() => changeTab(t)} onKeyDown={(e) => {
                const to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 + front.length : e.key === "Home" ? 0 : e.key === "End" ? front.length - 1 : -1;
                if (to < 0) return;
                e.preventDefault();
                const next = front[to % front.length][0];
                changeTab(next);
                document.getElementById(`${uid}-${next}`)?.focus();
              }}>{l}{t === "mine" && mine > 0 && <small className="gp-tabn">{mine}</small>}</button>
            ))}
          </div>
          <label className="gp-tabpick"><span className="gp-sr">Play list</span><select value={tab} onChange={(e) => changeTab(e.target.value as Tab)}>{tabs.map(([t, l]) => <option key={t} value={t}>{l}</option>)}</select></label>
          <button type="button" className="gp-step" aria-label="Next tab" title="E" onClick={() => stepTab(1)}><kbd>E</kbd></button>
          <span className="gp-gap" />
          {canFlip && <button type="button" className="gp-tool" aria-pressed={flipped} aria-keyshortcuts="F" onClick={() => setFlipped(!flipped)}><FlipHorizontal2 size={17} aria-hidden="true" /><span>Flip</span><kbd>F</kbd></button>}
          <button ref={filterBtn} type="button" className="gp-tool" aria-expanded={open} aria-controls={`${uid}-filters`} aria-pressed={filtering} onClick={() => setOpen(!open)}><ListFilter size={17} aria-hidden="true" /><span>{filtering ? `Filtered, ${kept.length}` : "Search and filter"}</span></button>
        </div>
        {open && (
          <div className="gp-filters" id={`${uid}-filters`} role="group" aria-label="Search and filters">
            <label>Search plays<input autoFocus type="search" value={filter.query} placeholder="Name, concept or formation" onChange={(e) => setF({ query: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" || e.key === "ArrowDown") { e.preventDefault(); select(0); } }} /></label>
            <label>{unit === "offense" ? "Formation" : "Package"}<select value={filter.formation} onChange={(e) => setF({ formation: e.target.value })}><option value="">{unit === "offense" ? "Any formation" : "Any package"}</option>{forms.map((f) => <option key={f}>{f}</option>)}</select></label>
            <label>{unit === "offense" ? "Personnel" : "Call type"}<select value={filter.personnel} onChange={(e) => setF({ personnel: e.target.value })}><option value="">{unit === "offense" ? "Any personnel" : "Any call"}</option>{pers.map((f) => <option key={f}>{f}</option>)}</select></label>
            <label className="gp-check"><input type="checkbox" checked={filter.mine} onChange={(e) => setF({ mine: e.target.checked })} />Your own plays ({mine})</label>
            <button type="button" className="gp-tool" onClick={() => { setF(NO_FILTER); setOpen(false); filterBtn.current?.focus(); }}><X size={17} aria-hidden="true" /><span>{filtering ? "Clear and close" : "Close"}</span></button>
          </div>
        )}
        {inMore && <div className="gp-views" role="group" aria-label="More ways to look">{views.map(([t, l]) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => changeTab(t)}>{l}</button>)}</div>}
        <div className="gp-where">
          {sections.length > 1 ? (
            <div className="gp-heads" role="group" aria-label="Jump to" ref={heads}>{sections.map((x, i) => <button key={x.name} type="button" aria-pressed={i === section} onClick={() => jump(i)}>{x.name} <small>{x.plays.length}</small></button>)}</div>
          ) : <strong>{sections[0]?.name}{tab === "suggested" && !filtering && !suggestions?.length ? `: ${situationText(sit)}` : ""}</strong>}
          <span>{rows.length > 1 ? `Row ${rowInView + 1} of ${rows.length}` : ""}</span>
        </div>
        <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-${tab}`} className="gp-list" ref={list} onScroll={onScroll} tabIndex={-1}>
          {onKicks && <div className="gp-row gp-kicks" role="group" aria-label="Kicks">{kicks!.map((k, i) => (
            <button key={k.id} type="button" className="gp-kick" onClick={k.onPick}><DecisionArt picture={k.art} /><span><kbd aria-hidden="true">{i + 1}</kbd><b>{k.name}</b>{k.value && <em>{k.value}</em>}</span><small>{k.text}</small></button>
          ))}</div>}
          {!flat.length && !onKicks && <p className="gp-empty" role="status">{empty}</p>}
          {rows.map((r, ri) => (
            <div key={ri} className="gp-row" role="group" aria-label={`${sections[r.section].name}, row ${ri + 1} of ${rows.length}`}>
              {/* Only what is in sight and the rows next to it are built. The others keep their place, so that a book of three hundred plays opens like one of ten. */}
              {Math.abs(ri - rowInView) < NEAR && r.plays.map((p, k) => {
                const i = r.first + k;
                const idea = tab === "suggested" && !filtering ? ideas.m.get(p.id) : undefined;
                const shown = isOff(p) ? planOf(p, flipped) : plan;
                return (
                  <Card key={p.id} play={p} plan={shown} def={isOff(p) ? undefined : defPlanOf(p as DefPlayDef, plan)} on={on} n={k + 1} selected={i === at} starred={prefs.starred.includes(p.id)} flipped={flipped && isOff(p)} count={counts?.[p.id]} hint={abilityHint?.(p)} setup={isOff(p) && p.group === "Trick" ? setup?.(p) : undefined}
                    why={idea?.why ?? p.tagline} success={idea?.success} show onPick={() => pick(p)} onStar={() => star(p)} onSelect={() => i !== at && select(i, false)} onHover={() => hover(i)} aspect={aspect} refTo={(el) => { if (el) cards.current.set(i, el); else cards.current.delete(i); }} />
                );
              })}
            </div>
          ))}
        </div>
        <Keys flip={canFlip} pad={pad} />
      </div>
    </div>
  );
}

function Keys({ flip, pad }: { flip: boolean; pad: boolean }) {
  if (pad) return (
    <p className="gp-keys" aria-hidden="true">
      <span><Glyph k="cross" size={20} /> call</span>{flip && <span><Glyph k="square" size={20} /> flip</span>}<span><Glyph k="triangle" size={20} /> favorite</span><span><Glyph k="l1" size={20} /><Glyph k="r1" size={20} /> tabs</span><span><Glyph k="l2" size={20} /><Glyph k="r2" size={20} /> next group</span><span><Glyph k="options" size={20} /> coordinator</span><span><Glyph k="up" size={20} /> from the top row for timeouts and orders</span>
    </p>
  );
  return (
    <p className="gp-keys" aria-hidden="true">
      <span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> call</span><span><kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> call selected</span>{flip && <span><kbd>F</kbd> flip</span>}<span><kbd>S</kbd> favorite</span><span><kbd>[</kbd><kbd>]</kbd> next group</span><span><kbd>/</kbd> search</span>
    </p>
  );
}

function Decision({ decision: d }: { decision: PickDecision }) {
  const open = d.options.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0);
  const advised = d.options.findIndex((o) => o.advice && !o.disabled);
  const [sel, setSel] = useState(advised >= 0 ? advised : (open[0] ?? 0));
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const act = (key: string): boolean => {
    const chosen = /^[0-9]$|^Enter$/.test(key) ? d.options[key === "Enter" ? sel : key === "0" ? advised : Number(key) - 1] : undefined;
    if (chosen && !chosen.disabled) gmUi("lockIn");
    if (/^[1-9]$/.test(key) && d.options[Number(key) - 1]) { if (!d.options[Number(key) - 1].disabled) d.onChoose(d.options[Number(key) - 1].id); }
    else if (key === "0" && advised >= 0) d.onChoose(d.options[advised].id);
    else if (/^Arrow/.test(key)) {
      const k = open.indexOf(sel) + (key === "ArrowLeft" || key === "ArrowUp" ? -1 : 1);
      const to = open[Math.max(0, Math.min(open.length - 1, k))];
      setSel(to);
      refs.current[to]?.focus();
    } else if (key === "Enter") { if (d.options[sel] && !d.options[sel].disabled) d.onChoose(d.options[sel].id); }
    else return false;
    return true;
  };
  const latest = useRef(act);
  latest.current = act;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || typing(t) || (e.key === "Enter" && t?.closest("button,a"))) return;
      if (t?.closest?.("[role=dialog],[role=alertdialog]") && !t.closest(".gp-picker")) return;
      if (!latest.current(e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  const box = useRef<HTMLDivElement>(null);
  usePad((k) => { if (aroundCards(k, box.current, true)) return; const key = { left: "ArrowLeft", right: "ArrowRight", up: "", down: "", a: "Enter", b: "", x: "", y: "", lb: "", rb: "", lt: "", rt: "", start: "0" }[k]; if (key) latest.current(key); });
  return (
    <div className="gp gp-picker is-decision" data-decision={d.kind}>
      <div className="gp-deck">
        <header className="gp-ask"><h2>{d.title}</h2>{d.text && <p>{d.text}</p>}</header>
        <div className="gp-list" ref={box}>
          <div className="gp-row" data-count={d.options.length} role="group" aria-label={d.title}>
            {d.options.map((o, i) => (
              <div key={o.id} className={`gp-card is-choice${i === sel ? " is-sel" : ""}${o.disabled ? " is-off" : ""}`}>
                <button ref={(el) => { refs.current[i] = el; }} type="button" className="gp-card-btn" data-key={i + 1} data-option={o.id} aria-keyshortcuts={String(i + 1)} disabled={o.disabled} aria-current={i === sel || undefined} onClick={() => d.onChoose(o.id)} onFocus={() => setSel(i)} onPointerEnter={(e) => e.pointerType === "mouse" && !o.disabled && setSel(i)}>
                  <span className="gp-card-art"><DecisionArt picture={o.art} live={i === sel} /><kbd aria-hidden="true">{i + 1}</kbd>{o.stat && <span className="gp-odds"><b>{o.stat.value}</b> {o.stat.label}</span>}</span>
                  <span className="gp-card-foot">{o.tag && <span className="gp-tag">{o.tag}</span>}<strong>{o.name}</strong><span className="gp-card-form">{o.text}</span></span>
                  {advised >= 0 && <span className="gp-why is-advice">{o.advice && <><kbd aria-hidden="true">0</kbd> {o.advice}</>}</span>}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

