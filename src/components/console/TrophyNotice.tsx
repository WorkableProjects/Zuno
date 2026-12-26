import { useEffect, useRef, useState } from "react";
import { getEngine } from "../../games/registry";
import { onUnlock, TIER_LABEL, type AchievementDef } from "../../lib/achievements";
import { playSfx } from "../../lib/sfx";
import { TrophyIcon } from "./TrophyIcon";
import "./trophyNotice.css";

/** How long one stays: the platinum takes its time. The same lengths are in trophyNotice.css. */
const STAY_MS = 5600, PLATINUM_MS = 9000;
const SHARDS = 22;

/**
 * A trophy, the way a console says it: a cup spins in at the top right, the notice opens out of it with the name, waits, and folds
 * back into the cup. The platinum gets a longer entrance, light behind the cup and a burst when it lands. One at a time, in the
 * order they were earned; nothing here can be pressed, so it never takes a click from a game.
 */
export function TrophyNotice({ hold = false }: { /** Keep them waiting: nobody is through the profile screen yet. */ hold?: boolean }) {
  const [queue, setQueue] = useState<Array<{ key: number; def: AchievementDef }>>([]);
  const n = useRef(0);
  useEffect(() => onUnlock((def) => setQueue((q) => [...q, { key: ++n.current, def }])), []);
  const now = hold ? undefined : queue[0];
  useEffect(() => {
    if (!now) return;
    const top = now.def.tier === "platinum";
    playSfx(top ? "platinum" : "trophy", { system: true });
    const t = window.setTimeout(() => setQueue((q) => q.filter((x) => x.key !== now.key)), top ? PLATINUM_MS : STAY_MS);
    return () => window.clearTimeout(t);
  }, [now?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="tn-place" role="status" aria-live="polite">
      {now && <Notice key={now.key} def={now.def} />}
    </div>
  );
}

function Notice({ def }: { def: AchievementDef }) {
  const top = def.tier === "platinum", game = def.gameType ? getEngine(def.gameType)?.title : "Zuno";
  return (
    <div className="tn" data-tier={def.tier}>
      <div className="tn-box">
        {top && <span className="tn-rays" aria-hidden="true" />}
        <span className="tn-cup" aria-hidden="true">
          <TrophyIcon tier={def.tier} size={56} />
          <i className="tn-shine" />
        </span>
        <span className="tn-text">
          <small>{top ? `Platinum. All of ${game}` : `${TIER_LABEL[def.tier]} trophy, ${game}`}</small>
          <strong>{def.label}</strong>
        </span>
      </div>
      {top && (
        <span className="tn-burst" aria-hidden="true">
          {Array.from({ length: SHARDS }, (_, i) => {
            const a = (i / SHARDS) * Math.PI * 2 + (i % 3) * 0.12, d = 90 + (i % 5) * 34;
            return <i key={i} style={{ "--x": `${Math.round(Math.cos(a) * d)}px`, "--y": `${Math.round(Math.sin(a) * d)}px`, "--d": `${(i % 4) * 30}ms`, "--r": `${(i * 67) % 360}deg` } as React.CSSProperties} />;
          })}
        </span>
      )}
    </div>
  );
}
