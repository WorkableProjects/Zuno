/**
 * The programs on the desk computer. One row in PROGRAMS is one program: name, picture, what it is for and its page.
 * A later update adds a row, or gives a `later` row its Page. Nothing else has to know.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Activity, BookOpen, Boxes, BrainCircuit, FlaskConical, GraduationCap, Handshake, MessageSquare, ShoppingCart, SquareTerminal, type LucideIcon } from "lucide-react";
import type { Action, View } from "../sim/api";
import type { LimitId, SkillLevel } from "../types";
import { CODEX, HARDWARE_BY_ID, RESEARCH, RESEARCH_BY_ID, SKILLS } from "../data";
import { reply, topicOf } from "../data/talk";
import { COOLING, POWER, plantCost } from "../economy/facility";
import { GATE_II, dataNeedTB, trainNeedTF } from "../economy/eras";
import { dataQuality, intelligence } from "../economy/model";
import { trainGB } from "../economy/size";
import { rngState } from "../sim/math";
import { LIMIT_META } from "./fixtures";
import { formatDuration, formatMoney, formatNum } from "./format";
import { crateName, designOf, formatBytes, formatSize, isDrawn, plantOwned, sizesFor } from "./guide";
import { CleanByHand } from "./CleanByHand";
import { completeCommand, runCommand } from "./shell";

export interface Sample { at: number; cash: number; tf: number; load: number }
export interface PageProps { view: View; onAction: (action: Action) => void; history: readonly Sample[]; onOpen: (id: ProgramId) => void }
type Props = Pick<PageProps, "view" | "onAction">;

export type ProgramId = "model" | "jobs" | "research" | "shop" | "monitor" | "chat" | "library" | "terminal" | "skills" | "blueprints";
export interface Program {
  id: ProgramId;
  name: string;
  icon: LucideIcon;
  line: string;
  /** Something is waiting there. */
  calls?: (v: View) => boolean;
  /** Missing: it is on the way, and the computer says so. */
  Page?: (p: PageProps) => ReactNode;
}

export const PROGRAMS: readonly Program[] = [
  { id: "model", name: "Model", icon: BrainCircuit, line: "Design, train and deploy", Page: Terminal, calls: (v) => (!v.model.model.deployed && !v.training) || (v.training?.progress ?? 0) >= 0.95 },
  { id: "jobs", name: "Contracts", icon: Handshake, line: "Sell answers", Page: Contracts, calls: (v) => v.market.active.length === 0 && v.market.offers.some((o) => o.qualified) },
  { id: "research", name: "Research", icon: FlaskConical, line: "Better methods", Page: Research, calls: (v) => projects(v).some((p) => p.state === "ready") },
  { id: "shop", name: "Shop", icon: ShoppingCart, line: "Machines, power and floor", Page: Machines, calls: (v) => v.limits.power.share > 1 || v.limits.cooling.share > 1 },
  { id: "monitor", name: "Monitor", icon: Activity, line: "What holds you back", Page: Monitor },
  { id: "chat", name: "Chat", icon: MessageSquare, line: "Talk to your model", Page: Chat },
  { id: "terminal", name: "Terminal", icon: SquareTerminal, line: "Type instead of pressing", Page: Shell },
  { id: "library", name: "Library", icon: BookOpen, line: "How it works", Page: Library },
  { id: "skills", name: "Skills", icon: GraduationCap, line: "Teach your model to write code, see and speak." },
  { id: "blueprints", name: "Blueprints", icon: Boxes, line: "Save a server you built and place it again and again." },
];

/** Clean enough for the first eras; beyond it cleaning takes far longer. */
const CLEAN_TO = 0.7;

