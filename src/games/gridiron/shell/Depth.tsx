/** Depth chart: the starters stand in formation. Swap by dragging or with the keyboard, see the new grade, then confirm. */
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, GripVertical, Plus, X } from "lucide-react";
import { userTeam } from "../gmCareer";
import { autoDepth, SLOT_POS, SLOT_STARTERS, starters, teamPlayers, teamRating } from "../gmLeague";
import { fullName, ovr, schemeFit } from "../gmPlayers";
import { gmUi } from "../gmUiSfx";
import { assign, jobScore, picked } from "../gmSpecialists";
import { DEPTH_SLOTS, type Career, type DepthSlot, type Player, type SpecialJob, type Team } from "../gmTypes";
import { isHoldout } from "./living";
import { Badges } from "./PlayerLife";
import { Ask, Btn, Choice, Delta, Empty, Flag, Hurt, PlayerName, Portrait, Rating, Roll, Slab, Title, useFlip, useHints, useKeys } from "./parts";
import { gradeLetter, plural, slotRating, tierOf } from "./selectors";
import { useDirtyGuard, useGm } from "../screens/ui";

export type Depth = Partial<Record<DepthSlot, number[]>>;
export interface Spot { slot: DepthSlot; i: number }

/** Whether a player may be listed at a slot. Returners and snappers take anyone, as the engine does. */
export const eligible = (p: Player, slot: DepthSlot) => SLOT_POS[slot].includes(p.pos) || !!JOB_OF[slot];
/** Jobs anybody on the roster may be given, whatever he plays. */
const JOB_OF: Partial<Record<DepthSlot, SpecialJob>> = { KR: "kr", PR: "pr", LS: "ls" };
/**
 * Puts a new chart in force. A man named on the special teams page comes before the chart, so when the chart's own first
 * man for that job changes, the newer choice counts and the old one is let go.
 */
export function setChart(t: Team, next: Depth) {
  for (const [slot, job] of Object.entries(JOB_OF) as Array<[DepthSlot, SpecialJob]>) {
    const first = next[slot]?.[0];
    if (first !== t.depth[slot]?.[0] && t.specialists?.[job] !== undefined && t.specialists[job] !== first) assign(t, job, null);
  }
  // Two men go back for a kickoff: he can't be both of them.
  if (next.KR?.[0] !== t.depth.KR?.[0] && t.specialists?.kr2 !== undefined && t.specialists.kr2 === next.KR?.[0]) assign(t, "kr2", null);
  t.depth = next as Team["depth"];
}

/** Swaps two spots without touching the career. Returns the new chart, or why it can't be done. */
export function swapSpots(depth: Depth, players: Career["players"], a: Spot, b: Spot): { ok: true; depth: Depth } | { ok: false; why: string } {
  const la = (depth[a.slot] ?? []).slice();
  const x = la[a.i];
  if (a.slot === b.slot) {
    if (x === undefined || la[b.i] === undefined || a.i === b.i) return { ok: false, why: "There is nobody to swap there." };
    [la[a.i], la[b.i]] = [la[b.i], la[a.i]];
    return { ok: true, depth: { ...depth, [a.slot]: la } };
  }
  const lb = (depth[b.slot] ?? []).slice();
  const y = lb[b.i];
  if (x === undefined) return { ok: false, why: "There is nobody to move." };
  if (!eligible(players[x], b.slot)) return { ok: false, why: `${players[x].last} can't play ${b.slot}.` };
  if (y !== undefined && !eligible(players[y], a.slot)) return { ok: false, why: `${players[y].last} can't play ${a.slot}.` };
  const put = (list: number[], at: number, now: number | undefined, gone: number) => {
    const out = list.slice();
    if (now === undefined) { out.splice(at, 1); return out.filter((id, i) => out.indexOf(id) === i); }
    out[at] = now;
    return out.filter((id, i) => id !== gone && (i === at || id !== now));
  };
  return { ok: true, depth: { ...depth, [a.slot]: put(la, a.i, y, x), [b.slot]: y === undefined ? [...lb.filter((id) => id !== x), x] : put(lb, b.i, x, y) } };
}

