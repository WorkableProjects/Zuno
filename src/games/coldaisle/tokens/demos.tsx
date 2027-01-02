/**
 * Small live demos for the 25 capability tokens. Every demo is a pure picture of (seed, step, size):
 * no Math.random, no clock, no image model, no network.
 */
import { useEffect, useRef } from "react";
import type { ComponentType, ReactNode } from "react";
import type { TokenDemoProps, TokenId } from "./types";

export const DEMO_STEPS = 12;
const P = "var(--ca-tok-paper)";
const I = "var(--ca-tok-ink)";
const C = "var(--ca-tok-cold)";
const H = "var(--ca-tok-hot)";
const K = "var(--ca-tok-copper)";
const F = "var(--ca-tok-floor)";
const E = "var(--ca-tok-edge)";
/** Canvas 2D does not resolve CSS custom properties, so this demo uses literal palette values. */
const CV = {
  paper: "#f5f2ea",
  ink: "#15222b",
  floor: "#dce3e6",
  cold: "#2f7fd1",
  copper: "#b8743a",
  edge: "rgba(21, 34, 43, 0.28)",
  shade: "#2c3e4b",
  sun: "#fdf3d8",
  beam: "rgba(255, 244, 214, 0.65)",
};

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);
const tOf = (step: number) => clamp01(step / DEMO_STEPS);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const byte = (n: number) => (n < 0 ? 0 : n > 255 ? 255 : n | 0);

/** Deterministic integer hash, 0..1. */
function noise(seed: number, k: number): number {
  let h = (Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(k | 0, 0x85ebca6b)) | 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h = (h ^ (h >>> 15)) >>> 0;
  return h / 4294967296;
}

function Stage({ size, children }: { size: number; children: ReactNode }) {
  const height = Math.round((size * 2) / 3);
  return (
    <svg width={size} height={height} viewBox="0 0 120 80" className="ca-tok-demo-svg" aria-hidden="true" focusable="false">
      <rect x="0" y="0" width="120" height="80" fill={P} />
      <rect x="0.5" y="0.5" width="119" height="79" fill="none" stroke={E} />
      <g fill="none" stroke={I} strokeWidth="1.6" strokeLinecap="square" strokeLinejoin="miter">
        {children}
      </g>
    </svg>
  );
}

