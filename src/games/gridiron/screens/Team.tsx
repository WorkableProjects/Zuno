import { useMemo, useState } from "react";
import { GripVertical } from "lucide-react";
import { autoDepth, SLOT_POS, SLOT_STARTERS, teamPlayers, teamRating } from "../gmLeague";
import {
  cutPlayer, franchiseTag, hireCoach, OFFSEASON, playThrough, promotePs, severityOf, SEVERITY_LABEL, hurtOf, restructure, rosterCounts, toggleIR, userTeam, fullStats, PS_MAX, ROSTER_MAX,
} from "../gmCareer";
import { ATTR_LABELS, COVERAGES, DEF_BASES, DEPTH_SLOTS, OFF_SCHEMES, POSITIONS, STAFF_ROLES, type AttrKey, type DepthSlot, type Player, type StatLine } from "../gmTypes";
import { capHit, fullName, ovr, OVR_WEIGHTS, passerRating, POS_GROUP, schemeFit } from "../gmPlayers";
import { counter, MAX_ROUNDS, openNegotiation, type Terms } from "../gmNegotiate";
import { GDialog, injuryTag, money, Ovr, Panel, PlayerLink, Seg, TableScroll, useGm } from "./ui";

type SortKey = "pos" | "ovr" | "age" | "cap" | "name";
const OFF_POS: Record<string, true> = { QB: true, RB: true, FB: true, WR: true, TE: true, OL: true, K: true, P: true };
const POS_ORDER = Object.fromEntries(POSITIONS.map((p, i) => [p, i]));

const NATURAL_DESC: Record<SortKey, boolean> = { pos: false, name: false, age: false, ovr: true, cap: true };

