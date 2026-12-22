/** A player's page. It grows out of whatever was pressed to open it. */
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Lock, Play as PlayIcon, X } from "lucide-react";
import { cutPlayer, franchiseTag, fullStats, hurtOf, OFFSEASON, playThrough, promotePs, restructure, severityOf, SEVERITY_LABEL, tagValue, toggleIR } from "../gmCareer";
import { ATTR_LABELS, type AttrKey, type Career, type Player, type PlaySpec, type StatLine } from "../gmTypes";
import { contractSummary, fullName, ovr, OVR_WEIGHTS, passerRating, POS_GROUP, schemeFit } from "../gmPlayers";
import { abilitiesOf, doPlayerAction, growthOf, moodOf, playerActions, ratingChange } from "./living";
import { MS, play, reducedMotion } from "./motion";
import { Ask, Bar, Btn, Club, Delta, Empty, Flag, Mark, Portrait, Ring, Roll, Scroller, Slab, toneOf, useKeys, useHints, useShell } from "./parts";
import { cash, heightText, isStarter, moraleWord, plural, skillGroups, slotOf } from "./selectors";
import { Highlight } from "./BoxScore";
import { GrowthPanel } from "./Roster";
import { Talks } from "./Talks";
import { teamVars } from "./theme";
import { useGm } from "../screens/ui";

type Tab = "overview" | "personality" | "growth" | "abilities" | "stats";
const TABS: Array<[Tab, string]> = [["overview", "Overview"], ["personality", "Personality"], ["growth", "Growth"], ["abilities", "Abilities"], ["stats", "Stats and film"]];

export function PlayerPage({ id, onClose }: { id: number; onClose: () => void }) {
  const { c } = useGm();
  if (!c.players[id]) return (
    <div className="gx-pp"><header className="gx-pp-head"><h1 tabIndex={-1} data-screen-title>Player not found</h1><button type="button" className="gx-x" onClick={onClose} aria-label="Close player"><X size={22} aria-hidden="true" /></button></header><Empty>This player is no longer in the league database.</Empty></div>
  );
  return <Page p={c.players[id]} onClose={onClose} />;
}