/** Blends seeded noise into a small drawn machine-room picture over DEMO_STEPS steps, on a canvas. */
function ImageGenDemo({ seed, step, size }: TokenDemoProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const w = Math.max(96, Math.round(size));
  const h = Math.round((w * 2) / 3);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.width = w;
    canvas.height = h;
    const clean = document.createElement("canvas");
    clean.width = w;
    clean.height = h;
    const c = clean.getContext("2d");
    if (!c) return;

    const u = w / 120;
    c.fillStyle = CV.paper;
    c.fillRect(0, 0, w, h);
    c.fillStyle = CV.floor;
    c.fillRect(0, 0, w, 50 * u);
    // High window and the shaft of sun it throws on the floor.
    c.fillStyle = CV.sun;
    c.fillRect(8 * u, 8 * u, 24 * u, 30 * u);
    c.strokeStyle = CV.ink;
    c.lineWidth = 1.2 * u;
    c.strokeRect(8 * u, 8 * u, 24 * u, 30 * u);
    c.beginPath();
    c.moveTo(8 * u, 38 * u);
    c.lineTo(32 * u, 38 * u);
    c.lineTo(66 * u, 74 * u);
    c.lineTo(24 * u, 74 * u);
    c.closePath();
    c.fillStyle = CV.beam;
    c.fill();
    // Floor line and a tiled seam.
    c.strokeStyle = CV.edge;
    c.beginPath();
    c.moveTo(0, 50 * u);
    c.lineTo(w, 50 * u);
    c.moveTo(52 * u, 50 * u);
    c.lineTo(36 * u, h);
    c.stroke();
    // The first hand-built server: chunky body, drive bays, copper handle, cable.
    c.fillStyle = CV.ink;
    c.fillRect(68 * u, 14 * u, 38 * u, 52 * u);
    c.fillStyle = CV.shade;
    for (let i = 0; i < 3; i++) c.fillRect(72 * u, (19 + i * 13) * u, 30 * u, 9 * u);
    c.fillStyle = CV.cold;
    c.fillRect(74 * u, (21 + (Math.floor(noise(seed, 3) * 3)) * 13) * u, 3 * u, 5 * u);
    c.fillStyle = CV.copper;
    c.fillRect(99 * u, 28 * u, 3 * u, 22 * u);
    c.strokeStyle = CV.copper;
    c.lineWidth = 2 * u;
    c.beginPath();
    c.moveTo(68 * u, 58 * u);
    c.quadraticCurveTo(52 * u, 68 * u, 36 * u, 60 * u);
    c.stroke();
    // A small printed label.
    c.fillStyle = CV.paper;
    c.fillRect(73 * u, 58 * u, 18 * u, 5 * u);

    const cleanData = c.getImageData(0, 0, w, h).data;
    const out = ctx.createImageData(w, h);
    const remain = 1 - tOf(step);
    const cell = remain > 0.5 ? 8 : 3;
    for (let y = 0; y < h; y++) {
      const by = (y / cell) | 0;
      for (let x = 0; x < w; x++) {
        const bx = (x / cell) | 0;
        const coarse = (noise(seed, bx * 131 + by * 17) - 0.5) * 2;
        const fine = (noise(seed + 71, x * 3 + y * 977) - 0.5) * 2;
        const amp = remain * remain * 160;
        const mix = (coarse * 0.72 + fine * 0.28) * amp;
        const i = (y * w + x) * 4;
        out.data[i] = byte(cleanData[i] + mix);
        out.data[i + 1] = byte(cleanData[i + 1] + mix);
        out.data[i + 2] = byte(cleanData[i + 2] + mix);
        out.data[i + 3] = 255;
      }
    }
    ctx.putImageData(out, 0, 0);
    // Label plate corner screws and a thin progress rule.
    ctx.strokeStyle = CV.edge;
    ctx.lineWidth = Math.max(1, u);
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
    ctx.fillStyle = CV.cold;
    ctx.fillRect(0, h - Math.max(2, u * 2), w * tOf(step), Math.max(2, u * 2));
  }, [seed, step, w, h]);

  return <canvas ref={ref} className="ca-tok-demo-canvas" width={w} height={h} style={{ width: w, height: h }} aria-hidden="true" />;
}

/** A waveform that forms out of scattered ticks. */
function SpeechDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), bars = 15, peak = Math.floor(noise(seed, 9) * bars), groups = 2 + Math.floor(noise(seed, 2) * 2);
  return (
    <Stage size={size}>
      <path d="M6 40h108" stroke={E} />
      {Array.from({ length: bars }, (_, i) => {
        const f = i / (bars - 1);
        const phase = (f * groups) % 1;
        const env = phase < 0.72 ? 0.2 + 0.8 * (1 - Math.abs(2 * (phase / 0.72) - 1)) : 0.1;
        const jitter = noise(seed, i * 13);
        const high = 3 + 32 * env * t + 15 * jitter * (1 - t);
        const x = 10 + i * 7;
        return <line key={i} x1={x} y1={40 - high / 2} x2={x} y2={40 + high / 2} stroke={i === peak && t > 0.6 ? K : C} strokeWidth="3" />;
      })}
      <path d="M6 68h108" stroke={E} />
      <path d="M6 64v8M114 64v8" stroke={I} />
    </Stage>
  );
}

