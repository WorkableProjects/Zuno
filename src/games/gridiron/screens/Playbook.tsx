import { bookFor } from "../nfl/books";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Copy, Download, Pencil, Plus, Star, Trash2, Upload, UserRound } from "lucide-react";
import { CLOCK_CATALOG, coverName, DEF_CATALOG, FORMATIONS, OFF_CATALOG, PERSONNELS, PERSONNEL_LABEL, TRICK_CATALOG, type DefPlayDef, type OffPlayDef } from "../gmPlayCatalog";
import {
  MAX_CUSTOM_PLAYS, SPECIAL_CATALOG, customPlaysOf, customToDefDef, customToOffDef, customToSpecialDef, type SpecialPlayDef, deleteCustomPlay, draftFromBuiltIn, draftFromCustom, duplicateCustomPlay, exportCustomPlaysJson, mergePlays, readPlayFiles, newPlayOf, setCustomPlayEnabled,
  type CustomPlay, type CustomPlayDraft, type PlayUnit,
} from "../gmCustomPlays";
import { PlayArt } from "../plays/PlayArt";
import { SpecialArt } from "../plays/SpecialArt";
import { USE_NAME, USES, specialText } from "../sim/plan/special";
import { NewPlay } from "../plays/NewPlay";
import { PlayEditor } from "../plays/PlayEditor";
import { STANDARD_PLAN, TAG_LABEL, defPlanOf, isOff, planOf, sectionsFor, tabsFor, type ViewTab } from "../plays/pickList";
import type { Career } from "../gmTypes";
import { gmUi } from "../gmUiSfx";
import { DirtyCtx, useGm } from "./ui";
import { extraPlays, savePlays, useShop } from "../gmShop";
import { ImportPlays, ManagePlays } from "./PlayTransfer";
import "../plays/picker.css";
import "../plays/editor.css";
import "./playbook.css";

type Def = OffPlayDef | DefPlayDef | SpecialPlayDef;
const isSpecial = (d: Def): d is SpecialPlayDef => "use" in d;
type Source = "all" | "club" | "builtin" | "custom" | "fav";
type SortKey = "name" | "category" | "fav";
/** The same ways of sorting the book as the game day picker. The Player view needs a lineup, so it stays there. */
const viewsFor = (unit: PlayUnit) => tabsFor(unit === "special" ? "offense" : unit).filter(([t]) => !["suggested", "mine", "starred", "recent", "player"].includes(t)) as Array<[ViewTab, string]>;
type CareerX = Career & { customPlays?: CustomPlay[] };

const favKey = (slot: number) => `gridiron.playbook.favorites.${slot}`;
function readFavs(slot: number): string[] {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(favKey(slot)) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}
function writeFavs(slot: number, ids: string[]) {
  try {
    window.localStorage.setItem(favKey(slot), JSON.stringify(ids));
  } catch {
    /* favorites are a per-device convenience; failing to store them is not fatal */
  }
}
function download(name: string, text: string): boolean {
  try {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return true;
  } catch {
    return false;
  }
}

