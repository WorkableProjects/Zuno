import { useEffect, useRef } from "react";
import { isRadioPlaying, RADIO, radioClock, radioSong, radioWay, seekRadio, subscribeMuted, toggleRadio } from "../../lib/audio";
import { isReducedMotion } from "../../lib/reducedMotion";
import { playSfx } from "../../lib/sfx";
import { bandsAt, loadBands, lookOf, type Bands } from "./songLook";
import "./record.css";

/**
 * The radio's record player. It follows the song that is on: the bass pushes the record, the voice runs along the ring, the high
 * notes make the grooves sparkle, and the beat sends notes up. All of it is one canvas that covers the card it stands on.
 *
 * Pressing the record plays or pauses. Turning it scratches; dragging the ring around it goes to that place in the song.
 */
const TAU = Math.PI * 2;
/** Radians a second at full speed, and how many seconds of the song one turn by hand is. */
const SPEED = TAU / 3.6, TURN_SECS = 6;
/** One record out and the next one in. */
const SWAP_MS = 620;
/** The arm: at rest, on the first groove, and on the last. In radians, from straight down. */
const REST = -0.36, FIRST = 0.13, LAST = 0.46;

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const easeOut = (k: number) => 1 - (1 - k) ** 3;
const back = (k: number) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
const reduced = () => isReducedMotion() || document.documentElement.dataset.motion === "off";
const slowPc = () => document.documentElement.dataset.motionAuto === "still";

/** The record itself, drawn once for a song and a size: the disc without the light on it, because the light stays where it is. */
function press(file: string, r: number): HTMLCanvasElement {
  const c = document.createElement("canvas"), size = Math.max(2, Math.ceil(r * 2)), song = RADIO.find((s) => s.file === file), [a, b] = lookOf(file);
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) return c;
  g.translate(size / 2, size / 2);
  g.fillStyle = "#0d0e13";
  g.beginPath(); g.arc(0, 0, r - 0.5, 0, TAU); g.fill();
  // Grooves, with the quiet gaps between them.
  for (let q = 0.96; q > 0.44; q -= 0.017) {
    g.strokeStyle = `rgb(255 255 255 / ${Math.abs((q * 37) % 1 - 0.5) < 0.07 ? 0.02 : 0.05 + ((q * 91) % 1) * 0.05})`;
    g.lineWidth = Math.max(0.5, r * 0.006);
    g.beginPath(); g.arc(0, 0, r * q, 0, TAU); g.stroke();
  }
  const lr = r * 0.41, label = g.createLinearGradient(-lr, -lr, lr, lr);
  label.addColorStop(0, a);
  label.addColorStop(1, b);
  g.fillStyle = label;
  g.beginPath(); g.arc(0, 0, lr, 0, TAU); g.fill();
  g.strokeStyle = "rgb(255 255 255 / 0.4)";
  g.lineWidth = Math.max(0.6, r * 0.008);
  g.beginPath(); g.arc(0, 0, lr * 0.93, 0, TAU); g.stroke();
  // Its name, round the label.
  const text = `${song?.title ?? ""}  •  ${song?.artist ?? ""}  •  `.toUpperCase(), px = Math.max(5, lr * 0.2);
  g.font = `700 ${px}px "Figtree Variable", system-ui, sans-serif`;
  g.fillStyle = "rgb(8 10 16 / 0.86)";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const wide = g.measureText(text).width, room = TAU * lr * 0.74, times = Math.max(1, Math.floor(room / wide)), all = text.repeat(times), step = TAU / all.length, fit = Math.min(1, room / (wide * times));
  [...all].forEach((ch, i) => { g.save(); g.rotate(i * step); g.translate(0, -lr * 0.74); g.scale(fit, 1); g.fillText(ch, 0, 0); g.restore(); });
  // A mark off the middle, so that the turning shows.
  g.beginPath(); g.moveTo(-lr * 0.2, -lr * 0.36); g.lineTo(lr * 0.24, -lr * 0.36); g.lineTo(-lr * 0.16, lr * 0.36); g.lineTo(lr * 0.26, lr * 0.36);
  g.strokeStyle = "rgb(8 10 16 / 0.8)"; g.lineWidth = lr * 0.12; g.lineCap = g.lineJoin = "round"; g.stroke();
  g.fillStyle = "#0d0e13";
  g.beginPath(); g.arc(0, 0, Math.max(1.5, r * 0.026), 0, TAU); g.fill();
  return c;
}

interface Note { x: number; y: number; vx: number; born: number; ch: string; spin: number }