/** Film frames that settle from jitter into one aligned sequence. */
function VideoDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), off = 1 - t;
  return (
    <Stage size={size}>
      {[0, 1, 2].map((f) => {
        const x = 6 + f * 38, dx = (noise(seed, f * 7) - 0.5) * 14 * off, dy = (noise(seed, f * 7 + 3) - 0.5) * 12 * off;
        return (
          <g key={f} transform={`translate(${dx.toFixed(1)} ${dy.toFixed(1)})`} opacity={(0.45 + 0.55 * t).toFixed(2)}>
            <rect x={x} y="14" width="32" height="48" rx="2" />
            <path d={`M${x + 6} 14v48M${x + 26} 14v48`} stroke={E} />
            <rect x={x + 8} y={31 - f * 4} width="16" height="20" fill={F} stroke={I} />
            <rect x={x + 11} y={35 - f * 4} width="10" height="3" fill={C} stroke="none" />
            <path d={`M${x + 13} 54l6-4 6 4`} stroke={K} />
            {f === 1 && <path d={`M${x + 13} 22l6 4-6 4z`} fill={K} stroke="none" />}
          </g>
        );
      })}
    </Stage>
  );
}

/** A trail of steps before the answer. */
function ReasonDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), lit = Math.floor(t * 4), pts = [[14, 24], [44, 56], [74, 24], [104, 56]];
  return (
    <Stage size={size}>
      <path d="M14 24h15v32h15V24h15v32h15" stroke={E} />
      <path d="M44 56V16h30" stroke={H} opacity={(0.6 * (1 - t)).toFixed(2)} />
      <path d="M68 12l8 8M76 12l-8 8" stroke={H} opacity={(0.6 * (1 - t)).toFixed(2)} />
      {pts.map(([x, y], i) => {
        const on = i <= lit;
        return (
          <g key={i}>
            <rect x={x - 9} y={y - 9} width="18" height="18" rx="2" fill={on ? C : P} stroke={on ? I : E} />
            {on && i < 3 && <circle cx={x} cy={y} r="2.5" fill={P} stroke="none" />}
            {on && i === 3 && <path d={`M${x - 5} ${y}l3 3 6-7`} stroke={P} strokeWidth="2" />}
          </g>
        );
      })}
      <path d={`M10 70h${(t * 100).toFixed(0)}`} stroke={K} />
      <circle cx={12 + Math.floor(noise(seed, 4) * 4)} cy="70" r="1.5" fill={K} stroke="none" />
    </Stage>
  );
}

/** Dots that run errands from the model and come back. */
function AgentDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), tasks = [[14, 16], [104, 16], [60, 68]];
  return (
    <Stage size={size}>
      {tasks.map(([tx, ty], i) => (
        <g key={i}>
          <path d={`M60 40L${tx} ${ty}`} stroke={E} />
          <rect x={tx - 8} y={ty - 8} width="16" height="16" rx="2" fill={P} stroke={I} />
          <path d={`M${tx - 4} ${ty}h8M${tx} ${ty - 4}v8`} stroke={E} />
        </g>
      ))}
      <rect x="48" y="28" width="24" height="24" rx="2" fill={I} />
      <rect x="53" y="33" width="14" height="14" fill={C} stroke="none" />
      {tasks.map(([tx, ty], i) => {
        const p = clamp01((t - i * 0.12) / 0.76);
        const d = p < 0.5 ? p * 2 : (1 - p) * 2;
        const x = lerp(60, tx, d), y = lerp(40, ty, d);
        return (
          <g key={i}>
            <rect x={x - 3} y={y - 3} width="6" height="6" fill={p >= 0.5 ? K : C} stroke={I} strokeWidth="1" />
            {p >= 0.5 && <path d={`M${tx - 4} ${ty}l3 3 5-5`} stroke={K} strokeWidth="1.6" />}
          </g>
        );
      })}
      <path d={`M6 76h${(108 * (0.2 + 0.8 * noise(seed, 1)) * t).toFixed(0)}`} stroke={E} />
    </Stage>
  );
}

