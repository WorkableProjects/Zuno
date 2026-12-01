import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as RKE } from "react";
import { createPortal } from "react-dom";
import { affinityIcon, statusIcon } from "../art/icons";
import { spriteDataUrl } from "../art/sprite";
import { weaveName, fighterAt, foeActions, liveSlots, needsReplace, predictedOrder, readWant, replace, resolveTurn, STATUS_NAMES, usableMoves, verveCost, type Action, type BEvent, type Battle, type SlotRef } from "../battle/battle";
import { applyOutcome, type Outcome } from "../battle/rewards";
import { effectiveness } from "../data/affinities";
import { itemById } from "../data/items";
import { speciesById } from "../data/kith";
import { moveById } from "../data/moves";
import { chanceWord, knotChance, WANT_TEXT } from "../kith/accord";
import { displayName, statsOf } from "../kith/instance";
import { takeItem, type KwSave } from "../state/save";
import { isReducedMotion } from "../../../lib/reducedMotion";
import type { StageAnim } from "./battleStage";
import { Bar } from "./Journal";
import { cry, sfx } from "../audio/kwSfx";
import { WEATHER_TEXT } from "../world/weather";

type Mode = { m: "intro" } | { m: "choose" } | { m: "target"; move: string } | { m: "bag" } | { m: "bagTarget"; item: string } | { m: "knot" } | { m: "swap" } | { m: "replace" } | { m: "playing" } | { m: "end"; outcome: Outcome };

const WANT_GLYPH: Record<string, string> = { weary: "z", hungry: "◒", curious: "?", proud: "★", restless: "~", kindred: "∞" };
const key = (r: SlotRef) => `${r.side}${r.slot}`;

