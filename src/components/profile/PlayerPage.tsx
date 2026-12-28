import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronDown, Play } from "lucide-react";
import { get, ref } from "firebase/database";
import { database } from "../../games/headbands/lobby";
import { listEngines } from "../../games/registry";
import { ACHIEVEMENTS, SOCIAL, TIER_LABEL, type ProgressMap } from "../../lib/achievements";
import { cleanCustom, type CustomTrophy } from "../../lib/customTrophies";
import { playedFor } from "../../lib/playStats";
import { fetchPublicProfile, type PublicProfile } from "../../lib/profile";
import { meet, playtimeOf, useSocial } from "../../lib/social";
import { trophyCase, trophyList } from "../../lib/trophies";
import { UserAvatar } from "../avatar/AvatarView";
import { StyledUsername } from "../cosmetics/Cosmetics";
import { seatClass, Sidekick } from "../cosmetics/Party";
import { TileCover } from "../dashboard/GameTile";
import { LevelBadge } from "../console/LevelBadge";
import { TrophyArt } from "../console/TrophyArt";
import { TrophyIcon } from "../console/TrophyIcon";
import { TrophyList } from "../console/TrophyList";
import { replayTrophy } from "../console/TrophyNotice";
import { doing } from "../social/bits";
import { PersonActions } from "../social/SocialPage";
import "../social/social.css";
import "./playerPage.css";

const long = (t: number) => new Date(t).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });

/** The trophies the admin made for them. Each can be read by others only once it has arrived, so they are asked for one by one. */
async function madeFor(uid: string, progress: ProgressMap): Promise<CustomTrophy[]> {
  const ids = Object.keys(progress).filter((id) => /^c-/.test(id) && progress[id].at).slice(0, 60);
  const all = await Promise.all(ids.map((id) => get(ref(database(), `grants/${uid}/custom/${id}`)).then((s) => cleanCustom({ [id]: s.val() })).catch(() => [])));
  return all.flat().sort((a, b) => progress[b.id].at! - progress[a.id].at!);
}

