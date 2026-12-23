/** The play maker for punts, field goals, extra points, kickoffs and returns. */
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { createCustomPlay, SPECIAL_CATALOG, updateCustomPlay, type CustomPlayDraft } from "../gmCustomPlays";
import { gmUi } from "../gmUiSfx";
import { ovr } from "../gmPlayers";
import { checkSpecial, jobWords, kicks, manName, placed, standard, USE_NAME, type Boot, type SpecialPlan, type SpecialUse } from "../sim/plan/special";
import type { Pt } from "../sim/plan/types";
import type { Frame } from "./art";
import { FieldCanvas, type Handle } from "./FieldCanvas";
import { Lines } from "./PlayArt";
import { KickEditor, kickHandles, moveKick, type Leg } from "./KickEditor";
import { drawnKick } from "../sim/play/flight";
import { Choice, Pick1, Shell, useDetails, useHistory, useShape, type Pane, type PlayEditorProps } from "./PlayEditor";
import { facing, KickPath, Man, specialFrame, specialModel, spotOf, SwapMark, wayOf } from "./SpecialArt";
import { SpecialTest } from "./SpecialTest";
import { drawKick, flipSpecial, giveJob, JOB_NAME, jobsFor, moveSpot, moveTo, repairSpecial, setAim, setFake, setMan, setRead, setSwap, setWay } from "./editSpecial";
import { MAX_WAY } from "./specialData";

const AIMS: Partial<Record<SpecialUse, Array<[Boot, string]>>> = {
  punt: [["deep", "As far as he can"], ["high", "High and short"], ["corner", "Out at the corner"]],
  kickoff: [["deep", "Deep"], ["corner", "Deep corner"], ["short", "Short of the goal line"], ["squib", "Squib"], ["onside", "Onside"]],
};
const GOOD: Record<SpecialUse, string> = { punt: "Legal punt.", fg: "Legal kick.", pat: "Legal kick.", kickoff: "Legal kickoff.", puntret: "Sound return.", kickret: "Legal return.", fgblock: "Sound rush." };

