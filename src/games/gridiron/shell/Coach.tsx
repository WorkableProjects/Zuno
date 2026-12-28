/** The coach's office: the job, the goal, the owner, and the staff. */
import { BIG_GAME, bossOf } from "../gmWords";
import { useState } from "react";
import { hireCoach, OFFSEASON, userTeam } from "../gmCareer";
import { goalMet } from "../gmRecap";
import { STAFF_ROLES, type Coach, type StaffRole } from "../gmTypes";
import { coachIdentity, goalsSet } from "./living";
import { Ask, Btn, Delta, Empty, Mark, PlayerName, Rating, Ring, Scroller, Slab, Title, toneOf, useDeal } from "./parts";
import { cash, plural, recordOf, table } from "./selectors";
import { useGm } from "../screens/ui";

export const ROLE: Record<StaffRole, string> = { OC: "Offensive coordinator", DC: "Defensive coordinator", ST: "Special teams", QB: "Quarterbacks", RB: "Running backs", WR: "Receivers", OL: "Offensive line", DL: "Defensive line", LB: "Linebackers", DB: "Secondary" };

export function Office() {
  const { c, go } = useGm();
  const t = userTeam(c);
  const job = Math.round(c.jobSecurity);
  const st = table(c)[t.id];
  const inSeason = !OFFSEASON.includes(c.phase);
  const already = inSeason && goalMet(c.goal, st.w, false, false);
  const root = useDeal("", 70);
  const owner = c.inbox.filter((m) => m.kind === "owner");
  const goals = goalsSet(c);
  const titles = c.trophies.filter((x) => BIG_GAME.test(x.title)).length;
  const all = c.history.reduce((s, h) => [s[0] + h.userRecord[0], s[1] + h.userRecord[1], s[2] + h.userRecord[2]], [st.w * (inSeason ? 1 : 0), st.l * (inSeason ? 1 : 0), st.t * (inSeason ? 1 : 0)]);
  return (
    <div className="gx-page" ref={root}>
      <Title note={<span>{t.city} {t.name}</span>}>Coach {c.coachName === "Coach" ? "" : c.coachName}</Title>
      <div className="gx-office">
        <Slab className="gx-job" title="Job security">
          <div data-deal><Ring size={230} value={job} label={job >= 70 ? "Safe" : job >= 45 ? "Steady" : job >= 25 ? "Hot seat" : "In danger"} note={`${c.level ? "Patience" : "Owner patience"} ${t.ownerPatience} of 100`} tone={toneOf(job, 60, 30)} /></div>
          <p className="gx-dim">Wins raise it and losses cut it. {c.level ? "An impatient school" : "An impatient owner"} moves it further each week. At 5 or below when the season ends, you're out.</p>
        </Slab>
        <div className="gx-stack">
          <Slab title="This season's goal"><p className="gx-goal" data-deal>{c.goal}</p><p>{inSeason ? `You are ${recordOf(c, t.id)}.${already ? " The goal is already met." : ""} Meeting it adds 15 to job security. Missing it costs 18.` : `${bossOf(c)} sets the next goal when the season starts.`}</p>
            </Slab>
          <Slab title="What you have asked of players">{goals.length ? <ul className="gx-lines">{goals.map((g) => <li key={g.p.id}><PlayerName p={g.p} /> <span className="gx-dim">{g.p.pos}</span><br />{g.goal}</li>)}</ul> : <Empty>No goals set. Open a player to give him one. A goal met is worth morale and 3 growth points.</Empty>}</Slab>
          <Slab title={`From ${bossOf(c).toLowerCase()}`}>{owner.length ? <ul className="gx-lines">{owner.slice(0, 3).map((m) => <li key={m.id}><b>{m.subject}</b>{m.body}</li>)}</ul> : <Empty>He hasn't written yet.</Empty>}</Slab>
        </div>
        <Slab title="Your record here"><div className="gx-tenure"><Mark team={t} size={120} /><p><strong>{all[0]}-{all[1]}{all[2] ? `-${all[2]}` : ""}</strong><span>{plural(c.history.length + (inSeason ? 1 : 0), "season")}, {plural(titles, "title")}, {c.level ? "one school" : `${t.market.toLowerCase()} market`}</span></p></div>
          <div className="gx-row"><Btn onClick={() => go("creator")}>Your look</Btn>{c.ladder && <><Btn onClick={() => go("coachbook")}>Your career</Btn><Btn onClick={() => go("jobs")}>Job offers{c.ladder.offers.length ? ` (${c.ladder.offers.length})` : ""}</Btn></>}<Btn onClick={() => go("staff")}>Staff</Btn><Btn onClick={() => go("playbook")}>Playbook</Btn><Btn onClick={() => go("history")}>Trophy room</Btn></div></Slab>
      </div>
    </div>
  );
}

export function StaffRoom() {
  const { c, update, go } = useGm();
  const t = userTeam(c);
  const open = OFFSEASON.includes(c.phase);
  const [role, setRole] = useState<StaffRole>("OC");
  const [hire, setHire] = useState<number | null>(null);
  const now = t.staff[role];
  const pool = c.coachPool.filter((x) => x.role === role).sort((a, b) => b.rating - a.rating);
  const target = c.coachPool.find((x) => x.id === hire);
  const root = useDeal("", 35);
  const bill = STAFF_ROLES.reduce((s, r) => s + (t.staff[r]?.salary ?? 0), 0);
  return (
    <div className="gx-page" ref={root}>
      <Title note={c.level ? undefined : <span>{cash(bill)} a year in staff pay</span>}>Staff</Title>
      <div className="gx-staffroom">
        <div className="gx-staffgrid" role="radiogroup" aria-label="Your coaching staff">
          {STAFF_ROLES.map((r) => { const x = t.staff[r]; return <button key={r} type="button" data-deal role="radio" aria-checked={r === role} className={r === "OC" || r === "DC" ? "is-lead" : ""} onClick={() => { setRole(r); setHire(null); }}><i>{ROLE[r]}</i><b>{x?.name ?? "Vacant"}</b>{x && <span><Rating value={x.rating} />{x.scheme ? <em>{x.scheme}</em> : <em>Develops +{x.dev}</em>}</span>}</button>; })}
        </div>
        <Slab title={ROLE[role]}>
          {now ? <CoachRow x={now} right={<Btn small onClick={() => go("creator:s-" + role)}>Look</Btn>} /> : <Empty>The job is open.</Empty>}
          <h3>Available coaches</h3>
          {!open && <p className="gx-dim">Hiring opens in the offseason.</p>}
          {target && <Ask label="Confirm hire" yes="Confirm hire" onNo={() => setHire(null)} onYes={() => { const id = target.id; setHire(null); update(hireCoach(c, id)); }}><p>Hire {target.name}{c.level ? "" : ` for ${cash(target.salary)} a year`}?{t.staff[target.role] ? ` ${t.staff[target.role]!.name} goes back to the available pool.` : ""}{(target.role === "OC" || target.role === "DC") && target.scheme ? ` Your ${target.role === "OC" ? "offensive scheme" : "defensive front"} changes to ${target.scheme}.` : ""}</p></Ask>}
          {pool.map((x) => <CoachRow key={x.id} x={x} than={now} right={<Btn small look="main" disabled={!open} title={open ? undefined : "Hiring opens in the offseason"} aria-label={`Hire ${x.name}`} onClick={() => setHire(x.id)}>Hire</Btn>} />)}
          {!pool.length && <Empty>Nobody is looking for this job right now.</Empty>}
          <p className="gx-dim">{role === "OC" || role === "DC" ? "Coordinators lift their side of the ball on gameday and bring their own scheme." : "Position coaches add to player development every offseason."}</p>
        </Slab>
      </div>
      <details className="gx-more"><summary>Everyone available ({c.coachPool.length})</summary><Scroller label="Available coaches"><table className="gx-table"><thead><tr><th>Coach</th><th>Role</th><th className="is-n">Rating</th><th className="is-n">Develops</th><th>Scheme</th>{!c.level && <th className="is-n">Salary</th>}</tr></thead><tbody>{c.coachPool.slice().sort((a, b) => a.role.localeCompare(b.role) || b.rating - a.rating).map((x) => <tr key={x.id}><td><button type="button" className="gx-name" onClick={() => setRole(x.role)}>{x.name}</button></td><td>{ROLE[x.role]}</td><td className="is-n"><Rating value={x.rating} /></td><td className="is-n">+{x.dev}</td><td>{x.scheme ?? ""}</td>{!c.level && <td className="is-n">{cash(x.salary)}</td>}</tr>)}</tbody></table></Scroller></details>
    </div>
  );
}

function CoachRow({ x, than, right }: { x: Coach; than?: Coach; right?: React.ReactNode }) {
  const who = coachIdentity(x), { c } = useGm();
  return <div className="gx-coach"><Rating value={x.rating} big /><p><b>{x.name}</b><span>Age {x.age}, develops +{x.dev}{x.scheme ? `, ${x.scheme}` : ""}{c.level ? "" : `, ${cash(x.salary)}`}</span>{who && <span>{who}</span>}</p>{than && <Delta v={x.rating - than.rating} />}{right}</div>;
}
