/** Week: cards for what needs you, one after another, plus practice and the game plan. */
import { useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronRight, UserCog } from "lucide-react";
import { playThrough, practiceChance, pressConference, PRESS_CHOICES, severityOf, toggleIR, userTeam } from "../gmCareer";
import { teamPlayers, teamRating } from "../gmLeague";
import { counter, openNegotiation } from "../gmNegotiate";
import { fullName, ovr } from "../gmPlayers";
import { answerOffer } from "../gmTrade";
import type { Career, Team } from "../gmTypes";
import { handDecisionToStaff, resolveDecision, spendAllGrowth, teamTendencies, type DecisionKind } from "./living";
import { MS, play } from "./motion";
import { Bar, Btn, Choice, Empty, Mark, Person, Portrait, Rating, Ring, Slab, Title, toneOf, useDeal, useHints, useKeys, useOpenPlayer, useShell, useTilt } from "./parts";
import { Pic, type PicName } from "./Pic";
import { focusGame, health, morale, oppOf, plural, staffOnOffer, weekCards, weekLabel, type WeekCard } from "./selectors";
import { StaffPlans } from "./AutoScreen";
import { sceneFor } from "./Scenes";
import { teamVars } from "./theme";
import { useOfferDesk } from "./Trades";
import { gmUi } from "../gmUiSfx";
import { useGm } from "../screens/ui";

const PIC: Record<WeekCard["kind"], PicName> = { decision: "decision", press: "press", practice: "practice", trade: "trade", contract: "contract", injury: "injury", growth: "growth", phase: "phase" };

const ASK_PIC: Record<DecisionKind, PicName> = { holdout: "contract", demand: "trade", injury: "injury", losses: "talk", contract: "contract", snaps: "snaps", wear: "injury", captain: "captain", young: "growth", practice: "practice", undrafted: "contract", story: "talk" };

/** Which cards were dealt with this week. Practice and "rest him" change nothing in the career, so this is how they stay done. */
const doneKey = (c: Career) => `gridiron.week.${c.slot}`;
export function readDone(c: Career): string[] {
  try { const v = JSON.parse(localStorage.getItem(doneKey(c)) ?? "null") as { at: string; ids: string[] } | null; return v?.at === `${c.seed}-${weekLabel(c)}` ? v.ids : []; } catch { return []; }
}
function writeDone(c: Career, ids: string[]) {
  try { localStorage.setItem(doneKey(c), JSON.stringify({ at: `${c.seed}-${weekLabel(c)}`, ids })); } catch { /* storage unavailable: the card simply comes back */ }
}

/** Does what the card's staff line promised. Returns the result to show. */
export function runStaffPlan(c: Career, card: WeekCard): string {
  switch (card.kind) {
    case "decision": return handDecisionToStaff(c, card.decision!.id).message;
    case "growth": return spendAllGrowth(c);
    case "press": return pressConference(c, PRESS_CHOICES[0].id);
    case "practice": c.training.focus = "Balanced"; c.training.intensity = "Normal"; return "The staff will run a balanced week at normal intensity.";
    case "trade": return answerOffer(c, card.offer!.id, staffOnOffer(c, card.offer!).accept);
    case "injury": {
      const p = c.players[card.playerId!];
      return p.injury && p.injury.weeks >= 4 && !c.level ? toggleIR(c, p.id) : `${fullName(p)} will rest until he is healthy.`;
    }
    case "contract": {
      if (/wait/.test(card.staff!)) return "The staff will come back to it when there is cap room.";
      const n = openNegotiation(c, card.playerId!);
      return counter(c, card.playerId!, { ...n.ask }).message;
    }
    default: return "";
  }
}

