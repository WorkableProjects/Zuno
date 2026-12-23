/**
 * The moving artwork of a package, laid behind the words of a wipe. Pieces are fixed (no randomness), and only
 * position, scale, rotation and opacity move.
 */
import type { CSSProperties } from "react";
import { ORNAMENT } from "./marks";
import type { Theme } from "./themes";

const v = (o: Record<string, string | number>) => o as CSSProperties;
/** Scattered but fixed placements: [left %, top %, size, turn, delay]. */
const SPOTS: Array<[number, number, number, number, number]> = [
  [3, 8, 1.3, -20, 0], [11, 58, 0.8, 35, 3], [18, 20, 1, 80, 1], [26, 70, 1.4, -50, 5], [33, 5, 0.7, 15, 2], [41, 48, 1, 120, 6], [48, 78, 0.9, -80, 3], [55, 12, 1.2, 50, 4],
  [62, 60, 0.8, -15, 7], [69, 28, 1.4, 100, 5], [76, 74, 1, -40, 8], [83, 8, 0.9, 70, 6], [89, 46, 1.2, -100, 9], [96, 72, 0.8, 20, 7],
];

export function WipeArt({ theme }: { theme: Theme }) {
  const shape = ORNAMENT[theme.id];
  return (
    <div className={`wipe-art is-${theme.wipe}`} aria-hidden="true">
      {theme.wipe === "yards" && Array.from({ length: 11 }, (_, i) => <i key={i} className="yl" style={v({ "--i": i })} />)}
      {theme.wipe === "fog" && [0, 1, 2, 3, 4, 5].map((i) => <i key={i} className="fog" style={v({ "--i": i })} />)}
      {theme.wipe === "shards" && [0, 1, 2, 3, 4].map((i) => <i key={i} className="shard" style={v({ "--i": i })} />)}
      {theme.wipe === "metal" && <><i className="brush" /><i className="sheen" /><i className="sheen is-2" /></>}
      {theme.wipe === "foil" && <>{Array.from({ length: 14 }, (_, i) => <i key={i} className="facet" style={v({ "--i": i })} />)}<i className="sheen" /></>}
      {theme.wipe === "fog" && SPOTS.filter((_, i) => i % 2 === 0).map(([x, y, k, , d], i) => <svg key={`b${i}`} className="bat" viewBox="0 0 40 20" style={v({ left: `${x}%`, top: `${y}%`, "--k": k, "--d": d })}><path d={shape} /></svg>)}
      {theme.wipe === "fireworks" && SPOTS.filter((_, i) => i % 2 === 1).map(([x, y, k, , d], i) => (
        <svg key={i} className="boom" viewBox="-20 -20 40 40" style={v({ left: `${x}%`, top: `${y}%`, "--k": k, "--d": d })}>{Array.from({ length: 14 }, (_, n) => <path key={n} d="M0 -4V-18" transform={`rotate(${(n * 360) / 14})`} stroke={["#FFFFFF", "#FF5A63", "#8FB0FF"][(n + i) % 3]} strokeWidth="1.600" strokeLinecap="round" />)}</svg>
      ))}
      {(theme.wipe === "leaves" || theme.wipe === "clover" || theme.wipe === "frost") &&
        SPOTS.map(([x, y, k, r, d], i) => (
          <svg key={i} className="bit" viewBox="0 0 40 40" style={v({ left: `${x}%`, top: `${y}%`, "--k": k, "--r": `${r}deg`, "--d": d, "--n": i % 3 })}>
            <path d={shape} />
          </svg>
        ))}
    </div>
  );
}

const CONFETTI = Array.from({ length: 64 }, (_, i) => ({
  x: (i * 61.8) % 100,
  d: ((i * 37) % 50) / 10,
  t: 3.2 + ((i * 13) % 20) / 10,
  r: (i * 97) % 360,
  w: 6 + (i % 4) * 3,
  c: i % 3,
}));
/** Confetti in the winner's colours. */
export function Confetti({ colors }: { colors: [string, string] }) {
  return (
    <div className="bc-confetti" aria-hidden="true">
      {CONFETTI.map((c, i) => (
        <i key={i} style={v({ left: `${c.x}%`, width: c.w, height: c.w * 1.7, background: c.c === 2 ? "#F4F5F1" : colors[c.c], animationDelay: `${c.d}s`, animationDuration: `${c.t}s`, "--r": `${c.r}deg` })} />
      ))}
    </div>
  );
}
