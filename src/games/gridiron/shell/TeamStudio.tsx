/** God Mode's team designer: name, colours, a logo built in layers, and every part of the uniform, on a player who wears it as you work. */
import { HexColor } from "./HexColor";
import { logoFromFile, logoFromLink, type Fetched } from "../gmLogoImage";
import { lazy, Suspense, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Copy, FlipHorizontal2, Plus, Shuffle, Trash2 } from "lucide-react";
import { wearOf } from "../gmGear";
import { crestColors, crestOf, markNames, type CrestRole } from "../gmCrests";
import { ICONS, MAX_LAYERS, ROLES, SHAPES, type CrestDesign, type CrestLayer } from "../gmCrestDesign";
import type { Career, Team } from "../gmTypes";
import { BODIES, DIGITS, inkHex, PANTS, ROLE_NAMES, SHELLS, SLEEVES, uniformOf, UNIFORMS, type Ink, type Kit, type Uniform, COLLARS, MOST_ALTS, WHENS, type Alternate } from "../field3d/uniforms";
import { TeamLogo } from "../screens/ui";
import { Btn, Slab } from "./parts";
import "./studio.css";

const GearView = lazy(() => import("../field3d/GearView"));
type Patch = Extract<import("../gmGod").GodEdit, { op: "team.set" }>["patch"];
const TABS = [["identity", "Name and colors"], ["logo", "Logo"], ["helmet", "Helmet"], ["jersey", "Jersey"], ["legs", "Pants and socks"]] as const;
type Tab = (typeof TABS)[number][0];

const WORDS: Record<string, string> = {
  checker: "Checkered back", mohawk: "Spiked stripe", brow: "Front band", camo: "Camouflage", swoosh: "Swoosh", rays: "Sun rays", split: "Half and half", chevron: "Chevrons", bars: "Shoulder bars", quarters: "Quarters", speckle: "Speckled", sunset: "Sunset", single: "One stripe", arrow: "Arrows", stars: "Stars", piping: "Piping", calf: "Two-tone",
  plain: "Plain", stripe: "One stripe", triple: "Three stripes", wide: "Wide stripe", tapered: "Tapered", wing: "Wings", fade: "Fade", halves: "Two halves", slashes: "Slashes", crown: "Crown", band: "Band", scales: "Scales", flames: "Flames", bolt: "Bolt", snow: "Snow", horns: "Horns",
  yoke: "Shoulders", sides: "Side panels", pinstripe: "Pinstripes", chest: "Chest band", loops: "Shoulder loops", slant: "Slanted", hem: "Hem bands", waves: "Waves", sash: "Sash", two: "Two stripes", three: "Three stripes", cuff: "Cuffs", zigzag: "Zigzag", checks: "Checks", raglan: "Raglan", one: "One stripe", block: "Block",
  round: "Round", stencil: "Stencil", slab: "Slab", sharp: "Sharp", matte: "Matte", gloss: "Gloss", metal: "Metallic",
};
const ROLE_LABEL: Record<CrestRole, string> = { primary: "Main color", secondary: "Second color", light: "Light", dark: "Dark" };