export function Machines({ view, onAction, byHand = false }: Props & { /** Standing at the crates: unpack them here. */ byHand?: boolean }) {
  const money = (n: number) => formatMoney(n, view.settings.notation);
  const plot = view.layout.plots.find((p) => !p.owned && p.open);
  const fans = plantOwned(view, "fan"), circuits = plantOwned(view, "circuit");
  const fan = plantCost(COOLING.fan, fans, 1), circuit = plantCost(POWER.circuit, circuits, 1);
  const campus = view.layout.campuses[0]?.id ?? "home", l = view.limits;
  const row = (name: string, note: string, cost: number, hot: boolean, action: Action) => <div className={`ca-slot${hot ? " is-hot" : ""}`} key={name}>
    <div className="ca-slot-row"><span><strong>{name}</strong><small>{note}</small></span>
      <button type="button" className={`ca-btn ca-btn-compact${hot ? " ca-btn-primary" : ""}`} disabled={view.money < cost} aria-label={`Buy ${name} for ${money(cost)}`} onClick={() => onAction(action)}>{money(cost)}</button></div>
  </div>;
  return <section className="ca-work-section" aria-label="Machines">
    {view.crates.length > 0 && <div className="ca-crates">
      <h4>Delivered</h4>
      {view.crates.map((c) => <div className="ca-slot is-hot" key={c.uid}><div className="ca-slot-row"><span><strong>{crateName(c)}</strong><small>Works once it is unpacked</small></span>
        {byHand && <button type="button" className="ca-btn ca-btn-compact ca-btn-primary" data-coach="unpack" onClick={() => onAction({ type: "unpack", uid: c.uid })}>Unpack</button>}</div></div>)}
      {!byHand && <p className="ca-work-note">It stands beside the desk. Get up and unpack it.</p>}
    </div>}
    <div className="ca-slots">
      {row("Fan", `${formatNum(l.cooling.used)} of ${formatNum(l.cooling.cap)} W of heat removed`, fan, l.cooling.share > 0.85, { type: "buildCooling", kind: "fan", campus, amount: 1 })}
      {row("Power circuit", `${formatNum(l.power.used)} of ${formatNum(l.power.cap)} W in use`, circuit, l.power.share > 0.85, { type: "buildPower", kind: "circuit", amount: 1 })}
      {plot && row("More floor", `${formatNum(l.space.used)} of ${formatNum(l.space.cap)} places taken`, plot.cost, l.space.share > 0.9, { type: "buyPlot", plotId: plot.id })}
      {view.hardware.filter((h) => h.unlocked).map((h) => {
        const def = HARDWARE_BY_ID.get(h.id);
        return <div className="ca-slot" key={h.id}>
          <div className="ca-slot-row"><span><strong>{def?.name ?? h.id}</strong><small>{formatNum(h.owned)} owned, {h.toNextDouble} more doubles them</small></span></div>
          <small>Next one: {formatNum(h.outputPerS)} TF{def ? `, ${formatBytes(def.memoryGB)} of memory, ${formatNum(def.watts)} W` : ""}</small>
          <div className="ca-work-chips">{([1, 10, "max"] as const).map((n) => {
            const b = h.buy[`${n}`];
            return <button key={n} type="button" className="ca-btn ca-btn-compact" data-coach={n === 1 ? "buy-machine" : undefined} disabled={!b.affordable} aria-label={`Buy ${b.count || 1} ${def?.name ?? h.id} for ${money(b.cost)}`} onClick={() => onAction({ type: "buyHardware", hardwareId: h.id, amount: n })}>{n === "max" ? `Max ${b.count}` : `x${n}`} · {money(b.cost)}</button>;
          })}</div>
        </div>;
      })}
    </div>
  </section>;
}