export function Week() {
  const { c, update, go } = useGm();
  const [done, setDone] = useState<string[]>(() => readDone(c));
  const [result, setResult] = useState<{ id: string; title: string; text: string } | null>(null);
  const cards = weekCards(c).filter((x) => !done.includes(x.id));
  const root = useDeal("", 80);
  const hp = health(c), mo = morale(c);
  const unread = c.inbox.filter((m) => !m.read);
  useHints([["1-4", "Choose on the first card"]]);
  const finish = (card: WeekCard, text: string) => {
    const next = [...readDone(c), card.id];
    writeDone(c, next);
    setResult({ id: card.id, title: card.title, text });
    setDone(next);
    update();
  };
  const [top, ...rest] = cards;
  return (
    <div className="gx-page gx-week" ref={root}>
      <Title note={<span>{cards.length ? plural(cards.length, "thing") + " to settle" : "All settled"}</span>}>{weekLabel(c).replace(/^\d+ /, "")}</Title>
      <StaffPlans />
      <div className="gx-week-main">
        <div className="gx-week-cards" role="group" aria-label="What needs you">
          {result && <Result key={result.id} r={result} />}
          {top ? <Card key={top.id} card={top} lead onDone={finish} /> : (
            <div className="gx-week-clear" data-deal><Mark team={userTeam(c)} size={120} /><div><h2>Nothing is waiting</h2><p>Every call for the week is made. New cards come from real events: injuries, offers, contracts and the press.</p><Btn look="main" onClick={() => go("gameday")}>Go to Gameday</Btn></div></div>
          )}
          {rest.length > 0 && <div className="gx-week-rest">{rest.map((x) => <Card key={x.id} card={x} onDone={finish} />)}</div>}
        </div>
        <aside className="gx-week-side">
          <Slab title="Locker room" className="gx-pair">
            <Ring value={mo} label="Morale" note={mo >= 60 ? "Team average" : "Losing hurts it"} tone={toneOf(mo, 65, 45)} />
            <Ring value={hp.pct} label="Health" center={`${hp.pct}%`} note={hp.hurt ? `${hp.hurt} hurt` : "Nobody hurt"} tone={toneOf(hp.pct, 90, 80)} />
          </Slab>
          <Slab title="Messages" aside={unread.length ? <Btn small look="quiet" onClick={() => { c.inbox.forEach((m) => (m.read = true)); update(); }}>Mark all {unread.length} read</Btn> : undefined}>
            <Messages />
          </Slab>
        </aside>
      </div>
    </div>
  );
}

function Messages() {
  const { c, update } = useGm();
  const [open, setOpen] = useState<number | null>(null);
  const list = c.inbox.slice(0, 12);
  if (!list.length) return <Empty>No messages yet. Everybody who wants something from you writes here.</Empty>;
  return (
    <ul className="gx-mail">
      {list.map((m) => (
        <li key={m.id} className={m.read ? "" : "is-new"}>
          <button type="button" aria-expanded={open === m.id} onClick={() => { setOpen(open === m.id ? null : m.id); if (!m.read) { m.read = true; update(); } }}>
            <span>{m.from}{!m.read && <em>New</em>}</span><b>{m.subject}</b>
          </button>
          {open === m.id && m.body.split("\n").map((l, i) => <p key={i}>{l}</p>)}
        </li>
      ))}
    </ul>
  );
}

function Result({ r }: { r: { title: string; text: string } }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { play(ref.current, { opacity: 0, transform: "translateY(-18px)" }, { opacity: 1, transform: "none" }, { ms: MS.move }); }, []);
  return <div className="gx-week-result" ref={ref} role="status"><Check size={22} strokeWidth={3} aria-hidden="true" /><p><b>{r.title}</b>{r.text}</p></div>;
}

