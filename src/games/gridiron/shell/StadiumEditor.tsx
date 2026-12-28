/** Design a stadium: start from any club's, change every part of it, and look around inside while you do. */
import { HexColor } from "./HexColor";
import { lazy, Suspense, useMemo, useState } from "react";
import { Shuffle, Undo2 } from "lucide-react";
import { capacityOf, FACADES, GRASSES, homeOf, INDOORS, LANDMARKS, LIGHTS, MIDS, MOWS, ROOFS, SCREENS, SEATS, SHAPES, SPANS, stadiumOf, surpriseStadium, ZONES, type StadiumDesign, CROWDS, wordOf } from "../gmStadium";
import { inkHex, ROLE_NAMES, type Ink } from "../field3d/uniforms";
import type { Angle } from "../field3d/StadiumView";
import type { Career, Team } from "../gmTypes";
import { gmUi } from "../gmUiSfx";
import { userTeam } from "../gmCareer";
import { seatsAt } from "../gmOwner";
import { useGm } from "../screens/ui";
import { Btn, Slab, Title } from "./parts";
import "./stadium.css";

const StadiumView = lazy(() => import("../field3d/StadiumView"));
const WORDS: Record<string, string> = {
  bowl: "Full bowl", horseshoe: "Horseshoe", sidelines: "Two sides", open: "Open sky", canopy: "Canopy", halo: "Floating ring", sails: "Cloth sails", arches: "Great arches", wings: "Wings",
  dome: "Classic dome", glass: "Glass", truss: "Flat, on beams", petals: "Turning petals", spine: "Glass spine", quilt: "Air-held cloth",
  ribs: "Ribbed", brick: "Brick", columns: "Columns", panels: "Colored panels", one: "One color", two: "Second color up top", grey: "Grey", mixed: "Mixed blocks", stripes: "Stripes", fade: "Fade", checks: "Checks", rings: "Rings",
  towers: "Towers", masts: "Sunflower masts", banks: "Low banks", ring: "All the way round", ends: "Both ends", corners: "All four corners", center: "Over midfield",
  none: "None", lighthouse: "Lighthouse", smokestacks: "Smokestacks", palms: "Palm trees", rocks: "Mountain peaks", bells: "Bell tower", watertower: "Water tower", derrick: "Derricks", bridge: "Suspension bridge", wheel: "Big wheel", pines: "Pine trees", clocktower: "Clock tower", obelisk: "Obelisk", crystals: "Ice crystals", fins: "Shark fins", torch: "Torches", beacon: "Light masts",
  blocks: "Blocks", halves: "Two halves", speckled: "Speckled", pinstripe: "Pinstripe", burst: "Sunburst", diamonds: "Diamonds", split: "Half and half", own: "Any color", bands: "Bands", wide: "Wide bands", diagonal: "Diagonal", waves: "Waves", solid: "Plain", natural: "Natural", deep: "Deep green", bright: "Bright green", dry: "Sun-dried", club: "Club color", plain: "Painted", frame: "Framed", slashes: "Slashes", bare: "Name only", crest: "Logo", huge: "Huge logo", small: "Small logo",
};
const CROWD_NAME = { mixed: "What they like", main: "All in the main color", second: "All in the second color", white: "White out", black: "Black out", own: "Any color" } as const;
/** The same word means other things in other places. */
const OWN: Record<string, Record<string, string>> = { screens: { one: "One giant" }, landmark: { masts: "Ship masts" }, mid: { none: "Nothing" } };
const TABS = [["bowl", "Building"], ["roof", "Roof and lights"], ["seats", "Seats and colors"], ["field", "Field"]] as const;
type Tab = (typeof TABS)[number][0];
export type StadiumPatch = { arena?: Partial<StadiumDesign> | null; dome?: boolean; stadium?: string };

function Pick<K extends "shape" | "roof" | "indoor" | "facade" | "seats" | "lights" | "screens" | "landmark" | "mow" | "grass" | "zones" | "mid">({ k, label, list, d, set }: { k: K; label: string; list: ReadonlyArray<StadiumDesign[K]>; d: StadiumDesign; set: (p: Partial<StadiumDesign>) => void }) {
  return <fieldset className="ar-pick"><legend>{label}</legend>{list.map((o) => <button key={o} type="button" aria-pressed={d[k] === o} onClick={() => set({ [k]: o } as Partial<StadiumDesign>)}>{OWN[k]?.[o] ?? WORDS[o] ?? o}</button>)}</fieldset>;
}
function Shade({ label, value, colors, onPick }: { label: string; value: Ink; colors: [string, string]; onPick: (i: Ink) => void }) {
  return (
    <fieldset className="ar-ink"><legend>{label}</legend>
      {ROLE_NAMES.map(([r, n]) => <button key={r} type="button" aria-pressed={value === r} aria-label={n} title={n} style={{ background: inkHex(r, colors) }} onClick={() => onPick(r)} />)}
      <HexColor label={`${label}: any color`} value={inkHex(value, colors)} on={value[0] === "#"} onSet={(hex) => onPick(hex as Ink)} />
    </fieldset>
  );
}
function Span({ k, label, d, live, onLive, set, note = "" }: { k: keyof typeof SPANS; label: string; d: StadiumDesign; live: Partial<StadiumDesign>; onLive: (p: Partial<StadiumDesign>) => void; set: (p: Partial<StadiumDesign>) => void; note?: string }) {
  const [lo, hi] = SPANS[k], v = (live[k] as number | undefined) ?? d[k];
  const done = () => { if (live[k] !== undefined) set({ [k]: live[k] }); };
  return <label className="ar-span"><span>{label}</span><input type="range" min={lo} max={hi} value={v} onChange={(e) => onLive({ [k]: Number(e.target.value) })} onPointerUp={done} onKeyUp={done} onBlur={done} /><output>{v}{note}</output></label>;
}

