/**
 * The play screen's backdrop canvas (PLAN.md §10.1). Driven by two values: the current Act and actionHeat
 * (0..1, rises on actions, decays over ~2 s). Runs on the page's single frame loop (upFrame).
 * Acts 1–2: rain and a flickering streetlamp; 3–5: embers and haze; 6–7: data columns; 8–10: stars and rings.
 * Particle caps follow the §10.1 table (desktop / phone / Low Motion).
 */
import { useEffect, useRef } from "react";
import { ACTS } from "./upData";
import { prefersReducedMotion, useFrame } from "./upFrame";

interface P { x: number; y: number; v: number; s: number; layer: number }

const CAPS = {
  rain: [120, 40, 30],
  embers: [60, 20, 0],
  columns: [12, 6, 4],
  stars: [40, 16, 8],
} as const;

function tier(act: number): keyof typeof CAPS {
  return act <= 2 ? "rain" : act <= 5 ? "embers" : act <= 7 ? "columns" : "stars";
}

export function UpcycleScene({ act, heat, tint }: { act: number; heat: { current: number }; tint?: string }) {
  const tintRgb = tint ? [1, 3, 5].map((i) => parseInt(tint.slice(i, i + 2), 16)).join(",") : null;
  const ref = useRef<HTMLCanvasElement>(null);
  const parts = useRef<P[]>([]);
  const size = useRef({ w: 0, h: 0, dpr: 1, phone: false });
  const kind = useRef<keyof typeof CAPS>(tier(act));
  const reduce = useRef(false);

  useEffect(() => {
    reduce.current = prefersReducedMotion();
    const c = ref.current;
    if (!c) return;
    const fit = () => {
      const r = c.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.max(1, Math.round(r.width * dpr));
      c.height = Math.max(1, Math.round(r.height * dpr));
      size.current = { w: r.width, h: r.height, dpr, phone: r.width < 640 };
      parts.current = [];
    };
    fit();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    ro?.observe(c);
    return () => ro?.disconnect();
  }, []);

  useEffect(() => {
    kind.current = tier(act);
    parts.current = [];
  }, [act]);

  useFrame((dt, now) => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const { w, h, dpr, phone } = size.current;
    const k = kind.current;
    const cap = CAPS[k][reduce.current ? 2 : phone ? 1 : 0];
    const pal = ACTS[act - 1].palette;
    const hot = heat.current;
    heat.current = Math.max(0, hot - dt / 2000);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Ground: a dusk slate sky over the Act's tint.
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#0D111A");
    g.addColorStop(0.62, "#131824");
    g.addColorStop(1, mix(pal.accent, "#1A130D", 0.82));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    if (k === "rain") {
      // Streetlamp pool, flickering slightly.
      const flick = reduce.current ? 1 : 0.9 + 0.1 * Math.sin(now / 170) * Math.sin(now / 53);
      const lamp = ctx.createRadialGradient(w * 0.82, h * 0.95, 0, w * 0.82, h * 0.95, h * 0.7);
      lamp.addColorStop(0, `rgba(232,180,110,${(0.16 + 0.1 * hot) * flick})`);
      lamp.addColorStop(1, "rgba(232,180,110,0)");
      ctx.fillStyle = lamp;
      ctx.fillRect(0, 0, w, h);
    }
    if (k === "columns" && hot > 0.2) {
      // Gold ticker ribbons surge up on combos and buyouts (Acts 6–7).
      for (let r = 0; r < 3; r++) {
        const y = h - ((now / (6 + r) + r * 211) % (h + 40));
        ctx.fillStyle = `rgba(232,194,90,${0.05 + 0.12 * hot})`;
        ctx.fillRect(0, y, w, 2);
      }
    }
    if (k === "stars") {
      // Orbital rings (Acts 8–10); Act 10 adds a slow prism shimmer and a lensing ring on high action heat.
      const cx = w * 0.72;
      const cy = h * 0.32;
      ctx.lineWidth = 1;
      for (let r = 0; r < 3; r++) {
        ctx.strokeStyle = `rgba(217,75,224,${0.06 + 0.03 * r})`;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 120 + r * 70, 30 + r * 18, -0.25, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (act === 10) {
        const prism = ctx.createLinearGradient(0, 0, w, h);
        const t = reduce.current ? 0 : (now / 9000) % 1;
        prism.addColorStop(0, `hsla(${(t * 360) | 0},70%,60%,0.04)`);
        prism.addColorStop(1, `hsla(${((t * 360 + 140) | 0) % 360},70%,60%,0.04)`);
        ctx.fillStyle = prism;
        ctx.fillRect(0, 0, w, h);
        if (!reduce.current && hot > 0.5) {
          ctx.strokeStyle = `rgba(232,194,90,${0.3 * hot})`;
          ctx.beginPath();
          ctx.arc(cx, cy, 60 + (1 - hot) * 300, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    while (parts.current.length < cap) parts.current.push(spawn(k, w, h, reduce.current, true));
    if (parts.current.length > cap) parts.current.length = cap;
    const speed = (reduce.current ? 0.5 : 1) * (1 + hot);
    for (let i = 0; i < parts.current.length; i++) {
      const p = parts.current[i];
      const step = p.v * speed * (dt / 16);
      if (k === "rain") {
        p.y += step;
        p.x -= step * 0.25;
        ctx.strokeStyle = `rgba(${tintRgb ?? "190,205,225"},${0.08 + p.layer * 0.06})`;
        ctx.lineWidth = p.layer === 2 ? 1.2 : 0.8;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.s * 0.25, p.y - p.s);
        ctx.stroke();
        if (p.y > h + 10) parts.current[i] = spawn(k, w, h, reduce.current, false);
      } else if (k === "embers") {
        p.y -= step;
        p.x += Math.sin((now + i * 300) / 600) * 0.3;
        ctx.fillStyle = `rgba(${tintRgb ?? "240,150,70"},${0.3 + 0.4 * (p.y / h)})`;
        ctx.fillRect(p.x, p.y, p.s, p.s);
        if (p.y < -10) parts.current[i] = spawn(k, w, h, reduce.current, false);
      } else if (k === "columns") {
        p.y += step;
        ctx.fillStyle = `rgba(${tintRgb ?? "140,150,255"},0.10)`;
        ctx.fillRect(p.x, p.y, 2, p.s);
        if (p.y > h) parts.current[i] = spawn(k, w, h, reduce.current, false);
      } else {
        ctx.fillStyle = `rgba(${tintRgb ?? "240,235,255"},${0.25 + 0.35 * Math.abs(Math.sin((now + i * 999) / 1400))})`;
        ctx.fillRect(p.x, p.y, p.s, p.s);
      }
    }
  });

  return <canvas ref={ref} className="up-scene" aria-hidden="true" />;
}

function spawn(k: keyof typeof CAPS, w: number, h: number, reduced: boolean, anywhere: boolean): P {
  const layer = reduced ? 0 : Math.floor(Math.random() * 3);
  const y = anywhere ? Math.random() * h : -20;
  if (k === "rain") return { x: Math.random() * (w + 60), y, v: 6 + layer * 5, s: 8 + layer * 8, layer };
  if (k === "embers") return { x: Math.random() * w, y: anywhere ? Math.random() * h : h + 5, v: 0.4 + Math.random() * 0.8, s: 1 + Math.random() * 2, layer };
  if (k === "columns") return { x: Math.random() * w, y: anywhere ? Math.random() * h : -80, v: 1 + Math.random() * 2, s: 30 + Math.random() * 80, layer };
  return { x: Math.random() * w, y: Math.random() * h, v: 0, s: 1 + Math.random() * 1.5, layer };
}

function mix(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a);
  const y = p(b);
  return `rgb(${x.map((v, i) => Math.round(v * (1 - t) + y[i] * t)).join(",")})`;
}
