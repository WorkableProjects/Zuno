/** Who does each job at the club, and the plans the staff bring you. The same editor is used in a career and while starting one. */
import { useContext, useMemo, useState } from "react";
import {
  approve, AUTO_PRESETS, autoOf, autoPresetOf, CLUB_JOBS, decline, jobName, jobsAt, JOB_LABEL, LEVEL_LABEL, LEVELS, proposals, setAuto, settle, STAFF_FROM,
  type AutoJobs, type AutoLevel, type ClubJob,
} from "../gmAuto";
import { gmUi } from "../gmUiSfx";
import { RevCtx, useGm } from "../screens/ui";
import { parseRoute } from "./nav";
import { Btn, Choice, Empty, Slab, Title } from "./parts";
import { plural } from "./selectors";
import "./auto.css";

const NOTE: Record<ClubJob, string> = {
  depth: "Who starts and who backs up", injuries: "Injured reserve and tired players", upgrades: "Where growth points go", practice: "Weekly focus and intensity", plan: "Run, pass, blitz and tempo for the next opponent",
  schemes: "Checked in camp and in week 1", press: "Reporters, captains and unhappy players",
  contracts: "Re-signing, holdouts and the franchise tag", roster: "Roster limit, salary cap and practice squad", freeagency: "Signings, rookies and filling gaps", offers: "Answers when other clubs call", trades: "Looks for one upgrade every few weeks",
  scouting: "Where scouting trips go", draft: "Your picks on draft night", staff: "Better coaches in the offseason",
};
const GROUPS: Array<{ title: string; note: string; jobs: readonly ClubJob[] }> = [
  { title: "Coaching", note: "The team you have, week to week.", jobs: ["depth", "injuries", "upgrades", "practice", "plan", "schemes", "press"] },
  { title: "Front office", note: "Who is on the team, and what they cost.", jobs: ["contracts", "roster", "freeagency", "offers", "trades", "scouting", "draft", "staff"] },
];

export function AutoPresets({ jobs, onChange }: { jobs: AutoJobs; onChange: (jobs: AutoJobs) => void }) {
  const on = autoPresetOf(jobs);
  const at = Math.max(0, AUTO_PRESETS.findIndex((p) => p.id === on));
  return (
    <div className="gx-bigpicks ga-presets" role="radiogroup" aria-label="What you want to run">
      {AUTO_PRESETS.map((p, i) => <button key={p.id} type="button" role="radio" aria-checked={p.id === on} tabIndex={i === at || on === null ? 0 : -1} onClick={() => onChange({ ...p.jobs })}
        onKeyDown={(e) => {
          const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
          if (!d) return;
          e.preventDefault();
          e.stopPropagation();
          const n = (i + d + AUTO_PRESETS.length) % AUTO_PRESETS.length;
          onChange({ ...AUTO_PRESETS[n].jobs });
          (e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus();
        }}><b>{p.name}</b><span>{p.note}</span></button>)}
    </div>
  );
}

const SCHOOL_NOTE: Partial<Record<ClubJob, string>> = { injuries: "Hurt and tired players", roster: "Walk-ons when a position runs short", freeagency: "Who is asked to transfer in", scouting: "Offers, calls and visits" };
export function AutoJobsEditor({ jobs, onChange, level }: { jobs: AutoJobs; onChange: (jobs: AutoJobs) => void; level?: "hs" | "college" }) {
  const have = jobsAt(level);
  return (
    <>
      {GROUPS.map((all) => ({ ...all, jobs: all.jobs.filter((j) => have.includes(j)), ...(level && all.title === "Front office" ? { title: "The program", note: "Who comes to play for you, and who helps you." } : {}) })).map((g) => {
        const same = g.jobs.every((j) => jobs[j] === jobs[g.jobs[0]]) ? jobs[g.jobs[0]] : null;
        return (
          <Slab key={g.title} title={g.title} aside={<div className="ga-all" role="group" aria-label={`Set all of ${g.title.toLowerCase()}`}><span className="gx-dim">Set all</span>{LEVELS.map((l) => <Btn key={l} small look="quiet" disabled={same === l} onClick={() => onChange({ ...jobs, ...Object.fromEntries(g.jobs.map((j) => [j, l])) })}>{LEVEL_LABEL[l]}</Btn>)}</div>}>
            <p className="gx-dim ga-note">{g.note}</p>
            <ul className="ga-jobs">
              {g.jobs.map((j) => (
                <li key={j}>
                  <p><b>{jobName({ level }, j)}</b><span className="gx-dim">{(level && SCHOOL_NOTE[j]) || NOTE[j]}</span></p>
                  <Choice<AutoLevel> small label={JOB_LABEL[j]} value={jobs[j]} options={LEVELS.map((l) => [l, LEVEL_LABEL[l]] as const)} onChange={(l) => onChange({ ...jobs, [j]: l })} />
                </li>
              ))}
            </ul>
          </Slab>
        );
      })}
    </>
  );
}

/** Asked once, while taking a job: a preset, with every job behind Customize. */
export function AutoSetup({ jobs, onChange, level }: { jobs: AutoJobs; onChange: (jobs: AutoJobs) => void; level?: "hs" | "college" }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="ga-setup" aria-labelledby="ga-setup-t">
      <header><h2 id="ga-setup-t">What do you want to run?</h2><Btn small look="quiet" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close" : "Customize"}</Btn></header>
      <AutoPresets jobs={jobs} onChange={onChange} />
      <p className="gx-dim" aria-live="polite">{autoPresetOf(jobs) === null ? "Your own mix. " : ""}You can change this any time under Coach, Jobs. You call the plays in every game you coach, and can hand them to your coordinators during the game.</p>
      {open && <div className="ga-setup-jobs"><AutoJobsEditor jobs={jobs} onChange={onChange} level={level} /></div>}
    </section>
  );
}

