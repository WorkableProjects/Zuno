import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ACHIEVEMENTS, getProgress, onUnlock } from "../../lib/achievements";
import { loadTrophyPop, subscribeTrophyPop } from "../../app/storage";
import { yieldMusic } from "../../lib/audio";
import { watchFollowed } from "../../lib/following";
import { isLaunching, onCurtain } from "../ui/launchShow";
import { rarityOf, trophyCase } from "../../lib/trophies";
import { METALS, onCustom, tierNameOf, type TrophyShown } from "../../lib/customTrophies";
import { playTrophy } from "../../lib/sfx";
import { ZunoMark } from "../brand/Logo";
import { Emblem, TrophyArt, TrophyCup3D } from "./TrophyArt";
import { MadeShow } from "./MadeShow";
import { isReducedMotion } from "../../lib/reducedMotion";
import { cleanArt, cleanShow } from "../../lib/trophyShow";
import { GodShow } from "./GodShow";
import { SecretShow } from "./SecretShow";
import { TrophyIcon } from "./TrophyIcon";
import "./trophyNotice.css";
import "./secretShow.css";
import "./godShow.css";

/** Shows a trophy's animation again (TrophyView.tsx). It is not earned again. */
const replays = new Set<(d: TrophyShown) => void>();
export const replayTrophy = (d: TrophyShown) => replays.forEach((f) => f(d));
const onReplay = (f: (d: TrophyShown) => void) => { replays.add(f); return () => void replays.delete(f); };

/** How long one stays, from first to last. The same lengths are in trophyNotice.css (--all, and --wait before the platinum's). */
const STAY_MS = 6000, QUICK_MS = 4200, PLATINUM_MS = 10600, SECRET_MS = 12300, GOD_MS = 17550;
const SHARDS = 34, SPARKS = 18;

/** Trophies nobody has seen pop yet, so that leaving in the middle of a row of them loses none. */
const UNSEEN = "zuno.trophies.unseen";
const unseen = (): TrophyShown[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(UNSEEN) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is TrophyShown => typeof x?.id === "string" && typeof x.label === "string" && (METALS.includes(x.tier) || x.tier === "god")).map((x) => ({ ...x, art: cleanArt(x.art), show: cleanShow(x.show) ?? undefined })) : [];
  } catch {
    return [];
  }
};
const keep = (list: TrophyShown[]) => {
  try {
    localStorage.setItem(UNSEEN, JSON.stringify(list.map(({ id, label, tier, tierLabel, colors, emblem, art, show }) => ({ id, label, tier, tierLabel, colors, emblem, art, show }))));
  } catch {
    /* optional */
  }
};

/**
 * A trophy, the way a console says it: a dark plate slides in at the top right with the trophy's own picture, its metal, its name
 * and the mark. The platinum first takes the middle of the screen: its cup comes up spinning, locks on the chord, throws light,
 * and flies into the plate. One at a time, in the order they were earned; nothing here can be pressed, so it never takes a click
 * from a game.
 */
