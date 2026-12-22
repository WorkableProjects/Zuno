import { useMemo, useState } from "react";
import { applyEdit, become, GOALS, RECORD_KEYS, type GodEdit } from "../gmGod";
import { fullName, ovr } from "../gmPlayers";
import { teamPlayers } from "../gmLeague";
import { ATTR_LABELS, POSITIONS, STAFF_ROLES, type Career, type StaffRole } from "../gmTypes";
import { validateRules } from "../gmRules";
import { Ask, Btn, Field, Slab, Title } from "./parts";
import { useGm } from "../screens/ui";
import "./god.css";

type Section = "Players" | "Teams" | "Staff" | "Money" | "League";

export function GodScreen({ startPlayer }: { startPlayer?: number }) {
  const { c, update } = useGm();
  const [section, setSection] = useState<Section>("Players");
  const [undo, setUndo] = useState<Career[]>([]);
  const [message, setMessage] = useState("");
  const [bad, setBad] = useState(false);

  const apply = (edit: GodEdit) => {
    const before = JSON.parse(JSON.stringify(c)) as Career;
    const r = applyEdit(c, edit);
    if (!r.ok) { setBad(true); setMessage(r.reason); return false; }
    setUndo((x) => [...x.slice(-19), before]);
    become(c, r.career);
    setBad(false);
    setMessage(r.message + (r.notes.length ? ` ${r.notes.join(" ")}` : ""));
    update(r.message);
    return true;
  };
  const undoEdit = () => {
    const before = undo[undo.length - 1];
    if (!before) return;
    become(c, before);
    setUndo((x) => x.slice(0, -1));
    setBad(false);
    setMessage("Last session edit undone.");
    update("God Mode edit undone");
  };

  if (!c.god?.on) return <div className="gx-page"><Title>God Mode</Title><p>God Mode is off. Enable it from Options.</p></div>;
  return (
    <div className="gx-page gx-god">
      <Title note={<span className="gx-god-mark">God Mode</span>}>Career editor</Title>
      <nav className="gx-god-tabs" aria-label="God Mode sections">
        {(["Players", "Teams", "Staff", "Money", "League"] as Section[]).map((x) => <button key={x} type="button" role="tab" aria-selected={section === x} onClick={() => setSection(x)}>{x}</button>)}
      </nav>
      <div className="gx-god-actions">
        <Btn small look="quiet" onClick={() => apply({ op: "heal.all" })}>Heal everyone</Btn>
        <Btn small look="quiet" onClick={() => apply({ op: "morale.max" })}>Max morale</Btn>
        <Btn small look="quiet" onClick={() => apply({ op: "team.max", id: c.userTeam })}>Max my team</Btn>
        <Btn small look="quiet" disabled={!undo.length} onClick={undoEdit}>Undo</Btn>
      </div>
      {message && <p className={bad ? "gx-verdict is-bad" : "gx-verdict is-good"} role={bad ? "alert" : "status"}>{message}</p>}
      {section === "Players" && <Players c={c} apply={apply} startPlayer={startPlayer} />}
      {section === "Teams" && <Teams c={c} apply={apply} />}
      {section === "Staff" && <Staff c={c} apply={apply} />}
      {section === "Money" && <Money c={c} apply={apply} />}
      {section === "League" && <League c={c} apply={apply} />}
    </div>
  );
}

