/**
 * The UPCYCLE hero logo: one inline SVG, seven salvage letters, each on its own damped springs.
 * Animation runs through the shared useFrame loop and pauses while off-screen.
 */
import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion, useFrame } from "../upFrame";
import { playSfx } from "../../../lib/sfx";

const INK = "#0D111A";
const W = 860;
const H = 250;
const BASE = 150; // letter centre y
const CX = [72, 192, 312, 432, 552, 672, 788];
const LETTERS = ["U", "P", "C", "Y", "C", "L", "E"] as const;
const SEEN_KEY = "zuno.upcycle.introSeen";
const FALL_ORDER = [0.35, 0.0, 0.8, 0.2, 0.55, 0.1, 0.65]; // seconds, out of order
const SCATTER = [-46, 34, -30, 52, -40, 28, -52];
const PHASE = [0, 1.1, 2.3, 0.7, 3.1, 1.9, 4.4];

class Spring {
  p: number;
  v = 0;
  t: number;
  constructor(p: number, public k = 120, public c = 9) {
    this.p = p;
    this.t = p;
  }
  step(dt: number) {
    let left = dt;
    while (left > 0) {
      const h = Math.min(left, 1 / 120);
      this.v += (this.k * (this.t - this.p) - this.c * this.v) * h;
      this.p += this.v * h;
      left -= h;
    }
  }
  snap(p = this.t) {
    this.p = p;
    this.t = p;
    this.v = 0;
  }
}

interface LState {
  x: Spring;
  y: Spring;
  r: Spring;
  sx: Spring;
  sy: Spring;
  locked: boolean;
  x0: number;
}

const makeState = (i: number): LState => ({
  x: new Spring(0, 90, 11),
  y: new Spring(0, 70, 7),
  r: new Spring(0, 80, 8),
  sx: new Spring(1, 260, 12),
  sy: new Spring(1, 260, 12),
  locked: true,
  x0: SCATTER[i],
});

/** Centre-line paths (local coords) for the travelling glint. */
const GLINT = [
  "M-34,-70 V20 a34,34 0 0 0 68,0 V-70",
  "M-25,60 V-60 H5 a28,28 0 0 1 0,56 H-25",
  "M40,-40 A52,52 0 1 0 40,40",
  "M-40,-70 L0,-5 L40,-70 M0,-5 V60",
  "M38,-44 A50,50 0 1 0 38,44",
  "M-26,-66 V56 H44",
  "M30,-62 H-28 V0 H22 M-28,0 V60 H30",
];