type Place = { slot: DepthSlot; i: number; x: number; y: number };
const P = (slot: DepthSlot, x: number, y: number, i = 0): Place => ({ slot, i, x, y });
const LINE = [P("LT", 31, 0), P("LG", 40.5, 0), P("C", 50, 0), P("RG", 59.5, 0), P("RT", 69, 0)];
/** Where each card stands. x is percent across, y is the row: 0 on the ball, then back. */
export const FORMATIONS: Record<"offense" | "defense" | "returns" | "specialists", Record<string, Place[]>> = {
  offense: {
    "Three receivers": [...LINE, P("WR", 6, 0), P("TE", 79, 0), P("WR", 94, 0, 1), P("WR", 18.5, 1, 2), P("QB", 50, 1), P("RB", 66, 1)],
    "Two tight ends": [...LINE, P("WR", 6, 0), P("TE", 79, 0), P("TE", 21, 0, 1), P("WR", 94, 0, 1), P("QB", 50, 1), P("RB", 50, 2)],
    "I formation": [...LINE, P("WR", 6, 0), P("TE", 79, 0), P("WR", 94, 0, 1), P("QB", 40, 1), P("FB", 56, 1), P("RB", 50, 2)],
  },
  defense: {
    Base: [P("LE", 28, 2), P("DT", 42.5, 2), P("DT", 57.5, 2, 1), P("RE", 72, 2), P("LOLB", 26, 1), P("MLB", 50, 1), P("ROLB", 74, 1), P("CB", 7, 2), P("CB", 93, 2, 1), P("FS", 36, 0), P("SS", 64, 0)],
    Nickel: [P("LE", 28, 2), P("DT", 42.5, 2), P("DT", 57.5, 2, 1), P("RE", 72, 2), P("MLB", 40, 1), P("ROLB", 60, 1), P("CB", 82, 1, 2), P("CB", 7, 2), P("CB", 93, 2, 1), P("FS", 36, 0), P("SS", 64, 0)],
  },
  returns: { Returners: [P("KR", 34, 1), P("PR", 66, 1)] },
  specialists: { Kickers: [P("LS", 50, 0), P("K", 32, 1), P("P", 68, 1)] },
};
type Unit = keyof typeof FORMATIONS;
/** The same eleven on a narrow screen: up to five to a row, spread evenly. */
export function narrow(unit: Unit, places: Place[]): Map<Place, { x: number; y: number }> {
  const row = (p: Place) => (unit === "offense" ? (LINE.some((l) => l.slot === p.slot) ? 1 : p.y === 0 ? 0 : p.y + 1) : unit === "defense" && p.slot === "CB" && p.y === 2 ? 3 : p.y);
  const rows = new Map<number, Place[]>();
  for (const p of places) rows.set(row(p), [...(rows.get(row(p)) ?? []), p]);
  const out = new Map<Place, { x: number; y: number }>();
  [...rows.keys()].sort((a, b) => a - b).forEach((k, y) => rows.get(k)!.sort((a, b) => a.x - b.x).forEach((p, i, l) => out.set(p, { x: ((i + 0.5) / l.length) * 100, y })));
  return out;
}
const SLOT_NAME: Record<DepthSlot, string> = { QB: "Quarterback", RB: "Running back", FB: "Fullback", WR: "Receiver", TE: "Tight end", LT: "Left tackle", LG: "Left guard", C: "Center", RG: "Right guard", RT: "Right tackle", LE: "Left end", DT: "Tackle", RE: "Right end", LOLB: "Left backer", MLB: "Middle backer", ROLB: "Right backer", CB: "Cornerback", FS: "Free safety", SS: "Strong safety", K: "Kicker", P: "Punter", LS: "Long snapper", KR: "Kick returner", PR: "Punt returner" };

const same = (a: Depth, b: Depth) => DEPTH_SLOTS.every((s) => (a[s] ?? []).join() === (b[s] ?? []).join());
const clone = (d: Depth): Depth => Object.fromEntries(DEPTH_SLOTS.map((s) => [s, (d[s] ?? []).slice()]));