function Terminal({ view, onAction }: Props) {
  const [back, setBack] = useState<number | null>(null);
  const m = view.model.model, size = designOf(view), drawn = isDrawn(view), t = view.training;
  const need = dataNeedTB(size), ready = view.datasets.filter((d) => !d.job && d.amountTB > 0), busy = view.datasets.find((d) => d.job);
  const have = ready.reduce((n, d) => n + d.amountTB, 0), clean = have > 0 ? ready.reduce((n, d) => n + d.amountTB * d.quality, 0) / have : 0.5;
  const dirty = ready.filter((d) => d.quality < CLEAN_TO - 0.01).sort((a, b) => b.amountTB - a.amountTB)[0];
  const missing = Math.max(0, need * 1.1 - have), fitsMemory = view.model.haveGB >= view.model.trainGB;
  const guess = (pM: number) => intelligence(pM, dataQuality(CLEAN_TO, 1, 1), 1, 0);
  const seconds = (pM: number) => trainNeedTF(pM) / Math.max(1e-9, view.rates.computeTF * 0.5);
  /** One thing at a time: what the new model needs next. A step that is done can be looked at again. */
  const steps = [
    { name: "Size", done: drawn || !!t },
    { name: "Text", done: !!t || (drawn && have >= need) },
    { name: "Clean", done: !!t || (drawn && have >= need && !dirty) },
    { name: "Train", done: false },
  ];
  const now = t ? 3 : steps.findIndex((s) => !s.done), at = back !== null && back < now && !t ? back : now;
  const wait = busy?.job ? <div className="ca-loss-readout"><span>{busy.job.kind === "gather" ? "Gathering text" : "Your cleaning is worked through the rest"}</span><strong>{formatDuration(Math.ceil(busy.job.leftS))}</strong>
    <div className="ca-loss-line"><i style={{ transform: `scaleX(${Math.max(0, Math.min(1, 1 - busy.job.leftS / Math.max(0.1, busy.job.totalS)))})` }} /></div></div> : null;
  return <section className="ca-work-section" aria-label="Terminal">
    <h3>{m.name || "Bench-1"}</h3>
    <p className="ca-work-note">{formatSize(m.pM)} parameters, intelligence {view.model.ii.toFixed(1)}. {m.deployed ? `Earning ${formatMoney(view.rates.cashPerS, view.settings.notation)} a second.` : "Not deployed."}</p>
    <div className="ca-work-actions">
      {!m.deployed && <button type="button" className="ca-btn ca-btn-primary" data-coach="deploy" disabled={!m.progress} onClick={() => onAction({ type: "deploy" })}>Deploy the model</button>}
      <button type="button" className="ca-btn" data-coach="predict" onClick={() => onAction({ type: "predict" })}>Predict a letter · {formatMoney(0.5)}</button>
    </div>
    <h4>The next model</h4>
    <ol className="ca-steps" style={{ "--ca-at": at } as CSSProperties}><i aria-hidden="true" />{steps.map((s, i) => <li key={s.name}><button type="button" className={i < now ? "is-done" : ""} aria-current={i === at ? "step" : undefined} disabled={i > now || !!t} onClick={() => setBack(i === now ? null : i)}>{i < now ? "✓ " : `${i + 1}. `}{s.name}</button></li>)}</ol>
    <div className="ca-step" key={at}>
      {at === 0 && <>
        <p className="ca-work-note">How large should it be? {view.era === 1 ? `The Garage opens with a 1M model of intelligence ${GATE_II[1]}.` : "Larger is cleverer, and needs more memory."}</p>
        <div className="ca-slots">{sizesFor(view.era).map((pM) => {
          const gb = trainGB(pM), short = view.model.haveGB < gb;
          return <button key={pM} type="button" className={`ca-btn ca-size${drawn && pM === size ? " is-selected" : ""}`} aria-pressed={drawn && pM === size} onClick={() => { setBack(null); onAction({ type: "designModel", pM, skills: SKILLS.length ? [SKILLS[0].id] : [], name: `Bench-${formatSize(pM)}` }); }}>
            <strong>{formatSize(pM)}</strong><small>Intelligence up to {guess(pM).toFixed(1)}. Needs {formatBytes(gb)} of memory{short ? `, you have ${formatBytes(view.model.haveGB)}` : ""}. About {formatDuration(seconds(pM))}.</small>
          </button>;
        })}</div>
      </>}
      {at === 1 && <>
        <p className="ca-work-note">It learns from text. {formatBytes(have * 1000)} of {formatBytes(need * 1000)} for {formatSize(size)}.</p>
        {wait ?? <div className="ca-work-actions"><button type="button" className="ca-btn ca-btn-primary" disabled={missing <= 0} onClick={() => onAction({ type: "gatherData", kind: "text", source: "crawl", amountTB: missing })}>{missing > 0 ? `Gather ${formatBytes(missing * 1000)} of text` : "There is enough text"}</button></div>}
      </>}
      {at === 2 && (wait ?? (dirty
        ? <CleanByHand key={dirty.uid} seed={dirty.uid} from={dirty.quality} onDone={(quality) => onAction({ type: "cleanData", uid: dirty.uid, quality })} />
        : <p className="ca-work-note">The text is {Math.round(clean * 100)}% clean.</p>))}
      {at === 3 && (t ? <div className="ca-loss-readout"><span>Training {formatSize(t.pM)}</span><strong>{Math.floor(t.progress * 100)}%</strong>
        <div className="ca-loss-line" role="progressbar" aria-label="Training" aria-valuenow={Math.min(100, Math.floor(t.progress * 100))}><i style={{ transform: `scaleX(${Math.max(0, Math.min(1, t.progress))})` }} /></div>
        {t.loss.length > 1 && <Curve values={t.loss} name="Loss" />}
        <small>Loss {t.loss[t.loss.length - 1]?.toFixed(2) ?? "none"}, about {formatDuration(t.leftS)} left. Stop near 100%: after that it only repeats its text.</small>
        <button type="button" className={`ca-btn${t.progress >= 0.95 ? " ca-btn-primary" : ""}`} onClick={() => onAction({ type: "stopTraining" })}>Stop training</button>
      </div> : <>
        <p className="ca-work-note">{formatBytes(have * 1000)} of text, {Math.round(clean * 100)}% clean. You stop the training yourself, near 100%.</p>
        <div className="ca-work-actions">
          <button type="button" className="ca-btn ca-btn-primary" disabled={!!busy || have < need || !fitsMemory} onClick={() => onAction({ type: "startTraining", datasetUids: ready.map((d) => d.uid), computeShare: 0.5 })}>
            {!fitsMemory ? `Needs ${formatBytes(view.model.trainGB)} of memory` : `Train ${formatSize(size)}, about ${formatDuration(seconds(size))}`}
          </button>
          {!fitsMemory && <p className="ca-work-note">You have {formatBytes(view.model.haveGB)}. Buy machines, build a server with a card, or pick a smaller size.</p>}
        </div>
      </>)}
    </div>
    {view.firstWords && <p className="ca-work-note">First words: “{view.firstWords}”</p>}
  </section>;
}

