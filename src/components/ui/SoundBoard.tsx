import { useEffect, useRef, useState } from "react";
import { Annoyed, Bell, Drum, Megaphone, Music2, PartyPopper, ThumbsDown, Trophy, type LucideIcon } from "lucide-react";
import { BOARD_COOLDOWN_MS, BOARD_IDS, BOARD_INFO, sendBoardSound, type BoardId } from "../../lib/soundboard";
import "./soundboard.css";

const ICONS: Record<BoardId, LucideIcon> = {
  airhorn: Megaphone,
  drumroll: Drum,
  sadTrombone: ThumbsDown,
  applause: PartyPopper,
  boing: Annoyed,
  rimshot: Bell,
  win: Trophy,
  wrong: Music2,
};

/** The soundboard: one pad per sound. The pad that was just played drains while the board cools down. */
export function SoundBoard({ by }: { by?: string }) {
  const [cool, setCool] = useState<{ id: BoardId; n: number } | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const play = (id: BoardId) => {
    if (cool || !sendBoardSound(id, by)) return;
    setCool({ id, n: performance.now() });
    timer.current = window.setTimeout(() => setCool(null), BOARD_COOLDOWN_MS);
  };
  return (
    <div className="sb" role="group" aria-label="Soundboard" data-sfx="none">
      {BOARD_IDS.map((id, i) => {
        const Icon = ICONS[id], active = cool?.id === id;
        return (
          <button key={id} type="button" className="sb-pad" data-autofocus={i === 0 ? "" : undefined} aria-disabled={cool ? true : undefined} aria-label={`${BOARD_INFO[id].label}${active ? ", cooling down" : ""}`} onClick={() => play(id)}>
            <Icon size={28} strokeWidth={1.75} aria-hidden="true" />
            <span>{BOARD_INFO[id].label}</span>
            {active && <i key={cool.n} aria-hidden="true" style={{ animationDuration: `${BOARD_COOLDOWN_MS}ms` }} />}
          </button>
        );
      })}
    </div>
  );
}