export function Roster() {
  const { c, update } = useGm();
  const [group, setGroup] = useState("All");
  const [sort, setSort] = useState<SortKey>("pos");
  const [flip, setFlip] = useState(false);
  const [q, setQ] = useState("");
  const [showPs, setShowPs] = useState(false);
  const t = userTeam(c);
  const counts = rosterCounts(c, t.id);
  const starters = useMemo(() => {
    const ids = new Set<number>();
    for (const sl of DEPTH_SLOTS) (t.depth[sl] ?? []).slice(0, SLOT_STARTERS[sl]).forEach((id) => ids.add(id));
    return ids;
  }, [t.depth, c.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const needle = q.trim().toLowerCase();
  const squad = teamPlayers(t.id, c.players, true).filter((p) => p.ps === showPs);
  const list = squad
    .filter((p) => group === "All" || POS_GROUP[p.pos] === group)
    .filter((p) => !needle || `${p.first} ${p.last} ${p.pos} ${p.archetype} ${p.num}`.toLowerCase().includes(needle))
    .sort((a, b) => (sort === "pos" ? POS_ORDER[a.pos] - POS_ORDER[b.pos] || ovr(b) - ovr(a) : sort === "ovr" ? ovr(b) - ovr(a) : sort === "age" ? a.age - b.age : sort === "cap" ? capHit(b) - capHit(a) : a.last.localeCompare(b.last)));
  if (flip) list.reverse();
  const pick = (k: SortKey) => {
    if (k === sort) setFlip((f) => !f);
    else {
      setSort(k);
      setFlip(false);
    }
  };
  const head = (k: SortKey, label: string, num = false) => {
    const desc = NATURAL_DESC[k] !== (sort === k && flip);
    return (
      <th className={num ? "num" : ""} aria-sort={sort === k ? (desc ? "descending" : "ascending") : "none"}>
        <button type="button" className="gr-th" onClick={() => pick(k)} title={`Sort by ${label}`}>{label}{sort === k && <span className="gr-sortmark" aria-hidden="true">{desc ? " ▼" : " ▲"}</span>}</button>
      </th>
    );
  };
  return (
    <Panel
      title={`Roster · ${counts.active}/${ROSTER_MAX} active · ${counts.ps}/${PS_MAX} practice squad · ${counts.ir} IR`}
      actions={<Seg label="Squad" value={showPs ? "ps" : "active"} options={[["active", "Active"], ["ps", "Practice squad"]]} onChange={(v) => setShowPs(v === "ps")} />}
    >
      <div className="gr-controls">
        <label>Search<input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, position or number" /></label>
        <Seg label="Position group" value={group} options={["All", "QB", "RB", "WR", "OL", "DL", "LB", "DB", "ST"].map((g) => [g, g])} onChange={setGroup} />
      </div>
      <TableScroll label={showPs ? "Practice squad players" : "Active roster players"}>
        <table className="gr-table">
          <thead>
            <tr>
              {head("pos", "Pos")}
              {head("name", "Name")}
              {head("ovr", "Ovr", true)}
              <th>Archetype</th>
              {head("age", "Age", true)}
              <th className="num" title="Years of experience (R = rookie)">Exp</th>
              {head("cap", "Cap hit", true)}
              <th className="num" title="Years left on contract">Yrs</th>
              <th>Role</th>
              <th>Status</th>
              <th className="num">Morale</th>
              <th><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td>{p.pos}</td>
                <td className="gr-wrap">
                  <span className="meta">#{p.num}</span> <PlayerLink p={p} />
                </td>
                <td className="num"><Ovr p={p} /></td>
                <td className="meta">{p.archetype}</td>
                <td className="num">{p.age}</td>
                <td className="num">{p.yrs === 0 ? "R" : p.yrs}</td>
                <td className="num">{money(capHit(p))}</td>
                <td className="num">{p.contract.years.length}{p.contract.tagged ? " (tag)" : ""}</td>
                <td>{p.ps ? <span className="meta">Practice squad</span> : starters.has(p.id) ? "Starter" : <span className="meta">Reserve</span>}</td>
                <td>{p.injury ? <span className="gr-inj">{injuryTag(p)} · {p.injury.name} <span className={`gr-sev is-${severityOf(p)}`}>{SEVERITY_LABEL[severityOf(p)]}</span></span> : hurtOf(p) ? <span className="gr-inj">Playing hurt <span className="gr-sev is-hurt">-{hurtOf(p)!.penalty}</span></span> : <span className="meta">Healthy</span>}</td>
                <td className="num">{p.morale}</td>
                <td className="gr-row-actions">
                  {p.ps ? (
                    <button type="button" className="btn btn-quiet btn-sm" onClick={() => update(promotePs(c, p.id))}>Promote</button>
                  ) : p.injury && !p.injury.ir && p.injury.weeks >= 4 ? (
                    <button type="button" className="btn btn-quiet btn-sm" onClick={() => update(toggleIR(c, p.id))}>Place on IR</button>
                  ) : null}
                </td>
              </tr>
            ))}
            {list.length === 0 && (
              <tr>
                <td colSpan={12} className="gr-empty">
                  {squad.length === 0
                    ? showPs ? "No players on the practice squad." : "No players on the active roster. Sign free agents to fill it."
                    : "No players match this search or position filter."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </TableScroll>
      <p className="meta" aria-live="polite">{list.length} of {squad.length} players shown. Starters are the top of each depth-chart position. Release a player from his card.</p>
    </Panel>
  );
}

export function DepthChart() {
  const { c, update } = useGm();
  const t = userTeam(c);
  const [slot, setSlot] = useState<DepthSlot>("QB");
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [note, setNote] = useState("");
  const ids = t.depth[slot] ?? [];
  const eligible = teamPlayers(t.id, c.players).filter((p) => SLOT_POS[slot].includes(p.pos) || slot === "KR" || slot === "PR" || slot === "LS");
  const move = (from: number, to: number) => {
    if (from < 0 || to < 0 || from >= ids.length || to >= ids.length || from === to) return;
    const list = ids.slice();
    const [x] = list.splice(from, 1);
    list.splice(to, 0, x);
    t.depth[slot] = list;
    setNote(`${fullName(c.players[x])} moved to ${to + 1}${to < SLOT_STARTERS[slot] ? " (starter)" : " (backup)"}.`);
    update();
  };
  const add = (id: number) => {
    t.depth[slot] = [...ids.filter((x) => x !== id), id];
    update();
  };
  return (
    <div className="gr-depth">
      <Panel title="Positions">
        <div className="gr-slotlist" role="listbox" aria-label="Depth chart position">
          {DEPTH_SLOTS.map((s) => {
            const top = c.players[(t.depth[s] ?? [])[0]];
            return (
              <button key={s} type="button" role="option" aria-selected={s === slot} className={s === slot ? "is-on" : ""} onClick={() => setSlot(s)}>
                <span>{s}</span>
                <span className="meta gr-trunc">{top ? top.last : "Empty"}</span>
              </button>
            );
          })}
        </div>
        {confirmReset ? (
          <div className="gr-confirm" role="alertdialog" aria-label="Confirm depth chart reset">
            <p>Replace every position with the best available players? Your own ordering is lost.</p>
            <div className="gr-call-row">
              <button type="button" autoFocus className="btn btn-secondary btn-sm gr-danger" onClick={() => { autoDepth(t, c.players); setConfirmReset(false); update("Depth chart reset to best available."); }}>Reset all positions</button>
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => setConfirmReset(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn btn-secondary" onClick={() => setConfirmReset(true)}>Auto-fill depth chart</button>
        )}
      </Panel>
      <Panel title={`${slot} · ${SLOT_STARTERS[slot]} starter${SLOT_STARTERS[slot] > 1 ? "s" : ""}`}>
        <p className="meta">
          Drag a row, or use the arrow buttons, to reorder. Starters are above the line. On game day the engine walks this list from the top and uses the first healthy players; injured, practice-squad and retired players are skipped, and if the list runs short the best available player at a matching position fills in. Changes apply right away and save with your career.
        </p>
        <p className="sr-only" role="status" aria-live="polite">{note}</p>
        {ids.length === 0 && <p className="gr-empty">Nobody is listed at {slot}. Add a player below or auto-fill the depth chart.</p>}
        <ol className="gr-dnd">
          {ids.map((id, i) => {
            const p = c.players[id];
            if (!p) return null;
            return (
              <li
                key={id}
                draggable
                onDragStart={() => setDrag(i)}
                onDragEnd={() => { setDrag(null); setOver(null); }}
                onDragOver={(e) => { e.preventDefault(); if (over !== i) setOver(i); }}
                onDrop={() => { if (drag !== null && drag !== i) move(drag, i); setDrag(null); setOver(null); }}
                className={`${i === SLOT_STARTERS[slot] - 1 ? "is-cut " : ""}${drag === i ? "is-drag " : ""}${over === i && drag !== null && drag !== i ? "is-over" : ""}`}
              >
                <GripVertical size={16} className="meta" aria-hidden="true" />
                <span className="num meta">{i + 1}</span>
                <span>{p.pos}</span>
                <PlayerLink p={p} />
                <Ovr p={p} />
                {schemeFit(p, t.offScheme, t.defBase) !== 0 && <span className="meta">fit {schemeFit(p, t.offScheme, t.defBase) > 0 ? "+" : ""}{schemeFit(p, t.offScheme, t.defBase)}</span>}
                {(p.injury || p.ps) && <span className="gr-inj">{p.ps ? "Practice squad (won't play)" : `${injuryTag(p)} (skipped)`}</span>}
                <span className="gr-dnd-btns">
                  <button type="button" className="btn btn-quiet btn-sm" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Move ${p.last} up`}>↑</button>
                  <button type="button" className="btn btn-quiet btn-sm" disabled={i === ids.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move ${p.last} down`}>↓</button>
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => { t.depth[slot] = ids.filter((x) => x !== id); update(); }} aria-label={`Remove ${p.last} from ${slot}`}>×</button>
                </span>
              </li>
            );
          })}
        </ol>
        <h3>Add to {slot}</h3>
        {(() => {
          const pool = eligible.filter((p) => !ids.includes(p.id)).sort((a, b) => ovr(b) - ovr(a)).slice(0, 10);
          if (!pool.length) return <p className="gr-empty">Every eligible player is already listed.</p>;
          return (
            <ul className="gr-list">
              {pool.map((p) => (
                <li key={p.id}>
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => add(p.id)} aria-label={`Add ${fullName(p)} to ${slot}`}>Add</button> {p.pos} <span className="gr-wrap">{fullName(p)}</span> <Ovr p={p} />{p.injury && <span className="gr-inj"> {injuryTag(p)}</span>}
                </li>
              ))}
            </ul>
          );
        })()}
      </Panel>
    </div>
  );
}