function Contracts({ view, onAction }: Props) {
  const money = (n: number) => formatMoney(n, view.settings.notation);
  const deployed = view.model.model.deployed;
  return <section className="ca-work-section" aria-label="Contracts">
    <p className="ca-work-note">{deployed ? `${money(view.rates.cashPerS)} a second, ${formatNum(view.rates.tokensPerS, view.settings.notation)} tokens a second.` : "Deploy a model to sell answers."}</p>
    <div className="ca-work-actions">
      <button type="button" className="ca-btn ca-btn-primary" data-coach="serve" disabled={!deployed} onClick={() => onAction({ type: "serve" })}>Answer one by hand</button>
    </div>
    <h4>Price</h4>
    <div className="ca-work-chips">{[0.8, 1, 1.25, 1.5].map((p) => <button key={p} type="button" className={`ca-btn ca-btn-compact${Math.abs(view.market.price - p) < 0.01 ? " is-selected" : ""}`} aria-pressed={Math.abs(view.market.price - p) < 0.01} onClick={() => onAction({ type: "setPrice", price: p })}>{p === 1 ? "Usual" : `${Math.round(p * 100)}%`}</button>)}</div>
    {view.market.active.length > 0 && <h4>Yours</h4>}
    {view.market.active.map((c) => <article className="ca-contract-row" key={c.uid}>
      <div><strong>{c.client}</strong><p>{Math.floor(c.served)} of {c.requests} answers, pays {money(c.pay)}{c.dueInS === null ? "" : `, ${formatDuration(c.dueInS)} left`}</p>
        <div className="ca-loss-line"><i style={{ transform: `scaleX(${c.progress})` }} /></div></div>
      <button type="button" className="ca-btn ca-btn-compact" onClick={() => onAction({ type: "dropContract", uid: c.uid })}>Drop</button>
    </article>)}
    {view.market.offers.length > 0 && <h4>Offers</h4>}
    {view.market.offers.map((o) => <article className="ca-contract-row" key={o.uid}>
      <div><strong>{o.client}</strong><p>{o.text}</p><p>{o.requests} answers, pays {money(o.pay)}. Intelligence {o.ii.toFixed(1)}{o.qualified ? "" : `, yours is ${view.model.ii.toFixed(1)}`}.</p></div>
      <button type="button" className="ca-btn ca-btn-compact ca-btn-primary" disabled={!o.qualified} onClick={() => onAction({ type: "acceptContract", uid: o.uid })}>Take it</button>
    </article>)}
  </section>;
}

