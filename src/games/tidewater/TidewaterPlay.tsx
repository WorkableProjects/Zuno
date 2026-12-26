import { syncTrophies } from "../../lib/achievements";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpCircle, ArrowLeft, Anchor, BookOpen, ChefHat, Award, Download, Fish, Gem, Map as MapIcon, PawPrint, Save, Settings, Shirt, ShoppingBag, Sparkles, Store, Trophy, Upload, Waves, Wrench, Trash2 } from "lucide-react";
import type { TidewaterFile } from "../../game-files/schema/tidewater";
import { gameFontStyle } from "../gameFont";
import { xpForLevel, MAX_LEVEL, titleName } from "./twData";
import { biomeById, newSave, type TwSave } from "./twEngine";
import { deleteSave, download, exportFileName, exportText, importText, listSlots, loadSave, migrateSave, writeSave, SLOTS, type SlotInfo } from "./twSave";
import { Aquarium, Board, Collections, Ctx, Dock, Fishdex, Kitchen, Gear, Journal, MapScreen, Market, Pets, Rods, SettingsScreen, Shop, Skills, Upgrades, type TwCtx } from "./twScreens";
import { fmt } from "./twUi";
import { TidewaterVista } from "./TidewaterVista";
import { SPECIES } from "./twData";
import "./tidewater.css";

interface Props {
  file: TidewaterFile;
  onExit: () => void;
}

/** Navigation in four plain categories, densest first. */
const NAV: Array<[string, Array<[string, string, typeof Fish]>]> = [
  ["Water", [["dock", "Fish", Waves], ["map", "Map", MapIcon], ["board", "Bounties", Trophy]]],
  ["Catch", [["market", "Market", Store], ["aquarium", "Aquarium", Fish], ["dex", "Fishdex", BookOpen]]],
  ["Gear & pets", [["rods", "Rods & altar", Wrench], ["pets", "Pets", PawPrint], ["gear", "Gear", Shirt], ["shop", "Shop", ShoppingBag]]],
  ["Progress", [["skills", "Skills", Sparkles], ["upgrades", "Upgrades", ArrowUpCircle], ["kitchen", "Kitchen", ChefHat], ["collections", "Collections", Award], ["journal", "Journal", Anchor]]],
];

type SaveStatus = { kind: "saved" | "unsaved" | "saving" | "error"; error?: string };