export function GamePlan() {
  const { c, update } = useGm();
  const t = userTeam(c);
  const r = teamRating(t, c.players);
  const slider = (key: "passRatio" | "aggression" | "blitz" | "tempo", label: string, lo: string, hi: string) => (
    <label className="gr-slider">
      <span>{label}</span>
      <span className="meta">{lo}</span>
      <input type="range" min={0} max={100} value={t.plan[key]} onChange={(e) => { t.plan[key] = Number(e.target.value); update(); }} />
      <span className="meta">{hi}</span>
      <span className="num">{t.plan[key]}</span>
    </label>
  );
  return (
    <div className="gr-grid2">
      <Panel title="Schemes">
        <p className="meta">Players who fit the scheme play up to 3 points better.</p>
        <h3>Offense</h3>
        <Seg label="Offensive scheme" value={t.offScheme} options={OFF_SCHEMES.map((x) => [x, x])} onChange={(v) => { t.offScheme = v; update(); }} />
        <h3>Defensive front</h3>
        <Seg label="Defensive front" value={t.defBase} options={DEF_BASES.map((x) => [x, x])} onChange={(v) => { t.defBase = v; autoDepth(t, c.players); update(); }} />
        <h3>Coverage tendency</h3>
        <Seg label="Coverage" value={t.coverage} options={COVERAGES.map((x) => [x, x])} onChange={(v) => { t.coverage = v; update(); }} />
        <dl className="gr-ratings">
          <div><dt className="meta">Offense</dt><dd><Ovr value={r.off} /></dd></div>
          <div><dt className="meta">Defense</dt><dd><Ovr value={r.def} /></dd></div>
          <div><dt className="meta">Special teams</dt><dd><Ovr value={r.st} /></dd></div>
        </dl>
      </Panel>
      <Panel title="Game plan">
        {slider("passRatio", "Run / pass", "Run", "Pass")}
        {slider("aggression", "4th down", "Safe", "Aggressive")}
        {slider("blitz", "Blitz", "Rarely", "Often")}
        {slider("tempo", "Tempo", "Slow", "Fast")}
        <h3>Two-point conversions</h3>
        <Seg label="Two-point policy" value={t.plan.twoPoint} options={[["Never", "Never"], ["Situational", "Chart"], ["Always", "Always"]]} onChange={(v) => { t.plan.twoPoint = v; update(); }} />
        <h3>Play calling on game day</h3>
        <Seg label="Coach mode" value={c.coachMode ? "on" : "off"} options={[["on", "I call the plays"], ["off", "Coordinators call"]]} onChange={(v) => { c.coachMode = v === "on"; update(); }} />
      </Panel>
      <Panel title="Practice">
        <h3>Weekly focus</h3>
        <Seg label="Training focus" value={c.training.focus} options={(["Balanced", "Offense", "Defense", "Rookies", "Conditioning"] as const).map((x) => [x, x])} onChange={(v) => { c.training.focus = v; update(); }} />
        <h3>Intensity</h3>
        <Seg label="Intensity" value={c.training.intensity} options={(["Light", "Normal", "Hard"] as const).map((x) => [x, x])} onChange={(v) => { c.training.intensity = v; update(); }} />
        <p className="meta">Hard practices speed up development and raise the injury risk. Conditioning keeps legs fresh.</p>
      </Panel>
    </div>
  );
}

