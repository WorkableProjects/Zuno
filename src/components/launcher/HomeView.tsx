import { useEffect, useMemo, useState, type RefObject } from "react";
import { ArrowRight, LayoutGrid, Lock, Trophy } from "lucide-react";
import { StyledUsername } from "../cosmetics/Cosmetics";
import { useProfile } from "../../lib/profile";
import { Avatar } from "../avatar/AvatarView";
import { ACHIEVEMENTS, RARITY_LABEL, getProgress, subscribeProgress, type ProgressMap } from "../../lib/achievements";
import { findCosmetic } from "../../lib/cosmetics";
import type { RailItem } from "../dashboard/railItems";
import type { Section } from "./Launcher";
import { RadioButton } from "./Radio";
import "./home.css";

interface Props {
  items: RailItem[];
  engines: RailItem[];
  files: RailItem[];
  build?: RailItem;
  selectedId: string;
  onSelect: (id: string) => void;
  onOpen: (item: RailItem) => void;
  onJoin?: () => void;
  onForget: (item: RailItem) => void;
  onSection: (s: Section) => void;
  gridRef: RefObject<HTMLDivElement | null>;
}

function useAchievementProgress(): ProgressMap {
  const [p, setP] = useState<ProgressMap>(getProgress);
  useEffect(() => subscribeProgress(() => setP(getProgress())), []);
  return p;
}

/**
 * Home: who you are, the ways into the games and the radio, then what you've earned.
 * Signed in: picture with its decoration, styled name, equipped cosmetics, Library and Zuno Radio, achievements.
 * Signed out: just the Library and Zuno Radio buttons.
 */
export function HomeView({ onSection, gridRef }: Props) {
  const profile = useProfile();
  const progress = useAchievementProgress();

  const ach = useMemo(() => {
    const unlocked = ACHIEVEMENTS.filter((a) => progress[a.id]?.at).sort((a, b) => (progress[b.id]!.at ?? 0) - (progress[a.id]!.at ?? 0));
    const next = ACHIEVEMENTS.filter((a) => !progress[a.id]?.at)
      .map((a) => ({ a, frac: Math.min(1, (progress[a.id]?.count ?? 0) / a.goal) }))
      .sort((x, y) => y.frac - x.frac)
      .slice(0, 3);
    return { unlocked, next };
  }, [progress]);

  const library = (
    <div className="hm2-go">
      <button type="button" className="btn btn-primary hm2-library" onClick={() => onSection("library")} data-nav-row="0">
        <LayoutGrid size={20} strokeWidth={2} />
        Library
        <ArrowRight size={18} strokeWidth={2} />
      </button>
      <RadioButton />
    </div>
  );

  // Still loading the account: show nothing rather than flashing the signed-out screen.
  if (profile === undefined) return <main className="lx-page hm2 is-guest" ref={gridRef} aria-busy="true" />;
  if (!profile) {
    return (
      <main className="lx-page hm2 is-guest" ref={gridRef}>
        {library}
      </main>
    );
  }

  const deco = findCosmetic("decoration", profile.decoration);
  const style = findCosmetic("nameStyle", profile.nameStyle);
  const total = ACHIEVEMENTS.length;
  const done = ach.unlocked.length;

  return (
    <main className="lx-page hm2" ref={gridRef}>
      <section className="hm2-id" aria-label="Your profile">
        <Avatar name={profile.username} avatar={profile.avatar} size={112} />
        <div className="hm2-id-text">
          <h1 className="hm2-name">
            <StyledUsername name={profile.username} styleId={profile.nameStyle} />
          </h1>
          <ul className="hm2-cos" aria-label="Equipped cosmetics">
            <li><span>Avatar</span>{deco ? deco.label : "None"}</li>
            <li><span>Name</span>{style ? style.label : "Plain"}</li>
          </ul>
          <button type="button" className="btn btn-quiet hm2-edit" onClick={() => onSection("profile")}>
            Edit profile
          </button>
        </div>
      </section>

      {library}

      <section className="hm2-ach" aria-labelledby="hm2-ach-h">
        <div className="hm2-ach-head">
          <h2 id="hm2-ach-h">
            <Trophy size={18} strokeWidth={2} /> Achievements
          </h2>
          <span className="hm2-ach-count">
            {done} / {total}
          </span>
        </div>
        <div className="hm2-meter" role="meter" aria-label="Achievements unlocked" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <i style={{ width: `${(done / Math.max(1, total)) * 100}%` }} />
        </div>
        {done > 0 ? (
          <ul className="hm2-ach-list">
            {ach.unlocked.slice(0, 6).map((a) => (
              <li key={a.id} className="hm2-ach-item is-done">
                <Trophy size={16} strokeWidth={2} aria-hidden="true" />
                <strong>{a.label}</strong>
                <span className={`ach-rarity is-${a.rarity}`}>{RARITY_LABEL[a.rarity]}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="hm2-empty">Play a game to earn your first one.</p>
        )}
        {ach.next.length > 0 && (
          <>
            <h3 className="hm2-sub">Closest next</h3>
            <ul className="hm2-ach-list">
              {ach.next.map(({ a, frac }) => (
                <li key={a.id} className="hm2-ach-item">
                  <Lock size={14} strokeWidth={2} aria-hidden="true" />
                  <span className="hm2-ach-text">
                    <strong>{a.label}</strong>
                    <small>{a.description}</small>
                  </span>
                  <span className="hm2-ach-frac">{Math.round(frac * 100)}%</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <button type="button" className="btn btn-quiet hm2-all" onClick={() => onSection("profile")}>
          All achievements
        </button>
      </section>
    </main>
  );
}
