/** A player's equipment, piece by piece. He dresses himself; his coach can overrule anything. */
import { HexColor } from "./HexColor";
import { dropOutfit, saveOutfit, useShop, type Outfit, type Piece } from "../gmShop";
import { BENCH, KINDS, onlyKind, type Kind } from "../gmPieces";
import { inksOf, PieceIcon } from "./PieceBench";
import { CadenceEditor } from "./CadenceEditor";
import { lazy, Suspense, useMemo, useState } from "react";
import { Shuffle, Undo2 } from "lucide-react";
import { COLOR_NAME, COLORS, defaultGear, gearOf, inkOf, randomGear, setGear, SHELVES, wearOf, type Gear, type GearChange, type GearColor, type GearKey } from "../gmGear";
import { teamPlayers } from "../gmLeague";
import { POS_GROUP } from "../gmPlayers";
import { heightOf, weightOf } from "../gmPhysique";
import type { Player } from "../gmTypes";
import { gmUi } from "../gmUiSfx";
import { useGm } from "../screens/ui";
import type { Look } from "../field3d/GearView";
import { Btn, Slab } from "./parts";
import { GaitEditor } from "./GaitEditor";
import { MotionEditor } from "./MotionEditor";
import "./workshop.css";
import "./gear.css";

const GearView = lazy(() => import("../field3d/GearView"));
const LOOKS: Look[] = ["head", "arms", "feet", "whole"];
/** A color only matters while the piece it belongs to is on. */
const NEEDS: Partial<Record<GearKey, (g: Gear) => boolean>> = {
  mouthColor: (g) => g.mouth !== "none", gloveColor: (g) => g.gloves !== "none", gloveStyle: (g) => g.gloves !== "none", gloveTrim: (g) => g.gloves !== "none", gloveCuff: (g) => g.gloves !== "none", sleeveColor: (g) => g.sleeves !== "none", sleeveStyle: (g) => g.sleeves !== "none", sleeveLength: (g) => g.sleeves !== "none", sleeveTrim: (g) => g.sleeves !== "none" && g.sleeveStyle !== "solid", bicepColor: (g) => g.bicep !== "none", cleatStyle: (g) => g.cleats !== "taped", warmerColor: (g) => g.handwarmer, elbowColor: (g) => g.elbow !== "none", wristColor: (g) => g.wrist !== "none", towelColor: (g) => g.towel !== "none",
};