/** Any player's page: who they are, what they wear and play, and their trophies game by game. */
export function PlayerPage({ uid, signedIn, onBack, onChat }: { uid: string; signedIn: boolean; onBack: () => void; onChat: (cid: string) => void }) {
  const s = useSocial(), [p, setP] = useState<PublicProfile | null | undefined>(undefined), [made, setMade] = useState<CustomTrophy[]>([]), [played, setPlayed] = useState<Record<string, number> | null>(null), [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setP(undefined); setMade([]); setPlayed(null);
    // Only somebody signed in may look. A link is often opened before the sign-in has come back.
    if (!signedIn) { setP(null); return; }
    void fetchPublicProfile(uid).then((r) => { if (!live) return; setP(r); if (r) void madeFor(uid, r.achievements).then((m) => live && setMade(m)); });
    meet(uid);
    return () => { live = false; };
  }, [uid, signedIn]);
  const friend = !!s.friends[uid];
  useEffect(() => { let live = true; void playtimeOf(uid).then((v) => live && setPlayed(v)); return () => { live = false; }; }, [uid, friend, signedIn]);
  const progress = p?.achievements ?? {}, own = useMemo(() => trophyCase(progress), [progress]);
  const shelves = useMemo(() => [
    ...listEngines().map((e) => ({ key: e.gameType, title: e.title, defs: trophyList(e.gameType) })), { key: SOCIAL, title: "Friends and messages", defs: trophyList(SOCIAL) }, { key: "zuno", title: "Zuno", defs: ACHIEVEMENTS.filter((a) => !a.gameType) },
  ].map((g) => ({ ...g, won: g.defs.filter((a) => progress[a.id]?.at).length })).sort((a, b) => b.won / b.defs.length - a.won / a.defs.length), [progress]);
  if (!p) return (
    <main className="lx-page pf"><h1 className="lx-title">Player</h1><p className="field-hint">{p === undefined ? "Loading…" : signedIn ? "No player with that link." : "Sign in to see other players."}</p><button type="button" className="btn btn-secondary" onClick={onBack}>{signedIn ? "Your own profile" : "Sign in"}</button></main>
  );
  const here = s.presence[uid], games = Object.entries(played ?? {}).filter(([g, n]) => n > 0 && listEngines().some((e) => e.gameType === g)).sort((a, b) => b[1] - a[1]), most = games[0]?.[1] ?? 1, avatar = p.avatar ? { ...p.avatar, plate: p.worn.plate, pal: p.worn.sidekick } : null;
  return (
    <main className="lx-page pf pl">
      <header className={`pl-top${seatClass(avatar)}`}>
        <UserAvatar name={p.username} avatar={p.avatar} decoration={p.worn.decoration} size={112} />
        <div>
          <h1><StyledUsername name={p.username} styleId={p.worn.nameStyle} /><Sidekick avatar={avatar} mood={here?.on ? "ready" : "idle"} size={44} /></h1>
          {friend && <p className="pl-now" data-on={here?.on || undefined}>{doing(here)}{here?.say && <q>{here.say}</q>}</p>}
          <p><CalendarDays size={15} aria-hidden="true" /> Joined {p.createdAt ? long(p.createdAt) : "some time ago"}</p>
        </div>
        <LevelBadge level={own.level} size={92} god={!!progress["zuno-god"]?.at} />
      </header>
      <PersonActions p={{ uid, name: p.username, avatar: p.avatar ?? { color: "#8A94A6", emoji: null, photo: null } }} onChat={onChat} />
      <ul className="pl-counts" aria-label="Trophies">{(["platinum", "gold", "silver", "bronze"] as const).map((t) => <li key={t}><TrophyIcon tier={t} size={46} /><strong>{own.counts[t]}</strong><small>{TIER_LABEL[t]}</small></li>)}</ul>
      {made.length > 0 && (
        <section aria-labelledby="pl-made"><h2 id="pl-made">Given by the admin</h2>
          <ul className="pl-made">{made.map((t) => <li key={t.id}><TrophyArt def={t} /><span><strong>{t.label}</strong><small>{t.description || long(progress[t.id].at!)}</small></span><button type="button" className="btn btn-secondary" data-sfx="none" onClick={() => replayTrophy(t)} aria-label={`Watch ${t.label}`}><Play size={15} /> Watch</button></li>)}</ul>
        </section>
      )}
      <section aria-labelledby="pl-time"><h2 id="pl-time">Time played{games.length > 0 && <small>{playedFor(games.reduce((n, [, x]) => n + x, 0))} in all</small>}</h2>
        {played === null ? <p className="field-hint">{p.username} keeps this private.</p> : !games.length ? <p className="field-hint">Nothing counted yet.</p>
          : <ol className="pl-time">{games.map(([g, n]) => <li key={g}><span className="so-cover" aria-hidden="true"><TileCover gameType={g} /></span><span><strong>{listEngines().find((e) => e.gameType === g)!.title}</strong><i style={{ width: `${Math.max(3, (n / most) * 100)}%` }} /></span><em>{playedFor(n)}</em></li>)}</ol>}
      </section>
      <section aria-labelledby="pl-shelf"><h2 id="pl-shelf">Trophies by game</h2>
        <ul className="pl-shelf">{shelves.map((g) => (
          <li key={g.key} data-open={open === g.key || undefined}>
            <button type="button" aria-expanded={open === g.key} onClick={() => setOpen(open === g.key ? null : g.key)}>{listEngines().some((e) => e.gameType === g.key) ? <span className="so-cover" aria-hidden="true"><TileCover gameType={g.key} /></span> : <span className="pl-none"><TrophyIcon tier={g.won === g.defs.length ? "platinum" : "silver"} size={34} /></span>}<span><strong>{g.title}</strong><span className="cx-meter" role="meter" aria-label={`${g.title} trophies`} aria-valuemin={0} aria-valuemax={g.defs.length} aria-valuenow={g.won}><i style={{ transform: `scaleX(${g.won / Math.max(1, g.defs.length)})` }} /></span></span><em>{g.won} of {g.defs.length}</em><ChevronDown size={18} aria-hidden="true" /></button>
            {open === g.key && <TrophyList defs={g.defs} progress={progress} />}
          </li>
        ))}</ul>
      </section>
    </main>
  );
}