function Page({ p, onClose }: { p: Player; onClose: () => void }) {
  const { c } = useGm();
  const { origin } = useShell();
  const [tab, setTab] = useState<Tab>("overview");
  const root = useRef<HTMLDivElement>(null), face = useRef<HTMLDivElement>(null), body = useRef<HTMLDivElement>(null);
  const team = p.teamId !== null ? c.teams[p.teamId] : null;
  const mine = p.teamId === c.userTeam;

  useLayoutEffect(() => {
    const from = origin.current;
    origin.current = null;
    const el = root.current;
    if (!el) return;
    if (from && !reducedMotion()) {
      const r = el.getBoundingClientRect();
      el.style.transformOrigin = `${from.left + from.width / 2 - r.left}px ${from.top + from.height / 2 - r.top}px`;
      play(el, { opacity: 0, transform: `scale(${Math.max(0.12, from.width / r.width)})` }, { opacity: 1, transform: "none" }, { ms: MS.move + 60 });
    } else play(el, { opacity: 0, transform: "translateY(26px)" }, { opacity: 1, transform: "none" }, { ms: MS.move });
    // He turns to face you.
    play(face.current, { opacity: 0.2, transform: "perspective(900px) rotateY(-62deg) translateX(-12%)" }, { opacity: 1, transform: "none" }, { ms: MS.stage, delay: 90 });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (t: Tab) => {
    const d = Math.sign(TABS.findIndex(([x]) => x === t) - TABS.findIndex(([x]) => x === tab)) || 1;
    setTab(t);
    requestAnimationFrame(() => play(body.current, { opacity: 0, transform: `translateX(${d * 34}px)` }, { opacity: 1, transform: "none" }, { ms: 220 }));
  };
  useHints([["1-5", "Page tabs"]]);
  useKeys((e) => { const t = TABS[Number(e.key) - 1]; if (t) { e.preventDefault(); go(t[0]); } });

  const fit = team ? schemeFit(p, team.offScheme, team.defBase) : 0;
  const facts: Array<[string, string]> = [
    ["Age", `${p.age}`], ...(p.heightIn ? [["Height", heightText(p.heightIn)] as [string, string]] : []), ...(p.weightLb ? [["Weight", `${p.weightLb} lb`] as [string, string]] : []),
    ["Experience", p.yrs === 0 ? "Rookie" : plural(p.yrs, "year")], ["College", p.college], ["Drafted", p.draft ? `${p.draft.year}, round ${p.draft.round}, #${p.draft.pick}` : "Undrafted"],
  ];
  return (
    <div className="gx-pp" ref={root} style={team ? teamVars(team) : undefined}>
      <header className="gx-pp-head">
        {team && <Mark team={team} className="gx-pp-mark" />}
        <div className="gx-pp-face" ref={face}><Portrait player={p} mood={(moodOf(c, p)?.value ?? p.morale) < 45 ? "annoyed" : (moodOf(c, p)?.value ?? p.morale) >= 80 ? "pleased" : "neutral"} /></div>
        <div className="gx-pp-id">
          <p>{team ? <Club team={team} full /> : p.retired ? "Retired" : "Free agent"}{p.ps && <Flag tone="warn">Practice squad</Flag>}{p.captain && <Flag tone="good">Captain</Flag>}</p>
          <h1 tabIndex={-1} data-screen-title><span>{p.first}</span>{p.last}</h1>
          <p className="gx-pp-sub"><b>{p.pos}</b><b>#{p.num}</b>{p.archetype}</p>
          <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
        <div className="gx-pp-ovr"><strong><Roll value={ovr(p)} /></strong><span>Overall</span><span className="gx-pp-dev">{p.dev === "Normal" ? "Normal development" : `${p.dev} development`}</span>{team && fit !== 0 && <span>Scheme fit <Delta v={fit} /></span>}</div>
        <button type="button" className="gx-x" onClick={onClose} aria-label="Close player"><X size={22} aria-hidden="true" /></button>
      </header>
      <div className="gx-pp-tabs" role="tablist" aria-label={`${fullName(p)} pages`}>
        {TABS.map(([t, l]) => <button key={t} id={`pp-${t}`} type="button" role="tab" aria-selected={tab === t} aria-controls="pp-body" tabIndex={tab === t ? 0 : -1} onClick={() => go(t)} onKeyDown={(e) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return; e.preventDefault(); e.stopPropagation(); const n = TABS[(TABS.findIndex(([x]) => x === tab) + d + TABS.length) % TABS.length][0]; go(n); document.getElementById(`pp-${n}`)?.focus(); }}>{l}</button>)}
      </div>
      <div className="gx-pp-body" id="pp-body" role="tabpanel" aria-labelledby={`pp-${tab}`} ref={body}>
        {tab === "overview" && <Overview p={p} mine={mine} onClose={onClose} />}
        {tab === "personality" && <Personality p={p} mine={mine} />}
        {tab === "growth" && <GrowthTab p={p} mine={mine} />}
        {tab === "abilities" && <Abilities p={p} />}
        {tab === "stats" && <Stats p={p} />}
      </div>
    </div>
  );
}

function Overview({ p, mine, onClose }: { p: Player; mine: boolean; onClose: () => void }) {
  const { c } = useGm();
  const m = moodOf(c, p);
  const mood = m?.value ?? p.morale;
  const weeks = p.injury?.weeks ?? 0;
  const hv = p.injury ? Math.max(6, 100 - weeks * 9) : hurtOf(p) ? 70 : 100;
  const main = (Object.keys(OVR_WEIGHTS[p.pos]) as AttrKey[]).sort((a, b) => (OVR_WEIGHTS[p.pos][b] ?? 0) - (OVR_WEIGHTS[p.pos][a] ?? 0));
  const keys = [...main, ...(["spd", "str", "agi", "awr"] as AttrKey[]).filter((k) => !main.includes(k))];
  return (
    <div className="gx-pp-over">
      <div className="gx-pp-left">
        <Slab className="gx-pair">
          <Ring value={mood} label={m?.label ?? moraleWord(mood)} note="Morale" tone={toneOf(mood, 65, 45)} />
          <div className={p.injury ? "gx-crack" : ""}><Ring value={hv} center={p.injury ? `${weeks} wk` : hurtOf(p) ? "Hurt" : "Fit"} label="Health" note={p.injury ? "until he is back" : hurtOf(p) ? `${hurtOf(p)!.weeks} wk to heal` : "No injury"} tone={p.injury ? "bad" : hurtOf(p) ? "warn" : "good"} /></div>
        </Slab>
        {(m || p.focus) && <Slab title="What he wants"><p>{m?.wants ?? `He cares most about ${p.focus}.`}</p>{m && <p className="gx-dim">{m.reason}</p>}</Slab>}
        {p.injury && <Flag tone="bad">{p.injury.name}, {SEVERITY_LABEL[severityOf(p)].toLowerCase()}{p.injury.ir ? ", on injured reserve" : ""}</Flag>}
        {hurtOf(p) && <Flag tone="warn">Playing through {hurtOf(p)!.name.toLowerCase()}: -{hurtOf(p)!.penalty} to every rating</Flag>}
        <Slab title={p.archetype}><ul className="gx-skills">{skillGroups(p).map((s) => <li key={s.label}><span>{s.label}</span><Bar value={s.value} /><b>{s.value}</b></li>)}</ul></Slab>
      </div>
      <Slab className="gx-pp-core" title="Core ratings">
        <ul className="gx-attrs">{keys.map((k) => { const d = ratingChange(c, p, k); return <li key={k} className={main.includes(k) ? "is-main" : ""}><span>{ATTR_LABELS[k]}</span><Bar value={p.attrs[k]} tone={p.attrs[k] >= 85 ? "good" : "team"} /><b>{p.attrs[k]}</b>{d !== undefined && <Delta v={d} />}</li>; })}</ul>
        <p className="gx-dim">Ratings in bold count toward his overall.</p>
        {(() => { const ab = abilitiesOf(c, p); return ab.length ? <div className="gx-badges">{ab.slice(0, 4).map((a) => <span key={a.id} className={`gx-badge is-${a.tier}`} title={a.text}>{a.name}</span>)}</div> : null; })()}
      </Slab>
      <div className="gx-pp-right">
        <Contract p={p} />
        {mine && <Actions p={p} onClose={onClose} />}
      </div>
    </div>
  );
}

function Contract({ p }: { p: Player }) {
  const { c } = useGm();
  const yrs = p.contract.years;
  const top = Math.max(1, ...yrs.map((y) => y.cap));
  const s = contractSummary(p);
  return (
    <Slab title="Contract" aside={p.contract.tagged ? <Flag tone="warn">Franchise tag</Flag> : p.contract.rookie ? <span className="gx-dim">Rookie deal</span> : undefined}>
      {yrs.length ? (
        <>
          <div className="gx-deal" role="img" aria-label={yrs.map((y, i) => `${c.year + i}: ${cash(y.cap)} cap hit, ${cash(y.guar)} guaranteed`).join("; ")}>
            {yrs.map((y, i) => <div key={i} aria-hidden="true"><b>{cash(y.cap)}</b><i><u style={{ transform: `scaleY(${y.cap / top})` }} /><s style={{ transform: `scaleY(${Math.min(y.guar, y.cap) / top})` }} /></i><span>{c.year + i + (OFFSEASON.includes(c.phase) && c.phase !== "resign" ? 1 : 0)}</span></div>)}
          </div>
          <p className="gx-dim">Cap hit by year. The solid part is guaranteed, {cash(s.guaranteed)} in all.</p>
        </>
      ) : <Empty>No contract on file.</Empty>}
    </Slab>
  );
}

function Actions({ p, onClose }: { p: Player; onClose: () => void }) {
  const { c, update, go } = useGm();
  const { save } = useShell();
  const [msg, setMsg] = useState("");
  const [cut, setCut] = useState(false);
  const [talking, setTalking] = useState(false);
  const act = (m: string) => { setMsg(m); update(m); };
  const table = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (talking) table.current?.scrollIntoView?.({ block: "nearest", behavior: reducedMotion() ? "auto" : "smooth" }); }, [talking]);
  const canExtend = (p.contract.years.length <= 2 || c.phase === "resign") && !p.ps;
  const slot = slotOf(c, p);
  const starts = isStarter(c, p);
  return (
    <Slab title="Actions">
      <div className="gx-acts-list">
        {canExtend && <Btn look="main" aria-expanded={talking} onClick={() => setTalking(!talking)}>{p.contract.years.length <= 1 ? "Negotiate re-sign" : "Negotiate extension"}</Btn>}
        <Btn onClick={() => act(restructure(c, p.id))}>Restructure</Btn>
        {c.phase === "resign" && p.contract.years.length === 1 && <Btn onClick={() => { act(franchiseTag(c, p.id)); save(); }} title={`One year at ${cash(tagValue(c, p.pos))}`}>Franchise tag</Btn>}
        {p.ps && <Btn look="main" onClick={() => act(promotePs(c, p.id))}>Promote to active roster</Btn>}
        {p.injury && !p.injury.ir && <Btn onClick={() => act(toggleIR(c, p.id))}>Place on IR</Btn>}
        {p.injury && !p.injury.ir && severityOf(p) !== "season" && <Btn onClick={() => act(playThrough(c, p.id))}>Play through it</Btn>}
        {playerActions(c, p).map((a) => <Btn key={a.id} disabled={!!a.blocked} title={a.blocked ?? a.detail} onClick={() => act(doPlayerAction(c, p, a.id))}>{a.label}</Btn>)}
        {slot && <Btn onClick={() => { onClose(); go(`depth:${slot}`); }}>View in depth chart{starts ? "" : " (backup)"}</Btn>}
        <Btn look="bad" onClick={() => setCut(true)}>Release</Btn>
      </div>
      {cut && (
        <Ask label={`Release ${fullName(p)}`} bad yes="Release now" no="Keep him" onNo={() => setCut(false)} onYes={() => { act(cutPlayer(c, p.id, false)); onClose(); }}
          extra={p.contract.years.length > 1 ? <Btn onClick={() => { act(cutPlayer(c, p.id, true)); onClose(); }}>Release, post-June 1</Btn> : undefined}>
          <p>Release {fullName(p)}? {cash(p.contract.years.reduce((s, y) => s + y.guar, 0))} of guaranteed money becomes dead cap.{p.contract.years.length > 1 ? " A post-June 1 release splits it over two years." : ""}</p>
        </Ask>
      )}
      <div ref={table}>{talking && canExtend && <Talks playerId={p.id} onResult={(m, signed) => { setMsg(m); if (signed) setTalking(false); }} />}</div>
      {msg && <p className="gx-note" role="status">{msg}</p>}
    </Slab>
  );
}

