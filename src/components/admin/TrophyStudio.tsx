import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as Press, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Copy, Pause, Play, Plus, Redo2, Search, Trash2, Undo2, Upload, Wand2 } from "lucide-react";
import { giveCustom, type AdminUser } from "../../lib/admin";
import { GOD, TIER_LABEL } from "../../lib/achievements";
import { METALS, NAME_MAX, newCustomId, previewTrophy, TEXT_MAX, tierNameOf, type CustomTrophy, type Metal, type TierColors, type TrophyMoment } from "../../lib/customTrophies";
import { ART_MAX, cleanShow, CUP_MOVES, isDrawing, LAYERS, MAX_LAYERS, MAX_LEN, MIN_LEN, newLayer, PRESETS, SOUNDS, surprise, WORD_MAX, WORD_MOVES, type LayerKind, type ShowLayer, type ShowSound, type TrophyShow } from "../../lib/trophyShow";
import { playTrophy } from "../../lib/sfx";
import { UserAvatar } from "../avatar/AvatarView";
import { MadeShow } from "../console/MadeShow";
import { Emblem, TrophyArt, TrophyCup3D } from "../console/TrophyArt";
import { CUSTOM_EMBLEMS } from "../console/trophyEmblems";
import "./trophyStudio.css";

const metalName = (m: Metal) => (m === "secret" ? "Secret" : TIER_LABEL[m]);
const step = (v: number) => Math.round(v * 20) / 20;

/** A drawing pad of 24 by 24, the size every other emblem is drawn in. What is drawn is kept as lines, so it is sharp at any size. */
function DrawPad({ value, onChange }: { value: string; onChange: (d: string) => void }) {
  const [now, setNow] = useState(""), pts = useRef<Array<[number, number]>>([]);
  const at = (e: Press<SVGSVGElement>): [number, number] => { const r = e.currentTarget.getBoundingClientRect(), f = (v: number, n: number) => Math.round(Math.min(23, Math.max(1, (v / n) * 24)) * 10) / 10; return [f(e.clientX - r.left, r.width), f(e.clientY - r.top, r.height)]; };
  const text = () => pts.current.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("");
  const strokes = value.split(/(?=M)/).filter(Boolean);
  const end = () => {
    if (!pts.current.length) return;
    // A tap is a dot.
    if (pts.current.length === 1) pts.current.push([pts.current[0][0] + 0.1, pts.current[0][1]]);
    if (value.length + now.length < 6000) onChange(value + text());
    pts.current = []; setNow("");
  };
  return (
    <div className="ts-draw">
      <svg viewBox="0 0 24 24" role="img" aria-label="Drawing pad. Draw with a mouse, a finger or a pen." onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pts.current = [at(e)]; setNow(text()); }}
        onPointerMove={(e) => { if (!pts.current.length) return; const p = at(e), q = pts.current.at(-1)!; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.45) return; pts.current.push(p); setNow(text()); }} onPointerUp={end} onPointerCancel={end}>
        <path className="ts-lines" d="M6 0V24M12 0V24M18 0V24M0 6H24M0 12H24M0 18H24" />
        <path className="ts-ink" d={(value + now) || "M0 0"} />
      </svg>
      <span>
        <button type="button" className="btn btn-secondary" disabled={!strokes.length} onClick={() => onChange(strokes.slice(0, -1).join(""))}><Undo2 size={16} /> Take back a line</button>
        <button type="button" className="btn btn-quiet" disabled={!strokes.length} onClick={() => onChange("")}>Clear</button>
      </span>
    </div>
  );
}

/** Any picture, made to fit and small enough to travel with the trophy. See-through parts stay see-through. */
async function shrinkArt(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("That file is not a picture.")); i.src = url; });
    for (const side of [128, 96, 72, 48]) {
      const c = document.createElement("canvas"), k = side / Math.max(img.naturalWidth, img.naturalHeight, 1), w = img.naturalWidth * k, h = img.naturalHeight * k, g = c.getContext("2d");
      c.width = c.height = side;
      if (!g) break;
      g.drawImage(img, (side - w) / 2, (side - h) / 2, w, h);
      for (const q of [0.85, 0.6]) { const out = c.toDataURL("image/webp", q); if (out.length <= ART_MAX) return out; }
    }
    throw new Error("That picture is too detailed. Try a simpler one.");
  } finally { URL.revokeObjectURL(url); }
}

