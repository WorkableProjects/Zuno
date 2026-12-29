import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Bell, BellRing, Play, Star, X } from "lucide-react";
import { getProgress, TIER_LABEL, wasGiven, type AchievementDef } from "../../lib/achievements";
import { FAVORITES_MAX, FOLLOW_MAX, toggleMark, useMarked } from "../../lib/following";
import { isReducedMotion } from "../../lib/reducedMotion";
import { rarityOf } from "../../lib/trophies";
import { getEngine } from "../../games/registry";
import { Dialog } from "../ui/Dialog";
import { TrophyCup3D, sceneCrop } from "./TrophyArt";
import { replayTrophy } from "./TrophyNotice";
import "./trophyView.css";

/** One trophy, picked up: large, solid, and turned with a finger, the mouse, the arrow keys or the stick. */
export function TrophyView({ def, onClose }: { def: AchievementDef; onClose: () => void }) {
  const p = getProgress()[def.id], got = !!p?.at, crop = sceneCrop(def.id), game = def.gameType ? getEngine(def.gameType)?.title : "Zuno";
  const following = useMarked("follow").includes(def.id), favorite = useMarked("favorite").includes(def.id);
  const stand = useRef<HTMLDivElement>(null);

  // It turns by itself until it is taken hold of, and goes on spinning a little when it is let go.
  useEffect(() => {
    const el = stand.current;
    if (!el) return;
    const still = isReducedMotion();
    let ry = still ? 0 : -540, rx = 0, vy = 0, held: { x: number; y: number; id: number } | null = null, raf = 0, last = performance.now(), born = last, touched = false;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      for (const pad of navigator.getGamepads?.() ?? []) if (pad && Math.abs(pad.axes[2] ?? 0) > 0.2) { ry += pad.axes[2] * dt * 260; vy = 0; touched = true; }
      if (!held) {
        ry += vy * dt;
        vy *= Math.exp(-dt * 2.2);
        rx += (0 - rx) * (1 - Math.exp(-dt * 4));
        // It comes in spinning and settles face on; after that it sways.
        if (!touched) ry += ((still ? 0 : Math.sin((now - born) / 1500) * 24) - ry) * (1 - Math.exp(-dt * 3.2));
      }
      el.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    };
    raf = requestAnimationFrame(loop);
    const box = el.parentElement!;
    const down = (e: PointerEvent) => { held = { x: e.clientX, y: e.clientY, id: e.pointerId }; touched = true; vy = 0; box.setPointerCapture(e.pointerId); box.dataset.held = ""; };
    const move = (e: PointerEvent) => { if (!held || held.id !== e.pointerId) return; const dx = e.clientX - held.x; ry += dx * 0.7; rx = Math.max(-50, Math.min(50, rx - (e.clientY - held.y) * 0.4)); vy = dx * 42; held.x = e.clientX; held.y = e.clientY; };
    const up = () => { held = null; delete box.dataset.held; };
    const key = (e: KeyboardEvent) => { if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return; e.preventDefault(); e.stopPropagation(); touched = true; vy += e.key === "ArrowLeft" ? -220 : 220; };
    box.addEventListener("pointerdown", down); box.addEventListener("pointermove", move); box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up); box.addEventListener("keydown", key);
    return () => { cancelAnimationFrame(raf); box.removeEventListener("pointerdown", down); box.removeEventListener("pointermove", move); box.removeEventListener("pointerup", up); box.removeEventListener("pointercancel", up); box.removeEventListener("keydown", key); };
  }, [def.id]);

  return createPortal(
    <Dialog title={def.label} onClose={onClose} wide>
      {(close) => (
        <div className="tv" data-tier={def.tier} data-locked={got ? undefined : ""}>
          <div className="tv-room" tabIndex={0} role="img" aria-label={`${TIER_LABEL[def.tier]} trophy. Turn it with the arrow keys.`} data-autofocus="">
            {crop && <i className="tv-scene" style={{ backgroundImage: `url("${import.meta.env.BASE_URL}scenes/${crop.file}.still.webp")`, backgroundPosition: `${crop.x}% 50%` }} />}
            <i className="tv-light" />
            <div ref={stand} className="tv-stand"><TrophyCup3D def={def} layers={15} /></div>
            <i className="tv-floor" />
          </div>
          <div className="tv-text">
            <h2>{def.label}</h2>
            <p>{def.description}</p>
            <dl>
              <div><dt>From</dt><dd>{game}</dd></div>
              <div><dt>Metal</dt><dd>{TIER_LABEL[def.tier]}</dd></div>
              <div><dt>Rarity</dt><dd data-rarity={rarityOf(def)}>{rarityOf(def)}</dd></div>
              <div><dt>{got ? "Earned" : "So far"}</dt><dd>{got ? new Date(p!.at!).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }) : def.goal > 1 ? `${p?.count ?? 0} of ${def.goal}` : "Not yet"}</dd></div>
            </dl>
            {got && wasGiven(p) && <p className="tv-note">Given by the admin.</p>}
            {def.hard && <p className="tv-note">Only a few will have this. It counts twice towards your level.</p>}
            {!got && def.missable && <p className="tv-note">One chance per {["gridiron", "tidewater", "kithward", "upcycle", "coldaisle"].includes(def.gameType ?? "") ? "save. Missed it? A new save is the way back" : "night. Missed it? The next night is the way back"}.</p>}
            <div className="tv-acts">
              {got ? (
                <>
                  <button type="button" className="hub-btn is-main" data-sfx="none" onClick={() => { close(); window.setTimeout(() => replayTrophy(def), 260); }}><Play size={18} fill="currentColor" aria-hidden="true" /> Watch it again</button>
                  <button type="button" className="hub-btn" aria-pressed={favorite} title={`Up to ${FAVORITES_MAX} at the front of your shelf`} onClick={() => toggleMark("favorite", def.id)}><Star size={18} fill={favorite ? "currentColor" : "none"} aria-hidden="true" /> {favorite ? "Favorite" : "Make a favorite"}</button>
                </>
              ) : (
                <button type="button" className="hub-btn is-main" aria-pressed={following} title={`Up to ${FOLLOW_MAX}, shown in the control center`} onClick={() => toggleMark("follow", def.id)}>{following ? <BellRing size={18} aria-hidden="true" /> : <Bell size={18} aria-hidden="true" />} {following ? "Following" : "Follow it"}</button>
              )}
            </div>
          </div>
          <button type="button" className="icon-btn tv-close" aria-label="Close" data-sfx="back" onClick={close}><X size={20} aria-hidden="true" /></button>
        </div>
      )}
    </Dialog>,
    document.body,
  );
}