export function DepthChart({ start }: { start?: string }) {
  const { c, update } = useGm();
  const t = userTeam(c);
  const [draft, setDraft] = useState<Depth>(() => clone(t.depth));
  const wanted = DEPTH_SLOTS.find((s) => s === start);
  const [unit, setUnit] = useState<Unit>(() => (wanted ? (Object.keys(FORMATIONS) as Unit[]).find((u) => Object.values(FORMATIONS[u]).some((l) => l.some((p) => p.slot === wanted))) ?? "offense" : "offense"));
  const [form, setForm] = useState<Record<Unit, string>>({ offense: wanted === "FB" ? "I formation" : "Three receivers", defense: "Base", returns: "Returners", specialists: "Kickers" });
  const [view, setView] = useState<"field" | "list">(start === "list" ? "list" : "field");
  const [sel, setSel] = useState<DepthSlot>(wanted ?? "QB");
  const [held, setHeld] = useState<Spot | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [reset, setReset] = useState(false);
  const changed = !same(draft, t.depth);
  useDirtyGuard(changed);

  const next = useMemo<Team>(() => ({ ...t, depth: draft }), [t, draft]);
  const now = teamRating(t, c.players), then = useMemo(() => teamRating(next, c.players), [next, c]);
  const places = FORMATIONS[unit][form[unit]];
  const small = useMemo(() => narrow(unit, places), [unit, places]);
  const field = useFlip(`${unit}${form[unit]}${DEPTH_SLOTS.map((s) => (draft[s] ?? []).slice(0, 3).join()).join("|")}`);

  const swap = (a: Spot, b: Spot) => {
    const r = swapSpots(draft, c.players, a, b);
    if (!r.ok) { gmUi("blocked"); setNote(r.why); return; }
    const x = c.players[(draft[a.slot] ?? [])[a.i]], y = c.players[(draft[b.slot] ?? [])[b.i]];
    gmUi("swap");
    setDraft(r.depth);
    setNote(`${x ? fullName(x) : "Nobody"} to ${b.slot} ${b.i + 1}${y ? `, ${fullName(y)} to ${a.slot} ${a.i + 1}` : ""}. Not set until you confirm.`);
  };
  const press = (s: Spot) => {
    if (held) { if (held.slot === s.slot && held.i === s.i) setHeld(null); else { swap(held, s); setHeld(null); } setSel(s.slot); return; }
    setSel(s.slot);
  };
  const edit = (slot: DepthSlot, ids: number[], m: string) => { setDraft({ ...draft, [slot]: ids }); setNote(m); };
  const confirm = () => {
    gmUi("lockIn");
    setChart(t, clone(draft));
    update(`Lineup set.${then.ovr !== now.ovr ? ` Team rating ${now.ovr} to ${then.ovr}.` : ""}`);
    setNote("Lineup set.");
  };
  useHints([["S", held ? "Put down" : "Pick up to swap"], ...(changed ? [["C", "Confirm lineup"] as [string, string], ["U", "Undo"] as [string, string]] : [])]);
  useKeys((e) => {
    const k = e.key.toLowerCase();
    if (k === "s") { const d = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>("[data-spot]")?.dataset.spot?.split(":"); if (d) { const s = { slot: d[0] as DepthSlot, i: Number(d[1]) }; if (held) press(s); else { setHeld(s); setSel(s.slot); setNote(`${c.players[(draft[s.slot] ?? [])[s.i]]?.last ?? "Empty spot"} picked up. Move to another card and press Enter to swap.`); } } }
    else if (k === "c" && changed) confirm();
    else if (k === "u" && changed) { setDraft(clone(t.depth)); setNote("Changes undone."); }
    else if (e.key === "Escape" && held) { e.preventDefault(); setHeld(null); setNote("Put back."); }
  });
  const drop = (s: Spot) => { if (held && !(held.slot === s.slot && held.i === s.i)) swap(held, s); setHeld(null); setOver(null); };
  const drag = (s: Spot) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", `${s.slot}:${s.i}`); setHeld(s); setSel(s.slot); },
    onDragEnd: () => { setHeld(null); setOver(null); },
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); const k = `${s.slot}:${s.i}`; if (over !== k) setOver(k); },
    onDrop: (e: React.DragEvent) => { e.preventDefault(); drop(s); },
  });

  return (
    <div className="gx-page gx-depth">
      <Title note={
        <span className="gx-depth-grade" aria-live="polite">
          <b><Roll value={then.ovr} /></b><i>Overall</i><b><Roll value={then.off} /></b><i>Offense</i><b><Roll value={then.def} /></b><i>Defense</i>
        </span>}>Depth chart</Title>
      <div className="gx-tools">
        <Choice small label="View" value={view} options={[["field", "Formation"], ["list", "Every position"]]} onChange={setView} />
        {view === "field" && <Choice small label="Unit" value={unit} options={[["offense", "Offense"], ["defense", "Defense"], ["returns", "Returners"], ["specialists", "Kickers"]]} onChange={(u) => { setUnit(u); setSel(FORMATIONS[u][form[u]].find((p) => p.slot === "QB" || p.slot === "MLB")?.slot ?? FORMATIONS[u][form[u]][0].slot); }} />}
        {view === "field" && Object.keys(FORMATIONS[unit]).length > 1 && <Choice small label="Formation" value={form[unit]} options={Object.keys(FORMATIONS[unit]).map((f) => [f, f] as [string, string])} onChange={(f) => setForm({ ...form, [unit]: f })} />}
        <Btn small look="quiet" onClick={() => setReset(true)}>Auto-fill depth chart</Btn>
      </div>
      {reset && <Ask label="Confirm depth chart reset" yes="Fill every position" onNo={() => setReset(false)} onYes={() => { const tmp: Team = { ...t, depth: {} }; autoDepth(tmp, c.players); setDraft(clone(tmp.depth)); setReset(false); setNote("Best available everywhere. Confirm to keep it."); }}><p>Fill every position with the best available players? Your own order is replaced once you confirm the lineup.</p></Ask>}
      <div className="gx-depth-main">
        {view === "field" ? (
          <div className={`gx-pitch is-${unit}`} ref={field} role="group" style={{ "--rows": Math.max(...places.map((p) => p.y)) + 1 } as React.CSSProperties} aria-label={`${form[unit]}, ${unit}`}>
            <div className="gx-pitch-turf" aria-hidden="true"><i /></div>
            {places.map((pl) => {
              const id = (draft[pl.slot] ?? [])[pl.i];
              const p = id !== undefined ? c.players[id] : undefined;
              const k = `${pl.slot}:${pl.i}`;
              return <SpotCard key={p ? `${p.id}-${pl.slot}` : k} flip={p ? `p${p.id}-${pl.slot}` : k} p={p} pl={pl} at={small.get(pl)!} t={next} on={sel === pl.slot} held={held?.slot === pl.slot && held.i === pl.i} over={over === k} can={!!held && !(held.slot === pl.slot && held.i === pl.i) && canTake(draft, c, held, pl)} backups={(draft[pl.slot] ?? []).slice(SLOT_STARTERS[pl.slot], SLOT_STARTERS[pl.slot] + 2).map((x) => c.players[x]).filter(Boolean)} onPress={() => press(pl)} drag={drag(pl)} />;
            })}
          </div>
        ) : (
          <div className="gx-slots" role="listbox" aria-label="Every position">
            {DEPTH_SLOTS.map((s) => { const v = slotRating(next, s, c.players), top = starters(next, s, c.players)[0]; return (
              <button key={s} type="button" role="option" aria-selected={s === sel} onClick={() => setSel(s)}><b>{s}</b><span>{SLOT_NAME[s]}<i>{top ? fullName(top) : "Empty"}</i></span><em>{gradeLetter(v)}</em></button>
            ); })}
          </div>
        )}
        <SlotPanel key={sel} slot={sel} draft={draft} t={next} held={held} onEdit={edit} press={press} drag={drag} setHeld={setHeld} />
      </div>
      <p className="gx-note" role="status" aria-live="polite">{note}</p>
      {changed && (
        <div className="gx-confirmbar" role="group" aria-label="Lineup changes">
          <p><b>Lineup changed.</b> {then.ovr === now.ovr && then.off === now.off && then.def === now.def ? "Team ratings stay the same." : <>Overall {now.ovr} to {then.ovr} <Delta v={then.ovr - now.ovr} />{then.off !== now.off && <> Offense <Delta v={then.off - now.off} /></>}{then.def !== now.def && <> Defense <Delta v={then.def - now.def} /></>}</>}</p>
          <Btn look="quiet" onClick={() => { setDraft(clone(t.depth)); setNote("Changes undone."); }}>Undo</Btn><Btn look="main" onClick={confirm}>Confirm lineup</Btn>
        </div>
      )}
    </div>
  );
}