type Pic = { how: "pick" | "draw" | "send"; emblem: string; line: string; sent: string };

const Slide = ({ label, value, min, max, by = 1, unit = "", onChange }: { label: string; value: number; min: number; max: number; by?: number; unit?: string; onChange: (v: number) => void }) => (
  <label className="ts-slide"><span>{label}<b>{value}{unit}</b></span><input type="range" min={min} max={max} step={by} value={value} onChange={(e) => onChange(Number(e.target.value))} /></label>
);
const Pick = ({ label, value, options, onChange }: { label: string; value: string; options: Record<string, string>; onChange: (v: string) => void }) => (
  <label className="ts-pick"><span>{label}</span><select className="input" value={value} onChange={(e) => onChange(e.target.value)}>{Object.entries(options).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
);
const Color = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => (
  <label className="ts-color"><span>{label}</span><input type="color" value={value} onChange={(e) => onChange(e.target.value)} /></label>
);

/** The film: a stage to watch it on, a slider through it, and a row for each layer whose bar is dragged about and pulled longer. */
function Film({ show, set, def }: { show: TrophyShow; set: (s: TrophyShow, more?: boolean) => void; def: { id: string; tier: Metal; emblem: string; art?: string } }) {
  const stage = useRef<HTMLDivElement>(null), head = useRef<HTMLInputElement>(null), line = useRef<HTMLElement>(null), at = useRef(0);
  const [on, setOn] = useState(false), [sel, setSel] = useState(() => show.layers.findIndex((l) => l.k === "cup")), [sound, setSound] = useState(true);
  const now = show.layers[sel] as ShowLayer | undefined;
  /** Every animation on the stage is put at the same moment: the browser is the film projector. */
  const seek = (t: number) => {
    at.current = t;
    for (const a of stage.current?.getAnimations({ subtree: true }) ?? []) { a.pause(); a.currentTime = t * 1000; }
    if (head.current) head.current.value = String(t);
    line.current?.style.setProperty("--now", String(t / show.len));
  };
  useLayoutEffect(() => seek(Math.min(at.current, show.len))); // Whatever was changed, the picture stays where it was.
  useEffect(() => {
    if (!on) return;
    let raf = 0, last = performance.now(), rung = at.current > show.at;
    const loop = (t: number) => {
      const next = at.current + Math.min(0.1, (t - last) / 1000);
      last = t;
      if (!rung && sound && show.sound !== "none" && next >= show.at) { rung = true; playTrophy(show.sound); }
      if (next >= show.len) { seek(show.len); setOn(false); return; }
      seek(next);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [on, show, sound]); // eslint-disable-line react-hooks/exhaustive-deps
  const change = (i: number, p: Partial<ShowLayer>, more = false) => set({ ...show, layers: show.layers.map((l, k) => (k === i ? { ...l, ...p } : l)) }, more);
  const drag = (e: Press<HTMLElement>, i: number, how: "move" | "end") => {
    e.preventDefault(); e.stopPropagation(); setSel(i); setOn(false);
    const el = e.currentTarget, w = el.closest(".ts-track")!.getBoundingClientRect().width, x0 = e.clientX, l = show.layers[i];
    let first = true;
    const go = (m: PointerEvent) => {
      const by = ((m.clientX - x0) / w) * show.len;
      const p = how === "move" ? { t: step(Math.min(show.len - l.d, Math.max(0, l.t + by))) } : { d: step(Math.min(show.len - l.t, Math.max(0.2, l.d + by))) };
      change(i, p, !first); first = false;
    };
    const up = () => { el.removeEventListener("pointermove", go); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); };
    el.setPointerCapture(e.pointerId); el.addEventListener("pointermove", go); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  };
  const move = (i: number, by: number) => { const list = [...show.layers], [l] = list.splice(i, 1); list.splice(i + by, 0, l); set({ ...show, layers: list }); setSel(i + by); };
  const add = (k: LayerKind) => { set({ ...show, layers: [...show.layers, newLayer(k, show.len)] }); setSel(show.layers.length); };
  const length = (len: number) => set({ ...show, len, at: Math.min(show.at, len), layers: show.layers.map((l) => { const t = Math.min(l.t, step(len - 0.2)); return { ...l, t, d: step(Math.min(l.d, len - t)) }; }) }, true);
  return (
    <div className="ts-film">
      <div ref={stage} className="ts-stage" aria-label="The animation" role="img">
        <MadeShow show={show} emblem={<Emblem def={def} strokeWidth={2.2} />} cup={<span className="tn-hero-cup"><TrophyCup3D def={def} layers={9} /></span>} />
      </div>
      <div className="ts-play">
        <button type="button" className="icon-btn" aria-label={on ? "Pause" : "Play"} onClick={() => { if (!on && at.current >= show.len - 0.05) seek(0); setOn(!on); }}>{on ? <Pause size={18} /> : <Play size={18} />}</button>
        <input ref={head} type="range" min={0} max={show.len} step={0.02} defaultValue={0} aria-label="Moment" onChange={(e) => { setOn(false); seek(Number(e.target.value)); }} />
        <label className="ts-check"><input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} /> Sound</label>
      </div>
      <div className="ts-whole">
        <Slide label="Length" value={show.len} min={MIN_LEN} max={MAX_LEN} by={0.5} unit=" s" onChange={length} />
        <Color label="Middle" value={show.from} onChange={(from) => set({ ...show, from }, true)} />
        <Color label="Edges" value={show.to} onChange={(to) => set({ ...show, to }, true)} />
        <Pick label="Sound" value={show.sound} options={SOUNDS} onChange={(v) => { set({ ...show, sound: v as ShowSound }); if (v !== "none") playTrophy(v as Exclude<ShowSound, "none">); }} />
        <Slide label="Sound begins" value={show.at} min={0} max={show.len} by={0.1} unit=" s" onChange={(v) => set({ ...show, at: v }, true)} />
      </div>
      <ol className="ts-rows" ref={(el) => { line.current = el; }}>
        {show.layers.map((l, i) => (
          <li key={i} className={i === sel ? "is-on" : ""}>
            <button type="button" className="ts-name" aria-pressed={i === sel} onClick={() => setSel(i)}><i style={{ background: l.color }} />{l.k === "word" ? `“${l.word}”` : LAYERS[l.k]}</button>
            <span className="ts-track">
              <button type="button" className="ts-bar" aria-label={`${LAYERS[l.k]}: begins at ${l.t} s, takes ${l.d} s. Arrow keys move it, with Shift they make it longer or shorter.`} style={{ left: `${(l.t / show.len) * 100}%`, width: `${(l.d / show.len) * 100}%`, "--c": l.color } as React.CSSProperties}
                onPointerDown={(e) => drag(e, i, "move")} onFocus={() => setSel(i)}
                onKeyDown={(e) => { const by = e.key === "ArrowLeft" ? -0.1 : e.key === "ArrowRight" ? 0.1 : 0; if (!by) return; e.preventDefault(); e.stopPropagation(); change(i, e.shiftKey ? { d: step(Math.min(show.len - l.t, Math.max(0.2, l.d + by))) } : { t: step(Math.min(show.len - l.d, Math.max(0, l.t + by))) }, e.repeat); }}>
                <span className="ts-grip" onPointerDown={(e) => drag(e as unknown as Press<HTMLElement>, i, "end")} />
              </button>
            </span>
          </li>
        ))}
      </ol>
      <div className="ts-edit">
        {now && (
          <div className="ts-one" key={sel}>
            <h4>{LAYERS[now.k]}</h4>
            {now.k === "cup" && <Pick label="How it comes in" value={now.m!} options={CUP_MOVES} onChange={(m) => change(sel, { m })} />}
            {now.k === "word" && <><label className="ts-pick"><span>Words</span><input className="input" value={now.word} maxLength={WORD_MAX} onChange={(e) => change(sel, { word: e.target.value || " " }, true)} /></label><Pick label="How they come in" value={now.m!} options={WORD_MOVES} onChange={(m) => change(sel, { m })} /></>}
            {!["cup", "shake"].includes(now.k) && <Color label="Color" value={now.color} onChange={(color) => change(sel, { color }, true)} />}
            {!["flash", "curtain", "grid", "tiles"].includes(now.k) && <Slide label={now.k === "shake" ? "Strength" : "Size"} value={now.s} min={1} max={10} onChange={(s) => change(sel, { s }, true)} />}
            {!["cup", "word", "rays", "glow", "flash", "curtain", "grid", "shake"].includes(now.k) && <Slide label="How many" value={now.n} min={1} max={10} onChange={(n) => change(sel, { n }, true)} />}
            <span className="ts-tools">
              <button type="button" className="icon-btn" aria-label="Further back" disabled={sel === 0} onClick={() => move(sel, -1)}><ArrowUp size={17} /></button>
              <button type="button" className="icon-btn" aria-label="Further to the front" disabled={sel === show.layers.length - 1} onClick={() => move(sel, 1)}><ArrowDown size={17} /></button>
              <button type="button" className="icon-btn" aria-label="Copy this layer" disabled={now.k === "cup" || show.layers.length >= MAX_LAYERS} onClick={() => { set({ ...show, layers: [...show.layers.slice(0, sel + 1), { ...now }, ...show.layers.slice(sel + 1)] }); setSel(sel + 1); }}><Copy size={17} /></button>
              <button type="button" className="icon-btn" aria-label="Remove this layer" disabled={now.k === "cup"} onClick={() => { set({ ...show, layers: show.layers.filter((_, k) => k !== sel) }); setSel(Math.max(0, sel - 1)); }}><Trash2 size={17} /></button>
            </span>
          </div>
        )}
        <div className="ts-add">
          <h4>Add a layer <small>{show.layers.length} of {MAX_LAYERS}</small></h4>
          <div>{(Object.keys(LAYERS) as LayerKind[]).filter((k) => k !== "cup").map((k) => <button key={k} type="button" className="ts-chip" disabled={show.layers.length >= MAX_LAYERS} onClick={() => add(k)}><Plus size={13} /> {LAYERS[k]}</button>)}</div>
        </div>
      </div>
    </div>
  );
}

/** Where the admin makes a trophy: what it says, its picture, its animation, and everybody who gets it. */
export function TrophyStudio({ users, busy, act }: { users: readonly AdminUser[]; busy: boolean; act: (key: string, run: () => Promise<void>) => Promise<void> }) {
  const [id, setId] = useState<string | null>(null), [label, setLabel] = useState(""), [text, setText] = useState(""), [tier, setTier] = useState<Metal>("secret"), [when, setWhen] = useState<TrophyMoment>("now");
  const [tierLabel, setTierLabel] = useState(""), [colors, setColors] = useState<TierColors | null>(null);
  const [pic, setPic] = useState<Pic>({ how: "pick", emblem: "star", line: "", sent: "" }), [show, setShow] = useState<TrophyShow | null>(PRESETS.opening.show);
  const [to, setTo] = useState<ReadonlySet<string>>(new Set()), [find, setFind] = useState(""), [note, setNote] = useState("");
  const past = useRef<TrophyShow[]>([]), future = useRef<TrophyShow[]>([]);
  /** `more`: one of many small steps of the same change, which count as one to take back. */
  const set = (s: TrophyShow, more = false) => { if (show && !more) { past.current = [...past.current.slice(-60), show]; } future.current = []; setShow(s); };
  const back = (from: typeof past, into: typeof past) => { const s = from.current.pop(); if (!s) return; if (show) into.current.push(show); setShow(s); };
  const art = pic.how === "draw" ? pic.line : pic.how === "send" ? pic.sent : "";
  const def = { id: "preview", label: label.trim() || "Your trophy", tier, ...(tierLabel.trim() && { tierLabel: tierLabel.trim().slice(0, 24) }), ...(colors && { colors }), emblem: pic.emblem, ...(art && { art }), ...(show && { show: cleanShow(show) ?? undefined }) };
  /** Every made trophy there is, once, with how many have it. */
  const made = useMemo(() => { const all = new Map<string, { t: CustomTrophy; uids: string[] }>(); for (const u of users) for (const t of u.custom) { const x = all.get(t.id) ?? { t, uids: [] }; x.uids.push(u.uid); all.set(t.id, x); } return [...all.values()].reverse(); }, [users]);
  const shown = users.filter((u) => !find.trim() || `${u.username} ${u.email}`.toLowerCase().includes(find.trim().toLowerCase()));
  const load = (t: CustomTrophy, uids: string[], again: boolean) => {
    setId(again ? t.id : null); setLabel(t.label); setText(t.description); setTier(t.tier); setWhen(t.when); setTierLabel(t.tierLabel ?? ""); setColors(t.colors ?? null); setTo(new Set(again ? uids : [])); setShow(t.show ?? null); past.current = []; future.current = []; setNote("");
    setPic({ how: !t.art ? "pick" : isDrawing(t.art) ? "draw" : "send", emblem: t.emblem || "star", line: t.art && isDrawing(t.art) ? t.art : "", sent: t.art && !isDrawing(t.art) ? t.art : "" });
  };
  const flip = (uid: string) => setTo((s) => { const n = new Set(s); if (!n.delete(uid)) n.add(uid); return n; });
  const give = () => void act("studio", async () => {
    const key = id ?? newCustomId();
    await giveCustom([...to], { label: label.trim(), description: text.trim(), tier, ...(tierLabel.trim() && { tierLabel: tierLabel.trim().slice(0, 24) }), ...(colors && { colors }), emblem: pic.emblem, when, ...(art && { art }), ...(def.show && { show: def.show }) }, key);
    setId(key); setNote(`${id ? "Saved for" : "Given to"} ${to.size === 1 ? "1 player" : `${to.size} players`}.`);
  });
  const Part = ({ title, children }: { title: string; children: ReactNode }) => <section><h3 className="pf-sub">{title}</h3>{children}</section>;
  return (
    <section className="st-card ts" aria-labelledby="ts-h">
      <header><h2 id="ts-h" className="st-card-title">Trophy studio</h2>{id && <button type="button" className="btn btn-quiet" onClick={() => { setId(null); setLabel(""); setText(""); setTierLabel(""); setColors(null); setTo(new Set()); setNote(""); }}><Plus size={16} /> Start a new one</button>}</header>
      {made.length > 0 && Part({ title: "Made before", children: (
        <div className="ts-made">{made.map(({ t, uids }) => (
          <div key={t.id} className={id === t.id ? "is-on" : ""}><TrophyArt def={t} /><span><strong>{t.label}</strong><small>{tierNameOf(t)}, {uids.length === 1 ? "1 player" : `${uids.length} players`}</small></span>
            <button type="button" className="btn btn-secondary" onClick={() => load(t, uids, true)}>Edit or give</button><button type="button" className="icon-btn" aria-label={`Start a new trophy from ${t.label}`} onClick={() => load(t, uids, false)}><Copy size={16} /></button></div>
        ))}</div>
      ) })}
      {Part({ title: "What it is", children: (
        <div className="ad-make">
          <div className="ad-make-top">
            <TrophyArt def={def} />
            <div>
              <input className="input" value={label} maxLength={NAME_MAX} placeholder="Name" aria-label="Trophy name" onChange={(e) => setLabel(e.target.value)} />
              <input className="input" value={text} maxLength={TEXT_MAX} placeholder="What it is for (optional)" aria-label="What it is for" onChange={(e) => setText(e.target.value)} />
            </div>
          </div>
          <div className="ad-metals" role="group" aria-label="Kind">{METALS.map((m) => <button key={m} type="button" className={`segment${tier === m ? " is-on" : ""}`} aria-pressed={tier === m} onClick={() => setTier(m)}>{metalName(m)}</button>)}</div>
          <input className="input" value={tierLabel} maxLength={24} placeholder={`Its own tier name (optional, instead of ${metalName(tier).toLowerCase()})`} aria-label="Its own tier name" onChange={(e) => setTierLabel(e.target.value)} />
          <div className="segmented ts-how" role="group" aria-label="Cup colours">
            <button type="button" className={`segment${!colors ? " is-on" : ""}`} aria-pressed={!colors} onClick={() => setColors(null)}>Usual colours</button>
            <button type="button" className={`segment${colors ? " is-on" : ""}`} aria-pressed={!!colors} onClick={() => setColors((c) => c ?? { hi: "#ffe9a8", mid: "#f7b731", lo: "#8f5f14" })}>Its own colours</button>
          </div>
          {colors && <div className="ts-whole">
            <Color label="Bright edge" value={colors.hi} onChange={(hi) => setColors({ ...colors, hi })} />
            <Color label="Middle" value={colors.mid} onChange={(mid) => setColors({ ...colors, mid })} />
            <Color label="Deep edge" value={colors.lo} onChange={(lo) => setColors({ ...colors, lo })} />
          </div>}
          <p className="field-hint">A tier of its own: the name replaces {metalName(tier).toLowerCase()} wherever the trophy is named, and its colours pour the cup. The show still pops like a {metalName(tier).toLowerCase()} one.</p>
        </div>
      ) })}
      {Part({ title: "Its picture", children: (
        <>
          <div className="segmented ts-how" role="group" aria-label="Where the picture comes from">{([["pick", "Pick one"], ["draw", "Draw one"], ["send", "Upload one"]] as const).map(([k, t]) => <button key={k} type="button" className={`segment${pic.how === k ? " is-on" : ""}`} aria-pressed={pic.how === k} onClick={() => setPic({ ...pic, how: k })}>{t}</button>)}</div>
          {pic.how === "pick" && <div className="ad-emblems" role="group" aria-label="Picture">{Object.entries(CUSTOM_EMBLEMS).map(([k, Icon]) => <button key={k} type="button" className={`icon-btn${pic.emblem === k ? " is-on" : ""}`} aria-label={k} aria-pressed={pic.emblem === k} onClick={() => setPic({ ...pic, emblem: k })}><Icon size={20} aria-hidden="true" /></button>)}</div>}
          {pic.how === "draw" && <DrawPad value={pic.line} onChange={(line) => setPic({ ...pic, line })} />}
          {pic.how === "send" && <label className="btn btn-secondary ts-file"><Upload size={16} /> {pic.sent ? "Choose another picture" : "Choose a picture"}<input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void shrinkArt(f).then((sent) => { setPic({ ...pic, sent }); setNote(""); }, (x: Error) => setNote(x.message)); }} /></label>}
        </>
      ) })}
      {Part({ title: "Its animation", children: (
        <>
          <div className="ts-start">
            <button type="button" className={`ts-chip${show ? "" : " is-on"}`} onClick={() => { if (show) past.current.push(show); setShow(null); }}>The usual one</button>
            {Object.entries(PRESETS).map(([k, p]) => <button key={k} type="button" className="ts-chip" onClick={() => set(p.show)}>{p.name}</button>)}
            <button type="button" className="ts-chip" onClick={() => set(surprise())}><Wand2 size={14} /> Surprise me</button>
            <span><button type="button" className="icon-btn" aria-label="Undo" disabled={!past.current.length} onClick={() => back(past, future)}><Undo2 size={17} /></button><button type="button" className="icon-btn" aria-label="Redo" disabled={!future.current.length} onClick={() => back(future, past)}><Redo2 size={17} /></button></span>
          </div>
          {show ? <Film show={show} set={set} def={def} /> : <p className="field-hint">It pops the way every {metalName(tier).toLowerCase()} trophy does.</p>}
          <div className="ts-give"><button type="button" className="btn btn-secondary" onClick={() => previewTrophy(def)}><Play size={16} /> See it the way they will</button><button type="button" className="btn btn-quiet" onClick={() => previewTrophy(GOD)}>Watch the God trophy</button></div>
        </>
      ) })}
      {Part({ title: "Who gets it", children: (
        <>
          <div className="ts-who">
            <label className="ad-search"><Search size={18} aria-hidden="true" /><input className="input" placeholder="Search" value={find} aria-label="Search players" onChange={(e) => setFind(e.target.value)} /></label>
            <button type="button" className="btn btn-quiet" onClick={() => setTo((s) => new Set([...s, ...shown.map((u) => u.uid)]))}>Tick {find.trim() ? "these" : "everybody"}</button>
            <button type="button" className="btn btn-quiet" disabled={!to.size} onClick={() => setTo(new Set())}>Untick all</button>
          </div>
          <ul className="ts-people">{shown.map((u) => <li key={u.uid}><label><input type="checkbox" checked={to.has(u.uid)} onChange={() => flip(u.uid)} /><UserAvatar name={u.username} avatar={u.avatar} size={28} /><span>{u.username}</span>{id && u.custom.some((t) => t.id === id) && <small>Has it</small>}</label></li>)}</ul>
          <div className="segmented ts-how" role="group" aria-label="When it pops">{([["now", "Right away"], ["login", "Next login"]] as const).map(([k, t]) => <button key={k} type="button" className={`segment${when === k ? " is-on" : ""}`} aria-pressed={when === k} onClick={() => setWhen(k)}>{t}</button>)}</div>
          <div className="ts-give"><button type="button" className="btn btn-primary" disabled={busy || !label.trim() || !to.size} onClick={give}>{id ? "Save for" : "Give to"} {to.size === 1 ? "1 player" : `${to.size} players`}</button><p role="status">{note || (!label.trim() ? "It needs a name." : !to.size ? "Tick everybody who gets it." : "")}</p></div>
        </>
      ) })}
    </section>
  );
}