/** Heat rising off a rack, with a fan that turns. */
function HeatDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), level = 18 + 34 * t;
  const fan = (step * 30 + Math.floor(noise(seed, 5) * 30)) % 360;
  return (
    <Stage size={size}>
      <rect x="22" y="18" width="56" height="54" rx="2" fill={F} />
      <path d="M22 36h56M22 54h56" stroke={E} />
      <rect x="26" y={72 - level} width="48" height={level} fill={H} stroke="none" opacity="0.26" />
      <path d="M26 72h48" stroke={H} strokeWidth="2.5" />
      {[34, 50, 66].map((x, i) => (
        <path key={i} d={`M${x} 16c-3-4 3-6 0-10`} stroke={H} opacity={(0.25 + t * 0.75).toFixed(2)} />
      ))}
      <g transform={`rotate(${fan} 92 30)`}>
        <path d="M92 30V18M92 30l10 6M92 30l-10 6" stroke={C} strokeWidth="2.5" />
      </g>
      <circle cx="92" cy="30" r="3" fill={I} stroke="none" />
      <path d="M86 50h12M86 56h12M86 62h12" stroke={I} />
    </Stage>
  );
}

/** Breaker load climbing until the relay closes. */
function PowerDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), on = t > 0.8;
  return (
    <Stage size={size}>
      <rect x="12" y="8" width="76" height="64" rx="2" fill={F} />
      <path d="M20 20h60" stroke={E} />
      {[0, 1, 2, 3].map((i) => {
        const h = clamp01(t * 4 - i) * 34;
        return <rect key={i} x={22 + i * 15} y={64 - h} width="9" height={h} fill={i === 3 && t > 0.7 ? H : K} stroke={I} strokeWidth="1" />;
      })}
      <path d="M94 20v40" stroke={E} />
      <path d={on ? "M94 60L108 26" : "M94 60L106 48"} stroke={on ? C : I} strokeWidth="2.5" />
      <circle cx="94" cy="60" r="3" fill={on ? C : P} />
      <path d="M108 16l-7 12h6l-3 12 10-15h-6z" fill={on ? K : P} stroke={on ? I : E} />
      <circle cx={16 + Math.floor(noise(seed, 6) * 60)} cy="14" r="1.5" fill={I} stroke="none" />
    </Stage>
  );
}

/** Parallel lanes feeding a compute matrix. */
function GpuDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), cells = Math.floor(t * 9);
  return (
    <Stage size={size}>
      <rect x="34" y="12" width="52" height="52" rx="2" fill={F} />
      {[0, 1, 2].map((r) => (
        <g key={r}>
          <path d={`M6 ${22 + r * 18}h28M86 ${22 + r * 18}h28`} stroke={E} />
          <rect x={8 + (((step + r * 3 + Math.floor(noise(seed, r) * 3)) % 9) * 2.7)} y={19 + r * 18} width="5" height="6" fill={C} stroke="none" />
          <rect x={88 + (((step + r * 4) % 9) * 2.7)} y={19 + r * 18} width="5" height="6" fill={K} stroke="none" />
        </g>
      ))}
      {[0, 1, 2].map((y) => [0, 1, 2].map((x) => {
        const n = y * 3 + x;
        return <rect key={`${x}-${y}`} x={43 + x * 13} y={21 + y * 13} width="9" height="9" fill={n < cells ? C : P} stroke={I} strokeWidth="1" />;
      }))}
    </Stage>
  );
}

/** Two bubbles exchanging a message. */
function ChatDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), a = clamp01(t * 2), b = clamp01((t - 0.45) * 2);
  return (
    <Stage size={size}>
      <g transform={`translate(${(-14 * (1 - a)).toFixed(1)} 0)`} opacity={(0.3 + 0.7 * a).toFixed(2)}>
        <path d="M8 14h62v22H28l-8 7v-7H8z" fill={F} />
        <path d="M16 22h38M16 28h24" stroke={C} />
      </g>
      <g transform={`translate(0 ${(10 * (1 - b)).toFixed(1)})`} opacity={b.toFixed(2)}>
        <path d="M50 44h62v22H84l-8 7v-7H50z" fill={F} />
        <path d="M58 52h40" stroke={K} />
        <path d={`M58 58h${12 + Math.floor(noise(seed, 11) * 22)}`} stroke={E} />
      </g>
    </Stage>
  );
}

