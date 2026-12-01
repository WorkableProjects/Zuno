import { useState } from "react";
import { KITH_SPRITES } from "../art/kith";
import { spriteDataUrl } from "../art/sprite";
import { AFFINITY_NAMES } from "../data/affinities";
import { areaName } from "../data/areaNames";
import { itemById } from "../data/items";
import { KITH, speciesById } from "../data/kith";
import { moveById } from "../data/moves";
import { traitById } from "../data/traits";
import { bloomStars, displayName, statsOf, type KithInstance } from "../kith/instance";
import { chapterById } from "../data/chapters";
import { unripen, unripenTarget } from "../kith/ripen";
import { BOND_LEVEL, bondKey } from "../battle/battle";
import { chapterState, continueToChapter, nextChapter } from "../state/chapters";
import { MEADOW_SIZE, PARTY_MAX, addItem, setFlag, type KwSave } from "../state/save";
import { ERRANDS, errandClaimed, errandOpen } from "../data/quests";

/** Kith detail (UX §4.13): notes, stats with bloom stars, moves, ripening, held charm. */
export function Detail({ k, save, onChange, onClose }: { k: KithInstance; save: KwSave; onChange: () => void; onClose: () => void }) {
  const sp = speciesById(k.species)!;
  const st = statsOf(k);
  const charms = Object.keys(save.bag).filter((id) => itemById(id)?.effect.kind === "boost" || itemById(id)?.effect.kind === "held");
  return (
    <section className="kw-page kw-detail" aria-label={`${displayName(k)} details`}>
      <h3>{displayName(k)}{k.nick ? ` · ${sp.name}` : ""} · Lv {k.level}{k.lamplit ? " · Lamplit" : ""}</h3>
      <p>{sp.affinities.map((a) => AFFINITY_NAMES[a]).join(" / ")} · {sp.role} · Bloom {"★".repeat(bloomStars(k.bloom) + 1)}</p>
      <p className="kw-muted">{sp.fieldbook}</p>
      <p><b>Trait:</b> {traitById(k.trait)?.name}: {traitById(k.trait)?.text}</p>
      <p>HP {st.hp} · Atk {st.atk} · Grd {st.grd} · Wit {st.wit} · Spi {st.spi} · Spd {st.spd} · Verve {st.verve}</p>
      <ul className="kw-list">{k.moves.map((m) => { const mv = moveById(m); return mv ? <li key={m}><b>{mv.tile ? "✦" : ""}{mv.name}</b> · {mv.affinity} · {mv.verve}V · {mv.power || "–"} power · {mv.accuracy || "—"} acc <small className="kw-muted">{mv.text}</small></li> : null; })}</ul>
      {sp.ripens?.length ? <p><b>Ripening:</b> {sp.ripens.map((r) => `${speciesById(r.to)?.name} at Lv ${r.level}${r.condition ? ` (${r.condition.replace("phase:", "time: ").replace(/\|/g, "/")})` : ""}`).join("; ")}</p> : <p className="kw-muted">Fully ripened.</p>}
      {save.flags.includes("story.finale") && unripenTarget(k) && (save.area === "skyrest" ? (
        <p><button className="kw-btn" onClick={() => { unripen(k); onChange(); }}>Unripen into {speciesById(unripenTarget(k)!)?.name}</button> <small className="kw-muted">The old Warden hall can turn a kith back. It keeps its level and moves.</small></p>
      ) : <p className="kw-muted">The Skyrest Waystone can return it to {speciesById(unripenTarget(k)!)?.name}.</p>)}
      {save.party.filter((o) => o !== k).map((o) => { const n = save.bonds[bondKey(k.uid, o.uid)] ?? 0; return n ? <p key={o.uid} className="kw-muted">Bond with {displayName(o)}: {"♥".repeat(Math.min(n, BOND_LEVEL))}{n >= BOND_LEVEL ? " (fights harder side by side)" : ""}</p> : null; })}
      <p><b>Holding:</b> {k.trinket ? itemById(k.trinket)?.name : "nothing"}</p>
      <div className="kw-row">
        {charms.map((id) => <button key={id} className="kw-btn" onClick={() => { if (k.trinket) save.bag[k.trinket] = (save.bag[k.trinket] ?? 0) + 1; k.trinket = id; save.bag[id]--; if (!save.bag[id]) delete save.bag[id]; onChange(); }}>Hold {itemById(id)!.name}</button>)}
        {k.trinket && <button className="kw-btn" onClick={() => { save.bag[k.trinket!] = (save.bag[k.trinket!] ?? 0) + 1; delete k.trinket; onChange(); }}>Take charm back</button>}
        <button className="kw-btn" onClick={onClose}>Close</button>
      </div>
    </section>
  );
}

