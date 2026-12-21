/**
 * UPCYCLE play-screen chrome (PLAN.md §9.1, §9.3): Act Rail, Supply Ribbon, system panel, floor card,
 * collapsed ledger rows and the next-goal line. Pure presentation over an UpSave; every change goes out
 * through callbacks as engine commands.
 */
import { Bot, Boxes, Coins, Crosshair, Gauge, Lock, RefreshCw, Sparkles, TrendingUp, Truck, Zap } from "lucide-react";
import "./progression.css";
import { ACTS, FEEDBACK_EDGES, FLOORS, INDUSTRY_BY_ID, industriesOfAct, type IndustryDef } from "./upData";
import type { BuyMode } from "./upCommands";
import {
  botCost, botSlots, botSlotsUsed, floorTerms, formatMoney, formatNumber, formatSpoken, freightRoutes, hypeActive, hypeCap, nextCost, powerSatisfaction, pricedInMass, streakMult, totalIncome,
} from "./upEconomy";
import { nextMilestone, quickGoal } from "./upEngine";
import { AUTO_LEVEL, MASS_TO_FINALE, ceiling, needsRetune, runningUnits, upgradePoints, xpNeed } from "./upEconomy";
import type { UpgradeTrack } from "./upCommands";
import { PHASE_LABEL } from "./upMarket";
import type { UpSave } from "./upTypes";

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
export const roman = (n: number) => ROMAN[n - 1] ?? String(n);

const actFloors = (act: number) => industriesOfAct(act).filter((d) => FLOORS.includes(d));
export const actIncome = (s: UpSave, act: number) => actFloors(act).reduce((t, d) => t + (s.prevTickRates[d.id] ?? 0), 0);
const automatedIn = (s: UpSave, act: number) => actFloors(act).filter((d) => s.industries[d.id].automated).length;

