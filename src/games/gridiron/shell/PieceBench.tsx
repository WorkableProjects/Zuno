/** The bench where one thing is built at a time: bars on a facemask, the palm of a glove. It is shown on a man while you work. */
import { lazy, Suspense, useContext, useEffect, useMemo, useState } from "react";
import { Copy, Pencil, Plus, Shuffle, Trash2, Undo2 } from "lucide-react";
import { COLOR_NAME, COLORS, inkOf, setGear, SHELVES, wearOf, type Gear, type GearColor, type GearKey } from "../gmGear";
import { BENCH, freshPiece, KINDS, onlyKind, readKind, type Dial, type Kind, type Made } from "../gmPieces";
import { dropPiece, MOST_PIECES, savePiece, useShop, type Piece } from "../gmShop";
import { heightOf, weightOf } from "../gmPhysique";
import type { Player, Team } from "../gmTypes";
import { gmUi } from "../gmUiSfx";
import { DirtyCtx } from "../screens/ui";
import { HexColor } from "./HexColor";
import { Btn, Slab } from "./parts";
import "./gear.css";
import "./pieces.css";

const GearView = lazy(() => import("../field3d/GearView"));
const ICON: Record<Kind, string> = {
  mask: "M10 16c4-6 10-9 22-9s18 3 22 9M9 26c5 3 12 5 23 5s18-2 23-5M12 37c5 4 11 6 20 6s15-2 20-6M22 9v32M42 9v32M10 16v10l2 11M54 16v10l-2 11",
  visor: "M8 18c12-7 36-7 48 0l-3 17c-10 5-32 5-42 0zM18 29l9-12M26 31l10-14",
  mouth: "M8 20c10-7 38-7 48 0 0 14-10 20-24 20S8 34 8 20zM10 27h44M20 22v12M28 22v14M36 22v14M44 22v12",
  gloves: "M18 45V31L9 24c-3-3 1-7 4-5l7 5V10c0-4 6-4 6 0V6c0-4 6-4 6 0v3c0-4 6-4 6 0v5c0-4 6-3 6 0v19l-4 12zM17 40h24",
  sleeves: "M14 8l14-3 6 18 16 17-9 9-20-19zM18 21l14-3M39 48l9-9",
  socks: "M22 5h18v24l9 9c4 4-2 11-8 9L22 35zM22 12h18M22 18h18",
  cleats: "M7 16c5 3 10 2 14-2l17 13c6 3 17 2 18 10H7zM12 37v6M24 37v6M38 37v6M50 37v6M26 19l-4 4M32 23l-4 4",
  towel: "M16 6h32M20 6v38c4 3 8-3 12 0s8-3 12 0V6M20 34c4 3 8-3 12 0s8-3 12 0",
};
export const PieceIcon = ({ kind }: { kind: Kind }) => <svg className="pb-icon" viewBox="0 0 64 50" aria-hidden="true"><path d={ICON[kind]} /></svg>;
const SAY: Partial<Record<GearKey, string>> = { gloveTrim: "Pattern and cuff color", sleeveTrim: "Pattern color", accent: "Pattern color", cleatColor: "Main color", gloveColor: "Main color", sleeveColor: "Main color", mouthColor: "Main color", maskColor: "Main color", towelColor: "Main color", cleats: "Cut", gloves: "Worn on", sleeves: "Worn on", mouth: "Shape", towel: "Hangs at" };
const SHELF = new Map(SHELVES.flatMap((s) => s.pieces.map((x) => [x.key, x] as const)));

/** Any color of a piece: the club's, a named one, or by its code. */
function Dye({ label, value, colors, onSet }: { label: string; value: GearColor; colors: readonly [string, string]; onSet: (c: GearColor) => void }) {
  return <fieldset><legend>{label}</legend><div className="gx-swatches">{COLORS.map((k) => <button key={k} type="button" aria-pressed={value === k} aria-label={COLOR_NAME[k]} title={COLOR_NAME[k]} style={{ background: inkOf(k, colors) }} onClick={() => onSet(k)} />)}<HexColor label={`${label}: any color`} value={inkOf(value, colors)} on={value[0] === "#"} onSet={(x) => onSet(x as GearColor)} /></div></fieldset>;
}
const Choices = ({ label, value, options, onSet }: { label: string; value: string; options: ReadonlyArray<readonly [string, string]>; onSet: (v: string) => void }) => <fieldset><legend>{label}</legend><div className="gx-choices">{options.map(([k, t]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onSet(k)}>{t}</button>)}</div></fieldset>;