function Chips<T extends string>({ label, value, options, words = WORDS, onPick }: { label: string; value: T; options: readonly T[]; words?: Record<string, string>; onPick: (v: T) => void }) {
  return <fieldset className="tu-chips"><legend>{label}</legend>{options.map((o) => <button key={o} type="button" aria-pressed={o === value} onClick={() => onPick(o)}>{words[o] ?? o}</button>)}</fieldset>;
}
const Shade = ({ label, value, on, onSet }: { label: string; value: string; on?: boolean; onSet: (hex: string) => void }) => <HexColor label={label} value={value} on={on} onSet={onSet} />;
/** A colour by what it is to the club, or any colour at all. */
function InkPick({ label, value, colors, onPick }: { label: string; value: Ink; colors: [string, string]; onPick: (i: Ink) => void }) {
  const own = value[0] === "#";
  return (
    <fieldset className="tu-ink"><legend>{label}</legend>
      {ROLE_NAMES.map(([r, n]) => <button key={r} type="button" aria-pressed={value === r} aria-label={n} title={n} style={{ background: inkHex(r, colors) }} onClick={() => onPick(r)} />)}
      <Shade label={`${label}: any color`} value={inkHex(value, colors)} on={own} onSet={(hex) => onPick(hex as Ink)} />
    </fieldset>
  );
}
const Slide = ({ label, value, min, max, step = 1, onSet }: { label: string; value: number; min: number; max: number; step?: number; onSet: (v: number) => void }) => {
  const [live, setLive] = useState<number | null>(null);
  const done = () => { if (live !== null && live !== value) onSet(live); setLive(null); };
  return <label className="tu-slide"><span>{label}</span><input type="range" min={min} max={max} step={step} value={live ?? value} onChange={(e) => setLive(Number(e.target.value))} onPointerUp={done} onKeyUp={done} onBlur={done} /><b>{live ?? value}</b></label>;
};

/** A design to start from: the club's own mark, or its shape and letters. */
const firstDesign = (t: Team): CrestDesign => t.logo.design ?? (crestOf(t) ? { layers: [{ art: `club:${t.name}`, ink: "primary", x: 50, y: 50, size: 100 }] } : { layers: [{ art: `shape:${t.logo.shape in SHAPES ? t.logo.shape : "shield"}`, ink: "primary", edge: "dark", width: 5, x: 50, y: 50, size: 90 }, { art: `text:${t.logo.glyph}`, ink: "light", edge: "dark", width: 3, x: 50, y: 48, size: 48 }] });
const layerName = (l: CrestLayer) => { const [k, n] = l.art.split(":"); return k === "text" ? `Letters ${n}` : k === "club" ? n : `${n[0].toUpperCase()}${n.slice(1)}`; };
const LogoPreview = ({ team, design, size }: { team: Team; design: CrestDesign; size: number }) => <TeamLogo team={useMemo(() => ({ ...team, logo: { ...team.logo, design } }), [team, design])} size={size} />;

/** A logo that is a picture: from a link, or from this device. */
function PictureLogo({ t, set }: { t: Team; set: (p: Patch) => void }) {
  const [link, setLink] = useState(t.logo.image?.src ?? "");
  const [clear, setClear] = useState(true);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const take = async (job: Promise<Fetched>) => {
    setBusy(true);
    setBad("");
    const r = await job;
    setBusy(false);
    if (r.ok) set({ logo: { image: r.image } });
    else setBad(r.reason);
  };
  return (
    <section className="tu-pic" aria-label="Use a picture as the logo">
      <h3>Use a picture</h3>
      <form className="tu-row" onSubmit={(e) => { e.preventDefault(); if (!busy) void take(logoFromLink(link, clear)); }}>
        <input type="url" className="tu-link" value={link} aria-label="Link to a picture" placeholder="https://example.com/logo.png" onChange={(e) => { setLink(e.target.value); setBad(""); }} />
        <Btn small look="main" type="submit" disabled={busy || !link.trim()}>{busy ? "Loading" : "Use this link"}</Btn>
        <Btn small disabled={busy} onClick={() => file.current?.click()}>Choose a file</Btn>
        <input ref={file} type="file" accept="image/*" hidden aria-label="Logo picture" onChange={(e) => { const f = e.target.files?.[0]; if (f) void take(logoFromFile(f, clear)); e.target.value = ""; }} />
      </form>
      <label className="tu-check"><input type="checkbox" checked={clear} onChange={(e) => setClear(e.target.checked)} />Remove a plain background</label>
      {bad && <p className="tu-bad" role="alert">{bad}</p>}
      {t.logo.image && <div className="tu-id"><TeamLogo team={t} size={132} /><div><p>This picture is on the helmet, the field, the scorebug and everywhere else.</p><Btn small look="quiet" onClick={() => { set({ logo: { image: null } }); setLink(""); }}>Take the picture off</Btn></div></div>}
    </section>
  );
}