/** One script becomes another across an arrow. */
function TranslationDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), strokes = Math.floor(t * 4);
  return (
    <Stage size={size}>
      <rect x="8" y="16" width="34" height="44" rx="2" fill={F} />
      <path d="M15 28h20M25 28v22M16 44h18" />
      <path d={`M46 38h${(28 * t).toFixed(0)}`} stroke={K} strokeWidth="2" />
      <path d="M68 33l6 5-6 5" stroke={K} />
      <rect x="78" y="16" width="34" height="44" rx="2" fill={F} />
      {[
        "M85 28h20",
        "M95 28v22",
        "M85 39h20",
        "M88 50h14",
      ].map((d, i) => i < strokes && <path key={i} d={d} stroke={C} strokeWidth="2" />)}
      <path d={`M8 68h${(t * 104).toFixed(0)}`} stroke={E} />
      <circle cx={12 + Math.floor(noise(seed, 12) * 96)} cy="68" r="1.5" fill={K} stroke="none" />
    </Stage>
  );
}

/** Lines of code typing into a terminal. */
function CodeDemo({ seed, step, size }: TokenDemoProps) {
  const lines = Math.floor(tOf(step) * 4);
  return (
    <Stage size={size}>
      <rect x="8" y="10" width="104" height="60" rx="2" fill={F} />
      <path d="M14 18h10M28 18h10" stroke={E} />
      {[0, 1, 2, 3].map((i) => {
        const len = 32 + Math.floor(noise(seed, i * 19) * 42);
        return i < lines && (
          <g key={i}>
            <path d={`M16 ${28 + i * 10}h${(4 + (i % 2) * 4)}`} stroke={C} />
            <path d={`M${26 + (i % 2) * 4} ${28 + i * 10}h${len - (i % 2) * 4}`} stroke={I} />
          </g>
        );
      })}
      {lines < 4 && <path d={`M${26 + (lines % 2) * 4} ${28 + lines * 10}v8`} stroke={K} strokeWidth="2.5" />}
      {lines === 4 && <path d="M96 62l4 4 8-9" stroke={C} strokeWidth="2" />}
    </Stage>
  );
}

/** Operands stepping into a result. */
function MathDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), n = Math.floor(t * 3);
  const dots = 2 + Math.floor(noise(seed, 3) * 3);
  return (
    <Stage size={size}>
      <rect x="10" y="18" width="26" height="26" rx="2" fill={F} stroke={n >= 1 ? I : E} />
      {n >= 1 && Array.from({ length: dots }, (_, i) => <circle key={i} cx={16 + i * 6} cy="31" r="2" fill={C} stroke="none" />)}
      <path d="M42 31h12M48 25v12" stroke={n >= 2 ? K : E} />
      <rect x="60" y="18" width="26" height="26" rx="2" fill={F} stroke={n >= 2 ? I : E} />
      {n >= 2 && <path d="M66 31h14" stroke={C} />}
      <path d="M92 31h8" stroke={n >= 3 ? K : E} />
      <rect x="100" y="18" width="16" height="26" rx="2" fill={n >= 3 ? C : F} stroke={n >= 3 ? I : E} />
      <path d={`M8 62h${(t * 104).toFixed(0)}`} stroke={K} />
    </Stage>
  );
}

/** A monitor whose status rows fill in. */
function ComputerDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), filled = Math.floor(t * 5);
  return (
    <Stage size={size}>
      <rect x="12" y="8" width="96" height="52" rx="2" fill={F} />
      <path d="M60 60v8M44 68h32" />
      {[0, 1, 2, 3, 4].map((r) => (
        <g key={r}>
          <path d={`M20 ${17 + r * 8}h${30 + ((r * 7 + Math.floor(noise(seed, r) * 9)) % 20)}`} stroke={E} />
          {[0, 1, 2, 3].map((c) => <rect key={c} x={88 + c * 4} y={15 + r * 8} width="2.5" height="4" fill={r < filled ? C : E} stroke="none" />)}
        </g>
      ))}
    </Stage>
  );
}

