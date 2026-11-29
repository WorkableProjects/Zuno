import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  BAIT, BIOMES, BOATS, EGGS, ENCHANTS, FISH_MODS, ENCHANT_RARITY, FEATS, GEAR, GEAR_SETS, GEAR_SLOTS, LEGACY, MACHINE_MAX_PETS, MAX_TRAIT_TIER, PET_TRAITS, PARTS, PERKS, PETS, PET_BONUS_LABEL, PET_MAX_LEVEL, PET_STORAGE, RARITIES, REBIRTH_BONUS, REBIRTH_LEVEL, ROD_COLORS, SEASON_MODS, MASTERY_NAMES, MASTERY_PERKS, MASTERY_TRIM, buffById, SPECIES, titleName, STAT_LABEL, UPGRADES, VARIANT_LABEL,
  petXpFor, xpForLevel, type GearSlot, type PartSlot, type RodStats,
} from "./twData";
import {
  activePet, activePetList, activeRod, aquariumIncome, baitById, biomeById, bucketCost, buildRod, buyBait, buyBoat, buyBucket, buyGear, buyLegacy, buyPart, buyPerk, buyTank, buyUpgrade, canTravel, catchValue, clock, disenchant, eggOdds, enchantById, enchantPool, leg, machineChance, maxHatch, openEggs, pearlsForRebirth, petPower, petSlots, catchMods, rebirth, releasePet, rollCost, rollEnchant, rollPetTrait, shinyOdds, hugeOdds, traitById, traitOdds, traitPower, traitRollCost, togglePet, upg, useMachine,
  enchantSlots, equipGear, feedPet, finishTournament, gearById, hatch, junkById, landCatch, failCast, partById, perk, petDef, priceOf, questLabel, releaseFromAquarium, renamePet, respec, rodBuildCost, rodOnlyStats,
  scrapRod, activeBuffs, festivalOpen, gameMinutes, masteryProgress, seasonDaysLeft, seasonOf, startFestival, unlockedColors, unlockedTitles, sellCatch, setCounts, speciesById, startTournament, tankCost, timeOfDay, toAquarium, totals, tourneyFee, travel, travelFee, updateRod, MAX_RODS, ROD_NAME_MAX, type Hooked, type LandResult, type Pet, type TwSave,
} from "./twEngine";
import { FishingScene } from "./FishingScene";
import { drawModFish, drawRodIcon, drawScene, drawSpecies, INK, PAPER, RARITY_COLOR } from "./twArt";
import { ARCHIVE_NOTES, ARCHIVE_UNLOCK_NOTES, TROPHY_MAX, biomeDex, claimCollection, earnedTitles, equipTitle, milestones, mountTrophy, noteById, removeTrophy, trophyCandidates } from "./twArchive";
import { BAIT_CRAFTS, RECIPES, buffTimers, canMake, cook, craftBait, eat, minutesLabel } from "./twKitchen";
import { ArtCanvas, EggIcon, FishIcon, ModTags, Panel, PetIcon, RarityTag, RodIcon, fmt, kg } from "./twUi";
import { tw } from "./twSfx";

export interface TwCtx {
  save: TwSave;
  /** Re-render and schedule an autosave. Optional toast message. */
  commit: (msg?: string) => void;
  go: (screen: string) => void;
}
export const Ctx = createContext<TwCtx>(null as unknown as TwCtx);
const useTw = () => useContext(Ctx);

function useAct() {
  const { commit } = useTw();
  return (r: { ok: boolean; error?: string }, okMsg?: string, sound: Parameters<typeof tw>[0] = "coin") => {
    if (r.ok) {
      commit(okMsg);
      tw(sound);
    } else commit(r.error);
  };
}

// ---------------------------------------------------------------------------
// Dock: the fishing screen

export function Dock() {
  const { save, commit, go } = useTw();
  const [result, setResult] = useState<LandResult | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [mode, setMode] = useState<"off" | "auto" | "ultra" | "usain">("off");
  const auto = mode !== "off";
  const [feed, setFeed] = useState<Array<{ id: number; text: string; mods?: string[]; rarity?: string }>>([]);
  const feedId = useRef(0);
  const rod = activeRod(save);
  const b = biomeById(save.biome);
  const t = totals(save);
  const pet = activePet(save);
  const tour = save.tournament;

  const onLand = (h: Hooked, stars: number, wasAuto: boolean, speed: "auto" | "ultra" | "usain") => {
    const r = landCatch(save, h, stars, Math.random, wasAuto, speed);
    if (r.levelUps) tw("level", save);
    const sp = r.catch ? speciesById(r.catch.species) : undefined;
    // Auto-fishing keeps going: catches land in a quiet feed unless something rare turns up.
    const rare = !!r.catch && (RARITIES.indexOf(r.catch.rarity) >= 4 || catchMods(r.catch).some((id) => FISH_MODS.findIndex((m) => m.id === id) >= 25) || r.newSpecies);
    if (wasAuto && !rare) {
      const text = sp && r.catch ? `${sp.name} · ${kg(r.catch.weight)}` : r.junk ? r.junk.name : "Caught something";
      setFeed((f) => [{ id: ++feedId.current, text, mods: r.catch ? catchMods(r.catch) : undefined, rarity: r.catch?.rarity }, ...f].slice(0, 5));
    } else setResult(r);
    commit();
  };
  // While auto-fishing, a rare catch shows its card for a moment, then fishing carries on.
  useEffect(() => {
    if (!auto || !result) return;
    const id = window.setTimeout(() => setResult(null), mode === "ultra" ? 900 : 1500);
    return () => window.clearTimeout(id);
  }, [auto, result, mode]);
  const onFail = (why: "snapped" | "escaped" | "missed") => {
    const notes = failCast(save, why);
    setFailed(notes.join(" ") || null);
    commit();
  };
  const tourDone = tour && tour.castsLeft <= 0;

  return (
    <div className="tw-dock">
      <div className="tw-dock-main">
        <FishingScene save={save} rodColor={rod.color} onLand={onLand} onFail={onFail} paused={!!result || !!tourDone} auto={mode !== "off"} speed={mode === "off" ? "auto" : mode} />
        <div className="tw-automode" role="radiogroup" aria-label="Auto-fishing">
          {(["off", "auto", "ultra", "usain"] as const).map((m) => (
            <button key={m} role="radio" aria-checked={mode === m} data-mode={m} onClick={() => { setMode(m); setFeed([]); }} title={m === "usain" ? "3× speed, fish sell for 40% less" : m === "ultra" ? "2× speed, fish sell for 23% less" : m === "auto" ? "The game fishes for you, up to two stars" : "Fish by hand"}>
              {m === "off" ? "Manual" : m === "auto" ? "Auto" : m === "ultra" ? "Ultra 2×" : "Usain 3×"}
            </button>
          ))}
        </div>
        {auto && feed.length > 0 && (
          <ol className="tw-feed" aria-live="polite">
            {feed.map((f) => <li key={f.id} style={f.rarity ? { ["--r" as string]: RARITY_COLOR[f.rarity as keyof typeof RARITY_COLOR] } : undefined}>{f.text}<ModTags mods={f.mods} max={2} /></li>)}
          </ol>
        )}
        {result && <CatchCard r={result} onClose={() => setResult(null)} />}
        {tourDone && <TourneyEnd />}
      </div>
      <aside className="tw-dock-side">
        <div className="tw-card tw-where">
          <strong>{b.name}</strong>
          <span>{clock(save.minute)} · {timeOfDay(save.minute)} · {save.weather}</span>
          <span>Day {save.day}{save.title && titleName(save.title) ? ` · ${titleName(save.title)}` : ""}</span>
          <SeasonCard />
          {failed && <span className="tw-muted">{failed}</span>}
        </div>
        {tour && (
          <div className="tw-card tw-tour">
            <strong>Tournament</strong>
            <span>{tour.castsLeft} casts left · {kg(tour.score)} total</span>
            <ol>
              {[...tour.rivals, { name: `${save.name} (you)`, score: tour.score }].sort((a, b) => b.score - a.score).map((r) => <li key={r.name}>{r.name} <b>{kg(r.score)}</b></li>)}
            </ol>
          </div>
        )}
        <label className="tw-field">
          Rod
          <select value={save.activeRod} onChange={(e) => { save.activeRod = e.target.value; commit(); }}>
            {save.rods.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </label>
        <label className="tw-field">
          Bait
          <select value={save.activeBait ?? ""} onChange={(e) => { save.activeBait = e.target.value || null; commit(); }}>
            <option value="">No bait</option>
            {Object.entries(save.bait).map(([id, n]) => <option key={id} value={id}>{baitById(id)?.name} ({n})</option>)}
          </select>
        </label>
        <div className="tw-card tw-statline">
          {(["power", "control", "luck", "strength", "lure"] as const).map((k) => <span key={k}><small>{k === "strength" ? "Line" : STAT_LABEL[k]}</small>{Math.round(t[k])}</span>)}
        </div>
        {pet && (
          <div className="tw-card">
            {activePetList(save).map((p) => (
              <div key={p.uid} className="tw-row tw-petline"><PetIcon def={petDef(p.def)!} size={40} variant={p.variant} huge={p.huge} /><span>{p.name} · Lv {p.level}<br /><small className="tw-muted">+{Math.round(petPower(p))}% {PET_BONUS_LABEL[petDef(p.def)!.bonus]}</small></span></div>
            ))}
          </div>
        )}
        <div className="tw-card">
          <strong>Bucket</strong> {save.bucket.length}/{save.bucketCap}
          {save.bucket.length >= save.bucketCap && <p className="tw-warn">Full. New catches sell on the spot</p>}
          <button className="btn btn-secondary" onClick={() => go("market")}>Go to market</button>
        </div>
        <div className="tw-card">
          <strong>Bounties</strong>
          <ul className="tw-quests">
            {save.quests.map((q) => <li key={q.id} data-done={q.done || undefined}>{questLabel(q)} <small>{Math.floor(q.have)}/{q.need}</small></li>)}
          </ul>
        </div>
        <p className="tw-muted tw-small">Fish here: {SPECIES.filter((sp) => sp.biome === b.id).map((sp) => (save.dex[sp.id] ? sp.name : "???")).join(", ")}</p>
      </aside>
    </div>
  );
}

function CatchCard({ r, onClose }: { r: LandResult; onClose: () => void }) {
  const { save } = useTw();
  const sp = r.catch ? speciesById(r.catch.species) : undefined;
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="tw-result" role="dialog" aria-label="Catch result">
      {sp && r.catch ? (
        <>
          <div className="tw-result-art" data-mod={catchMods(r.catch).length ? "" : undefined}><FishIcon sp={sp} size={180} mods={catchMods(r.catch)} /></div>
          <h3>{sp.name}</h3>
          <ModTags mods={catchMods(r.catch)} max={6} />
          <div className="tw-row tw-center"><RarityTag r={sp.rarity} /><span className="tw-stars" aria-label={`${r.catch.stars} stars`}>{"★".repeat(r.catch.stars)}{"☆".repeat(3 - r.catch.stars)}</span></div>
          <span className="tw-spec">{kg(r.catch.weight)}</span>
          <p className="tw-muted">{sp.note}</p>
          <div className="tw-tags">
            {r.newSpecies && <span className="tw-tag tw-tag-new">New species</span>}
            {r.record && <span className="tw-tag">Personal record</span>}
            {r.twin && <span className="tw-tag">Twin Hook caught two</span>}
            {r.levelUps > 0 && <span className="tw-tag tw-tag-new">Level {save.level}</span>}
          </div>
          <p>+{r.xp} XP{r.glass ? ` · +${r.glass} Sea Glass` : ""}{r.coins ? ` · sold for ${fmt(r.coins)} coins` : ` · worth ${fmt(catchValue(save, r.catch))} coins`}</p>
        </>
      ) : r.junk ? (
        <>
          <h3>{r.junk.name}</h3>
          <p>{r.junk.kind === "treasure" ? "Treasure" : "Junk"} · {r.coins ? `+${r.coins} coins` : ""} {r.glass ? `+${r.glass} Sea Glass` : ""}</p>
        </>
      ) : null}
      {r.feats.map((f) => <span key={f} className="tw-tag tw-tag-new">Achievement · {f}</span>)}
      {r.notes.map((n) => <p key={n} className="tw-muted tw-small">{n}</p>)}
      <button ref={ref} className="btn btn-primary" onClick={onClose}>Keep fishing</button>
    </div>
  );
}