function Letter({ i }: { i: number }) {
  const ink = { stroke: INK, strokeWidth: 2, strokeLinejoin: "round" as const };
  switch (i) {
    case 0:
      return (
        <>
          <path d={GLINT[0]} fill="none" stroke={INK} strokeWidth={28} strokeLinecap="round" />
          <path d={GLINT[0]} fill="none" stroke="#C8773A" strokeWidth={24} strokeLinecap="round" />
          <path d="M-28,-66 V20 a28,28 0 0 0 20,26" fill="none" stroke="#E8A36A" strokeWidth={5} strokeLinecap="round" opacity={0.7} />
          <rect x={-46} y={-30} width={24} height={8} rx={3} fill="#9A5A2A" {...ink} />
        </>
      );
    case 1:
      return (
        <>
          <rect x={-34} y={-66} width={24} height={132} rx={4} fill="#C0392B" {...ink} />
          <g data-part="lid">
            <circle cx={8} cy={-32} r={36} fill="#9AA0AC" {...ink} />
            <circle cx={8} cy={-32} r={26} fill="#C0392B" {...ink} />
            <path d="M-8,-32 a16,16 0 0 1 32,0" fill="none" stroke="#EDE6DA" strokeWidth={3} strokeLinecap="round" />
            <circle cx={8} cy={-32} r={5} fill="#9AA0AC" {...ink} />
          </g>
        </>
      );
    case 2:
    case 4:
      return i === 2 ? (
        <>
          <path d={GLINT[2]} fill="none" stroke={INK} strokeWidth={30} />
          <path d={GLINT[2]} fill="none" stroke="#6F7A88" strokeWidth={26} />
          <g data-part="teeth">
            <circle r={66} fill="none" stroke={INK} strokeWidth={14} strokeDasharray="14 22" />
            <circle r={66} fill="none" stroke="#8C97A6" strokeWidth={10} strokeDasharray="14 22" />
          </g>
          <circle r={7} cx={-30} cy={0} fill="#E8C25A" {...ink} />
        </>
      ) : (
        <g data-part="can">
          <path d={GLINT[4]} fill="none" stroke={INK} strokeWidth={36} />
          <path d={GLINT[4]} fill="none" stroke="#C9CED6" strokeWidth={32} />
          <path d={GLINT[4]} fill="none" stroke="#6F7A88" strokeWidth={32} strokeDasharray="3 28" />
          <path d="M-8,-48 l14,10 l-12,12 l14,10" fill="none" stroke="#5B6670" strokeWidth={3} strokeLinecap="round" />
        </g>
      );
    case 3:
      return (
        <>
          <path d={GLINT[3]} fill="none" stroke={INK} strokeWidth={26} strokeLinecap="round" strokeLinejoin="round" />
          <path d={GLINT[3]} fill="none" stroke="#7E8896" strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" />
          <rect x={-52} y={-82} width={24} height={20} rx={4} fill="#C0392B" {...ink} />
          <rect x={28} y={-82} width={24} height={20} rx={4} fill="#3B6FB6" {...ink} />
          <circle cy={-4} r={9} fill="#E8C25A" {...ink} />
        </>
      );
    case 5:
      return (
        <>
          <path d="M-36,-68 H-6 V32 H46 V64 H-36 Z" fill="#D2691E" {...ink} />
          <path d="M-30,-60 H-12 M-30,-30 H-12 M-30,0 H-12" stroke="#8A4510" strokeWidth={3} />
          {[-20, 6, 32].map((x) => (
            <circle key={x} cx={x} cy={48} r={4} fill="#EDE6DA" {...ink} />
          ))}
        </>
      );
    default:
      return (
        <g data-part="coins">
          {[-58, -2, 54].map((y) => (
            <g key={y}>
              <rect x={-34} y={y} width={72} height={14} rx={7} fill="#E8C25A" {...ink} />
              <rect x={-34} y={y + 14} width={72} height={14} rx={7} fill="#C99A3B" {...ink} />
            </g>
          ))}
          <rect x={-40} y={-62} width={22} height={128} rx={8} fill="#E8C25A" {...ink} />
          <path d="M-34,-40 H-24 M-34,-10 H-24 M-34,20 H-24 M-34,48 H-24" stroke="#9A7420" strokeWidth={3} />
        </g>
      );
  }
}

interface Props {
  /** Forces the final locked frame (used for reduced motion and tests). */
  still?: boolean;
  /** Called with viewport coordinates when something should throw sparks. */
  onSpark?: (clientX: number, clientY: number, count?: number) => void;
}