function Card({ card, lead, onDone }: { card: WeekCard; lead?: boolean; onDone: (c: WeekCard, text: string) => void }) {
  const { c, go } = useGm();
  const { scene, save } = useShell();
  const [why, setWhy] = useState("");
  const answer = useOfferDesk();
  const open = useOpenPlayer();
  const [staff, setStaff] = useState(false);
  const p = card.playerId !== undefined ? c.players[card.playerId] : undefined;
  const other = card.otherId !== undefined && lead ? c.players[card.otherId] : undefined;
  const { ref, ...tilt } = useTilt<HTMLElement>(lead ? 1.5 : 4);
  useLayoutEffect(() => { play(ref.current, { opacity: 0, transform: lead ? "translateY(40px) scale(.97)" : "translateX(30px)" }, { opacity: 1, transform: "none" }, { ms: 420 }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  type Pick = { label: string; stakes?: string; off?: boolean; run: () => void };
  const picks: Pick[] = [];
  if (card.kind === "decision") for (const ch of card.decision!.choices) picks.push({ label: ch.label, stakes: ch.blocked ?? ch.stakes, off: !!ch.blocked, run: () => {
    const r = resolveDecision(c, card.decision!.id, ch.id);
    if (!r.ok) { gmUi("blocked"); setWhy(r.message); return; }
    gmUi(ch.id === "pay" || ch.id === "extend" ? "sign" : "confirm");
    onDone(card, r.message);
    save();
    if (p && (ch.id === "pay" || ch.id === "extend")) void scene(sceneFor.signing({ playerId: p.id, line: r.message.replace(/^[^:]*: /, "") }, fullName(p)));
  } });
  if (card.kind === "press") picks.push({ label: "Take questions", stakes: "Go to the press room", run: () => go("press") });
  if (card.kind === "press") for (const ch of PRESS_CHOICES) picks.push({ label: ch.label, stakes: [ch.morale ? `Morale ${ch.morale > 0 ? "+" : ""}${ch.morale}` : "", ch.job ? `Job ${ch.job > 0 ? "+" : ""}${ch.job}` : ""].filter(Boolean).join(", "), run: () => onDone(card, pressConference(c, ch.id)) });
  if (card.kind === "practice") { picks.push({ label: "Keep this plan", stakes: `${c.training.focus}, ${c.training.intensity.toLowerCase()}`, run: () => onDone(card, `Practice is set: ${c.training.focus.toLowerCase()} focus at ${c.training.intensity.toLowerCase()} intensity.`) }); picks.push({ label: "Change it", run: () => go("practice") }); }
  if (card.kind === "trade") {
    picks.push({ label: "Accept", stakes: "Final once you say yes", run: () => onDone(card, answer(card.offer!, true)) });
    picks.push({ label: "Decline", run: () => onDone(card, answer(card.offer!, false)) });
    picks.push({ label: "See the table", run: () => go("trades") });
  }
  if (card.kind === "injury" && p?.injury) {
    if (p.injury.weeks >= 4 && !c.level) picks.push({ label: "Injured reserve", stakes: "Opens a roster spot", run: () => onDone(card, toggleIR(c, p.id)) });
    if (severityOf(p) !== "season") picks.push({ label: "Play through it", stakes: "Lower ratings, and it can get worse", run: () => onDone(card, playThrough(c, p.id)) });
    picks.push({ label: "Rest him", stakes: "He sits until healthy", run: () => onDone(card, `${fullName(p)} will rest until he is healthy.`) });
  }
  if (card.kind === "contract" && p) { picks.push({ label: "Open talks", run: () => open(p.id, ref.current?.querySelector(".gx-face")) }); picks.push({ label: "Not now", stakes: "He stays on the contracts list", run: () => onDone(card, `${fullName(p)}'s deal can wait. You'll find him under Contracts.`) }); }
  if (card.kind === "growth" || card.kind === "phase") picks.push({ label: card.kind === "growth" ? "Spend points" : "Get to it", run: () => go(card.go!) });
  useKeys((e) => { const i = Number(e.key) - 1; if (picks[i] && !picks[i].off) { e.preventDefault(); picks[i].run(); } }, !!lead);
  const them = card.teamId !== undefined ? c.teams[card.teamId] : null;
  return (
    <article ref={ref} className={`gx-wcard is-${card.kind}${lead ? " is-lead" : ""}`} data-deal style={them ? teamVars(them) : undefined} {...tilt}>
      <div className="gx-wcard-pic"><Pic name={card.decision ? ASK_PIC[card.decision.kind] : PIC[card.kind]} />{other && <Portrait player={other} className="is-other" />}{p && <Portrait player={p} mood={card.kind === "injury" || ["holdout", "demand", "wear", "injury", "snaps"].includes(card.decision?.kind ?? "") ? "annoyed" : "neutral"} />}{card.figure && <span className="gx-wcard-fig"><b>{card.figure}</b><i>{card.figureNote}</i></span>}</div>
      <div className="gx-wcard-t">
        <h2>{card.title}</h2>
        <p>{card.body}</p>
        {why && <p className="gx-verdict is-bad" role="alert">{why}</p>}
        {staff ? (
          <div className="gx-staff" role="group" aria-label="Hand to staff">
            <UserCog size={22} aria-hidden="true" /><p>{card.staff}</p>
            <Btn small look="main" autoFocus onClick={() => onDone(card, card.kind === "trade" ? answer(card.offer!, staffOnOffer(c, card.offer!).accept) : runStaffPlan(c, card))}>Let them</Btn><Btn small look="quiet" onClick={() => setStaff(false)}>I'll do it</Btn>
          </div>
        ) : (
          <div className="gx-wcard-do">
            {picks.map((x, i) => <button key={x.label} type="button" className={`gx-pick${i === 0 ? " is-first" : ""}`} disabled={x.off} onClick={x.run}><b>{x.label}</b>{x.stakes && <span>{x.stakes}</span>}</button>)}
            {card.staff && <button type="button" className="gx-pick is-staff" onClick={() => setStaff(true)}><b>Hand to staff</b><span>See their plan first</span><ChevronRight size={16} aria-hidden="true" /></button>}
          </div>
        )}
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------

const FOCUS = [["Balanced", "Everyone gets a smaller share of the work."], ["Offense", "Quarterbacks, backs, receivers and linemen improve faster."], ["Defense", "Linemen, linebackers and the secondary improve faster."], ["Rookies", "Only first and second year players, at full effect."], ["Conditioning", "Nobody improves, but every leg is fresh on gameday."]] as const;
const LOAD = [["Light", "Half the improvement and no practice injuries."], ["Normal", "The usual pace with no added risk."], ["Hard", "Improvement up 60%, and players can get hurt in practice."]] as const;
export function Practice() {
  const { c, update } = useGm();
  const root = useDeal("", 45);
  const squad = teamPlayers(c.userTeam, c.players, true).filter((p) => !p.injury);
  const up = squad.map((p) => ({ p, v: practiceChance(c, p) })).filter((x) => x.v > 0 && ovr(x.p) < x.p.pot).sort((a, b) => b.v - a.v || ovr(b.p) - ovr(a.p));
  const expect = up.reduce((n, x) => n + x.v, 0);
  const tired = squad.filter((p) => (p.wear ?? 0) > 0 || p.fatigue > 0).sort((a, b) => (b.wear ?? 0) + b.fatigue - (a.wear ?? 0) - a.fatigue);
  return (
    <div className="gx-page" ref={root}>
      <Title note={<span>Applies when the week ends</span>}>Practice</Title>
      <div className="gx-bigpicks" role="radiogroup" aria-label="Weekly focus">
        {FOCUS.map(([f, note]) => <button key={f} type="button" role="radio" aria-checked={c.training.focus === f} data-deal onClick={() => { c.training.focus = f; update(); }}><b>{f}</b><span>{note}</span></button>)}
      </div>
      <h2 className="gx-h2">Intensity</h2>
      <div className="gx-bigpicks is-three" role="radiogroup" aria-label="Intensity">
        {LOAD.map(([f, note], i) => <button key={f} type="button" role="radio" aria-checked={c.training.intensity === f} data-deal onClick={() => { c.training.intensity = f; update(); }}><i aria-hidden="true">{[0, 1, 2].map((k) => <u key={k} className={k <= i ? "is-on" : ""} />)}</i><b>{f}</b><span>{note}</span></button>)}
      </div>
      {c.training.focus === "Conditioning" ? (
        <Slab title="Who it helps most" aside={<span>Fatigue goes to zero, wear drops 4 more</span>}>
          {tired.length ? <ul className="gx-prac">{tired.slice(0, 8).map((p) => <li key={p.id}><Person p={p} sub={`${p.pos}, ${ovr(p)} overall`} /><b>{p.wear ?? 0}</b><span className="gx-dim">wear</span></li>)}</ul> : <Empty>Everyone is fresh. A week on something else would do more.</Empty>}
        </Slab>
      ) : (
        <Slab title="Who can improve this week" aside={<span>{expect < 0.5 ? "Probably nobody" : `About ${plural(Math.round(expect), "player")} should`}</span>}>
          {up.length ? <ul className="gx-prac">{up.slice(0, 8).map(({ p, v }) => <li key={p.id}><Person p={p} sub={`${p.pos}, ${ovr(p)} overall`} /><b>{Math.round(v * 100)}%</b><span className="gx-dim">chance</span></li>)}</ul> : <Empty>Nobody this work reaches has room left to grow. Pick another focus.</Empty>}
        </Slab>
      )}
    </div>
  );
}

const SLIDERS: Array<["passRatio" | "aggression" | "blitz" | "tempo", string, string, string]> = [["passRatio", "Run or pass", "Run", "Pass"], ["aggression", "Fourth down", "Safe", "Aggressive"], ["blitz", "Blitz", "Rarely", "Often"], ["tempo", "Tempo", "Slow", "Fast"]];
export function GamePlan() {
  const { c, update, go } = useGm();
  const t: Team = userTeam(c);
  const r = teamRating(t, c.players);
  const g = focusGame(c), foe = g && !g.result ? oppOf(c, g) : null;
  return (
    <div className="gx-page">
      <Title note={<Btn small onClick={() => go("schemes")}>Schemes: {t.offScheme}, {t.defBase}</Btn>}>Game plan</Title>
      <div className="gx-two">
        <Slab title="How we play">
          {SLIDERS.map(([k, label, lo, hi]) => (
            <label key={k} className="gx-slide"><span><b>{label}</b><strong>{t.plan[k]}</strong></span><input type="range" min={0} max={100} value={t.plan[k]} aria-label={`${label}, ${lo} to ${hi}`} onChange={(e) => { t.plan[k] = Number(e.target.value); update(); }} /><span className="gx-dim"><i>{lo}</i><i>{hi}</i></span></label>
          ))}
        </Slab>
        <div className="gx-stack">
          <Slab title="Two-point conversions"><Choice label="Two-point policy" value={t.plan.twoPoint} options={[["Never", "Never"], ["Situational", "By the chart"], ["Always", "Always"]]} onChange={(v) => { t.plan.twoPoint = v; update(); }} /></Slab>
          <Slab title="What you are working with"><div className="gx-trio">{([["Offense", r.off], ["Defense", r.def], ["Special teams", r.st]] as const).map(([l, v]) => <div key={l}><Rating value={v} big /><span>{l}</span></div>)}</div></Slab>
        </div>
      </div>
      {foe && <Habits t={foe} />}
    </div>
  );
}

/** What the next opponent tends to call, from its coordinators and its players. */
function Habits({ t }: { t: Team }) {
  const { c } = useGm();
  const h = teamTendencies(c, t.id);
  const rows: Array<[string, number]> = [["Passes", h.passRate], ["Throws deep", h.deepRate], ["Play action", h.playActionRate], ["Screens", h.screenRate], ["Blitzes", h.blitzRate], ["Man coverage", h.manRate]];
  return (
    <Slab title={`What the ${t.name} like to do`} aside={<Mark team={t} size={40} />}>
      <div className="gx-two" style={teamVars(t)}>
        <ul className="gx-skills">{rows.map(([l, v]) => <li key={l}><span>{l}</span><Bar value={v * 100} label={l} /><b>{Math.round(v * 100)}%</b></li>)}</ul>
        <div className="gx-stack">{h.notes.length > 0 && <ul className="gx-lines">{h.notes.map((n) => <li key={n}>{n}</li>)}</ul>}<div>{h.featured.map((id) => c.players[id]).filter(Boolean).map((p) => <Person key={p.id} p={p} sub={`${p.pos}, one of their first looks`} right={<Rating p={p} />} />)}</div></div>
      </div>
    </Slab>
  );
}