function projects(v: View) {
  return RESEARCH.filter((r) => r.era <= v.era).map((def) => {
    const done = v.research.done.includes(def.id), open = def.needs.every((n) => v.research.done.includes(n));
    return { def, state: done ? "done" as const : !open ? "waits" as const : v.researchPoints >= def.cost ? "ready" as const : "saving" as const };
  });
}
const STAT_WORDS: Record<string, string> = { serveSpeed: "answers faster", trainSpeed: "trains faster", dataRate: "gathers text faster", demand: "brings more demand" };

function Research({ view, onAction }: Props) {
  return <section className="ca-work-section" aria-label="Research">
    <p className="ca-work-note">{view.researchPoints.toFixed(1)} research points. They come while your model sells, and in one go after a training run or a contract.</p>
    <div className="ca-slots">{projects(view).map(({ def, state }) => {
      const gain = def.effects.map((e) => e.stat === "iiBonus" ? `+${e.value} intelligence` : `${STAT_WORDS[e.stat] ?? e.stat} by ${Math.round((e.value - 1) * 100)}%`).join(", ");
      return <div key={def.id} className={`ca-slot${state === "done" ? " is-full" : state === "ready" ? " is-hot" : ""}`}>
        <div className="ca-slot-row"><span><strong>{def.name}</strong><small>{def.text}</small><small>{gain}</small>{state === "waits" && <small>First: {def.needs.filter((n) => !view.research.done.includes(n)).map((n) => RESEARCH_BY_ID.get(n)?.name ?? n).join(", ")}</small>}</span>
          {state === "done" ? <span>Done</span> : <button type="button" className={`ca-btn ca-btn-compact${state === "ready" ? " ca-btn-primary" : ""}`} disabled={state !== "ready"} aria-label={`Research ${def.name} for ${def.cost} points`} onClick={() => onAction({ type: "research", id: def.id })}>{`${def.cost} points`}</button>}</div>
        {state === "saving" && <div className="ca-loss-line"><i style={{ transform: `scaleX(${Math.min(1, view.researchPoints / def.cost)})` }} /></div>}
      </div>;
    })}</div>
  </section>;
}

/** What to do about each limit, for the parts of the game that are open. */
const ADVICE: Record<LimitId, string> = {
  intelligence: "Buyers want a cleverer model. Train a bigger one, clean its text, or finish research.",
  compute: "More people ask than you can answer. Buy machines or build servers.",
  memory: "The model needs more memory to train. A server with a card adds the most for its price.",
  storage: "No room for text and copies of the model. Buy machines or fit bigger drives.",
  bandwidth: "Machines wait for each other. Fit network cards.",
  data: "Gather more text for this size.",
  power: "Add a power circuit.",
  cooling: "Buy a fan.",
  space: "Buy more floor.",
  trust: "Finish contracts and keep the power on. Trust brings buyers.",
};

