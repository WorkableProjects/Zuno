/** Every club's season, week by week. With God Mode on, a final can be rewritten and a game not yet played can be given its winner. */
import { ChevronLeft, ChevronRight, Pencil } from "lucide-react";
import { useState } from "react";
import { fateOf } from "../gmFate";
import { applyEdits, become, LIMITS, scoreLocked, type GodEdit } from "../gmGod";
import { kickoffAt } from "../gmSun";
import { gameSeed } from "../gmCareer";
import type { Career, ScheduledGame } from "../gmTypes";
import { useGm } from "../screens/ui";
import { Btn, Empty, Mark, Slab, Title, useShell } from "./parts";
import { roundLabel } from "./selectors";
import "./schedules.css";

export interface Row { week: number; round?: ScheduledGame["round"]; /** None on a bye. */ game?: ScheduledGame; /** The record after it, where it has been played. */ record: string }
/** One club's season: every week of the regular season, byes too, and then whatever playoff games it has. */
export function seasonOf(c: Pick<Career, "schedule">, team: number): Row[] {
  const mine = (g: ScheduledGame) => g.home === team || g.away === team;
  const weeks = [...new Set(c.schedule.filter((g) => !g.round).map((g) => g.week))].sort((a, b) => a - b);
  let w = 0, l = 0, t = 0;
  const rows: Row[] = weeks.map((week) => {
    const game = c.schedule.find((g) => !g.round && g.week === week && mine(g));
    if (!game?.result) return { week, game, record: "" };
    const [h, a] = game.result.score, us = game.home === team ? h - a : a - h;
    if (us > 0) w++; else if (us < 0) l++; else t++;
    return { week, game, record: `${w}-${l}${t ? `-${t}` : ""}` };
  });
  for (const game of c.schedule.filter((g) => g.round && mine(g)).sort((a, b) => a.week - b.week)) rows.push({ week: game.week, round: game.round, game, record: "" });
  return rows;
}

// What was there before, so an edit made here can be taken back. Kept with the career, so leaving the page does not lose it.
interface Step { name: string; year: number; id: number; result: ScheduledGame["result"]; winner: number | null }
const steps = new WeakMap<Career, Step[]>();
const picked = (c: Career, id: number) => (c.god?.fates?.year === c.year ? c.god.fates.games[id] ?? null : null);
export const changesHere = (c: Career) => (steps.get(c) ?? []).filter((s) => s.year === c.year);
/** Rewrites a final or names a winner, with God Mode's own edits. The reason it cannot be done comes back instead. */
export function editGame(c: Career, edit: Extract<GodEdit, { op: "game.score" | "fate.game" }>): { ok: boolean; text: string } {
  const g = c.schedule.find((x) => x.id === edit.id);
  if (!g) return { ok: false, text: "That game isn't on the schedule." };
  const was: Omit<Step, "name"> = { year: c.year, id: g.id, result: structuredClone(g.result), winner: picked(c, g.id) };
  const r = applyEdits(c, [edit]);
  if (!r.ok) return { ok: false, text: r.reason };
  become(c, r.career);
  steps.set(c, [...changesHere(c), { ...was, name: r.message }].slice(-20));
  return { ok: true, text: r.message };
}
/** Takes back the newest one. */
export function undoGame(c: Career): string | null {
  const list = changesHere(c), last = list.at(-1);
  if (!last) return null;
  const at = c.schedule.findIndex((g) => g.id === last.id), g = c.schedule[at];
  // The calendar may have moved on since: then the newer games rest on this result.
  if (g?.result) {
    const locked = scoreLocked(c, g);
    if (locked) return locked;
    c.schedule[at] = { ...g, result: last.result };
  } else if (g) {
    const r = applyEdits(c, [{ op: "fate.game", id: last.id, winner: last.winner }]);
    if (!r.ok) return r.reason;
    become(c, r.career);
  }
  steps.set(c, list.slice(0, -1));
  return `Undone: ${last.name}`;
}

const time = (hour: number) => { const h = Math.floor(hour), m = Math.round((hour - h) * 60); return `${h > 12 ? h - 12 : h}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`; };

