/** The trade table: two sides, a scale between them, and a stamp when it is done. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { capSpace, findPick, pickValue, tradeWindowOpen, TRADE_DEADLINE_WEEK } from "../gmCareer";
import { pickLabel } from "../gmDraft";
import { teamRating } from "../gmLeague";
import { capHit, fullName, ovr } from "../gmPlayers";
import { analyzeTrade, answerOffer, emptySide, pickAssets, proposeTrade, rosterAssets, rosterLimit, rosterNote, sideIsEmpty, suggestSweeteners, type PickAsset, type PlayerAsset, type TradeSide } from "../gmTrade";
import type { Career, TradeOffer } from "../gmTypes";
import { gmUi } from "../gmUiSfx";
import { Btn, Choice, Empty, Flag, Hurt, Mark, PlayerName, Portrait, Rating, Sheet, Title, useShell } from "./parts";
import { cash, plural, recordOf, sideText, staffOnOffer } from "./selectors";
import { wantsTrade } from "./living";
import { Badges } from "./PlayerLife";
import { sceneFor, type TradeSceneData } from "./Scenes";
import { teamVars } from "./theme";
import { useDirtyGuard, useGm } from "../screens/ui";

function sceneData(c: Career, other: number, give: TradeSide, get: TradeSide): TradeSceneData {
  const a = analyzeTrade(c, other, give, get);
  return { give: a.giveLines.map((l) => l.label), get: a.getLines.map((l) => l.label), givePlayers: give.players.slice(), getPlayers: get.players.slice(), other, giveValue: a.giveValue, getValue: a.getValue };
}

/** Answers an incoming offer; a deal is applied and saved before its moment plays. */
export function useOfferDesk() {
  const { c, update } = useGm();
  const { scene, save } = useShell();
  return (o: TradeOffer, yes: boolean): string => {
    const data = yes ? sceneData(c, o.fromTeam, o.give, o.get) : null;
    const m = answerOffer(c, o.id, yes);
    gmUi(m === "Trade accepted." ? "tradeYes" : yes ? "blocked" : "tradeNo");
    update(m);
    if (data && m === "Trade accepted.") { save(); void scene(sceneFor.trade(data, c.teams[o.fromTeam].name)); }
    return m;
  };
}

const VERDICT: Record<string, [string, "good" | "warn" | "bad" | "plain"]> = {
  accept: ["They will accept this", "good"], counter: ["Close. They want a little more", "warn"], reject: ["They would turn this down", "bad"], blocked: ["This deal is not allowed", "bad"], empty: ["Nothing on the table yet", "plain"],
};
const FAIR: Record<string, string> = { empty: "No value yet", "one-sided-them": "Heavily in their favor", balanced: "Roughly balanced", "one-sided-you": "Heavily in your favor" };

