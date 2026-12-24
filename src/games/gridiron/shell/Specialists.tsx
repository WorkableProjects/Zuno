/** Special teams: who returns, who kicks off, who snaps and holds. Every job is on Auto until you name somebody. */
import { useMemo, useState } from "react";
import { userTeam } from "../gmCareer";
import { teamPlayers } from "../gmLeague";
import { fullName, ovr } from "../gmPlayers";
import { assign, autoPick, doing, JOB_INFO, jobScore, picked } from "../gmSpecialists";
import { SPECIAL_JOBS, type Player, type SpecialJob } from "../gmTypes";
import { gmUi } from "../gmUiSfx";
import { useGm } from "../screens/ui";
import { Btn, Hurt, Portrait, Rating, Slab, Title, useFlip } from "./parts";
import { plural } from "./selectors";

/** What matters for each job, and what it is called. */
const COUNTS: Record<SpecialJob, Array<[keyof Player["attrs"], string]>> = {
  kr: [["spd", "Speed"], ["agi", "Agility"], ["bcv", "Vision"]], kr2: [["spd", "Speed"], ["agi", "Agility"], ["str", "Strength"]], pr: [["spd", "Speed"], ["agi", "Agility"], ["cat", "Hands"]],
  kos: [["kpw", "Leg"], ["kac", "Accuracy"]], k: [["kpw", "Leg"], ["kac", "Accuracy"]], p: [["kpw", "Leg"], ["kac", "Accuracy"]], ls: [["awr", "Awareness"], ["str", "Strength"]], h: [["cat", "Hands"], ["awr", "Awareness"]],
};

export function Specialists({ start }: { start?: string }) {
  const { c, update } = useGm();
  const t = userTeam(c);
  const [job, setJob] = useState<SpecialJob>(() => SPECIAL_JOBS.find((j) => j === start) ?? "kr");
  const [everyone, setEveryone] = useState(false);
  const [note, setNote] = useState("");
  const info = JOB_INFO[job];
  const mine = t.specialists?.[job];
  const now = doing(t, job, c.players), auto = autoPick(t, job, c.players);
  const named = SPECIAL_JOBS.filter((j) => t.specialists?.[j] !== undefined);
  const pool = useMemo(() => teamPlayers(t.id, c.players).filter((p) => !p.ps).sort((a, b) => jobScore(b, job) - jobScore(a, job) || ovr(b) - ovr(a)), [t.id, c, job]);
  const shown = everyone ? pool : pool.slice(0, 12);
  const list = useFlip(`${job}${mine ?? "auto"}${everyone}`);

  const name = (id: number | null) => {
    const freed = assign(t, job, id);
    gmUi(id === null ? "confirm" : "lockIn");
    const m = id === null ? `${info.name} is back on Auto.` : `${fullName(c.players[id])} is your ${info.name.toLowerCase()}.${freed.length ? ` ${freed.map((j) => JOB_INFO[j].name).join(" and ")} went back to Auto: one man can't do both.` : ""}`;
    setNote(m);
    update(m);
  };
  const starts = (p: Player) => Object.entries(t.depth).some(([slot, ids]) => slot !== "KR" && slot !== "PR" && ids?.[0] === p.id && !["K", "P", "LS"].includes(slot));

  return (
    <div className="gx-page gx-specialists">
      <Title note={named.length ? <Btn small look="quiet" onClick={() => { delete t.specialists; gmUi("confirm"); setNote("Every job is back on Auto."); update("Every special teams job is back on Auto."); }}>Set all to Auto</Btn> : <span className="gx-dim">Every job is on Auto</span>}>Special teams</Title>
      <div className="gx-depth-main">
        <div className="gx-jobs">
          {(["Returns", "Kicking"] as const).map((unit) => (
            <section key={unit} aria-label={unit}>
              <h3>{unit}</h3>
              <div role="group" aria-label={unit}>
                {SPECIAL_JOBS.filter((j) => JOB_INFO[j].unit === unit).map((j) => {
                  const p = doing(t, j, c.players), yours = !!picked(t, j, c.players);
                  const hurt = !yours && t.specialists?.[j] !== undefined ? c.players[t.specialists[j]!] : undefined;
                  return (
                    <button key={j} type="button" className="gx-stjob" aria-pressed={j === job} onClick={() => { setJob(j); setEveryone(false); }}>
                      {p ? <Portrait player={p} size={64} plate /> : <span className="gx-stjob-none" />}
                      <span className="gx-stjob-t"><b>{JOB_INFO[j].name}</b><span>{p ? fullName(p) : "Nobody"}</span><i>{hurt ? `Auto while ${hurt.last} is out` : yours ? "Your pick" : "Auto"}</i></span>
                      {p && <Rating value={jobScore(p, j)} />}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
        <Slab as="aside" className="gx-slotpanel" title={info.name} aside={<abbr title={info.name} className="gx-dim">{info.short}</abbr>}>
          <p className="gx-dim">{info.about}</p>
          <button type="button" className="gx-jobauto" aria-pressed={mine === undefined} onClick={() => mine !== undefined && name(null)}><b>Auto</b><span>{auto ? `${fullName(auto)}, ${auto.pos}` : "Best man left"}</span></button>
          <div ref={list}>
            <ul className="gx-joblist">
              {shown.map((p) => (
                <li key={p.id} data-flip={`j${p.id}`} className={p === now ? "is-on" : ""}>
                  <button type="button" aria-pressed={mine === p.id} disabled={!!p.injury && mine !== p.id} aria-label={`Make ${fullName(p)} the ${info.name.toLowerCase()}`} onClick={() => mine !== p.id && name(p.id)}>
                    <Portrait player={p} size={42} plate />
                    <span className="gx-stjob-t"><b>{fullName(p)}</b><i>{p.pos}{COUNTS[job].map(([k, l]) => `, ${l} ${Math.round(p.attrs[k])}`).join("")}</i>{p.injury ? <Hurt p={p} /> : starts(p) && job !== "k" && job !== "p" && job !== "ls" ? <i>Also a starter</i> : null}</span>
                    <Rating value={jobScore(p, job)} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {pool.length > 12 && <Btn small aria-expanded={everyone} onClick={() => setEveryone(!everyone)}>{everyone ? "Show the best 12" : `Show all ${plural(pool.length, "player")}`}</Btn>}
        </Slab>
      </div>
      <p className="gx-note" role="status" aria-live="polite">{note}</p>
    </div>
  );
}
