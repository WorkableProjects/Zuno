/** The man who decides how much of the game is yours: what he thinks of you, why, and what comes next. */
import { ArrowDown, ArrowUp, Check, Lock } from "lucide-react";
import { useState } from "react";
import { callsOf, CHECKS, hoursLeft, JOBS, myTeam, race, SHEET, starts, togetherOf } from "../life";
import { Leaf, Meter, Press, useRoad } from "./bits";

const word = (n: number) => (n >= 90 ? "He would put his job on you" : n >= 75 ? "He trusts you with his game" : n >= 60 ? "He listens when you talk" : n >= 45 ? "He is watching you closely" : n >= 25 ? "He is not sure about you" : "He has stopped asking what you think");
export function CoachPage() {
  const { l, touch, go } = useRoad(), him = l.people.find((x) => x.who === "coach"), now = callsOf(l), games = togetherOf(l), x = race(l), last = [...(l.trusts ?? [])].reverse(), [all, setAll] = useState(false), film = JOBS.find((j) => j.id === "film")!;
  const steps: Array<{ key: string; name: string; text: string; on: boolean; need: string }> = [
    { key: "coach", name: "He calls the plays", text: "He sends them in, and you run what comes.", on: true, need: "" },
    { key: "checks", name: "Changes at the line", text: "Audibles, when you see something he could not.", on: now !== "coach", need: `Trust ${CHECKS}` },
    { key: "sheet", name: "The call sheet", text: "The whole playbook on every down of your offense, fourth downs too.", on: now === "sheet", need: `Trust ${SHEET.trust}, and ${SHEET.games} games for him. You have played ${games}` },
  ];
  return (
    <Leaf title={him?.name ?? "Your coach"} wide onClose={() => go(null)} aside={<p className="rd-hours">Head coach, {myTeam(l).name}</p>}>
      <div className="rd-coach">
        <div className="rd-coach-trust"><b>{Math.round(l.trust)}</b><div><h2>{word(l.trust)}</h2><Meter name="Trust" value={l.trust} mark={now === "coach" ? CHECKS : SHEET.trust} note={now === "sheet" ? `It stays yours while his trust is ${CHECKS} or more` : now === "checks" ? `The mark is the call sheet: ${SHEET.trust}` : `The mark is changing plays: ${CHECKS}`} /></div></div>
        <div className="rd-coach-facts"><span><b>{games}</b>{games === 1 ? "game" : "games"} for him</span><span><b>{starts(l) ? "First" : "Second"}</b>on his list</span><span><b>{x.me}</b>how he rates you, {x.him} for {x.name}</span></div>
      </div>
      <h2 className="rd-h">What he lets you do</h2>
      <ol className="rd-steps">{steps.map((s) => <li key={s.key} data-on={s.on || undefined} data-now={s.key === now || undefined}>{s.on ? <Check size={20} aria-hidden="true" /> : <Lock size={18} aria-hidden="true" />}<div><b>{s.name}</b><span>{s.text}</span>{!s.on && <small>{s.need}</small>}</div></li>)}</ol>
      {now === "sheet" && <label className="rd-check"><input type="checkbox" checked={!l.leaves} onChange={(e) => { l.leaves = !e.target.checked; touch(); }} /> I call the plays. Off, he sends them in and you may still change them</label>}
      <div className="rd-two">
        <section><h2 className="rd-h">What moved him</h2>
          {last.length ? <ul className="rd-plain rd-moved">{last.slice(0, all ? 14 : 6).map((t, i) => <li key={i}><b data-way={t.by > 0 ? "up" : "down"}>{t.by > 0 ? <ArrowUp size={16} aria-label="Up" /> : <ArrowDown size={16} aria-label="Down" />}{Math.abs(t.by)}</b>{t.why}<small>week {t.week}</small></li>)}</ul> : <p>Nothing yet. He starts with what he has heard.</p>}
          {last.length > 6 && <Press quiet onClick={() => setAll(!all)}>{all ? "Fewer" : "All of it"}</Press>}</section>
        <section><h2 className="rd-h">What he looks at</h2>
          <ul className="rd-plain"><li><b>Your grade.</b> Above 62 he likes what he saw, and every six points are worth about one of trust. Below it, the same the other way.</li><li><b>Winning.</b> A win is worth 1.5 on top. A loss costs half a point.</li><li><b>Film.</b> {film.hours} hours of it in a week, and he notices.</li><li><b>What you say to him.</b> Once a week, and he remembers.</li></ul>
          <div className="rd-row"><Press onClick={() => go("people")}>Talk to him</Press><Press quiet disabled={hoursLeft(l) <= 0} onClick={() => go("week")}>Plan the week</Press></div></section>
      </div>
      {l.vows.length > 0 && <><h2 className="rd-h">What he promised</h2><ul className="rd-plain">{l.vows.map((v) => <li key={v.text}><b>{v.text}</b> {v.kept === undefined ? "Not due yet" : v.kept ? "He kept it" : "He broke it"}</li>)}</ul></>}
    </Leaf>
  );
}
