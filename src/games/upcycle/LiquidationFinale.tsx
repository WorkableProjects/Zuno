import { useEffect, useRef } from "react";
import "./fx.css";

export interface LiquidationFinaleProps {
  reducedMotion: boolean;
  onDone: () => void;
}

function Cube() {
  return (
    <svg className="up-fx-cube" viewBox="-60 -60 120 120" aria-hidden="true">
      <polygon points="0,-48 42,-24 0,0 -42,-24" fill="#F6DD8E" />
      <polygon points="-42,-24 0,0 0,48 -42,24" fill="#E8C25A" />
      <polygon points="42,-24 0,0 0,48 42,24" fill="#B58F2E" />
    </svg>
  );
}

export function LiquidationFinale({ reducedMotion, onDone }: LiquidationFinaleProps) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const id = window.setTimeout(() => done.current(), reducedMotion ? 1500 : 4000);
    return () => window.clearTimeout(id);
  }, [reducedMotion]);

  if (reducedMotion) {
    return (
      <div className="up-fx-finale up-fx-finale-still" aria-hidden="true">
        <Cube />
      </div>
    );
  }
  return (
    <div className="up-fx-finale" aria-hidden="true">
      <div className="up-fx-squeeze" />
      <div className="up-fx-rays" />
      <Cube />
      <div className="up-fx-ring up-fx-final-ring" />
    </div>
  );
}