function SeasonCard() {
  const { save, commit, go } = useTw();
  const season = SEASON_MODS[seasonOf(save.day)];
  const left = seasonDaysLeft(save.day);
  const fest = season.festival;
  const buffs = activeBuffs(save);
  return (
    <div className="tw-season" aria-label="Season">
      <span><b>{season.name}</b> · {left} {left === 1 ? "day" : "days"} left</span>
      <small className="tw-muted">{season.blurb}</small>
      <small>{fest.name}: {festivalOpen(save) ? "open now" : save.tournament?.festival ? "in progress" : "last two days of the season"}</small>
      {festivalOpen(save) && <button className="btn btn-secondary" onClick={() => { const r = startFestival(save); if (r.ok) { commit(`The ${fest.name} begins. Ten casts, cosmetic prizes.`); go("dock"); } }}>Enter the {fest.name} (free)</button>}
      {unlockedTitles(save).length > 0 && <small>Titles: {unlockedTitles(save).join(", ")}</small>}
      {buffs.map((b) => <small key={b.id}>{buffById(b.id)?.label}: {Math.max(0, Math.ceil((b.until - gameMinutes(save)) / 60))}h left</small>)}
    </div>
  );
}

function TourneyEnd() {
  const { save, commit } = useTw();
  const [res, setRes] = useState<ReturnType<typeof finishTournament>>(null);
  return (
    <div className="tw-result" role="dialog" aria-label="Tournament result">
      {!res ? (
        <>
          <h3>Tournament over</h3>
          <p>You landed {kg(save.tournament?.score ?? 0)} in total.</p>
          <button className="btn btn-primary" onClick={() => { setRes(finishTournament(save)); commit(); tw("level", save); }}>See results</button>
        </>
      ) : (
        <>
          <h3>{res.place === 1 ? "Champion of the day" : `You finished #${res.place}`}</h3>
          {res.festival ? <p>{res.cosmetics?.length ? `Unlocked: ${res.cosmetics.map((c) => (c.startsWith("title:") ? `title ${c.slice(6)}` : `rod colour ${c.slice(6)}`)).join(", ")}` : "No new cosmetics this time."}</p> : <p>{res.coins ? `+${fmt(res.coins)} coins` : "No prize this time."}{res.glass ? ` · +${res.glass} Sea Glass` : ""}</p>}
          {res.egg && <span className="tw-tag tw-tag-new">Bonus {EGGS.find((e) => e.id === res.egg)?.name}</span>}
          <button className="btn btn-primary" onClick={() => commit()}>Back to the water</button>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Market

export function Market() {
  const { save, commit } = useTw();
  const act = useAct();
  const [sel, setSel] = useState<string[]>([]);
  const [sort, setSort] = useState<"value" | "weight" | "rarity" | "new">("new");
  const list = useMemo(() => {
    const l = [...save.bucket];
    if (sort === "value") l.sort((a, b) => catchValue(save, b) - catchValue(save, a));
    if (sort === "weight") l.sort((a, b) => b.weight - a.weight);
    if (sort === "rarity") l.sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity));
    if (sort === "new") l.reverse();
    return l;
  }, [save, save.bucket.length, sort]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const selValue = save.bucket.filter((c) => sel.includes(c.uid)).reduce((a, c) => a + catchValue(save, c), 0);
  const hot = speciesById(save.market.hot);
  const pet = activePet(save);
  const sell = (ids: string[]) => {
    const v = sellCatch(save, ids);
    setSel([]);
    if (v) tw("coin", save);
    commit(v ? `Sold for ${fmt(v)} coins.` : undefined);
  };
  return (
    <div className="tw-stack">
      <Panel
        title={`Bucket ${save.bucket.length}/${save.bucketCap}`}
        actions={
          <>
            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
              <option value="new">Newest</option><option value="value">Value</option><option value="weight">Weight</option><option value="rarity">Rarity</option>
            </select>
            <button className="btn btn-secondary" disabled={!sel.length} onClick={() => sell(sel)}>Sell selected ({fmt(selValue)})</button>
            <button className="btn btn-primary" disabled={!save.bucket.length} onClick={() => sell(save.bucket.filter((c) => RARITIES.indexOf(c.rarity) < 3).map((c) => c.uid))}>Sell all below Epic</button>
          </>
        }
      >
        {hot && <p className="tw-hot">Today's hot fish: <b>{save.dex[hot.id] ? hot.name : "a mystery fish from " + biomeById(hot.biome).name}</b> sells for double.</p>}
        {!list.length && <p className="tw-muted">Your bucket is empty. Cast a line on the Fish page</p>}
        <div className="tw-grid">
          {list.map((c) => {
            const sp = speciesById(c.species)!;
            const m = save.market.mult[sp.id] ?? 1;
            return (
              <button key={c.uid} className="tw-item" aria-pressed={sel.includes(c.uid)} onClick={() => toggle(c.uid)} style={{ ["--r" as string]: RARITY_COLOR[c.rarity] }}>
                <FishIcon sp={sp} size={84} mods={catchMods(c)} />
                <b>{sp.name}</b>
                <ModTags mods={catchMods(c)} max={2} />{c.usain ? <span className="tw-ultra">Usain −40%</span> : c.ultra ? <span className="tw-ultra">Ultra −23%</span> : null}
                <span className="tw-spec">{kg(c.weight)}</span><span className="tw-stars" aria-label={`${c.stars} stars`}>{"★".repeat(c.stars)}</span>
                <span className="tw-price">{fmt(catchValue(save, c))} <small data-up={m > 1 || undefined}>{m > 1 ? "▲" : m < 1 ? "▼" : ""}{Math.round(m * 100)}%</small></span>
              </button>
            );
          })}
        </div>
        {sel.length > 0 && (
          <div className="tw-row tw-sticky">
            <button className="btn btn-secondary" disabled={sel.length !== 1} onClick={() => { const e = toAquarium(save, sel[0]); setSel([]); commit(e ?? "Moved to the aquarium."); }}>Put in aquarium</button>
            {pet && <button className="btn btn-secondary" onClick={() => { const xp = feedPet(save, pet.uid, sel); setSel([]); commit(`${pet.name} gained ${xp} XP.`); }}>Feed to {pet.name}</button>}
            <button className="btn btn-secondary" onClick={() => setSel([])}>Clear</button>
          </div>
        )}
      </Panel>
      <Panel title="Upgrades">
        <div className="tw-row">
          <button className="btn btn-secondary" onClick={() => act(buyBucket(save), "Bigger bucket")}>Bigger bucket (+10) · {fmt(bucketCost(save))}</button>
        </div>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Rods: workshop and enchanting

function StatBars({ stats, compare }: { stats: RodStats; compare?: RodStats }) {
  const max: RodStats = { power: 80, control: 80, luck: 60, strength: 700, lure: 40, cast: 40 };
  return (
    <dl className="tw-bars">
      {(Object.keys(STAT_LABEL) as Array<keyof RodStats>).map((k) => {
        const d = compare ? Math.round(stats[k] - compare[k]) : 0;
        return (
          <div key={k}>
            <dt>{STAT_LABEL[k]}</dt>
            <dd><span style={{ width: `${Math.min(100, (stats[k] / max[k]) * 100)}%` }} /><b>{Math.round(stats[k])}{d ? <i data-up={d > 0 || undefined}>{d > 0 ? ` +${d}` : ` ${d}`}</i> : null}</b></dd>
          </div>
        );
      })}
    </dl>
  );
}

function MasteryRod({ rodId, color, glow, size }: { rodId: string; color: string; glow?: string; size: number }) {
  const { save } = useTw();
  const tier = masteryProgress(save, rodId).tier;
  return <ArtCanvas w={size} h={size} deps={[color, glow, size, tier]} label={`Rod, mastery tier ${tier}`} draw={(ctx, w, h) => drawRodIcon(ctx, w, h, color, glow, tier, MASTERY_TRIM[tier])} />;
}

function MasteryBlock({ rodId }: { rodId: string }) {
  const { save } = useTw();
  const m = masteryProgress(save, rodId);
  return (
    <div className="tw-mastery">
      <small><b>Mastery {m.tier}/5 · {MASTERY_NAMES[m.tier]}</b> {m.tier < 5 ? `${Math.floor(m.xp)}/${m.next} XP` : `${Math.floor(m.xp)} XP`}</small>
      <progress value={Math.round(m.frac * 100)} max={100} aria-label="Mastery progress" style={{ width: "100%" }} />
      <ul className="tw-small" style={{ margin: 0, paddingLeft: "1.1em" }}>
        {MASTERY_PERKS.map((p) => <li key={p.tier} className={m.tier >= p.tier ? undefined : "tw-muted"}>Tier {p.tier}: {p.label}</li>)}
      </ul>
    </div>
  );
}

export function Rods() {
  const { save, commit } = useTw();
  const act = useAct();
  const [edit, setEdit] = useState<string | "new" | null>(null);
  const [ench, setEnch] = useState<string>(save.activeRod);
  return (
    <div className="tw-stack">
      <Panel title={`Your rods ${save.rods.length}/${MAX_RODS}`} actions={<button className="btn btn-primary" disabled={save.rods.length >= MAX_RODS} onClick={() => setEdit("new")}>Build a rod</button>}>
        <div className="tw-grid tw-rods">
          {save.rods.map((r) => {
            const glow = Object.keys(r.enchants)[0];
            return (
              <div key={r.id} className="tw-rod" data-active={r.id === save.activeRod || undefined}>
                <MasteryRod rodId={r.id} color={r.color} glow={glow ? enchantById(glow)?.glow : undefined} size={72} />
                <div>
                  <b>{r.name}</b>
                  <small className="tw-muted">{Object.values(r.parts).map((p) => partById(p)?.name).join(" · ")}</small>
                  <small>{Object.entries(r.enchants).map(([id, lv]) => `${enchantById(id)?.name} ${roman(lv)}`).join(", ") || "No enchantments"} · {r.catches} catches</small>
                  <StatBars stats={rodOnlyStats(r)} />
                  <MasteryBlock rodId={r.id} />
                  <div className="tw-row">
                    <button className="btn btn-secondary" disabled={r.id === save.activeRod} onClick={() => { save.activeRod = r.id; commit(`Equipped ${r.name}.`); }}>{r.id === save.activeRod ? "Equipped" : "Equip"}</button>
                    <button className="btn btn-secondary" onClick={() => setEdit(r.id)}>Edit</button>
                    <button className="btn btn-secondary" onClick={() => setEnch(r.id)}>Enchant</button>
                    <button className="btn btn-quiet" disabled={save.rods.length <= 1} onClick={() => confirm(`Scrap ${r.name}? Enchantments return half their Sea Glass.`) && act(scrapRod(save, r.id), "Rod scrapped.")}>Scrap</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Panel>
      {edit && <RodEditor id={edit} onDone={() => setEdit(null)} />}
      <Altar rodId={ench} setRodId={setEnch} />
    </div>
  );
}

function RodEditor({ id, onDone }: { id: string; onDone: () => void }) {
  const { save } = useTw();
  const act = useAct();
  const existing = save.rods.find((r) => r.id === id);
  const [name, setName] = useState(existing?.name ?? "My Rod");
  const [color, setColor] = useState(existing?.color ?? "#5a8fd6");
  const [parts, setParts] = useState<Record<PartSlot, string>>(existing?.parts ?? { ...activeRod(save).parts });
  const preview = rodOnlyStats({ id: "x", name, color, parts, enchants: existing?.enchants ?? {}, catches: 0 });
  const cmp = existing ? rodOnlyStats(existing) : rodOnlyStats(activeRod(save));
  return (
    <Panel title={existing ? `Edit ${existing.name}` : "Build a rod"} actions={<button className="btn btn-quiet" onClick={onDone}>Close</button>}>
      <div className="tw-editor">
        <div className="tw-stack">
          <label className="tw-field">Name <input value={name} maxLength={ROD_NAME_MAX} onChange={(e) => setName(e.target.value)} /></label>
          <div className="tw-field">Colour
            <div className="tw-swatches">{[...ROD_COLORS, ...unlockedColors(save)].map((c) => <button key={c} aria-label={c} aria-pressed={color === c} style={{ background: c }} onClick={() => setColor(c)} />)}<input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Custom colour" /></div>
          </div>
          {(["blank", "reel", "line", "hook"] as PartSlot[]).map((slot) => (
            <label key={slot} className="tw-field">{slot[0].toUpperCase() + slot.slice(1)}
              <select value={parts[slot]} onChange={(e) => setParts({ ...parts, [slot]: e.target.value })}>
                {PARTS.filter((p) => p.slot === slot && save.ownedParts.includes(p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          ))}
          <p className="tw-muted tw-small">Buy more parts in the shop. {existing ? "Changing parts is free." : `Assembly costs ${fmt(rodBuildCost(parts))} coins.`}</p>
          <button className="btn btn-primary" onClick={() => { const r = existing ? updateRod(save, existing.id, name, color, parts) : buildRod(save, name, color, parts); act(r, existing ? "Rod updated." : "New rod built"); if (r.ok) onDone(); }}>{existing ? "Save rod" : "Build it"}</button>
        </div>
        <div className="tw-stack tw-center">
          <RodIcon color={color} size={140} />
          <StatBars stats={preview} compare={cmp} />
        </div>
      </div>
    </Panel>
  );
}

/** The enchanting altar: pick a slot, spend Sea Glass, and the altar rolls a random enchantment and level. */
function Altar({ rodId, setRodId }: { rodId: string; setRodId: (id: string) => void }) {
  const { save, commit } = useTw();
  const rod = save.rods.find((r) => r.id === rodId) ?? save.rods[0];
  const slots = enchantSlots(rod);
  const ids = Object.keys(rod.enchants);
  const [slot, setSlot] = useState<number>(Math.min(ids.length, slots - 1));
  const [spin, setSpin] = useState<string | null>(null);
  const [last, setLast] = useState<{ id: string; level: number } | null>(null);
  const replace = ids[slot] ?? null;
  const pool = enchantPool(save, rod, replace);
  const cost = rollCost(rod);
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const roll = () => {
    const r = rollEnchant(save, rod.id, replace);
    if (!r.ok) return commit(r.error);
    setLast(null);
    const names = pool.map(([id]) => enchantById(id)!.name);
    let i = 0;
    const finish = () => {
      setSpin(null);
      setLast({ id: r.id, level: r.level });
      setSlot(Object.keys(rod.enchants).indexOf(r.id));
      tw("enchant", save);
      commit(`${enchantById(r.id)!.name} ${roman(r.level)}`);
    };
    if (reduced || names.length < 2) return finish();
    const timer = window.setInterval(() => setSpin(names[i++ % names.length]), 70);
    window.setTimeout(() => { window.clearInterval(timer); finish(); }, 950);
  };
  return (
    <Panel title="Enchanting altar" actions={<span className="tw-glass">{fmt(save.glass)} Sea Glass</span>}>
      <div className="tw-row">
        <label className="tw-field">Rod <select value={rod.id} onChange={(e) => { setRodId(e.target.value); setSlot(0); setLast(null); }}>{save.rods.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
      </div>
      <div className="tw-altar">
        <div className="tw-slots-row" role="radiogroup" aria-label="Enchantment slots">
          {Array.from({ length: slots }, (_, i) => {
            const id = ids[i];
            const e = id ? enchantById(id) : undefined;
            return (
              <button key={i} role="radio" aria-checked={slot === i} className="tw-eslot" data-fresh={(last && last.id === id) || undefined} style={e ? { ["--g" as string]: e.glow } : undefined} onClick={() => { setSlot(i); setLast(null); }}>
                <small className="tw-muted">Slot {i + 1}</small>
                {e ? <><b>{e.name} {roman(rod.enchants[id])}</b><small>{e.desc(rod.enchants[id])}</small><RarityTag r={ENCHANT_RARITY[id] ?? "common"} /></> : <b className="tw-muted">Empty</b>}
              </button>
            );
          })}
        </div>
        <div className="tw-roll">
          <div className="tw-roll-window" aria-live="polite">{spin ?? (last ? `${enchantById(last.id)!.name} ${roman(last.level)}` : replace ? "Reroll this slot" : "Roll an enchantment")}</div>
          <button className="btn btn-primary tw-roll-btn" disabled={!!spin || !pool.length} onClick={roll}>{replace ? "Reroll" : "Roll"} · {cost} Sea Glass</button>
          <small className="tw-muted">{replace ? "Rerolling replaces what's in this slot." : "Rolls a random enchantment and level."} Better blanks hold more slots and cost more per roll.</small>
        </div>
        <div className="tw-odds">
          <h3 className="tw-sub">Odds</h3>
          <ul>
            {[...pool].sort((a, b) => b[1] - a[1]).map(([id, p]) => (
              <li key={id}><span className="tw-rarity" style={{ ["--r" as string]: RARITY_COLOR[ENCHANT_RARITY[id] ?? "common"] }}>{enchantById(id)!.name}</span><span className="tw-mono">{pct(p)}</span></li>
            ))}
          </ul>
          {ENCHANTS.some((e) => e.level > save.level) && <small className="tw-muted">More enchantments unlock as you level up.</small>}
        </div>
      </div>
      {replace && <button className="btn btn-quiet" onClick={() => { disenchant(save, rod.id, replace); setLast(null); commit("Enchantment removed. Its levels came back as Sea Glass"); }}>Clear this slot</button>}
    </Panel>
  );
}

const pct = (p: number) => (p >= 0.1 ? `${(p * 100).toFixed(0)}%` : p >= 0.01 ? `${(p * 100).toFixed(1)}%` : `${(p * 100).toFixed(2)}%`);

const roman = (n: number) => ["", "I", "II", "III", "IV", "V"][n] ?? String(n);

// ---------------------------------------------------------------------------
// Shop

export function Shop() {
  const { save } = useTw();
  const act = useAct();
  const [tab, setTab] = useState<"parts" | "bait" | "gear" | "boats">("parts");
  const lock = (lv: number) => save.level < lv;
  return (
    <Panel title={<>Shop · <span className="tw-coins">{fmt(save.coins)} coins</span></>}>
      <div className="tw-tabs" role="tablist">
        {(["parts", "bait", "gear", "boats"] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>)}
      </div>
      {tab === "parts" && (
        <div className="tw-grid tw-grid-wide">
          {PARTS.filter((p) => p.cost > 0).map((p) => (
            <div key={p.id} className="tw-shopitem" data-locked={lock(p.level) || undefined}>
              <div className="tw-row">{p.slot === "blank" && <RodIcon color={p.color!} size={40} />}<b>{p.name}</b><small className="tw-muted">{p.slot}</small></div>
              <small>{p.note}</small>
              <small>{Object.entries(p.stats).map(([k, v]) => `${STAT_LABEL[k as keyof RodStats]} +${v}`).join(" · ")}</small>
              {save.ownedParts.includes(p.id) ? <span className="tw-tag">Owned</span> : <button className="btn btn-secondary" disabled={lock(p.level)} onClick={() => act(buyPart(save, p.id), `Bought ${p.name}. Fit it in the workshop.`)}>{lock(p.level) ? `Level ${p.level}` : fmt(priceOf(save, p.cost))}</button>}
            </div>
          ))}
        </div>
      )}
      {tab === "bait" && (
        <div className="tw-grid tw-grid-wide">
          {BAIT.map((b) => (
            <div key={b.id} className="tw-shopitem" data-locked={lock(b.level) || undefined}>
              <b>{b.name} ×{b.pack}</b>
              <small>{b.note} Lure +{b.lure}, luck +{b.luck}{b.biomes ? ` (best at ${b.biomes.map((x) => biomeById(x).name).join(", ")})` : ""}.</small>
              <small className="tw-muted">You have {save.bait[b.id] ?? 0}</small>
              <button className="btn btn-secondary" disabled={lock(b.level)} onClick={() => act(buyBait(save, b.id), `Bought ${b.name}.`)}>{lock(b.level) ? `Level ${b.level}` : fmt(priceOf(save, b.cost))}</button>
            </div>
          ))}
        </div>
      )}
      {tab === "gear" && (
        <div className="tw-grid tw-grid-wide">
          {GEAR.map((g) => (
            <div key={g.id} className="tw-shopitem" data-locked={lock(g.level) || undefined}>
              <div className="tw-row"><span className="tw-dot" style={{ background: g.color }} /><b>{g.name}</b><small className="tw-muted">{g.slot}{g.set ? ` · ${GEAR_SETS[g.set].name} set` : ""}</small></div>
              <small>{g.note}</small>
              <small>{gearStatText(g.stats)}</small>
              {save.gear.includes(g.id) ? <span className="tw-tag">Owned</span> : <button className="btn btn-secondary" disabled={lock(g.level)} onClick={() => act(buyGear(save, g.id), `Bought ${g.name}.`)}>{lock(g.level) ? `Level ${g.level}` : fmt(priceOf(save, g.cost))}</button>}
            </div>
          ))}
        </div>
      )}
      {tab === "boats" && (
        <div className="tw-grid tw-grid-wide">
          {BOATS.slice(1).map((b) => (
            <div key={b.tier} className="tw-shopitem" data-locked={lock(b.level) || undefined}>
              <b>{b.name}</b>
              <small>{b.note} Unlocks {BIOMES.filter((x) => x.boat === b.tier).map((x) => x.name).join(", ")}.</small>
              {save.boat >= b.tier ? <span className="tw-tag">Owned</span> : <button className="btn btn-secondary" disabled={lock(b.level) || save.boat !== b.tier - 1} onClick={() => act(buyBoat(save, b.tier), `You bought a ${b.name}`, "level")}>{lock(b.level) ? `Level ${b.level}` : save.boat !== b.tier - 1 ? "Buy the previous boat" : fmt(priceOf(save, b.cost))}</button>}
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

const gearStatText = (st: Partial<RodStats> & { xp?: number; coins?: number }) =>
  Object.entries(st).map(([k, v]) => (k === "xp" ? `XP +${v}%` : k === "coins" ? `Sell price +${v}%` : `${STAT_LABEL[k as keyof RodStats]} +${v}`)).join(" · ");

// ---------------------------------------------------------------------------
// Gear

export function Gear() {
  const { save, commit } = useTw();
  const sets = setCounts(save);
  return (
    <div className="tw-stack">
      <Panel title="Equipment">
        <div className="tw-grid tw-grid-wide">
          {GEAR_SLOTS.map((slot: GearSlot) => {
            const owned = GEAR.filter((g) => g.slot === slot && save.gear.includes(g.id));
            const cur = save.equipped[slot] ? gearById(save.equipped[slot]!) : undefined;
            return (
              <div key={slot} className="tw-shopitem">
                <div className="tw-row"><span className="tw-dot" style={{ background: cur?.color ?? "transparent" }} /><b>{slot[0].toUpperCase() + slot.slice(1)}</b></div>
                <select value={save.equipped[slot] ?? ""} onChange={(e) => { equipGear(save, e.target.value || null, slot); commit(); }} aria-label={slot}>
                  <option value="">Nothing</option>
                  {owned.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
                <small>{cur ? gearStatText(cur.stats) : owned.length ? "Pick something to wear." : "Buy gear in the shop."}</small>
              </div>
            );
          })}
        </div>
      </Panel>
      <Panel title="Set bonuses">
        <ul className="tw-list">
          {Object.entries(GEAR_SETS).map(([id, set]) => (
            <li key={id}><b>{set.name}</b> ({sets[id] ?? 0}/4): <span data-on={(sets[id] ?? 0) >= 2 || undefined}>2 pieces: {set.two}</span> · <span data-on={(sets[id] ?? 0) >= 4 || undefined}>4 pieces: {set.four}</span></li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Pets

export function Pets() {
  const { save, commit } = useTw();
  const [opened, setOpened] = useState<{ egg: string; pets: Pet[] } | null>(null);
  const [tab, setTab] = useState<"hatchery" | "pets" | "machines" | "index">("hatchery");
  const open = (eggId: string, n: number) => {
    const r = openEggs(save, eggId, n);
    if (!r.ok) return commit(r.error);
    setOpened({ egg: eggId, pets: r.pets });
    commit();
  };
  const hatchOwned = (i: number) => {
    const id = save.eggs[i];
    const p = hatch(save, i);
    if (!p) return commit(`Your pet house holds ${PET_STORAGE}.`);
    setOpened({ egg: id, pets: [p] });
    commit();
  };
  return (
    <div className="tw-stack">
      <div className="tw-tabs" role="tablist">
        {(["hatchery", "pets", "machines", "index"] as const).map((x) => <button key={x} role="tab" aria-selected={tab === x} onClick={() => setTab(x)}>{{ hatchery: "Hatchery", pets: `Your pets ${save.pets.length}/${PET_STORAGE}`, machines: "Machines", index: "Index" }[x]}</button>)}
      </div>
      {tab === "hatchery" && (
        <Panel title="Hatchery" actions={<span className="tw-muted">Egg luck +{Math.round((upg(save, "eggluck") * 12 + leg(save, "hatchery") * 15))}% · shiny 1 in {fmt(1 / shinyOdds(save))} · huge 1 in {fmt(1 / hugeOdds(save))}</span>}>
          {save.eggs.length > 0 && (
            <div className="tw-row">
              <span className="tw-muted">Found eggs</span>
              {save.eggs.map((id, i) => <button key={`${id}${i}`} className="btn btn-secondary" onClick={() => hatchOwned(i)}><EggIcon color={EGGS.find((e) => e.id === id)!.color} size={20} /> Hatch {EGGS.find((e) => e.id === id)!.name}</button>)}
            </div>
          )}
          <div className="tw-eggs">
            {EGGS.map((e) => {
              const locked = save.level < e.level;
              const odds = eggOdds(save, e);
              return (
                <div key={e.id} className="tw-egg" data-locked={locked || undefined}>
                  <EggIcon color={e.color} size={88} />
                  <b>{e.name}</b>
                  <ul className="tw-oddlist">
                    {odds.map(([id, p]) => {
                      const d = petDef(id)!;
                      const seen = save.pets.some((x) => x.def === id);
                      return <li key={id}><span className="tw-rarity" style={{ ["--r" as string]: RARITY_COLOR[d.rarity] }}>{seen ? d.name : "???"}</span><span className="tw-mono">{pct(p)}</span></li>;
                    })}
                  </ul>
                  {locked ? <span className="tw-muted">Level {e.level}</span> : (
                    <div className="tw-row">
                      <button className="btn btn-primary" onClick={() => open(e.id, 1)}>Open · {fmt(priceOf(save, e.cost))}</button>
                      {maxHatch(save) > 1 && <button className="btn btn-secondary" onClick={() => open(e.id, maxHatch(save))}>Open {maxHatch(save)} · {fmt(priceOf(save, e.cost) * maxHatch(save))}</button>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Panel>
      )}
      {tab === "pets" && <PetList />}
      {tab === "machines" && <Machines />}
      {tab === "index" && (
        <Panel title="Pet index">
          <div className="tw-grid">
            {PETS.map((d) => {
              const owned = new Set(save.pets.filter((p) => p.def === d.id).map((p) => p.variant));
              return (
                <div key={d.id} className="tw-item" data-dim={!owned.size || undefined}>
                  {owned.size ? <PetIcon def={d} size={64} variant={owned.has("rainbow") ? "rainbow" : owned.has("golden") ? "golden" : owned.has("shiny") ? "shiny" : "normal"} /> : <span className="tw-q">?</span>}
                  <small>{owned.size ? d.name : "???"}</small>
                  <span className="tw-variants">{(["normal", "shiny", "golden", "rainbow"] as const).map((v) => <i key={v} data-on={owned.has(v) || undefined} title={VARIANT_LABEL[v]} data-v={v} />)}</span>
                </div>
              );
            })}
          </div>
        </Panel>
      )}
      {opened && <HatchReveal egg={opened.egg} pets={opened.pets} onClose={() => setOpened(null)} />}
    </div>
  );
}

function HatchReveal({ egg, pets, onClose }: { egg: string; pets: Pet[]; onClose: () => void }) {
  const { save } = useTw();
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const [shown, setShown] = useState(!!reduced);
  const best = Math.max(...pets.map((p) => RARITIES.indexOf(petDef(p.def)!.rarity) + (p.variant === "shiny" ? 2 : 0) + (p.huge ? 6 : 0)));
  useEffect(() => {
    if (shown) return;
    const id = window.setTimeout(() => { setShown(true); tw(best >= 3 ? "level" : "hatch", save); }, 1100);
    return () => window.clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const e = EGGS.find((x) => x.id === egg)!;
  return (
    <div className="tw-modal-back" onClick={shown ? onClose : undefined}>
      <div className="tw-modal tw-hatch" role="dialog" aria-label="Hatching" onClick={(ev) => ev.stopPropagation()}>
        {!shown ? (
          <div className="tw-hatch-eggs">{pets.map((p) => <span key={p.uid} className="tw-wobble"><EggIcon color={e.color} size={pets.length > 3 ? 56 : 96} /></span>)}</div>
        ) : (
          <>
            <div className="tw-hatch-eggs">
              {pets.map((p) => {
                const d = petDef(p.def)!;
                return (
                  <div key={p.uid} className="tw-hatched" data-tier={RARITIES.indexOf(d.rarity)} data-variant={p.variant} data-huge={p.huge || undefined} style={{ ["--r" as string]: RARITY_COLOR[d.rarity] }}>
                    <PetIcon def={d} size={pets.length > 3 ? 64 : 104} variant={p.variant} huge={p.huge} />
                    <b>{p.huge ? "Huge " : ""}{p.variant !== "normal" ? `${VARIANT_LABEL[p.variant]} ` : ""}{d.name}</b>
                    <RarityTag r={d.rarity} />
                  </div>
                );
              })}
            </div>
            <button className="btn btn-primary" autoFocus onClick={onClose}>Nice</button>
          </>
        )}
      </div>
    </div>
  );
}

function PetList() {
  const { save, commit } = useTw();
  const [sort, setSort] = useState<"power" | "rarity" | "new">("power");
  const list = [...save.pets];
  if (sort === "power") list.sort((a, b) => petPower(b) - petPower(a));
  if (sort === "rarity") list.sort((a, b) => RARITIES.indexOf(petDef(b.def)!.rarity) - RARITIES.indexOf(petDef(a.def)!.rarity));
  if (sort === "new") list.reverse();
  return (
    <Panel title={`Fishing with you ${save.activePets.length}/${petSlots(save)}`} actions={<select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort"><option value="power">Strongest</option><option value="rarity">Rarity</option><option value="new">Newest</option></select>}>
      {!save.pets.length && <p className="tw-muted">No pets yet. Open an egg in the Hatchery.</p>}
      <div className="tw-grid tw-grid-wide">
        {list.map((p) => {
          const d = petDef(p.def)!;
          const on = save.activePets.includes(p.uid);
          return (
            <div key={p.uid} className="tw-pet" data-active={on || undefined}>
              <PetIcon def={d} size={p.huge ? 96 : 80} variant={p.variant} huge={p.huge} />
              <div>
                <input className="tw-inline" value={p.name} maxLength={ROD_NAME_MAX} aria-label="Pet name" onChange={(e) => { renamePet(save, p.uid, e.target.value); commit(); }} />
                <small>{p.huge ? <span className="tw-huge">Huge</span> : null}{p.variant !== "normal" ? `${VARIANT_LABEL[p.variant]} · ` : ""}{d.name} · <RarityTag r={d.rarity} /></small>
                <small>Level {p.level}/{PET_MAX_LEVEL} · +{Math.round(petPower(p))}% {PET_BONUS_LABEL[d.bonus]}</small>
                {p.trait && <small className="tw-trait">{traitById(p.trait.id)!.name} {"I".repeat(p.trait.tier)} · +{Math.round(traitPower(p))}% {PET_BONUS_LABEL[traitById(p.trait.id)!.bonus]}</small>}
                {p.level < PET_MAX_LEVEL && <progress max={petXpFor(p.level)} value={p.xp} aria-label="Pet XP" />}
                <div className="tw-row">
                  <button className="btn btn-secondary" onClick={() => { const err = togglePet(save, p.uid); commit(err ?? (on ? `${p.name} is resting` : `${p.name} is fishing with you`)); }}>{on ? "Rest" : "Bring along"}</button>
                  <button className="btn btn-quiet" onClick={() => confirm(`Release ${p.name}?`) && commit(`Released ${p.name} for ${fmt(releasePet(save, p.uid))} coins`)}>Release</button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <p className="tw-muted tw-small">Pets with you gain XP from every catch. Feed them fish from the market to level faster. More slots in Upgrades.</p>
    </Panel>
  );
}

function Machines() {
  const { save, commit } = useTw();
  const [kind, setKind] = useState<"golden" | "rainbow" | "enchant">("golden");
  const [def, setDef] = useState<string>("");
  const [n, setN] = useState(1);
  const [result, setResult] = useState<string | null>(null);
  const from = kind === "golden" ? "normal" : "golden";
  const groups = PETS.map((d) => ({ d, pets: save.pets.filter((p) => p.def === d.id && p.variant === from) })).filter((g) => g.pets.length);
  const g = groups.find((x) => x.d.id === def) ?? groups[0];
  const count = g ? Math.min(n, g.pets.length, MACHINE_MAX_PETS) : 0;
  const run = () => {
    if (!g) return;
    // Use the weakest pets of the group first.
    const use = [...g.pets].sort((a, b) => a.level - b.level).slice(0, count).map((p) => p.uid);
    const r = useMachine(save, use);
    if (!r.ok) return commit(r.error);
    setResult(r.success ? `Success: ${VARIANT_LABEL[r.pet!.variant]} ${g.d.name}` : "The machine sputtered. No luck this time");
    tw(r.success ? "level" : "miss", save);
    commit();
  };
  const tabs = <div className="tw-tabs">{(["golden", "rainbow", "enchant"] as const).map((k) => <button key={k} aria-selected={kind === k} onClick={() => { setKind(k); setDef(""); setResult(null); }}>{{ golden: "Golden", rainbow: "Rainbow", enchant: "Pet enchant" }[k]}</button>)}</div>;
  if (kind === "enchant") return <PetEnchant tabs={tabs} />;
  return (
    <Panel title={kind === "golden" ? "Golden machine" : "Rainbow machine"} actions={tabs}>
      <p className="tw-muted">Feed up to {MACHINE_MAX_PETS} {from} pets of the same kind. Each adds to the chance; they're used up either way. {kind === "golden" ? "Golden" : "Rainbow"} pets give ×{kind === "golden" ? "1.75" : "2.75"} their bonus and keep the highest level.</p>
      {!groups.length ? <p>No {from} pets to use yet.</p> : (
        <div className="tw-machine">
          <label className="tw-field">Pet <select value={g!.d.id} onChange={(e) => { setDef(e.target.value); setN(1); setResult(null); }}>{groups.map((x) => <option key={x.d.id} value={x.d.id}>{x.d.name} ({x.pets.length})</option>)}</select></label>
          <label className="tw-field">Pets to use: {count}<input type="range" min={1} max={Math.min(MACHINE_MAX_PETS, g!.pets.length)} value={count} onChange={(e) => setN(Number(e.target.value))} /></label>
          <div className="tw-chance"><span className="tw-mono">{Math.round(machineChance(save, count) * 100)}%</span><small className="tw-muted">chance</small></div>
          <button className="btn btn-primary" onClick={run}>Use {count} pet{count > 1 ? "s" : ""}</button>
          {result && <p className="tw-hot">{result}</p>}
        </div>
      )}
    </Panel>
  );
}

/** Pet enchant machine: rolls a random trait and tier onto one pet for Sea Glass. */
function PetEnchant({ tabs }: { tabs: ReactNode }) {
  const { save, commit } = useTw();
  const [pick, setPick] = useState<string>(save.activePets[0] ?? save.pets[0]?.uid ?? "");
  const [spin, setSpin] = useState<string | null>(null);
  const pet = save.pets.find((p) => p.uid === pick);
  const odds = traitOdds(save);
  const roll = () => {
    if (!pet) return;
    const r = rollPetTrait(save, pet.uid);
    if (!r.ok) return commit(r.error);
    const names = PET_TRAITS.map((x) => x.name);
    let i = 0;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const done = () => { setSpin(null); tw("enchant", save); commit(`${pet.name}: ${traitById(r.id)!.name} ${"I".repeat(r.tier)}`); };
    if (reduced) return done();
    const timer = window.setInterval(() => setSpin(names[i++ % names.length]), 70);
    window.setTimeout(() => { window.clearInterval(timer); done(); }, 950);
  };
  return (
    <Panel title="Pet enchant machine" actions={tabs}>
      <p className="tw-muted">Give one pet a random trait for Sea Glass. Rolling again replaces it. Traits add their own bonus on top of the pet's, and huge pets double it.</p>
      {!pet ? <p>No pets yet.</p> : (
        <div className="tw-altar">
          <div className="tw-stack">
            <label className="tw-field">Pet <select value={pet.uid} onChange={(e) => setPick(e.target.value)}>{[...save.pets].sort((a, b) => petPower(b) - petPower(a)).map((p) => <option key={p.uid} value={p.uid}>{p.name}{p.variant !== "normal" ? ` (${p.variant})` : ""}{p.trait ? ` · ${traitById(p.trait.id)!.name} ${"I".repeat(p.trait.tier)}` : ""}</option>)}</select></label>
            <div className="tw-row"><PetIcon def={petDef(pet.def)!} size={96} variant={pet.variant} huge={pet.huge} /><div className="tw-stack" style={{ gap: 4 }}><b>{pet.name}</b><small className="tw-muted">+{Math.round(petPower(pet))}% {PET_BONUS_LABEL[petDef(pet.def)!.bonus]}</small>{pet.trait ? <small className="tw-trait">{traitById(pet.trait.id)!.name} {"I".repeat(pet.trait.tier)} · +{Math.round(traitPower(pet))}% {PET_BONUS_LABEL[traitById(pet.trait.id)!.bonus]}</small> : <small className="tw-muted">No trait yet</small>}</div></div>
          </div>
          <div className="tw-roll">
            <div className="tw-roll-window" aria-live="polite">{spin ?? (pet.trait ? `${traitById(pet.trait.id)!.name} ${"I".repeat(pet.trait.tier)}` : "Roll a trait")}</div>
            <button className="btn btn-primary tw-roll-btn" disabled={!!spin} onClick={roll}>{pet.trait ? "Reroll" : "Roll"} · {traitRollCost(pet)} Sea Glass</button>
            <small className="tw-muted">Tier {MAX_TRAIT_TIER} is the best. Altar luck improves trait odds too.</small>
          </div>
          <div className="tw-odds">
            <h3 className="tw-sub">Odds</h3>
            <ul>{[...odds].sort((a, b) => b[1] - a[1]).map(([id, p]) => { const tr = traitById(id)!; return <li key={id}><span className="tw-rarity" style={{ ["--r" as string]: RARITY_COLOR[tr.rarity] }}>{tr.name} · {PET_BONUS_LABEL[tr.bonus]}</span><span className="tw-mono">{pct(p)}</span></li>; })}</ul>
          </div>
        </div>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Map

export function MapScreen() {
  const { save, go } = useTw();
  const act = useAct();
  return (
    <Panel title="Map">
      <div className="tw-map">
        {BIOMES.map((b, i) => {
          const why = canTravel(save, b.id);
          const here = save.biome === b.id;
          const found = SPECIES.filter((sp) => sp.biome === b.id);
          return (
            <div key={b.id} className="tw-place" data-here={here || undefined} data-locked={!!why || undefined}>
              <ArtCanvas w={260} h={110} deps={[b.id]} draw={(ctx, w, h) => drawScene(ctx, w, h, { sky: b.sky, water: b.water, weather: b.weathers[0], night: b.id === "archive" ? 0.7 : 0, biome: b.id }, i * 3, 0.5)} />
              <div className="tw-place-body">
                <b>{b.name}</b>
                <small>{b.blurb}</small>
                <small className="tw-muted">Fishdex {found.filter((sp) => save.dex[sp.id]).length}/{found.length} · Level {b.level}{b.boat ? ` · ${BOATS[b.boat].name}` : ""}</small>
                {here ? <button className="btn btn-primary" onClick={() => go("dock")}>Fish here</button> : <button className="btn btn-secondary" disabled={!!why} onClick={() => { const r = travel(save, b.id); act(r, `Welcome to ${b.name}.`); if (r.ok) go("dock"); }}>{why ?? `Travel · ${fmt(travelFee(save, b.id))}`}</button>}
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Fishdex

export function Fishdex() {
  const { save } = useTw();
  const [open, setOpen] = useState<string | null>(null);
  const sp = open ? speciesById(open) : undefined;
  const total = Object.keys(save.dex).length;
  return (
    <div className="tw-stack">
      <Panel title={`Fishdex ${total}/${SPECIES.length}`}>
        {BIOMES.map((b) => (
          <div key={b.id}>
            <h3 className="tw-sub">{b.name}</h3>
            <div className="tw-grid">
              {SPECIES.filter((x) => x.biome === b.id).map((x) => {
                const d = save.dex[x.id];
                return (
                  <button key={x.id} className="tw-item" style={{ ["--r" as string]: RARITY_COLOR[x.rarity] }} onClick={() => setOpen(x.id)} aria-pressed={open === x.id}>
                    <FishIcon sp={x} size={72} hidden={!d} />
                    <small>{d ? x.name : "???"}</small>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </Panel>
      {sp && (
        <div className="tw-modal-back" onClick={() => setOpen(null)}>
          <div className="tw-modal" role="dialog" aria-label={sp.name} onClick={(e) => e.stopPropagation()}>
            <FishIcon sp={sp} size={200} hidden={!save.dex[sp.id]} />
            <h3>{save.dex[sp.id] ? sp.name : "Undiscovered"}</h3>
            <RarityTag r={sp.rarity} />
            {save.dex[sp.id] ? (
              <>
                <p>{sp.note}</p>
                <p>Caught {save.dex[sp.id].count} · Best {kg(save.dex[sp.id].best)} · First on day {save.dex[sp.id].firstDay}</p>
                <div className="tw-modrow" aria-label="Modifiers found">{FISH_MODS.map((m) => <span key={m.id} className="tw-modpip" data-on={save.dex[sp.id].mods?.includes(m.id) || undefined} style={{ ["--m" as string]: m.color }} title={m.name}>{m.name}</span>)}</div>
                <p className="tw-muted">Size {kg(sp.minW)} to {kg(sp.maxW)} · Fight {sp.fight}/10</p>
              </>
            ) : <p className="tw-muted">Hint: {biomeById(sp.biome).name}{sp.times ? `, at ${sp.times.join(" or ")}` : ""}{sp.weather ? `, in ${sp.weather.join(" or ")}` : ""}.</p>}
            <button className="btn btn-secondary" onClick={() => setOpen(null)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Aquarium

export function Aquarium() {
  const { save, commit } = useTw();
  const act = useAct();
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let raf = 0;
    const draw = (now: number) => {
      const c = ref.current;
      if (c) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = c.clientWidth, h = c.clientHeight;
        if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
        const ctx = c.getContext("2d")!;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#3fb6d0");
        g.addColorStop(1, "#14466e");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#e6d3a3";
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 40) ctx.lineTo(x, h - 18 - Math.sin(x / 50) * 6);
        ctx.lineTo(w, h);
        ctx.fill();
        const t = now / 1000;
        save.aquarium.forEach((c2, i) => {
          const sp = speciesById(c2.species);
          if (!sp) return;
          const speed = 0.08 + (i % 3) * 0.03;
          const phase = (t * speed + i * 0.37) % 2;
          const dir = phase < 1 ? 1 : -1;
          const x = (phase < 1 ? phase : 2 - phase) * (w - 120) + 60;
          const y = 40 + ((i * 67) % Math.max(1, h - 110)) + Math.sin(t + i) * 8;
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(dir, 1);
          drawModFish(ctx, sp, 0, 0, 60 + Math.min(60, Math.log10(1 + c2.weight) * 25), Math.sin(t * 6 + i) * 0.25, [...FISH_MODS].reverse().find((m) => catchMods(c2).includes(m.id)));
          ctx.restore();
        });
        ctx.fillStyle = "rgba(255,255,255,.5)";
        for (let i = 0; i < 12; i++) {
          ctx.beginPath();
          ctx.arc((i * 97) % w, h - ((t * 40 + i * 53) % h), 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [save, save.aquarium.length]);
  return (
    <div className="tw-stack">
      <Panel title={`Aquarium ${save.aquarium.length}/${save.aquariumSlots}`} actions={<button className="btn btn-secondary" onClick={() => act(buyTank(save), "Another tank installed")}>Add a tank · {fmt(tankCost(save))}</button>}>
        <canvas ref={ref} className="tw-tank" role="img" aria-label={`Aquarium with ${save.aquarium.length} fish`} />
        <p>Visitors pay <b>{fmt(aquariumIncome(save))} coins</b> each new day. Rarer, heavier, cleaner catches earn more. Add fish from the market.</p>
        <div className="tw-grid">
          {save.aquarium.map((c) => {
            const sp = speciesById(c.species)!;
            return (
              <div key={c.uid} className="tw-item" style={{ ["--r" as string]: RARITY_COLOR[c.rarity] }}>
                <FishIcon sp={sp} size={64} mods={catchMods(c)} />
                <small>{sp.name} · {kg(c.weight)}</small>
                <ModTags mods={catchMods(c)} max={2} />{c.usain ? <span className="tw-ultra">Usain −40%</span> : c.ultra ? <span className="tw-ultra">Ultra −23%</span> : null}
                <button className="btn btn-quiet" onClick={() => { releaseFromAquarium(save, c.uid); commit(`Released the ${sp.name}.`); }}>Release</button>
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Bounties and tournaments

export function Board() {
  const { save, go } = useTw();
  const act = useAct();
  return (
    <div className="tw-stack">
      <Panel title={`Dock board · Day ${save.day}`}>
        <ul className="tw-list">
          {save.quests.map((q) => (
            <li key={q.id} data-done={q.done || undefined}>
              <b>{questLabel(q)}</b> <progress max={q.need} value={q.have} aria-label="Progress" /> <small>{Math.floor(q.have)}/{q.need} · {fmt(q.coins)} coins, {q.glass} Sea Glass{q.done ? " · Done" : ""}</small>
            </li>
          ))}
        </ul>
        <p className="tw-muted tw-small">New bounties are posted each morning.</p>
      </Panel>
      <Panel title="Tournament">
        {save.tournament ? (
          <p>A tournament is running at {biomeById(save.tournament.biome).name}: {save.tournament.castsLeft} casts left. <button className="btn btn-primary" onClick={() => go("dock")}>Back to it</button></p>
        ) : (
          <>
            <p>Enter a ten-cast tournament at <b>{biomeById(save.biome).name}</b> against four rival anglers. The heaviest total wins 6× the entry fee and 10 Sea Glass. Every third win brings a bonus egg.</p>
            <button className="btn btn-primary" onClick={() => { const r = startTournament(save); act(r, "The horn sounds. Ten casts"); if (r.ok) go("dock"); }}>Enter · {fmt(tourneyFee(save))} coins</button>
          </>
        )}
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Skills

export function Skills() {
  const { save } = useTw();
  const act = useAct();
  return (
    <Panel title={`Skills · ${save.perkPoints} point${save.perkPoints === 1 ? "" : "s"}`} actions={<button className="btn btn-quiet" onClick={() => confirm(`Reset all skills for ${50 * save.level} coins?`) && act(respec(save), "Skills reset.")}>Reset</button>}>
      <div className="tw-tree">
        {(["angler", "merchant", "explorer"] as const).map((br) => (
          <div key={br} className="tw-branch">
            <h3 className="tw-sub">{br[0].toUpperCase() + br.slice(1)}</h3>
            {PERKS.filter((p) => p.branch === br).map((p) => {
              const lv = perk(save, p.id);
              const locked = !!p.needs && perk(save, p.needs) < 1;
              return (
                <div key={p.id} className="tw-perk" data-locked={locked || undefined} data-indent={!!p.needs || undefined}>
                  <b>{p.name} {lv}/{p.max}</b>
                  <small>{p.desc(Math.max(1, lv))}</small>
                  <button className="btn btn-secondary" disabled={lv >= p.max || locked || save.perkPoints < 1} onClick={() => act(buyPerk(save, p.id), `${p.name} learned.`, "level")}>{lv >= p.max ? "Max" : locked ? "Locked" : "Learn"}</button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <p className="tw-muted tw-small">You earn one point each level.</p>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Upgrades, rebirth and legacy

export function Upgrades() {
  const { save } = useTw();
  const act = useAct();
  const [confirmReb, setConfirmReb] = useState(false);
  const can = save.level >= REBIRTH_LEVEL;
  return (
    <div className="tw-stack">
      <Panel title="Harbour upgrades" actions={<span className="tw-coins">{fmt(save.coins)}</span>}>
        <div className="tw-grid tw-grid-wide">
          {UPGRADES.map((u) => {
            const lv = upg(save, u.id);
            return (
              <div key={u.id} className="tw-shopitem">
                <div className="tw-row tw-between"><b>{u.name}</b><span className="tw-mono tw-muted">{lv}/{u.max}</span></div>
                <div className="tw-pips" aria-hidden="true">{Array.from({ length: u.max }, (_, i) => <i key={i} data-on={i < lv || undefined} />)}</div>
                <small>{lv < u.max ? <>Next: {u.desc(lv + 1)}</> : u.desc(lv)}</small>
                {lv < u.max ? <button className="btn btn-secondary" onClick={() => act(buyUpgrade(save, u.id), `${u.name} ${lv + 1}`)}>{fmt(u.cost(lv))} coins</button> : <span className="tw-tag">Maxed</span>}
              </div>
            );
          })}
        </div>
        <p className="tw-muted tw-small">Upgrades stay with you through rebirths.</p>
      </Panel>
      <Panel title="Rebirth" actions={<span className="tw-mono">{save.rebirths} rebirth{save.rebirths === 1 ? "" : "s"} · +{save.rebirths * REBIRTH_BONUS}% coins and XP</span>}>
        <p>Retire to the lighthouse at level {REBIRTH_LEVEL} or higher. Your level, coins, skills{leg(save, "harbourmaster") ? "" : ", boat"} and location reset. Rods, pets, gear, the Fishdex, the aquarium and upgrades stay. Each rebirth adds +{REBIRTH_BONUS}% coins and XP for good and pays Pearls for the Legacy tree.</p>
        <div className="tw-row">
          {!confirmReb ? (
            <button className="btn btn-primary" disabled={!can} onClick={() => setConfirmReb(true)}>{can ? `Rebirth for ${pearlsForRebirth(save)} Pearls` : `Reach level ${REBIRTH_LEVEL}`}</button>
          ) : (
            <>
              <button className="btn btn-danger" onClick={() => { const r = rebirth(save); setConfirmReb(false); act(r, r.ok ? `Reborn. +${r.pearls} Pearls` : undefined, "level"); }}>Yes, start again</button>
              <button className="btn btn-quiet" onClick={() => setConfirmReb(false)}>Cancel</button>
            </>
          )}
        </div>
      </Panel>
      <Panel title="Legacy tree" actions={<span className="tw-pearl">{save.pearls} Pearls</span>}>
        <div className="tw-grid tw-grid-wide">
          {LEGACY.map((p) => {
            const lv = leg(save, p.id);
            const locked = !!p.needs && leg(save, p.needs) < 1;
            return (
              <div key={p.id} className="tw-perk" data-locked={locked || undefined}>
                <div className="tw-row tw-between"><b>{p.name}</b><span className="tw-mono tw-muted">{lv}/{p.max}</span></div>
                <small>{p.desc(lv || 1)}</small>
                {p.needs && <small className="tw-muted">Needs {LEGACY.find((x) => x.id === p.needs)?.name}</small>}
                {lv < p.max ? <button className="btn btn-secondary" disabled={locked} onClick={() => act(buyLegacy(save, p.id), `${p.name} ${lv + 1}`, "level")}>{p.cost(lv)} Pearl{p.cost(lv) === 1 ? "" : "s"}</button> : <span className="tw-tag">Maxed</span>}
              </div>
            );
          })}
        </div>
        {!save.rebirths && <p className="tw-muted tw-small">Pearls come from rebirths. Nothing here resets, ever.</p>}
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Journal

export function Journal() {
  const { save } = useTw();
  const st = save.stats;
  const rows: Array<[string, string]> = [
    ["Casts", fmt(st.casts)], ["Fish caught", fmt(st.catches)], ["Perfect catches", fmt(st.perfect)], ["Lines snapped", fmt(st.snapped)], ["Got away", fmt(st.escaped + st.missed)],
    ["Treasure found", fmt(st.treasure)], ["Heaviest fish", kg(st.heaviest)], ["Coins earned", fmt(st.coinsEarned)], ["Tournament wins", fmt(st.tourneyWins)], ["Eggs hatched", fmt(st.hatched ?? 0)], ["Altar rolls", fmt(st.enchantRolls ?? 0)], ["Huge pets", fmt(st.huges ?? 0)], ["Modified fish", fmt(st.mods ?? 0)], ["Auto-fished", fmt(st.autoCatches ?? 0)], ["Pet traits rolled", fmt(st.traitRolls ?? 0)], ["Rebirths", fmt(save.rebirths)], ["Places visited", `${save.visited.length}/${BIOMES.length}`],
  ];
  return (
    <div className="tw-stack">
      <Panel title="Records"><dl className="tw-kv">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></Panel>
      <Panel title={`Bottle notes ${save.archive.notes.length}/${ARCHIVE_NOTES.length}`}>
        <div className="tw-notes">
          <p className="tw-muted tw-small">{save.archive.unlocked ? (save.archive.notes.length >= ARCHIVE_NOTES.length ? "Every page is found. The Archivist will bite in the Sunken Archive." : "The way to the Sunken Archive is open. Find the remaining notes to wake its keeper.") : `Notes wash up in deep water, the isles and the Archive. ${ARCHIVE_UNLOCK_NOTES} of them open the way down.`}</p>
          {ARCHIVE_NOTES.map((n) => {
            const got = save.archive.notes.includes(n.id) ? noteById(n.id) : undefined;
            return <div key={n.id} className="tw-note" data-on={!!got || undefined}><b>{got ? got.title : "Unfound note"}</b><small>{got ? got.text : "Still out there, somewhere in the deep."}</small></div>;
          })}
        </div>
      </Panel>
      <Panel title={`Achievements ${save.feats.length}/${FEATS.length}`}>
        <div className="tw-grid tw-grid-wide">
          {FEATS.map((f) => <div key={f.id} className="tw-feat" data-on={save.feats.includes(f.id) || undefined}><b>{f.name}</b><small>{f.desc}</small><small className="tw-muted">{fmt(f.reward)} coins</small></div>)}
        </div>
      </Panel>
      <Panel title="Logbook"><ol className="tw-log">{[...save.log].reverse().map((l, i) => <li key={i}>{l}</li>)}</ol></Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Settings

export function SettingsScreen({ onExport, onSave }: { onExport: () => void; onSave: () => void }) {
  const { save, commit } = useTw();
  const s = save.settings;
  return (
    <div className="tw-stack">
      <Panel title="Settings">
        <label className="tw-check"><input type="checkbox" checked={s.sfx} onChange={(e) => { s.sfx = e.target.checked; commit(); }} /> Sound effects</label>
        <label className="tw-check"><input type="checkbox" checked={s.autoJunk} onChange={(e) => { s.autoJunk = e.target.checked; commit(); }} /> Sell junk automatically</label>
        <label className="tw-field">Auto sell fish
          <select value={s.autoSell} onChange={(e) => { s.autoSell = Number(e.target.value); commit(); }}>
            <option value={0}>Off</option>
            <option value={1}>Common</option>
            <option value={2}>Uncommon and below</option>
            <option value={3}>Rare and below</option>
            <option value={4}>Epic and below</option>
            <option value={5}>Legendary and below</option>
            <option value={6}>Everything</option>
          </select>
        </label>
        <label className="tw-field">Reeling
          <select value={s.reelMode} onChange={(e) => { s.reelMode = e.target.value as "hold" | "tap"; commit(); }}>
            <option value="hold">Hold to reel</option>
            <option value="tap">Tap to reel (easier on phones)</option>
          </select>
        </label>
        <label className="tw-field">Reel assist: {s.assist < 0.9 ? "Harder" : s.assist > 1.1 ? "Easier" : "Normal"}
          <input type="range" min={0.6} max={1.4} step={0.1} value={s.assist} onChange={(e) => { s.assist = Number(e.target.value); commit(); }} />
        </label>
      </Panel>
      <Panel title="Your save">
        <p>Slot {save.slot} saves in this browser automatically after every catch and purchase. Export a file to back it up or move it to another device; load it from the save-slot screen.</p>
        <div className="tw-row">
          <button className="btn btn-secondary" onClick={onSave}>Save now</button>
          <button className="btn btn-primary" onClick={onExport}>Export save file</button>
        </div>
      </Panel>
    </div>
  );
}

export { xpForLevel, junkById };

// ---------------------------------------------------------------------------
// Kitchen (5.0)

export function Kitchen() {
  const { save } = useTw();
  const act = useAct();
  const timers = buffTimers(save);
  return (
    <div className="tw-stack tw-kitchen">
      <Panel title="Active buffs">
        {timers.length ? (
          <ul className="tw-buffs">
            {timers.map((b) => <li key={b.id}><b>{b.label}</b> <span>+{b.pct}{["xp", "coins", "bite", "treasure"].includes(b.effect) ? "%" : ""} {b.effect}</span> <small className="tw-muted">{minutesLabel(b.minutesLeft)} left</small></li>)}
          </ul>
        ) : <p className="tw-muted">No meal in effect. Cook something and eat it before a long session.</p>}
      </Panel>
      <Panel title={`Recipes · bucket ${save.bucket.length}/${save.bucketCap}`}>
        <div className="tw-grid tw-grid-wide">
          {RECIPES.map((r) => {
            const have = save.pantry[r.id] ?? 0;
            const ok = canMake(save, r.need);
            return (
              <div key={r.id} className="tw-shopitem tw-recipe">
                <b>{r.name}</b>
                <small>{r.need.label}</small>
                <small>{r.note}</small>
                <small className="tw-muted">In pantry: {have}</small>
                <div className="tw-row">
                  <button className="btn btn-primary" disabled={!ok} onClick={() => act(cook(save, r.id), `Cooked ${r.name}.`)}>Cook</button>
                  <button className="btn btn-secondary" disabled={have < 1} onClick={() => act(eat(save, r.id), `${r.name}: buff started.`)}>Eat</button>
                </div>
              </div>
            );
          })}
        </div>
      </Panel>
      <Panel title="Craft bait">
        <p className="tw-muted tw-small">Junk is sold on the spot, so spare fish become bait instead. The cheapest matching fish in your bucket are used first.</p>
        <div className="tw-grid tw-grid-wide">
          {BAIT_CRAFTS.map((c) => (
            <div key={c.id} className="tw-shopitem">
              <b>{c.name}</b>
              <small>{c.need.label} makes {c.qty} {BAIT.find((b) => b.id === c.bait)?.name}</small>
              <small className="tw-muted">You have {save.bait[c.bait] ?? 0}</small>
              <button className="btn btn-secondary" disabled={!canMake(save, c.need)} onClick={() => act(craftBait(save, c.id), `Crafted ${c.qty} ${BAIT.find((b) => b.id === c.bait)?.name}.`)}>Craft</button>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Collections, trophy room and titles (5.0)

function Plaque({ c }: { c: TwSave["trophies"][number] }) {
  const sp = speciesById(c.species);
  if (!sp) return null;
  return (
    <ArtCanvas
      w={150}
      h={96}
      deps={[c.uid, c.species]}
      label={`${sp.name}, ${kg(c.weight)}`}
      draw={(ctx, w, h) => {
        ctx.fillStyle = PAPER;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.rect(3, 3, w - 6, h - 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        for (const [x, y] of [[9, 9], [w - 9, 9], [9, h - 9], [w - 9, h - 9]]) {
          ctx.beginPath();
          ctx.arc(x, y, 2, 0, Math.PI * 2);
          ctx.fill();
        }
        drawSpecies(ctx, sp, w / 2, h / 2 - 4, w * 0.55);
        ctx.fillStyle = RARITY_COLOR[sp.rarity];
        ctx.fillRect(w / 2 - 22, h - 15, 44, 3);
      }}
    />
  );
}

export function Collections() {
  const { save, commit } = useTw();
  const act = useAct();
  const [pick, setPick] = useState(false);
  const cands = useMemo(() => trophyCandidates(save).sort((a, b) => b.weight - a.weight), [save, save.bucket.length, save.aquarium.length, save.trophies.length, pick]); // eslint-disable-line react-hooks/exhaustive-deps
  const titles = earnedTitles(save);
  return (
    <div className="tw-stack">
      <Panel title="Fishdex rewards">
        <div className="tw-grid tw-grid-wide">
          {BIOMES.map((b) => {
            const d = biomeDex(save, b.id);
            return (
              <div key={b.id} className="tw-shopitem tw-collect">
                <b>{b.name}</b>
                <small className="tw-muted">{d.found}/{d.total} species found</small>
                {milestones(save, b.id).map((m) => (
                  <div key={m.id} className="tw-row tw-milestone" data-done={m.done || undefined}>
                    <span><b>{m.pct}%</b> <small>{fmt(m.reward.coins)} coins, {m.reward.glass} glass{m.reward.title ? `, title ${titleName(m.reward.title)}` : ""}{m.reward.color ? ", rod colour" : ""}</small></span>
                    {m.claimed ? <small className="tw-muted">Claimed</small> : <button className="btn btn-secondary" disabled={!m.done} onClick={() => act(claimCollection(save, m.id), `Claimed ${m.pct}% reward for ${b.name}.`)}>{m.done ? "Claim" : `${m.have}/${m.need}`}</button>}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </Panel>
      <Panel title={`Trophy room ${save.trophies.length}/${TROPHY_MAX}`} actions={<button className="btn btn-secondary" onClick={() => setPick((x) => !x)}>{pick ? "Close" : "Mount a fish"}</button>}>
        {save.trophies.length === 0 && <p className="tw-muted">Mount record catches here. Pick from your bucket, aquarium, or the best weight in your Fishdex.</p>}
        <div className="tw-grid">
          {save.trophies.map((c) => (
            <div key={c.uid} className="tw-item tw-trophy">
              <Plaque c={c} />
              <b>{speciesById(c.species)?.name}</b>
              <small>{kg(c.weight)}</small>
              <button className="btn btn-quiet" onClick={() => { removeTrophy(save, c.uid); commit(); }}>Remove</button>
            </div>
          ))}
        </div>
        {pick && (
          <div className="tw-trophy-pick">
            <h3 className="tw-sub">Pick a fish to mount</h3>
            <div className="tw-grid">
              {cands.slice(0, 60).map((c) => {
                const sp = speciesById(c.species);
                if (!sp) return null;
                return (
                  <button key={c.uid} className="tw-item" style={{ ["--r" as string]: RARITY_COLOR[sp.rarity] }} onClick={() => act(mountTrophy(save, c.uid), `${sp.name} mounted.`)}>
                    <FishIcon sp={sp} size={64} mods={catchMods(c)} />
                    <b>{sp.name}</b>
                    <small>{kg(c.weight)}{c.uid.startsWith("dex:") ? " · Fishdex best" : ""}</small>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Panel>
      <Panel title="Angler titles">
        {titles.length === 0 && <p className="tw-muted">No titles yet. Win a festival, complete a Fishdex water, or land the Archive legendary.</p>}
        <div className="tw-row">
          <button className="btn btn-secondary" aria-pressed={save.title === null} onClick={() => { equipTitle(save, null); commit(); }}>No title</button>
          {titles.map((id) => <button key={id} className="btn btn-secondary" aria-pressed={save.title === id} onClick={() => act(equipTitle(save, id), `Title: ${titleName(id) || id}.`)}>{titleName(id) || id}</button>)}
        </div>
      </Panel>
    </div>
  );
}