function LibraryCard({ def }: { def: Def }) {
  if (isSpecial(def)) return (
    <div className={`gp-lib-card is-${def.plan.fake ? "run" : def.use === "puntret" || def.use === "kickret" ? "pass" : "def"}`}>
      <div className="gp-lib-art"><SpecialArt plan={def.plan} aspect={1.9} label /></div>
      <div className="gp-lib-text"><h3><span className="gp-tag">{def.plan.fake ? "Fake" : USE_NAME[def.use]}</span>{def.name}</h3><p className="gp-card-form">{specialText(def.plan)}{def.origin === "custom" ? " Your play." : ""}</p><p>{def.tagline}</p></div>
    </div>
  );
  const off = isOff(def);
  const run = off && def.call.type === "run";
  const tag = off ? (run ? "Run" : "Pass") : def.call.call;
  const tags = def.tags.filter((t) => t !== "neutral").map((t) => TAG_LABEL[t].toLowerCase());
  return (
    <div className={`gp-lib-card is-${off ? (run ? "run" : "pass") : def.call.call === "Blitz" ? "run" : "def"}`}>
      <div className="gp-lib-art">{off ? <PlayArt plan={planOf(def)} aspect={1.9} label /> : <PlayArt plan={STANDARD_PLAN} def={defPlanOf(def as DefPlayDef)} aspect={1.9} label />}</div>
      <div className="gp-lib-text">
        <h3><span className="gp-tag">{tag}</span>{def.name}</h3>
        <p className="gp-card-form">{off ? `${def.call.formation}, ${def.call.personnel}` : `${(def as DefPlayDef).call.pkg}, ${coverName((def as DefPlayDef).call)}`}{def.origin === "custom" ? ", your play" : ""}</p>
        <p>{def.tagline}</p>
        {off && def.trick ? <p className="gp-card-form">{def.trick.setup}</p> : tags.length > 0 && <p className="gp-card-form">Fits {tags.join(", ")}</p>}
      </div>
    </div>
  );
}