export function Record({ className = "", waves = true }: { className?: string; /** Fill what is around it with the song. */ waves?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null), disc = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = canvas.current, spot = disc.current, g = el?.getContext("2d");
    if (!el || !spot || !g) return;
    let w = 0, h = 0, cx = 0, cy = 0, r = 10, dpr = 1, ink = "#fff";
    let file = radioSong(), old = "", face: HTMLCanvasElement | null = null, oldFace: HTMLCanvasElement | null = null;
    let raf = 0, last = 0, seen = true, angle = 0, speed = 0, arm = REST, lift = 1, swap = 1, way = 1, push = 0, kick = 0, light = 0, t = 0, hopeful = 0, wasOn = false, came = 0;
    let grab: { kind: "disc" | "ring"; a: number; at: number; moved: number; x: number; y: number; id: number } | null = null;
    let notes: Note[] = [], lastNote = 0, seekAt = 0;
    const b: Bands = { bass: 0, voice: 0, high: 0, beat: 0 }, soft: Bands = { bass: 0, voice: 0, high: 0, beat: 0 };

    const measure = () => {
      const box = el.getBoundingClientRect(), d = spot.getBoundingClientRect();
      if (!box.width || !d.width) return;
      // The card leans towards the pointer; its own size does not change with that.
      w = el.clientWidth; h = el.clientHeight;
      dpr = Math.min(2, devicePixelRatio || 1) * (slowPc() ? 0.6 : 1);
      r = (spot.clientWidth / 2) * 0.86;
      let x = spot.clientWidth / 2, y = spot.clientHeight / 2;
      for (let e: HTMLElement | null = spot; e && e !== el.parentElement; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; }
      cx = x - el.offsetLeft; cy = y - el.offsetTop;
      el.width = Math.round(w * dpr); el.height = Math.round(h * dpr);
      ink = getComputedStyle(el).color;
      face = file ? press(file, r * dpr) : null;
      oldFace = null;
    };

    const draw = (now: number, dt: number) => {
      const on = isRadioPlaying(), calm = reduced(), { at, secs } = radioClock(), done = secs ? Math.min(1, at / secs) : 0;
      t += dt;
      if (radioSong() !== file) {
        old = file; oldFace = face; file = radioSong(); way = radioWay();
        loadBands(file);
        face = file ? press(file, r * dpr) : null;
        swap = old && !calm ? 0 : 1;
        lift = 1;
        notes = [];
      }
      if (swap < 1) { const was = swap; swap = Math.min(1, swap + (dt * 1000) / SWAP_MS); if (was < 0.7 && swap >= 0.7 && on) playSfx("needle"); }
      if (on && !wasOn && swap >= 1 && t > 0.6) playSfx("needle");
      wasOn = on;
      if (on && !calm) bandsAt(file, at, b); else b.bass = b.voice = b.high = b.beat = 0;
      // Up at once, down slowly: that is what makes it a dance and not a shiver.
      const follow = (k: "bass" | "voice" | "high", down: number) => { soft[k] += (b[k] - soft[k]) * (b[k] > soft[k] ? 1 - Math.exp(-dt * 26) : 1 - Math.exp(-dt * down)); };
      follow("bass", 6); follow("voice", 4); follow("high", 9);
      if (b.beat > 0.55 && kick < b.beat * 0.6) kick = b.beat;
      kick *= Math.exp(-dt * 6.5);
      push = lerp(push, on ? soft.bass : 0, 1 - Math.exp(-dt * 12));
      light = lerp(light, on ? 1 : 0, 1 - Math.exp(-dt * 3));
      came = Math.min(1, came + dt / 0.8);
      // A motor pulls it up quickly; without one it runs out slowly, like a real one.
      const want = on && !grab ? SPEED : 0;
      speed += (want - speed) * (1 - Math.exp(-dt * (want ? 5 : 1.7)));
      if (!grab || grab.kind === "ring") { if (!calm) angle += speed * dt; }
      const down = on && swap >= 1 && came >= 1 && !(grab?.kind === "disc");
      lift = lerp(lift, down ? 0 : 1, 1 - Math.exp(-dt * 9));
      // It swings over in the air, and only then drops.
      const target = file && (on || (done > 0 && swap >= 1)) && came >= 1 && swap >= 0.55 ? lerp(FIRST, LAST, done) : REST;
      arm = calm ? target : lerp(arm, target, 1 - Math.exp(-dt * 8));

      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const [ca, cb] = lookOf(file || "none");
      const beatPush = calm ? 0 : kick * 0.03 + push * 0.025;

      if (waves && file && light > 0.01) {
        const glow = g.createRadialGradient(cx, cy, r * 0.4, cx, cy, Math.max(w, h) * 0.75);
        glow.addColorStop(0, ca); glow.addColorStop(1, "transparent");
        g.globalAlpha = light * (0.14 + (calm ? 0 : kick * 0.12 + soft.bass * 0.07));
        g.fillStyle = glow;
        g.fillRect(0, 0, w, h);
        // Three waves, each led by its own part of the music.
        ([[cb, soft.bass, 0.7, 0.34, 1.1], [ca, soft.voice, 1.25, 0.24, -1.6], [cb, soft.high, 2.1, 0.15, 2.3]] as const).forEach(([color, v, f, tall, sp], i) => {
          const base = h * (0.99 - i * 0.04), amp = h * (0.03 + (calm ? 0 : v * 0.15));
          g.globalAlpha = light * (0.16 + i * 0.035);
          g.fillStyle = color;
          g.beginPath();
          g.moveTo(0, h);
          const y = (u: number) => base - h * tall * 0.42 - Math.sin(u * TAU * f + t * sp) * amp - Math.sin(u * TAU * f * 2.3 - t * sp * 0.6) * amp * 0.4;
          g.lineTo(0, y(0));
          for (let k = 1; k <= 16; k++) g.quadraticCurveTo(((k - 0.5) / 16) * w, 2 * y((k - 0.5) / 16) - (y((k - 1) / 16) + y(k / 16)) / 2, (k / 16) * w, y(k / 16));
          g.lineTo(w, h);
          g.fill();
        });
      }

      // The place it stands on, and the ring that shows how far the song is.
      g.globalAlpha = 1;
      const R = r * 1.13;
      g.lineCap = "round";
      g.lineWidth = Math.max(2, r * 0.045);
      g.strokeStyle = ink;
      g.globalAlpha = 0.16;
      g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
      if (file) {
        g.globalAlpha = 1;
        g.strokeStyle = ca;
        g.beginPath(); g.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + done * TAU); g.stroke();
        // The voice runs along what has been played.
        if (!calm && soft.voice > 0.02) for (let i = 0; i < 40; i++) {
          const q = i / 40;
          if (q > done) break;
          const a = -Math.PI / 2 + q * TAU, len = r * 0.13 * soft.voice * Math.abs(Math.sin(i * 1.7 + t * 5)) * light;
          g.globalAlpha = 0.6;
          g.lineWidth = Math.max(1, r * 0.018);
          g.beginPath(); g.moveTo(cx + Math.cos(a) * (R + r * 0.05), cy + Math.sin(a) * (R + r * 0.05)); g.lineTo(cx + Math.cos(a) * (R + r * 0.05 + len), cy + Math.sin(a) * (R + r * 0.05 + len)); g.stroke();
        }
        const a = -Math.PI / 2 + done * TAU, k = r * (grab?.kind === "ring" ? 0.085 : 0.055);
        g.globalAlpha = 1;
        g.fillStyle = ink;
        g.beginPath(); g.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, k, 0, TAU); g.fill();
      }

      const one = (pic: HTMLCanvasElement, dx: number, dy: number, turn: number, flat: number, alpha: number) => {
        g.save();
        g.globalAlpha = alpha;
        g.translate(cx + dx, cy + dy);
        const s = 1 + beatPush;
        g.scale(s * flat, s);
        g.shadowColor = "transparent";
        g.fillStyle = "rgb(0 0 0 / 0.3)";
        g.beginPath(); g.ellipse(0, r * 0.07, r * 1.01, r * 1.01, 0, 0, TAU); g.fill();
        g.rotate(turn);
        g.drawImage(pic, -r, -r, r * 2, r * 2);
        g.rotate(-turn);
        // The light stays where it is while the record turns under it, and the high notes make it glitter.
        for (const [m, k] of [[-0.62, 1], [-0.62 + Math.PI, 0.7]] as const) {
          const shine = 0.1 + light * 0.05 + soft.high * 0.2;
          for (let i = 0; i < 4; i++) {
            const half = 0.09 + i * 0.09;
            g.globalAlpha = alpha * shine * k * 0.36;
            g.fillStyle = "#fff";
            g.beginPath(); g.arc(0, 0, r * 0.965, m - half, m + half); g.arc(0, 0, r * 0.43, m + half, m - half, true); g.fill();
          }
        }
        g.restore();
      };
      if (!face) {
        // Nothing on yet: an empty plate that asks to be pressed.
        hopeful = calm ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2.2);
        g.globalAlpha = 0.12;
        g.fillStyle = ink;
        g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
        g.globalAlpha = 0.55 + hopeful * 0.45;
        const s = r * (0.3 + hopeful * 0.035);
        g.beginPath(); g.moveTo(cx - s * 0.7, cy - s); g.lineTo(cx + s, cy); g.lineTo(cx - s * 0.7, cy + s); g.closePath(); g.fill();
      } else if (swap < 1) {
        // The old one slides out and turns over; the next drops in from the side it was called from.
        const out = Math.min(1, swap / 0.55), into = Math.max(0, (swap - 0.32) / 0.68);
        if (oldFace && out < 1) one(oldFace, -way * easeOut(out) * (w * 0.5 + r), out * r * 0.2, angle, Math.max(0.05, Math.abs(Math.cos(out * Math.PI * 0.9))), 1 - out * out);
        if (into > 0) one(face, way * (1 - easeOut(into)) * (w * 0.5 + r), -(1 - back(into)) * r * 0.55, angle, 1, Math.min(1, into * 2));
      } else {
        const inK = came < 1 && !calm ? back(came) : 1;
        // Asleep it breathes, very slowly.
        const breath = on || calm ? 0 : Math.sin(t * 1.3) * r * 0.012;
        one(face, 0, -(1 - inK) * r * 2.2 + breath, angle, 1, Math.min(1, came * 3));
        if (light < 0.98) {
          g.globalAlpha = (1 - light) * 0.5 * Math.min(1, came * 3);
          g.fillStyle = "#05070c";
          g.beginPath(); g.arc(cx, cy + breath, r, 0, TAU); g.fill();
        }
      }

      // The arm.
      const ax = cx + r * 1.06, ay = cy - r * 0.98, L = r * 1.32, up = lift * r * 0.06, k = calm ? 1 : easeOut(came);
      const wob = !calm && lift < 0.1 ? soft.bass * 0.006 * Math.sin(t * 31) : 0;
      const bar = (dx: number, dy: number, color: string, alpha: number) => {
        g.save();
        g.globalAlpha = alpha * k;
        g.translate(ax + dx, ay + dy);
        g.rotate(arm + wob);
        g.strokeStyle = g.fillStyle = color;
        g.lineWidth = Math.max(1.5, r * 0.05);
        g.lineJoin = "round";
        g.beginPath(); g.moveTo(0, -r * 0.2); g.lineTo(0, L * 0.72); g.lineTo(-r * 0.12, L * 0.92); g.stroke();
        g.translate(-r * 0.12, L * 0.92); g.rotate(0.55);
        g.fillRect(-r * 0.055, -r * 0.03, r * 0.11, r * 0.2);
        g.restore();
      };
      bar(r * 0.03 + up * 0.6, r * 0.05 + up, "#000", 0.28);
      bar(0, -up, ink, 0.92);
      g.globalAlpha = k;
      g.fillStyle = ink;
      g.beginPath(); g.arc(ax, ay, r * 0.115, 0, TAU); g.fill();
      g.fillStyle = ca;
      g.beginPath(); g.arc(ax, ay, r * 0.05, 0, TAU); g.fill();

      // Notes that float up on the beat.
      if (waves && !calm && on && b.beat > 0.62 && now - lastNote > (slowPc() ? 900 : 260) && notes.length < 9) {
        lastNote = now;
        const s = Math.random() < 0.5 ? -1 : 1;
        notes.push({ x: cx + s * r * (0.7 + Math.random() * 0.5), y: cy - r * 0.1, vx: s * (8 + Math.random() * 16), born: now, ch: "♪♫♩♬"[Math.floor(Math.random() * 4)], spin: Math.random() - 0.5 });
      }
      notes = notes.filter((n) => now - n.born < 2200);
      g.textAlign = "center";
      g.textBaseline = "middle";
      for (const n of notes) {
        const q = (now - n.born) / 2200;
        g.save();
        g.globalAlpha = Math.sin(Math.min(1, q * 1.15) * Math.PI) * 0.8;
        g.translate(n.x + n.vx * q * 2 + Math.sin(q * 7 + n.spin * 9) * r * 0.06, n.y - q * r * 1.25);
        g.rotate(n.spin * 0.6 + Math.sin(q * 5) * 0.15);
        g.font = `600 ${Math.max(11, r * 0.24)}px system-ui, sans-serif`;
        g.fillStyle = n.spin > 0 ? ca : cb;
        g.fillText(n.ch, 0, 0);
        g.restore();
      }
      g.globalAlpha = 1;
      // The whole card feels the strong ones.
      if (waves) el.parentElement?.style.setProperty("--beat", calm ? "0" : (kick * light).toFixed(3));
    };

    const loop = (now: number) => {
      raf = 0;
      if (!seen || document.hidden) return;
      const calm = reduced();
      raf = requestAnimationFrame(loop);
      const dt = last ? (now - last) / 1000 : 0;
      // Less motion: only the ring moves, a few times a second. A slow computer: half the pictures.
      if (last && dt < (calm ? 0.24 : slowPc() ? 1 / 16 : 1 / 61) - 0.003) return;
      last = now;
      draw(now, Math.min(0.1, dt));
    };
    const go = () => { if (!raf && seen && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } };

    loadBands(file);
    measure();
    if (reduced()) came = 1;
    go();
    const ro = new ResizeObserver(() => { measure(); go(); });
    ro.observe(el);
    const io = new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; go(); });
    io.observe(el);
    const look = new MutationObserver(() => { measure(); go(); });
    look.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-skin", "data-motion", "data-motion-auto"] });
    // The faces are written in the app's own type once that is there.
    void document.fonts?.ready.then(() => measure());
    const un = subscribeMuted(go);
    document.addEventListener("visibilitychange", go);

    // The hand.
    const polar = (e: PointerEvent) => { const d = spot.getBoundingClientRect(), x = e.clientX - (d.left + d.width / 2), y = e.clientY - (d.top + d.height / 2); return { a: Math.atan2(y, x), d: Math.hypot(x, y) / (d.width / 2) }; };
    const toRing = (a: number) => { const { secs } = radioClock(); seekRadio((((a + Math.PI / 2) / TAU + 1) % 1) * secs); };
    const onDown = (e: PointerEvent) => {
      if (e.button) return;
      const p = polar(e);
      if (p.d > 1.12) return;
      e.preventDefault();
      grab = { kind: p.d > 0.88 && file ? "ring" : "disc", a: p.a, at: radioClock().at, moved: 0, x: e.clientX, y: e.clientY, id: e.pointerId };
      spot.setPointerCapture(e.pointerId);
      if (grab.kind === "ring") toRing(p.a);
      spot.dataset.grab = grab.kind;
    };
    const onMove = (e: PointerEvent) => {
      if (!grab || e.pointerId !== grab.id) {
        const p = polar(e);
        spot.dataset.over = p.d > 1.12 ? "" : p.d > 0.88 ? "ring" : "disc";
        return;
      }
      const p = polar(e);
      let d = p.a - grab.a;
      if (d > Math.PI) d -= TAU;
      if (d < -Math.PI) d += TAU;
      grab.a = p.a;
      grab.moved = Math.max(grab.moved, Math.hypot(e.clientX - grab.x, e.clientY - grab.y));
      if (grab.kind === "ring") return toRing(p.a);
      if (grab.moved < 7 || !file) return;
      angle += d;
      speed = 0;
      grab.at = Math.max(0, grab.at + (d / TAU) * TURN_SECS);
      const now = performance.now();
      // Every jump is heard; more of them than this only clicks.
      if (now - seekAt > 45) { seekAt = now; seekRadio(grab.at); }
    };
    const onUp = (e: PointerEvent) => {
      if (!grab || e.pointerId !== grab.id) return;
      const g0 = grab;
      grab = null;
      delete spot.dataset.grab;
      if (g0.kind === "disc" && g0.moved < 7 && e.type === "pointerup") toggleRadio();
      else if (g0.kind === "disc" && file) seekRadio(g0.at);
    };
    spot.addEventListener("pointerdown", onDown);
    spot.addEventListener("pointermove", onMove);
    spot.addEventListener("pointerup", onUp);
    spot.addEventListener("pointercancel", onUp);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      look.disconnect();
      un();
      document.removeEventListener("visibilitychange", go);
      spot.removeEventListener("pointerdown", onDown);
      spot.removeEventListener("pointermove", onMove);
      spot.removeEventListener("pointerup", onUp);
      spot.removeEventListener("pointercancel", onUp);
    };
  }, [waves]);

  // Everything it does can also be done with the keys beside it and the slider in the radio, so it is a picture to a screen reader.
  return (
    <>
      <canvas ref={canvas} className={`rec-canvas ${className}`} aria-hidden="true" />
      <div ref={disc} className={`rec-spot ${className}`} aria-hidden="true" />
    </>
  );
}