export function Staff() {
  const { c, update } = useGm();
  const t = userTeam(c);
  const offseason = OFFSEASON.includes(c.phase);
  const [hiring, setHiring] = useState<number | null>(null);
  const target = hiring !== null ? c.coachPool.find((x) => x.id === hiring) : undefined;
  const replaced = target ? t.staff[target.role] : undefined;
  return (
    <div className="gr-grid2">
      <Panel title="Your staff">
        <TableScroll label="Your coaching staff">
        <table className="gr-table">
          <thead><tr><th>Role</th><th>Coach</th><th className="num">Rating</th><th className="num">Dev</th><th>Scheme</th><th className="num">Salary</th></tr></thead>
          <tbody>
            {STAFF_ROLES.map((r) => {
              const co = t.staff[r];
              return (
                <tr key={r}>
                  <td>{r}</td>
                  <td className="gr-wrap">{co?.name ?? <span className="meta">Vacant</span>}</td>
                  <td className="num">{co ? <Ovr value={co.rating} /> : "—"}</td>
                  <td className="num">{co ? `+${co.dev}` : "—"}</td>
                  <td className="meta">{co?.scheme ?? ""}</td>
                  <td className="num">{co ? money(co.salary) : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </TableScroll>
        <p className="meta">Coordinators lift their side of the ball on game day. Position coaches add to development every offseason. A new OC or DC brings his scheme.</p>
      </Panel>
      <Panel title="Available coaches">
        {!offseason && <p className="meta">Hiring opens in the offseason. Until then the Hire buttons stay off.</p>}
        {target && (
          <div className="gr-confirm" role="alertdialog" aria-label="Confirm hire">
            <p>
              Hire {target.name} as {target.role} for {money(target.salary)}?{replaced ? ` ${replaced.name} leaves and goes back to the available pool.` : ""}
              {(target.role === "OC" || target.role === "DC") && target.scheme ? ` Your ${target.role === "OC" ? "offensive scheme" : "defensive front"} changes to ${target.scheme}.` : ""}
            </p>
            <div className="gr-call-row">
              <button type="button" autoFocus className="btn btn-secondary btn-sm" onClick={() => { const id = target.id; setHiring(null); update(hireCoach(c, id)); }}>Confirm hire</button>
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => setHiring(null)}>Cancel</button>
            </div>
          </div>
        )}
        {c.coachPool.length === 0 && <p className="gr-empty">No coaches are available to hire right now.</p>}
        <TableScroll label="Available coaches">
        <table className="gr-table">
          <thead><tr><th>Role</th><th>Coach</th><th className="num">Rating</th><th className="num">Dev</th><th>Scheme</th><th><span className="sr-only">Hire</span></th></tr></thead>
          <tbody>
            {c.coachPool.slice().sort((a, b) => a.role.localeCompare(b.role) || b.rating - a.rating).map((co) => (
              <tr key={co.id}>
                <td>{co.role}</td>
                <td>{co.name} <span className="meta">{co.age}</span></td>
                <td className="num"><Ovr value={co.rating} /></td>
                <td className="num">+{co.dev}</td>
                <td className="meta">{co.scheme ?? ""}</td>
                <td><button type="button" className="btn btn-quiet btn-sm" disabled={!offseason} title={offseason ? undefined : "Hiring opens in the offseason"} aria-label={`Hire ${co.name} as ${co.role}`} onClick={() => setHiring(co.id)}>Hire</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        </TableScroll>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function PlayerCard({ id, onClose }: { id: number; onClose: () => void }) {
  const { c } = useGm();
  if (!c.players[id]) {
    return (
      <GDialog title="Player not found" onClose={onClose}>
        <p className="gr-empty">This player is no longer in the league database.</p>
      </GDialog>
    );
  }
  return <PlayerCardBody id={id} onClose={onClose} />;
}

function PlayerCardBody({ id, onClose }: { id: number; onClose: () => void }) {
  const { c, update } = useGm();
  const p = c.players[id];
  const [msg, setMsg] = useState("");
  const [cutOpen, setCutOpen] = useState(false);
  const mine = p.teamId === c.userTeam;
  const keys = useMemo(() => {
    const w = OVR_WEIGHTS[p.pos];
    const main = (Object.keys(w) as AttrKey[]).sort((a, b) => (w[b] ?? 0) - (w[a] ?? 0));
    return [...main, ...(["spd", "str", "agi", "awr"] as AttrKey[]).filter((k) => !main.includes(k))];
  }, [p.pos]);
  const act = (m: string) => {
    setMsg(m);
    update(m);
  };
  const season = c.seasonStats[p.id];
  const statRow = (s: StatLine) =>
    p.pos === "QB" ? `${s.pCmp}/${s.pAtt}, ${s.pYds} yds, ${s.pTd} TD, ${s.pInt} INT, ${passerRating(s)} rtg` :
    ["RB", "FB"].includes(p.pos) ? `${s.rAtt} car, ${s.rYds} yds, ${s.rTd} TD · ${s.rec} rec, ${s.recYds} yds` :
    ["WR", "TE"].includes(p.pos) ? `${s.rec} rec, ${s.recYds} yds, ${s.recTd} TD` :
    ["K"].includes(p.pos) ? `${s.fgm}/${s.fga} FG, ${s.xpm}/${s.xpa} XP` :
    p.pos === "P" ? `${s.punts} punts, ${s.punts ? (s.puntYds / s.punts).toFixed(1) : 0} avg` :
    `${s.tkl} tkl, ${s.sck} sck, ${s.dInt} INT, ${s.pd} PD, ${s.ff} FF`;
  const [talking, setTalking] = useState(false);
  const canExtend = mine && (p.contract.years.length <= 2 || c.phase === "resign") && !p.ps;
  return (
    <GDialog title={`${p.first} ${p.last}`} onClose={onClose}>
      <div className="gr-card-head">
        <Ovr p={p} />
        <div>
          <p>
            {p.pos} · {p.archetype} · #{p.num} · Age {p.age} · {p.yrs === 0 ? "Rookie" : `${p.yrs} yrs pro`} · {p.college}
          </p>
          <p className="meta">
            {p.teamId !== null ? `${c.teams[p.teamId].city} ${c.teams[p.teamId].name}${p.ps ? " (practice squad)" : ""}` : p.retired ? "Retired" : "Free agent"} · Development: {p.dev} · Morale {p.morale}
            {p.draft ? ` · Drafted ${p.draft.year} R${p.draft.round} #${p.draft.pick}` : ""}
          </p>
          {(() => {
            const team = p.teamId !== null ? c.teams[p.teamId] : null;
            const fit = team ? schemeFit(p, team.offScheme, team.defBase) : 0;
            return team ? <p className="meta">Scheme fit ({p.pos in OFF_POS ? team.offScheme : team.defBase}): {fit > 0 ? `+${fit}` : fit === 0 ? "neutral" : fit}</p> : null;
          })()}
          {p.injury && <p className="gr-inj">{injuryTag(p)}: {p.injury.name}, {p.injury.weeks} wk{p.injury.ir ? " (injured reserve)" : ""} <span className={`gr-sev is-${severityOf(p)}`}>{SEVERITY_LABEL[severityOf(p)]}</span></p>}
          {hurtOf(p) && <p className="gr-inj">Playing through {hurtOf(p)!.name.toLowerCase()}: -{hurtOf(p)!.penalty} to ratings for {hurtOf(p)!.weeks} more wk</p>}
        </div>
      </div>
      <div className="gr-attrs">
        {keys.map((k) => (
          <div key={k} className="gr-attr">
            <span className="meta">{ATTR_LABELS[k]}</span>
            <span className="gr-bar"><i style={{ width: `${p.attrs[k]}%` }} /></span>
            <span className="num">{p.attrs[k]}</span>
          </div>
        ))}
      </div>
      {p.contract.years.length === 0 && <p className="meta">No contract on file.</p>}
      {p.contract.years.length > 0 && (
        <TableScroll label="Contract">
        <table className="gr-table gr-table-tight">
          <thead><tr><th>Contract</th>{p.contract.years.map((_, i) => <th key={i} className="num">{c.year + i + (OFFSEASON.includes(c.phase) && c.phase !== "resign" ? 1 : 0)}</th>)}</tr></thead>
          <tbody>
            <tr><td>Cap hit</td>{p.contract.years.map((y, i) => <td key={i} className="num">{money(y.cap)}</td>)}</tr>
            <tr><td>Guaranteed</td>{p.contract.years.map((y, i) => <td key={i} className="num">{money(y.guar)}</td>)}</tr>
          </tbody>
        </table>
        </TableScroll>
      )}
      {!season && p.career.length === 0 && <p className="meta">No games played yet.</p>}
      {(season || p.career.length > 0) && (
        <TableScroll label="Production">
        <table className="gr-table gr-table-tight">
          <thead><tr><th>Year</th><th>Team</th><th className="num">GP</th><th>Stats</th></tr></thead>
          <tbody>
            {season && <tr><td>{c.year}</td><td>{p.teamId !== null ? c.teams[p.teamId].abbr : ""}</td><td className="num">{season.gp}</td><td>{statRow(season)}</td></tr>}
            {p.career.slice().reverse().map((x) => {
              const s = fullStats(x.stats);
              return <tr key={x.year}><td>{x.year}</td><td>{x.teamId >= 0 ? c.teams[x.teamId].abbr : ""}</td><td className="num">{s.gp}</td><td>{statRow(s)}</td></tr>;
            })}
          </tbody>
        </table>
        </TableScroll>
      )}
      {p.awards.length > 0 && <p className="meta">Awards: {p.awards.join(" · ")}</p>}
      {mine && (
        <div className="gr-call-row">
          {canExtend && <button type="button" className="btn btn-primary btn-sm" aria-expanded={talking} onClick={() => setTalking(!talking)}>{p.contract.years.length <= 1 ? "Negotiate re-sign" : "Negotiate extension"}</button>}
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => act(restructure(c, p.id))}>Restructure</button>
          {c.phase === "resign" && p.contract.years.length === 1 && <button type="button" className="btn btn-secondary btn-sm" onClick={() => act(franchiseTag(c, p.id))}>Franchise tag</button>}
          {p.injury && !p.injury.ir && <button type="button" className="btn btn-secondary btn-sm" onClick={() => act(toggleIR(c, p.id))}>Place on IR</button>}
          {p.injury && !p.injury.ir && severityOf(p) !== "season" && <button type="button" className="btn btn-secondary btn-sm" onClick={() => act(playThrough(c, p.id))}>Play through it</button>}
          <button type="button" className="btn btn-quiet btn-sm gr-danger" onClick={() => setCutOpen(true)}>Release</button>
        </div>
      )}
      {mine && talking && canExtend && <NegotiationPanel playerId={p.id} onResult={(m, signed) => { setMsg(m); update(signed ? m : undefined); if (signed) setTalking(false); }} />}
      {cutOpen && (
        <div className="gr-confirm">
          <p>Release {fullName(p)}? Guaranteed money left: {money(p.contract.years.reduce((s, y) => s + y.guar, 0))}.</p>
          <div className="gr-call-row">
            <button type="button" className="btn btn-secondary btn-sm gr-danger" onClick={() => { act(cutPlayer(c, p.id, false)); onClose(); }}>Release now</button>
            {p.contract.years.length > 1 && <button type="button" className="btn btn-secondary btn-sm" onClick={() => { act(cutPlayer(c, p.id, true)); onClose(); }}>Release, post-June 1</button>}
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => setCutOpen(false)}>Keep him</button>
          </div>
        </div>
      )}
      {msg && <p className="gr-msg" role="status">{msg}</p>}
    </GDialog>
  );
}

interface Exchange { who: "You" | "Agent"; text: string }

/** Back-and-forth contract talks: sliders for your offer, the agent's ask, a mood meter, three rounds. */
export function NegotiationPanel({ playerId, onResult }: { playerId: number; onResult?: (message: string, signed: boolean) => void }) {
  const { c } = useGm();
  const p = c.players[playerId];
  const n = c.negotiations?.[playerId] ?? openNegotiation(c, playerId);
  const [offer, setOffer] = useState<Terms>(() => ({ years: n.ask.years, perYear: Math.max(0.5, Math.round(n.ask.perYear * 0.9 * 10) / 10), guar: n.ask.guar }));
  const [history, setHistory] = useState<Exchange[]>([]);
  const [, setTick] = useState(0);
  const open = n.status === "open";
  const send = () => {
    const t = `${offer.years} yr, ${money(offer.perYear)}/yr, ${Math.round(offer.guar * 100)}% guaranteed`;
    const r = counter(c, playerId, offer);
    setHistory((h) => [...h, { who: "You", text: t }, { who: "Agent", text: r.message }]);
    if (r.status === "open") setOffer((o) => ({ ...o, years: r.ask.years }));
    setTick((x) => x + 1);
    onResult?.(r.message, r.status === "signed");
  };
  const meterLabel = n.mood >= 70 ? "Eager" : n.mood >= 45 ? "Open" : n.mood >= 20 ? "Irritated" : "About to walk";
  return (
    <div className="gr-nego" role="group" aria-label={`Contract talks with ${fullName(p)}`}>
      <div className="gr-nego-head">
        <strong>{fullName(p)}</strong>
        <span className="meta">Round {Math.min(n.round + (open ? 1 : 0), MAX_ROUNDS)} of {MAX_ROUNDS}</span>
      </div>
      <dl className="gr-nego-ask">
        <dt>Agent asks</dt>
        <dd>{n.ask.years} yr · {money(n.ask.perYear)}/yr · {Math.round(n.ask.guar * 100)}% guaranteed</dd>
      </dl>
      <div className="gr-nego-mood">
        <span className="meta" id={`mood-${playerId}`}>Mood: {meterLabel}</span>
        <span className="gr-bar" role="meter" aria-labelledby={`mood-${playerId}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={n.mood}><i className={n.mood < 30 ? "is-low" : ""} style={{ width: `${n.mood}%` }} /></span>
        <span className="num">{n.mood}</span>
      </div>
      {n.status === "walked" && <p className="gr-msg" role="status">{fullName(p)} walked away. He will not negotiate with you for the rest of the offseason.</p>}
      {n.status === "signed" && <p className="gr-msg" role="status">Signed.</p>}
      {open && (
        <div className="gr-nego-fields">
          <label>Years <strong className="num">{offer.years}</strong>
            <input type="range" min={1} max={6} step={1} value={offer.years} onChange={(e) => setOffer({ ...offer, years: Number(e.target.value) })} />
          </label>
          <label>Per year <strong className="num">{money(offer.perYear)}</strong>
            <input type="range" min={0.5} max={Math.max(10, Math.ceil(n.ask.perYear * 1.6))} step={0.1} value={offer.perYear} onChange={(e) => setOffer({ ...offer, perYear: Number(e.target.value) })} />
          </label>
          <label>Guaranteed <strong className="num">{Math.round(offer.guar * 100)}%</strong>
            <input type="range" min={0} max={100} step={5} value={Math.round(offer.guar * 100)} onChange={(e) => setOffer({ ...offer, guar: Number(e.target.value) / 100 })} />
          </label>
          <div className="gr-call-row">
            <button type="button" className="btn btn-primary" onClick={send}>Send offer</button>
            <button type="button" className="btn btn-quiet" onClick={() => setOffer({ years: n.ask.years, perYear: n.ask.perYear, guar: n.ask.guar })}>Match ask</button>
          </div>
        </div>
      )}
      {history.length > 0 && (
        <ol className="gr-nego-log" aria-label="Offers so far">
          {history.map((h, i) => <li key={i}><span className="meta">{h.who}</span> <span className="gr-wrap">{h.text}</span></li>)}
        </ol>
      )}
    </div>
  );
}

export type { Player };