function Personality({ p, mine }: { p: Player; mine: boolean }) {
  const { c, update } = useGm();
  const m = moodOf(c, p);
  const [msg, setMsg] = useState("");
  const acts = mine ? playerActions(c, p) : [];
  return (
    <div className="gx-two">
      <Slab title="How he feels">
        <div className="gx-pair"><Ring size={150} value={m?.value ?? p.morale} label={m?.label ?? moraleWord(p.morale)} note="Morale" tone={toneOf(m?.value ?? p.morale, 65, 45)} /></div>
        <p>{m?.reason ?? (mine ? "Winning lifts him and losing wears on him. What you tell the press reaches him too." : "His own club knows more about how he feels.")}</p>
      </Slab>
      <Slab title="Who he is">
        {p.persona?.length ? <div className="gx-badges">{p.persona.map((x) => <span key={x} className="gx-badge">{x}</span>)}</div> : <Empty>Your staff hasn't got to know him yet.</Empty>}
        {p.focus && <p>He cares most about {p.focus}.</p>}
        {acts.length > 0 && <div className="gx-acts-list">{acts.map((a) => <Btn key={a.id} disabled={!!a.blocked} onClick={() => { const r = doPlayerAction(c, p, a.id); setMsg(r); update(r); }}>{a.label}<span className="gx-dim">{a.blocked ?? a.detail}</span></Btn>)}</div>}
        {msg && <p className="gx-note" role="status">{msg}</p>}
      </Slab>
    </div>
  );
}

function GrowthTab({ p, mine }: { p: Player; mine: boolean }) {
  const { c } = useGm();
  const last = p.career.slice(-4);
  return (
    <div className="gx-two">
      <Slab title="Growth points">{mine ? <GrowthPanel p={p} /> : <Empty>Only his own club can see this.</Empty>}{growthOf(c, p) ? null : <p>{p.dev === "Normal" ? "He develops at a normal pace." : `He develops faster than most: ${p.dev}.`} {p.age <= 25 ? "Players up to 25 improve most when they play." : p.age >= 31 ? "From 31, ratings start to slip." : "At his age, ratings hold steady."}</p>}</Slab>
      <Slab title="Career so far">{last.length ? <ul className="gx-lines">{last.map((x) => <li key={x.year}><b>{x.year}</b>{plural(fullStats(x.stats).gp, "game")}{x.teamId >= 0 ? ` for the ${c.teams[x.teamId].name}` : ""}</li>)}</ul> : <Empty>This is his first season on file.</Empty>}{p.awards.length > 0 && <p><b>Awards</b> {p.awards.join(", ")}</p>}</Slab>
    </div>
  );
}

function Abilities({ p }: { p: Player }) {
  const { c } = useGm();
  const list = abilitiesOf(c, p);
  if (!list.length) return <Empty>No abilities are on file for him.</Empty>;
  return <ul className="gx-ablist">{list.map((a) => <li key={a.id} className={`is-${a.tier}${a.locked ? " is-locked" : ""}`}><span className="gx-hexbadge" aria-hidden="true">{a.locked ? <Lock size={22} /> : a.name.slice(0, 1)}</span><div><b>{a.name}</b><i>{a.tier === "trait" ? "Trait" : a.tier === "ability" ? "Ability" : "Takeover"}</i><p>{a.text}</p>{a.locked && <p className="gx-dim">{a.locked}</p>}</div></li>)}</ul>;
}

export function statLine(p: Player, s: StatLine): string {
  if (p.pos === "QB") return `${s.pCmp}/${s.pAtt}, ${s.pYds} yds, ${s.pTd} TD, ${s.pInt} INT, ${passerRating(s)} rating`;
  if (p.pos === "RB" || p.pos === "FB") return `${s.rAtt} carries, ${s.rYds} yds, ${s.rTd} TD, ${s.rec} catches for ${s.recYds}`;
  if (p.pos === "WR" || p.pos === "TE") return `${s.rec} catches, ${s.recYds} yds, ${s.recTd} TD`;
  if (p.pos === "K") return `${s.fgm}/${s.fga} field goals, ${s.xpm}/${s.xpa} extra points`;
  if (p.pos === "P") return `${s.punts} punts, ${s.punts ? (s.puntYds / s.punts).toFixed(1) : 0} average`;
  if (POS_GROUP[p.pos] === "OL" || p.pos === "LS") return `${plural(s.gp, "game")} played`;
  return `${s.tkl} tackles, ${s.sck} sacks, ${s.dInt} INT, ${s.pd} breakups, ${s.ff} forced fumbles`;
}

/** Plays kept from games this season that he was on the field for and finished. */
export function filmOf(c: Career, p: Player): Array<{ spec: PlaySpec; when: string }> {
  const out: Array<{ spec: PlaySpec; when: string }> = [];
  for (const g of c.schedule) for (const h of g.result?.highlights ?? []) {
    const o = h.outcome;
    const hit = (i: number | undefined, l: PlaySpec["offPlayers"]) => i !== undefined && l[i]?.id === p.id;
    if (hit(o.targetIdx, h.offPlayers) || hit(o.carrierIdx, h.offPlayers) || hit(o.tacklerIdx, h.defPlayers) || hit(o.defenderIdx, h.defPlayers) || (p.pos === "QB" && o.airYards !== undefined && h.offPlayers.some((x) => x.id === p.id)))
      out.push({ spec: h, when: `${g.round ? "Playoffs" : `Week ${g.week}`}, ${c.teams[g.away].abbr} at ${c.teams[g.home].abbr}` });
  }
  return out;
}

function Stats({ p }: { p: Player }) {
  const { c } = useGm();
  const film = useMemo(() => filmOf(c, p), [c, p]);
  const [clip, setClip] = useState<PlaySpec | null>(null);
  const now = c.seasonStats[p.id];
  return (
    <div className="gx-two">
      <Slab title="Production">
        {!now && !p.career.length ? <Empty>No games played yet.</Empty> : (
          <Scroller label="Production by season"><table className="gx-table"><thead><tr><th>Year</th><th>Team</th><th className="is-n">Games</th><th>Stats</th></tr></thead><tbody>
            {now && <tr><td>{c.year}</td><td>{p.teamId !== null ? c.teams[p.teamId].abbr : ""}</td><td className="is-n">{now.gp}</td><td>{statLine(p, now)}</td></tr>}
            {p.career.slice().reverse().map((x) => { const s = fullStats(x.stats); return <tr key={x.year}><td>{x.year}</td><td>{x.teamId >= 0 ? c.teams[x.teamId].abbr : ""}</td><td className="is-n">{s.gp}</td><td>{statLine(p, s)}</td></tr>; })}
          </tbody></table></Scroller>
        )}
        {p.awards.length > 0 && <p><b>Awards</b> {p.awards.join(", ")}</p>}
      </Slab>
      <Slab title="Film">
        {film.length ? <ul className="gx-film">{film.map((f) => <li key={f.spec.id}><button type="button" onClick={() => setClip(f.spec)}><PlayIcon size={18} fill="currentColor" aria-hidden="true" /><span><b>{f.spec.label ?? "Play"}</b>{f.spec.text}<i>{f.when}</i></span></button></li>)}</ul> : <Empty>No clips yet. Plays he makes in your games are kept here for the season.</Empty>}
      </Slab>
      {clip && <Highlight spec={clip} onClose={() => setClip(null)} />}
    </div>
  );
}