/** A number with its spoken equivalent for screen readers. */
export function Num({ v, unit = "dollars", perSecond = false, money = true }: { v: number; unit?: string; perSecond?: boolean; money?: boolean }) {
  const text = money ? formatMoney(v) : formatNumber(v);
  // The suffix is set in the text face so "Oc" never reads as "0c" in the mono digits.
  const m = /^(.*?)([A-Za-z]{1,2})$/.exec(text);
  return (
    <span className="up-num" aria-label={formatSpoken(v, unit, perSecond)}>
      {m && !/e\d/.test(text) ? (
        <>
          {m[1]}
          <span className="up-suffix">{m[2]}</span>
        </>
      ) : (
        text
      )}
      {perSecond ? "/s" : ""}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Act Rail

export function ActRail({ save, onAct }: { save: UpSave; onAct: (act: number) => void }) {
  return (
    <nav className="up-rail" aria-label="Acts">
      {ACTS.map((a) => {
        const locked = a.n > save.unlockedActs;
        const done = a.n === 10 ? (save.finished ? 5 : automatedIn(save, 10)) : automatedIn(save, a.n);
        const frac = Math.min(1, done / (a.n === 10 ? 4 : 5));
        const current = save.currentAct === a.n;
        return (
          <button
            key={a.n}
            type="button"
            className={`up-rail-act${current ? " is-current" : ""}${locked ? " is-locked" : ""}`}
            disabled={locked}
            aria-current={current ? "true" : undefined}
            aria-label={locked ? `Act ${a.n}, locked` : `Act ${a.n}, ${a.name}, ${done} of ${a.n === 10 ? 4 : 5} floors automated`}
            onClick={() => onAct(a.n)}
            style={{ "--act": a.palette.accent } as React.CSSProperties}
          >
            <svg viewBox="0 0 40 40" aria-hidden="true">
              <circle cx="20" cy="20" r="16" className="up-ring-track" />
              <circle cx="20" cy="20" r="16" className="up-ring-fill" strokeDasharray={`${(frac * 100.5).toFixed(1)} 100.5`} />
            </svg>
            <span className="up-rail-num">{locked ? <Lock size={12} strokeWidth={2} /> : roman(a.n)}</span>
          </button>
        );
      })}
    </nav>
  );
}

// ---------------------------------------------------------------------------
// Supply Ribbon

export function SupplyRibbon({ save }: { save: UpSave }) {
  const total = totalIncome(save);
  const acts = ACTS.filter((a) => a.n <= save.unlockedActs);
  const edges = FEEDBACK_EDGES.filter((e) => e.mode !== "multiply" || !e.id.startsWith("patent_")).filter((e) => save.industries[e.fromIndustry].automated && save.industries[e.toIndustry].unlocked && (!e.requiresNode || save.constellationNodes.includes(e.requiresNode)));
  return (
    <aside className="up-ribbon" aria-label="Supply chain">
      <h2 className="up-panel-title">Supply chain</h2>
      <ul className="up-ribbon-acts">
        {acts.map((a) => {
          const inc = actIncome(save, a.n);
          const share = total > 0 ? inc / total : 0;
          return (
            <li key={a.n} style={{ "--act": a.palette.accent } as React.CSSProperties}>
              <span className="up-ribbon-act">{roman(a.n)}</span>
              <span className="up-ribbon-bar" aria-hidden="true">
                <i style={{ width: `${Math.max(2, share * 100).toFixed(1)}%` }} />
              </span>
              <Num v={inc} perSecond />
            </li>
          );
        })}
      </ul>
      {edges.length > 0 && (
        <ul className="up-ribbon-feeds" aria-label="Feeds">
          {edges.slice(0, 6).map((e) => (
            <li key={e.id}>
              {INDUSTRY_BY_ID.get(e.fromIndustry)!.name} <span aria-hidden="true">→</span>
              <span className="sr-only"> feeds </span> {INDUSTRY_BY_ID.get(e.toIndustry)!.name}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

// ---------------------------------------------------------------------------
// Floor card (the active floor)

export interface FloorActions {
  buy: (d: IndustryDef) => void;
  bot: (d: IndustryDef, bot: "haul" | "feeder" | "sorter") => void;
  retune?: (d: IndustryDef) => void;
  upgrade?: (d: IndustryDef, track: UpgradeTrack) => void;
}

const TRACKS: Array<{ id: UpgradeTrack; label: string; hint: string; Icon: typeof Coins }> = [
  { id: "precision", label: "Precision", hint: "Wider windows, +3% quality", Icon: Crosshair },
  { id: "yield", label: "Yield", hint: "+10% manual and Haul pay", Icon: Coins },
  { id: "drive", label: "Drive", hint: "+0.05 to the floor's rate bonus", Icon: TrendingUp },
];

/** Phase 6: the floor's manual level, its ceiling, re-tuning and upgrades. */
function FloorProgress({ save, d, actions }: { save: UpSave; d: IndustryDef; actions: FloorActions }) {
  const st = save.industries[d.id];
  const need = xpNeed(st.level);
  const cap = ceiling(st.level);
  const running = runningUnits(st);
  const points = upgradePoints(st);
  const idle = st.owned - running;
  return (
    <div className="up-prog">
      <div className="up-prog-head">
        <span className="up-prog-level">
          Level <span className="up-num">{st.level}</span>
        </span>
        <span className="up-prog-xp" role="meter" aria-valuemin={0} aria-valuemax={need} aria-valuenow={Math.floor(st.xp)} aria-label={`Level ${st.level}, ${Math.floor(st.xp)} of ${need} XP. Earn XP by working this floor by hand.`}>
          <i style={{ width: `${Math.min(100, (st.xp / need) * 100).toFixed(1)}%` }} />
        </span>
        <span className="up-num up-muted">
          {Math.floor(st.xp)}/{need} XP
        </span>
      </div>
      <p className="up-prog-cap">
        {st.automated ? "Bots run" : "Runs"} <span className="up-num">{formatNumber(running)}</span> of <span className="up-num">{formatNumber(st.owned)}</span> owned · ceiling <span className="up-num">{formatNumber(cap)}</span>
        {idle > 0 && <span className="up-warn"> · {formatNumber(idle)} idle until you level up{st.automated && needsRetune(st) ? " and re-tune" : ""}</span>}
      </p>
      {st.automated && needsRetune(st) && actions.retune && (
        <button type="button" className="btn btn-primary up-retune" onClick={() => actions.retune!(d)}>
          <RefreshCw size={16} strokeWidth={1.75} /> Re-tune bots to {formatNumber(cap)}
        </button>
      )}
      <div className="up-upgrades" role="group" aria-label={`Floor upgrades, ${points} point${points === 1 ? "" : "s"} to spend`}>
        {TRACKS.map(({ id, label, hint, Icon }) => (
          <button key={id} type="button" className="up-upgrade" disabled={points < 1 || !actions.upgrade} onClick={() => actions.upgrade?.(d, id)} title={hint}>
            <Icon size={14} strokeWidth={1.75} />
            <span>{label}</span>
            <small className="up-num">{st.upgrades[id]}</small>
          </button>
        ))}
        <span className="up-points up-num" aria-hidden="true">
          {points} pt
        </span>
      </div>
    </div>
  );
}

const BUY_LABEL: Record<string, string> = { "1": "×1", "10": "×10", "100": "×100", max: "Max" };

export function FloorCard({ save, d, mode, onMode, actions, headingRef }: { save: UpSave; d: IndustryDef; mode: BuyMode; onMode: () => void; actions: FloorActions; headingRef?: React.Ref<HTMLHeadingElement> }) {
  const st = save.industries[d.id];
  const unit = pricedInMass(save, d) ? "Mass" : "$";
  const wallet = unit === "Mass" ? save.resources.mass : save.currency;
  const cost = nextCost(save, d, mode);
  const affordable = cost.n > 0 && cost.cost <= wallet;
  const t = floorTerms(save, d);
  const income = save.prevTickRates[d.id] ?? 0;
  const money = (v: number) => (unit === "Mass" ? `${formatNumber(v)} Mass` : formatMoney(v));
  const slotsFree = botSlots(save) - botSlotsUsed(save);
  const prevName = d.i > 1 ? industriesOfAct(d.act)[d.i - 2].name : null;
  if (!st.unlocked) {
    return (
      <section className="up-floorcard is-locked" aria-labelledby="up-floor-h">
        <h2 id="up-floor-h" ref={headingRef} tabIndex={-1}>
          <Lock size={16} strokeWidth={2} /> {d.name}
        </h2>
        <p className="up-muted">{d.i === 1 ? `Clear Act ${d.act - 1} to unlock` : `Automate ${prevName} to unlock`}</p>
      </section>
    );
  }
  const streakFrac = Math.min(1, (streakMult(save, st.streak) - 1) / 1);
  return (
    <section className="up-floorcard" aria-labelledby="up-floor-h">
      <header className="up-floorcard-head">
        <h2 id="up-floor-h" ref={headingRef} tabIndex={-1}>
          {d.name}
        </h2>
        <span className="up-streak" title={`Streak ${st.streak}`} aria-label={`Streak ${st.streak}, ×${streakMult(save, st.streak).toFixed(2)} manual pay`}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="9" className="up-ring-track" />
            <circle cx="12" cy="12" r="9" className="up-ring-fill" strokeDasharray={`${(streakFrac * 56.5).toFixed(1)} 56.5`} />
          </svg>
          ×{streakMult(save, st.streak).toFixed(2)}
        </span>
      </header>
      <dl className="up-floorstats">
        <div>
          <dt>Owned</dt>
          <dd className="up-num">{formatNumber(st.owned)}</dd>
        </div>
        <div>
          <dt>Income</dt>
          <dd>
            <Num v={income} perSecond />
          </dd>
        </div>
        <div>
          <dt>Bonus</dt>
          <dd className="up-num">×{((1 + t.A) * t.M * t.s).toFixed(2)}</dd>
        </div>
      </dl>
      <FloorProgress save={save} d={d} actions={actions} />
      <div className="up-floor-actions">
        <button type="button" className="btn btn-primary up-buy" disabled={!affordable} onClick={() => actions.buy(d)} aria-describedby="up-buy-cost">
          <Coins size={16} strokeWidth={1.75} /> Buy {cost.n > 0 ? cost.n : ""}
        </button>
        <button type="button" className="btn btn-secondary up-mode" onClick={onMode} aria-label={`Buy mode ${BUY_LABEL[String(mode)]}, press B to change`}>
          {BUY_LABEL[String(mode)]}
        </button>
        <span id="up-buy-cost" className="up-cost up-num">
          {cost.n > 0 ? money(cost.cost) : "Can't afford one yet"}
          {cost.n > 0 && !affordable && <small> · need {money(cost.cost - wallet)} more</small>}
        </span>
      </div>
      <div className="up-bots" role="group" aria-label="Bots">
        {(["haul", "feeder", "sorter"] as const).map((b) => {
          const has = st.bots[b];
          const c = botCost(save, d, b);
          const noSlot = b !== "haul" && !has && slotsFree <= 0;
          const lowLevel = b === "haul" && !has && st.level < AUTO_LEVEL;
          const Icon = b === "haul" ? Truck : b === "feeder" ? Boxes : Sparkles;
          const label = b === "haul" ? "Haul bot" : b === "feeder" ? "Feeder bot" : "Sorter bot";
          return (
            <button key={b} type="button" className={`up-bot${has ? " is-on" : ""}`} disabled={has || st.owned < 1 || c > wallet || noSlot || lowLevel} onClick={() => actions.bot(d, b)} aria-pressed={has}>
              <Icon size={16} strokeWidth={1.75} />
              <span>{label}</span>
              <small className={has || st.owned < 1 || noSlot || lowLevel ? undefined : "up-num"}>{has ? (b === "haul" ? "Automated" : "Assigned") : st.owned < 1 ? "Buy one first" : lowLevel ? `Level ${AUTO_LEVEL} by hand` : noSlot ? "No free slot" : money(c)}</small>
            </button>
          );
        })}
      </div>
      <p className="up-muted up-slotline">
        <Bot size={14} strokeWidth={1.75} /> Feeder and Sorter slots {botSlotsUsed(save)} of {botSlots(save)}
      </p>
    </section>
  );
}

// ---------------------------------------------------------------------------
// System panel

export interface SystemPanelProps {
  save: UpSave;
  history?: number[];
  crash?: number;
  onClaim: (id: string) => void;
  onLiquidate: () => void;
  onCompress?: (act: number) => void;
  onFinale?: () => void;
}

/** Megastructure floors built in visible stages (§8 rule 8): one stage per 10 owned, five stages. */
const MEGA = [40, 44, 45];

export function SystemPanel({ save, history = [], crash = 0, onClaim, onLiquidate, onCompress, onFinale }: SystemPanelProps) {
  const showHeat = save.unlockedActs >= 3;
  const showHype = hypeActive(save);
  const showPower = save.unlockedActs >= 5;
  const showMarket = save.unlockedActs >= 7;
  const p = powerSatisfaction(save);
  return (
    <section className="up-system" aria-label="Systems">
      <div className="up-sys up-sys-anomaly">
        <h3>
          <Zap size={14} strokeWidth={1.75} /> Anomalies
        </h3>
        {save.anomalies.active.length === 0 ? (
          <p className="up-muted">None right now. One turns up every few minutes of play.</p>
        ) : (
          <ul>
            {save.anomalies.active.map((a) => {
              const left = Math.max(0, (a.expiresTick - save.tick) / 10);
              return (
                <li key={a.id}>
                  <button type="button" className="btn btn-primary up-crate" onClick={() => onClaim(a.id)}>
                    Claim ×{a.multiple} crate <small className="up-num">{left.toFixed(0)}s</small>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {showHeat && (
        <div className="up-sys">
          <h3>
            <Gauge size={14} strokeWidth={1.75} /> Purity
          </h3>
          <Meter value={save.meters.purity} max={1} label={`Purity ${(save.meters.purity * 100).toFixed(0)}%`} pattern="hatch" />
        </div>
      )}
      {showHype && (
        <div className="up-sys">
          <h3>Hype</h3>
          <Meter value={save.meters.hype} max={hypeCap(save)} label={`Hype ×${(1 + save.meters.hype).toFixed(2)}`} />
        </div>
      )}
      {showPower && (
        <div className="up-sys">
          <h3>Power</h3>
          <Meter value={p.s} max={1} label={p.s >= 1 ? "Grid steady" : `Brownout ${(p.s * 100).toFixed(0)}%`} pattern={p.s < 1 ? "hatch" : undefined} />
          <p className="up-muted up-num">
            Supply {p.supply} / demand {p.demand} · freight routes {freightRoutes(save)}
          </p>
        </div>
      )}
      {showMarket && (
        <div className={`up-sys up-market is-${save.market.phase}`} key={`m${crash}`} data-crash={crash > 0 ? "1" : undefined}>
          <h3>
            Market · <span className="up-phase">{PHASE_LABEL[save.market.phase]}</span>
          </h3>
          <Spark values={history} peak={save.market.peakTarget} />
          <p className="up-num">
            Index ×{save.market.index.toFixed(2)} · held {formatMoney(save.market.position * save.market.index)}
          </p>
          <button type="button" className="btn btn-primary up-liquidate" disabled={!(save.market.position > 0) || save.market.phase === "cooldown" || save.market.phase === "crash"} onClick={onLiquidate}>
            Liquidate (L)
          </button>
        </div>
      )}
      {save.unlockedActs >= 8 && (
        <div className="up-sys">
          <h3>Megastructures</h3>
          <ul className="up-mega">
            {MEGA.map((g) => {
              const d = FLOORS[g - 1];
              const st = save.industries[d.id];
              const stages = Math.min(5, Math.floor(st.owned / 10));
              return (
                <li key={g} aria-label={`${d.name}: ${st.unlocked ? `${stages} of 5 stages` : "locked"}`}>
                  <span>{d.name}</span>
                  <span className="up-stages" aria-hidden="true">
                    {Array.from({ length: 5 }, (_, k) => (
                      <i key={k} className={k < stages ? "is-on" : undefined} />
                    ))}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {onCompress && (
        <div className="up-sys up-compress">
          <h3>Singularity · {formatNumber(save.resources.mass)} of {MASS_TO_FINALE} Mass</h3>
          <div className="up-compress-acts">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((a) => {
              const done = save.compressedActs.includes(a);
              return (
                <button key={a} type="button" className={`up-node${done ? " is-on" : ""}`} disabled={done || !save.clearedActs.includes(a)} onClick={() => onCompress(a)} aria-pressed={done}>
                  <span>Act {roman(a)}</span>
                  <small className="up-num">{done ? "Compressed" : `+${10 * a} Mass`}</small>
                </button>
              );
            })}
          </div>
          {onFinale && (
            <button type="button" className="btn btn-primary up-finale" onClick={onFinale}>
              Universal Liquidation
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function Spark({ values, peak }: { values: number[]; peak: number }) {
  if (values.length < 2) return <div className="up-spark" aria-hidden="true" />;
  const hi = Math.max(peak, ...values) * 1.05;
  const pts = values.map((v, k) => `${((k / (values.length - 1)) * 100).toFixed(2)},${(30 - ((v - 1) / Math.max(0.01, hi - 1)) * 28).toFixed(2)}`).join(" ");
  const peakY = (30 - ((peak - 1) / Math.max(0.01, hi - 1)) * 28).toFixed(2);
  return (
    <svg className="up-spark" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
      <line x1="0" x2="100" y1={peakY} y2={peakY} className="up-spark-peak" />
      <polyline points={pts} className="up-spark-line" />
    </svg>
  );
}

function Meter({ value, max, label, pattern }: { value: number; max: number; label: string; pattern?: "hatch" }) {
  const frac = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div className="up-meter" role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={Number(value.toFixed(2))} aria-label={label}>
      <i className={pattern === "hatch" ? "is-hatch" : undefined} style={{ width: `${(frac * 100).toFixed(1)}%` }} />
      <span>{label}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Ledger and next goal

export function Ledger({ save, activeId, onPick }: { save: UpSave; activeId: string; onPick: (d: IndustryDef) => void }) {
  const rows = FLOORS.filter((d) => save.industries[d.id].unlocked && d.id !== activeId);
  const acts = [...new Set(rows.map((d) => d.act))].sort((a, b) => b - a);
  return (
    <section className="up-ledger" aria-label="Floor ledger">
      <h2 className="up-panel-title">Floor ledger</h2>
      {rows.length === 0 ? (
        <p className="up-muted">Other floors appear here as you unlock them.</p>
      ) : (
        acts.map((act) => (
          <details key={act} className="up-ledger-act" open={act === save.currentAct || acts.length === 1}>
            <summary>
              Act {roman(act)} · {ACTS[act - 1].name} <Num v={actIncome(save, act)} perSecond />
            </summary>
        <ul>
          {rows.filter((d) => d.act === act).map((d) => {
            const st = save.industries[d.id];
            return (
              <li key={d.id}>
                <button type="button" className="up-ledger-row" onClick={() => onPick(d)} style={{ "--act": ACTS[d.act - 1].palette.accent } as React.CSSProperties}>
                  <span className="up-ledger-name">{d.name}</span>
                  <span className="up-num up-ledger-owned">{formatNumber(st.owned)}</span>
                  <Num v={save.prevTickRates[d.id] ?? 0} perSecond />
                  <span className="up-ledger-bots" aria-label={[st.bots.haul && "Haul", st.bots.feeder && "Feeder", st.bots.sorter && "Sorter"].filter(Boolean).join(", ") || "No bots"}>
                    {st.bots.haul && <Truck size={12} strokeWidth={2} />}
                    {st.bots.feeder && <Boxes size={12} strokeWidth={2} />}
                    {st.bots.sorter && <Sparkles size={12} strokeWidth={2} />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
          </details>
        ))
      )}
    </section>
  );
}

export function nextGoalText(save: UpSave): string {
  const m = nextMilestone(save);
  const q = quickGoal(save);
  const quick = q && q.seconds < 900 ? `own ${q.n} ${q.d.name}` : null;
  if (!m) return quick ? `Own ${q!.n} ${q!.d.name}` : "Every goal is done. NG+ waits on the Credits screen.";
  return quick && !m.label.includes(q!.d.name) ? `${m.label} · sooner: ${quick}` : m.label;
}
