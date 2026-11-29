import { useEffect, useReducer, useRef, useState } from "react";
import { ArrowLeft, Minus, Plus } from "lucide-react";
import { ConfirmDialog } from "../../components/ui/Dialog";
import { gameFontStyle } from "../gameFont";
import type { PartyAction } from "./types";
import "../rpg/rpg.css";
import "./party.css";
import "./partyLocal.css";

type Local = PartyAction | { type: "skip" };

/**
 * A party engine run on one device. Nothing here ticks on its own: screens
 * decide when the clock runs, and "skip" jumps the current timer to its end so
 * a button can move to the next step.
 */
export function useLocalGame<S extends { timeLeft: number }>(reduce: (s: S, a: PartyAction) => S, init: () => S) {
  const [state, dispatch] = useReducer((s: S, a: Local): S => (a.type === "skip" ? reduce({ ...s, timeLeft: 1 }, { type: "tick" }) : reduce(s, a)), undefined, init);
  return [state, dispatch] as const;
}

/** Calls `fn` once a second (catching up after a throttled tab) while `on` is true. */
export function useSecondClock(on: boolean, fn: () => void, ms = 1000) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!on) return;
    let last = Date.now();
    const t = window.setInterval(() => {
      const now = Date.now();
      const whole = Math.floor((now - last) / ms);
      if (whole <= 0) return;
      last += whole * ms;
      for (let i = 0; i < Math.min(whole, 30); i++) ref.current();
    }, Math.min(250, ms));
    return () => window.clearInterval(t);
  }, [on, ms]);
}

interface ShellProps {
  title: string;
  accent: string;
  gameType: string;
  /** Asks before leaving when true. */
  confirmExit?: boolean;
  onExit: () => void;
  children: React.ReactNode;
}

/** The frame for a one-screen game: a back button, the title and the game's colour and face. */
export function LocalShell({ title, accent, gameType, confirmExit = true, onExit, children }: ShellProps) {
  const [ask, setAsk] = useState(false);
  return (
    <main className="screen game-scope party-scope pl-screen" style={{ "--game": accent, ...gameFontStyle(gameType) } as React.CSSProperties}>
      <header className="screen-bar" data-nav-row="0">
        <button type="button" className="icon-btn" aria-label="Exit to dashboard" onClick={() => (confirmExit ? setAsk(true) : onExit())}>
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <span className="screen-bar-title">{title} · One screen</span>
      </header>
      {children}
      {ask && <ConfirmDialog title="Leave this game?" text="The game on this screen will be lost." confirmLabel="Leave game" danger onConfirm={onExit} onClose={() => setAsk(false)} />}
    </main>
  );
}

export const clampCount = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)));

/** Default names for a table or team list: "Player 1", "Player 2"... */
export const defaultNames = (n: number, label = "Player") => Array.from({ length: n }, (_, i) => `${label} ${i + 1}`);

/** Local players with ids p1..pN. Blank names fall back to the default. */
export function seatPlayers(names: readonly string[], label = "Player"): Array<{ id: string; name: string }> {
  return names.map((n, i) => ({ id: `p${i + 1}`, name: n.trim().slice(0, 24) || `${label} ${i + 1}` }));
}

interface NamesProps {
  label: string;
  min: number;
  max: number;
  names: string[];
  onChange: (names: string[]) => void;
  noun?: string;
}

/** How many players, and what to call them. */
export function NameSetup({ label, min, max, names, onChange, noun = "Player" }: NamesProps) {
  const setCount = (n: number) => {
    const c = clampCount(n, min, max);
    onChange(c <= names.length ? names.slice(0, c) : [...names, ...defaultNames(c, noun).slice(names.length)]);
  };
  return (
    <div className="pl-names">
      <div className="pl-count" role="group" aria-label={label}>
        <span className="setup-label">{label}</span>
        <button type="button" className="icon-btn" aria-label={`Fewer ${noun.toLowerCase()}s`} disabled={names.length <= min} onClick={() => setCount(names.length - 1)}>
          <Minus size={18} strokeWidth={1.5} />
        </button>
        <strong className="pl-count-n" aria-live="polite">
          {names.length}
        </strong>
        <button type="button" className="icon-btn" aria-label={`More ${noun.toLowerCase()}s`} disabled={names.length >= max} onClick={() => setCount(names.length + 1)}>
          <Plus size={18} strokeWidth={1.5} />
        </button>
      </div>
      <ul className="pl-name-list">
        {names.map((n, i) => (
          <li key={i}>
            <label className="field">
              <span className="field-label">
                {noun} {i + 1}
              </span>
              <input className="input" value={n} maxLength={24} aria-label={`${noun} ${i + 1} name`} onChange={(e) => onChange(names.map((x, j) => (j === i ? e.target.value : x)))} />
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