export function BattleHud({ b, save, anim, frame, onEnd, bar, compact = false }: { compact?: boolean; bar: HTMLElement | null; b: Battle; save: KwSave; anim: React.MutableRefObject<StageAnim>; frame: () => number; onEnd: (result: Battle["result"], outcome: Outcome) => void }) {
  const [mode, setMode] = useState<Mode>({ m: "intro" });
  const [msg, setMsg] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const [showLog, setShowLog] = useState(false);
  const [cur, setCur] = useState<0 | 1>(0);
  const [picks, setPicks] = useState<Array<Action | null>>([null, null]);
  const [lastTarget, setLastTarget] = useState<SlotRef>({ side: 1, slot: 0 });
  const [lastTurn, setLastTurn] = useState<Array<Action | null> | null>(null);
  const [hp, setHp] = useState<Record<string, number>>(() => Object.fromEntries(b.sides.flatMap((s) => s.team.map((f) => [f.k.uid, f.k.hp]))));
  const [, bump] = useState(0);
  const [learn, setLearn] = useState<Array<{ uid: string; move: string }>>([]);
  const cmd = useRef<HTMLDivElement>(null);
  const speed = save.settings.battleAnim === "off" || isReducedMotion() ? 0.25 : save.settings.battleAnim === "fast" ? 0.5 : 1;

  // Auto-read Wants for species already in the Fieldbook.
  useEffect(() => {
    for (const r of liveSlots(b, 1)) if (save.fieldbook[fighterAt(b, r)!.k.species]?.seen) readWant(b, r);
    const foes = liveSlots(b, 1).map((r) => displayName(fighterAt(b, r)!.k));
    const intro = b.kind === "wild" ? `A wild ${foes.join(" and a wild ")} ${foes.length > 1 ? "wander" : "wanders"} up.` : `${b.foeName} wants to see how your kith work together.`;
    const tip = b.kind === "wild" && !save.flags.includes("tut.accord") ? " Tip: press Read to see what it wants. Meet its Want without knocking it out, then offer a Knot." : "";
    if (tip) save.flags.push("tut.accord");
    setMsg(intro + tip);
    setLog([intro + tip]);
    anim.current.wipe = 30;
    const lead = fighterAt(b, { side: 1, slot: 0 });
    if (lead) window.setTimeout(() => cry(lead.k.species, save), 500);
    const id = window.setTimeout(() => startChoose(), (tip ? 2600 : 1100) * speed);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const firstSlot = (): 0 | 1 => (fighterAt(b, { side: 0, slot: 0 }) && (fighterAt(b, { side: 0, slot: 0 })!.k.hp > 0) ? 0 : 1);
  const startChoose = () => {
    if (b.phase === "replace") return setMode({ m: "replace" });
    setPicks([null, null]);
    setCur(firstSlot());
    setMode({ m: "choose" });
  };

  // Focus the first command whenever the menu changes; Back/Log/Repeat keys.
  useEffect(() => {
    if (mode.m === "playing" || mode.m === "intro") return;
    const el = cmd.current?.querySelector<HTMLButtonElement>("button:not([disabled])[data-first]") ?? cmd.current?.querySelector<HTMLButtonElement>("button:not([disabled])");
    el?.focus();
  }, [mode, cur]);

  const back = useCallback(() => {
    if (mode.m === "target" || mode.m === "bag" || mode.m === "knot" || mode.m === "swap") setMode({ m: "choose" });
    else if (mode.m === "bagTarget") setMode({ m: "bag" });
    else if (mode.m === "choose" && cur === 1 && fighterAt(b, { side: 0, slot: 0 })) {
      setCur(0);
      setPicks([null, null]);
    }
  }, [mode, cur, b]);

  const onKey = (e: RKE<HTMLDivElement>) => {
    const btns = [...(cmd.current?.querySelectorAll<HTMLButtonElement>("button:not([disabled])") ?? [])];
    const i = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"].includes(e.key) && btns.length) {
      e.preventDefault();
      const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1;
      btns[(i + d + btns.length) % btns.length]?.focus();
    } else if (e.code === "KeyZ") {
      e.preventDefault();
      (document.activeElement as HTMLButtonElement)?.click?.();
    } else if (["KeyX", "Escape", "Backspace"].includes(e.code)) {
      e.preventDefault();
      back();
    } else if (e.code === "KeyL") setShowLog((x) => !x);
    else if (e.code === "KeyR" && lastTurn && mode.m === "choose") commit(lastTurn);
  };

  const curF = fighterAt(b, { side: 0, slot: cur });

  const choose = (a: Action) => {
    const next = [...picks];
    next[cur] = a;
    setPicks(next);
    const other: 0 | 1 = cur === 0 ? 1 : 0;
    if (cur === 0 && fighterAt(b, { side: 0, slot: other }) && fighterAt(b, { side: 0, slot: other })!.k.hp > 0) {
      setCur(1);
      setMode({ m: "choose" });
    } else commit(next);
  };

  const commit = (mine: Array<Action | null>) => {
    // Items and knots are spent when chosen.
    for (const a of mine) if (a && (a.kind === "item" || a.kind === "knot")) takeItem(save, a.item);
    setLastTurn(mine.some((a) => a && (a.kind === "item" || a.kind === "knot")) ? null : mine);
    const ev = resolveTurn(b, mine, foeActions(b));
    void play(ev);
  };

  const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms * speed));
  const play = async (ev: BEvent[]) => {
    setMode({ m: "playing" });
    for (const e of ev) {
      const A = anim.current;
      const f = frame();
      if (e.type === "msg") {
        setMsg(e.text);
        setLog((l) => [...l.slice(-39), e.text]);
        await wait(e.text.length > 40 ? 1200 : 900);
      } else if (e.type === "use") {
        const ff = fighterAt(b, e.who);
        if (ff) A.fx.set(ff.k.uid, { kind: "lunge", t0: f, dir: e.who.side === 0 ? 1 : -1 });
        sfx("move", save);
        await wait(250);
      } else if (e.type === "damage") {
        const ff = fighterAt(b, e.target);
        if (ff) {
          A.fx.set(ff.k.uid, { kind: "hit", t0: f, dir: 1 });
          setHp((h) => ({ ...h, [ff.k.uid]: e.hp }));
        }
        A.shake = 8;
        sfx(e.eff > 1 ? "hitStrong" : e.eff < 1 ? "hitWeak" : "hit", save);
        await wait(450);
      } else if (e.type === "heal") {
        const ff = fighterAt(b, e.target);
        if (ff) setHp((h) => ({ ...h, [ff.k.uid]: e.hp }));
        sfx("heal", save);
        await wait(300);
      } else if (e.type === "faint") {
        setLastTurn(null);
        const ff = b.sides[e.target.side].team.find((x) => x.k.hp <= 0 && !A.gone.has(x.k.uid) && x.k.uid === (fighterAt(b, e.target)?.k.uid ?? x.k.uid));
        if (ff) A.fx.set(ff.k.uid, { kind: "faint", t0: f, dir: 1 });
        sfx("faint", save);
        await wait(500);
      } else if (e.type === "swap") {
        setLastTurn(null);
        A.gone.delete(e.uid);
        A.fx.set(e.uid, { kind: "enter", t0: f, dir: 1 });
        await wait(300);
      } else if (e.type === "trust") {
        sfx(e.gain > 0 ? "trust" : "miss", save);
        bump((x) => x + 1);
        await wait(300);
      } else if (e.type === "knot") {
        sfx(e.ok ? "accord" : "miss", save);
        await wait(600);
      } else if (e.type === "end") {
        const outcome = applyOutcome(save, b);
        if (b.result === "won") sfx("win", save);
        setLearn(outcome.levelUps.flatMap((l) => l.pending.map((m) => ({ uid: l.uid, move: m }))));
        setMode({ m: "end", outcome });
        return;
      } else bump((x) => x + 1);
    }
    bump((x) => x + 1);
    startChoose();
  };

  const target = (moveId: string) => {
    const m = moveById(moveId)!;
    const foes = liveSlots(b, 1);
    if (m.target === "foe" && foes.length > 1) return setMode({ m: "target", move: moveId });
    choose({ kind: "move", move: moveId, target: foes[0] });
  };

  const effFor = (moveId: string, t: SlotRef | undefined) => {
    const m = moveById(moveId);
    const tf = t ? fighterAt(b, t) : null;
    if (!m || !tf || m.power === 0) return null;
    const e = effectiveness(m.affinity, speciesById(tf.k.species)?.affinities ?? []);
    return { e, weave: weaveName(b.sides[t!.side].tile?.id, m) };
  };

  const order = useMemo(() => (mode.m === "playing" || mode.m === "end" ? [] : predictedOrder(b, picks)), [b, picks, mode]);
  const defTarget = liveSlots(b, 1).find((r) => r.slot === lastTarget.slot) ?? liveSlots(b, 1)[0];

  // ---------------------------------------------------------------- panels
  const foePanel = (r: SlotRef) => {
    const f = fighterAt(b, r);
    if (!f || anim.current.gone.has(f.k.uid)) return null;
    const st = statsOf(f.k);
    const acc = f.accord;
    return (
      <div key={key(r)} className={`kw-panel kw-foe${speciesById(f.k.species)?.rarity === "boss" ? " is-boss" : ""}`} aria-label={`${displayName(f.k)} level ${f.k.level}`}>
        <b>{displayName(f.k)}{f.k.lamplit ? " ✦" : ""}</b> <small>Lv {f.k.level}</small>
        {speciesById(f.k.species)!.affinities.map((a) => <img key={a} className="kw-glyph" src={spriteDataUrl(affinityIcon(a), 1, undefined, "", `aff-${a}`)} width={12} height={12} alt={a} />)}
        {f.k.status && <img className="kw-glyph" src={spriteDataUrl(statusIcon(f.k.status), 1, undefined, "", `st-${f.k.status}`)} width={12} height={12} alt={STATUS_NAMES[f.k.status]} title={STATUS_NAMES[f.k.status]} />}
        <Bar label="HP" value={hp[f.k.uid] ?? f.k.hp} max={st.hp} />
        {acc && (acc.broken ? <small className="kw-muted">Accord lost</small> : acc.read ? (
          <div className="kw-want" title={WANT_TEXT[acc.want]}>
            <span className="kw-want-glyph" aria-hidden="true">{WANT_GLYPH[acc.want]}</span>
            <span>{acc.want}{acc.want === "curious" && acc.curiousOf ? ` (${acc.curiousOf})` : ""}</span>
            <span className="kw-pips" role="meter" aria-label="Trust" aria-valuemin={0} aria-valuemax={100} aria-valuenow={acc.trust}>{[0, 1, 2, 3, 4].map((i) => <i key={i} data-on={acc.trust >= (i + 1) * 20 || undefined} />)}</span>
          </div>
        ) : <small className="kw-muted">Want unknown. Read it.</small>)}
        {acc?.read && !acc.broken && <small className="kw-wantrule">{WANT_TEXT[acc.want]}</small>}
      </div>
    );
  };

  const nameOf = (r: SlotRef) => {
    const f = fighterAt(b, r);
    return f ? `${r.side === 0 ? "" : "foe "}${displayName(f.k)}` : "";
  };

  const noItems = save.difficulty === "wardened" && /^waystone-|^skyrest$/.test(save.area);
  const knots = Object.keys(save.bag).filter((id) => itemById(id)?.effect.kind === "knot");
  const usableItems = Object.keys(save.bag).filter((id) => {
    const k = itemById(id)?.effect.kind;
    return k === "snack" || k === "heal" || k === "verve" || k === "cure";
  });

  const commands = () => {
    if (!curF) return null;
    const usable = new Set(usableMoves(curF).map((m) => m.id));
    return (
      <>
        <div className="kw-moves" role="group" aria-label={`Moves for ${displayName(curF.k)}`}>
          {curF.k.moves.map((id, i) => {
            const m = moveById(id);
            if (!m) return null;
            const ef = effFor(id, defTarget);
            return (
              <button key={id} className="kw-btn kw-move" data-first={i === 0 || undefined} disabled={!usable.has(id)} onClick={() => target(id)} aria-label={`${m.name}, ${m.affinity}, ${verveCost(curF, m)} Verve, power ${m.power || "none"}${ef ? (ef.e > 1 ? ", strong" : ef.e < 1 ? ", weak" : "") : ""}`} title={m.text}>
                <span className="kw-move-name">{m.tile ? "✦" : ""}{m.name}</span>
                {m.affinity !== "none" ? <img className="kw-glyph" src={spriteDataUrl(affinityIcon(m.affinity), 1, undefined, "", `aff-${m.affinity}`)} width={12} height={12} alt="" /> : <span className="kw-glyph">—</span>}
                <span>{verveCost(curF, m)}V</span>
                <span>{m.power || "–"}</span>
                <span className="kw-eff">{ef ? (ef.e > 1 ? "▲" : ef.e < 1 ? "▼" : "—") : ""}{ef?.weave ? ` Weave: ${ef.weave}!` : ""}</span>
              </button>
            );
          })}
          <button className="kw-btn kw-move" data-first={usable.size === 0 || undefined} onClick={() => choose({ kind: "rest" })} title="Restores 40% Verve and braces until next turn.">
            <span className="kw-move-name">Rest</span><span /> <span>+V</span><span /><span />
          </button>
          {usable.size === 0 && <button className="kw-btn kw-move" onClick={() => choose({ kind: "move", move: "struggle", target: defTarget })}><span className="kw-move-name">Struggle</span></button>}
        </div>
        <div className="kw-row kw-cmdrow">
          <button className="kw-btn" disabled={!usableItems.length || noItems} title={noItems ? "Wardened: no items in Trials" : undefined} onClick={() => setMode({ m: "bag" })}>Bag</button>
          <button className="kw-btn" disabled={!benchFor().length} onClick={() => setMode({ m: "swap" })}>Swap</button>
          {b.kind === "wild" && <button className="kw-btn" disabled={liveSlots(b, 1).every((r) => fighterAt(b, r)!.accord?.read)} onClick={() => { liveSlots(b, 1).forEach((r) => readWant(b, r)); const t = liveSlots(b, 1).map((r) => { const a = fighterAt(b, r)!.accord!; return `${displayName(fighterAt(b, r)!.k)} is ${a.want}.`; }).join(" "); setMsg(t); setLog((l) => [...l, t]); sfx("read", save); bump((x) => x + 1); }}>Read</button>}
          {b.kind === "wild" && <button className="kw-btn" disabled={!knots.length} onClick={() => setMode({ m: "knot" })}>Knot</button>}
          {b.kind === "wild" && <button className="kw-btn" onClick={() => choose({ kind: "flee" })}>Flee</button>}
          {lastTurn && cur === firstSlot() && <button className="kw-btn" onClick={() => commit(lastTurn)}>Repeat (R)</button>}
          {cur === 1 && fighterAt(b, { side: 0, slot: 0 }) && <button className="kw-btn" onClick={back}>Back</button>}
        </div>
      </>
    );
  };

  const benchFor = () => b.sides[0].team.map((f, i) => ({ f, i })).filter(({ f, i }) => f.k.hp > 0 && !b.sides[0].active.includes(i) && !picks.some((p) => p?.kind === "swap" && p.to === i));

  const list = () => {
    switch (mode.m) {
      case "target":
        return (
          <div className="kw-list" role="group" aria-label="Target">
            {liveSlots(b, 1).map((r) => {
              const ef = effFor(mode.move, r);
              return <button key={key(r)} className="kw-btn" data-first={r.slot === defTarget?.slot || undefined} onClick={() => { setLastTarget(r); choose({ kind: "move", move: mode.move, target: r }); }}>{nameOf(r)} {ef ? (ef.e > 1 ? "▲ strong" : ef.e < 1 ? "▼ weak" : "— neutral") : ""}</button>;
            })}
            <button className="kw-btn" onClick={back}>Back</button>
          </div>
        );
      case "bag":
        return (
          <div className="kw-list" role="group" aria-label="Bag">
            {usableItems.map((id, i) => <button key={id} className="kw-btn" data-first={i === 0 || undefined} onClick={() => setMode({ m: "bagTarget", item: id })}>{itemById(id)!.name} ×{save.bag[id]} <small className="kw-muted">{itemById(id)!.text}</small></button>)}
            <button className="kw-btn" onClick={back}>Back</button>
          </div>
        );
      case "bagTarget": {
        const it = itemById(mode.item)!;
        const side = it.effect.kind === "snack" ? 1 : 0;
        return (
          <div className="kw-list" role="group" aria-label={`Use ${it.name} on`}>
            {liveSlots(b, side).map((r, i) => <button key={key(r)} className="kw-btn" data-first={i === 0 || undefined} onClick={() => choose({ kind: "item", item: mode.item, target: r })}>{it.name} → {nameOf(r)}</button>)}
            <button className="kw-btn" onClick={back}>Back</button>
          </div>
        );
      }
      case "knot":
        return (
          <div className="kw-list" role="group" aria-label="Offer a Knot">
            {knots.flatMap((id) => liveSlots(b, 1).map((r) => {
              const f = fighterAt(b, r)!;
              const it = itemById(id)!;
              const e = it.effect.kind === "knot" ? it.effect : { mult: 1, heart: false };
              const p = f.accord ? knotChance({ rarity: speciesById(f.k.species)!.rarity, trust: f.accord.trust, knotMult: e.mult, heart: e.heart, status: f.k.status, hpRatio: f.k.hp / statsOf(f.k).hp, difficulty: save.difficulty }) : 0;
              return <button key={id + key(r)} className="kw-btn" disabled={!f.accord || f.accord.broken} onClick={() => choose({ kind: "knot", item: id, target: r })}>{it.name} ×{save.bag[id]} → {displayName(f.k)}: <b>{chanceWord(p)}</b> <small className="kw-muted">({Math.round(p * 100)}%)</small></button>;
            }))}
            <button className="kw-btn" onClick={back}>Back</button>
          </div>
        );
      case "swap":
        return (
          <div className="kw-list" role="group" aria-label="Swap in">
            {benchFor().map(({ f, i }, n) => <button key={f.k.uid} className="kw-btn" data-first={n === 0 || undefined} onClick={() => choose({ kind: "swap", to: i })}>{displayName(f.k)} · Lv {f.k.level} · HP {f.k.hp}/{statsOf(f.k).hp}</button>)}
            <button className="kw-btn" onClick={back}>Back</button>
          </div>
        );
      case "replace":
        return (
          <div className="kw-list" role="group" aria-label="Send out">
            <p>Who steps in?</p>
            {b.sides[0].team.map((f, i) => ({ f, i })).filter(({ f, i }) => f.k.hp > 0 && !b.sides[0].active.includes(i)).map(({ f, i }, n) => (
              <button key={f.k.uid} className="kw-btn" data-first={n === 0 || undefined} onClick={() => { const ev = replace(b, needsReplace(b)[0], i); void play(ev); }}>{displayName(f.k)} · HP {f.k.hp}/{statsOf(f.k).hp}</button>
            ))}
          </div>
        );
      default:
        return commands();
    }
  };

  if (mode.m === "end") return <Victory b={b} save={save} outcome={mode.outcome} learn={learn} setLearn={setLearn} onDone={() => onEnd(b.result, mode.outcome)} />;

  const curSt = curF ? statsOf(curF.k) : null;
  const foes = <div className={compact ? "kw-foes is-compact" : "kw-foes"}>{([0, 1] as const).map((slot) => foePanel({ side: 1, slot }))}</div>;
  const panel = (
    <div className="kw-battlebar-in" onKeyDown={onKey}>
      {compact && foes}
      {b.weather !== "clear" && <p className="kw-weather" title={WEATHER_TEXT[b.weather]}>{WEATHER_TEXT[b.weather]}</p>}
      {order.length > 0 && (
        <ol className="kw-initiative" aria-label="Predicted turn order">
          {order.map((r) => <li key={key(r)} data-side={r.side}>{nameOf(r)}</li>)}
        </ol>
      )}
      <div className="kw-bmsg" role="status" aria-live="polite">{msg}</div>
      {showLog && (
        <div className="kw-panel kw-blog" role="log" aria-label="Battle log">
          <button className="kw-btn" onClick={() => setShowLog(false)}>Close log</button>
          {log.map((l, i) => <p key={i}>{l}</p>)}
        </div>
      )}
      <div className="kw-panel kw-cmd" ref={cmd}>
        <div className="kw-mine">
          {([0, 1] as const).map((slot) => {
            const f = fighterAt(b, { side: 0, slot });
            if (!f) return null;
            const st = statsOf(f.k);
            return (
              <div key={slot} className="kw-mine-card" data-cur={(slot === cur && (mode.m === "choose" || mode.m === "target")) || undefined}>
                <b>{displayName(f.k)}</b> <small>Lv {f.k.level}</small>
                {f.k.status && <img className="kw-glyph" src={spriteDataUrl(statusIcon(f.k.status), 1, undefined, "", `st-${f.k.status}`)} width={12} height={12} alt={STATUS_NAMES[f.k.status]} />}
                <Bar label="HP" value={hp[f.k.uid] ?? f.k.hp} max={st.hp} />
                <Bar label="Verve" value={f.k.verve} max={st.verve} />
              </div>
            );
          })}
        </div>
        <div className="kw-actions">
          {mode.m === "playing" || mode.m === "intro" ? <p className="kw-muted">…</p> : (
            <>
              {(mode.m === "choose" || mode.m === "target") && curF && curSt && <p className="kw-cmdfor">What will {displayName(curF.k)} do?</p>}
              {list()}
            </>
          )}
        </div>
      </div>
    </div>
  );
  return (
    <>
      {!compact && foes}
      {bar ? createPortal(panel, bar) : panel}
    </>
  );
}