function Monitor({ view, history }: PageProps) {
  const rows = (Object.values(view.limits)).slice().sort((a, b) => b.share - a.share);
  return <section className="ca-work-section" aria-label="Monitor">
    <div className="ca-charts">
      <Chart name="Cash a second" now={formatMoney(view.rates.cashPerS)} values={history.map((h) => h.cash)} />
      <Chart name="Compute, TF" now={formatNum(view.rates.computeTF)} values={history.map((h) => h.tf)} />
      <Chart name="Machines busy" now={`${Math.round(view.rates.utilisation * 100)}%`} values={history.map((h) => h.load)} most={1} />
    </div>
    <h4>Tightest: {LIMIT_META[view.tightest].label}</h4>
    <p className="ca-work-note">{ADVICE[view.tightest]}</p>
    <div className="ca-slots">{rows.map((l) => <div className={`ca-slot${l.share > 0.9 ? " is-hot" : ""}`} key={l.id}>
      <div className="ca-slot-row"><strong>{LIMIT_META[l.id].label}</strong><span>{l.cap <= 0 ? "none yet" : `${Math.round(l.share * 100)}%`}</span></div>
      <div className="ca-loss-line"><i style={{ transform: `scaleX(${Math.max(0, Math.min(1, l.share))})` }} /></div>
    </div>)}</div>
  </section>;
}

/** The loss while it learns, drawn as it comes. */
function Curve({ values, name }: { values: readonly number[]; name: string }) {
  const top = Math.max(...values), low = Math.min(...values), n = values.length;
  return <svg className="ca-curve" viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label={`${name}, from ${values[0].toFixed(2)} to ${values[n - 1].toFixed(2)}`}>
    <polyline points={values.map((v, i) => `${((i / (n - 1)) * 100).toFixed(1)},${(37 - ((v - low) / Math.max(1e-9, top - low)) * 34).toFixed(1)}`).join(" ")} /></svg>;
}

/** The last minutes as a line. The scale starts at zero, so that a small wobble does not look like a crash. */
function Chart({ name, now, values, most }: { name: string; now: string; values: readonly number[]; most?: number }) {
  const top = most ?? Math.max(1e-9, ...values), n = values.length;
  const line = values.map((v, i) => `${((i / Math.max(1, n - 1)) * 100).toFixed(1)},${(38 - (v / top) * 35).toFixed(1)}`).join(" ");
  return <figure className="ca-chart"><figcaption><span>{name}</span><strong>{now}</strong></figcaption>
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label={`${name}: ${now} now`}><line x1="0" x2="100" y1="38" y2="38" />{n > 1 && <polyline points={line} />}</svg>
    <small>{n > 1 ? "Last four minutes at most" : "Measuring"}</small></figure>;
}