export function TidewaterPlay({ file, onExit }: Props) {
  const [save, setSave] = useState<TwSave | null>(null);
  const [screen, setScreen] = useState("dock");
  const [, setTick] = useState(0);
  const [toast, setToast] = useState("");
  const [status, setStatus] = useState<SaveStatus>({ kind: "saved" });
  const [importNote, setImportNote] = useState<{ save: TwSave; warnings: string[] } | null>(null);
  const timer = useRef<number | null>(null);
  const toastId = useRef(0);
  const saveRef = useRef<TwSave | null>(null);
  saveRef.current = save;

  // A file opened from the importer that already holds a save goes straight to the slot picker with it.
  useEffect(() => {
    if (file.content.save) {
      const m = migrateSave(file.content.save);
      if (m.ok) setImportNote({ save: m.save, warnings: m.notes });
    }
  }, [file]);

  const flash = (m?: string) => {
    if (!m) return;
    setToast(m);
    const id = ++toastId.current;
    window.setTimeout(() => toastId.current === id && setToast(""), 3200);
  };

  const persist = useCallback(async () => {
    const s = saveRef.current;
    if (!s) return;
    setStatus({ kind: "saving" });
    const r = await writeSave(s);
    setStatus(r.ok ? { kind: "saved" } : { kind: "error", error: r.error });
  }, []);

  const commit = useCallback((msg?: string) => {
    setTick((x) => x + 1);
    setStatus((st) => (st.kind === "error" ? st : { kind: "unsaved" }));
    flash(msg);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void persist(), 600);
  }, [persist]);

  // Feats this save already had when Zuno began keeping them join the shelf without a parade.
  useEffect(() => { if (save) syncTrophies(save.feats.map((f) => `tide-${f}`)); }, [!save]); // eslint-disable-line react-hooks/exhaustive-deps

  // Save on the way out.
  useEffect(() => {
    const before = () => {
      if (saveRef.current) void writeSave(saveRef.current);
    };
    window.addEventListener("beforeunload", before);
    return () => {
      window.removeEventListener("beforeunload", before);
      if (timer.current) window.clearTimeout(timer.current);
      before();
    };
  }, []);

  const doExport = () => {
    if (!save) return;
    download(exportFileName(save), exportText(save));
    flash("Save file downloaded.");
  };

  if (!save) return <Slots onExit={onExit} pending={importNote} clearPending={() => setImportNote(null)} onPlay={(s) => { setSave(s); setScreen("dock"); void writeSave(s); }} />;

  const ctx: TwCtx = { save, commit, go: setScreen };
  const need = xpForLevel(save.level);
  return (
    <Ctx.Provider value={ctx}>
      <div className="tw-root" style={gameFontStyle("tidewater")}>
        <header className="tw-top">
          <button className="btn btn-quiet" onClick={async () => { await persist(); setSave(null); }} aria-label="Back to save slots"><ArrowLeft size={16} /> Slots</button>
          <div className="tw-brand">Tidewater{save.title && titleName(save.title) && <small className="tw-titlechip">{save.name}, {titleName(save.title)}</small>}</div>
          <div className="tw-hudline">
            <span className="tw-lvl" title={`${fmt(save.xp)} / ${fmt(need)} XP`}>Lv {save.level}<progress max={need} value={save.level >= MAX_LEVEL ? need : save.xp} aria-label="XP" /></span>
            <span className="tw-coins"><Tween value={save.coins} /></span>
            <span className="tw-glass"><Gem size={13} /> <Tween value={save.glass} /></span>
            <span className="tw-place-chip">{biomeById(save.biome).name}</span>
          </div>
          <span className={`tw-savestat is-${status.kind}`} role="status">{status.kind === "saved" ? "Saved" : status.kind === "saving" ? "Saving…" : status.kind === "unsaved" ? "Unsaved" : status.error}</span>
        </header>
        <div className="tw-body">
          <nav className="tw-nav" aria-label="Tidewater">
            {NAV.map(([group, items]) => (
              <div key={group} className="tw-navgroup">
                <span className="tw-navlabel">{group}</span>
                {items.map(([id, label, Icon]) => (
                  <button key={id} aria-current={screen === id ? "page" : undefined} onClick={() => setScreen(id)}>
                    <Icon size={16} /> <span>{label}</span>
                    {id === "skills" && save.perkPoints > 0 && <i className="tw-badge">{save.perkPoints}</i>}
                    {id === "pets" && save.eggs.length > 0 && <i className="tw-badge">{save.eggs.length}</i>}
                    {id === "market" && save.bucket.length >= save.bucketCap && <i className="tw-badge">Full</i>}
                    {id === "upgrades" && save.level >= 35 && <i className="tw-badge">Rebirth</i>}
                  </button>
                ))}
              </div>
            ))}
            <div className="tw-nav-foot">
              <button aria-current={screen === "settings" ? "page" : undefined} onClick={() => setScreen("settings")}><Settings size={16} /> <span>Settings</span></button>
              <button onClick={() => void persist()}><Save size={16} /> <span>Save</span></button>
              <button onClick={doExport}><Download size={16} /> <span>Export</span></button>
              <button onClick={async () => { await persist(); onExit(); }}><ArrowLeft size={16} /> <span>Quit</span></button>
            </div>
          </nav>
          <main className="tw-main" key={screen}>
            {screen === "dock" && <Dock />}
            {screen === "market" && <Market />}
            {screen === "rods" && <Rods />}
            {screen === "shop" && <Shop />}
            {screen === "gear" && <Gear />}
            {screen === "pets" && <Pets />}
            {screen === "map" && <MapScreen />}
            {screen === "dex" && <Fishdex />}
            {screen === "aquarium" && <Aquarium />}
            {screen === "board" && <Board />}
            {screen === "skills" && <Skills />}
            {screen === "upgrades" && <Upgrades />}
            {screen === "kitchen" && <Kitchen />}
            {screen === "collections" && <Collections />}
            {screen === "journal" && <Journal />}
            {screen === "settings" && <SettingsScreen onExport={doExport} onSave={() => void persist().then(() => flash("Saved."))} />}
          </main>
        </div>
        {toast && <div className="tw-toast" role="status">{toast}</div>}
      </div>
    </Ctx.Provider>
  );
}

// ---------------------------------------------------------------------------
// Save slots

