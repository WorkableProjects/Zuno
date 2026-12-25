/** Picks the special teams play for a kick: the coach's own first in line, the staff's call one key away. */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { FlipHorizontal2, Search, Star, X } from "lucide-react";
import type { SpecialPlayDef } from "../gmCustomPlays";
import { gmUi } from "../gmUiSfx";
import { move, rowsOf } from "../plays/pickList";
import { SpecialArt } from "../plays/SpecialArt";
import { aroundCards, usePad } from "../plays/usePad";
import { flipSpecial, specialText, USE_NAME, type SpecialUse } from "../sim/plan/special";
import "../plays/picker.css";

type Tab = "suggested" | "mine" | "all" | "starred";
interface Prefs { starred: string[]; tab?: Tab }
function read(key: string): Prefs {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null") as Partial<Prefs> | null;
    return { starred: Array.isArray(v?.starred) ? v.starred.filter((x) => typeof x === "string") : [], tab: v?.tab };
  } catch { return { starred: [] }; }
}
export interface SpecialPickerProps {
  use: SpecialUse;
  title: string;
  text?: string;
  /** Everything that can be called here, the coach's own switched off ones included. */
  plays: SpecialPlayDef[];
  /** The staff's list, best first, with a reason where there is one. */
  ideas: Array<{ id: string; why: string }>;
  on: { los: number; toGo: number; ballY?: number };
  storageKey: string;
  onPick: (p: SpecialPlayDef) => void;
  onCoordinator: () => void;
}
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export function SpecialPicker({ use, title, text, plays, ideas, on, storageKey, onPick, onCoordinator }: SpecialPickerProps) {
  const key = `${storageKey}.special`;
  const mine = useMemo(() => plays.filter((p) => p.origin === "custom"), [plays]);
  const [prefs, setPrefs] = useState<Prefs>(() => read(key));
  const [tab, setTab] = useState<Tab>("suggested");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [sel, setSel] = useState(0);
  const [top, setTop] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const [aspect, setAspect] = useState(1.95);
  useEffect(() => {
    const box = list.current;
    if (!box || typeof ResizeObserver === "undefined") return;
    const see = () => { const a = box.querySelector(".gp-card-art"); if (a?.clientHeight) setAspect(Math.round((a.clientWidth / a.clientHeight) * 20) / 20); };
    const o = new ResizeObserver(see);
    o.observe(box);
    see();
    return () => o.disconnect();
  }, []);
  const cards = useRef(new Map<number, HTMLButtonElement>());
  const uid = useId();
  const save = (p: Prefs) => {
    setPrefs(p);
    try { localStorage.setItem(key, JSON.stringify(p)); } catch { /* favorites then last for this visit */ }
  };
  const why = useMemo(() => new Map(ideas.map((x) => [x.id, x.why])), [ideas]);
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = useMemo(() => {
    if (words.length) return [...mine, ...plays.filter((p) => p.origin !== "custom")].filter((p) => { const all = `${p.name} ${p.tagline} ${specialText(p.plan)}${p.origin === "custom" ? " my mine your yours own custom" : ""}`.toLowerCase(); return words.every((w) => all.includes(w)); });
    if (tab === "mine") return mine;
    if (tab === "starred") return plays.filter((p) => prefs.starred.includes(p.id));
    if (tab === "all") return plays;
    const by = new Map(plays.map((p) => [p.id, p]));
    // Your own come first: you drew them for this.
    const own = mine.filter((p) => !why.has(p.id));
    return [...own.slice(0, 1), ...ideas.flatMap((x) => by.get(x.id) ?? [])].slice(0, 6);
  }, [plays, mine, ideas, why, tab, prefs.starred, query]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => rowsOf([{ name: "", plays: shown }]), [shown]);
  const at = Math.min(sel, Math.max(0, shown.length - 1));
  const show = (r: number, smooth = true) => {
    const box = list.current;
    const el = box?.children[r] as HTMLElement | undefined;
    if (box && el) box.scrollTo({ top: el.offsetTop - box.offsetTop, behavior: smooth && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "smooth" : "auto" });
    setTop(r);
  };
  const select = (i: number) => {
    setSel(i);
    const r = Math.max(0, rows.findIndex((x) => i >= x.first && i < x.first + x.plays.length));
    if (r !== top) show(r);
    cards.current.get(i)?.focus({ preventScroll: true });
  };
  const go = (t: Tab) => { setTab(t); setQuery(""); setSel(0); setTop(0); if (list.current) list.current.scrollTop = 0; };
  const pick = (p: SpecialPlayDef | undefined) => {
    if (!p) return;
    gmUi("lockIn");
    onPick(flipped ? { ...p, plan: flipSpecial(p.plan) } : p);
  };
  const star = (p: SpecialPlayDef | undefined) => p && save({ ...prefs, starred: prefs.starred.includes(p.id) ? prefs.starred.filter((x) => x !== p.id) : [...prefs.starred, p.id] });
  const tabs: Array<[Tab, string]> = [["suggested", "Suggestions"], ["mine", "Your plays"], ["all", `All ${USE_NAME[use].toLowerCase()} plays`], ["starred", "Favorites"]];
  const step = (by: number) => go(tabs[(tabs.findIndex(([t]) => t === tab) + by + tabs.length) % tabs.length][0]);
  const act = (k: string): boolean => {
    if (/^[1-3]$/.test(k)) pick(rows[top]?.plays[Number(k) - 1]);
    else if (k === "0") onCoordinator();
    else if (/^Arrow/.test(k)) select(move(rows, at, k.slice(5).toLowerCase() as "left"));
    else if (k === "Enter") pick(shown[at]);
    else if (k === "q") step(-1);
    else if (k === "e") step(1);
    else if (k === "f") setFlipped((x) => !x);
    else if (k === "s") star(shown[at]);
    else if (k === "/") setOpen(true);
    else if (k === "Escape" && (open || query)) { setOpen(false); setQuery(""); }
    else return false;
    return true;
  };
  const latest = useRef(act);
  latest.current = act;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (typing(t) ? e.key !== "Escape" : t?.closest?.("[role=dialog],[role=alertdialog]") && !t.closest(".gp-picker")) return;
      if (e.key === "Enter" && t?.closest("button,a,summary")) return;
      if (e.key.startsWith("Arrow") && t?.closest("[role=tablist]")) return;
      if (!latest.current(e.key.length === 1 ? e.key.toLowerCase() : e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  usePad((k) => { if (aroundCards(k, document.querySelector<HTMLElement>(".gp-picker.is-special .gp-list"), true)) return; latest.current({ left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown", a: "Enter", b: "Escape", x: "f", y: "s", lb: "q", rb: "e", lt: "", rt: "", start: "0" }[k]); });
  const lead = plays.find((p) => p.id === ideas[0]?.id);
  const empty = words.length ? "No plays match." : tab === "mine" ? `You have not drawn a ${USE_NAME[use].toLowerCase()} play yet. Make one in the Playbook between games, and it will be here.` : tab === "starred" ? "No favorites yet. Press S on a play to keep it here." : "Nothing here.";
  return (
    <div className="gp gp-picker is-special" data-use={use}>
      <div className="gp-top">
        <button type="button" className="gp-coach" data-key="0" aria-keyshortcuts="0" onClick={onCoordinator}>
          <kbd>0</kbd><span className="gp-coach-who">Special teams coordinator</span><strong>{lead?.name ?? "Coordinator call"}</strong><span className="gp-coach-why">{ideas[0]?.why || lead?.tagline || "Let the staff choose."}</span>
        </button>
        <section className="gp-prev" aria-label="Situation"><h3>{title}</h3><p>{text}</p></section>
      </div>
      <div className="gp-deck">
        <div className="gp-bar">
          <button type="button" className="gp-step" aria-label="Previous tab" title="Q" onClick={() => step(-1)}><kbd>Q</kbd></button>
          <div className="gp-tabs" role="tablist" aria-label="Special teams play lists">{tabs.map(([t, l], i) => (
            <button key={t} type="button" role="tab" id={`${uid}-${t}`} aria-selected={tab === t} aria-controls={`${uid}-panel`} tabIndex={tab === t ? 0 : -1} onClick={() => go(t)} onKeyDown={(e) => {
              const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
              if (!by) return;
              e.preventDefault();
              const next = tabs[(i + by + tabs.length) % tabs.length][0];
              go(next);
              document.getElementById(`${uid}-${next}`)?.focus();
            }}>{l}{t === "mine" && mine.length > 0 && <small className="gp-tabn">{mine.length}</small>}</button>
          ))}</div>
          <label className="gp-tabpick"><span className="gp-sr">Play list</span><select value={tab} onChange={(e) => go(e.target.value as Tab)}>{tabs.map(([t, l]) => <option key={t} value={t}>{l}</option>)}</select></label>
          <button type="button" className="gp-step" aria-label="Next tab" title="E" onClick={() => step(1)}><kbd>E</kbd></button>
          <span className="gp-gap" />
          <button type="button" className="gp-tool" aria-pressed={flipped} aria-keyshortcuts="F" onClick={() => setFlipped(!flipped)}><FlipHorizontal2 size={17} aria-hidden="true" /><span>Flip</span><kbd>F</kbd></button>
          <button type="button" className="gp-tool" aria-expanded={open} aria-pressed={!!words.length} onClick={() => { setOpen(!open); setQuery(""); }}>{open ? <X size={17} aria-hidden="true" /> : <Search size={17} aria-hidden="true" />}<span>{open ? "Close search" : "Search"}</span></button>
        </div>
        {open && <div className="gp-filters" role="group" aria-label="Search"><label>Search plays<input autoFocus type="search" value={query} placeholder="Name or idea" onChange={(e) => { setQuery(e.target.value); setSel(0); setTop(0); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === "ArrowDown") { e.preventDefault(); select(0); } }} /></label></div>}
        <div className="gp-where"><strong>{words.length ? "Matches" : tabs.find(([t]) => t === tab)![1]}</strong><span>{rows.length > 1 ? `Row ${Math.min(top, rows.length - 1) + 1} of ${rows.length}` : ""}</span></div>
        <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-${tab}`} className="gp-list" ref={list} tabIndex={-1} onScroll={() => {
          const box = list.current;
          if (!box) return;
          const gaps = Array.from(box.children).map((el) => Math.abs((el as HTMLElement).offsetTop - box.offsetTop - box.scrollTop));
          const best = gaps.indexOf(Math.min(...gaps));
          if (rows[best] && gaps[best] < 4 && best !== top) setTop(best);
        }}>
          {!shown.length && <p className="gp-empty" role="status">{empty}</p>}
          {rows.map((r, ri) => (
            <div key={ri} className="gp-row" role="group" aria-label={`Row ${ri + 1} of ${rows.length}`}>
              {r.plays.map((p, k) => {
                const i = r.first + k;
                const stars = prefs.starred.includes(p.id);
                const tag = p.plan.fake ? "Fake" : USE_NAME[use];
                return (
                  <div key={p.id} className={`gp-card is-${p.plan.fake ? "run" : use === "puntret" || use === "kickret" ? "pass" : "def"}${i === at ? " is-sel" : ""}`}>
                    <button ref={(el) => { if (el) cards.current.set(i, el); else cards.current.delete(i); }} type="button" className="gp-card-btn" data-key={k + 1} data-play={p.id} aria-keyshortcuts={String(k + 1)} tabIndex={i === at ? 0 : -1} aria-current={i === at || undefined} aria-label={`${p.name}. ${specialText(p.plan)}`} onClick={() => pick(p)} onFocus={() => setSel(i)} onPointerEnter={(e) => e.pointerType === "mouse" && setSel(i)}>
                      <span className="gp-card-art"><SpecialArt plan={flipped ? flipSpecial(p.plan) : p.plan} on={on} aspect={aspect} /><kbd aria-hidden="true">{k + 1}</kbd></span>
                      <span className="gp-card-foot"><span className="gp-tag">{tag}</span><strong>{p.name}</strong><span className="gp-card-form">{p.origin === "custom" ? "Your play" : specialText(p.plan)}{flipped ? " Flipped." : ""}</span></span>
                      <span className="gp-note"><span className="gp-why">{why.get(p.id) || p.tagline}</span></span>
                    </button>
                    <button type="button" className="gp-star" tabIndex={i === at ? 0 : -1} aria-pressed={stars} aria-label={`${stars ? "Remove" : "Add"} ${p.name} ${stars ? "from" : "to"} favorites`} title="S" onClick={() => star(p)}><Star size={17} aria-hidden="true" fill={stars ? "currentColor" : "none"} /></button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <p className="gp-keys" aria-hidden="true"><span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> call</span><span><kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>F</kbd> flip</span><span><kbd>S</kbd> favorite</span><span><kbd>/</kbd> search</span></p>
      </div>
    </div>
  );
}