/** The Commons (UX §4.16): meadows of 30; swap with party, release (two-step, it goes home and the place heals). */
export function Commons({ save, onChange }: { save: KwSave; onChange: () => void }) {
  const [page, setPage] = useState(0);
  const [pick, setPick] = useState<string | null>(null);
  const [release, setRelease] = useState<string | null>(null);
  const meadow = save.commons[page] ?? [];
  const take = (k: KithInstance) => {
    const m = save.commons[page];
    if (save.party.length < PARTY_MAX) {
      m.splice(m.indexOf(k), 1);
      save.party.push(k);
    } else if (pick) {
      const i = save.party.findIndex((p) => p.uid === pick);
      if (i < 0) return;
      const out = save.party[i];
      save.party[i] = k;
      m[m.indexOf(k)] = out;
      setPick(null);
    }
    onChange();
  };
  const store = (k: KithInstance) => {
    if (save.party.length <= 1) return;
    let m = save.commons.find((x) => x.length < MEADOW_SIZE);
    if (!m) save.commons.push((m = []));
    save.party.splice(save.party.indexOf(k), 1);
    m.push(k);
    onChange();
  };
  return (
    <div className="kw-stack">
      <p>Meadow {page + 1} of {save.commons.length} · {meadow.length}/{MEADOW_SIZE}
        <button className="kw-btn" disabled={page === 0} onClick={() => setPage(page - 1)}>Prev</button>
        <button className="kw-btn" disabled={page >= save.commons.length - 1} onClick={() => setPage(page + 1)}>Next</button>
      </p>
      <p className="kw-muted">Party: {save.party.map((k) => (
        <button key={k.uid} className="kw-btn" aria-pressed={pick === k.uid} onClick={() => setPick(pick === k.uid ? null : k.uid)}>{displayName(k)}</button>
      ))} {save.party.length >= PARTY_MAX ? "(full: pick one to swap out)" : ""}</p>
      {save.party.length > 1 && <p className="kw-row">{save.party.map((k) => <button key={k.uid} className="kw-btn" onClick={() => store(k)}>Send {displayName(k)} to the Commons</button>)}</p>}
      <ul className="kw-cards">
        {meadow.length === 0 && <li className="kw-muted">This meadow is empty.</li>}
        {meadow.map((k) => (
          <li key={k.uid} className="kw-card">
            <img className="kw-sprite" src={spriteDataUrl((KITH_SPRITES[k.species] ?? KITH_SPRITES.pebbit).front, 1, undefined, "", k.species)} width={48} height={48} alt="" />
            <div><b>{displayName(k)}</b> <small>Lv {k.level}</small></div>
            <div className="kw-row">
              <button className="kw-btn" disabled={save.party.length >= PARTY_MAX && !pick} onClick={() => take(k)}>{save.party.length >= PARTY_MAX ? "Swap in" : "To party"}</button>
              {release === k.uid ? (
                <button className="kw-btn is-danger" onClick={() => { save.commons[page] = meadow.filter((x) => x !== k); if (k.metAt) setFlag(save, `healed.${k.metAt}`); setRelease(null); onChange(); }}>Yes, it returns to {areaName(k.metAt)}</button>
              ) : <button className="kw-btn" onClick={() => setRelease(k.uid)}>Release?</button>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

const ROUTE: Array<[string, string]> = [
  ["brookfield", "★1"], ["mill-run", ""], ["lantern-ford", "★2"], ["reedmarsh", ""], ["bellmere", "★3"], ["fernhollow", ""], ["gloamcave", ""], ["saltreach", "★4"], ["cindertop", ""], ["skyrest", "★5"],
];
const GATES: Record<string, string> = { "lantern-ford": "Tide", fernhollow: "Bloom", gloamcave: "Ember", cindertop: "Gale", skyrest: "Hum" };

/** Map (UX §4.17): the valley in travel order; unvisited places are fogged, gates show the skill they need. */
export function MapTab({ save }: { save: KwSave }) {
  return (
    <ol className="kw-map">
      {ROUTE.map(([id, star]) => {
        const seen = save.flags.includes(`visit.${id}`) || save.area === id;
        return (
          <li key={id} data-here={save.area === id || undefined} data-fog={!seen || undefined}>
            <b>{seen ? areaName(id) : "???"}</b> {star && <span>{star}</span>} {GATES[id] && <small className="kw-muted">needs {GATES[id]}</small>} {save.area === id && <small>· you are here</small>}
            {save.flags.includes(`healed.${id}`) && <small> · healing</small>}
          </li>
        );
      })}
    </ol>
  );
}

/** Quest journal (UX §4.18): the main road's next step in one sentence. */
export function mainStep(s: KwSave): string {
  const f = (x: string) => s.flags.includes(x);
  if (!f("story.starter")) return "Meet Elder Bryn outside your house in Brookfield.";
  if (s.party.length < 2 && !f("story.seal1")) return "Befriend a second kith on Mill Run.";
  if (!f("story.seal1")) return "Pass the Trial at Brookfield's Waystone hall.";
  if (!f("story.seal2")) return "Cross the Mill Run ford with a Tide kith; Trial at Lantern Ford.";
  if (!f("story.seal3")) return "Go east through Reedmarsh to Bellmere's Trial.";
  if (!f("story.seal4")) return "Part the bramble west of Bellmere; reach Saltreach's Trial.";
  if (!f("story.hulk")) return "Glide up Saltreach's cliff and calm the hill at Cindertop.";
  if (!f("story.seal5")) return "Ride the old lift to Skyrest and face Odile Marsh.";
  if (!f("story.hollow")) return "Something hums under the Skyrest Waystone. Go and listen.";
  return "The Waystones are lit. Fill the Fieldbook and look for Lamplit kith.";
}
export function Quests({ save, onChange }: { save: KwSave; onChange?: () => void }) {
  const [msg, setMsg] = useState<string | null>(null);
  const next = nextChapter(save);
  const known = Object.values(save.fieldbook).filter((e) => e.befriended).length;
  return (
    <div className="kw-stack">
      <h3>Chapter {save.chapter}: {chapterById(save.chapter)?.title}</h3>
      {next && (
        <p>
          Next: Chapter {next.id}, {next.title}. {chapterState(save, next) === "locked" ? "Finish this chapter to unlock it." : next.blurb}
          {chapterState(save, next) === "open" && <button className="kw-btn" onClick={() => { setMsg(continueToChapter(save, next.id) ?? `Chapter ${next.id} begins.`); onChange?.(); }}>Continue to Chapter {next.id}</button>}
        </p>
      )}
      {msg && <p role="status">{msg}</p>}
      <h3>Main</h3>
      <p>{mainStep(save)}</p>
      <h3>Errands and fieldwork</h3>
      <ul className="kw-list">
        {ERRANDS.filter((e) => errandOpen(save, e)).map((e) => {
          const claimed = errandClaimed(save, e);
          const ready = !claimed && e.done(save);
          return (
            <li key={e.id} className="kw-errand" data-done={claimed || undefined}>
              <b>{e.title}</b> <small className="kw-muted">{e.giver}</small> · {claimed ? "Done" : e.step}
              {ready && <button className="kw-btn is-primary" onClick={() => { setFlag(save, `quest.${e.id}.done`); if (e.reward.coins) save.coins += e.reward.coins; if (e.reward.item) addItem(save, e.reward.item); setMsg(`${e.title}: ${e.reward.coins ? `${e.reward.coins} coins` : itemById(e.reward.item!)?.name}.`); onChange?.(); }}>Claim reward</button>}
            </li>
          );
        })}
      </ul>
      <h3>Fieldbook</h3>
      <p>Befriend all {KITH.length} kith: {known}/{KITH.length}. Lamplit seen: {Object.values(save.fieldbook).filter((e) => e.lamplit).length}.</p>
    </div>
  );
}