export function Schedules() {
  const { c, update } = useGm(), { openGame } = useShell();
  const [team, setTeam] = useState(c.userTeam), [q, setQ] = useState(""), [open, setOpen] = useState<number | null>(null), [said, setSaid] = useState("");
  const clubs = [...c.teams].sort((a, b) => (a.id === c.userTeam ? -1 : b.id === c.userTeam ? 1 : `${a.city} ${a.name}`.localeCompare(`${b.city} ${b.name}`)));
  const words = q.trim().toLowerCase(), found = clubs.filter((t) => !words || `${t.city} ${t.name} ${t.abbr}`.toLowerCase().includes(words));
  const t = c.teams[team] ?? c.teams[c.userTeam], rows = seasonOf(c, t.id), god = !!c.god?.on, record = [...rows].reverse().find((r) => r.record)?.record ?? "0-0";
  const choose = (id: number) => { setTeam(id); setOpen(null); setSaid(""); };
  const step = (by: 1 | -1) => choose(clubs[(clubs.findIndex((x) => x.id === t.id) + by + clubs.length) % clubs.length].id);
  const done = (text: string) => { setSaid(text); setOpen(null); update(); };
  return (
    <div className="gx-page sch">
      <Title note={god && changesHere(c).length > 0 ? <Btn small onClick={() => { const x = undoGame(c); if (x) done(x); }}>Undo ({changesHere(c).length})</Btn> : undefined}>Schedules</Title>
      <div className="sch-pick">
        <Btn small look="quiet" onClick={() => step(-1)} aria-label="Previous team"><ChevronLeft size={18} aria-hidden="true" /></Btn>
        <h2 aria-live="polite"><Mark team={t} size={40} /><span>{t.city} {t.name}<small>{record}{t.id === c.userTeam ? ", your team" : ""}</small></span></h2>
        <Btn small look="quiet" onClick={() => step(1)} aria-label="Next team"><ChevronRight size={18} aria-hidden="true" /></Btn>
        <label className="gx-field"><span>Find a team</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </div>
      <ul className="sch-clubs" aria-label="Teams">
        {found.map((x) => <li key={x.id}><button type="button" aria-pressed={x.id === t.id} title={`${x.city} ${x.name}`} aria-label={`${x.city} ${x.name}`} onClick={() => choose(x.id)}><Mark team={x} size={30} /><span aria-hidden="true">{x.abbr}</span></button></li>)}
      </ul>
      {!found.length && <Empty>No team goes by that.</Empty>}
      <p className="sch-said" role="status">{said}</p>
      <Slab>
        <ol className="sch-weeks">
          {rows.map((r) => {
            const g = r.game, name = r.round ? roundLabel(g!) : `Week ${r.week}`;
            if (!g) return <li key={`w${r.week}`} className="is-bye"><b>{name}</b><span>Bye week</span></li>;
            const home = g.home === t.id, foe = c.teams[home ? g.away : g.home], res = g.result, us = res ? res.score[home ? 0 : 1] : 0, them = res ? res.score[home ? 1 : 0] : 0, fate = res ? null : fateOf(c, g);
            const locked = res ? scoreLocked(c, g) : null, slot = kickoffAt(gameSeed(c, g), g.week, g.round);
            return (
              <li key={g.id} data-now={g.week === c.week && !res ? "" : undefined}>
                <b>{name}</b>
                <span className="sch-foe"><small>{g.neutral ? "vs" : home ? "vs" : "at"}</small><Mark team={foe} size={30} /><span>{foe.city} {foe.name}<small>{g.neutral ? "Neutral field" : home ? "Home" : "Away"}</small></span></span>
                {res ? <button type="button" className={`sch-final ${us > them ? "is-w" : us < them ? "is-l" : ""}`} onClick={() => openGame(g)} aria-label={`${us > them ? "Won" : us < them ? "Lost" : "Tied"} ${us} to ${them}. Box score`}><b>{us > them ? "W" : us < them ? "L" : "T"}</b> {us}-{them}</button>
                  : <span className="sch-when">{time(slot.hour)}{fate !== null && <small>{c.teams[fate === 0 ? g.home : g.away].abbr} will win</small>}</span>}
                <span className="sch-record">{r.record}</span>
                {god && <Btn small look="quiet" aria-expanded={open === g.id} aria-label={res ? `Edit the score, ${name}` : `Decide the winner, ${name}`} onClick={() => setOpen(open === g.id ? null : g.id)}><Pencil size={15} aria-hidden="true" /></Btn>}
                {god && open === g.id && (res ? (locked ? <p className="sch-edit">{locked}</p> : <Score c={c} g={g} onDone={done} onNo={setSaid} />)
                  : <div className="sch-edit" role="group" aria-label="Who wins">{([[null, "Decide on the field"], [g.away, `${c.teams[g.away].name} win`], [g.home, `${c.teams[g.home].name} win`]] as const).map(([id, label]) => <Btn key={String(id)} small aria-pressed={picked(c, g.id) === id} onClick={() => { const x = editGame(c, { op: "fate.game", id: g.id, winner: id }); if (x.ok) done(x.text); else setSaid(x.text); }}>{label}</Btn>)}</div>)}
              </li>
            );
          })}
        </ol>
        {!rows.length && <Empty>No games are on the calendar yet.</Empty>}
      </Slab>
      {god && <p className="gx-dim">Changing a final changes records, streaks and seeding. Player stats stay as they were.</p>}
    </div>
  );
}

function Score({ c, g, onDone, onNo }: { c: Career; g: ScheduledGame; onDone: (text: string) => void; onNo: (text: string) => void }) {
  const [away, setAway] = useState(String(g.result!.score[1])), [home, setHome] = useState(String(g.result!.score[0]));
  return (
    <form className="sch-edit" onSubmit={(e) => { e.preventDefault(); const x = away.trim() && home.trim() ? editGame(c, { op: "game.score", id: g.id, home: Number(home), away: Number(away) }) : { ok: false, text: "Both sides need a score." }; (x.ok ? onDone : onNo)(x.text); }}>
      {([[c.teams[g.away].abbr, away, setAway], [c.teams[g.home].abbr, home, setHome]] as const).map(([abbr, v, set]) => <label key={abbr} className="gx-field"><span>{abbr}</span><input type="number" min={LIMITS.score[0]} max={LIMITS.score[1]} value={v} onChange={(e) => set(e.target.value)} /></label>)}
      <Btn small look="main" type="submit">Save the final</Btn>
    </form>
  );
}
