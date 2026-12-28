import { useMemo, useState } from "react";
import { Bell, BellRing, Play } from "lucide-react";
import { getEngine, listEngines } from "../../games/registry";
import { ACHIEVEMENTS, SOCIAL, TIER_LABEL, type AchievementDef } from "../../lib/achievements";
import { useCustomTrophies } from "../../lib/customTrophies";
import { FOLLOW_MAX, toggleMark, useMarked } from "../../lib/following";
import { playSfx } from "../../lib/sfx";
import { trophyCase, trophyList } from "../../lib/trophies";
import { Meter, TrophyCounts, useProgress } from "./HomeScreen";
import { TrophyArt } from "./TrophyArt";
import { replayTrophy } from "./TrophyNotice";
import "./trophyPanel.css";

const FILTERS = [["all", "All"], ["left", "Still to earn"], ["won", "Earned"]] as const;

/** Your trophies inside the control center: the game you are in first, any other a press away. A game underneath is not left for it. */
export function TrophyPanel({ gameType, onStats }: { gameType: string | null; onStats?: () => void }) {
  const progress = useProgress(), made = useCustomTrophies(), follow = useMarked("follow");
  const [shelf, setShelf] = useState(gameType ?? "zuno"), [show, setShow] = useState<(typeof FILTERS)[number][0]>("all"), [open, setOpen] = useState<string | null>(null), [bare, setBare] = useState<ReadonlySet<string>>(new Set());
  const shelves = useMemo(() => {
    const all = [...listEngines().map((e) => [e.gameType, e.title] as const), [SOCIAL, "Friends"] as const, ["zuno", "Zuno"] as const, ...(made.length ? [["made", "From the admin"] as const] : [])];
    return gameType ? [...all.filter(([k]) => k === gameType), ...all.filter(([k]) => k !== gameType)] : all;
  }, [gameType, made.length]);
  const defs = shelf === "zuno" ? ACHIEVEMENTS.filter((a) => !a.gameType) : shelf === "made" ? [] : trophyList(shelf), own = shelf === "zuno" || shelf === "made" ? null : trophyCase(progress, shelf);
  const won = (a: AchievementDef) => !!progress[a.id]?.at, list = defs.filter((a) => show === "all" || won(a) === (show === "won"));
  const day = (at: number) => new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  return (
    <>
      <header className="tp-head"><h2>Trophies</h2><select className="input" value={shelf} aria-label="Trophies of" data-autofocus="" onChange={(e) => { setShelf(e.target.value); setOpen(null); }}>{shelves.map(([k, t]) => <option key={k} value={k}>{t}{k === gameType ? " (playing)" : ""}</option>)}</select></header>
      {/* The same shelves as buttons, for a controller: a list box cannot be opened with one. */}
      <div className="tp-shelves" role="group" aria-label="Trophies of">{shelves.map(([k, t]) => <button key={k} type="button" aria-pressed={shelf === k} onClick={() => { setShelf(k); setOpen(null); }}>{getEngine(k)?.title ?? t}</button>)}</div>
      {own && <div className="tp-sum"><TrophyCounts own={own} size={30} /><Meter value={own.earned.length / Math.max(1, own.total)} label={`${own.earned.length} of ${own.total} earned`} /><b>{own.earned.length} of {own.total}</b></div>}
      {shelf !== "made" && <div className="tp-filter" role="group" aria-label="Show">{FILTERS.map(([k, t]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)}>{t}</button>)}</div>}
      <ul className="tp-list">
        {shelf === "made" && made.map((t) => <li key={t.id}><button type="button" data-sfx="none" onClick={() => replayTrophy(t)}><TrophyArt def={t} /><span><strong>{t.label}</strong><small>{t.description || "Given by the admin"}</small></span><em><Play size={15} aria-hidden="true" /> Watch</em></button></li>)}
        {list.map((a) => {
          const p = progress[a.id], got = won(a), covered = a.hidden && !got && !bare.has(a.id), n = Math.min(a.goal, p?.count ?? 0), on = follow.includes(a.id);
          return (
            <li key={a.id} data-got={got || undefined} data-open={open === a.id || undefined}>
              <button type="button" aria-expanded={open === a.id} onClick={() => { if (covered) setBare((b) => new Set(b).add(a.id)); setOpen(open === a.id ? null : a.id); }}>
                {covered ? <span className="tp-dark" aria-hidden="true">?</span> : <TrophyArt def={a} />}
                <span><strong>{covered ? "Hidden trophy" : a.label}</strong><small>{covered ? "Press to see what it is." : a.description}</small>{!got && a.goal > 1 && !covered && <Meter value={n / a.goal} label={`${a.label}: ${n} of ${a.goal}`} />}</span>
                <em>{got ? day(p!.at!) : a.goal > 1 ? `${n} of ${a.goal}` : TIER_LABEL[a.tier]}</em>
              </button>
              {open === a.id && !covered && <p>{TIER_LABEL[a.tier]}{a.missable && !got ? ", one chance only" : ""}
                {got ? <button type="button" className="btn btn-secondary" data-sfx="none" onClick={() => replayTrophy(a)}><Play size={15} /> Watch again</button>
                  : <button type="button" className="btn btn-secondary" disabled={!on && follow.length >= FOLLOW_MAX} onClick={() => { toggleMark("follow", a.id); playSfx("equip"); }}>{on ? <BellRing size={15} /> : <Bell size={15} />} {on ? "Stop following" : "Follow"}</button>}
              </p>}
            </li>
          );
        })}
        {shelf !== "made" && !list.length && <li className="tp-none">{show === "won" ? "None yet." : "All of them are yours."}</li>}
      </ul>
      {onStats && <button type="button" className="btn btn-quiet" onClick={onStats}>All your stats</button>}
    </>
  );
}