/** Something nobody would think of, but whole. */
export function anyPiece(kind: Kind, r: () => number = Math.random): Partial<Gear> {
  const one = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)], dye = (): GearColor => (r() < 0.35 ? one(["team", "second"] as const) : one(COLORS));
  const roll = (d: Dial) => (d.type === "color" ? dye() : d.type === "flag" ? r() < 0.5 : d.type === "pick" ? one(Object.keys(d.options)) : d.low + Math.round((r() * (d.high - d.low)) / d.step) * d.step);
  const base = Object.fromEntries(Object.keys(BENCH[kind].base).map((k) => { const x = SHELF.get(k as GearKey)!; return [k, k === "gloves" || k === "sleeves" ? "both" : x.options === (COLORS as readonly string[]) ? dye() : one(x.options.filter((o) => !BENCH[kind].not?.[k as GearKey]?.includes(o)))]; }));
  return onlyKind(kind, { ...base, made: { [kind]: Object.fromEntries(BENCH[kind].dials.map((d) => [d.key, roll(d)])) } as Made });
}

export function PieceBench({ p, team, start = "mask" }: { p: Player; team: Team; start?: Kind }) {
  const [kind, setKind] = useState<Kind>(start), [draft, setDraft] = useState<Partial<Gear>>(() => freshPiece(start)), [past, setPast] = useState<Array<Partial<Gear>>>([]);
  const [of, setOf] = useState<Piece | null>(null), [name, setName] = useState(""), [said, setSaid] = useState(""), [away, setAway] = useState(false), [ask, setAsk] = useState<(() => void) | null>(null), [shown, setShown] = useState(draft);
  const shop = useShop(), dirtyUp = useContext(DirtyCtx), bench = BENCH[kind], made = (draft.made?.[kind] ?? {}) as unknown as Record<string, unknown>, colors = team.colors, dirty = past.length > 0;
  useEffect(() => { dirtyUp?.(dirty); return () => dirtyUp?.(false); }, [dirty, dirtyUp]);
  // A slider passes many values on its way. The man is dressed again when it rests.
  useEffect(() => { const t = setTimeout(() => setShown(draft), 110); return () => clearTimeout(t); }, [draft]);
  const wear = useMemo(() => { const q = { ...p, gear: undefined } as Player; setGear(q, { visor: "none", mouth: "none", eyeBlack: "none", ...(kind === "mouth" ? { made: { mask: readKind("mask", { bars: 1, high: 1, loops: false }) as never } } : {}) }); setGear(q, shown); return wearOf(q); }, [p, shown, kind]);
  const man = useMemo(() => ({ num: p.num, heightIn: heightOf(p), weightLb: weightOf(p) }), [p]);
  const change = (next: Partial<Gear>) => { setPast((x) => [...x.slice(-39), draft]); setDraft(onlyKind(kind, next)); setSaid(""); };
  const set = (key: string, v: unknown) => change({ ...draft, made: { [kind]: { ...made, [key]: v } } as Made });
  const open = (k: Kind, piece: Piece | null) => { const go = () => { const gear = piece ? piece.gear : freshPiece(k); setKind(k); setDraft(gear); setShown(gear); setPast([]); setOf(piece); setName(piece?.name ?? ""); setSaid(""); setAsk(null); gmUi("lockIn"); }; if (dirty) setAsk(() => go); else go(); };
  const undo = () => { setDraft(past[past.length - 1]); setPast(past.slice(0, -1)); };
  const save = (id?: string) => { const o = savePiece(kind, name, draft, id); if (!o) return setSaid(`There is room for ${MOST_PIECES} pieces. Delete one first.`); setOf(o); setName(o.name); setPast([]); setSaid(`${o.name} is saved. Put it on anybody from his Gear page.`); gmUi("lockIn"); };
  const mine = shop.pieces.filter((x) => x.kind === kind);
  return (
    <div className="gpb">
      <div className="pb-kinds" role="group" aria-label="What to build">{KINDS.map((k) => { const n = shop.pieces.filter((x) => x.kind === k).length; return <button key={k} type="button" aria-pressed={kind === k} onClick={() => k !== kind && open(k, null)}><PieceIcon kind={k} /><span>{BENCH[k].name}</span>{n > 0 && <small>{n} built</small>}</button>; })}</div>
      {ask && <div className="gx-slab gx-row" role="alertdialog" aria-label="Leave without saving"><p>This piece has not been saved.</p><Btn autoFocus onClick={() => setAsk(null)}>Keep building</Btn><Btn look="bad" onClick={ask}>Leave it</Btn></div>}
      <div className="gx-gear">
        <div className="gx-gear-left">
          <Suspense fallback={<div className="gx-gear-stage"><p role="status">Getting dressed</p></div>}><GearView man={man} wear={wear} team={team} away={away} look={bench.look} /></Suspense>
          <div className="gx-gear-kit" role="group" aria-label="Uniform"><button type="button" aria-pressed={!away} onClick={() => setAway(false)}>Home</button><button type="button" aria-pressed={away} onClick={() => setAway(true)}>Away</button></div>
        </div>
        <Slab className="gx-gear-right">
          <h2 className="pb-title">{of ? of.name : `New ${bench.name.toLowerCase()}`}</h2>
          <div className="gx-gear-list">
            {(Object.keys(bench.base) as GearKey[]).map((k) => {
              const x = SHELF.get(k)!, label = SAY[k] ?? x.label, v = String(draft[k]);
              if (k === "visor") return null;
              return x.options === (COLORS as readonly string[]) ? <Dye key={k} label={label} value={v as GearColor} colors={colors} onSet={(c) => change({ ...draft, [k]: c })} />
                : <Choices key={k} label={label} value={v} options={x.options.filter((o) => !bench.not?.[k]?.includes(o)).map((o) => [o, x.names?.[o] ?? o] as const)} onSet={(o) => change({ ...draft, [k]: o })} />;
            })}
            {bench.dials.filter((d) => !d.when || d.when(made)).map((d) => {
              const v = made[d.key];
              if (d.type === "color") return <Dye key={d.key} label={d.label} value={v as GearColor} colors={colors} onSet={(c) => set(d.key, c)} />;
              if (d.type === "pick") return <Choices key={d.key} label={d.label} value={String(v)} options={Object.entries(d.options)} onSet={(o) => set(d.key, o)} />;
              if (d.type === "flag") return <Choices key={d.key} label={d.label} value={v ? "on" : "off"} options={[["on", "On"], ["off", "Off"]]} onSet={(o) => set(d.key, o === "on")} />;
              return <label key={d.key} className="pb-slide"><span>{d.label}{!d.ends && <b>{Number(v)}</b>}</span><input type="range" min={d.low} max={d.high} step={d.step} value={Number(v)} onChange={(e) => set(d.key, Number(e.target.value))} />{d.ends && <small aria-hidden="true"><i>{d.ends[0]}</i><i>{d.ends[1]}</i></small>}</label>;
            })}
          </div>
          <form className="pb-save" onSubmit={(e) => { e.preventDefault(); save(of?.id); }}>
            <label>Name<input type="text" value={name} maxLength={28} placeholder={`${bench.one} ${mine.length + 1}`} onChange={(e) => setName(e.target.value)} /></label>
            <Btn look="main" type="submit">{of ? "Save changes" : "Save piece"}</Btn>
            {of && <Btn onClick={() => save()}>Save as a new one</Btn>}
          </form>
          <div className="gx-gear-do">
            <Btn small onClick={() => change(anyPiece(kind))}><Shuffle size={16} aria-hidden="true" /> Surprise me</Btn>
            <Btn small onClick={undo} disabled={!past.length}><Undo2 size={16} aria-hidden="true" /> Undo</Btn>
            <Btn small onClick={() => open(kind, null)}><Plus size={16} aria-hidden="true" /> Start a new one</Btn>
          </div>
          <p className="gx-gear-said" role="status">{said}</p>
        </Slab>
      </div>
      <section className="pb-mine" aria-label="Built by you">
        <h2>Built by you</h2>
        {mine.length ? <ul>{mine.map((x) => <li key={x.id} data-on={of?.id === x.id || undefined}>
          <button type="button" className="pb-open" onClick={() => open(kind, x)}><PieceIcon kind={kind} /><strong>{x.name}</strong><span className="pb-inks" aria-hidden="true">{inksOf(x, colors).map((c, i) => <i key={i} style={{ background: c }} />)}</span></button>
          <button type="button" aria-label={`Change ${x.name}`} title="Change" onClick={() => open(kind, x)}><Pencil size={16} /></button>
          <button type="button" aria-label={`Copy ${x.name}`} title="Copy" onClick={() => { const o = savePiece(kind, `${x.name.slice(0, 23)} copy`, x.gear); setSaid(o ? `${o.name} is saved.` : `There is room for ${MOST_PIECES} pieces.`); }}><Copy size={16} /></button>
          <button type="button" aria-label={`Delete ${x.name}`} title="Delete" onClick={() => { dropPiece(x.id); if (of?.id === x.id) setOf(null); setSaid(`${x.name} is deleted. Whoever wears it keeps his.`); }}><Trash2 size={16} /></button>
        </li>)}</ul> : <p className="gx-dim">Nothing yet. Build one above and save it.</p>}
      </section>
    </div>
  );
}
/** The colors a piece really shows, each once. */
export function inksOf(x: Piece, colors: readonly [string, string]): string[] {
  const made = (x.gear.made?.[x.kind] ?? {}) as unknown as Record<string, unknown>;
  const all = [...Object.keys(BENCH[x.kind].base).filter((k) => SHELF.get(k as GearKey)?.options === (COLORS as readonly string[])).map((k) => x.gear[k as GearKey]), ...BENCH[x.kind].dials.filter((d) => d.type === "color" && (!d.when || d.when(made))).map((d) => made[d.key])];
  return [...new Set(all.map((c) => inkOf(c as GearColor, colors)))].slice(0, 5);
}