interface Said { who: "you" | "model"; text: string }
/** Kept while the game is open, so that closing the computer does not end the talk. */
const talked: Said[] = [];
function Chat({ view, onAction }: Props) {
  const [lines, setLines] = useState<readonly Said[]>(() => [...talked]), [text, setText] = useState("");
  const rng = useMemo(() => rngState(Math.floor(view.playedS) + talked.length), []); // eslint-disable-line react-hooks/exhaustive-deps
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [lines]);
  const { model } = view.model;
  const stage = Math.max(model.skills.chat, model.pM >= 1 ? 1 : 0) as SkillLevel;
  const say = () => {
    const mine = text.trim().slice(0, 200);
    if (!mine) return;
    const answer = reply(rng, topicOf(mine), stage, talked.filter((l) => l.who === "model").map((l) => l.text)).replaceAll("{first}", view.firstWords ?? "e");
    talked.push({ who: "you", text: mine }, { who: "model", text: answer });
    if (talked.length > 60) talked.splice(0, talked.length - 60);
    setLines([...talked]); setText("");
    onAction({ type: "talk", text: mine, localHour: new Date().getHours() });
  };
  return <section className="ca-work-section ca-chat" aria-label="Chat">
    <p className="ca-work-note">{stage === 0 ? "At this size it only knows letters. A 1M model finds whole words." : "It knows words now. Sentences come with later models."}</p>
    <div className="ca-chat-lines" role="log">{lines.map((l, i) => <p key={i} className={l.who === "you" ? "is-you" : ""}>{l.text}</p>)}<div ref={end} /></div>
    <form className="ca-chat-form" onSubmit={(e) => { e.preventDefault(); say(); }}>
      <input value={text} maxLength={200} aria-label="Your message" placeholder="Say hello" onChange={(e) => setText(e.currentTarget.value)} />
      <button type="submit" className="ca-btn ca-btn-primary" disabled={!text.trim() || !model.deployed}>Send</button>
    </form>
    {!model.deployed && <p className="ca-work-note">Deploy the model first.</p>}
  </section>;
}

function Library({ view }: Props) {
  return <section className="ca-work-section" aria-label="Library">
    <p className="ca-work-note">{CODEX.filter((c) => c.era <= view.era).length} of {CODEX.length} pages. Each era brings more.</p>
    <div className="ca-slots">{CODEX.filter((c) => c.era <= view.era).map((c) => <details className="ca-slot" key={c.id}><summary>{c.title}</summary><p>{c.body}</p></details>)}</div>
  </section>;
}

/** What was typed, and what came back. Kept while the game is open. */
const typed: { me: boolean; text: string }[] = [{ me: false, text: "Bench OS. Type help, or press Tab to finish a word." }];
const recent: string[] = [];
function Shell({ view, onAction, onOpen }: PageProps) {
  const [, redraw] = useState(0), [text, setText] = useState(""), [offers, setOffers] = useState<readonly string[]>([]);
  const at = useRef(0), field = useRef<HTMLInputElement>(null), end = useRef<HTMLDivElement>(null);
  const run = () => {
    const line = text.trim();
    if (!line) return;
    const said = runCommand(line, view);
    if (said.clear) typed.length = 0;
    else typed.push({ me: true, text: line }, ...said.lines.map((t) => ({ me: false, text: t })));
    if (typed.length > 200) typed.splice(0, typed.length - 200);
    recent.push(line); at.current = recent.length;
    said.actions.forEach(onAction);
    setText(""); setOffers([]); redraw((n) => n + 1);
    if (said.open) onOpen(said.open);
  };
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); });
  return <section className="ca-shell" aria-label="Terminal" onClick={() => { if (!window.getSelection()?.toString()) field.current?.focus({ preventScroll: true }); }}>
    <div className="ca-shell-lines" role="log">{typed.map((l, i) => <p key={i} className={l.me ? "is-you" : ""}>{l.text}</p>)}<div ref={end} /></div>
    {offers.length > 1 && <p className="ca-shell-offers">{offers.slice(0, 8).map((o) => o.trim()).join("   ")}</p>}
    <form onSubmit={(e) => { e.preventDefault(); run(); }}><span aria-hidden="true">&gt;</span>
      <input ref={field} value={text} maxLength={120} aria-label="Command" autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false} onChange={(e) => { setText(e.currentTarget.value); setOffers([]); }}
        onKeyDown={(e) => {
          if (e.key === "Tab" && text.trim()) {
            e.preventDefault();
            const found = completeCommand(text, view);
            if (found.length === 1) setText(found[0]);
            setOffers(found);
          } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            at.current = Math.max(0, Math.min(recent.length, at.current + (e.key === "ArrowUp" ? -1 : 1)));
            setText(recent[at.current] ?? "");
          }
        }} />
      <button type="submit" className="ca-btn ca-btn-compact">Run</button></form>
  </section>;
}