export function GearTab({ p, canEdit, start }: { p: Player; canEdit: boolean; start?: "motion" }) {
  const { c, update } = useGm();
  const team = c.teams[p.teamId ?? c.userTeam];
  const [shelf, setShelf] = useState(0);
  const [moves, setMoves] = useState<"motion" | "gait" | "cadence" | null>(p.pos === "QB" && start === "motion" ? "motion" : null);
  const [away, setAway] = useState(false);
  const [seed, setSeed] = useState(1);
  const [said, setSaid] = useState("");
  /** What he had on before each change this visit. */
  const [past, setPast] = useState<Array<Partial<Gear> | undefined>>([]);
  const gear = gearOf(p);
  const own = useMemo(() => defaultGear(p), [p]);
  const wear = wearOf(p);
  const man = useMemo(() => ({ num: p.num, heightIn: heightOf(p), weightLb: weightOf(p) }), [p]);
  const chosen = Object.keys(p.gear ?? {}).length;
  const change = (g: GearChange, sound: Parameters<typeof gmUi>[0] = "lockIn") => {
    const was = p.gear && { ...p.gear };
    setPast((x) => [...x.slice(-29), was]);
    setGear(p, g);
    setSaid("");
    gmUi(sound);
    update();
  };
  const undo = () => {
    const last = past[past.length - 1];
    if (last) p.gear = last; else delete p.gear;
    setPast(past.slice(0, -1));
    update();
  };
  const shop = useShop();
  /** An outfit from the profile, whole: whatever he had on that it does not name is his own choice again. */
  const wearOutfit = (o: Outfit) => { change({ ...own, ...o.gear, made: o.gear.made ?? null, throws: gear.throws }); setSaid(`${o.name} is on.`); };
  /** One built thing, on or off. Off, that thing is his own choice again. */
  const isOn = (x: Piece) => !!p.gear && !!p.gear.made?.[x.kind] && JSON.stringify(onlyKind(x.kind, p.gear)) === JSON.stringify(onlyKind(x.kind, x.gear));
  const takeOff = (k: Kind) => { change({ ...(Object.fromEntries(Object.keys(BENCH[k].base).map((key) => [key, own[key as GearKey]])) as Partial<Gear>), made: { [k]: null } }); setSaid(`${BENCH[k].name}: his own choice again.`); };
  const putOn = (x: Piece) => { if (isOn(x)) return takeOff(x.kind); change(x.gear); setSaid(`${x.name}: on.`); };
  const built = shop.pieces.filter((x) => BENCH[x.kind].shelf === shelf), worn = KINDS.filter((k) => BENCH[k].shelf === shelf && p.gear?.made?.[k] && !built.some((x) => x.kind === k && isOn(x)));
  /** The pieces he was given, on other men too. Their own choices for everything else stay. */
  const share = (who: "group" | "team") => {
    const mates = teamPlayers(p.teamId!, c.players).filter((x) => x.id !== p.id && (who === "team" || POS_GROUP[x.pos] === POS_GROUP[p.pos]));
    for (const x of mates) setGear(x, p.gear ?? {});
    setSaid(`${mates.length} ${mates.length === 1 ? "teammate wears" : "teammates wear"} the same now.`);
    gmUi("lockIn");
    update();
  };
  const colors = team.colors;
  if (moves === "motion") return <MotionEditor p={p} canEdit={canEdit} onGear={() => setMoves(null)} onGait={() => setMoves("gait")} />;
  if (moves === "gait") return <GaitEditor p={p} canEdit={canEdit} onGear={() => setMoves(null)} onMotion={p.pos === "QB" ? () => setMoves("motion") : undefined} />;
  if (moves === "cadence") return <CadenceEditor p={p} canEdit={canEdit} onChange={() => update()} onGear={() => setMoves(null)} />;
  return (
    <div className="gx-gear">
      <div className="gx-gear-left">
        <Suspense fallback={<div className="gx-gear-stage"><p role="status">Getting dressed</p></div>}><GearView man={man} wear={wear} team={team} away={away} look={LOOKS[shelf]} /></Suspense>
        <div className="gx-gear-kit" role="group" aria-label="Uniform"><button type="button" aria-pressed={!away} onClick={() => setAway(false)}>Home</button><button type="button" aria-pressed={away} onClick={() => setAway(true)}>Away</button></div>
      </div>
      <Slab className="gx-gear-right">
        <div className="gx-gear-kind" role="group" aria-label="What to change"><button type="button" aria-pressed="true">Gear</button>{p.pos === "QB" && <button type="button" aria-pressed="false" onClick={() => setMoves("motion")}>Stance and throw</button>}{p.pos === "QB" && <button type="button" aria-pressed="false" onClick={() => setMoves("cadence")}>Cadence</button>}<button type="button" aria-pressed="false" onClick={() => setMoves("gait")}>How he moves</button></div>
        <div className="gx-gear-tabs" role="tablist" aria-label="Gear">{SHELVES.map((s, i) => <button key={s.name} type="button" role="tab" id={`gear-${i}`} aria-controls="gear-panel" aria-selected={shelf === i} tabIndex={shelf === i ? 0 : -1} onClick={() => setShelf(i)} onKeyDown={(e) => { const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!by) return; e.preventDefault(); e.stopPropagation(); const n = (i + by + SHELVES.length) % SHELVES.length; setShelf(n); document.getElementById(`gear-${n}`)?.focus(); }}>{s.name}</button>)}</div>
        <div id="gear-panel" role="tabpanel" aria-labelledby={`gear-${shelf}`} className="gx-gear-list">
          {(built.length > 0 || worn.length > 0) && <section className="pb-shelf" style={{ gridColumn: "1 / -1" }}><h3>Built by you</h3><ul>
            {built.map((x) => <li key={x.id}><button type="button" disabled={!canEdit} aria-pressed={isOn(x)} onClick={() => putOn(x)}><PieceIcon kind={x.kind} /><strong>{x.name}</strong><span className="pb-inks" aria-hidden="true">{inksOf(x, colors).map((c, i) => <i key={i} style={{ background: c }} />)}</span></button></li>)}
            {worn.map((k) => <li key={k}><button type="button" disabled={!canEdit} aria-pressed="true" onClick={() => takeOff(k)}><PieceIcon kind={k} /><strong>{BENCH[k].name}, no longer on your shelf</strong></button></li>)}
          </ul></section>}
          {SHELVES[shelf].pieces.filter((x) => NEEDS[x.key]?.(gear) !== false && (x.key !== "throws" || p.pos === "QB")).map((x) => {
            const v = gear[x.key];
            const mine = p.gear?.[x.key] !== undefined;
            const isColor = x.options === (COLORS as readonly string[]);
            return (
              <fieldset key={x.key} disabled={!canEdit} data-mine={mine || undefined}>
                <legend>{x.label}{mine && canEdit && <button type="button" onClick={() => change({ [x.key]: own[x.key] })}>His own choice</button>}</legend>
                {isColor ? (
                  <div className="gx-swatches">{COLORS.map((k) => <button key={k} type="button" aria-pressed={v === k} aria-label={COLOR_NAME[k]} title={COLOR_NAME[k]} style={{ background: inkOf(k, colors) }} onClick={() => change({ [x.key]: k })} />)}<HexColor label={`${x.label}: any color`} value={inkOf(v as GearColor, colors)} on={String(v)[0] === "#"} disabled={!canEdit} onSet={(hex) => change({ [x.key]: hex })} /></div>
                ) : (
                  <div className="gx-choices">{x.options.length ? x.options.map((o) => <button key={o} type="button" aria-pressed={v === o && !((x.key === "mask" || x.key === "visor" || x.key === "socks") && gear.made?.[x.key])} onClick={() => change({ [x.key]: o })}>{x.names?.[o] ?? o}</button>) : [[true, "On"], [false, "Off"]].map(([o, l]) => <button key={String(o)} type="button" aria-pressed={v === o} onClick={() => change({ [x.key]: o })}>{l as string}</button>)}</div>
                )}
              </fieldset>
            );
          })}
        </div>
        {(canEdit || shop.outfits.length > 0) && <div className="gx-outfits">
          <h3>Your outfits</h3>
          {shop.outfits.length ? <ul>{shop.outfits.map((o) => <li key={o.id}><button type="button" disabled={!canEdit} onClick={() => wearOutfit(o)}>{o.name}</button><button type="button" aria-label={`Delete ${o.name}`} onClick={() => dropOutfit(o.id)}>×</button></li>)}</ul> : <p className="gx-dim">Save what he has on, and any player in any save can wear it.</p>}
          {canEdit && chosen > 0 && <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget), { throws: _t, ...rest } = p.gear ?? {}, o = saveOutfit(String(f.get("name") ?? ""), rest, shop.outfits.find((x) => x.name.toLowerCase() === String(f.get("name") ?? "").trim().toLowerCase())?.id); setSaid(o ? `${o.name} is saved to your profile.` : "There was nothing to save, or no room for more."); if (o) { gmUi("playSaved"); e.currentTarget.reset(); } }}><input name="name" type="text" maxLength={28} placeholder="Name this outfit" aria-label="Name of the outfit" /><Btn small type="submit">Save outfit</Btn></form>}
        </div>}
        {canEdit ? (
          <div className="gx-gear-do">
            <Btn small onClick={() => { change({ ...randomGear(p, seed), made: null }); setSeed(seed + 1); }}><Shuffle size={16} aria-hidden="true" /> Surprise me</Btn>
            <Btn small onClick={undo} disabled={!past.length}><Undo2 size={16} aria-hidden="true" /> Undo</Btn>
            <Btn small onClick={() => change({ ...own, made: null })} disabled={!chosen}>All his own choices</Btn>
            <Btn small onClick={() => share("group")} disabled={!chosen}>Same for his position group</Btn>
            <Btn small onClick={() => share("team")} disabled={!chosen}>Same for the whole team</Btn>
          </div>
        ) : <p className="gx-dim">He plays for another club, so he dresses himself.</p>}
        <p className="gx-gear-said" role="status">{said || (canEdit ? (chosen ? `You chose ${chosen} ${chosen === 1 ? "piece" : "pieces"}. The rest is up to him.` : "This is how he dresses himself. Change any piece you like.") : "")}</p>
      </Slab>
    </div>
  );
}
