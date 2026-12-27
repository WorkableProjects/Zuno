import type { CSSProperties, ReactNode } from "react";

/**
 * The secret trophy's own show, before its cup flies to the plate (TrophyNotice.tsx, secretShow.css). Two slabs of obsidian shut
 * the screen, lava cracks run through them, and a cup is laid block by block out of the dark. A held breath, and it all bursts:
 * the real cup stands there, with a ring of blocks turning round it and embers going up. Only transforms and opacity move.
 */
const CUP = ["..#########..", "#############", "#.#########.#", "#.#########.#", "#############", "..#########..", "...#######...", "....#####....", ".....###.....", ".....###.....", "....#####....", "...#######..."];
const SHADES = ["#4d4549", "#3b3336", "#5f5559", "#443b3f"];
/** From the foot up, so it grows. */
const BLOCKS = CUP.flatMap((row, y) => [...row].flatMap((c, x) => (c === "#" ? [{ x, y }] : []))).sort((a, b) => b.y - a.y || ((a.x * 7) % 5) - ((b.x * 7) % 5));
/** Repeatable, so that every showing is the same. */
const rnd = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const css = (o: Record<string, string | number>) => o as CSSProperties;
const CRACKS = ["M500 300L455 262L470 205L402 160L418 92L340 40L322 -20", "M500 300L560 268L548 214L628 176L640 98L724 62L748 -20", "M500 300L436 322L384 300L310 352L214 330L120 392L-20 372", "M500 300L572 316L616 292L700 344L792 318L884 384L1020 350", "M500 300L478 366L420 402L436 470L352 520L330 620", "M500 300L534 372L590 398L578 466L668 512L690 620"];
const BOLTS = ["M500 -20L470 90L520 110L462 230L506 246L488 300", "M1020 120L900 170L912 214L760 214L772 262L560 292", "M-20 470L110 420L104 380L250 396L246 346L440 312"];
const RUNES = "ᔑʖᓵ↸ᒷ⎓⊣⍑╎⋮ꖌꖎᒲリフᑑ∷ᓭℸ⚍⍊∴";

export function SecretShow({ children }: { /** The cup, on its way to the plate. */ children: ReactNode }) {
  return (
    <>
      <span className="ts-slab" /><span className="ts-slab" />
      <span className="ts-quake">
        <svg className="ts-lines" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice">
          {CRACKS.map((d, i) => <g key={i} className="ts-crack" style={css({ "--i": i })}><path d={d} pathLength={1} /><path d={d} pathLength={1} /></g>)}
          {BOLTS.map((d, i) => <path key={d} className="ts-bolt" d={d} style={css({ "--i": i })} />)}
        </svg>
        <span className="ts-grid">
          {BLOCKS.map(({ x, y }, i) => {
            const a = rnd(i) * Math.PI * 2, far = 60 + rnd(i + 50) * 50;
            return <i key={i} style={css({ left: `${(x / 13) * 100}%`, top: `${(y / 13) * 100}%`, "--c": SHADES[(x * 3 + y * 5) % 4], "--x": `${Math.round(Math.cos(a) * far)}vmax`, "--y": `${Math.round(Math.sin(a) * far)}vmax`, "--r": `${Math.round(rnd(i + 90) * 900 - 450)}deg`, "--d": `${(0.5 + (i / BLOCKS.length) ** 0.8 * 1.15).toFixed(2)}s`, "--bx": `${Math.round((x - 6) * 7 + (rnd(i + 7) - 0.5) * 30)}vmin`, "--by": `${Math.round((y - 6) * 7 - 10 + (rnd(i + 8) - 0.5) * 30)}vmin` })} />;
          })}
        </span>
        <span className="ts-core" />
        <span className="ts-orbit">{Array.from({ length: 22 }, (_, i) => <i key={i} style={css({ "--a": `${(i / 22) * 360}deg`, "--s": 0.6 + rnd(i) * 0.9, "--c": i % 4 ? SHADES[i % 4] : "#ff7a3c" })} />)}</span>
        <span className="ts-orbit is-low">{Array.from({ length: 16 }, (_, i) => <i key={i} style={css({ "--a": `${(i / 16) * 360}deg`, "--s": 0.4 + rnd(i + 30) * 0.6, "--c": i % 3 ? SHADES[i % 4] : "#ffb066" })} />)}</span>
        {children}
        <span className="ts-embers">{Array.from({ length: 40 }, (_, i) => <i key={i} style={css({ left: `${Math.round(rnd(i + 200) * 100)}%`, "--w": `${Math.round((rnd(i + 240) - 0.5) * 24)}vw`, "--d": `${(rnd(i + 280) * 1.7).toFixed(2)}s`, "--s": (0.5 + rnd(i + 320) * 1.5).toFixed(2) })} />)}</span>
        <strong className="ts-word">{[..."SECRET"].map((c, i) => <b key={i} style={css({ "--i": i })}><span>{Array.from({ length: 9 }, (_, k) => <em key={k}>{RUNES[Math.floor(rnd(i * 9 + k + 400) * RUNES.length)]}</em>)}<em>{c}</em></span></b>)}</strong>
      </span>
    </>
  );
}