/** The designer itself, for any club. `onChange` keeps what it is given. */
export function StadiumDesigner({ c, t, onChange }: { c: Career; t: Team; onChange: (p: StadiumPatch) => void }) {
  const [tab, setTab] = useState<Tab>("bowl");
  const [angle, setAngle] = useState<Angle>("air");
  const [time, setTime] = useState<"day" | "dusk" | "night">("day");
  const [past, setPast] = useState<Array<{ arena: Team["arena"]; dome: boolean }>>([]);
  const [live, setLive] = useState<Partial<StadiumDesign>>({});
  const [seed, setSeed] = useState(1);
  const d = stadiumOf(t);
  const shown = { ...d, ...live };
  const away = c.teams[(t.id + 9) % c.teams.length];
  const team = useMemo(() => ({ ...t, arena: { ...d, ...live } }), [t, JSON.stringify(d), live]); // eslint-disable-line react-hooks/exhaustive-deps
  const keep = (p: StadiumPatch) => { const was = { arena: t.arena && { ...t.arena }, dome: t.dome }; setPast((x) => [...x.slice(-39), was]); setLive({}); gmUi("lockIn"); onChange(p); };
  const set = (p: Partial<StadiumDesign>) => keep({ arena: { ...d, ...p } });
  const undo = () => { const last = past[past.length - 1]; setPast(past.slice(0, -1)); setLive({}); onChange({ arena: last.arena ?? null, dome: last.dome }); };
  const from = (id: string) => { const x = c.teams[Number(id)]; if (x) keep({ arena: { ...stadiumOf(x) } }); };
  const ink = (k: "roofInk" | "steel" | "seatA" | "seatB" | "wall" | "zoneInk" | "goalInk" | "padInk" | "lineInk" | "turfInk" | "crowdInk", label: string, usual: Ink = "a") => <Shade label={label} value={d[k] ?? usual} colors={t.colors} onPick={(i) => set({ [k]: i })} />;
  return (
    <div className="ar">
      <div className="ar-view">
        <Suspense fallback={<div className="ar-stage"><p role="status">Building the stadium</p></div>}><StadiumView team={team} away={away} dome={t.dome} time={time} angle={angle} /></Suspense>
        <div className="ar-look" role="group" aria-label="Where to look from">{([["air", "From the air"], ["seats", "From the seats"], ["field", "On the field"], ["roof", "Look up"]] as const).map(([k, n]) => <button key={k} type="button" aria-pressed={angle === k} onClick={() => setAngle(k)}>{n}</button>)}</div>
        <div className="ar-look is-time" role="group" aria-label="Time of day">{([["day", "Day"], ["dusk", "Dusk"], ["night", "Night"]] as const).map(([k, n]) => <button key={k} type="button" aria-pressed={time === k} onClick={() => setTime(k)}>{n}</button>)}</div>
      </div>
      <Slab className="ar-side">
        <div className="sar-id">
          <label>Name<input type="text" maxLength={40} key={t.stadium} defaultValue={t.stadium} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== t.stadium) onChange({ stadium: v }); else e.target.value = t.stadium; }} /></label>
          {t.id === c.userTeam && c.club ? <p><b>{seatsAt(c.club.built.seats).toLocaleString("en-US")}</b> seats <span>Add more in the owner's office</span></p> : <p><b>{capacityOf(shown, t.dome).toLocaleString("en-US")}</b> seats</p>}
        </div>
        <div className="ar-start">
          <label>Start from <select value="" onChange={(e) => from(e.target.value)}><option value="">a club's stadium</option>{c.teams.map((x) => <option key={x.id} value={x.id}>{x.city} {x.name}</option>)}</select></label>
          <Btn small onClick={() => { keep({ arena: surpriseStadium(seed * 97 + t.id) }); setSeed(seed + 1); }}><Shuffle size={16} aria-hidden="true" /> Surprise me</Btn>
          <Btn small onClick={undo} disabled={!past.length}><Undo2 size={16} aria-hidden="true" /> Undo</Btn>
          <Btn small onClick={() => keep({ arena: null })} disabled={!t.arena || JSON.stringify(d) === JSON.stringify(homeOf(t))}>Original</Btn>
        </div>
        <div className="ar-tabs" role="tablist" aria-label="Part of the stadium">{TABS.map(([k, n], i) => <button key={k} type="button" role="tab" id={`ar-${k}`} aria-controls="ar-panel" aria-selected={tab === k} tabIndex={tab === k ? 0 : -1} onClick={() => setTab(k)} onKeyDown={(e) => { const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!by) return; e.preventDefault(); const to = TABS[(i + by + TABS.length) % TABS.length][0]; setTab(to); document.getElementById(`ar-${to}`)?.focus(); }}>{n}</button>)}</div>
        <div id="ar-panel" className="ar-panel" role="tabpanel" aria-labelledby={`ar-${tab}`}>
          {tab === "bowl" && <>
            <label className="ar-check"><input type="checkbox" checked={t.dome} onChange={(e) => keep({ dome: e.target.checked })} /><span><b>Plays indoors</b> No weather, no wind, and a roof over everything.</span></label>
            {!t.dome && <Pick k="shape" label="Shape" list={SHAPES} d={d} set={set} />}
            <div className="ar-spans">
              <Span k="lower" label="Lower deck" note=" rows" d={d} live={live} onLive={setLive} set={set} /><Span k="club" label="Club level" note=" rows" d={d} live={live} onLive={setLive} set={set} /><Span k="upper" label="Upper deck" note=" rows" d={d} live={live} onLive={setLive} set={set} /><Span k="dip" label="Lower at the ends" note="%" d={d} live={live} onLive={setLive} set={set} />
            </div>
            <Pick k="facade" label="Outside walls" list={FACADES} d={d} set={set} />{ink("steel", "Steel and walls")}
            {!t.dome && <Pick k="landmark" label="Landmark" list={LANDMARKS} d={d} set={set} />}
          </>}
          {tab === "roof" && <>
            {t.dome ? <Pick k="indoor" label="Roof" list={INDOORS} d={d} set={set} /> : <Pick k="roof" label="Over the seats" list={ROOFS} d={d} set={set} />}
            {ink("roofInk", "Roof color")}
            {!t.dome && d.roof === "open" && <Pick k="lights" label="Lights" list={LIGHTS} d={d} set={set} />}
            <Pick k="screens" label="Video boards" list={t.dome ? SCREENS : SCREENS.filter((x) => x !== "center")} d={d} set={set} />
            <div className="ar-spans"><Span k="screenSize" label="Board size" note="%" d={d} live={live} onLive={setLive} set={set} /></div>
          </>}
          {tab === "seats" && <><Pick k="seats" label="Pattern" list={SEATS} d={d} set={set} />{ink("seatA", "Seats")}{ink("seatB", "Second seat color")}{ink("wall", "Wall round the field")}<fieldset className="ar-pick"><legend>What the fans are asked to wear</legend>{CROWDS.map((o) => <button key={o} type="button" aria-pressed={(d.crowd ?? "mixed") === o} onClick={() => set({ crowd: o })}>{CROWD_NAME[o]}</button>)}</fieldset>{d.crowd === "own" && ink("crowdInk", "Color of the crowd")}</>}
          {tab === "field" && <><Pick k="mow" label="Mowing" list={MOWS} d={d} set={set} /><Pick k="grass" label="Grass" list={GRASSES} d={d} set={set} />{d.grass === "own" && ink("turfInk", "Color of the turf")}<Pick k="mid" label="Midfield" list={MIDS} d={d} set={set} /><Pick k="zones" label="End zones" list={ZONES} d={d} set={set} />{ink("zoneInk", "End zone color")}
            <div className="ar-words">{(["wordA", "wordB"] as const).map((k, i) => <label key={k}>{i ? "Words in the far end zone" : "Words in the near end zone"}<input type="text" maxLength={16} key={`${k}${d[k] ?? ""}`} defaultValue={d[k] ?? ""} placeholder={i ? "Visitors' name" : t.name} onBlur={(e) => { const v = wordOf(e.target.value); if (v !== (d[k] ?? "")) set({ [k]: v || undefined }); }} /></label>)}</div>
            {ink("lineInk", "Lines and numbers", "#DDE0D8")}{ink("goalInk", "Goalposts", "#F2C218")}{ink("padInk", "Goalpost pads")}</>}
        </div>
      </Slab>
    </div>
  );
}

/** Your own club's stadium. */
export function StadiumScreen() {
  const { c, update } = useGm();
  const t = userTeam(c);
  return (
    <div className="gx-page">
      <Title note={<span className="gx-dim">{t.stadium}, {t.city}</span>}>Stadium</Title>
      <StadiumDesigner c={c} t={t} onChange={(p) => {
        if (p.arena === null) delete t.arena; else if (p.arena) t.arena = p.arena;
        if (p.dome !== undefined) t.dome = p.dome;
        if (p.stadium) t.stadium = p.stadium;
        update();
      }} />
    </div>
  );
}