/** A sheet pulled from a stack of files. */
function FilesDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), dx = t * 28;
  return (
    <Stage size={size}>
      <rect x="14" y="18" width="58" height="46" rx="2" fill={F} stroke={E} />
      <rect x="20" y="14" width="58" height="46" rx="2" fill={F} stroke={E} />
      <g transform={`translate(${dx.toFixed(1)} 0)`}>
        <path d="M26 10h46l10 10v48H26z" fill={P} />
        <path d="M72 10v10h10" stroke={K} />
        <path d={`M34 30h26M34 38h${14 + Math.floor(noise(seed, 8) * 28)}M34 46h34`} stroke={C} />
      </g>
    </Stage>
  );
}

/** A scan that finds one plate. */
function VisionDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), x = 12 + t * 96, target = 22 + Math.floor(noise(seed, 10) * 4) * 20;
  return (
    <Stage size={size}>
      <path d="M8 40c12-18 22-24 52-24s40 6 52 24c-12 18-22 24-52 24S20 58 8 40z" fill={P} />
      <circle cx="60" cy="40" r="11" stroke={E} />
      {[22, 42, 62, 82].map((tx) => (
        <rect key={tx} x={tx} y="32" width="16" height="16" fill={tx === target && t > 0.65 ? C : P} stroke={tx === target && t > 0.65 ? I : E} />
      ))}
      <path d={`M${x.toFixed(1)} 14v52`} stroke={K} strokeWidth="2" />
    </Stage>
  );
}

/** Expanding sound arcs with a level meter. */
function AudioDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), pulse = (step % 4) / 4;
  return (
    <Stage size={size}>
      <path d="M10 32h14l16-12v48l-16-12H10z" fill={F} />
      {[0, 1, 2].map((i) => (
        <path key={i} d={`M${46 + i * 14 + pulse * 6} ${34 - i * 4}a${10 + i * 6} ${10 + i * 6} 0 0 1 0 ${20 + i * 8}`} stroke={i === 0 ? C : I} opacity={(0.4 + 0.6 * t).toFixed(2)} />
      ))}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const h = 5 + 20 * t * (0.4 + 0.6 * noise(seed, i * 17));
        return <rect key={i} x={16 + i * 15} y={74 - h} width="9" height={h} fill={K} stroke="none" />;
      })}
    </Stage>
  );
}

/** Notes appearing on a staff. */
function MusicDemo({ seed, step, size }: TokenDemoProps) {
  const n = Math.floor(tOf(step) * 4);
  const ys = [50, 38, 30, 44];
  return (
    <Stage size={size}>
      {[22, 34, 46, 58].map((y) => <path key={y} d={`M8 ${y}h104`} stroke={E} strokeWidth="1" />)}
      {ys.map((y, i) => i < n && (
        <g key={i}>
          <path d={`M${24 + i * 24} ${y}v-26`} stroke={I} />
          <ellipse cx={20 + i * 24} cy={y} rx="5" ry="3.5" fill={i % 2 ? K : C} stroke={I} strokeWidth="1" transform={`rotate(-18 ${20 + i * 24} ${y})`} />
        </g>
      ))}
      {n >= 3 && <path d="M48 12h48v5H48z" fill={I} stroke="none" />}
      <circle cx={14 + Math.floor(noise(seed, 14) * 90)} cy="70" r="2" fill={K} stroke="none" />
    </Stage>
  );
}

/** A magnifier sweeping a tray until it lands on one plate. */
function SearchDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), hit = Math.floor(noise(seed, 16) * 6);
  const tx = 18 + (hit % 3) * 32, ty = 18 + Math.floor(hit / 3) * 28;
  const gx = lerp(20, tx + 10, t), gy = lerp(18, ty + 8, t);
  return (
    <Stage size={size}>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const x = 14 + (i % 3) * 32, y = 14 + Math.floor(i / 3) * 28;
        const found = i === hit && t > 0.8;
        return <rect key={i} x={x} y={y} width="24" height="20" fill={found ? C : F} stroke={found ? I : E} />;
      })}
      <circle cx={gx} cy={gy} r="11" stroke={t > 0.8 ? K : I} strokeWidth="2" />
      <path d={`M${(gx + 8).toFixed(1)} ${(gy + 8).toFixed(1)}l11 11`} stroke={I} strokeWidth="2.5" />
    </Stage>
  );
}