export function Playbook({ home = false }: { /** On the front page: these are the plays on his profile, and there is no save. */ home?: boolean } = {}) {
  const { c, update } = useGm();
  const cx = c as CareerX;
  const setDirty = useContext(DirtyCtx);
  const customs = useMemo(() => customPlaysOf(cx), [cx.customPlays]); // eslint-disable-line react-hooks/exhaustive-deps
  const shop = useShop(), profile = useMemo(() => (home ? [] : extraPlays(customs)), [home, customs, shop]); // eslint-disable-line react-hooks/exhaustive-deps
  const [unit, setUnit] = useState<PlayUnit>("offense");
  const [making, setMaking] = useState(false);
  const [source, setSource] = useState<Source>("all");
  const mine = cx.teams[cx.userTeam], ownBook = bookFor(mine), club = ownBook ? { name: mine.name, ids: ownBook } : null;
  const [q, setQ] = useState("");
  const [view, setView] = useState<ViewTab>("type");
  const [group, setGroup] = useState("all");
  const [formation, setFormation] = useState("all");
  const [personnel, setPersonnel] = useState("all");
  const [sort, setSort] = useState<SortKey>("category");
  const [favs, setFavs] = useState<string[]>(() => readFavs(c.slot));
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ id?: string; draft: CustomPlayDraft; key: number } | null>(null);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const headRef = useRef<HTMLHeadingElement>(null);
  /** Exporting and importing many plays has its own page. */
  const [moving, setMoving] = useState<"in" | "out" | null>(null);

  useEffect(() => { if (msg?.bad) gmUi("blocked"); }, [msg]);
  const commit = (plays: CustomPlay[], text: string) => {
    cx.customPlays = plays;
    gmUi(text.startsWith("Deleted") ? "release" : "playSaved");
    update();
    setMsg({ text });
  };

  const items = useMemo(() => {
    const asDef = (p: CustomPlay) => (p.unit === "offense" ? customToOffDef(p) : p.unit === "defense" ? customToDefDef(p) : customToSpecialDef(p)) as Def;
    const all: Array<{ def: Def; custom?: CustomPlay; shop?: CustomPlay }> = [
      ...customs.filter((p) => p.unit === unit).map((p) => ({ def: asDef(p), custom: p })),
      ...profile.filter((p) => p.unit === unit).map((p) => ({ def: asDef(p), shop: p })),
      ...(unit === "special" ? SPECIAL_CATALOG : unit === "offense" ? [...OFF_CATALOG, ...TRICK_CATALOG, ...CLOCK_CATALOG] : DEF_CATALOG).map((def) => ({ def: def as Def })),
    ];
    const needle = q.trim().toLowerCase();
    const out = all.filter(({ def, custom, shop: his }) => {
      if (source === "club" && (custom || !(unit === "offense" ? club?.ids.off : club?.ids.def)?.includes(def.id))) return false;
      if (source === "builtin" && (custom || his)) return false;
      if (source === "custom" && !custom && !his) return false;
      if (source === "fav" && !favs.includes(def.id)) return false;
      if (isSpecial(def)) return !needle || `${def.name} ${def.tagline} ${USE_NAME[def.use]} ${specialText(def.plan)}`.toLowerCase().includes(needle);
      if (isOff(def)) {
        if (formation !== "all" && def.call.formation !== formation) return false;
        if (personnel !== "all" && def.call.personnel !== personnel) return false;
      }
      return !needle || `${def.name} ${def.tagline} ${def.group}`.toLowerCase().includes(needle);
    });
    const fav = (d: Def) => (favs.includes(d.id) ? 0 : 1);
    if (sort === "name") return out.sort((a, b) => a.def.name.localeCompare(b.def.name));
    if (sort === "fav") return out.sort((a, b) => fav(a.def) - fav(b.def) || a.def.name.localeCompare(b.def.name));
    return out;
  }, [unit, source, q, formation, personnel, sort, customs, profile, favs]);

  // Headings come from the same function as the picker's tabs.
  const sections = useMemo(() => {
    const byDef = new Map(items.map((x) => [x.def, x]));
    if (unit === "special") return USES.map((u) => ({ name: USE_NAME[u], list: items.filter((x) => isSpecial(x.def) && x.def.use === u) })).filter((s) => s.list.length);
    return sectionsFor(view, items.map((x) => x.def as OffPlayDef | DefPlayDef), [], []).map((s) => ({ name: s.name, list: s.plays.map((d) => byDef.get(d)!) }));
  }, [items, view, unit]);
  const groups = sections.map((s) => s.name);
  const shown = group === "all" ? sections : sections.filter((s) => s.name === group);
  const count = group === "all" && view !== "trick" ? items.length : shown[0]?.list.length ?? 0;
  const customCount = customs.filter((p) => p.unit === unit).length;
  const filtersOn = source !== "all" || q !== "" || group !== "all" || formation !== "all" || personnel !== "all";
  const full = customs.length >= MAX_CUSTOM_PLAYS;

  const clearFilters = () => { setSource("all"); setQ(""); setGroup("all"); setFormation("all"); setPersonnel("all"); };
  const switchUnit = (u: PlayUnit) => { setUnit(u); setView("type"); setGroup("all"); setFormation("all"); setPersonnel("all"); setConfirmDel(null); };
  const toggleFav = (id: string) => {
    const next = favs.includes(id) ? favs.filter((x) => x !== id) : [...favs, id];
    setFavs(next);
    writeFavs(c.slot, next);
  };
  const open = (draft: CustomPlayDraft | null, id?: string) => {
    if (!draft) return;
    setConfirmDel(null);
    setMsg(null);
    setEditor({ id, draft, key: Date.now() });
  };
  const duplicate = (p: CustomPlay) => {
    const r = duplicateCustomPlay(customs, p.id);
    if (r.ok) commit(r.plays, `Duplicated as ${r.play.name}.`);
    else setMsg({ text: Object.values(r.errors)[0] ?? "Couldn't duplicate that play.", bad: true });
  };
  const remove = (p: CustomPlay) => {
    commit(deleteCustomPlay(customs, p.id), `Deleted ${p.name}.`);
    setConfirmDel(null);
    headRef.current?.focus();
  };
  const exportThem = (list: CustomPlay[], file: string) => {
    if (!list.length) return;
    setMsg(download(file, exportCustomPlaysJson(list)) ? { text: `Exported ${list.length} play${list.length === 1 ? "" : "s"}.` } : { text: "Couldn't create the export file.", bad: true });
  };

  if (moving === "in") return <ImportPlays plays={customs} onClose={() => setMoving(null)} onDone={(plays, text) => { setMoving(null); setSource("custom"); commit(plays, text); }} />;
  if (moving === "out" && customs.length) return <><ManagePlays plays={customs} onClose={() => setMoving(null)} onExport={exportThem} onChange={commit} />{msg && <p className={`gp-lib-msg${msg.bad ? " is-bad" : ""}`} role={msg.bad ? "alert" : "status"}>{msg.text}</p>}</>;
  if (making && !editor) return <NewPlay onCancel={() => setMaking(false)} onPick={(u, t) => open(newPlayOf(u, t, customs))} />;
  if (editor)
    return (
      <PlayEditor
        key={editor.key} draft={editor.draft} editingId={editor.id} customs={customs} career={c} onDirty={setDirty} onCancel={() => setEditor(null)}
        onSave={(plays, play) => {
          setEditor(null);
          setMaking(false);
          setUnit(play.unit);
          setSource("custom");
          commit(plays, editor.id ? `Saved ${play.name}.` : `Created ${play.name}. It is ready for game day.`);
        }}
      />
    );

  return (
    <div className="gp gp-lib">
      <header className="gp-lib-head">
        <div>
          <h2 ref={headRef} tabIndex={-1}>{home ? "Your plays" : "Playbook library"}</h2>
          <p>{home ? "Plays made here are in every franchise and every Road to Glory, old and new." : "Copy a play and change it, or start fresh: move anyone, draw your own routes, pass the ball around, and test it before Sunday."}{!home && profile.length > 0 ? ` ${profile.length === 1 ? "One play comes" : `${profile.length} plays come`} from your profile: change them on the Gridiron GM front page.` : ""}</p>
        </div>
        <div className="gp-lib-actions">
          <button type="button" className="gp-go" onClick={() => { setMsg(null); setMaking(true); }} disabled={full} title={full ? `You have ${MAX_CUSTOM_PLAYS} plays. Delete one first.` : undefined}><Plus size={17} aria-hidden="true" /> New play</button>
          {!home && customs.length > 0 && <button type="button" className="gp-tool" onClick={() => { const r = mergePlays(shop.plays, readPlayFiles([{ name: "", text: exportCustomPlaysJson(customs) }], shop.plays).plays.filter((x) => x.state !== "same").map((item) => ({ item, replace: true }))); savePlays(r.plays); setMsg({ text: r.added + r.replaced ? "Your plays are on your profile now: every other save can use them." : "Your profile has the newest of all of them." }); }}><UserRound size={17} aria-hidden="true" />Use in every save</button>}
          <button type="button" className="gp-tool" onClick={() => { setMsg(null); setMoving("in"); }}><Upload size={17} aria-hidden="true" />Import</button>
          <button type="button" className="gp-tool" onClick={() => { setMsg(null); setMoving("out"); }} disabled={!customs.length} title={customs.length ? "Share, switch or delete many plays at once" : "Create a play first"}><Download size={17} aria-hidden="true" />Export</button>
        </div>
      </header>
      <div className="gp-lib-bar">
        <fieldset aria-label="Side of the ball">{(["offense", "defense", "special"] as const).map((u) => <button key={u} type="button" className="gp-chip" aria-pressed={unit === u} onClick={() => switchUnit(u)}>{u === "offense" ? "Offense" : u === "defense" ? "Defense" : "Special teams"}</button>)}</fieldset>
        <fieldset aria-label="Whose plays">{([["all", "All"], ...(club && unit !== "special" ? [["club", club.name] as const] : []), ["builtin", "Built-in"], ["custom", `Yours, ${customCount}`], ["fav", "Favorites"]] as const).map(([s, l]) => <button key={s} type="button" className="gp-chip" aria-pressed={source === s} onClick={() => setSource(s)}>{l}</button>)}</fieldset>
        <label>Search<input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or idea" /></label>
        {unit !== "special" && <label>View by<select value={view} onChange={(e) => { setView(e.target.value as ViewTab); setGroup("all"); }}>{viewsFor(unit).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
        <label>{unit === "special" ? "Kind" : "Category"}<select value={group} onChange={(e) => { setGroup(e.target.value); }}><option value="all">{unit === "special" ? "All kinds" : "All categories"}</option>{groups.map((g) => <option key={g} value={g}>{g}</option>)}</select></label>
        {unit === "offense" && (
          <>
            <label>Formation<select value={formation} onChange={(e) => setFormation(e.target.value)}><option value="all">All formations</option>{FORMATIONS.map((f) => <option key={f}>{f}</option>)}</select></label>
            <label>Personnel<select value={personnel} onChange={(e) => setPersonnel(e.target.value)}><option value="all">All personnel</option>{PERSONNELS.map((p) => <option key={p} value={p}>{PERSONNEL_LABEL[p]}</option>)}</select></label>
          </>
        )}
        <label>Sort<select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}><option value="category">Playbook order</option><option value="name">Name</option><option value="fav">Favorites first</option></select></label>
      </div>
      {msg && <p className={`gp-lib-msg${msg.bad ? " is-bad" : ""}`} role={msg.bad ? "alert" : "status"}>{msg.text}</p>}
      <p className="gp-lib-count" aria-live="polite">{count} play{count === 1 ? "" : "s"}{filtersOn && <> <button type="button" className="gp-link" onClick={clearFilters}>Clear filters</button></>}</p>
      {count === 0 && <p className="gp-empty">{source === "custom" && customCount === 0 ? `You have no ${unit === "special" ? "special teams" : unit} plays of your own yet.` : source === "fav" && !favs.length ? "No favorites yet. Star a play to keep it here." : "No plays match these filters."}</p>}
      {shown.map((section) => (
      <section key={section.name} className="gp-lib-section" aria-label={section.name}>
      <h3>{section.name} <span>{section.list.length}</span></h3>
      <ul className="gp-lib-grid">
        {section.list.map(({ def, custom, shop: his }) => {
          const fav = favs.includes(def.id);
          return (
            <li key={def.id}>
              <LibraryCard def={def} />
              <div className="gp-lib-row">
                {custom
                  ? <button type="button" className="gp-tool" onClick={() => open(draftFromCustom(custom), custom.id)} aria-label={`Edit ${def.name}`}><Pencil size={16} aria-hidden="true" />Edit</button>
                  : <button type="button" className="gp-tool" disabled={full} onClick={() => open(his ? draftFromCustom(his) : draftFromBuiltIn(def.id, customs))} aria-label={`Copy to custom: ${def.name}`}><Copy size={16} aria-hidden="true" />Copy and edit</button>}
                {custom && (
                  <>
                    <button type="button" className="gp-icon" onClick={() => duplicate(custom)} aria-label={`Duplicate ${def.name}`} title="Duplicate"><Copy size={17} aria-hidden="true" /></button>
                    <button type="button" className="gp-icon" onClick={() => exportThem([custom], `${custom.id}.json`)} aria-label={`Export ${def.name}`} title="Export"><Download size={17} aria-hidden="true" /></button>
                    <button type="button" className="gp-icon" onClick={() => setConfirmDel(def.id)} aria-label={`Delete ${def.name}`} title="Delete"><Trash2 size={17} aria-hidden="true" /></button>
                  </>
                )}
                <button type="button" className="gp-icon is-end" aria-pressed={fav} aria-label={`${fav ? "Remove" : "Add"} ${def.name} ${fav ? "from" : "to"} favorites`} onClick={() => toggleFav(def.id)}><Star size={17} aria-hidden="true" fill={fav ? "currentColor" : "none"} /></button>
              </div>
              {custom && (
                <label className="gp-check"><input type="checkbox" checked={custom.enabled} onChange={(e) => commit(setCustomPlayEnabled(customs, custom.id, e.target.checked), `${custom.name} ${e.target.checked ? "is on your game day list" : "is off your game day list"}.`)} />Available in live games</label>
              )}
              {confirmDel === def.id && custom && (
                <div className="gp-lib-ask" role="alertdialog" aria-label={`Delete ${def.name}`}>
                  <p>Delete {custom.name}? You can't undo this. Games already played keep their results.</p>
                  <button type="button" autoFocus className="gp-tool" onClick={() => setConfirmDel(null)}>Keep it</button>
                  <button type="button" className="gp-tool" onClick={() => remove(custom)}>Delete play</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      </section>
      ))}
    </div>
  );
}
