/**
 * The shaft: a full-bleed canvas backdrop (alley, rain, beam, I-X rings, scroll palette, sparks).
 * Sticky so the sky and Act tint keep climbing while the page scrolls. One draw per shared frame.
 */
import { useEffect, useRef, useState } from "react";
import { ACTS } from "../upData";
import { prefersReducedMotion, useFrame } from "../upFrame";

export type SparkFn = (clientX: number, clientY: number, count?: number) => void;

interface Props {
  /** The page assigns this to a function that throws sparks at viewport coordinates. */
  sparkRef?: { current: SparkFn | null };
  /** Act accent to cross-fade the scene toward (roadmap hover), or null. */
  hoverAccent?: string | null;
  /** The page assigns this to a function that starts the drop: the ten Act bands whoosh past (~0.8 s). */
  dropRef?: { current: (() => void) | null };
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
const MAX_PARTICLES = 400;

const hexRgb = (h: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
function mix(a: [number, number, number], b: [number, number, number], k: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
const css = (c: [number, number, number], a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const ACCENTS = ACTS.map((a) => hexRgb(a.palette.accent));

/** Tiny seeded generator so the silhouettes are the same every visit. */
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

interface Drop {
  x: number;
  y: number;
  v: number;
  len: number;
  layer: 0 | 1 | 2;
}
interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}
interface Prop {
  x: number;
  w: number;
  h: number;
  kind: "crate" | "can";
  depth: 0 | 1 | 2;
}

export function UpcycleShaft({ sparkRef, hoverAccent = null, dropRef }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0, dpr: 1 });
  const world = useRef({
    drops: [] as Drop[],
    sparks: [] as Spark[],
    props: [] as Prop[],
    px: 0,
    py: 0,
    tx: 0,
    ty: 0,
    scroll: 0,
    progress: 0,
    tint: ACCENTS[0] as [number, number, number],
    reduced: false,
    phone: false,
    hover: null as [number, number, number] | null,
    time: 0,
    drop: -1,
  });
  world.current.hover = hoverAccent ? hexRgb(hoverAccent) : null;

  const build = (w: number) => {
    const wd = world.current;
    wd.phone = w < 640;
    wd.reduced = prefersReducedMotion();
    const total = wd.phone ? 40 : 120;
    const counts: [number, number, number] = wd.reduced ? [0, 0, wd.phone ? 30 : 30] : [Math.round(total * 0.3), Math.round(total * 0.4), Math.round(total * 0.3)];
    const r = rng(7);
    const drops: Drop[] = [];
    counts.forEach((n, layer) => {
      for (let i = 0; i < n; i++) {
        drops.push({ x: r(), y: r(), v: [1.5, 0.9, 0.35][layer] * (0.8 + r() * 0.4), len: [26, 14, 2][layer], layer: layer as 0 | 1 | 2 });
      }
    });
    wd.drops = drops;
    const props: Prop[] = [];
    for (let d = 0 as 0 | 1 | 2; d <= 2; d = (d + 1) as 0 | 1 | 2) {
      const n = [9, 6, 4][d];
      for (let i = 0; i < n; i++) props.push({ x: r(), w: [18, 30, 52][d] * (0.7 + r() * 0.7), h: [16, 30, 56][d] * (0.7 + r() * 0.7), kind: r() > 0.5 ? "crate" : "can", depth: d });
      if (d === 2) break;
    }
    wd.props = props;
  };

  // Size, pointer, scroll, spark API.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const measure = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      build(w);
      setSize({ w, h, dpr: Math.min(2, window.devicePixelRatio || 1) });
    };
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(document.documentElement);
    const onMove = (e: PointerEvent) => {
      world.current.tx = e.clientX / window.innerWidth - 0.5;
      world.current.ty = e.clientY / window.innerHeight - 0.5;
    };
    const onScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      world.current.scroll = window.scrollY;
      world.current.progress = Math.min(1, window.scrollY / max);
    };
    onScroll();
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    if (dropRef) dropRef.current = () => { world.current.drop = 0; };
    if (sparkRef) {
      sparkRef.current = (cx, cy, n = 8) => {
        const c = canvas.current;
        const wd = world.current;
        if (!c) return;
        const r = c.getBoundingClientRect();
        for (let i = 0; i < n && wd.sparks.length < 80; i++) {
          const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
          const sp = 60 + Math.random() * 160;
          wd.sparks.push({ x: cx - r.left, y: cy - r.top, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5 + Math.random() * 0.4 });
        }
      };
    }
    return () => {
      ro?.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
      if (sparkRef) sparkRef.current = null;
      if (dropRef) dropRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame((dtMs) => {
    const c = canvas.current;
    if (!c || !size.w) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const wd = world.current;
    const dt = dtMs / 1000;
    const W = size.w;
    const H = size.h;
    wd.time += dt;
    const k = 1 - Math.exp(-dt * 6);
    wd.px += (wd.tx - wd.px) * k;
    wd.py += (wd.ty - wd.py) * k;
    const par = wd.reduced ? 0 : 1;
    const off = (f: number) => wd.px * W * f * par;
    ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);

    // Sky: dusk slate, tinted by scroll progress through the Act accents.
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#131824");
    sky.addColorStop(1, "#0D111A");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const f = wd.progress * (ACCENTS.length - 1);
    const i0 = Math.min(ACCENTS.length - 2, Math.floor(f));
    let tint = mix(ACCENTS[i0], ACCENTS[i0 + 1], f - i0);
    if (wd.hover) tint = mix(tint, wd.hover, 0.85);
    wd.tint = mix(wd.tint, tint, k);
    // Stays under #1A1F2C near the top of the first screen, richer as the page climbs.
    // A top-weighted band, never a flat wash; the last stretch (Act 10) fades back to void black so only gold remains.
    const voidK = Math.max(0, Math.min(1, (wd.progress - 0.85) / 0.15));
    const tintA = (0.03 + 0.09 * Math.min(1, wd.scroll / Math.max(1, H)) + (wd.hover ? 0.04 : 0)) * (1 - voidK);
    const band = ctx.createLinearGradient(0, 0, 0, H);
    band.addColorStop(0, css(wd.tint, tintA));
    band.addColorStop(0.7, css(wd.tint, tintA * 0.25));
    band.addColorStop(1, css(wd.tint, 0));
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, W, H);

    const groundY = H * 0.6 + wd.scroll;
    const lampX = W * 0.86 + off(0.05);

    // Beam rising from the lamp.
    const beam = ctx.createLinearGradient(0, groundY, 0, 0);
    beam.addColorStop(0, "rgba(232,194,90,0.34)");
    beam.addColorStop(1, "rgba(232,194,90,0.04)");
    ctx.fillStyle = beam;
    ctx.fillRect(lampX - 1, 0, 2, groundY);
    ctx.fillStyle = "rgba(232,194,90,0.035)";
    ctx.fillRect(lampX - 7, 0, 14, groundY);

    // Ten rings up the left edge, marked I-X.
    const cur = Math.min(9, Math.floor(wd.progress * 10));
    const rx = 28 + off(0.05);
    ctx.font = "600 9px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < 10; i++) {
      const y = H * 0.56 - i * (H * 0.052) + wd.scroll * 0.3;
      if (y < -20 || y > H + 20) continue;
      ctx.beginPath();
      ctx.arc(rx, y, 11, 0, Math.PI * 2);
      const on = i === cur;
      ctx.lineWidth = on ? 2 : 1;
      ctx.strokeStyle = on ? "rgba(232,194,90,0.9)" : "rgba(237,230,218,0.16)";
      if (on) {
        ctx.shadowColor = "rgba(232,194,90,0.8)";
        ctx.shadowBlur = 10;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = on ? "rgba(237,230,218,0.95)" : "rgba(237,230,218,0.3)";
      ctx.fillText(ROMAN[i], rx, y + 0.5);
    }

    // Alley ground: warm only in the lowest 40%, scrolls away as you climb.
    if (groundY < H + 4) {
      const gg = ctx.createLinearGradient(0, groundY, 0, groundY + H * 0.4);
      gg.addColorStop(0, "#3A2A1C");
      gg.addColorStop(1, "#1A130D");
      ctx.fillStyle = gg;
      ctx.fillRect(0, groundY, W, H - groundY + 4);
      // streetlamp reflection on the wet ground
      const rg = ctx.createRadialGradient(lampX, groundY + 30, 4, lampX, groundY + 30, W * 0.22);
      rg.addColorStop(0, "rgba(232,194,90,0.30)");
      rg.addColorStop(1, "rgba(232,194,90,0)");
      ctx.fillStyle = rg;
      ctx.fillRect(lampX - W * 0.25, groundY, W * 0.5, H * 0.4);
      // lamp post and head
      ctx.fillStyle = "#0D111A";
      ctx.fillRect(lampX - 3, groundY - H * 0.24, 6, H * 0.24);
      ctx.fillStyle = "#E8C25A";
      ctx.beginPath();
      ctx.arc(lampX, groundY - H * 0.24, 6, 0, Math.PI * 2);
      ctx.fill();
      // silhouettes at three depths
      const dep = [0.02, 0.05, 0.12];
      const shade = ["#241912", "#17100B", "#0D0905"];
      for (const p of wd.props) {
        const x = p.x * (W + 80) - 40 + off(dep[p.depth]);
        const y = groundY + [6, 22, 46][p.depth];
        ctx.fillStyle = css(mix(hexRgb(shade[p.depth]), wd.tint, wd.hover ? 0.25 : 0.04));
        if (p.kind === "crate") ctx.fillRect(x, y - p.h, p.w, p.h);
        else {
          ctx.fillRect(x, y - p.h, p.w * 0.6, p.h);
          ctx.fillRect(x - 1, y - p.h - 2, p.w * 0.6 + 2, 3);
        }
      }
    }


    // Riveted girders down both walls at three depths; they slide with the page at different rates.
    const gird = [{ wd: 12, a: 0.22, sp: 0.3 }, { wd: 22, a: 0.34, sp: 0.6 }, { wd: 38, a: 0.5, sp: 1 }];
    for (const g of gird) {
      const sc = wd.scroll * g.sp;
      for (const side of [0, 1]) {
        const gx = side ? W - g.wd - 2 : 2;
        ctx.fillStyle = `rgba(52,60,76,${g.a})`;
        ctx.fillRect(gx, 0, g.wd, H);
        ctx.fillStyle = `rgba(160,172,190,${g.a * 0.35})`;
        ctx.fillRect(gx + (side ? 0 : g.wd - 1.5), 0, 1.5, H);
        const step = g.wd * 4;
        const o = ((sc % step) + step) % step;
        for (let y = -step + o; y < H + step; y += step) {
          ctx.fillStyle = `rgba(20,24,34,${g.a + 0.2})`;
          ctx.fillRect(gx, y, g.wd, 3);
          for (const ry of [y + 8, y + step - 8]) {
            ctx.fillStyle = `rgba(200,208,220,${g.a * 0.6})`;
            ctx.beginPath(); ctx.arc(gx + g.wd / 2, ry, Math.max(1.2, g.wd * 0.07), 0, 6.3); ctx.fill();
          }
        }
      }
    }

    // Rain (three layers) and sparks, under the particle cap.
    let drawn = 0;
    ctx.lineCap = "round";
    for (const d of wd.drops) {
      if (drawn >= MAX_PARTICLES) break;
      if (!wd.reduced) {
        d.y += d.v * dt * 1.1;
        d.x -= d.v * dt * 0.18 * (d.layer === 2 ? 0 : 1);
        if (d.y > 1) {
          d.y = -0.05;
          d.x = Math.random();
        }
        if (d.x < -0.1) d.x += 1.2;
      }
      const x = ((d.x + 1) % 1) * W + off([0.12, 0.05, 0.02][d.layer]);
      const y = d.y * H;
      if (d.layer === 2) {
        ctx.fillStyle = "rgba(237,230,218,0.22)";
        ctx.fillRect(x, y, 1.5, 1.5);
      } else {
        ctx.strokeStyle = d.layer === 0 ? "rgba(237,230,218,0.28)" : "rgba(237,230,218,0.14)";
        ctx.lineWidth = d.layer === 0 ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - d.len * 0.18, y + d.len);
        ctx.stroke();
      }
      drawn++;
    }

    // The drop: ten Act bands whoosh past in palette streaks, ending on the Act 1 alley colour.
    if (wd.drop >= 0) {
      wd.drop = Math.min(1, wd.drop + dt / 0.8);
      const d = wd.drop;
      const e = d < 0.5 ? 4 * d * d * d : 1 - Math.pow(-2 * d + 2, 3) / 2;
      const cam = 9.6 * (1 - e);
      const bandH = H * 0.8;
      ctx.globalAlpha = Math.min(1, d / 0.12);
      for (let i = 9; i >= 0; i--) {
        const bot = H + (cam - i) * bandH;
        if (bot < 0 || bot - bandH > H) continue;
        const ac = ACCENTS[i];
        const g = ctx.createLinearGradient(0, bot - bandH, 0, bot);
        g.addColorStop(0, css(mix([13, 17, 26], ac, 0.1))); g.addColorStop(1, css(mix([13, 17, 26], ac, 0.45)));
        ctx.fillStyle = g; ctx.fillRect(0, bot - bandH, W, bandH);
        ctx.fillStyle = css(ac, 0.9); ctx.fillRect(0, bot - 3, W, 3);
        ctx.fillStyle = css(mix(ac, [13, 17, 26], 0.8)); // each band's silhouette, as blocks
        const r2 = rng(i + 40);
        for (let b = 0; b < 12; b++) { const bw = 30 + r2() * 90, bh = 20 + r2() * (i === 9 ? 10 : 110); ctx.fillRect(r2() * W, bot - bh, bw, bh); }
      }
      const speed = Math.sin(Math.PI * d) * H * 0.5 + 20;
      const sr = rng(99);
      for (let n = 0; n < 60; n++) {
        const x = sr() * W, y = ((sr() * H * 1.5 - d * H * 9) % (H * 1.5) + H * 1.5) % (H * 1.5) - H * 0.25;
        const ac = ACCENTS[Math.floor(((y / H) * 10 + 10) % 10)];
        ctx.strokeStyle = css(mix(ac, [255, 255, 255], 0.4), 0.55);
        ctx.lineWidth = 1 + sr() * 1.5;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + speed * (0.4 + sr())); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    const sp = wd.sparks;
    for (let i = sp.length - 1; i >= 0; i--) {
      const s = sp[i];
      s.life -= dt;
      if (s.life <= 0) {
        sp.splice(i, 1);
        continue;
      }
      s.vy += 380 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (drawn < MAX_PARTICLES) {
        ctx.fillStyle = `rgba(255,214,120,${Math.min(1, s.life * 2)})`;
        ctx.fillRect(s.x, s.y, 2.5, 2.5);
        drawn++;
      }
    }
  });

  return (
    <div ref={wrap} className="up-shaft" aria-hidden="true">
      <canvas ref={canvas} className="up-shaft-canvas" width={Math.round(size.w * size.dpr)} height={Math.round(size.h * size.dpr)} style={{ width: size.w || "100%", height: size.h || "100vh" }} />
    </div>
  );
}