/** Memory slots filling in order. */
function MemoryDemo({ seed, step, size }: TokenDemoProps) {
  const filled = Math.floor(tOf(step) * 16), mark = Math.floor(noise(seed, 18) * 16);
  return (
    <Stage size={size}>
      <rect x="8" y="14" width="104" height="52" rx="2" fill={F} />
      {[0, 1].map((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((c) => {
        const i = r * 8 + c;
        return <rect key={`${r}-${c}`} x={13 + c * 12.5} y={20 + r * 22} width="9" height="14" fill={i < filled ? (i === mark ? K : C) : P} stroke={I} strokeWidth="1" />;
      }))}
      <path d="M8 68h104" stroke={E} />
    </Stage>
  );
}

/** Liquid rising in a flask with deterministic bubbles. */
function ScienceDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), level = 68 - 32 * t;
  return (
    <Stage size={size}>
      <path d="M50 10h20M54 10v20L30 68h60L66 30V10" fill={P} />
      <path d={`M${lerp(58, 34, t).toFixed(1)} ${level.toFixed(1)}h${(2 * (60 - lerp(58, 34, t))).toFixed(1)}L30 68h60z`} fill={C} stroke="none" opacity="0.28" />
      <path d={`M${lerp(58, 34, t).toFixed(1)} ${level.toFixed(1)}h${(2 * (60 - lerp(58, 34, t))).toFixed(1)}`} stroke={C} strokeWidth="2" />
      {[0, 1, 2].map((i) => {
        const p = (t + noise(seed, i * 23)) % 1;
        const y = 66 - p * Math.max(4, 66 - level);
        return <circle key={i} cx={48 + i * 12} cy={y} r="2" fill={K} stroke="none" />;
      })}
      <path d="M38 50h6M38 58h6M38 64h6" stroke={E} />
    </Stage>
  );
}

/** A part sliding down a guide edge into its slot. */
function ToolsDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), x = lerp(80, 40, t);
  return (
    <Stage size={size}>
      <rect x="14" y="20" width="52" height="42" rx="2" fill={F} />
      <rect x="24" y="28" width="32" height="26" fill={P} stroke={E} />
      <path d="M18 24v34" stroke={K} strokeWidth="2" />
      <g transform={`translate(${x.toFixed(1)} 0)`}>
        <rect x="0" y="28" width="22" height="26" rx="2" fill={C} stroke={I} />
        <path d="M6 34v14M11 34h6M11 41h6M11 48h6" stroke={P} strokeWidth="1.4" />
      </g>
      {t > 0.9 && <path d="M16 56l4 4 7-8" stroke={K} strokeWidth="2" />}
      <circle cx={96 + Math.floor(noise(seed, 21) * 8)} cy="68" r="2" fill={I} stroke="none" />
    </Stage>
  );
}

/** An articulated arm picking a part and setting it down. */
function RobotDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), ex = lerp(62, 92, t), ey = lerp(48, 30, t), mx = (18 + ex) / 2 + (1 - t) * 12, my = (62 + ey) / 2 - 18;
  return (
    <Stage size={size}>
      <path d="M10 68h32M16 62v6" />
      <path d={`M18 62L${mx.toFixed(1)} ${my.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}`} stroke={I} strokeWidth="3" />
      <circle cx="18" cy="62" r="3" fill={K} stroke={I} strokeWidth="1" />
      <circle cx={mx} cy={my} r="3" fill={K} stroke={I} strokeWidth="1" />
      <path d={`M${ex.toFixed(1)} ${ey.toFixed(1)}v8M${(ex - 5).toFixed(1)} ${(ey + 8).toFixed(1)}h10`} stroke={C} strokeWidth="2" />
      <rect x="88" y="56" width="24" height="12" fill={F} />
      <rect x={t > 0.8 ? 92 : 96} y="52" width="12" height="7" fill={C} stroke={I} strokeWidth="1" />
      <path d={`M8 16h${(16 + t * 40 + noise(seed, 22) * 8).toFixed(0)}`} stroke={E} />
    </Stage>
  );
}