export function UpcycleLogo({ still = false, onSpark }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [visible, setVisible] = useState(true);
  const g = useRef<(SVGGElement | null)[]>([]);
  const glint = useRef<(SVGPathElement | null)[]>([]);
  const arrow = useRef<SVGPathElement>(null);
  const arrowHead = useRef<SVGPathElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const penny = useRef<SVGGElement>(null);
  const st = useRef<LState[]>(LETTERS.map((_, i) => makeState(i)));
  const sim = useRef({
    t: 0,
    playing: false,
    reduced: still,
    cursor: { x: 0, y: 0, in: false },
    freeze: 0,
    pennyY: new Spring(0, 60, 7),
    pennyFlip: 0,
    pennyLanded: false,
    snapped: false,
    lid: 0,
    onSpark,
  });
  sim.current.onSpark = onSpark;

  const finalFrame = () => {
    const s = sim.current;
    s.t = 99;
    s.playing = false;
    s.pennyLanded = true;
    s.pennyFlip = 1;
    s.pennyY.snap(0);
    for (const l of st.current) {
      l.x.snap(0);
      l.y.snap(0);
      l.r.snap(0);
      l.sx.snap(1);
      l.sy.snap(1);
    }
  };

  const startIntro = () => {
    const s = sim.current;
    s.t = 0;
    s.playing = true;
    s.snapped = false;
    s.pennyLanded = false;
    s.pennyFlip = 0;
    s.lid = 0;
    s.pennyY.snap(-260);
    s.pennyY.t = -260;
    st.current.forEach((l, i) => {
      l.x.snap(l.x0);
      l.y.snap(-420);
      l.y.t = -420;
      l.r.snap(((i % 2) * 2 - 1) * 0.5);
      l.r.t = ((i % 2) * 2 - 1) * 0.2;
      l.sx.snap(1);
      l.sy.snap(1);
      l.locked = false;
    });
  };

  // Decide intro vs final frame after mount.
  useEffect(() => {
    const reduced = still || prefersReducedMotion();
    sim.current.reduced = reduced;
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN_KEY) === "1";
    } catch {
      /* private mode */
    }
    if (reduced || seen) finalFrame();
    else {
      startIntro();
      try {
        sessionStorage.setItem(SEEN_KEY, "1");
      } catch {
        /* ignore */
      }
    }
    apply(0);
    const skip = (e: Event) => {
      if (e.defaultPrevented || !sim.current.playing) return;
      finalFrame();
    };
    window.addEventListener("keydown", skip);
    window.addEventListener("pointerdown", skip);
    const el = svgRef.current;
    let io: IntersectionObserver | undefined;
    if (el && typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver((e) => setVisible(e[e.length - 1].isIntersecting));
      io.observe(el);
    }
    const move = (e: PointerEvent) => {
      const r = svgRef.current?.getBoundingClientRect();
      if (!r) return;
      sim.current.cursor = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H, in: true };
    };
    const leave = () => (sim.current.cursor.in = false);
    window.addEventListener("pointermove", move);
    document.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("keydown", skip);
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
      io?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still]);

  const spark = (lx: number, ly: number, n = 8) => {
    const r = svgRef.current?.getBoundingClientRect();
    if (!r) return;
    sim.current.onSpark?.(r.left + (lx / W) * r.width, r.top + (ly / H) * r.height, n);
  };

  const apply = (dt: number) => {
    const s = sim.current;
    const t = s.t;
    const idle = t >= 9 || !s.playing;
    const reduced = s.reduced;
    const L = st.current;

    // Timeline triggers.
    if (s.playing) {
      L.forEach((l, i) => {
        if (t >= FALL_ORDER[i] && l.y.t === -420) l.y.t = 0;
        if (t >= FALL_ORDER[i] && l.r.t !== 0 && t < 2.5) l.r.t = 0;
      });
      if (t >= 2.5 && !s.snapped) {
        s.snapped = true;
        L.forEach((l) => (l.x.t = 0));
        spark(CX[3], BASE - 40, 14);
      }
      if (t >= 4.2 && t < 5.4) s.lid = Math.min(1, (t - 4.2) / 1.0);
      if (t >= 4.6 && t < 5.1 && s.pennyY.t === -260) {
        s.pennyY.t = 0;
      }
      if (t >= 5.1) s.pennyFlip = Math.min(1, s.pennyFlip + dt * 2);
      if (t < 5.1 && t >= 4.6) s.pennyFlip = (t - 4.6) / 0.5;
      if (t >= 5.1 && !s.pennyLanded) {
        s.pennyLanded = true;
        spark(CX[0], BASE - 20, 6);
        playSfxSafe("select");
      }
      if (t >= 9) s.playing = false;
    }

    // Cursor lean / hover pull.
    const cur = s.cursor;
    for (let i = 0; i < 7; i++) {
      const l = L[i];
      if (!l.locked && s.snapped) {
        const lx = Math.abs(l.x.p) < 1.5 && Math.abs(l.y.p) < 1.5;
        if (lx) {
          l.locked = true;
          l.sx.p = 1.14;
          l.sy.p = 0.86;
        }
      }
      if (idle && !reduced) {
        const dx = cur.in ? cur.x - CX[i] : 0;
        const dy = cur.in ? cur.y - BASE : 0;
        const d = Math.hypot(dx, dy);
        const pull = cur.in ? Math.max(0, 1 - d / 260) : 0;
        l.x.t = Math.max(-6, Math.min(6, (dx / 80) * pull * 6));
        const lean = Math.max(-6, Math.min(6, (dy / 80) * pull * 6));
        l.y.t = lean;
      }
      l.x.step(dt);
      l.y.step(dt);
      l.r.step(dt);
      l.sx.step(dt);
      l.sy.step(dt);
    }
    s.pennyY.step(dt);

    L.forEach((l, i) => {
      const el = g.current[i];
      if (!el) return;
      let sx = l.sx.p;
      let sy = l.sy.p;
      let ey = 0;
      // Curved slide into the slot while snapping.
      if (s.playing && s.snapped && t < 4.2) {
        const prog = 1 - Math.min(1, Math.abs(l.x.p) / Math.abs(l.x0 || 1));
        ey = -Math.sin(prog * Math.PI) * 34;
      }
      if (idle && !reduced) {
        const b = Math.sin(t * 1.3 + PHASE[i] + (s.playing ? 0 : performance.now() / 1000 * 1.3)) * 0.015;
        sx *= 1 + b;
        sy *= 1 - b;
      }
      if (i === 6 && (idle || t > 3.5) && !reduced) ey += Math.sin((s.playing ? t : performance.now() / 1000) * 2) * 3;
      const opacity = !s.playing || t >= FALL_ORDER[i] ? 1 : 0;
      el.setAttribute("opacity", String(opacity));
      el.setAttribute(
        "transform",
        `translate(${(CX[i] + l.x.p).toFixed(2)} ${(BASE + l.y.p + ey).toFixed(2)}) rotate(${((l.r.p * 180) / Math.PI).toFixed(2)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)})`,
      );
    });

    // Machines.
    const now = performance.now() / 1000;
    const cog = g.current[2]?.querySelector('[data-part="teeth"]');
    const can = g.current[4]?.querySelector('[data-part="can"]');
    const lid = g.current[1]?.querySelector('[data-part="lid"]');
    const coins = g.current[6]?.querySelector('[data-part="coins"]');
    if (!reduced) {
      const running = s.playing ? t > 4 : true;
      const cogAng = s.playing ? (t - 4) * 40 : now * 14;
      if (cog && running) cog.setAttribute("transform", `rotate(${cogAng.toFixed(1)})`);
      const sq = s.playing ? (t > 4 && t < 6 ? Math.abs(Math.sin((t - 4) * 2.6)) : 0) : 0;
      if (can) can.setAttribute("transform", `translate(0 ${(sq * 14).toFixed(1)}) scale(1 ${(1 - sq * 0.2).toFixed(3)})`);
      if (lid) lid.setAttribute("transform", `rotate(${(s.lid * 360).toFixed(1)} 8 -32)`);
      if (coins) coins.setAttribute("transform", `scale(1 ${(1 + Math.sin((s.playing ? t : now) * 2) * 0.03).toFixed(3)})`);
    }

    // Pulse ring from the Y.
    const rg = ring.current;
    if (rg) {
      const k = s.playing && t >= 2.5 && t < 3.6 ? (t - 2.5) / 1.1 : -1;
      rg.setAttribute("opacity", k < 0 ? "0" : String(0.7 * (1 - k)));
      rg.setAttribute("r", String(20 + (k < 0 ? 0 : k) * 420));
    }

    // Chasing arrow (6-9s).
    const ar = arrow.current;
    if (ar) {
      const showing = s.playing && t >= 6 && t < 9 && !reduced;
      ar.setAttribute("opacity", showing ? "1" : "0");
      arrowHead.current?.setAttribute("opacity", showing ? "1" : "0");
      if (showing) {
        const k = (t - 6) / 3;
        ar.setAttribute("stroke-dashoffset", String(-k * 100));
        try {
          const len = ar.getTotalLength();
          const p0 = ar.getPointAtLength((k * len) % len);
          const p1 = ar.getPointAtLength((k * len + 3) % len);
          const ang = (Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180) / Math.PI;
          arrowHead.current?.setAttribute("transform", `translate(${p0.x} ${p0.y}) rotate(${ang})`);
        } catch {
          /* jsdom-less safety */
        }
        if (Math.random() < dt * 6) spark(CX[Math.floor(k * 7) % 7], BASE + 30, 2);
      }
    }

    // Glint travelling along each outline.
    glint.current.forEach((p, i) => {
      if (!p) return;
      const on = !reduced && (!s.playing || t > 4);
      p.setAttribute("opacity", on ? "0.85" : "0");
      if (on) p.setAttribute("stroke-dashoffset", String(-((now * 0.22 + i * 0.17) % 1) * 100));
    });

    // Penny.
    const pn = penny.current;
    if (pn) {
      const flip = Math.cos(s.pennyFlip * Math.PI * 6);
      const py = s.pennyY.p;
      const vis = !s.playing || t >= 4.6;
      pn.setAttribute("opacity", vis ? "1" : "0");
      pn.setAttribute("transform", `translate(${CX[0]} ${BASE - 38 + py}) scale(${(s.pennyFlip >= 1 ? 1 : flip).toFixed(3)} 1)`);
    }
  };

  useFrame(
    (dtMs, nowMs) => {
      const s = sim.current;
      if (nowMs < s.freeze) return;
      const dt = dtMs / 1000;
      if (s.playing) s.t += dt;
      if (sim.current.reduced) return;
      apply(dt);
    },
    visible && !still,
  );

  const popLetter = (i: number) => {
    const s = sim.current;
    if (s.reduced) return;
    const l = st.current[i];
    l.y.v = -700;
    l.r.v = (i % 2 ? -1 : 1) * 14;
    l.sy.p = 1.2;
    s.freeze = performance.now() + 60;
    spark(CX[i], BASE - 20, 8);
    playSfxSafe("tick");
  };

  const onPenny = (e: React.PointerEvent | React.MouseEvent) => {
    e.stopPropagation();
    playSfxSafe("select");
    spark(CX[0], BASE - 38, 10);
  };

  return (
    <svg
      ref={svgRef}
      className="up-logo"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="UPCYCLE"
      tabIndex={0}
      focusable="true"
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          if (!sim.current.reduced) startIntro();
        }
      }}
    >
      <defs>
        <filter id="up-logo-shadow" x="-10%" y="-10%" width="120%" height="130%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#000" floodOpacity="0.5" />
        </filter>
      </defs>
      <circle ref={ring} cx={CX[3]} cy={BASE - 10} r={20} fill="none" stroke="#E8C25A" strokeWidth={3} opacity={0} />
      <g filter="url(#up-logo-shadow)">
        {LETTERS.map((ch, i) => (
          <g
            key={i}
            data-letter={ch}
            data-slot={i}
            ref={(el) => {
              g.current[i] = el;
            }}
            transform={`translate(${CX[i]} ${BASE})`}
            onClick={() => popLetter(i)}
            style={{ cursor: "pointer" }}
          >
            <Letter i={i} />
            <path
              ref={(el) => {
                glint.current[i] = el;
              }}
              d={GLINT[i]}
              pathLength={100}
              fill="none"
              stroke="#FFF8E6"
              strokeWidth={3}
              strokeLinecap="round"
              strokeDasharray="4 96"
              opacity={0}
              pointerEvents="none"
            />
          </g>
        ))}
      </g>
      <g ref={penny} data-part="penny" transform={`translate(${CX[0]} ${BASE - 38})`} onClick={onPenny} style={{ cursor: "pointer" }}>
        <circle r={13} fill="#C8773A" stroke={INK} strokeWidth={2} />
        <circle r={8} fill="none" stroke="#E8A36A" strokeWidth={2} strokeDasharray="14 6" />
        <path d="M-13,-2 l5,-3" stroke={INK} strokeWidth={2} />
      </g>
      <path
        ref={arrow}
        d="M20,200 H840 Q858,200 858,182 V60 Q858,22 826,22 H34 Q4,22 4,54 V176 Q4,200 20,200 Z"
        pathLength={100}
        fill="none"
        stroke="#E8C25A"
        strokeWidth={3}
        strokeLinecap="round"
        strokeDasharray="10 90"
        opacity={0}
        pointerEvents="none"
      />
      <path ref={arrowHead} d="M0,-7 L12,0 L0,7 Z" fill="#E8C25A" stroke={INK} strokeWidth={1.5} opacity={0} pointerEvents="none" />
    </svg>
  );
}

function playSfxSafe(n: "select" | "tick" | "equip") {
  try {
    playSfx(n);
  } catch {
    /* sound is optional */
  }
}

export { playSfxSafe };