const canTake = (d: Depth, c: Career, a: Spot, b: Spot) => swapSpots(d, c.players, a, b).ok;

function SpotCard({ p, pl, at, t, on, held, over, can, backups, onPress, drag, flip }: { p?: Player; pl: Place; at: { x: number; y: number }; t: Team; on: boolean; held: boolean; over: boolean; can: boolean; backups: Player[]; onPress: () => void; drag: object; flip: string }) {
  const fit = p ? schemeFit(p, t.offScheme, t.defBase) : 0;
  const v = p ? ovr(p) : 0;
  const pts = p?.growth ?? 0;
  return (
    <div role="button" tabIndex={0} data-flip={flip} data-spot={`${pl.slot}:${pl.i}`} className={`gx-spot is-${p ? tierOf(v) : "none"}${on ? " is-on" : ""}${held ? " is-held" : ""}${over ? " is-over" : ""}${can ? " is-can" : ""}`} style={{ left: `${pl.x}%`, "--row": pl.y, "--px": `${at.x}%`, "--py": at.y } as React.CSSProperties} onClick={onPress} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPress(); } }} aria-pressed={held}
      aria-label={`${SLOT_NAME[pl.slot]}: ${p ? `${fullName(p)}, ${v} overall${fit ? `, scheme fit ${fit > 0 ? "+" : ""}${fit}` : ""}${p.injury ? (isHoldout(p) ? ", holding out, will be skipped" : ", injured, will be skipped") : ""}${p.captain ? ", captain" : ""}` : "empty"}`} {...drag}>
      <span className="gx-spot-pos">{pl.slot}{p?.injury ? <X size={12} strokeWidth={3} aria-hidden="true" /> : pts > 0 ? <ArrowUp size={12} strokeWidth={3} aria-hidden="true" /> : null}</span>
      {p ? <Portrait player={p} /> : <span className="gx-face" />}
      {p && <Badges p={p} max={2} />}
      <span className="gx-spot-n"><b>{p ? p.last : "Empty"}</b><strong>{p ? v : ""}</strong></span>
      <span className="gx-spot-b">{fit !== 0 ? <Delta v={fit} /> : null}<i>{backups[0] ? `${backups[0].last} ${ovr(backups[0])}` : "No backup"}</i></span>
    </div>
  );
}