function LogoTab({ t, set }: { t: Team; set: (p: Patch) => void }) {
  const d = useMemo(() => firstDesign(t), [t]);
  const [at, setAt] = useState(d.layers.length - 1);
  const [adding, setAdding] = useState<"shape" | "icon" | "club" | "text" | null>(null);
  const [word, setWord] = useState("");
  const put = (next: CrestDesign) => set({ logo: { design: next } });
  const i = Math.min(at, d.layers.length - 1), l = d.layers[i];
  const change = (more: Partial<CrestLayer>) => put({ ...d, layers: d.layers.map((x, k) => (k === i ? { ...x, ...more } : x)) });
  const add = (art: string) => { put({ ...d, layers: [...d.layers, { art, ink: art.startsWith("text:") ? "light" : "secondary", edge: "dark", width: 3, x: 50, y: 50, size: art.startsWith("club:") ? 80 : 55 }] }); setAt(d.layers.length); setAdding(null); };
  const shift = (by: -1 | 1) => { const n = [...d.layers]; [n[i], n[i + by]] = [n[i + by], n[i]]; put({ ...d, layers: n }); setAt(i + by); };
  const inks = crestColors(t.colors, { ...t.logo, design: d });
  const stage = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null);
  const spot = (e: React.PointerEvent) => { const m = new DOMPoint(e.clientX, e.clientY).matrixTransform(stage.current!.getScreenCTM()!.inverse()); return { x: m.x, y: m.y }; };
  const shown = ghost ? { ...d, layers: d.layers.map((x, k) => (k === i ? { ...x, ...ghost } : x)) } : d;
  const tile = (art: string, label: string) => <button key={art} type="button" className="tu-tile" aria-label={label} title={label} onClick={() => add(art)}><LogoPreview team={t} design={{ layers: [{ art, ink: "primary", edge: "dark", width: 2, x: 50, y: 50, size: 86 }] }} size={44} /></button>;
  return (
    <div className="tu-logo">
      <div className="tu-canvas">
        <LogoPreview team={t} design={shown} size={320} />
        <svg ref={stage} viewBox="0 0 100 100" className="tu-grab" role="img" aria-label="The logo. Drag to move the chosen layer."
          onPointerDown={(e) => { const p = spot(e); drag.current = { ...p, ox: l.x, oy: l.y }; stage.current!.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (!drag.current) return; const p = spot(e); setGhost({ x: Math.round(drag.current.ox + p.x - drag.current.x), y: Math.round(drag.current.oy + p.y - drag.current.y) }); }}
          onPointerUp={() => { drag.current = null; if (ghost) change(ghost); setGhost(null); }} />
      </div>
      <div className="tu-layers">
        <ol>{d.layers.map((x, k) => <li key={k}><button type="button" aria-pressed={k === i} onClick={() => setAt(k)}><LogoPreview team={t} design={{ layers: [{ ...x, x: 50, y: 50, size: 86 }], inks: d.inks }} size={30} /><span>{layerName(x)}</span></button></li>).reverse()}</ol>
        <div className="tu-row">
          <Btn small disabled={i >= d.layers.length - 1} aria-label="Bring the layer forward" onClick={() => shift(1)}><ArrowUp size={16} /></Btn><Btn small disabled={i === 0} aria-label="Send the layer back" onClick={() => shift(-1)}><ArrowDown size={16} /></Btn>
          <Btn small aria-label="Copy the layer" disabled={d.layers.length >= MAX_LAYERS} onClick={() => { put({ ...d, layers: [...d.layers.slice(0, i + 1), { ...l, x: l.x + 5, y: l.y + 5 }, ...d.layers.slice(i + 1)] }); setAt(i + 1); }}><Copy size={16} /></Btn>
          <Btn small aria-label="Delete the layer" disabled={d.layers.length < 2} onClick={() => { put({ ...d, layers: d.layers.filter((_, k) => k !== i) }); setAt(Math.max(0, i - 1)); }}><Trash2 size={16} /></Btn>
        </div>
        <div className="tu-row" role="group" aria-label="Add a layer">{([["shape", "Shape"], ["icon", "Picture"], ["club", "Mascot"], ["text", "Letters"]] as const).map(([k, n]) => <Btn key={k} small look={adding === k ? "main" : "line"} aria-expanded={adding === k} disabled={d.layers.length >= MAX_LAYERS} onClick={() => setAdding(adding === k ? null : k)}><Plus size={14} /> {n}</Btn>)}</div>
        {adding === "shape" && <div className="tu-tiles">{Object.keys(SHAPES).map((n) => tile(`shape:${n}`, n))}</div>}
        {adding === "icon" && <div className="tu-tiles">{Object.keys(ICONS).map((n) => tile(`icon:${n}`, n))}</div>}
        {adding === "club" && <div className="tu-tiles">{markNames().map((n) => tile(`club:${n}`, n))}</div>}
        {adding === "text" && <form className="tu-row" onSubmit={(e) => { e.preventDefault(); if (word) add(`text:${word}`); setWord(""); }}><input className="tu-word" value={word} maxLength={6} aria-label="Letters or digits, up to six" placeholder="Up to 6 letters" onChange={(e) => setWord(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} /><Btn small type="submit" disabled={!word}>Add</Btn></form>}
      </div>
      <div className="tu-tune">
        <h3>{layerName(l)}</h3>
        {l.art.startsWith("text:") && <label className="tu-field">Letters<input className="tu-word" key={l.art} defaultValue={l.art.slice(5)} maxLength={6} onBlur={(e) => { const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); if (v && v !== l.art.slice(5)) change({ art: `text:${v}` }); }} /></label>}
        {!l.art.startsWith("club:") && <><Chips label="Fill" value={l.ink} options={ROLES} words={ROLE_LABEL} onPick={(ink) => change({ ink })} /><Chips label="Outline" value={l.edge && l.width ? l.edge : "none"} options={["none", ...ROLES] as const} words={{ none: "None", ...ROLE_LABEL }} onPick={(e) => change(e === "none" ? { edge: undefined, width: undefined } : { edge: e as CrestRole, width: l.width || 4 })} />{l.edge && <Slide label="Outline width" value={l.width ?? 0} min={0} max={12} step={0.5} onSet={(width) => change({ width })} />}</>}
        <Slide label="Size" value={l.size} min={5} max={150} onSet={(size) => change({ size })} /><Slide label="Stretch" value={l.stretch ?? 1} min={0.4} max={2.5} step={0.05} onSet={(stretch) => change({ stretch })} /><Slide label="Turn" value={l.turn ?? 0} min={-180} max={180} step={5} onSet={(turn) => change({ turn })} />
        <Slide label="Left and right" value={l.x} min={-20} max={120} onSet={(x) => change({ x })} /><Slide label="Up and down" value={l.y} min={-20} max={120} onSet={(y) => change({ y })} />
        <Btn small look={l.flip ? "main" : "line"} aria-pressed={!!l.flip} onClick={() => change({ flip: !l.flip || undefined })}><FlipHorizontal2 size={16} /> Mirror</Btn>
        <h3>Colors of this logo</h3>
        <div className="tu-inks">{ROLES.map((r) => <label key={r}><Shade label={ROLE_LABEL[r]} value={inks[r]} onSet={(hex) => put({ ...d, inks: { ...d.inks, [r]: hex } })} />{ROLE_LABEL[r]}</label>)}</div>
        <div className="tu-row">{d.inks && <Btn small look="quiet" onClick={() => put({ layers: d.layers })}>Use the team’s colors</Btn>}{t.logo.design && <Btn small look="quiet" onClick={() => set({ logo: { design: null } })}>Back to the original logo</Btn>}</div>
      </div>
    </div>
  );
}