function Victory({ b, save, outcome, learn, setLearn, onDone }: { b: Battle; save: KwSave; outcome: Outcome; learn: Array<{ uid: string; move: string }>; setLearn: (l: Array<{ uid: string; move: string }>) => void; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.querySelector<HTMLButtonElement>("button")?.focus(), [learn.length]);
  const head = b.result === "won" ? "Victory" : b.result === "accord" ? "Accord" : b.result === "fled" ? "Away" : "Out of breath";
  const pending = learn[0];
  const pk = pending ? save.party.find((k) => k.uid === pending.uid) : null;
  return (
    <div className="kw-overlay" role="dialog" aria-label={head} ref={ref}>
      <div className="kw-panel is-primary kw-victory">
        <h2>{head}</h2>
        {b.result === "accord" && b.joined && <p><b>{speciesById(b.joined.species)!.name}</b> joins you{outcome.joined === "commons" ? " and waits in the Commons" : ""}.{b.joined.lamplit ? " It glows with lamplight." : ""}</p>}
        {b.result === "lost" && <p>You hurry back to the Hearth. {outcome.coins < 0 ? `You dropped ${-outcome.coins} coins on the way.` : ""}</p>}
        {outcome.coins > 0 && <p>{b.foeName} hands you {outcome.coins} coins.</p>}
        <ul className="kw-cards">
          {outcome.exp.map((e) => {
            const k = save.party.find((x) => x.uid === e.uid);
            if (!k) return null;
            const lu = outcome.levelUps.find((l) => l.uid === e.uid);
            return (
              <li key={e.uid} className="kw-card kw-card-plain">
                <div>
                  <b>{displayName(k)}</b> +{e.amount} EXP{lu ? ` · Lv ${lu.from} → ${lu.to}` : ""}
                  {lu && <small className="kw-deltas">{(["hp", "atk", "grd", "wit", "spi", "spd"] as const).map((s) => `${s.toUpperCase()} +${lu.after[s] - lu.before[s]}`).join(" · ")}</small>}
                  {lu?.learned.map((m) => <small key={m}> Learned {moveById(m)?.name}.</small>)}
                </div>
              </li>
            );
          })}
        </ul>
        {outcome.ripened.map((r) => <p key={r.uid} className="kw-ripen"><b>{speciesById(r.from)?.name} ripens into {speciesById(r.to)?.name}.</b></p>)}
        {pending && pk ? (
          <div className="kw-page">
            <p>{displayName(pk)} wants to learn <b>{moveById(pending.move)?.name}</b>, but knows four moves. Forget one?</p>
            <div className="kw-row">
              {pk.moves.map((m) => <button key={m} className="kw-btn" onClick={() => { pk.moves = pk.moves.map((x) => (x === m ? pending.move : x)); setLearn(learn.slice(1)); }}>Forget {moveById(m)?.name}</button>)}
              <button className="kw-btn" onClick={() => setLearn(learn.slice(1))}>Keep all</button>
            </div>
          </div>
        ) : (
          <button className="kw-btn is-primary" onClick={onDone}>Continue</button>
        )}
      </div>
    </div>
  );
}