function SlotPanel({ slot, draft, t, held, onEdit, press, drag, setHeld }: { slot: DepthSlot; draft: Depth; t: Team; held: Spot | null; onEdit: (s: DepthSlot, ids: number[], m: string) => void; press: (s: Spot) => void; drag: (s: Spot) => object; setHeld: (s: Spot | null) => void }) {
  const { c } = useGm();
  const ids = draft[slot] ?? [];
  const n = SLOT_STARTERS[slot];
  const was = slotRating(userTeam(c), slot, c.players), v = slotRating(t, slot, c.players);
  const job = JOB_OF[slot];
  const named = job ? picked(userTeam(c), job, c.players) : undefined;
  const pool = teamPlayers(t.id, c.players).filter((p) => eligible(p, slot) && !ids.includes(p.id)).sort((a, b) => (job ? jobScore(b, job) - jobScore(a, job) : 0) || ovr(b) - ovr(a));
  // Open to everybody: the whole roster is on the list, best at the job first, and whoever you pick gets it.
  const [add, setAdd] = useState(!!job);
  const [find, setFind] = useState("");
  const hits = find.trim() ? pool.filter((p) => `${fullName(p)} ${p.pos} ${p.num}`.toLowerCase().includes(find.trim().toLowerCase())) : pool;
  const shown = job ? hits : hits.slice(0, 10);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= ids.length) return;
    const l = ids.slice();
    const [x] = l.splice(from, 1);
    l.splice(to, 0, x);
    onEdit(slot, l, `${fullName(c.players[x])} moved to ${to + 1}${to < n ? ", a starter" : ", a backup"}. Not set until you confirm.`);
  };
  const root = useFlip(ids.join());
  return (
    <Slab as="aside" className="gx-slotpanel" title={SLOT_NAME[slot]} aside={<span className="gx-slotgrade"><b>{gradeLetter(v)}</b><Roll value={v} decimals={1} />{Math.abs(v - was) >= 0.05 && <span className="gx-dim">was {was.toFixed(1)}</span>}</span>}>
      <div ref={root}>
        {!ids.length && <Empty>Nobody is listed. Add a player below.</Empty>}
        <ol className="gx-order">
          {ids.map((id, i) => {
            const p = c.players[id];
            if (!p) return null;
            const fit = schemeFit(p, t.offScheme, t.defBase);
            const h = held?.slot === slot && held.i === i;
            return (
              <li key={id} data-flip={`r${id}`} data-spot={`${slot}:${i}`} className={`${i < n ? "is-start" : ""}${i === n - 1 ? " is-cut" : ""}${h ? " is-held" : ""}`} {...drag({ slot, i })}>
                <button type="button" className="gx-grip" aria-pressed={h} aria-label={held ? (h ? `Put ${p.last} down` : `Swap with ${p.last}`) : `Pick up ${p.last} to swap`} onClick={() => (held ? press({ slot, i }) : setHeld({ slot, i }))}><GripVertical size={18} aria-hidden="true" /></button>
                <span className="gx-order-n">{i + 1}</span><Portrait player={p} size={42} plate />
                <span className="gx-order-t"><PlayerName p={p} /><i>{p.pos}{i < n ? ", starts" : ""}{fit !== 0 ? <> fit <Delta v={fit} /></> : null}</i>{isHoldout(p) ? <Flag tone="bad">Holding out</Flag> : p.injury ? <Hurt p={p} /> : null}</span>
                <span className="gx-order-r"><Badges p={p} max={2} /><Rating p={p} /></span>
                <span className="gx-order-b"><button type="button" disabled={i === 0} aria-label={`Move ${p.last} up`} onClick={() => move(i, i - 1)}><ArrowUp size={16} aria-hidden="true" /></button><button type="button" disabled={i === ids.length - 1} aria-label={`Move ${p.last} down`} onClick={() => move(i, i + 1)}><ArrowDown size={16} aria-hidden="true" /></button><button type="button" aria-label={`Remove ${p.last} from ${slot}`} onClick={() => onEdit(slot, ids.filter((x) => x !== id), `${fullName(p)} taken off ${slot}. Not set until you confirm.`)}><X size={16} aria-hidden="true" /></button></span>
              </li>
            );
          })}
        </ol>
      </div>
      <Btn small aria-expanded={add} onClick={() => setAdd(!add)}><Plus size={15} aria-hidden="true" />{job ? "Choose any player" : "Add a player"}</Btn>
      {add && job && <label className="gx-poolfind"><span className="gr-sr">Search your roster</span><input type="search" value={find} placeholder="Name, number or position" onChange={(e) => setFind(e.target.value)} /></label>}
      {add && (shown.length ? <ul className={`gx-pool${job ? " is-open" : ""}`}>{shown.map((p) => <li key={p.id}><button type="button" aria-label={job ? `Make ${fullName(p)} the ${SLOT_NAME[slot].toLowerCase()}` : `Add ${fullName(p)} to ${slot}`} onClick={() => (job
        ? onEdit(slot, [p.id, ...ids], `${fullName(p)} is first at ${SLOT_NAME[slot].toLowerCase()}. Not set until you confirm.`)
        : onEdit(slot, [...ids, p.id], `${fullName(p)} added at ${slot}. Not set until you confirm.`))}><Plus size={15} aria-hidden="true" /><span>{fullName(p)}<i>{p.pos}{p.injury ? ", hurt" : ""}</i></span>{job ? <Rating value={jobScore(p, job)} /> : <Rating p={p} />}</button></li>)}</ul> : <Empty>{find.trim() ? "Nobody by that name." : "Every eligible player is already listed."}</Empty>)}
      {named && named.id !== ids[0] && <p className="gx-dim">{fullName(named)} is named for this on the Special teams page and plays ahead of the chart. Put somebody new first here and he takes over.</p>}
      <p className="gx-dim">{plural(n, "starter")}. On gameday the first healthy players from the top play. Injured and practice squad players are skipped.</p>
    </Slab>
  );
}
