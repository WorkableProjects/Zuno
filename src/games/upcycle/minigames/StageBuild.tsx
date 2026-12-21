import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { useFrame } from "../upFrame";
import { Bursts, McShell, clamp, flavourOf, makeMeta, useBursts, useCooldown, useEdge } from "./art";
import type { MinigameProps } from "./types";

const N = 5;
const FINISH_MS = 1800;
const INK = "#0D111A";
const S = { stroke: INK, strokeWidth: 1.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

type Kind = "concrete" | "freight" | "elevator" | "ring" | "dyson";
interface Flav { kind: Kind; title: string; stages: string[]; done: string; help: string }
const FLAVS: Record<string, Flav> = {
  concrete_batching: { kind: "concrete", title: "Batch", stages: ["Sand", "Cement", "Water", "Mix", "Pour"], done: "Slab poured", help: "Add each ingredient in order; the wrong order spoils the batch" },
  freight_ports: { kind: "freight", title: "Route", stages: ["Dock", "Crane", "Rail", "Depot", "Hub"], done: "Route map complete", help: "Lay each leg of the route in order" },
  space_elevator: { kind: "elevator", title: "Tether", stages: ["Anchor", "Tether 1", "Tether 2", "Tether 3", "Counterweight"], done: "Tether reaches orbit", help: "Raise each tether segment up the screen in order" },
  ringworld_forging: { kind: "ring", title: "Ring", stages: ["Segment 1", "Segment 2", "Segment 3", "Segment 4", "Segment 5"], done: "Ring closed", help: "Forge each ring segment and join it to the last" },
  dyson_mirrors: { kind: "dyson", title: "Swarm", stages: ["Mirror 1", "Mirror 2", "Mirror 3", "Mirror 4", "Mirror 5"], done: "Mirrors fill the sun", help: "Launch each mirror into the swarm around the star" },
};
const DEFAULT = FLAVS.concrete_batching;

const arc = (i: number, cx: number, cy: number, r: number) => {
  const a0 = ((i * 72 - 90) * Math.PI) / 180;
  const a1 = (((i + 1) * 72 - 90) * Math.PI) / 180;
  return `M${cx + r * Math.cos(a0)} ${cy + r * Math.sin(a0)}A${r} ${r} 0 0 1 ${cx + r * Math.cos(a1)} ${cy + r * Math.sin(a1)}`;
};
const ROUTE = [[10, 46], [30, 20], [55, 40], [78, 14], [92, 44]];
const LAYERS = ["#D8C58A", "#9AA0A8", "#7FB7D6", "#B9B2A4", "#8E8A82"];

function Scene({ kind, placed }: { kind: Kind; placed: number }): ReactNode {
  const parts: ReactNode[] = [];
  for (let i = 0; i < placed; i++) {
    switch (kind) {
      case "concrete":
        parts.push(<rect key={i} x="20" y={46 - i * 8} width="60" height="8" fill={LAYERS[i]} {...S} />);
        break;
      case "freight": {
        const [x, y] = ROUTE[i];
        if (i > 0) parts.push(<path key={`l${i}`} d={`M${ROUTE[i - 1][0]} ${ROUTE[i - 1][1]}L${x} ${y}`} stroke={INK} strokeWidth="3" strokeDasharray="5 3" fill="none" />);
        parts.push(<circle key={i} cx={x} cy={y} r="5" fill="#F4D58D" {...S} />);
        break;
      }
      case "elevator":
        if (i === 0) parts.push(<rect key={i} x="36" y="50" width="28" height="6" fill="#8A8F99" {...S} />);
        else if (i < 4) parts.push(<rect key={i} x="47" y={52 - i * 14} width="6" height="14" fill="#C9C2B4" {...S} />);
        else parts.push(<circle key={i} cx="50" cy="8" r="6" fill="#D9573B" {...S} />);
        break;
      case "ring":
        parts.push(<path key={i} d={arc(i, 50, 30, 22)} fill="none" stroke={INK} strokeWidth="9" strokeLinecap="butt" />, <path key={`f${i}`} d={arc(i, 50, 30, 22)} fill="none" stroke="#8FA3B8" strokeWidth="6" strokeLinecap="butt" />);
        break;
      case "dyson": {
        const a = ((i * 72 - 90) * Math.PI) / 180;
        parts.push(<rect key={i} x={50 + 25 * Math.cos(a) - 4} y={30 + 25 * Math.sin(a) - 4} width="8" height="8" fill="#B9D6F2" transform={`rotate(${i * 72} ${50 + 25 * Math.cos(a)} ${30 + 25 * Math.sin(a)})`} {...S} />);
        break;
      }
    }
  }
  const base: ReactNode =
    kind === "dyson" ? <circle cx="50" cy="30" r="12" fill={placed >= N ? "#F4B642" : "#F4D58D"} {...S} />
    : kind === "elevator" ? <path d="M0 56h100v4H0z" fill="#7FA650" {...S} />
    : kind === "concrete" ? <path d="M12 54h76" stroke={INK} strokeWidth="2" />
    : null;
  return <g>{base}{parts}</g>;
}

export function StageBuild(p: MinigameProps) {
  const { industry, accent, disabled, reducedMotion, assist, input, onAction } = p;
  const fl = FLAVS[flavourOf(industry)] ?? DEFAULT;
  const clock = useRef(0);
  const placedRef = useRef(0);
  const shownAt = useRef(0);
  const finishAt = useRef(-1);
  const shakeAt = useRef(-1);
  const cursorRef = useRef(0);
  const [, setV] = useState(0);
  const [status, setStatus] = useState("");
  const cd = useCooldown(1.0);
  const { bursts, spawn } = useBursts(reducedMotion);

  useFrame((dt) => {
    clock.current += dt;
    if (finishAt.current >= 0 && clock.current - finishAt.current >= FINISH_MS) {
      finishAt.current = -1;
      placedRef.current = 0;
      cursorRef.current = 0;
      shownAt.current = clock.current;
      setStatus("");
    }
    setV((v) => v + 1);
  });

  const place = (slot: number) => {
    if (disabled || finishAt.current >= 0) return;
    if (slot !== placedRef.current) {
      shakeAt.current = clock.current;
      setStatus(`Wrong slot: place ${fl.stages[placedRef.current]} in slot ${placedRef.current + 1}`);
      return;
    }
    if (!cd()) return;
    const secs = (clock.current - shownAt.current) / 1000;
    const slow = assist === 2 ? 0.5 : 1;
    const q = clamp(1 - 0.5 * ((secs * slow) / 4), 0.5, 1);
    const i = placedRef.current;
    placedRef.current = i + 1;
    shownAt.current = clock.current;
    spawn(10 + i * 20 + 10, 40, "dust");
    if (placedRef.current >= N) {
      finishAt.current = clock.current;
      setStatus(`${fl.done}!`);
    } else setStatus(`${fl.stages[i]} placed`);
    onAction({ quality: q, meta: makeMeta(assist, q >= 0.95) });
  };

  useEdge(input.arrow.presses, !disabled, () => {
    const d = input.arrow.dir;
    if (d === "left" || d === "up") cursorRef.current = clamp(cursorRef.current - 1, 0, N - 1);
    else if (d === "right" || d === "down") cursorRef.current = clamp(cursorRef.current + 1, 0, N - 1);
  });
  useEdge(input.spacePresses, !disabled, () => place(cursorRef.current));
  useEdge(input.enterPresses, !disabled, () => place(cursorRef.current));

  const placed = placedRef.current;
  const finished = finishAt.current >= 0;
  const shaking = !reducedMotion && shakeAt.current >= 0 && clock.current - shakeAt.current < 350;
  const next = finished ? null : fl.stages[placed];

  return (
    <McShell industry={industry} archetype="stage_build" accent={accent} disabled={disabled} reducedMotion={reducedMotion} help={`${fl.help} · click the highlighted slot, or arrows then Space or Enter`} status={status}>
      <div className="up-mg-build">
        <svg className="up-mg-scene" viewBox="0 0 100 60" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
          <Scene kind={fl.kind} placed={placed} />
        </svg>
        <p className="up-mg-next">{finished ? fl.done : `Next: ${next} (${placed + 1}/${N})`}</p>
        <div className="up-mg-slots" role="group" aria-label={`${fl.title} stages`}>
          {fl.stages.map((name, i) => {
            const state = i < placed ? "Built" : i === placed && !finished ? "Next" : "Empty";
            return (
              <button
                key={name}
                type="button"
                className={`up-mg-slot up-mg-slot-${state.toLowerCase()}${cursorRef.current === i ? " up-mg-selected" : ""}${shaking && i !== placed ? " up-mg-shake" : ""}`}
                aria-label={`Slot ${i + 1}: ${name}, ${state}`}
                onClick={() => { cursorRef.current = i; place(i); }}
              >
                <span className="up-mg-slot-num">{i + 1}</span>
                <span className="up-mg-slot-name">{name}</span>
                <span className="up-mg-slot-state">{state}</span>
              </button>
            );
          })}
        </div>
      </div>
      <Bursts bursts={bursts} />
    </McShell>
  );
}
