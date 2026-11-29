import { useEffect, useRef, useState } from "react";
import { formatDuration } from "./headbandsEngine";

/**
 * Countdown for the whole round. Mount it with a key that changes on restart.
 * It holds still while the game is paused and calls onExpire once at zero.
 */
export function RoundTimer({ seconds, paused, onExpire }: { seconds: number; paused: boolean; onExpire: () => void }) {
  const [left, setLeft] = useState(seconds);
  const fired = useRef(false);
  useEffect(() => {
    if (paused || left <= 0) return;
    const id = window.setTimeout(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [paused, left]);
  useEffect(() => {
    if (left === 0 && !fired.current) {
      fired.current = true;
      onExpire();
    }
  }, [left, onExpire]);
  const low = left > 0 && left <= 10;
  return (
    <span className={`hb-round-timer${low ? " is-low" : ""}`} role="timer" aria-label="Round time left">
      <span className="hb-round-readout">{formatDuration(left)}</span>
      <span className="hb-round-bar" aria-hidden="true">
        <span className="hb-round-fill" style={{ transform: `scaleX(${seconds > 0 ? left / seconds : 0})` }} />
      </span>
    </span>
  );
}