export function Trades({ start }: { start?: string }) {
  const { c, update } = useGm();
  const { scene, save } = useShell();
  const answer = useOfferDesk();
  const wanted = start !== undefined && c.teams[Number(start)] && Number(start) !== c.userTeam ? Number(start) : null;
  const [other, setOther] = useState(wanted ?? c.teams.find((t) => t.id !== c.userTeam)!.id);
  const [give, setGive] = useState<TradeSide>(emptySide);
  const [get, setGet] = useState<TradeSide>(emptySide);
  const [picking, setPicking] = useState(false);
  const [asking, setAsking] = useState<number | null>(null);
  const [stage, setStage] = useState<"edit" | "confirm" | "sending">("edit");
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [sweet, setSweet] = useState<ReturnType<typeof suggestSweeteners> | null>(null);
  const [msg, setMsg] = useState("");
  const [phone, setPhone] = useState<"give" | "get" | "sum">("give");
  const confirmRef = useRef<HTMLHeadingElement>(null);
  const timer = useRef<number | null>(null);
  const dirty = !sideIsEmpty(give) || !sideIsEmpty(get);
  useDirtyGuard(dirty && stage !== "sending");
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  useEffect(() => { if (stage === "confirm") confirmRef.current?.focus(); }, [stage]);
  const isOpen = tradeWindowOpen(c);
  const a = useMemo(() => analyzeTrade(c, other, give, get), [c, c.updatedAt, other, give, get]); // eslint-disable-line react-hooks/exhaustive-deps
  const them = c.teams[other], me = c.teams[c.userTeam];

  const edit = (which: "give" | "get") => (d: TradeSide) => { if (stage === "sending") return; (which === "give" ? setGive : setGet)(d); setStage("edit"); setResult(null); setSweet(null); };
  const clear = () => { setGive(emptySide()); setGet(emptySide()); setStage("edit"); setSweet(null); };
  const choose = (id: number) => { setPicking(false); if (id === other) return; if (dirty) setAsking(id); else { setOther(id); setResult(null); } };
  const send = () => {
    if (stage === "sending") return;
    setStage("sending");
    const data = sceneData(c, other, give, get);
    timer.current = window.setTimeout(() => {
      const r = proposeTrade(c, other, give, get);
      gmUi(r.applied ? "tradeYes" : "tradeNo");
      if (r.applied) {
        clear();
        setResult({ ok: true, text: `${r.message} The deal is final.` });
        update(r.message);
        save();
        void scene(sceneFor.trade(data, them.name));
      } else { setStage("edit"); setResult({ ok: false, text: r.message }); }
    }, 300);
  };
  const [vText, vTone] = VERDICT[a.verdict];
  // The beam tips toward the heavier side, up to 14 degrees.
  const tip = Math.max(-14, Math.min(14, (0.5 - a.giveShare) * 44));

  return (
    <div className="gx-page gx-trade" data-side={phone}>
      <Title note={<Btn onClick={() => setPicking(true)}><Mark team={them} size={24} />Partner: {them.name}</Btn>}>Trade table</Title>
      {!isOpen && <p className="gx-verdict is-bad" role="alert">{c.phase === "playoffs" ? "Trades are closed during the playoffs." : `Trades closed after week ${TRADE_DEADLINE_WEEK}. They reopen in the offseason.`}</p>}
      {c.offers.length > 0 && (
        <section className="gx-offers" aria-label="Offers for you">
          {c.offers.map((o) => { const v = staffOnOffer(c, o), p = c.players[o.give.players[0]]; return (
            <div key={o.id} style={teamVars(c.teams[o.fromTeam])}><Mark team={c.teams[o.fromTeam]} size={56} />{p && <Portrait player={p} size={64} plate />}<p><b>{c.teams[o.fromTeam].city} want {sideText(c, o.give)}</b>They send {sideText(c, o.get)}. Worth {v.get} to you against {v.give} given up.</p>
              <span className="gx-row"><Btn small look="main" onClick={() => setMsg(answer(o, true))}>Accept</Btn><Btn small onClick={() => setMsg(answer(o, false))}>Decline</Btn></span></div>
          ); })}
        </section>
      )}
      {msg && <p className="gx-note" role="status">{msg}</p>}
      {asking !== null && <div className="gx-ask" role="alertdialog" aria-label="Change partner"><p>Switching to the {c.teams[asking].name} clears the deal on the table.</p><div className="gx-row"><Btn look="main" autoFocus onClick={() => { setOther(asking); clear(); setResult(null); setAsking(null); }}>Switch</Btn><Btn look="quiet" onClick={() => setAsking(null)}>Keep this deal</Btn></div></div>}
      <div className="gx-phone-only"><Choice small label="Part of the table" value={phone} options={[["give", `You give ${give.players.length + give.picks.length}`], ["get", `You receive ${get.players.length + get.picks.length}`], ["sum", "The deal"]]} onChange={setPhone} /></div>
      <div className="gx-table3">
        <Side which="give" teamId={me.id} deal={give} setDeal={edit("give")} />
        <section className="gx-deal-mid" aria-labelledby="gx-deal-h">
          <h2 id="gx-deal-h">Deal summary</h2>
          <div className="gx-scale" role="img" aria-label={`${FAIR[a.fairness]}. You give ${Math.round(a.giveValue)}, you get ${Math.round(a.getValue)}. Their asking price is ${Math.round(a.required)}.`}>
            <i className="gx-scale-beam" style={{ transform: `rotate(${tip}deg)` }}><u /><u /></i><i className="gx-scale-post" />
            <b>{Math.round(a.giveValue)}</b><b>{Math.round(a.getValue)}</b>
          </div>
          <p className="gx-dim">{a.verdict === "empty" ? "Add players or picks to either side." : `${FAIR[a.fairness]}. They ask for ${Math.round(a.required)}.`}</p>
          <div className={`gx-verdict is-${vTone}`} role="status" aria-live="polite"><strong>{vText}</strong>{a.verdict !== "empty" && <ul>{a.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>}</div>
          {(a.verdict === "reject" || a.verdict === "counter") && <div className="gx-sweet"><Btn small onClick={() => setSweet(suggestSweeteners(c, other, give, get, 4))}>What would they take?</Btn>
            {sweet && (sweet.length ? <ul className="gx-pool">{sweet.map((s) => <li key={String(s.id)}><button type="button" aria-label={`Add ${s.label} to what you give`} onClick={() => edit("give")(s.kind === "player" ? { ...give, players: [...give.players, s.id as number] } : { ...give, picks: [...give.picks, s.id as string] })}><Plus size={15} aria-hidden="true" /><span>{s.label}<i>Worth {Math.round(s.value)}</i></span></button></li>)}</ul> : <p className="gx-dim">No single asset of yours makes this work. Add more or ask for less.</p>)}</div>}
          <table className="gx-table is-tight"><thead><tr><th>Before and after</th><th className="is-n">{me.abbr}</th><th className="is-n">{them.abbr}</th></tr></thead><tbody>
            <tr><td>Cap space</td>{[a.user, a.partner].map((b, i) => <td key={i} className={`is-n${b.after.capSpace < 0 ? " is-bad" : ""}`}>{cash(b.before.capSpace)}<br />{cash(b.after.capSpace)}</td>)}</tr>
            <tr><td>Roster of {rosterLimit(c)}</td>{[a.user, a.partner].map((b, i) => <td key={i} className={`is-n${b.after.active > rosterLimit(c) ? " is-bad" : ""}`}>{b.before.active}<br />{b.after.active}</td>)}</tr>
            <tr><td>Thin at</td>{[a.user, a.partner].map((b, i) => <td key={i} className="is-n">{b.before.needs.join(", ")}</td>)}</tr>
          </tbody></table>
          {a.verdict !== "empty" && rosterNote(c, a.user.after.active) && <p className="gx-verdict is-warn">{rosterNote(c, a.user.after.active)}</p>}
          {stage === "edit" && result && <p className={`gx-verdict is-${result.ok ? "good" : "bad"}`} role={result.ok ? "status" : "alert"}>{result.text}</p>}
          {stage === "edit" ? (
            <div className="gx-row"><Btn look="main" disabled={!(a.legal && isOpen && dirty)} onClick={() => { setResult(null); setStage("confirm"); }}>Review trade</Btn><Btn look="quiet" disabled={!dirty} onClick={() => { clear(); setResult(null); }}>Clear deal</Btn></div>
          ) : (
            <div className="gx-ask" role="group" aria-labelledby="gx-conf-h">
              <h3 id="gx-conf-h" tabIndex={-1} ref={confirmRef}>Send this to {them.city}?</h3>
              <p>You give {a.giveLines.map((l) => l.label).join(", ") || "nothing"}. You receive {a.getLines.map((l) => l.label).join(", ") || "nothing"}. Trades are final once accepted.</p>
              <div className="gx-row"><Btn look="main" busy={stage === "sending"} disabled={stage === "sending"} onClick={send}>{stage === "sending" ? "Calling them" : "Propose trade"}</Btn><Btn look="quiet" disabled={stage === "sending"} onClick={() => setStage("edit")}>Back</Btn></div>
            </div>
          )}
          <p className="gx-dim">Trade value is the game's own estimate from rating, age, position and contract. The other club ignores its needs when it answers.</p>
        </section>
        <Side which="get" teamId={other} deal={get} setDeal={edit("get")} />
      </div>
      {picking && <Partner onPick={choose} now={other} onClose={() => setPicking(false)} />}
    </div>
  );
}

function Partner({ now, onPick, onClose }: { now: number; onPick: (id: number) => void; onClose: () => void }) {
  const { c } = useGm();
  const [q, setQ] = useState("");
  const list = c.teams.filter((t) => t.id !== c.userTeam && `${t.city} ${t.name} ${t.abbr}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <Sheet title="Trade partner" onClose={onClose} className="gx-partner">
      <input data-autofocus type="search" value={q} placeholder="Search teams" aria-label="Search teams" onChange={(e) => setQ(e.target.value)} />
      <ul>{list.map((t) => <li key={t.id}><button type="button" aria-pressed={t.id === now} style={teamVars(t)} onClick={() => onPick(t.id)}><Mark team={t} size={48} /><span><b>{t.city} {t.name}</b><i>{recordOf(c, t.id)}, {teamRating(t, c.players).ovr} overall, {cash(capSpace(c, t.id))} cap space</i></span></button></li>)}{!list.length && <Empty>No team matches.</Empty>}</ul>
    </Sheet>
  );
}

function Side({ which, teamId, deal, setDeal }: { which: "give" | "get"; teamId: number; deal: TradeSide; setDeal: (d: TradeSide) => void }) {
  const { c } = useGm();
  const t = c.teams[teamId];
  const [tab, setTab] = useState<"all" | "roster" | "picks">("all");
  const [q, setQ] = useState("");
  const roster = useMemo(() => rosterAssets(c, teamId), [c, c.updatedAt, teamId, deal.players.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const picks = useMemo(() => pickAssets(c, teamId), [c, c.updatedAt, teamId, deal.picks.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = q.trim().toLowerCase();
  const shown = roster.filter((a) => !n || `${a.player.pos} ${fullName(a.player)} ${a.player.num}`.toLowerCase().includes(n));
  const verb = which === "give" ? "Give" : "Get";
  const count = deal.players.length + deal.picks.length;
  const man = ({ player: p, unavailable, value }: PlayerAsset) => { const on = deal.players.includes(p.id); return (
          <li key={p.id} className={on ? "is-in" : ""}><Portrait player={p} size={42} plate /><span><PlayerName p={p} /><i>{p.pos}, age {p.age}, {cash(capHit(p))}, {plural(p.contract.years.length, "yr", "yrs")}</i><Badges p={p} max={2} names />{wantsTrade(c, p) && <Flag tone="warn">Wants out</Flag>}<Hurt p={p} /></span><em title="Trade value">{Math.round(value)}</em><Rating p={p} />
            <Btn small disabled={on || !!unavailable} title={unavailable ?? undefined} aria-label={`${verb} ${fullName(p)}`} onClick={() => setDeal({ ...deal, players: [...deal.players, p.id] })}>{unavailable ? "Unavailable" : on ? "Added" : verb}</Btn></li>
  ); };
  const pickRow = (k: PickAsset) => { const on = deal.picks.includes(k.key); return <li key={k.key} className={on ? "is-in" : ""}><span><b>{k.label}</b><i>Round {k.pick.round}{k.pick.owner !== k.pick.orig ? `, originally ${c.teams[k.pick.orig].name}` : ""}</i></span><em title="Trade value">{Math.round(k.value)}</em><Btn small disabled={on} aria-label={`${verb} ${k.label}`} onClick={() => setDeal({ ...deal, picks: [...deal.picks, k.key] })}>{on ? "Added" : verb}</Btn></li>; };
  return (
    <section className={`gx-side is-${which}`} style={teamVars(t)} aria-labelledby={`gx-side-${which}`}>
      <header><Mark team={t} size={44} /><h2 id={`gx-side-${which}`}>{which === "give" ? "You give" : "You receive"}<span>{t.city} {t.name}</span></h2><b>{count}</b></header>
      <div className="gx-onto">
        {!count && <Empty>{which === "give" ? "Nothing offered yet. Add from your roster below." : "Nothing asked for yet. Add from their roster below."}</Empty>}
        {deal.players.map((id) => { const p = c.players[id]; return <div key={id} className="gx-chip"><Portrait player={p} size={58} plate /><span><b>{p.last}</b><i>{p.pos} {ovr(p)}, {cash(capHit(p))}</i></span><button type="button" aria-label={`Remove ${fullName(p)}`} onClick={() => setDeal({ ...deal, players: deal.players.filter((x) => x !== id) })}><X size={16} aria-hidden="true" /></button></div>; })}
        {deal.picks.map((k) => { const p = findPick(c, k); return p ? <div key={k} className="gx-chip is-pick"><span><b>Round {p.round}</b><i>{pickLabel(p, c.teams)}, worth {Math.round(pickValue(c, p))}</i></span><button type="button" aria-label={`Remove ${pickLabel(p, c.teams)}`} onClick={() => setDeal({ ...deal, picks: deal.picks.filter((x) => x !== k) })}><X size={16} aria-hidden="true" /></button></div> : null; })}
      </div>
      <div className="gx-tools"><Choice small label={`${which === "give" ? "Your" : "Their"} assets`} value={tab} options={[["all", "All"], ["roster", "Players"], ["picks", "Draft picks"]]} onChange={setTab} />{tab !== "picks" && <input type="search" value={q} placeholder="Name, position, number" aria-label={`Search ${which === "give" ? "your" : "their"} roster`} onChange={(e) => setQ(e.target.value)} />}</div>
      <ul className="gx-assets" tabIndex={0} aria-label={tab === "all" ? "Players and draft picks" : tab === "roster" ? "Roster assets" : "Draft assets"}>
        {tab !== "picks" && tab !== "all" && shown.map(man)}
        {tab === "picks" && picks.map(pickRow)}
        {tab === "all" && [...shown.map((a) => ({ worth: a.value, row: () => man(a) })), ...picks.filter((k) => !n || k.label.toLowerCase().includes(n)).map((k) => ({ worth: k.value, row: () => pickRow(k) }))].sort((a, b) => b.worth - a.worth).map((x) => x.row())}
        {tab !== "picks" && !shown.length && <li><Empty>No players match your search.</Empty></li>}
        {tab === "picks" && !picks.length && <li><Empty>{which === "give" ? "You have" : "They have"} no draft picks left to trade.</Empty></li>}
      </ul>
    </section>
  );
}
