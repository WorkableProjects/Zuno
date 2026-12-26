import { useMemo } from "react";
import { ArrowLeft } from "lucide-react";
import { getEngine, listEngines } from "../../games/registry";
import { ACHIEVEMENTS } from "../../lib/achievements";
import { findCosmetic } from "../../lib/cosmetics";
import { playedAgo, playedFor, usePlayStats } from "../../lib/playStats";
import { useProfile } from "../../lib/profile";
import { closestNext, trophyCase, trophyList } from "../../lib/trophies";
import { Avatar } from "../avatar/AvatarView";
import { TileCover } from "../dashboard/GameTile";
import { StyledUsername } from "../cosmetics/Cosmetics";
import { useEscape } from "../navigation/spatialNav";
import { Meter, TrophyCounts, useProgress } from "./HomeScreen";
import { guestAvatar, localName } from "./people";
import { TrophyIcon } from "./TrophyIcon";
import { AdminTrophies, TrophyList } from "./TrophyList";

/** You in numbers: level, trophies, time in each game, and what is within reach. */
export function StatsPage({ onBack, onProfile, onGame }: { onBack: () => void; onProfile: () => void; /** Opens a game on the home screen. */ onGame: (gameType: string) => void }) {
  const profile = useProfile();
  const progress = useProgress();
  const stats = usePlayStats();
  const all = useMemo(() => trophyCase(progress), [progress]);
  const next = useMemo(() => closestNext(progress, 4), [progress]);
  const games = useMemo(() => Object.entries(stats).filter(([g]) => getEngine(g)).sort((a, b) => b[1].secs - a[1].secs), [stats]);
  const most = games[0]?.[1].secs || 1;
  const name = profile?.username || localName() || "Guest";
  const deco = profile && findCosmetic("decoration", profile.decoration), style = profile && findCosmetic("nameStyle", profile.nameStyle);
  useEscape(onBack);
  return (
    <main className="lx-page sp">
      <button type="button" className="cx-pill sp-back" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" /> Back</button>
      <header className="sp-head">
        <Avatar name={name} avatar={profile?.avatar ?? guestAvatar()} size={120} />
        <div className="sp-id">
          <h1><StyledUsername name={name} styleId={profile?.nameStyle} /></h1>
          {(deco || style) && <p>{[deco?.label, style?.label].filter(Boolean).join(", ")}</p>}
          <button type="button" className="hub-btn" onClick={onProfile}>{profile ? "Edit profile" : "Log in or make a profile"}</button>
        </div>
        <div className="sp-level">
          <p><strong>Level {all.level}</strong><span>{Math.round(all.toNext * 100)}% to {all.level + 1}</span></p>
          <Meter value={all.toNext} label="Progress to the next level" />
          <TrophyCounts own={all} size={52} />
        </div>
      </header>
      <AdminTrophies progress={progress} />
      <section aria-labelledby="sp-time">
        <h2 id="sp-time">Time played</h2>
        {games.length ? (
          <ol className="sp-games">
            {games.map(([g, s]) => (
              <li key={g}>
                <span>{getEngine(g)!.title}</span>
                <i aria-hidden="true"><b style={{ width: `${Math.max(1, (s.secs / most) * 100)}%` }} /></i>
                <strong>{playedFor(s.secs)}</strong>
                <small>{s.sessions} {s.sessions === 1 ? "session" : "sessions"}, {playedAgo(s.last).toLowerCase()}</small>
              </li>
            ))}
          </ol>
        ) : <p className="sp-none">Play a game and your time shows up here. It is counted on this device.</p>}
      </section>
      <section aria-labelledby="sp-next">
        <h2 id="sp-next">Closest trophies</h2>
        <TrophyList defs={next.map((x) => x.def)} progress={progress} />
      </section>
      <section aria-labelledby="sp-games">
        <h2 id="sp-games">Trophies by game</h2>
        <ul className="sp-by">
          {listEngines().map((e) => {
            const own = trophyCase(progress, e.gameType), top = trophyList(e.gameType)[0];
            return (
              <li key={e.gameType} data-locked={progress[top?.id]?.at ? undefined : ""}>
                <button type="button" onClick={() => onGame(e.gameType)} aria-label={`${e.title}, ${own.earned.length} of ${own.total} trophies${progress[top?.id]?.at ? ", platinum" : ""}`}>
                  <TileCover gameType={e.gameType} />
                  <span><strong>{e.title}</strong><Meter value={own.earned.length / Math.max(1, own.total)} label={`${e.title} trophies`} /><small>{own.earned.length} of {own.total}</small></span>
                  <TrophyIcon tier="platinum" size={36} />
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <section aria-labelledby="sp-zuno">
        <h2 id="sp-zuno">Zuno trophies</h2>
        <TrophyList defs={ACHIEVEMENTS.filter((a) => !a.gameType)} progress={progress} />
      </section>
      <section aria-labelledby="sp-won">
        <h2 id="sp-won">Earned <small>{all.earned.length} of {all.total}</small></h2>
        {all.earned.length ? <TrophyList defs={all.earned} progress={progress} /> : <p className="sp-none">Play a game to earn your first one.</p>}
      </section>
    </main>
  );
}
