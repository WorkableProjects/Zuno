/** The coach creator: you, your staff and the other head coaches, layer by layer, on a man who turns. */
import { lazy, Suspense, useMemo, useState } from "react";
import { Shuffle, Undo2 } from "lucide-react";
import { clothInk, COACH_SHELVES, forDay, headLook, inventLook, legInk, myLook, PRESETS, staffLook, weightOfLook, type CoachLook } from "../gmCoachLook";
import { HAIR_COLORS, isHex, OUTFIT, SKIN_TONES, type Day, type Hex } from "../gmCoachOptions";
import type { Piece } from "../gmCoachShelves";
import { userTeam } from "../gmCareer";
import { STAFF_ROLES } from "../gmTypes";
import { heightText } from "../gmPhysique";
import { gmUi } from "../gmUiSfx";
import { useGm } from "../screens/ui";
import { ROLE } from "./Coach";
import { Btn, Slab, Title } from "./parts";
import "./gear.css";

const GearView = lazy(() => import("../field3d/GearView"));

/** Shelves with something on them that can change with the weather. */
const dressy = (i: number) => COACH_SHELVES[i].pieces.some((x) => (OUTFIT as readonly string[]).includes(x.key));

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
  const [day, setDay] = useState<Day | null>(null);
  const whole = rival ? headLook(c, rival) : helper ? staffLook(c.seed, helper.id, helper.name, helper.look) : myLook(c), team = rival ?? me;
  const put = (l: CoachLook) => { if (rival) rival.coachLook = l; else if (helper) helper.look = l; else c.coachLook = l; update(); };
  /** What is on the stage: everyday, or what goes over it on a cold, wet or hot day. */
  const said = JSON.stringify(whole), look = useMemo(() => forDay(whole, day), [said, day]); // eslint-disable-line react-hooks/exhaustive-deps
  const change = (l: Partial<CoachLook>, sound: Parameters<typeof gmUi>[0] = "lockIn") => {
    setPast((x) => [...x.slice(-39), whole]);
    const of = day && Object.keys(l).length === 1 && (OUTFIT as readonly string[]).includes(Object.keys(l)[0]) ? day : null;
    // The first change to a day's outfit keeps the rest of what is on the stage.
    if (of) put({ ...whole, days: { ...whole.days, [of]: { ...(whole.days?.[of] ?? Object.fromEntries(OUTFIT.filter((k) => look[k] !== whole[k]).map((k) => [k, look[k]]))), ...l } } });
    else put({ ...whole, ...l });
    gmUi(sound);
  };
  const undo = () => { const l = past[past.length - 1]; if (!l) return; put(l); setPast(past.slice(0, -1)); gmUi("lockIn"); };
  const pick = (id: string) => { setWho(id); setPast([]); setDay(null); };
  const man = useMemo(() => ({ num: 0, heightIn: look.heightIn, weightLb: weightOfLook(look) }), [look]);
  /** Any color at all: a picker, and a box to type its number into. `now` is what the piece is without one. */
  const mix = (key: Piece["key"], label: string, now: string, empty?: string) => {
    const own = look[key] as string, on = isHex(own);
    return <div className="gx-mix"><input type="color" value={on ? own : now} aria-label={`${label}, any color`} onChange={(e) => change({ [key]: e.target.value })} /><input type="text" key={`${key}${on ? own : ""}`} defaultValue={on ? own : ""} placeholder="#1B3A6B" maxLength={7} spellCheck={false} aria-label={`${label}, color number`} onBlur={(e) => { const t = `#${e.target.value.trim().replace(/^#/, "")}`; if (isHex(t) && t.toLowerCase() !== own.toLowerCase()) change({ [key]: t as Hex }); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); e.stopPropagation(); }} />{on && empty !== undefined && <button type="button" onClick={() => change({ [key]: empty })}>Clear</button>}</div>;
  };
  const field = (x: Piece) => {
    const v = look[x.key];
    if (x.key.endsWith("Hex")) return mix(x.key, x.label, x.key === "eyeHex" ? "#3D2A1A" : HAIR_COLORS[look.hairColor], "");
    if (x.swatches) return <><div className="gx-swatches">{x.swatches.map((hex, i) => <button key={hex} type="button" aria-pressed={v === i && !(x.tint && look[x.tint])} aria-label={`${x.label} ${i + 1} of ${x.swatches!.length}`} style={{ background: hex }} onClick={() => change({ [x.key]: i, ...(x.tint && look[x.tint] ? { [x.tint]: "" } : {}) })} />)}</div>{x.tint && mix(x.tint, x.label, x.key === "skin" ? SKIN_TONES[look.skin] : HAIR_COLORS[look.hairColor], "")}</>;
    if (x.range) return <label className="gx-slide"><span>{x.ends![0]}</span><input type="range" min={x.range[0]} max={x.range[1]} step={1} value={v as number} aria-label={x.label} aria-valuetext={x.key === "heightIn" ? heightText(v as number) : `${(v as number) + 1} of ${x.range[1] + 1}`} onChange={(e) => change({ [x.key]: Number(e.target.value) })} /><span>{x.ends![1]}</span></label>;
    if (!x.options) return <div className="gx-choices">{([[true, "On"], [false, "Off"]] as const).map(([b, n]) => <button key={n} type="button" aria-pressed={v === b} onClick={() => change({ [x.key]: b })}>{n}</button>)}</div>;
    const dot = (o: string) => (x.key === "legs" ? legInk({ legs: o as CoachLook["legs"] }, team.colors) : o === "cut" ? "transparent" : clothInk(o as CoachLook["topColor"], team.colors));
    if (x.ink) return <><div className="gx-choices gx-inks">{x.options.map((o) => <button key={o} type="button" aria-pressed={v === o} onClick={() => change({ [x.key]: o })}><i className="gx-dot" style={{ background: dot(o) }} />{x.names?.[o] ?? o}</button>)}</div>{mix(x.key, x.label, isHex(v) ? v : v === "cut" ? "#7D838A" : dot(v as string))}</>;
    return <div className="gx-choices">{x.options.map((o) => { const num = typeof v === "number"; return <button key={o} type="button" aria-pressed={String(v) === o} onClick={() => change({ [x.key]: num ? Number(o) : o })}>{x.names?.[o] ?? o}</button>; })}</div>;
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
          <div className="gx-presets" role="group" aria-label="Start from">{PRESETS.map((p) => <button key={p.name} type="button" onClick={() => { setDay(null); change({ ...p.look }); }}><b>{p.name}</b></button>)}</div>
          <div className="gx-choices gx-days" role="group" aria-label="Outfit for">{([[null, "Everyday"], ["cold", "Cold"], ["rain", "Rain"], ["heat", "Hot"]] as const).map(([d, n]) => <button key={n} type="button" aria-pressed={day === d} onClick={() => { setDay(d); if (d && !dressy(shelf)) setShelf(COACH_SHELVES.findIndex((q) => q.name === "Top")); }}>{n}</button>)}{day && whole.days?.[day] && <button type="button" onClick={() => { setPast((q) => [...q.slice(-39), whole]); const rest = { ...whole.days }; delete rest[day]; put({ ...whole, days: rest }); }}>Take this outfit away</button>}</div>
          <div className="gx-gear-tabs" role="tablist" aria-label="Layers">{COACH_SHELVES.map((s, i) => day && !dressy(i) ? null : <button key={s.name} type="button" role="tab" id={`layer-${i}`} aria-controls="layer-panel" aria-selected={shelf === i} tabIndex={shelf === i ? 0 : -1} onClick={() => setShelf(i)} onKeyDown={(e) => { const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!by) return; let n = i; do n = (n + by + COACH_SHELVES.length) % COACH_SHELVES.length; while (day && !dressy(n)); setShelf(n); document.getElementById(`layer-${n}`)?.focus(); e.preventDefault(); e.stopPropagation(); }}>{s.name}</button>)}</div>
          <div id="layer-panel" key={shelf} role="tabpanel" aria-labelledby={`layer-${shelf}`} className="gx-gear-list gx-maker-list">
            {COACH_SHELVES[shelf].pieces.filter((x) => (!x.when || x.when(look)) && (!day || (OUTFIT as readonly string[]).includes(x.key))).map((x, i) => <fieldset key={x.key} style={{ "--i": i } as React.CSSProperties}><legend>{x.label}{x.key === "heightIn" && <span>{heightText(look.heightIn)}, {weightOfLook(look)} lb</span>}</legend>{field(x)}</fieldset>)}
          </div>
          <div className="gx-gear-do">
            <Btn small onClick={() => { setDay(null); change(inventLook("surprise", who, seed, c.seed)); setSeed(seed + 1); }}><Shuffle size={16} aria-hidden="true" /> Surprise me</Btn>
            <Btn small onClick={undo} disabled={!past.length}><Undo2 size={16} aria-hidden="true" /> Undo</Btn>
          </div>
        </Slab>
      </div>
    </div>
  );
}
