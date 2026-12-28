import type { CSSProperties, ReactNode } from "react";
import type { ShowLayer, TrophyShow } from "../../lib/trophyShow";
import "./madeShow.css";

/**
 * Plays a trophy's own animation (lib/trophyShow.ts). Everything is CSS animation with a delay and a length, on transforms and
 * opacity, in units of the stage: the editor can stop it and pull it back and forth like film, and it is the same in a small
 * window as on a whole screen. The stage is dark on every theme.
 */
const css = (o: Record<string, string | number>) => o as CSSProperties;
/** Repeatable, so that every showing is the same. */
const rnd = (n: number) => { const v = Math.sin(n * 113.3 + 71.9) * 43758.5453; return v - Math.floor(v); };
const many = (n: number, f: (i: number) => ReactNode) => Array.from({ length: Math.max(1, Math.round(n)) }, (_, i) => f(i));
/** Out from the middle, each its own way. */
const away = (i: number, n: number, seed: number) => { const a = (i / n) * Math.PI * 2 + rnd(i + seed) * 0.5, far = 34 + rnd(i + seed + 90) * 46; return css({ "--x": `${(Math.cos(a) * far).toFixed(1)}cqmax`, "--y": `${(Math.sin(a) * far).toFixed(1)}cqmax`, "--r": `${Math.round(rnd(i + seed + 7) * 360)}deg`, "--z": (0.6 + rnd(i + seed + 31) * 0.9).toFixed(2), "--o": (rnd(i + seed + 51) * 0.25).toFixed(2) }); };
/** Across the whole width, one after another. */
const strewn = (i: number, seed: number) => css({ left: `${(rnd(i + seed) * 104 - 2).toFixed(1)}%`, "--r": `${Math.round(rnd(i + seed + 9) * 360)}deg`, "--z": (0.5 + rnd(i + seed + 21) * 1.1).toFixed(2), "--o": (rnd(i + seed + 40) * 0.6).toFixed(2), "--w": `${Math.round((rnd(i + seed + 60) - 0.5) * 22)}cqw` });
const BOLTS = ["M50 -4L45 14L51 18L42 38L49 40L44 62", "M78 -4L70 16L75 21L62 40L68 43L58 66", "M20 -4L27 15L21 20L33 37L28 41L39 60", "M94 8L82 20L84 27L70 34L73 41L60 50", "M4 12L16 22L14 29L28 36L26 43L40 52", "M60 -4L63 12L57 17L62 32L54 36L55 56"];

function Layer({ l, i, emblem }: { l: ShowLayer; i: number; emblem: ReactNode }) {
  const seed = i * 37, a = l.n / 5;
  switch (l.k) {
    case "rays": return <span className="mk-rays" />;
    case "glow": return <span className="mk-glow" />;
    case "flash": return <span className="mk-flash" />;
    case "rings": return many(l.n, (k) => <i key={k} className="mk-ring" style={css({ "--o": (k / l.n * 0.6).toFixed(2) })} />);
    case "shards": return many(24 * a, (k) => <i key={k} className="mk-shard" style={away(k, 24 * a, seed)} />);
    case "confetti": return many(44 * a, (k) => <i key={k} className="mk-paper" style={css({ ...strewn(k, seed), "--c": ["var(--c)", "#fff", "color-mix(in oklab, var(--c) 55%, #000)", "color-mix(in oklab, var(--c), #fff)"][k % 4] })} />);
    case "petals": return many(22 * a, (k) => <i key={k} className="mk-petal" style={strewn(k, seed)} />);
    case "snow": return many(46 * a, (k) => <i key={k} className="mk-flake" style={strewn(k, seed)} />);
    case "embers": return many(36 * a, (k) => <i key={k} className="mk-ember" style={strewn(k, seed)} />);
    case "bubbles": return many(24 * a, (k) => <i key={k} className="mk-bubble" style={strewn(k, seed)} />);
    case "swarm": return many(12 * a, (k) => <i key={k} className="mk-swarm" style={away(k, 12 * a, seed)}>{emblem}</i>);
    case "stars": return many(40 * a, (k) => <i key={k} className="mk-star" style={css({ "--a": `${Math.round(rnd(k + seed) * 360)}deg`, "--o": (rnd(k + seed + 70) * 0.6).toFixed(2), "--z": (0.4 + rnd(k + seed + 20)).toFixed(2) })} />);
    case "beams": return many(Math.max(2, l.n), (k) => <i key={k} className="mk-beam" style={css({ left: `${((k + 0.5) / Math.max(2, l.n)) * 100}%`, "--a": `${Math.round((0.5 - (k + 0.5) / Math.max(2, l.n)) * 50)}deg`, "--b": `${k % 2 ? 16 : -16}deg` })} />);
    case "bolts": return <svg className="mk-bolts" viewBox="0 0 100 60" preserveAspectRatio="xMidYMid slice">{BOLTS.slice(0, Math.max(1, Math.round(l.n * 0.6))).map((d, k) => <path key={k} d={d} pathLength={1} style={css({ "--o": (k * 0.12).toFixed(2) })} />)}</svg>;
    case "curtain": return <><span className="mk-drape" /><span className="mk-drape" /></>;
    case "grid": return <span className="mk-floor"><i /></span>;
    case "tiles": return many(12 * 7, (k) => <i key={k} className="mk-tile" hidden={rnd(k + seed + 5) >= l.n / 10} style={css({ left: `${((k % 12) / 12) * 100}%`, top: `${(Math.floor(k / 12) / 7) * 100}%`, "--o": (rnd(k + seed) * 0.5).toFixed(2) })} />);
    case "word": return <strong className="mk-word" data-m={l.m}>{(l.word ?? "").split(" ").map((w, k, all) => { const from = all.slice(0, k).join(" ").length + (k ? 1 : 0); return <span key={k}>{[...w].map((c, j) => <b key={j} style={css({ "--o": ((from + j) / Math.max(1, (l.word ?? "").length)).toFixed(3) })}>{c}</b>)}</span>; })}</strong>;
    default: return null;
  }
}

export function MadeShow({ show, emblem, cup }: { show: TrophyShow; emblem: ReactNode; /** The trophy itself, or the trophy on its way to the plate. */ cup: ReactNode }) {
  const shakes = show.layers.filter((l) => l.k === "shake");
  return (
    <span className="mk" style={css({ "--from": show.from, "--to": show.to, "--len": `${show.len}s` })}>
      <span className="mk-room" />
      <span className="mk-quake" style={{ animation: shakes.map((l) => `mk-shake-${l.s > 6 ? "hard" : "soft"} ${l.d}s linear ${l.t}s`).join(", ") || undefined }}>
        {show.layers.map((l, i) => l.k === "shake" ? null : (
          <span key={i} className={`mk-l mk-l-${l.k}`} style={css({ "--at": `${l.t}s`, "--for": `${l.d}s`, "--d": l.d, "--c": l.color, "--s": l.s / 5 })}>
            {l.k === "cup" ? (
              <span className="mk-spot">{l.m === "halves" ? <><span className="mk-cup" data-m="left">{cup}</span><span className="mk-cup" data-m="right" aria-hidden="true">{cup}</span></> : <span className="mk-cup" data-m={l.m}>{l.m === "sway" && <i className="mk-rope" />}{cup}</span>}</span>
            ) : <Layer l={l} i={i} emblem={emblem} />}
          </span>
        ))}
      </span>
    </span>
  );
}
