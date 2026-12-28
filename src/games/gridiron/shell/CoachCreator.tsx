/** The coach creator: you, your staff and the other head coaches, layer by layer, on a man who turns. */
import { lazy, Suspense, useMemo, useState } from "react";
import { Shuffle, Undo2 } from "lucide-react";
import { clothInk, COACH_SHELVES, headLook, inventLook, myLook, PRESETS, staffLook, weightOfLook, type CoachLook, type Piece } from "../gmCoachLook";
import { userTeam } from "../gmCareer";
import { STAFF_ROLES } from "../gmTypes";
import { heightText } from "../gmPhysique";
import { gmUi } from "../gmUiSfx";
import { useGm } from "../screens/ui";
import { ROLE } from "./Coach";
import { Btn, Slab, Title } from "./parts";
import "./gear.css";

const GearView = lazy(() => import("../field3d/GearView"));

export function CoachCreator({ start }: { start?: string }) {
  const { c, update, go } = useGm();
  const me = userTeam(c);
  const [who, setWho] = useState(start ?? "me");
  const [shelf, setShelf] = useState(0);
  const [seed, setSeed] = useState(1);
  const [past, setPast] = useState<CoachLook[]>([]);
  const people = useMemo(() => [
    { id: "me", name: c.coachName === "Coach" ? "You" : `${c.coachName} (you)`, group: "Your club" },
    ...STAFF_ROLES.flatMap((r) => (me.staff[r] ? [{ id: `s-${r}`, name: `${me.staff[r]!.name}, ${ROLE[r].toLowerCase()}`, group: "Your staff" }] : [])),
    ...c.teams.filter((t) => t.id !== me.id).map((t) => ({ id: `t-${t.id}`, name: `${t.city} ${t.name}${t.coach ? `, ${t.coach.name}` : ""}`, group: "Other head coaches" })),
  ], [c, me]);
  const [kind, key] = [who[0], who.slice(2)];
  const rival = kind === "t" ? c.teams.find((t) => t.id === Number(key)) : undefined, helper = kind === "s" ? me.staff[key as keyof typeof me.staff] : undefined;
  const look = rival ? headLook(c, rival) : helper ? staffLook(c.seed, helper.id, helper.name, helper.look) : myLook(c), team = rival ?? me;
  const put = (l: CoachLook) => { if (rival) rival.coachLook = l; else if (helper) helper.look = l; else c.coachLook = l; update(); };
  const change = (l: Partial<CoachLook>, sound: Parameters<typeof gmUi>[0] = "lockIn") => { setPast((x) => [...x.slice(-39), look]); put({ ...look, ...l }); gmUi(sound); };
  const undo = () => { const l = past[past.length - 1]; if (!l) return; put(l); setPast(past.slice(0, -1)); gmUi("lockIn"); };
  const pick = (id: string) => { setWho(id); setPast([]); };
  const man = useMemo(() => ({ num: 0, heightIn: look.heightIn, weightLb: weightOfLook(look) }), [look]);
  const field = (x: Piece) => {
    const v = look[x.key];
    if (x.swatches) return <div className="gx-swatches">{x.swatches.map((hex, i) => <button key={hex} type="button" aria-pressed={v === i} aria-label={`${x.label} ${i + 1} of ${x.swatches!.length}`} style={{ background: hex }} onClick={() => change({ [x.key]: i })} />)}</div>;
    if (x.range) return <label className="gx-slide"><span>{x.ends![0]}</span><input type="range" min={x.range[0]} max={x.range[1]} step={1} value={v as number} aria-label={x.label} aria-valuetext={x.key === "heightIn" ? heightText(v as number) : `${(v as number) + 1} of ${x.range[1] + 1}`} onChange={(e) => change({ [x.key]: Number(e.target.value) })} /><span>{x.ends![1]}</span></label>;
    if (!x.options) return <div className="gx-choices">{([[true, "On"], [false, "Off"]] as const).map(([b, n]) => <button key={n} type="button" aria-pressed={v === b} onClick={() => change({ [x.key]: b })}>{n}</button>)}</div>;
    return <div className="gx-choices">{x.options.map((o) => { const num = typeof v === "number"; return <button key={o} type="button" aria-pressed={String(v) === o} onClick={() => change({ [x.key]: num ? Number(o) : o })}>{(x.key === "topColor" || x.key === "hatColor") && <i className="gx-dot" style={{ background: clothInk(o as CoachLook["topColor"], team.colors) }} />}{x.names?.[o] ?? o}</button>; })}</div>;
  };
  return (
    <div className="gx-page">
      <Title note={<Btn small onClick={() => go("coach")}>Office</Btn>}>Coach creator</Title>
      <div className="gx-gear gx-maker">
        <div className="gx-gear-left">
          <Suspense fallback={<div className="gx-gear-stage"><p role="status">Getting dressed</p></div>}><GearView man={man} coach={look} team={team} away={false} look={COACH_SHELVES[shelf].look} /></Suspense>
        </div>
        <Slab className="gx-gear-right">
          <label className="gx-maker-who">Coach<select value={who} onChange={(e) => pick(e.target.value)}>{["Your club", "Your staff", "Other head coaches"].map((g) => <optgroup key={g} label={g}>{people.filter((p) => p.group === g).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>)}</select></label>
          <div className="gx-presets" role="group" aria-label="Start from">{PRESETS.map((p) => <button key={p.name} type="button" onClick={() => change({ ...p.look })}><b>{p.name}</b></button>)}</div>
          <div className="gx-gear-tabs" role="tablist" aria-label="Layers">{COACH_SHELVES.map((s, i) => <button key={s.name} type="button" role="tab" id={`layer-${i}`} aria-controls="layer-panel" aria-selected={shelf === i} tabIndex={shelf === i ? 0 : -1} onClick={() => setShelf(i)} onKeyDown={(e) => { const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!by) return; const n = (i + by + COACH_SHELVES.length) % COACH_SHELVES.length; setShelf(n); document.getElementById(`layer-${n}`)?.focus(); e.preventDefault(); e.stopPropagation(); }}>{s.name}</button>)}</div>
          <div id="layer-panel" key={shelf} role="tabpanel" aria-labelledby={`layer-${shelf}`} className="gx-gear-list gx-maker-list">
            {COACH_SHELVES[shelf].pieces.filter((x) => (x.key !== "hatColor" || look.hat !== "none") && (x.key !== "watchKind" || look.watch) && (x.key !== "hairColor" || look.hair !== "bald" || look.beard !== "none")).map((x, i) => <fieldset key={x.key} style={{ "--i": i } as React.CSSProperties}><legend>{x.label}{x.key === "heightIn" && <span>{heightText(look.heightIn)}, {weightOfLook(look)} lb</span>}</legend>{field(x)}</fieldset>)}
          </div>
          <div className="gx-gear-do">
            <Btn small onClick={() => { change(inventLook("surprise", who, seed, c.seed)); setSeed(seed + 1); }}><Shuffle size={16} aria-hidden="true" /> Surprise me</Btn>
            <Btn small onClick={undo} disabled={!past.length}><Undo2 size={16} aria-hidden="true" /> Undo</Btn>
          </div>
        </Slab>
      </div>
    </div>
  );
}
