/** Draws a play or a defense: drag anyone, pass the ball around on a timeline, and test it in the real engine. */
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import "@fontsource-variable/saira/wdth.css";
import { ArrowDown, ArrowUp, Check, Copy, FlipHorizontal2, Pause, Play, Redo2, TriangleAlert, Undo2, X } from "lucide-react";
import { NAME_MAX, STANDARD_LOOK, TAGLINE_MAX, createCustomPlay, DEF_BLITZES, DEF_COVERS, DEF_FRONTS, DEF_STUNTS, defPlanFromFields, fitNamed, namedOf, planFromFields, updateCustomPlay, type CustomPlay, type CustomPlayDraft, type NamedDef } from "../gmCustomPlays";
import { coverName, DEF_CATALOG, FORMATION_PERSONNEL, OFF_CATALOG, PERSONNEL_LABEL, TRICK_CATALOG } from "../gmPlayCatalog";
import { gmUi } from "../gmUiSfx";
import type { RouteName } from "../gmRoutes";
import type { Career, Coverage, DefBlitz, DefCall, DefStunt, Formation } from "../gmTypes";
import { buildPlan, checkDefense, flip, flipDefense } from "../sim/plan/build";
import type { DefPlan, OffJob, PlanIssue, PlayPlan, Pt } from "../sim/plan/types";
import { artOf, frameOf, spotAt, trim, type Frame } from "./art";
import { BallTrack, canTake, giveTo, type Pick } from "./BallTrack";
import {
  MOTION_NAMES, addPoint, adviceFor, blockJob, changeDef, copyRoute, describeDef, holderOf, isLine, moveDef, moveJob, moveMan, moveShow, onField, pathKey, ptsOf, reform, repair, repairDef, setDefJob, setJob, setMotion, setMotionPts, setPts, setReads, setRoute,
} from "./editPlan";
import { CLOSE, FieldCanvas, WHOLE, type Handle } from "./FieldCanvas";
import { defPlanOf, planOf } from "./pickList";
import { arrivals, useWalk } from "./useWalk";
import { QbOrdersForm } from "../screens/QbCall";
import { describePlan } from "./planData";
import { DefenseArt, Football, Lines, Swaps } from "./PlayArt";
import { SpecialEditor } from "./SpecialEditor";
import { MotionPanel } from "./MotionPanel";
import { TestPanel } from "./TestPanel";
import { LOOKS, MOVES, TRICK_KIT, addTrick, lineUp, setMove } from "./tricks";
import { ROUTE_LABEL, defJobText, defName, jobText, routeName, spotMark, spotName } from "./words";
import { routePts } from "../sim/plan/build";
import "./picker.css";
import "./editor.css";

export interface PlayEditorProps {
  draft: CustomPlayDraft;
  /** Set when changing a play that already exists. */
  editingId?: string;
  customs: readonly CustomPlay[];
  career?: Career | null;
  onSave: (plays: CustomPlay[], play: CustomPlay) => void;
  onCancel: () => void;
  onDirty?: (dirty: boolean) => void;
}

type Doc = PlayPlan | DefPlan;
/** Every change can be taken back. A drag counts as one change. */
export function useHistory<T>(first: T) {
  const [h, setH] = useState<{ past: T[]; now: T; next: T[]; live: T | null }>({ past: [], now: first, next: [], live: null });
  const set = useCallback((v: T) => setH((x) => (v === x.now ? { ...x, live: null } : { past: [...x.past.slice(-99), x.now], now: v, next: [], live: null })), []);
  const preview = useCallback((v: T) => setH((x) => ({ ...x, live: v })), []);
  const drop = useCallback(() => setH((x) => (x.live === null || x.live === x.now ? { ...x, live: null } : { past: [...x.past.slice(-99), x.now], now: x.live, next: [], live: null })), []);
  const undo = useCallback(() => setH((x) => (x.past.length ? { past: x.past.slice(0, -1), now: x.past[x.past.length - 1], next: [x.now, ...x.next], live: null } : x)), []);
  const redo = useCallback(() => setH((x) => (x.next.length ? { past: [...x.past, x.now], now: x.next[0], next: x.next.slice(1), live: null } : x)), []);
  return { doc: h.live ?? h.now, now: h.now, set, preview, drop, undo, redo, canUndo: h.past.length > 0, canRedo: h.next.length > 0 };
}

const firstPlan = (d: CustomPlayDraft): PlayPlan => d.plan ?? planFromFields({ name: d.name, formation: d.formation ?? "Shotgun", personnel: d.personnel ?? "11", type: d.type ?? "medium", concept: d.concept ?? "Dig", gap: d.gap, side: d.side ?? 1, routes: d.routes });
/**
 * The defense being edited: the drawing, the names that go with it, and the call and shell it was built as. Kept together
 * so undo takes back all three. `built` stops counting once the drawing is changed by hand.
 */
type DefDoc = DefPlan & { named?: NamedDef; built?: { players: string; call: DefCall; shell: Coverage } };
const defDoc = (plan: DefPlan, named: NamedDef, call: DefCall, shell: Coverage): DefDoc => ({ ...plan, named, built: { players: JSON.stringify(plan.players), call, shell } });
const firstDef = (d: CustomPlayDraft): DefDoc => {
  const call = { pkg: d.pkg ?? "Nickel", call: d.call ?? "Zone", shell: d.shell ?? "Cover 3", ...namedOf(d) } as const;
  return defDoc(d.defPlan ?? defPlanFromFields({ name: d.name, ...call }), namedOf(d), call.call, call.shell);
};
/** What the quick simulation and the lists will be told about a drawing. */
function described(d: DefDoc): { call: DefCall; shell: Coverage } & NamedDef {
  if (d.built && JSON.stringify(d.players) === d.built.players) return { call: d.built.call, shell: d.built.shell, ...d.named };
  return { ...describeDef(d), ...fitNamed(d, d.named ?? {}) };
}
const BLITZ_NAMES: Record<DefBlitz, string> = { "a-gap": "A gap", "double-a": "Double A gap", sam: "Strong backer", edge: "Weak edge", corner: "Corner", nickel: "Nickel", safety: "Safety", overload: "Overload", fire: "Fire zone", sim: "Sim (drops a lineman)", run: "Run blitz" };
const STUNT_NAMES: Record<DefStunt, string> = { tex: "Tackles first, ends loop", et: "Ends first, tackles loop", twist: "Tackles cross", pinch: "Pinch inside", "slant-strong": "Slant strong", "slant-weak": "Slant weak" };
const QUICK: RouteName[] = ["go", "post", "corner", "dig", "curl", "out", "slant", "hitch", "drag", "flat", "wheel", "bubble"];