function Players({ c, apply, startPlayer }: { c: Career; apply: (e: GodEdit) => boolean; startPlayer?: number }) {
  const [q, setQ] = useState("");
  const [team, setTeam] = useState("-1");
  const [selected, setSelected] = useState<number>(startPlayer ?? Object.values(c.players).find((p) => p.teamId === c.userTeam)?.id ?? 0);
  const [confirm, setConfirm] = useState<"delete" | "retire" | null>(null);
  const p = c.players[selected];
  const needle = q.trim().toLowerCase();
  const list = useMemo(() => Object.values(c.players).filter((p) => team === "-1" || (team === "fa" ? p.teamId === null : p.teamId === Number(team))).filter((p) => !needle || `${p.first} ${p.last} ${p.pos} ${p.num} ${p.archetype}`.toLowerCase().includes(needle)).sort((a, b) => `${a.last} ${a.first}`.localeCompare(`${b.last} ${b.first}`)), [c.players, q, team]);

  const set = (patch: Record<string, unknown>) => apply({ op: "player.set", id: selected, patch: patch as never });
  const move = (value: string) => value === "fa" ? apply({ op: "player.move", id: selected, to: "fa" }) : value === "draft" ? apply({ op: "player.move", id: selected, to: "draft" }) : apply({ op: "player.move", id: selected, to: { team: Number(value) } });

  return (
    <div className="gx-god-layout">
      <Slab title="All players" className="gx-god-list">
        <div className="gx-god-filters">
          <Field label="Search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, position or number" /></Field>
          <Field label="Team"><select value={team} onChange={(e) => setTeam(e.target.value)}><option value="-1">All</option><option value="fa">Free agents</option>{c.teams.map((t) => <option key={t.id} value={t.id}>{t.city} {t.name}</option>)}</select></Field>
        </div>
        <div className="gx-god-player-list" role="listbox" aria-label="Players">
          {list.map((x) => <button key={x.id} type="button" role="option" aria-selected={x.id === selected} onClick={() => { setSelected(x.id); setConfirm(null); }}><span><b>{fullName(x)}</b><i>{x.teamId === null ? "Free agent" : c.teams[x.teamId]?.abbr} · #{x.num}</i></span><b>{ovr(x)}</b></button>)}
          {!list.length && <p className="gx-empty">No players match.</p>}
        </div>
      </Slab>
      {p && (
        <Slab title={`Edit ${fullName(p)}`} aside={<span>{p.pos} · {ovr(p)} overall</span>} className="gx-god-editor">
          <div className="gx-god-grid">
            <Field label="First name"><input key={p.id} defaultValue={p.first} onBlur={(e) => e.target.value !== p.first && set({ first: e.target.value })} /></Field>
            <Field label="Last name"><input key={p.id} defaultValue={p.last} onBlur={(e) => e.target.value !== p.last && set({ last: e.target.value })} /></Field>
            <Field label="Position"><select key={p.id} defaultValue={p.pos} onChange={(e) => set({ pos: e.target.value })}>{POSITIONS.map((x) => <option key={x}>{x}</option>)}</select></Field>
            <Field label="Age"><input key={p.id} type="number" min={18} max={50} defaultValue={p.age} onBlur={(e) => set({ age: Number(e.target.value) })} /></Field>
            <Field label="Jersey number"><input key={p.id} type="number" min={0} max={99} defaultValue={p.num} onBlur={(e) => set({ num: Number(e.target.value) })} /></Field>
            <Field label="Morale"><input key={p.id} type="number" min={0} max={100} defaultValue={p.morale} onBlur={(e) => set({ morale: Number(e.target.value) })} /></Field>
            <Field label="Potential"><input key={p.id} type="number" min={1} max={99} defaultValue={p.pot} onBlur={(e) => set({ pot: Number(e.target.value) })} /></Field>
            <Field label="College"><input key={p.id} maxLength={40} defaultValue={p.college} onBlur={(e) => set({ college: e.target.value })} /></Field>
          </div>
          <div className="gx-god-grid gx-god-ratings">
            {(Object.keys(ATTR_LABELS) as Array<keyof typeof ATTR_LABELS>).map((key) => <Field key={key} label={ATTR_LABELS[key]}><input type="number" min={1} max={99} key={`${p.id}-${key}`} defaultValue={p.attrs[key]} onBlur={(e) => set({ attrs: { [key]: Number(e.target.value) } })} /></Field>)}
          </div>
          <div className="gx-god-actions">
            <Btn small onClick={() => apply({ op: "player.overall", id: p.id, target: 99 })}>Max overall</Btn>
            <Btn small onClick={() => apply({ op: "player.duplicate", id: p.id, to: p.teamId === null ? "fa" : { team: p.teamId, ps: p.ps } })}>Duplicate</Btn>
            <Field label="Move"><select value={p.teamId === null ? "fa" : String(p.teamId)} onChange={(e) => move(e.target.value)}><option value="fa">Free agency</option><option value="draft">Draft class</option>{c.teams.map((t) => <option key={t.id} value={t.id}>{t.city} {t.name}</option>)}</select></Field>
            <Btn small look="bad" onClick={() => setConfirm("retire")}>Retire</Btn>
            <Btn small look="bad" onClick={() => setConfirm("delete")}>Delete</Btn>
          </div>
          {confirm === "retire" && <Ask label="Retire player" bad yes="Retire" onNo={() => setConfirm(null)} onYes={() => { apply({ op: "player.retire", id: p.id }); setConfirm(null); }}><p>Retire {fullName(p)}? This cannot be undone in this session.</p></Ask>}
          {confirm === "delete" && <Ask label="Delete player" bad yes="Delete" onNo={() => setConfirm(null)} onYes={() => { apply({ op: "player.delete", id: p.id }); setConfirm(null); }}><p>Delete {fullName(p)}? Referenced careers may retain him as a retired record.</p></Ask>}
        </Slab>
      )}
    </div>
  );
}

function Teams({ c, apply }: { c: Career; apply: (e: GodEdit) => boolean }) {
  const [id, setId] = useState(c.userTeam);
  const t = c.teams[id];
  const set = (patch: Record<string, unknown>) => apply({ op: "team.set", id, patch: patch as never });
  return (
    <Slab title={`Team: ${t.city} ${t.name}`}>
      <Field label="Choose team"><select value={id} onChange={(e) => setId(Number(e.target.value))}>{c.teams.map((x) => <option key={x.id} value={x.id}>{x.city} {x.name}</option>)}</select></Field>
      <div className="gx-god-grid">
        <Field label="City"><input key={id} defaultValue={t.city} onBlur={(e) => set({ city: e.target.value })} /></Field>
        <Field label="Name"><input key={id} defaultValue={t.name} onBlur={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Abbreviation"><input key={id} maxLength={4} defaultValue={t.abbr} onBlur={(e) => set({ abbr: e.target.value })} /></Field>
        <Field label="Stadium"><input key={id} defaultValue={t.stadium} onBlur={(e) => set({ stadium: e.target.value })} /></Field>
        <Field label="Primary colour"><input key={id} type="color" defaultValue={t.colors[0]} onBlur={(e) => set({ colors: [e.target.value, t.colors[1]] })} /></Field>
        <Field label="Secondary colour"><input key={id} type="color" defaultValue={t.colors[1]} onBlur={(e) => set({ colors: [t.colors[0], e.target.value] })} /></Field>
        <label className="gx-god-check"><input type="checkbox" checked={t.dome} onChange={(e) => set({ dome: e.target.checked })} /> Dome</label>
        <Field label="Owner patience"><input key={id} type="number" min={0} max={100} defaultValue={t.ownerPatience} onBlur={(e) => set({ ownerPatience: Number(e.target.value) })} /></Field>
      </div>
      <div className="gx-god-actions"><Btn small onClick={() => apply({ op: "team.control", id })}>Take control</Btn><Btn small look="quiet" onClick={() => apply({ op: "team.depth", id })}>Rebuild depth chart</Btn><Btn small look="quiet" onClick={() => apply({ op: "team.max", id })}>Max team</Btn></div>
    </Slab>
  );
}

function Staff({ c, apply }: { c: Career; apply: (e: GodEdit) => boolean }) {
  const [id, setId] = useState<number>(() => c.teams[c.userTeam].staff.OC?.id ?? c.coachPool[0]?.id ?? 0);
  const coach = (() => { for (const t of c.teams) for (const r of STAFF_ROLES) if (t.staff[r]?.id === id) return t.staff[r]; return c.coachPool.find((x) => x.id === id); })();
  if (!coach) return <Slab title="Staff"><p className="gx-empty">No coach is available.</p></Slab>;
  const set = (patch: Record<string, unknown>) => apply({ op: "coach.set", id, patch: patch as never });
  return (
    <Slab title={`Coach: ${coach.name}`}>
      <Field label="Choose coach"><select value={id} onChange={(e) => setId(Number(e.target.value))}>{c.coachPool.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.role}</option>)}{c.teams.flatMap((t) => STAFF_ROLES.filter((r) => t.staff[r]).map((r) => <option key={`${t.id}-${r}`} value={t.staff[r]!.id}>{t.city} {t.name} · {t.staff[r]!.name} · {r}</option>))}</select></Field>
      <div className="gx-god-grid">
        <Field label="Name"><input key={id} defaultValue={coach.name} onBlur={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Role"><select key={id} defaultValue={coach.role} onChange={(e) => set({ role: e.target.value as StaffRole })}>{STAFF_ROLES.map((r) => <option key={r}>{r}</option>)}</select></Field>
        <Field label="Rating"><input key={id} type="number" min={40} max={99} defaultValue={coach.rating} onBlur={(e) => set({ rating: Number(e.target.value) })} /></Field>
        <Field label="Development"><input key={id} type="number" min={0} max={5} defaultValue={coach.dev} onBlur={(e) => set({ dev: Number(e.target.value) })} /></Field>
        <Field label="Salary"><input key={id} type="number" min={0} max={50} defaultValue={coach.salary} onBlur={(e) => set({ salary: Number(e.target.value) })} /></Field>
        <Field label="Age"><input key={id} type="number" min={25} max={90} defaultValue={coach.age} onBlur={(e) => set({ age: Number(e.target.value) })} /></Field>
      </div>
      <div className="gx-god-actions"><Btn small onClick={() => apply({ op: "coach.hire", id, team: c.userTeam })}>Hire to my team</Btn><Btn small look="quiet" onClick={() => apply({ op: "coach.fire", id })}>Fire</Btn><Btn small look="bad" onClick={() => apply({ op: "coach.delete", id })}>Delete</Btn></div>
    </Slab>
  );
}

function Money({ c, apply }: { c: Career; apply: (e: GodEdit) => boolean }) {
  const [team, setTeam] = useState(c.userTeam);
  const [cap, setCap] = useState(c.cap);
  const [relief, setRelief] = useState(c.god?.relief?.[team] ?? 0);
  return (
    <div className="gx-god-grid">
      <Slab title="League salary cap">
        <Field label="League cap ($M)"><input type="number" min={50} max={2000} value={cap} onChange={(e) => setCap(Number(e.target.value))} /></Field>
        <Btn small onClick={() => apply({ op: "career.set", patch: { cap } })}>Apply league cap</Btn>
        <label className="gx-god-check"><input type="checkbox" checked={c.rules?.salaryCap === false} onChange={(e) => { c.rules = validateRules({ ...c.rules, salaryCap: e.target.checked }); apply({ op: "career.set", patch: {} }); }} /> League salary cap off</label>
        <label className="gx-god-check"><input type="checkbox" checked={c.god?.noCap === true} onChange={(e) => apply({ op: "god.noCap", on: e.target.checked })} /> Unlimited cap for my team</label>
      </Slab>
      <Slab title="Team cap">
        <Field label="Team"><select value={team} onChange={(e) => { const id = Number(e.target.value); setTeam(id); setRelief(c.god?.relief?.[id] ?? 0); }}>{c.teams.map((t) => <option key={t.id} value={t.id}>{t.city} {t.name}</option>)}</select></Field>
        <Field label="Extra cap room ($M)"><input type="number" min={-500} max={1000} value={relief} onChange={(e) => setRelief(Number(e.target.value))} /></Field>
        <Btn small onClick={() => apply({ op: "team.relief", id: team, amount: relief })}>Apply cap room</Btn>
        <Field label="Dead cap year"><input type="number" min={0} max={500} defaultValue={c.deadCap[team]?.[0] ?? 0} onBlur={(e) => apply({ op: "team.deadCap", id: team, years: [Number(e.target.value), c.deadCap[team]?.[1] ?? 0, c.deadCap[team]?.[2] ?? 0] })} /></Field>
      </Slab>
    </div>
  );
}

function League({ c, apply }: { c: Career; apply: (e: GodEdit) => boolean }) {
  const [security, setSecurity] = useState(c.jobSecurity);
  const [points, setPoints] = useState(c.scoutPoints);
  const [goal, setGoal] = useState(c.goal);
  return (
    <div className="gx-god-grid">
      <Slab title="Career">
        <Field label="Job security"><input type="number" min={0} max={100} value={security} onChange={(e) => setSecurity(Number(e.target.value))} /></Field>
        <Field label="Scouting points"><input type="number" min={0} max={9999} value={points} onChange={(e) => setPoints(Number(e.target.value))} /></Field>
        <Field label="Goal"><select value={GOALS.includes(goal) ? goal : GOALS[0]} onChange={(e) => setGoal(e.target.value)}>{GOALS.map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Btn small onClick={() => apply({ op: "career.set", patch: { jobSecurity: security, scoutPoints: points, goal } })}>Apply career values</Btn>
      </Slab>
      <Slab title="Draft and records">
        <Btn small look="quiet" onClick={() => apply({ op: "prospects.reveal" })}>Reveal every prospect</Btn>
        <Field label="Record"><select id="gx-record-key" defaultValue={RECORD_KEYS[0]}>{RECORD_KEYS.map((x) => <option key={x}>{x}</option>)}</select></Field>
        <div className="gx-god-actions"><Btn small onClick={() => {
          const key = (document.getElementById("gx-record-key") as HTMLSelectElement)?.value;
          const p = teamPlayers(c.userTeam, c.players, true)[0];
          if (key && p) apply({ op: "record.set", key, value: 1, year: c.year, player: p.id });
        }}>Set example record to 1</Btn></div>
      </Slab>
    </div>
  );
}