const pick = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];
/** Somebody else's cut in this club's colours, with a few things swapped. */
function surprise(): Uniform { const a = pick(Object.values(UNIFORMS)); return { ...a, paint: pick(SHELLS), body: pick(BODIES), sleeve: pick(SLEEVES), leg: pick(PANTS), digits: pick(DIGITS), finish: pick(["matte", "gloss", "metal"] as const) }; }

export function TeamStudio({ c, t, set, text, colour }: { c: Career; t: Team; set: (p: Patch) => void; /** The plain fields, drawn by the God Mode screen. */ text: ReactNode; colour: ReactNode }) {
  const [tab, setTab] = useState<Tab>("identity");
  const [away, setAway] = useState(false);
  const u = uniformOf(t);
  const [spare, setSpare] = useState(-1), alt = u.alts?.[spare], kit: Kit = alt ? alt.kit : away ? u.away : u.home, head = alt ?? u;
  const put = (more: Partial<Uniform>) => set({ uniform: { ...u, ...more } });
  /** Changes the spare uniform being looked at, and leaves home and road alone. */
  const putAlt = (more: Partial<Alternate>) => put({ alts: u.alts!.map((a, k) => (k === spare ? { ...a, ...more } : a)) });
  const putHead = (more: Partial<Pick<Uniform, "shell" | "paint">>) => (alt ? putAlt(more) : put(more));
  const putKit = (more: Partial<Kit>) => alt ? putAlt({ kit: { ...kit, ...more } }) : put(away ? { away: { ...kit, ...more } } : { home: { ...kit, ...more } });
  const three = (l: Kit["jersey"], n: number, i: Ink) => l.map((x, k) => (k === n ? i : x)) as Kit["jersey"];
  const model = useMemo(() => Object.values(c.players).filter((p) => p.teamId === t.id && ["WR", "RB", "QB"].includes(p.pos)).sort((a, b) => a.id - b.id)[0], [c.players, t.id]);
  const man = { num: model?.num ?? 12, heightIn: 74, weightLb: 212 };
  const wear = useMemo(() => wearOf(model ?? Object.values(c.players)[0]), [model, c.players]);
  const ink = (label: string, value: Ink, on: (i: Ink) => void) => <InkPick label={label} value={value} colors={t.colors} onPick={on} />;
  return (
    <Slab title={`Design the ${t.name}`} className="tu">
      <div className="tu-tabs" role="tablist" aria-label="What to design">{TABS.map(([k, n]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{n}</button>)}</div>
      <div className={`tu-body${tab === "logo" ? " is-logo" : ""}`}>
        {tab !== "logo" && (
          <div className="tu-view">
            <Suspense fallback={<p role="status">Getting dressed</p>}><GearView man={man} wear={wear} team={alt ? { ...t, uniform: u, wear: spare + 2 } : t} away={away && !alt} look={tab === "helmet" ? "head" : "whole"} /></Suspense>
            <div className="tu-side" role="group" aria-label="Which uniform">{([[false, "Home"], [true, "Away"]] as const).map(([v, n]) => <button key={n} type="button" aria-pressed={!alt && away === v} onClick={() => { setAway(v); setSpare(-1); }}>{n}</button>)}{u.alts?.map((a, k) => <button key={k} type="button" aria-pressed={spare === k} onClick={() => setSpare(k)}>{a.name}</button>)}{(u.alts?.length ?? 0) < MOST_ALTS && <button type="button" onClick={() => { put({ alts: [...(u.alts ?? []), { name: `Alternate ${(u.alts?.length ?? 0) + 1}`, when: "never", kit: structuredClone(kit), shell: [...head.shell], paint: head.paint }] }); setSpare(u.alts?.length ?? 0); }}><Plus size={14} aria-hidden="true" /> Another</button>}</div>
            {alt && <div className="tu-alt"><label className="tu-field">Called<input key={`${spare}${alt.name}`} type="text" maxLength={20} defaultValue={alt.name} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== alt.name) putAlt({ name: v }); }} /></label><Chips label="Comes out by itself" value={alt.when} options={WHENS} words={{ night: "Night games at home", rivals: "Against rivals", playoffs: "In the playoffs", home: "Every home game", never: "Only when you pick it" }} onPick={(when) => putAlt({ when })} /><Btn small look="quiet" onClick={() => { put({ alts: u.alts!.length > 1 ? u.alts!.filter((_, k) => k !== spare) : undefined }); setSpare(-1); }}><Trash2 size={15} aria-hidden="true" /> Throw this one out</Btn></div>}
          </div>
        )}
        <div className="tu-panel">
          {tab === "identity" && <>{text}{colour}<div className="tu-id"><TeamLogo team={t} size={92} /><div className="tu-row"><Btn small onClick={() => put(surprise())}><Shuffle size={16} /> Surprise me</Btn>{t.uniform && <Btn small look="quiet" onClick={() => set({ uniform: null })}>Back to the original uniform</Btn>}</div></div>
            <fieldset className="tu-chips"><legend>Start from another club’s uniform, in these colors</legend>{c.teams.map((o) => <button key={o.id} type="button" onClick={() => put(uniformOf(o))}>{o.abbr}</button>)}</fieldset></>}
          {tab === "logo" && <><PictureLogo key={`p${t.id}`} t={t} set={set} />{!t.logo.image && <LogoTab key={t.id} t={t} set={set} />}</>}
          {tab === "helmet" && <><Chips label="Design" value={head.paint} options={SHELLS} onPick={(paint) => putHead({ paint })} /><Chips label="Finish" value={u.finish} options={["matte", "gloss", "metal"] as const} onPick={(finish) => put({ finish })} />{ink("Shell", head.shell[0], (i) => putHead({ shell: three(head.shell, 0, i) }))}{ink("Design color", head.shell[1], (i) => putHead({ shell: three(head.shell, 1, i) }))}{ink("Trim", head.shell[2], (i) => putHead({ shell: three(head.shell, 2, i) }))}{ink("Facemask", u.mask, (mask) => put({ mask }))}</>}
          {tab === "jersey" && <><Chips label="Cut" value={u.body} options={BODIES} onPick={(body) => put({ body })} /><Chips label="Sleeves" value={u.sleeve} options={SLEEVES} onPick={(sleeve) => put({ sleeve })} /><Chips label="Numbers" value={u.digits} options={DIGITS} onPick={(digits) => put({ digits })} /><Chips label="Outline of the numbers" value={String(u.outline ?? 1)} options={["0", "1", "2"]} words={{ 0: "None", 1: "Normal", 2: "Heavy" }} onPick={(o) => put({ outline: Number(o) })} /><Chips label="On the back" value={u.back ?? "name"} options={["name", "club", "none"] as const} words={{ name: "His name", club: "Team name", none: "Only the number" }} onPick={(back) => put({ back })} /><Chips label="Collar" value={u.collar ?? "vee"} options={COLLARS} words={{ vee: "V", wide: "Wide V", round: "Round", plain: "Same as the jersey" }} onPick={(collar) => put({ collar })} />{ink("Collar color", u.collarInk ?? kit.jersey[1], (collarInk) => put({ collarInk }))}{ink("Jersey", kit.jersey[0], (i) => putKit({ jersey: three(kit.jersey, 0, i) }))}{ink("Second color", kit.jersey[1], (i) => putKit({ jersey: three(kit.jersey, 1, i) }))}{ink("Trim", kit.jersey[2], (i) => putKit({ jersey: three(kit.jersey, 2, i) }))}{ink("Numbers", kit.number, (number) => putKit({ number }))}{ink("Number outline", kit.edge, (edge) => putKit({ edge }))}</>}
          {tab === "legs" && <><Chips label="Stripe" value={u.leg} options={PANTS} onPick={(leg) => put({ leg })} />{ink("Pants", kit.pants[0], (i) => putKit({ pants: three(kit.pants, 0, i) }))}{ink("Stripe color", kit.pants[1], (i) => putKit({ pants: three(kit.pants, 1, i) }))}{ink("Stripe trim", kit.pants[2], (i) => putKit({ pants: three(kit.pants, 2, i) }))}{ink("Belt", u.belt ?? kit.pants[1], (belt) => put({ belt }))}{ink("Socks", kit.socks, (socks) => putKit({ socks }))}</>}
        </div>
      </div>
    </Slab>
  );
}