/** Plans waiting for a yes. Shows nothing when there are none. */
export function StaffPlans() {
  const { c, update } = useGm();
  const rev = useContext(RevCtx);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the career is changed in place
  const list = useMemo(() => proposals(c), [c, rev]);
  const [said, setSaid] = useState("");
  const yes = (jobs: ClubJob[]) => {
    const done = jobs.filter((j) => approve(c, j).length);
    gmUi("confirm");
    const text = `${done.map((j) => JOB_LABEL[j]).join(", ")}: done.`;
    setSaid(text);
    update(text);
  };
  if (!list.length) return said ? <p className="gx-note" role="status">{said}</p> : null;
  return (
    <Slab className="ga-plans" title={plural(list.length, "staff plan")} aside={list.length > 1 && <Btn small look="main" onClick={() => yes(list.map((p) => p.job))}>Approve all</Btn>}>
      <p className="gx-dim ga-note" role="status">{said || "Plans you leave open lapse when you advance."}</p>
      <ul>
        {list.map((p) => (
          <li key={p.job}>
            <div><b>{jobName(c, p.job)}</b>{p.lines.map((l, i) => <p key={i}>{l}</p>)}</div>
            <div className="gx-row"><Btn small look="main" aria-label={`Approve ${JOB_LABEL[p.job].toLowerCase()}`} onClick={() => yes([p.job])}>Approve</Btn><Btn small look="quiet" aria-label={`Turn down ${JOB_LABEL[p.job].toLowerCase()}`} onClick={() => { decline(c, p.job); setSaid(""); update(); }}>No</Btn></div>
          </li>
        ))}
      </ul>
    </Slab>
  );
}

const SCREEN_JOBS: Record<string, ClubJob[]> = {
  practice: ["practice"], plan: ["plan"], depth: ["depth"], upgrade: ["upgrades"], contracts: ["contracts"], injuries: ["injuries"], trades: ["offers", "trades"], fa: ["freeagency"], draft: ["scouting", "draft"], recruits: ["scouting"], transfers: ["freeagency"], schemes: ["schemes"], staff: ["staff"], squad: ["roster"],
};
/** Says so on the screens of jobs the computer has, because it may change what you set there. */
export function StaffNote({ route }: { route: string }) {
  const { c, go } = useGm();
  const a = autoOf(c);
  const mine = (SCREEN_JOBS[parseRoute(route).id] ?? []).filter((j) => a[j] === "computer");
  if (!mine.length) return null;
  return <p className="ga-owned"><span><b>{mine.map((j) => jobName(c, j)).join(" and ")}:</b> the computer does this. It may change what you set here.</span><Btn small onClick={() => go("auto")}>Change</Btn></p>;
}

export function AutoScreen() {
  const { c, update } = useGm();
  const jobs = autoOf(c);
  const own = CLUB_JOBS.filter((j) => jobs[j] === "computer").length;
  const news = c.inbox.filter((m) => m.from === STAFF_FROM).slice(0, 3);
  const change = (next: AutoJobs) => { setAuto(c, next); update(); };
  return (
    <div className="gx-page ga">
      <Title note={own > 0 && <Btn small onClick={() => { const n = settle(c); update(n ? "Your staff caught up. See the report below." : "Your staff have nothing to do right now."); }}>Have them work now</Btn>}>Who does what</Title>
      <p className="gx-lead">The computer does its jobs when you advance or start a game, and reports every change in your messages.</p>
      <StaffPlans />
      <AutoPresets jobs={jobs} onChange={change} />
      <AutoJobsEditor jobs={jobs} onChange={change} level={c.level} />
      <Slab title="What your staff did">
        {news.length ? <ul className="ga-log">{news.map((m) => <li key={m.id}><b>{m.week}</b>{m.body.split("\n").map((l, i) => <p key={i}>{l}</p>)}</li>)}</ul> : <Empty>Nothing yet. Give the computer a job and its reports show here.</Empty>}
      </Slab>
    </div>
  );
}