export function SpecialEditor({ draft, editingId, customs, career, onSave, onCancel, onDirty }: PlayEditorProps) {
  const h = useHistory<SpecialPlan>(useMemo(() => draft.special ?? standard(draft.use ?? "punt"), [draft]));
  const plan = h.doc;
  const [details, setDetails] = useDetails(draft);
  const [first] = useState(() => JSON.stringify([h.now, details]));
  const [sel, setSel] = useState("man-0");
  const [pane, setPane] = useState<Pane>("man");
  const [view, setView] = useState<"all" | "near" | "kick">(draft.special?.aim?.to ? "kick" : "all");
  const close = view === "near";
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [based, setBased] = useState(draft.basedOn ?? "");
  const dirty = JSON.stringify([h.now, details]) !== first;
  useEffect(() => { onDirty?.(dirty); return () => onDirty?.(false); }, [dirty, onDirty]);

  const who = sel === "land" || sel === "bend" ? 0 : Number(sel.split("-")[1]);
  const job = plan.players[who].job;
  const pts = wayOf(plan, who);
  const spot = spotOf(plan, who);
  const model = useMemo(() => specialModel(plan), [plan]);
  const { box, aspect } = useShape();
  const kick = drawnKick(plan);
  const drawn = !!plan.aim?.to;
  // The leg that will really kick it.
  const leg = useMemo((): Leg => {
    const best = Object.values(career?.players ?? {}).filter((p) => p.teamId === career!.userTeam && p.pos === (plan.use === "punt" ? "P" : "K")).sort((a, b) => ovr(b) - ovr(a))[0];
    const of = (v: number) => Math.max(0, Math.min(1, (v - 40) / 59));
    return best ? { pow: of(best.attrs.kpw), acc: of(best.attrs.kac), name: `${best.first[0]}. ${best.last}` } : { pow: 0.6, acc: 0.6 };
  }, [career, plan.use]);
  // Held still during a drag, like every other field. "Up close" is the men at the line, for returns that are 60 yards long.
  const f = useMemo((): Frame => {
    if (view === "kick" && kick) {
      // From behind the kicker to past where it lands, with room to drag the mark further.
      const [lo, hi] = [-17, 74];
      const w = Math.max(56, (hi - lo) * aspect);
      return { x: -w / 2, y: lo, w, h: w / aspect };
    }
    if (!close) return specialFrame(h.now, aspect);
    const line = plan.use === "kickoff" ? 25 : plan.use === "kickret" ? 33 : 0;
    const w = 40;
    return { x: -w / 2, y: line - (w / aspect) * (kicks(plan.use) && line === 0 ? 0.78 : 0.35), w, h: w / aspect };
  }, [h.now, aspect, close, view, !!kick, plan.use]);
  const size = Math.max(1, Math.min(1.9, f.h / 26));
  const change = (p: SpecialPlan) => { setErrors({}); h.set(p); };

  const handles: Handle[] = [
    ...plan.players.map((m, i): Handle => ({ id: `man-${i}`, at: m.at, shape: "man", selected: who === i, label: `${manName(plan, i)}, ${Math.abs(Math.round(m.at.x))} yards ${m.at.x < -0.5 ? "left" : m.at.x > 0.5 ? "right" : "from the ball"}. ${jobWords(plan, i)}.` })),
    ...pts.map((q, k): Handle => ({ id: `pt-${who}-${k}`, at: q, shape: "point", selected: sel === `pt-${who}-${k}`, label: `${manName(plan, who)}, point ${k + 1} of ${pts.length}` })),
    ...(spot ? [{ id: `spot-${who}`, at: spot, shape: job.do === "wall" ? "zone" as const : "point" as const, selected: sel.startsWith("spot"), label: job.do === "wall" ? "Where he blocks" : "Where he rushes" }] : []),
    ...kickHandles(plan, sel),
  ];
  const moved = (id: string, to: Pt): SpecialPlan => {
    if (id === "land" || id === "bend") return moveKick(plan, id, to);
    const [kind, , k] = id.split("-");
    return kind === "man" ? moveTo(plan, who, to) : kind === "spot" ? moveSpot(plan, who, to) : setWay(plan, who, pts.map((p, x) => (x === Number(k) ? to : p)));
  };
  const canWay = job.do === "return" || job.do === "route" || job.do === "carry" || (job.do === "cover" && plan.use === "punt");
  const add = (at?: Pt) => {
    if (spot && at) return change(moveSpot(plan, who, at));
    if (!canWay || pts.length >= MAX_WAY) return;
    const end = pts[pts.length - 1] ?? plan.players[who].at;
    change(setWay(plan, who, [...pts, at ?? { x: end.x, y: end.y + (kicks(plan.use) ? 6 : -6) }]));
    setSel(`pt-${who}-${pts.length}`);
  };
  const remove = (id: string) => {
    const [kind, , k] = id.split("-");
    if (kind !== "pt" || (pts.length < 2 && job.do !== "cover")) return;
    change(setWay(plan, who, pts.filter((_, x) => x !== Number(k))));
    setSel(`man-${who}`);
  };
  const startFrom = (id: string) => {
    const p = SPECIAL_CATALOG.find((x) => x.id === id);
    const own = customs.find((x) => x.id === id);
    const next = p?.plan ?? (own?.unit === "special" ? own.plan : null);
    if (!next) return;
    setBased(p ? id : "");
    change({ ...next, id: plan.id, name: plan.name });
    setSel("man-0");
  };
  const save = () => {
    const d: CustomPlayDraft = { ...draft, ...details, unit: "special", use: h.now.use, special: h.now, basedOn: based || undefined };
    const r = editingId ? updateCustomPlay(customs, editingId, d) : createCustomPlay(customs, d);
    if (r.ok) onSave(r.plays, r.play);
    else { setErrors(r.errors); gmUi("blocked"); }
  };
  const issues = useMemo(() => checkSpecial(plan), [plan]);
  const aims = AIMS[plan.use];
  const kind = plan.fake ? (plan.fake.passer === null ? "run" : "pass") : "none";
  const aim = plan.aim ?? { kind: "deep", way: 0 };
  const jobs = jobsFor(plan, who);
  const targets = plan.use === "puntret" ? [9, 10, 6, 7, 8] : [6, 7, 8, 9];
  const lane = (job.do === "cover" || job.do === "protect") && !plan.fake && !placed(plan.use);
  const own = customs.filter((p) => p.unit === "special" && p.use === plan.use && p.id !== editingId);

  return (
    <Shell
      unit="special" details={details} setDetails={(d) => { setErrors({}); setDetails(d); }} errors={errors} h={h} onFlip={() => change(flipSpecial(plan))} onSave={save} dirty={dirty} onCancel={onCancel} editing={!!editingId}
      start={<label className="gp-ed-start"><span>Start from</span><select value={based} onChange={(e) => startFrom(e.target.value)}><option value="">This drawing</option><optgroup label={USE_NAME[plan.use]}>{SPECIAL_CATALOG.filter((p) => p.use === plan.use).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>{own.length > 0 && <optgroup label="Your plays">{own.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>}</select></label>}
      field={
        <div className="gp-ed-field" ref={box}>
          <FieldCanvas f={f} los={plan.use === "kickoff" || plan.use === "kickret" ? 35 : plan.use === "fg" || plan.use === "fgblock" ? 70 : plan.use === "pat" ? (plan.fake ? 98 : 85) : 35} toGo={100} handles={handles} picking={false} label="The play. Tab to a player, then use the arrow keys to move him." onSelect={(id) => { setSel(id); if (id === "land" || id === "bend") setPane("play"); else if (pane === "play") setPane("man"); }} onMove={(id, to) => h.preview(moved(id, to))} onDrop={h.drop} onTap={add} onKey={(id, k) => (k === "add" ? add() : remove(id))}>
            <g opacity={0.4} pointerEvents="none">{facing(plan.use).map((q, i) => (kicks(plan.use) ? <path key={i} d={`M${q.x - 0.8} ${-q.y - 0.6}h1.6l-.8 1.4z`} fill="none" stroke="#F4F6F1" strokeWidth={0.18} /> : <circle key={i} cx={q.x} cy={-q.y} r={0.76} fill="none" stroke="#F4F6F1" strokeWidth={0.18} />))}</g>
            <KickPath p={plan} f={f} pow={leg.pow} />
            <Lines model={model} f={f} />
            <g pointerEvents="none"><SwapMark p={plan} />{plan.players.map((m, i) => <Man key={i} p={plan} i={i} at={m.at} star={i === model.star} size={size} />)}</g>
          </FieldCanvas>
          <div className="gp-zoom" role="group" aria-label="How much of the field to show"><button type="button" aria-pressed={view === "all"} onClick={() => setView("all")}>Whole play</button><button type="button" aria-pressed={close} onClick={() => setView("near")}>Up close</button>{kick && <button type="button" aria-pressed={view === "kick"} onClick={() => setView("kick")}>The kick</button>}</div>
        </div>
      }
      issues={issues.map((issue) => { const r = repairSpecial(plan, issue); return { issue, fix: r && { label: r.label, run: () => change(r.plan) }, show: issue.who !== undefined && issue.who !== who ? () => { setSel(`man-${issue.who}`); setPane("man"); } : undefined }; })}
      good={plan.fake ? "Legal fake." : GOOD[plan.use]}
      pane={pane} setPane={setPane} manTitle="Player"
      man={
        <div className="gp-man">
          <div className="gp-man-head"><h2>{manName(plan, who)}</h2><p>{jobWords(plan, who)}.</p></div>
          <div className="gp-people" role="group" aria-label="Choose a player">{plan.players.map((_, i) => <Choice key={i} on={i === who} label={manName(plan, i)} onClick={() => setSel(`man-${i}`)}>{shortMark(plan, i)}</Choice>)}</div>
          {jobs.length > 1 ? <fieldset><legend>His job</legend>{jobs.map((k) => <Choice key={k} on={job.do === k} onClick={() => change(giveJob(plan, who, k))}>{JOB_NAME[k]}</Choice>)}</fieldset> : who > 0 && kicks(plan.use) && placed(plan.use) && <p className="gp-tip">{who === 10 ? "The holder's spot is fixed." : "Everybody blocks on a real kick."} Turn it into a fake under Whole play to give him something else to do.</p>}
          {job.do === "jam" && <div className="gp-form"><label>Stays on<select value={job.on} onChange={(e) => change(setMan(plan, who, { do: "jam", on: Number(e.target.value) }))}>{targets.map((i) => <option key={i} value={i}>{manName(standard(plan.use === "puntret" ? "punt" : "fg"), i)}</option>)}</select></label></div>}
          {lane && (
            <div className="gp-form"><label>Side of the returner he ends up on<span className="gp-range"><input type="range" min={-20} max={20} step={1} value={job.lane ?? Math.round(plan.players[who].at.x * 0.45)} onChange={(e) => h.preview(setMan(plan, who, { ...job, lane: Number(e.target.value) }))} onPointerUp={h.drop} onKeyUp={h.drop} onBlur={h.drop} /><b>{laneText(job.lane ?? Math.round(plan.players[who].at.x * 0.45))}</b></span></label></div>
          )}
          {plan.use === "punt" && !plan.fake && job.do === "protect" && <Pick1 legend="When he leaves" value={job.early ? "early" : undefined} options={[[undefined, "After the kick"], ["early", "Before the kick"]]} onPick={(v) => change(setMan(plan, who, { ...job, early: v ? true : undefined }))} tip={job.early ? "A head start down the field, and one man fewer in front of the punter." : undefined} />}
          {job.do === "cover" && <Pick1 legend="How he covers" value={job.contain ? "lane" : undefined} options={[[undefined, "To the ball"], ["lane", "Stays in his lane"]]} onPick={(v) => change(setMan(plan, who, { ...job, contain: v ? true : undefined }))} tip={job.contain ? "Nothing gets around him, but he is not the one who makes the tackle." : undefined} />}
          {job.do === "throw" && <fieldset><legend>Before the throw</legend>{([[undefined, "Sets up"], [-1, "Rolls left"], [1, "Rolls right"]] as const).map(([r, l]) => <Choice key={l} on={job.roll === r} onClick={() => change(setMan(plan, who, { do: "throw", depth: job.depth, ...(r ? { roll: r } : {}) }))}>{l}</Choice>)}</fieldset>}
          {canWay && <p className="gp-tip">{job.do === "cover" ? "Tap the field to give him a path first. After it he goes to the ball." : job.do === "return" ? "Tap the field to add a point. The path moves with the ball: it starts wherever he catches it." : "Tap the field to add a point, or drag one."}{pts.length > 0 && <> <button type="button" className="gp-link" onClick={() => add()}>Add a point</button>{(pts.length > 1 || job.do === "cover") && <> <button type="button" className="gp-link" onClick={() => remove(`pt-${who}-${pts.length - 1}`)}>Remove the last</button></>}</>}</p>}
          {spot && <p className="gp-tip">{job.do === "wall" ? "Drag the marker, or tap the field, to choose where he blocks. It moves with the catch." : "Drag the point, or tap the field, to choose the gap he goes for."}</p>}
        </div>
      }
      play={
        <>
          {aims && !plan.fake && (
            <>
              <fieldset><legend>The kick</legend>{aims.map(([k, l]) => <Choice key={k} on={!drawn && aim.kind === k} onClick={() => { if (view === "kick") setView("all"); change(setAim(plan, { kind: k })); }}>{l}</Choice>)}<Choice on={drawn} onClick={() => { change(drawKick(plan, {})); setView("kick"); }}>Draw it myself</Choice></fieldset>
              {drawn && <KickEditor plan={plan} leg={leg} preview={(p) => h.preview(p)} drop={h.drop} change={change} />}
              {!drawn && <fieldset><legend>Which side</legend>{([[-1, "Left"], [0, "Middle"], [1, "Right"]] as const).filter(([w]) => w !== 0 || (aim.kind !== "corner" && aim.kind !== "onside")).map(([w, l]) => <Choice key={l} on={aim.way === w} onClick={() => change(setAim(plan, { way: w }))}>{l}</Choice>)}</fieldset>}
            </>
          )}
          {kicks(plan.use) && plan.use !== "kickoff" && (
            <fieldset><legend>Is it a fake?</legend>
              {([["none", "Kick it"], ["run", "Fake, then run"], ["pass", "Fake, then throw"]] as const).map(([k, l]) => <Choice key={k} on={kind === k} onClick={() => { if (k !== kind) change(setFake(plan, k)); }}>{l}</Choice>)}
              {plan.fake && <p className="gp-tip">{manName(plan, plan.fake.snapTo)} takes the snap{plan.fake.give ? ` and gets it to the ${manName(plan, plan.fake.give.to).toLowerCase()}` : ""}. Choose a player and give him a new job to change who runs, throws or goes out for a pass.{plan.use === "pat" ? " A fake try is snapped from the two-point spot." : ""}</p>}
            </fieldset>
          )}
          {plan.fake?.passer !== null && plan.fake && (
            <fieldset><legend>Who he looks at, in order</legend>
              <ol className="gp-reads">{plan.fake.reads.map((r, k) => (
                <li key={r}><b>{k + 1}</b><span>{manName(plan, r)}</span>
                  <button type="button" aria-label={`Move ${manName(plan, r).toLowerCase()} up`} disabled={k === 0} onClick={() => change(setRead(plan, k, -1))}><ArrowUp size={16} aria-hidden="true" /></button>
                  <button type="button" aria-label={`Move ${manName(plan, r).toLowerCase()} down`} disabled={k === plan.fake!.reads.length - 1} onClick={() => change(setRead(plan, k, 1))}><ArrowDown size={16} aria-hidden="true" /></button>
                </li>))}</ol>
            </fieldset>
          )}
          {plan.use === "puntret" && <Pick1 legend="Under the kick" value={plan.field} options={[["fair", "Fair catch"], [undefined, "He decides"], ["run", "Always runs it"]]} onPick={(field) => change({ ...plan, field })} tip={plan.field === "fair" ? "Safe hands first. He only runs with nobody near." : plan.field === "run" ? "More returns, more big hits, more fumbles." : undefined} />}
          {(plan.use === "puntret" || plan.use === "kickret") && (
            <fieldset><legend>After the catch</legend>
              {([[null, "He keeps it"], ["reverse", "Reverse"], ["fake", "Fake reverse"], ["lateral", "Throw it back across"]] as const).map(([k, l]) => <Choice key={l} on={(plan.swap?.kind ?? null) === k} onClick={() => change(setSwap(plan, k))}>{l}</Choice>)}
              {plan.swap && <label className="gp-swapto"><span>{plan.swap.kind === "fake" ? "Pretends to give it to" : "Gives it to"}</span><select value={plan.swap.to} onChange={(e) => change(setSwap(plan, plan.swap!.kind, Number(e.target.value)))}>{plan.players.map((_, i) => i > 0 && <option key={i} value={i}>{manName(plan, i)}</option>)}</select></label>}
            </fieldset>
          )}
        </>
      }
      test={<SpecialTest plan={h.now} career={career} blocked={issues[0]?.message ?? null} />}
    />
  );
}
const laneText = (v: number) => (v === 0 ? "On him" : `${Math.abs(v)} ${v < 0 ? "left" : "right"}`);
const shortMark = (p: SpecialPlan, i: number): string => (p.use === "punt" ? ["P", "LT", "LG", "LS", "RG", "RT", "LE", "RE", "Up", "GL", "GR"][i] : placed(p.use) ? ["K", "LT", "LG", "LS", "RG", "RT", "LE", "RE", "LW", "RW", "H"][i] : i === 0 && p.use !== "fgblock" ? (p.use === "kickoff" ? "K" : "Ret") : String(p.use === "fgblock" ? i + 1 : i));