export function TrophyNotice({ hold = false }: { /** Keep them waiting: nobody is through the profile screen yet. */ hold?: boolean }) {
  const [queue, setQueue] = useState<Array<{ key: number; def: TrophyShown }>>([]);
  const n = useRef(0);
  // The player's choice (Settings): full shows, short plates, or none at all. They are earned either way.
  const popPref = useSyncExternalStore(subscribeTrophyPop, loadTrophyPop, () => "full" as const);
  const popRef = useRef(popPref);
  popRef.current = popPref;
  useEffect(() => { if (popPref === "off") { setQueue([]); keep([]); } }, [popPref]);
  useEffect(() => {
    const add = (def: TrophyShown) => setQueue((q) => [...q, { key: ++n.current, def }]);
    setQueue([]);
    if (popRef.current !== "off") unseen().forEach(add); else keep([]);
    const pop = (def: TrophyShown) => { if (popRef.current === "off") return; keep([...unseen(), def]); add(def); };
    const offs = [onUnlock(pop), onCustom(pop), onReplay(add), watchFollowed((_, half) => playTrophy(half ? "half" : "tick"))];
    return () => offs.forEach((off) => off());
  }, []);
  const skipOne = () => setQueue((q) => { const [first, ...rest] = q; if (first) keep(unseen().filter((x) => x.id !== first.def.id)); return rest; });
  const skipAll = () => { setQueue([]); keep([]); };
  // With more behind it, a plate is quicker. Settled when it comes in, so that it never changes its pace on the way.
  const pace = useRef({ key: 0, quick: false });
  // A new one does not drop in over a game that is opening. One already up stays where it is.
  const curtain = useSyncExternalStore(onCurtain, isLaunching, () => false);
  const now = hold || popPref === "off" || (curtain && pace.current.key !== queue[0]?.key) ? undefined : queue[0];
  const short = popPref === "short";
  if (now && pace.current.key !== now.key) pace.current = { key: now.key, quick: queue.length > 1 };
  const quick = pace.current.quick;
  const row = useRef({ at: -1e9, n: 0 }), level = useRef(trophyCase(getProgress()).level);
  useEffect(() => {
    if (!now) return;
    const top = grand(now.def) && !short;
    // Several in a row climb one note each. The hardest ring on.
    const at = performance.now();
    row.current = at - row.current.at < 9000 ? { at, n: row.current.n + 1 } : { at, n: 0 };
    const known = ACHIEVEMENTS.find((a) => a.id === now.def.id);
    const show = short || isReducedMotion() ? undefined : now.def.show;
    yieldMusic(show ? show.len * 1000 : top ? (now.def.tier === "god" ? 9000 : 5000) : 1800);
    // A trophy with a show of its own has its sound where the show wants it.
    const ring = !show ? 0 : show.sound === "none" ? 0 : window.setTimeout(() => playTrophy(show.sound as Exclude<typeof show.sound, "none">), show.at * 1000);
    if (!show) playTrophy(now.def.tier, row.current.n, !!known && rarityOf(known) === "Ultra rare");
    // A new level is told once this one has had its moment.
    const lv = trophyCase(getProgress()).level, higher = lv > level.current;
    level.current = lv;
    const later = higher && !top ? window.setTimeout(() => playTrophy("level"), 2100) : 0;
    keep(unseen().filter((x) => x.id !== now.def.id));
    const t = window.setTimeout(() => setQueue((q) => q.filter((x) => x.key !== now.key)), show ? (show.len + 0.3) * 1000 + STAY_MS : now.def.tier === "god" ? GOD_MS : now.def.tier === "secret" ? SECRET_MS : top ? PLATINUM_MS : quick ? QUICK_MS : STAY_MS);
    return () => { window.clearTimeout(t); window.clearTimeout(later); window.clearTimeout(ring); };
  }, [now?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="tn-place" role="status" aria-live="polite">
      {now && <Notice key={now.key} def={now.def} quick={quick} short={short} waiting={queue.length - 1} onSkip={skipOne} onSkipAll={skipAll} />}
    </div>
  );
}

/** These take the whole screen first. */
const grand = (def: TrophyShown) => !!def.show || ["platinum", "secret", "god"].includes(def.tier);

const fan = (i: number, n: number, near: number, step: number) => {
  const a = (i / n) * Math.PI * 2 + (i % 3) * 0.14, d = near + (i % 5) * step;
  return { "--x": `${Math.round(Math.cos(a) * d)}px`, "--y": `${Math.round(Math.sin(a) * d)}px`, "--d": `${(i % 4) * 35}ms`, "--r": `${(i * 67) % 360}deg` } as React.CSSProperties;
};

function Notice({ def, quick, short = false, waiting = 0, onSkip, onSkipAll }: { def: TrophyShown; quick: boolean; short?: boolean; waiting?: number; onSkip?: () => void; onSkipAll?: () => void }) {
  const top = grand(def) && !short;
  const plate = useRef<HTMLDivElement>(null), hero = useRef<HTMLDivElement>(null);
  // Where the platinum's cup flies to: the middle of the picture on the plate, measured where the plate will rest.
  useLayoutEffect(() => {
    const h = hero.current, el = plate.current, place = el?.parentElement;
    const art = el?.querySelector<HTMLElement>(".tart");
    if (!h || !el || !place || !art) return;
    let x = art.offsetWidth / 2, y = art.offsetHeight / 2;
    for (let n: HTMLElement | null = art; n && n !== document.body; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop; }
    h.style.setProperty("--fx", `${Math.round(x - window.innerWidth / 2)}px`);
    h.style.setProperty("--fy", `${Math.round(y - window.innerHeight * 0.44)}px`);
    h.style.setProperty("--fs", String((art.offsetWidth * 0.84) / Math.max(1, h.querySelector<HTMLElement>(".tn-hero-cup")!.offsetWidth)));
  }, []);
  const secret = def.tier === "secret", god = def.tier === "god";
  const fly = <span className="tn-fly"><span className="tn-hero-cup"><TrophyCup3D def={def} layers={13} /></span></span>;
  return (
    <>
      {def.show && !short && (
        <div ref={hero} className="tn-hero is-made" aria-hidden="true" style={{ "--go": `${def.show.len - 0.35}s` } as React.CSSProperties}>
          <MadeShow show={def.show} emblem={<Emblem def={def} strokeWidth={2.2} />} cup={fly} />
        </div>
      )}
      {top && !def.show && (
        <div ref={hero} className="tn-hero" data-tier={def.tier} aria-hidden="true">
          <span className="tn-dark" />
          <span className="tn-rays" /><span className="tn-rays is-back" />
          <span className="tn-halo" />
          <i className="tn-wave" /><i className="tn-wave" /><i className="tn-wave" />
          <span className="tn-sparks">{Array.from({ length: SPARKS }, (_, i) => <i key={i} style={fan(i, SPARKS, 170, 42)} />)}</span>
          {god ? <GodShow>{fly}</GodShow> : secret ? <SecretShow>{fly}</SecretShow> : fly}
          <span className="tn-flash" />
          <span className="tn-burst">{Array.from({ length: SHARDS }, (_, i) => <i key={i} style={fan(i, SHARDS, 200, 74)} />)}</span>
          {!secret && !god && <strong className="tn-word">{[..."PLATINUM"].map((c, i) => <b key={i} style={{ "--i": i } as React.CSSProperties}>{c}</b>)}</strong>}
        </div>
      )}
      <div ref={plate} className="tn" data-tier={def.tier} data-quick={quick && !def.show ? "" : undefined} style={def.show && !short ? ({ "--wait": `${def.show.len - 0.1}s`, "--all": "6s" } as React.CSSProperties) : undefined}>
        <div className="tn-box">
          <TrophyArt def={def} solid />
          <span className="tn-text">
            <strong><TrophyIcon tier={def.tier} size={30} colors={def.colors} /> <span className="sr-only">{tierNameOf(def)} trophy: </span>{def.label}</strong>
            <small>Trophy earned!</small>
          </span>
          {onSkip && <span className="tn-skips"><button type="button" className="tn-skip" onClick={onSkip} aria-label="Skip this trophy notice">Skip</button>{waiting > 0 && onSkipAll && <button type="button" className="tn-skip" onClick={onSkipAll} aria-label={`Skip all ${waiting} waiting trophy notices`}>Skip all {waiting}</button>}</span>}
          <span className="tn-seal" aria-hidden="true">
            <svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="29" pathLength="1" /></svg>
            <span><ZunoMark size={26} /></span>
          </span>
          <i className="tn-sheen" />
        </div>
      </div>
    </>
  );
}