type View = "fit" | "whole" | "back";
/** The shape the field's box really has, and how much of it the buttons along its bottom edge cover. */
export function useShape() {
  const box = useRef<HTMLDivElement>(null);
  const [aspect, setAspect] = useState(1.9);
  /** How much of the box the buttons along its bottom edge cover. */
  const [low, setLow] = useState(0.12);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const see = () => { if (el.clientHeight <= 40) return; setAspect(Math.round((el.clientWidth / el.clientHeight) * 50) / 50); setLow(Math.round((52 / el.clientHeight) * 50) / 50); };
    const o = new ResizeObserver(see);
    o.observe(el);
    see();
    return () => o.disconnect();
  }, []);
  return { box, aspect, low };
}
/** The part of the field on screen: close around the play as it stands, in the shape the box really has. It holds still during a drag. */
function useFrame(view: View, still: PlayPlan, def?: DefPlan | null): { box: React.RefObject<HTMLDivElement | null>; f: Frame } {
  const { box, aspect, low } = useShape();
  const f = useMemo(() => {
    if (view === "fit") {
      // The play is fitted into what is left above the buttons.
      const g = frameOf(still, aspect / (1 - low), def ?? undefined);
      const h = g.h / (1 - low);
      return { ...g, y: g.y - (h - g.h), h };
    }
    const base = view === "back" ? CLOSE : { ...WHOLE, y: Math.min(WHOLE.y, ...still.players.map((p) => p.at.y - 1.6)) };
    const [w, high] = base.w / base.h > aspect ? [base.w, base.w / aspect] : [base.h * aspect, base.h];
    return { x: base.x - (w - base.w) / 2, y: base.y, w, h: high };
  }, [view, still, aspect, low, def]);
  return { box, f };
}
const VIEWS: Array<[View, string]> = [["fit", "Fit the play"], ["whole", "Whole field"], ["back", "Backfield"]];
const ViewPick = ({ view, set, back = true }: { view: View; set: (v: View) => void; back?: boolean }) => (
  <div className="gp-zoom" role="group" aria-label="How much of the field to show">{VIEWS.filter(([v]) => back || v !== "back").map(([v, l]) => <button key={v} type="button" aria-pressed={view === v} onClick={() => set(v)}>{l}</button>)}</div>
);