/** A route drawing across a map. */
function WorldDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), pts = [[18, 50], [40, 26], [68, 48], [98, 28]];
  return (
    <Stage size={size}>
      <circle cx="60" cy="40" r="32" />
      <path d="M28 40h64M60 8c-10 10-10 54 0 64M60 8c10 10 10 54 0 64" stroke={E} />
      {pts.map(([x, y], i) => (
        <g key={i}>
          {i > 0 && t > i / 3 && <path d={`M${pts[i - 1][0]} ${pts[i - 1][1]}L${x} ${y}`} stroke={K} strokeWidth="2" />}
          <circle cx={x} cy={y} r="3" fill={t >= i / 3 ? C : P} stroke={I} strokeWidth="1.2" />
        </g>
      ))}
      <path d={`M8 76h${(t * 104).toFixed(0)}`} stroke={E} />
      <circle cx={18 + Math.floor(noise(seed, 24) * 84)} cy="76" r="1.4" fill={I} stroke="none" />
    </Stage>
  );
}

/** Checks passing before the shield seals. */
function SafetyDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step), passed = Math.floor(t * 3);
  return (
    <Stage size={size}>
      <path d="M60 8l34 12v20c0 18-14 28-34 34-20-6-34-16-34-34V20z" fill={F} />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <path d={`M40 ${30 + i * 11}h40`} stroke={E} />
          {i < passed && <path d={`M40 ${30 + i * 11}h${(40 * clamp01(t * 3 - i)).toFixed(0)}`} stroke={C} strokeWidth="2" />}
        </g>
      ))}
      {passed >= 3 && <path d="M46 62l10 9 20-22" stroke={K} strokeWidth="3" />}
      <circle cx={26 + Math.floor(noise(seed, 25) * 68)} cy="14" r="1.5" fill={I} stroke="none" />
    </Stage>
  );
}

/** Lanes of markers moving at different speeds toward a finish plate. */
function SpeedDemo({ seed, step, size }: TokenDemoProps) {
  const t = tOf(step);
  return (
    <Stage size={size}>
      {[0, 1, 2].map((i) => {
        const speed = 0.7 + noise(seed, i * 29) * 0.4;
        const x = 14 + Math.min(1, t * speed) * 76;
        return (
          <g key={i}>
            <path d={`M10 ${20 + i * 20}h92`} stroke={E} strokeWidth="1" />
            <path d={`M${Math.max(10, x - 14 * t).toFixed(1)} ${20 + i * 20}h${(14 * t).toFixed(1)}`} stroke={K} strokeWidth="2" />
            <rect x={x} y={15 + i * 20} width="8" height="10" fill={i === 0 ? C : I} stroke="none" />
          </g>
        );
      })}
      <path d="M98 14v56M106 14l-8 8M106 30l-8 8M106 46l-8 8M106 62l-8 8" stroke={I} />
    </Stage>
  );
}

export const DEMOS = {
  imageGen: ImageGenDemo,
  speech: SpeechDemo,
  video: VideoDemo,
  reason: ReasonDemo,
  agent: AgentDemo,
  gpu: GpuDemo,
  heat: HeatDemo,
  power: PowerDemo,
  chat: ChatDemo,
  translation: TranslationDemo,
  code: CodeDemo,
  math: MathDemo,
  computer: ComputerDemo,
  files: FilesDemo,
  vision: VisionDemo,
  audio: AudioDemo,
  music: MusicDemo,
  search: SearchDemo,
  memory: MemoryDemo,
  science: ScienceDemo,
  tools: ToolsDemo,
  robot: RobotDemo,
  world: WorldDemo,
  safety: SafetyDemo,
  speed: SpeedDemo,
} as const satisfies Record<TokenId, ComponentType<TokenDemoProps>>;