function Slots({ onPlay, onExit, pending, clearPending }: { onPlay: (s: TwSave) => void; onExit: () => void; pending: { save: TwSave; warnings: string[] } | null; clearPending: () => void }) {
  const [slots, setSlots] = useState<Array<SlotInfo | null> | null>(null);
  const [naming, setNaming] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<string[]>([]);
  const [incoming, setIncoming] = useState<{ save: TwSave; warnings: string[] } | null>(pending);
  const [confirmDel, setConfirmDel] = useState<number | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => setIncoming(pending), [pending]);
  const refresh = () => void listSlots().then(setSlots);
  useEffect(refresh, []);

  const open = async (slot: number) => {
    const r = await loadSave(slot);
    if (r.status === "ok") onPlay(r.save);
    else setMsg([r.status === "corrupt" ? r.reason : "That slot is empty."]);
  };
  const place = async (slot: number) => {
    if (!incoming) return;
    const s = { ...incoming.save, slot };
    const r = await writeSave(s);
    if (!r.ok) return setMsg([r.error ?? "Could not save."]);
    setIncoming(null);
    clearPending();
    onPlay(s);
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const r = importText(await f.text());
    if (!r.ok) setMsg(r.errors);
    else {
      setIncoming({ save: r.save, warnings: r.warnings });
      setMsg([]);
    }
  };

  return (
    <div className="tw-root tw-slots" style={gameFontStyle("tidewater")}>
      <TidewaterVista caption className="tw-slots-bg" />
      <div className="tw-slots-scrim" />
      <h1 className="tw-title">Tidewater</h1>
      <p className="tw-lede">Cast, hook and reel across five big waters. Three save slots live in this browser, and any save exports to a file</p>
      {incoming && (
        <div className="tw-card tw-incoming">
          <b>Loaded file: {incoming.save.name}, level {incoming.save.level}, day {incoming.save.day}.</b>
          {incoming.warnings.map((w) => <small key={w}>{w}</small>)}
          <span>Pick a slot to put it in. This replaces whatever is in that slot.</span>
          <button className="btn btn-quiet" onClick={() => { setIncoming(null); clearPending(); }}>Cancel</button>
        </div>
      )}
      {msg.map((m) => <p key={m} className="tw-warn">{m}</p>)}
      <div className="tw-slotgrid">
        {SLOTS.map((slot, i) => {
          const info = slots?.[i] ?? null;
          return (
            <div key={slot} className="tw-slot">
              <small className="tw-muted">Slot {slot}</small>
              {slots === null ? <p>Loading…</p> : info ? (
                <>
                  <b>{info.name}</b>
                  {info.corrupt ? <small className="tw-warn">{info.corrupt}</small> : <small>Level {info.level} · Day {info.day} · {info.dex}/{SPECIES.length} fish · {biomeById(info.biome).name}</small>}
                  {info.updatedAt > 0 && <small className="tw-muted">Saved {new Date(info.updatedAt).toLocaleString()}</small>}
                  <div className="tw-row">
                    {incoming ? <button className="btn btn-primary" onClick={() => void place(slot)}>Replace with file</button> : !info.corrupt && <button className="btn btn-primary" onClick={() => void open(slot)}>Continue</button>}
                    {!incoming && (!info.corrupt ? (
                      <button className="btn btn-secondary" onClick={async () => { const r = await loadSave(slot); if (r.status === "ok") download(exportFileName(r.save), exportText(r.save)); }}><Download size={14} /> Export</button>
                    ) : null)}
                    {confirmDel === slot ? (
                      <button className="btn btn-danger" onClick={async () => { await deleteSave(slot); setConfirmDel(null); refresh(); }}>Really delete</button>
                    ) : (
                      <button className="btn btn-quiet" aria-label={`Delete slot ${slot}`} onClick={() => setConfirmDel(slot)}><Trash2 size={14} /></button>
                    )}
                  </div>
                </>
              ) : naming === slot ? (
                <form onSubmit={(e) => { e.preventDefault(); const s = newSave(name, slot); onPlay(s); }} className="tw-stack">
                  <label className="tw-field">Angler name <input autoFocus value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="Angler" /></label>
                  <div className="tw-row"><button className="btn btn-primary" type="submit">Start fishing</button><button className="btn btn-quiet" type="button" onClick={() => setNaming(null)}>Cancel</button></div>
                </form>
              ) : (
                <>
                  <b className="tw-muted">Empty</b>
                  {incoming ? <button className="btn btn-primary" onClick={() => void place(slot)}>Put file here</button> : <button className="btn btn-primary" onClick={() => { setNaming(slot); setName(""); }}>New game</button>}
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="tw-row tw-center">
        <button className="btn btn-secondary" onClick={() => fileInput.current?.click()}><Upload size={14} /> Load a save file</button>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
        <button className="btn btn-quiet" onClick={onExit}><ArrowLeft size={14} /> Back to Zuno</button>
      </div>
    </div>
  );
}

/** Counts a number up or down to its new value over ~400 ms, so earnings read as earned. */
function Tween({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      from.current = value;
      setShown(value);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 420);
      const e = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(start + (value - start) * e));
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      from.current = value;
    };
  }, [value]);
  return <span data-up={value > from.current || undefined}>{fmt(shown)}</span>;
}