/** The shape of a route, small enough for a button. */
function RouteIcon({ name }: { name: RouteName }) {
  const pts = routePts(name, { x: 9, y: -0.8 }, 1);
  const top = Math.max(8, ...pts.map((p) => p.y));
  const k = 17 / top;
  return <svg viewBox="0 0 22 22" width={22} height={22} aria-hidden="true"><path d={[{ x: 9, y: 0 }, ...pts].map((p, i) => `${i ? "L" : "M"}${Math.min(21, Math.max(1, 13 + (p.x - 9) * k * (name === "drag" ? 0.55 : 1))).toFixed(1)} ${Math.min(21, 19.5 - p.y * k).toFixed(1)}`).join("")} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export function PlayEditor(props: PlayEditorProps) {
  if (props.draft.unit === "special") return <SpecialEditor {...props} />;
  return props.draft.unit === "offense" ? <OffEditor {...props} /> : <DefEditor {...props} />;
}

export interface Details {
  name: string;
  tagline: string;
  enabled: boolean;
  aiEligible: boolean;
}
export type Pane = "man" | "motion" | "play" | "test";

/** The parts both editors share: name, undo, the field, the rules line, and three panels beside it. */
export function Shell({ unit, details, setDetails, errors, h, onFlip, onSave, dirty, onCancel, editing, start, field, under, issues, good, pane, setPane, manTitle, man, motion, play, test }: {
  unit: "offense" | "defense" | "special"; details: Details; setDetails: (d: Partial<Details>) => void; errors: Record<string, string>; h: { undo: () => void; redo: () => void; canUndo: boolean; canRedo: boolean };
  onFlip: () => void; onSave: () => void; dirty: boolean; onCancel: () => void; editing: boolean; start: ReactNode; field: ReactNode; under?: ReactNode;
  issues: Array<{ issue: PlanIssue; fix: { label: string; run: () => void } | null; show?: () => void }>; good: string;
  pane: Pane; setPane: (p: Pane) => void; manTitle: string; man: ReactNode; motion?: ReactNode; play: ReactNode; test: ReactNode;
}) {
  const uid = useId();
  const [leaving, setLeaving] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const keys = useRef(h);
  keys.current = h;
  // The whole editor fits the window: the field gives way first, so the ball's controls and the panels never fall off the bottom.
  useEffect(() => {
    const fit = () => {
      const el = root.current;
      if (!el) return;
      let y = 0;
      for (let o: HTMLElement | null = el; o; o = o.offsetParent as HTMLElement | null) y += o.offsetTop;
      const scroller = el.closest<HTMLElement>("[data-scroll], main") ?? document.documentElement;
      el.style.setProperty("--ed-high", `${Math.max(520, window.innerHeight - Math.min(260, Math.max(0, scroller === document.documentElement ? y : el.getBoundingClientRect().top + scroller.scrollTop)) - 6)}px`);
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "z") return;
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA)$/.test(t.tagName) && (t as HTMLInputElement).type !== "range") return;
      e.preventDefault();
      if (e.shiftKey) keys.current.redo();
      else keys.current.undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const tabs: Array<[Pane, string]> = [["man", manTitle], ...(motion ? [["motion", "Motion"] as [Pane, string]] : []), ["play", unit === "offense" || unit === "special" ? "Whole play" : "Whole call"], ["test", "Test it"]];
  return (
    <div className="gp gp-ed" ref={root}>
      <header className="gp-ed-head">
        <label className="gp-ed-name"><span>Name</span><input value={details.name} maxLength={NAME_MAX + 8} autoComplete="off" aria-invalid={!!errors.name} aria-describedby={errors.name ? `${uid}-name` : undefined} onChange={(e) => setDetails({ name: e.target.value })} /></label>
        {start}
        <div className="gp-ed-tools">
          <button type="button" className="gp-tool" onClick={h.undo} disabled={!h.canUndo} aria-keyshortcuts="Control+Z"><Undo2 size={17} aria-hidden="true" /><span>Undo</span></button>
          <button type="button" className="gp-tool" onClick={h.redo} disabled={!h.canRedo} aria-keyshortcuts="Control+Shift+Z"><Redo2 size={17} aria-hidden="true" /><span>Redo</span></button>
          <button type="button" className="gp-tool" onClick={onFlip}><FlipHorizontal2 size={17} aria-hidden="true" /><span>Flip</span></button>
        </div>
        <div className="gp-ed-save">
          <button type="button" className="gp-tool" onClick={() => (dirty ? setLeaving(true) : onCancel())}>Cancel</button>
          <button type="button" className="gp-go" onClick={onSave}>{editing ? "Save changes" : unit === "defense" ? "Save call" : "Save play"}</button>
        </div>
      </header>
      {Object.entries(errors).length > 0 && <p id={`${uid}-name`} className="gp-ed-error" role="alert">{Object.values(errors)[0]}</p>}
      {leaving && (
        <div className="gp-ed-leave" role="alertdialog" aria-label="Leave without saving">
          <p>Leave without saving your changes?</p>
          <button type="button" autoFocus className="gp-tool" onClick={() => setLeaving(false)}>Keep editing</button>
          <button type="button" className="gp-tool" onClick={onCancel}>Discard changes</button>
        </div>
      )}
      <div className="gp-ed-body">
        <div className="gp-ed-main">
          {field}
          <div className="gp-rules" role="status">
            {issues.length ? issues.slice(0, 3).map(({ issue, fix, show }, i) => (
              <p key={i} className="is-bad"><TriangleAlert size={17} aria-hidden="true" /><span>{issue.message} {!fix && issue.fix}</span>{show && <button type="button" className="gp-link" onClick={show}>Show him</button>}{fix && <button type="button" className="gp-tool" onClick={fix.run}>{fix.label}</button>}</p>
            )) : <p><Check size={17} aria-hidden="true" /><span>{good}</span></p>}
          </div>
          {under}
        </div>
        <aside className="gp-ed-side">
          <div className="gp-ed-tabs" data-n={tabs.length} role="tablist" aria-label="Editor panels">
            {tabs.map(([t, l], i) => <button key={t} type="button" role="tab" id={`${uid}-${t}`} aria-controls={`${uid}-panel`} aria-selected={pane === t} tabIndex={pane === t ? 0 : -1} onClick={() => setPane(t)} onKeyDown={(e) => {
              const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? tabs.length - 1 : 0;
              if (!by) return;
              e.preventDefault();
              e.stopPropagation();
              const to = tabs[(i + by) % tabs.length][0];
              setPane(to);
              document.getElementById(`${uid}-${to}`)?.focus();
            }}>{l}</button>)}
          </div>
          <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-${pane}`} className="gp-ed-panel">
            <div hidden={pane !== "man"}>{man}</div>
            {motion && <div hidden={pane !== "motion"}>{motion}</div>}
            <div hidden={pane !== "play"}>
              {play}
              <div className="gp-form">
                <label>What it is for<input value={details.tagline} maxLength={TAGLINE_MAX} autoComplete="off" placeholder="Shown on the card" onChange={(e) => setDetails({ tagline: e.target.value })} /></label>
                <label className="gp-check"><input type="checkbox" checked={details.enabled} onChange={(e) => setDetails({ enabled: e.target.checked })} />Show it on game day</label>
                <label className="gp-check"><input type="checkbox" checked={details.aiEligible} onChange={(e) => setDetails({ aiEligible: e.target.checked })} />Your coordinator may call it</label>
              </div>
            </div>
            <div hidden={pane !== "test"}>{test}</div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export const Choice = ({ on, onClick, children, label }: { on: boolean; onClick: () => void; children: ReactNode; label?: string }) => <button type="button" className="gp-chip" aria-pressed={on} aria-label={label} onClick={onClick}>{children}</button>;

/** A question with a few short answers, one of them always chosen. */
export function Pick1<T extends string | number>({ legend, value, options, onPick, tip }: { legend: string; value: T | undefined; options: ReadonlyArray<readonly [T | undefined, string]>; onPick: (v: T | undefined) => void; tip?: string }) {
  return <fieldset><legend>{legend}</legend>{options.map(([v, l]) => <Choice key={l} on={value === v} onClick={() => onPick(v)}>{l}</Choice>)}{tip && <p className="gp-tip">{tip}</p>}</fieldset>;
}

export function useDetails(draft: CustomPlayDraft): [Details, (d: Partial<Details>) => void] {
  const [d, set] = useState<Details>({ name: draft.name ?? "", tagline: draft.tagline ?? "", enabled: draft.enabled !== false, aiEligible: draft.aiEligible === true });
  return [d, (p) => set((x) => ({ ...x, ...p }))];
}

function OffEditor({ draft, editingId, customs, career, onSave, onCancel, onDirty }: PlayEditorProps) {
  const h = useHistory<PlayPlan>(useMemo(() => firstPlan(draft), [draft]));
  const plan = h.doc;
  const [details, setDetails] = useDetails(draft);
  const [first] = useState(() => JSON.stringify([h.now, details]));
  const [sel, setSel] = useState<string>("man-0");
  const [pane, setPane] = useState<Pane>("man");
  const [zoom, setZoom] = useState<View>("fit");
  const walk = useWalk(plan);
  /** A defense lined up across from the drawing, to draw against. */
  const [faced, setFaced] = useState("");
  const facing = useMemo(() => { const d = DEF_CATALOG.find((x) => x.id === faced); return d ? defPlanOf(d, plan) : null; }, [faced, plan]);
  const [pick, setPick] = useState<Pick>(null);
  const [vs, setVs] = useState<"all" | "man" | "zone">("all");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [based, setBased] = useState(draft.basedOn ?? "");
  const [concept, setConcept] = useState(draft.concept);
  const dirty = JSON.stringify([h.now, details]) !== first;
  useEffect(() => { onDirty?.(dirty); return () => onDirty?.(false); }, [dirty, onDirty]);

  const who = Number(sel.split("-")[1]);
  const man = plan.players[who];
  const change = (p: PlayPlan, preview?: boolean) => (preview ? h.preview(p) : h.set(p));
  const issues = useMemo(() => adviceFor(plan), [plan]);
  const rules = issues.filter((i) => i.code !== "far" && i.code !== "early" && i.code !== "reset");
  const model = useMemo(() => {
    const m = artOf(plan);
    // While an option branch is open, the drawing shows that branch.
    if (vs === "all" || man.job.do !== "route") return m;
    const alt = man.job.vs?.[vs];
    return alt ? { ...m, lines: m.lines.map((l) => (l.who === who && l.pts.length > 1 && l.tone !== "motion" ? { ...l, pts: [m.spots[who], ...alt] } : l)) } : m;
  }, [plan, vs, man, who]);
  const { box, f } = useFrame(zoom, h.now, facing);
  const job = man.job;
  const key = pathKey(man);
  const route = key && man[key]?.do === "route" ? (man[key] as Extract<OffJob, { do: "route" }>) : null;
  const pts = vs !== "all" && job.do === "route" ? (job.vs?.[vs] ?? job.pts) : ptsOf(man);
  const putPts = (p: PlayPlan, i: number, list: Pt[]): PlayPlan => {
    const j = p.players[i].job;
    if (vs === "all" || j.do !== "route" || i !== who) return setPts(p, i, list);
    return { ...p, players: p.players.map((x, k) => (k === i ? { ...x, job: { ...j, vs: { ...j.vs, [vs]: list.map(onField) } } } : x)) };
  };

  const handles: Handle[] = [
    ...plan.players.map((p, i): Handle => {
      const s = p.motion ? p.at : spotAt(p);
      return { id: `man-${i}`, at: s, shape: "man", selected: who === i, label: `${spotName(plan, i)}, ${Math.abs(Math.round(s.x))} yards ${s.x < -0.5 ? "left" : s.x > 0.5 ? "right" : "from the ball"}, ${Math.abs(Math.round(s.y))} back. ${jobText(plan, i)}.${plan.reads.includes(i) ? ` Read ${plan.reads.indexOf(i) + 1}.` : ""}${pick && canTake(plan, pick, i) ? " Press Enter to give him the ball." : ""}` };
    }),
    ...(pick ? [] : pts.map((q, k): Handle => ({ id: `pt-${who}-${k}`, at: q, shape: "point", selected: sel === `pt-${who}-${k}`, label: `${spotName(plan, who)}, point ${k + 1} of ${pts.length}, ${Math.round(q.y)} yards downfield` }))),
    // On the motion panel everybody's path can be taken hold of, elsewhere only his.
    ...(pick ? [] : plan.players.flatMap((p, i) => (i === who || pane === "motion" ? (p.motion?.path ?? []).map((q, k): Handle => ({ id: `mo-${i}-${k}`, at: q, shape: "point", selected: sel === `mo-${i}-${k}`, label: `${spotName(plan, i)}, motion point ${k + 1}, ${Math.round(q.x)} yards across` })) : []))),
  ];
  const select = (id: string) => {
    const [kind, i] = id.split("-");
    if (pick && kind === "man" && canTake(plan, pick, Number(i))) {
      h.set(giveTo(plan, pick, Number(i)));
      setPick(null);
      return;
    }
    if (Number(i) !== who) setVs("all");
    setSel(id);
    if (kind === "man" && pane === "play") setPane("man");
    if (kind === "mo" && pane !== "motion") setPane("motion");
  };
  const moved = (id: string, to: Pt): PlayPlan => {
    const [kind, i, k] = id.split("-");
    const n = Number(i);
    if (kind === "man") return moveMan(plan, n, to);
    if (kind === "mo") return setMotionPts(plan, n, plan.players[n].motion!.path.map((p, x) => (x === Number(k) ? to : p)));
    return putPts(plan, n, pts.map((p, x) => (x === Number(k) ? to : p)));
  };
  const remove = (id: string) => {
    const [kind, i, k] = id.split("-");
    if (kind === "man") return;
    const n = Number(i);
    if (kind === "mo") h.set(plan.players[n].motion!.path.length > 1 ? setMotionPts(plan, n, plan.players[n].motion!.path.filter((_, x) => x !== Number(k))) : setMotion(plan, n, null));
    else h.set(putPts(plan, n, pts.filter((_, x) => x !== Number(k))));
    setSel(`man-${n}`);
  };
  const add = (at?: Pt) => {
    const next = vs !== "all" && job.do === "route" ? putPts(plan, who, [...pts, onField(at ?? { x: pts[pts.length - 1].x, y: pts[pts.length - 1].y + 5 })]) : addPoint(plan, who, at);
    if (next === plan) return;
    h.set(next);
    setSel(`pt-${who}-${vs !== "all" ? pts.length : ptsOf(next.players[who]).length - 1}`);
  };

  const startFrom = (id: string) => {
    if (!id) return;
    const p = [...OFF_CATALOG, ...TRICK_CATALOG].find((x) => x.id === id);
    const own = customs.find((x) => x.id === id);
    const next = p ? planOf(p) : own?.unit === "offense" ? own.plan : null;
    if (!next) return;
    setBased(p ? id : "");
    setConcept(p?.call.concept ?? (own?.unit === "offense" ? own.concept : undefined));
    h.set({ ...next, name: plan.name });
    setSel("man-0");
    setVs("all");
  };
  const save = () => {
    const as = describePlan(h.now);
    // The concept name only stands while the play is still the one it was copied from.
    const same = based ? [...OFF_CATALOG, ...TRICK_CATALOG].find((p) => p.id === based) : undefined;
    const untouched = same && JSON.stringify(planOf(same).players) === JSON.stringify(h.now.players);
    const d: CustomPlayDraft = { ...draft, ...details, unit: "offense", plan: h.now, routes: undefined, formation: h.now.formation as Formation, personnel: h.now.personnel as CustomPlayDraft["personnel"], type: as.type, gap: as.gap, side: as.side, concept: untouched ? concept : "Custom", basedOn: based || undefined };
    const r = editingId ? updateCustomPlay(customs, editingId, d) : createCustomPlay(customs, d);
    if (r.ok) onSave(r.plays, r.play);
    else { setErrors(r.errors); gmUi("blocked"); }
  };

  const reads = plan.reads;
  const times = useMemo(() => (vs === "all" ? arrivals(plan, who, pts) : []), [plan, who, pts, vs]);
  const giveRouteTo = plan.players.map((_, i) => i).filter((i) => !isLine(i) && i !== who && i !== plan.passer);
  const shift = (k: number, by: number) => { const r = [...reads]; [r[k], r[k + by]] = [r[k + by], r[k]]; h.set({ ...plan, reads: r }); };
  const putRoute = (more: Partial<Extract<OffJob, { do: "route" }>>) => h.set({ ...plan, players: plan.players.map((p, i) => (i === who ? { ...p, [key!]: { ...route!, ...more } } : p)) });
  const receivers = plan.players.map((_, i) => i).filter((i) => !isLine(i) && i !== plan.passer);
  const manPanel = (
    <div className="gp-man">
      <div className="gp-man-head">
        <h2>{spotName(plan, who)}</h2>
        <p>{jobText(plan, who)}.{man.next && man.next.do !== "fake" ? ` Then: ${jobText(plan, who, man.next).toLowerCase()}.` : ""}</p>
      </div>
      <div className="gp-people" role="group" aria-label="Choose a player">{plan.players.map((_, i) => <Choice key={i} on={i === who} label={spotName(plan, i)} onClick={() => select(`man-${i}`)}>{["QB", "LT", "LG", "C", "RG", "RT"][i] ?? (spotMark(plan, i) === "R" ? "RB" : spotMark(plan, i) === "F" ? "FB" : spotMark(plan, i))}</Choice>)}</div>
      {canTake(plan, "exchange", who) && <button type="button" className="gp-tool is-wide" onClick={() => h.set(giveTo(plan, "exchange", who))}><svg viewBox="-1 -1 2 2" width={18} height={18} aria-hidden="true"><Football r={0.85} /></svg>Give him the ball</button>}

      {isLine(who) ? (
        <fieldset><legend>Block</legend>{([["pass", "Pass block"], ["run", "Run block"], ["pull", "Pull"], ["screen", "Screen"]] as const).map(([s, l]) => <Choice key={s} on={job.do === "block" && job.style === s} onClick={() => h.set(setJob(plan, who, blockJob(plan, who, s)))}>{l}</Choice>)}</fieldset>
      ) : who === plan.passer && holderOf(plan) === who ? (
        <>
        <fieldset><legend>Before the throw</legend>
          {([[undefined, "Drops back"], [-1, "Rolls left"], [1, "Rolls right"]] as const).map(([r, l]) => {
            const k = job.do === "pass" ? "job" : "next";
            const j = man[k];
            return <Choice key={l} on={j?.do === "pass" && j.roll === r} onClick={() => h.set({ ...plan, players: plan.players.map((p, i) => (i === who ? { ...p, [k]: { do: "pass", depth: j?.do === "pass" ? j.depth : 7, ...(r ? { roll: r } : {}) } } : p)) })}>{l}</Choice>;
          })}
        </fieldset>
        {(() => {
          const k = job.do === "pass" ? "job" : "next";
          const j = man[k];
          if (j?.do !== "pass") return null;
          const deep = (v: number) => ({ ...plan, players: plan.players.map((p, i) => (i === who ? { ...p, [k]: { ...j, depth: v } } : p)) });
          return <div className="gp-form"><label>How deep he sets up<span className="gp-range"><input type="range" min={3} max={12} step={0.5} value={j.depth} onChange={(e) => h.preview(deep(Number(e.target.value)))} onPointerUp={h.drop} onKeyUp={h.drop} onBlur={h.drop} /><b>{j.depth} yd</b></span></label></div>;
        })()}
        {who === 0 && <div className="gp-orders"><p className="gp-tip">What he is told on this play. Orders you give on game day come first.</p><QbOrdersForm orders={plan.qb ?? {}} onOrders={(qb) => h.set({ ...plan, qb: Object.keys(qb).length ? qb : undefined })} /></div>}
        </>
      ) : (
        <>
          {!(who === 0 && plan.snapTo === 0) || route ? (
            <fieldset><legend>Route</legend>
              <div className="gp-routes">{QUICK.map((n) => <button key={n} type="button" aria-pressed={!!route && routeName(spotAt(man), route.pts) === n} onClick={() => { h.set(vs === "all" ? setRoute(plan, who, n) : putPts(plan, who, routePts(n, spotAt(man), spotAt(man).x < 0 ? -1 : 1))); }}><RouteIcon name={n} />{ROUTE_LABEL[n]}</button>)}</div>
              <div className="gp-more" role="group" aria-label="Double moves">{MOVES.map((m) => <button key={m.id} type="button" className="gp-chip" onClick={() => { const next = setMove(plan, who, m.id); h.set(vs === "all" ? next : putPts(plan, who, ptsOf(next.players[who]))); }}>{m.name}</button>)}</div>
            </fieldset>
          ) : null}
          {who !== 0 && <fieldset><legend>Or block</legend>{([["pass", "Protect"], ["lead", "Lead the run"], [man.role === "WR" ? "stalk" : "run", man.role === "WR" ? "Block his man" : "Run block"]] as const).map(([s, l]) => <Choice key={s} on={job.do === "block" && job.style === s} onClick={() => h.set(setJob(plan, who, blockJob(plan, who, s)))}>{l}</Choice>)}</fieldset>}
        </>
      )}
      {key && <p className="gp-tip">Tap the field to add a point. Drag points to bend the path.{pts.length > 0 && <> <button type="button" className="gp-link" onClick={() => add()}>Add a point</button> <button type="button" className="gp-link" onClick={() => remove(`pt-${who}-${pts.length - 1}`)}>Remove the last</button></>}</p>}
      {route && (
        <label className="gp-copy"><Copy size={16} aria-hidden="true" /><span>Run the same route with</span><select value="" onChange={(e) => { if (e.target.value) h.set(copyRoute(plan, who, Number(e.target.value))); }}><option value="">Choose a man</option>{giveRouteTo.map((i) => <option key={i} value={i}>{spotName(plan, i)}</option>)}</select></label>
      )}
      {route && (
        <div className="gp-form">
          <label className="gp-check"><input type="checkbox" checked={!!route.sit} onChange={(e) => h.set({ ...plan, players: plan.players.map((p, i) => (i === who ? { ...p, [key!]: { ...route, sit: e.target.checked || undefined } } : p)) })} />Stops at the end</label>
          <label>Purpose<select value={route.role ?? ""} onChange={(e) => h.set({ ...plan, players: plan.players.map((p, i) => (i === who ? { ...p, [key!]: { ...route, role: e.target.value || undefined } } : p)) })}><option value="">Gets open</option><option value="clear">Clears out for someone else</option><option value="checkdown">Safety valve</option><option value="screen">Screen</option></select></label>
          <Pick1 legend="Off the line" value={route.release} options={[[undefined, "His choice"], ["in", "Past the inside shoulder"], ["out", "Past the outside shoulder"]]} onPick={(release) => putRoute({ release })} />
          <Pick1 legend="Up to his break" value={route.stem} options={[["easy", "Eases, then bursts"], [undefined, "Normal"], ["hard", "Full speed"]]} onPick={(stem) => putRoute({ stem })} tip={route.stem === "easy" ? "Hides the break and cuts sharper. Takes longer to get there." : route.stem === "hard" ? "Gets there sooner with a rounder cut." : undefined} />
          <label className="gp-check"><input type="checkbox" checked={!!route.hot} onChange={(e) => putRoute({ hot: e.target.checked || undefined })} />Quick throw to him when five or more rush</label>
          {(man.role === "RB" || man.role === "FB" || man.role === "TE") && <label className="gp-check"><input type="checkbox" checked={!!route.chip} onChange={(e) => putRoute({ chip: e.target.checked || undefined })} />Hits a rusher on his way out</label>}
          <label>Waits before he goes<span className="gp-range"><input type="range" min={0} max={2} step={0.1} value={route.delay ?? 0} onChange={(e) => h.preview({ ...plan, players: plan.players.map((p, i) => (i === who ? { ...p, [key!]: { ...route, delay: Number(e.target.value) || undefined } } : p)) })} onPointerUp={h.drop} onKeyUp={h.drop} onBlur={h.drop} /><b>{(route.delay ?? 0).toFixed(1)} s</b></span></label>
          {job.do === "route" && (
            <fieldset><legend>Changes with the coverage</legend>
              {(["all", "man", "zone"] as const).map((v) => <Choice key={v} on={vs === v} onClick={() => {
                setVs(v);
                if (v !== "all" && !job.vs?.[v]) h.set({ ...plan, players: plan.players.map((p, i) => (i === who ? { ...p, job: { ...job, vs: { ...job.vs, [v]: job.pts } } } : p)) });
              }}>{v === "all" ? "Normal route" : v === "man" ? "Against man" : "Against zone"}</Choice>)}
              {job.vs && <button type="button" className="gp-link" onClick={() => { setVs("all"); h.set({ ...plan, players: plan.players.map((p, i) => (i === who ? { ...p, job: { ...job, vs: undefined } } : p)) }); }}>Same route every time</button>}
            </fieldset>
          )}
        </div>
      )}
      {!isLine(who) && who !== plan.snapTo && (
        <fieldset><legend>Before the snap</legend>
          <Choice on={!man.motion} onClick={() => h.set(setMotion(plan, who, null))}>Stays put</Choice>
          {MOTION_NAMES.map(([k, l]) => <Choice key={k} on={man.motion?.kind === k} onClick={() => h.set(setMotion(plan, who, k))}>{l}</Choice>)}
          {man.motion && <label className="gp-check"><input type="checkbox" checked={!!man.motion.live} onChange={(e) => h.set({ ...plan, players: plan.players.map((p, i) => (i === who ? { ...p, motion: { ...p.motion!, live: e.target.checked || undefined } } : p)) })} />Still moving at the snap</label>}
        </fieldset>
      )}
    </div>
  );
  const big = (next: PlayPlan) => { h.set({ ...next, name: plan.name }); setVs("all"); setPick(null); };
  const playPanel = (
    <>
      <div className="gp-form is-two">
        <label>Formation<select value={plan.formation} onChange={(e) => { const n = e.target.value as Formation; h.set(reform(plan, n, FORMATION_PERSONNEL[n].includes(plan.personnel as never) ? plan.personnel : FORMATION_PERSONNEL[n][0])); }}>{Object.keys(FORMATION_PERSONNEL).map((x) => <option key={x}>{x}</option>)}</select></label>
        <label>Tempo<select value={plan.tempo ?? "normal"} onChange={(e) => h.set({ ...plan, tempo: e.target.value as PlayPlan["tempo"] })}><option value="hurry">Hurry-up</option><option value="normal">Normal</option><option value="slow">Use the clock</option></select></label>
      </div>
      <Pick1 legend="Snap count" value={plan.count} options={[["first", "First sound"], [undefined, "Normal"], ["hard", "Hard count"]]} onPick={(count) => h.set({ ...plan, count })} tip={plan.count === "first" ? "The rush is a beat late. So is your quarterback’s first look." : plan.count === "hard" ? "Rushers who listen instead of watching the ball get off late. Smart ones do not." : undefined} />
      {plan.passer !== null && <Pick1 legend="Protection" value={plan.slide} options={[[-1, "Line slides left"], [undefined, "Each man his own"], [1, "Line slides right"]]} onPick={(slide) => h.set({ ...plan, slide })} tip={plan.slide ? "The back looks after the other side." : undefined} />}
      <div className="gp-form"><label>Personnel<select value={plan.personnel} onChange={(e) => h.set(reform(plan, plan.formation, e.target.value))}>{(FORMATION_PERSONNEL[plan.formation as Formation] ?? ["11"]).map((p) => <option key={p} value={p}>{PERSONNEL_LABEL[p]}</option>)}</select></label></div>
      {plan.passer !== null && (
        <fieldset><legend>Who the {spotName(plan, plan.passer).toLowerCase()} looks at, in order</legend>
          <ol className="gp-reads">
            {reads.map((r, k) => (
              <li key={r}><b>{k + 1}</b><span>{spotName(plan, r)}</span>
                <button type="button" aria-label={`Move ${spotName(plan, r).toLowerCase()} up`} disabled={k === 0} onClick={() => shift(k, -1)}><ArrowUp size={16} aria-hidden="true" /></button>
                <button type="button" aria-label={`Move ${spotName(plan, r).toLowerCase()} down`} disabled={k === reads.length - 1} onClick={() => shift(k, 1)}><ArrowDown size={16} aria-hidden="true" /></button>
                <button type="button" aria-label={`Take ${spotName(plan, r).toLowerCase()} out of the reads`} onClick={() => h.set(setReads(plan, reads.filter((x) => x !== r)))}><X size={16} aria-hidden="true" /></button>
              </li>
            ))}
          </ol>
          {receivers.filter((i) => !reads.includes(i)).map((i) => <Choice key={i} on={false} label={`Add the ${spotName(plan, i).toLowerCase()} to the reads`} onClick={() => h.set(setReads(plan, [...reads, i]))}>Add {spotName(plan, i).toLowerCase()}</Choice>)}
        </fieldset>
      )}
      <fieldset><legend>Add a trick</legend>
        <p className="gp-tip">Works on any play. Everyone who is not part of it keeps his job, and Undo takes it back.</p>
        <div className="gp-kit">{TRICK_KIT.map((t) => <button key={t.id} type="button" onClick={() => big(addTrick(plan, t.id))}><b>{t.name}</b><span>{t.note}</span></button>)}</div>
      </fieldset>
      <fieldset><legend>Line up as</legend>
        <div className="gp-kit">{LOOKS.map((l) => <button key={l.id} type="button" onClick={() => big(lineUp(plan, l.id))}><b>{l.name}</b><span>{l.note}</span></button>)}</div>
      </fieldset>
    </>
  );
  return (
    <Shell
      unit="offense" details={details} setDetails={(d) => { setErrors({}); setDetails(d); }} errors={errors} h={h} onFlip={() => { h.set(flip(plan)); setVs("all"); }} onSave={save} dirty={dirty} onCancel={onCancel} editing={!!editingId}
      start={<label className="gp-ed-start"><span>Start from</span><select value={based} onChange={(e) => startFrom(e.target.value)}><option value="">This drawing</option><optgroup label="Trick plays">{TRICK_CATALOG.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup><optgroup label="Runs">{OFF_CATALOG.filter((p) => p.call.type === "run").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup><optgroup label="Passes">{OFF_CATALOG.filter((p) => p.call.type !== "run").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>{customs.some((p) => p.unit === "offense" && p.id !== editingId) && <optgroup label="Your plays">{customs.filter((p) => p.unit === "offense" && p.id !== editingId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>}</select></label>}
      field={
        <div className="gp-ed-field" ref={box}>
          <FieldCanvas f={f} toGo={10} handles={walk.now ? [] : handles} picking={!!pick} label="The play. Tab to a player, then use the arrow keys to move him." onSelect={select} onMove={(id, to) => h.preview(moved(id, to))} onDrop={h.drop} onTap={(p) => (walk.now ? walk.stop() : pane === "motion" ? man.motion && h.set(setMotionPts(plan, who, [...man.motion.path, p])) : add(p))} onKey={(id, k) => (k === "add" ? add() : remove(id))}>
            {facing && <g pointerEvents="none" opacity={0.85}><DefenseArt def={facing} off={model.spots} /></g>}
            <g opacity={walk.now ? 0.45 : 1}><Lines model={model} f={f} /></g>
            {!walk.now && <Swaps swaps={model.swaps} />}
            {!walk.now && !pick && pts.map((q, k) => times[k] != null && <text key={`t${k}`} x={q.x + 1.05} y={-q.y + 1.5} className="gp-when" pointerEvents="none">{`${Math.max(0, Math.round(q.y))} yd, ${times[k]!.toFixed(1)} s`}</text>)}
            {[...plan.players.keys()].sort((x, y) => Number(x === 0) - Number(y === 0)).map((i) => {
              const p = plan.players[i];
              const s = walk.now ? walk.now.men[i] : p.motion ? p.at : model.spots[i];
              return (
                <g key={i} pointerEvents="none">
                  {p.motion && !walk.now && <circle cx={model.spots[i].x} cy={-model.spots[i].y} r={0.8} className="gp-ghost" />}
                  <g transform={`translate(${s.x} ${-s.y})`} className={`gp-disc${i === model.star ? plan.passer === null ? " is-run" : " is-pass" : ""}${pick && !canTake(plan, pick, i) ? " is-dim" : ""}`}>{i === 3 ? <rect x={-0.76} y={-0.76} width={1.52} height={1.52} /> : <circle r={isLine(i) ? 0.76 : 0.98} />}<text dominantBaseline="central" textAnchor="middle">{isLine(i) ? "" : spotMark(plan, i)}</text></g>
                </g>
              );
            })}
            {walk.now && <g transform={`translate(${walk.now.ball.x.toFixed(2)} ${(-walk.now.ball.y - walk.now.ball.up * 0.5).toFixed(2)})`} pointerEvents="none"><Football r={0.62 + walk.now.ball.up * 0.08} /></g>}
            {!walk.now && plan.passer !== null && reads.map((r, k) => { const l = trim([model.spots[r], ...ptsOf(plan.players[r])], f, 2.6).at(-1)!; return <text key={r} x={l.x + 1.1} y={-l.y - 0.7} className="gp-readno">{k + 1}</text>; })}
          </FieldCanvas>
          <ViewPick view={zoom} set={setZoom} />
          <div className="gp-walk" role="group" aria-label="Walk it through">
            <button type="button" className="gp-tool" onClick={walk.playing ? walk.pause : walk.play}>{walk.playing ? <Pause size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}{walk.playing ? "Pause" : "Walk it through"}</button>
            {walk.now && <><input type="range" min={walk.from} max={walk.to} step={0.02} value={walk.now.t} aria-label="Seconds after the snap" aria-valuetext={`${walk.now.t.toFixed(1)} seconds`} onChange={(e) => walk.seek(Number(e.target.value))} /><b>{walk.now.t.toFixed(1)} s</b><button type="button" className="gp-tool" onClick={walk.stop}>Edit</button></>}
            {!walk.now && <label><span>Against</span><select value={faced} onChange={(e) => setFaced(e.target.value)}><option value="">Nobody</option>{DEF_CATALOG.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>}
          </div>
          {pick && <p className="gp-ed-ask" role="status">Tap the man who gets {pick === "fake" ? "the fake" : "the ball"}.</p>}
        </div>
      }
      issues={issues.map((issue) => { const r = repair(plan, issue); return { issue, fix: r && { label: r.label, run: () => h.set(r.plan) }, show: issue.who !== undefined && issue.who !== who ? () => { setSel(`man-${issue.who}`); setPane("man"); } : undefined }; })}
      good="Legal play."
      motion={<MotionPanel plan={plan} who={who} onSelect={(i) => { setSel(`man-${i}`); setVs("all"); }} onChange={h.set} onPreview={h.preview} onDrop={h.drop} />}
      under={<BallTrack plan={plan} pick={pick} onPick={(p) => { setPick(p); }} onChange={change} />}
      pane={pane} setPane={setPane} manTitle="Player" man={manPanel} play={playPanel}
      test={<TestPanel unit="offense" plan={h.now} def={null} career={career} blocked={rules[0]?.message ?? null} />}
    />
  );
}

function DefEditor({ draft, editingId, customs, career, onSave, onCancel, onDirty }: PlayEditorProps) {
  const h = useHistory<Doc & DefDoc>(useMemo(() => firstDef(draft), [draft]));
  const def = h.doc;
  const [pkg, setPkg] = useState(draft.pkg ?? "Nickel");
  const [details, setDetails] = useDetails(draft);
  const [first] = useState(() => JSON.stringify([h.now, details]));
  const [sel, setSel] = useState("man-0");
  const [pane, setPane] = useState<Pane>("man");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [based, setBased] = useState(draft.basedOn ?? "");
  const dirty = JSON.stringify([h.now, details]) !== first;
  useEffect(() => { onDirty?.(dirty); return () => onDirty?.(false); }, [dirty, onDirty]);
  const a = def.against ?? { ...STANDARD_LOOK };
  const off = useMemo(() => buildPlan({ ...STANDARD_LOOK, formation: a.formation as Formation, personnel: a.personnel as "11", side: a.side }), [a.formation, a.personnel, a.side]);
  const spots = off.players.map(spotAt);
  const [zoom, setZoom] = useState<View>("fit");
  const { box, f } = useFrame(zoom, off, h.now);
  const who = Number(sel.split("-")[1]);
  const man = def.players[who];
  const job = man.job;
  const issues = checkDefense(def, off);
  const handles: Handle[] = [
    ...def.players.map((p, i): Handle => ({ id: `man-${i}`, at: p.at, shape: "man", selected: who === i, label: `${defName(def, i)}, ${Math.abs(Math.round(p.at.x))} yards ${p.at.x < -0.5 ? "left" : p.at.x > 0.5 ? "right" : "from the ball"}, ${Math.round(p.at.y)} deep. ${defJobText(def, i, off)}.` })),
    ...(job.do === "zone" ? [{ id: `job-${who}`, at: job.at, shape: "zone" as const, selected: sel.startsWith("job"), label: "Middle of his zone" }] : job.do === "rush" ? [{ id: `job-${who}`, at: { x: job.lane.x, y: Math.min(-1.6, job.lane.y) }, shape: "point" as const, selected: sel.startsWith("job"), label: "Where he rushes" }] : []),
    ...(man.show ? [{ id: `show-${who}`, at: man.show, shape: "point" as const, selected: sel.startsWith("show"), label: "Where he shows before the snap" }] : []),
  ];
  const moved = (id: string, to: Pt): DefPlan => (id.startsWith("man") ? moveDef(def, Number(id.split("-")[1]), to) : id.startsWith("job") ? moveJob(def, who, to) : moveShow(def, who, to));
  const startFrom = (id: string) => {
    const p = DEF_CATALOG.find((x) => x.id === id);
    const own = customs.find((x) => x.id === id);
    if (p) { setPkg(p.call.pkg); h.set(defDoc(defPlanFromFields({ name: details.name, ...p.call }), namedOf(p.call), p.call.call, p.call.shell)); setBased(id); }
    else if (own?.unit === "defense") { setPkg(own.pkg); h.set(defDoc(own.plan, namedOf(own), own.call, own.shell)); setBased(""); }
    setSel("man-0");
  };
  const save = () => {
    const d: CustomPlayDraft = { ...draft, ...details, unit: "defense", defPlan: h.now, pkg, front: undefined, cover: undefined, blitz: undefined, stunt: undefined, spy: undefined, press: undefined, ...described(h.now), basedOn: based || undefined };
    const r = editingId ? updateCustomPlay(customs, editingId, d) : createCustomPlay(customs, d);
    if (r.ok) onSave(r.plays, r.play);
    else { setErrors(r.errors); gmUi("blocked"); }
  };
  const as = described(def);
  /** A named setting redraws all eleven from the names. Without a coverage named, the shell picks one. */
  const rename = (patch: NamedDef) => {
    const named = namedOf({ ...as, ...patch });
    named.cover ??= as.shell === "Man Blitz" ? "0" : (as.shell.slice(-1) as "1" | "2" | "3");
    const man = ["0", "1", "1 Robber", "2 Man"].includes(named.cover);
    const call: DefCall = named.blitz && named.blitz !== "sim" ? "Blitz" : as.call === "Run D" ? "Run D" : man ? "Man" : "Zone";
    const shell: Coverage = named.cover === "0" ? "Man Blitz" : named.cover.startsWith("1") ? "Cover 1" : ["3", "3 Match", "Prevent"].includes(named.cover) ? "Cover 3" : "Cover 2";
    h.set(defDoc({ ...defPlanFromFields({ name: details.name, pkg, call, shell, ...named }), ...(def.against ? { against: def.against } : {}), ...(def.keys ? { keys: def.keys } : {}), ...(def.tackle ? { tackle: def.tackle } : {}) }, named, call, shell));
  };
  const picker = <T extends string>(label: string, value: T | undefined, list: readonly T[], text: (v: T) => string, set: (v: T | undefined) => void) => (
    <label>{label}<select value={value ?? ""} onChange={(e) => set((e.target.value || undefined) as T | undefined)}><option value="">Not named</option>{list.map((v) => <option key={v} value={v}>{text(v)}</option>)}</select></label>
  );
  const size = (k: "w" | "h", v: number, preview: boolean) => { if (job.do !== "zone") return; const next = changeDef(def, who, { job: { ...job, [k]: v } }); if (preview) h.preview(next); else h.set(next); };
  const kinds = [["rush", "Rush"], ["man", "Man"], ["zone", "Short zone"], ["deep", "Deep zone"], ["spy", "Spy"]] as const;
  const kind = job.do === "zone" ? (job.deep ? "deep" : "zone") : job.do;
  return (
    <Shell
      unit="defense" details={details} setDetails={(d) => { setErrors({}); setDetails(d); }} errors={errors} h={h} onFlip={() => h.set(flipDefense(def))} onSave={save} dirty={dirty} onCancel={onCancel} editing={!!editingId}
      start={<label className="gp-ed-start"><span>Start from</span><select value={based} onChange={(e) => startFrom(e.target.value)}><option value="">This drawing</option>{DEF_CATALOG.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}{customs.filter((p) => p.unit === "defense" && p.id !== editingId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
      field={
        <div className="gp-ed-field" ref={box}>
          <ViewPick view={zoom} set={setZoom} back={false} />
          <FieldCanvas f={f} toGo={10} handles={handles} picking={false} label="The defense. Tab to a defender, then use the arrow keys to move him." onSelect={(id) => { setSel(id); if (pane === "play") setPane("man"); }} onMove={(id, to) => h.preview(moved(id, to))} onDrop={h.drop} onTap={(p) => { if (job.do === "zone" || job.do === "rush") h.set(moveJob(def, who, p)); }} onKey={() => undefined}>
            <g opacity={0.75}>{off.players.map((p, i) => <circle key={i} cx={spots[i].x} cy={-spots[i].y} r={0.76} fill="none" stroke="#F4F6F1" strokeWidth={0.18} data-who={p.role} />)}</g>
            <g pointerEvents="none"><DefenseArt def={def} off={spots} /></g>
          </FieldCanvas>
        </div>
      }
      issues={issues.map((issue) => { const r = repairDef(def, issue, off); return { issue, fix: r && { label: r.label, run: () => h.set(r.plan) } }; })}
      good={`Sound call. ${def.players.filter((p) => p.job.do === "rush").length} rush, listed as ${as.call.toLowerCase()}, ${as.shell.toLowerCase()}.`}
      pane={pane} setPane={setPane} manTitle="Defender"
      man={
        <div className="gp-man">
          <div className="gp-man-head"><h2>{defName(def, who)}</h2><p>{defJobText(def, who, off)}.</p></div>
          <div className="gp-people" role="group" aria-label="Choose a defender">{def.players.map((p, i) => <Choice key={i} on={i === who} label={defName(def, i)} onClick={() => setSel(`man-${i}`)}>{p.role}</Choice>)}</div>
          <fieldset><legend>His job</legend>{kinds.map(([k, l]) => <Choice key={k} on={kind === k} onClick={() => h.set(setDefJob(def, who, k, off))}>{l}</Choice>)}</fieldset>
          {(job.do === "man" || job.do === "spy") && (
            <div className="gp-form">
              <label>{job.do === "man" ? "Covers" : "Watches"}<select value={job.on} onChange={(e) => h.set(changeDef(def, who, { job: { ...job, on: Number(e.target.value) } }))}>{(job.do === "spy" ? [0, 6, 7, 8, 9, 10] : [6, 7, 8, 9, 10]).map((i) => <option key={i} value={i}>{spotName(off, i)}</option>)}</select></label>
              {job.do === "man" && <label className="gp-check"><input type="checkbox" checked={!!job.press} onChange={(e) => h.set(changeDef(def, who, { job: { ...job, press: e.target.checked || undefined }, at: e.target.checked ? { x: spots[job.on].x, y: 1.6 } : man.at }))} />Press him at the line</label>}
              {job.do === "man" && <Pick1 legend="Which side he takes away" value={job.shade} options={[["in", "Inside"], [undefined, "His choice"], ["out", "Outside"]]} onPick={(shade) => h.set(changeDef(def, who, { job: { ...job, shade } }))} tip={job.shade ? `Harder to beat to the ${job.shade}side, easier the other way. Have help there.` : undefined} />}
            </div>
          )}
          {job.do === "zone" && (
            <div className="gp-form">
              <label>Width<span className="gp-range"><input type="range" min={4} max={40} value={job.w} onChange={(e) => size("w", Number(e.target.value), true)} onPointerUp={h.drop} onKeyUp={h.drop} onBlur={h.drop} /><b>{job.w} yd</b></span></label>
              <label>Depth<span className="gp-range"><input type="range" min={4} max={30} value={job.h} onChange={(e) => size("h", Number(e.target.value), true)} onPointerUp={h.drop} onKeyUp={h.drop} onBlur={h.drop} /><b>{job.h} yd</b></span></label>
              <Pick1 legend="What he watches" value={job.eyes} options={[["qb", "The quarterback"], [undefined, "Both"], ["men", "The receivers"]]} onPick={(eyes) => h.set(changeDef(def, who, { job: { ...job, eyes } }))} tip={job.eyes === "qb" ? "Breaks on the throw sooner and leaves more room around him." : job.eyes === "men" ? "Stays tight on whoever comes through and sees the throw late." : undefined} />
            </div>
          )}
          {job.do === "rush" && <div className="gp-form"><label className="gp-check"><input type="checkbox" checked={!!job.contain} onChange={(e) => h.set(changeDef(def, who, { job: { ...job, contain: e.target.checked || undefined } }))} />Keeps the edge</label>
            <Pick1 legend="His first move" value={job.move} options={[[undefined, "Whatever is open"], ["speed", "Speed, over the top"], ["power", "Power, underneath"], ["spin", "Spin"]]} onPick={(move) => h.set(changeDef(def, who, { job: { ...job, move } }))} />
            <label>Waits before he comes<span className="gp-range"><input type="range" min={0} max={1.5} step={0.1} value={job.delay ?? 0} onChange={(e) => h.preview(changeDef(def, who, { job: { ...job, delay: Number(e.target.value) || undefined } }))} onPointerUp={h.drop} onKeyUp={h.drop} onBlur={h.drop} /><b>{(job.delay ?? 0).toFixed(1)} s</b></span></label></div>}
          <div className="gp-form"><label className="gp-check"><input type="checkbox" checked={!!man.show} onChange={(e) => h.set(changeDef(def, who, { show: e.target.checked ? { x: man.at.x, y: man.at.y > 8 ? 4 : man.at.y + 5 } : undefined }))} />Shows something else before the snap</label></div>
          {(job.do === "zone" || job.do === "rush") && <p className="gp-tip">Tap the field to move {job.do === "zone" ? "his zone" : "his rush"}, or drag it.</p>}
        </div>
      }
      play={
        <div className="gp-form">
          <label>Drawn against<select value={`${a.formation}|${a.personnel}`} onChange={(e) => { const [formation, personnel] = e.target.value.split("|"); h.set({ ...def, against: { formation, personnel, side: 1 } }); }}>{Object.entries(FORMATION_PERSONNEL).flatMap(([fm, ps]) => ps.map((p) => <option key={`${fm}${p}`} value={`${fm}|${p}`}>{fm}, {p}</option>))}</select></label>
          <p className="gp-tip">In a game your men move with the receivers they cover, whatever the offense shows.</p>
          <Pick1 legend="What everybody plays first" value={def.keys} options={[["run", "Run first"], [undefined, "Read it"], ["pass", "Pass first"]]} onPick={(keys) => h.set({ ...def, keys })} tip={def.keys === "run" ? "Quicker to the ball on a run. Play action hurts more." : def.keys === "pass" ? "Hard to fool with play action. Late to a run." : undefined} />
          <Pick1 legend="Tackling" value={def.tackle} options={[[undefined, "Wrap up"], ["strip", "Go for the ball"]]} onPick={(tackle) => h.set({ ...def, tackle })} tip={def.tackle ? "More fumbles, and more missed tackles." : undefined} />
          {picker("Front", as.front, DEF_FRONTS, (v) => v, (front) => rename({ front }))}
          {picker("Coverage", as.cover, DEF_COVERS, (v) => coverName({ cover: v, shell: as.shell }), (cover) => rename({ cover }))}
          {picker("Pressure", as.blitz, DEF_BLITZES, (v) => BLITZ_NAMES[v], (blitz) => rename({ blitz }))}
          {picker("Stunt", as.stunt, DEF_STUNTS, (v) => STUNT_NAMES[v], (stunt) => rename({ stunt }))}
          <label className="gp-check"><input type="checkbox" checked={!!as.spy} onChange={(e) => rename({ spy: e.target.checked || undefined })} />Spy the quarterback</label>
          <label className="gp-check"><input type="checkbox" checked={!!as.press} onChange={(e) => rename({ press: e.target.checked || undefined })} />Press the receivers</label>
          <p className="gp-tip">Changing one of these redraws all eleven. Unwatched games use these names; live plays use the drawing.</p>
        </div>
      }
      test={<TestPanel unit="defense" plan={null} def={{ pkg, ...as, plan: h.now }} career={career} blocked={issues[0]?.message ?? null} />}
    />
  );
}
