import { useSystemMenuOpen } from "../../lib/systemMenu";
import { useEffect, useRef, useState } from "react";
import { drawAngler, drawBobber, drawPet, drawScene, drawSpecies, INK, RARITY_COLOR, skyLight } from "./twArt";
import { AUTO_REEL_MULT, AUTO_SPEEDS, MASTERY_TRIM, RARITY_LABEL } from "./twData";
import { activePetList, activeRod, biomeById, fightParams, gearById, masteryOf, petDef, rollHook, seasonOf, type FightParams, type Hooked, type TwSave } from "./twEngine";
import { tw } from "./twSfx";

type Phase = "idle" | "charge" | "wait" | "bite" | "reel" | "done";

interface Props {
  save: TwSave;
  rodColor: string;
  onLand: (hooked: Hooked, stars: number, auto: boolean, speed: "auto" | "ultra" | "usain") => void;
  onFail: (why: "snapped" | "escaped" | "missed") => void;
  /** Disables input (e.g. while a result card is open). */
  paused: boolean;
  /** AFK mode: the game casts, strikes and reels by itself, at reduced efficiency. */
  auto?: boolean;
  /** Ultra (2x) or Usain (3x): auto-fishing at higher speed, fish worth less. */
  speed?: "auto" | "ultra" | "usain";
}

interface Sim {
  phase: Phase;
  power: number;
  powerDir: number;
  castX: number;
  waitLeft: number;
  nibbleAt: number;
  biteLeft: number;
  hooked: Hooked | null;
  fp: FightParams | null;
  tension: number;
  distance: number;
  stamina: number;
  outTime: number;
  overTime: number;
  surge: number;
  tapUntil: number;
  holding: boolean;
  fishX: number;
  fishVX: number;
  splash: Array<{ x: number; y: number; vx: number; vy: number; life: number }>;
  message: string;
  t: number;
  autoWait: number;
}

const fresh = (): Sim => ({ phase: "idle", power: 0, powerDir: 1, castX: 0.6, waitLeft: 0, nibbleAt: 0, biteLeft: 0, hooked: null, fp: null, tension: 0.3, distance: 1, stamina: 1, outTime: 0, overTime: 0, surge: 0, tapUntil: 0, holding: false, fishX: 0.6, fishVX: 0, splash: [], message: "", t: 0, autoWait: 0 });

/**
 * The fishing view: a 2D canvas scene plus a DOM HUD. Hold (mouse, touch or Space) to charge a cast,
 * wait for the bobber to plunge, press to set the hook, then hold or tap to reel while keeping the
 * tension needle inside the green zone.
 */
export function FishingScene({ save, rodColor, onLand, onFail, paused, auto = false, speed = "auto" }: Props) {
  const autoRef = useRef(auto);
  autoRef.current = auto;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const canvas = useRef<HTMLCanvasElement>(null);
  const sim = useRef<Sim>(fresh());
  const saveRef = useRef(save);
  saveRef.current = save;
  const pausedRef = useRef(paused);
  const inSystemMenu = useSystemMenuOpen();
  pausedRef.current = paused || inSystemMenu;
  const cb = useRef({ onLand, onFail });
  cb.current = { onLand, onFail };
  const [hud, setHud] = useState({ phase: "idle" as Phase, tension: 0, distance: 1, stamina: 1, power: 0, lo: 0.3, hi: 0.7, msg: "", heft: 0, echo: null as null | { label: string; rarity: string | null } });

  const userPress = () => {
    if (!autoRef.current) press();
  };
  const press = () => {
    if (pausedRef.current) return;
    const m = sim.current;
    const s = saveRef.current;
    if (m.phase === "idle" || m.phase === "done") {
      Object.assign(m, fresh(), { phase: "charge", holding: true, t: m.t });
      return;
    }
    if (m.phase === "wait") {
      // Pulling on a nibble spooks the fish.
      m.phase = "done";
      m.message = "Too early. The fish got spooked";
      tw("miss", s);
      cb.current.onFail("missed");
      return;
    }
    if (m.phase === "bite") {
      m.phase = "reel";
      m.tension = 0.4;
      m.distance = 1;
      m.stamina = m.fp!.stamina;
      m.holding = true;
      m.message = "";
      tw("hook", s);
      return;
    }
    if (m.phase === "reel") {
      m.holding = true;
      m.tapUntil = m.t + 0.22;
    }
  };
  const release = () => {
    const m = sim.current;
    m.holding = false;
    if (m.phase === "charge") {
      const s = saveRef.current;
      m.phase = "wait";
      m.castX = 0.45 + m.power * 0.45;
      const hooked = rollHook(s);
      const fp = fightParams(s, hooked);
      m.hooked = hooked;
      m.fp = fp;
      const castBonus = m.power > 0.85 ? 0.8 : 1;
      m.waitLeft = fp.biteSec * (0.5 + Math.random()) * castBonus * (autoRef.current ? 0.3 : 1);
      m.nibbleAt = m.waitLeft * (0.3 + Math.random() * 0.4);
      m.message = m.power > 0.85 ? "Perfect cast" : "";
      tw("cast", s);
    }
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON") return;
      e.preventDefault();
      userPress();
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space" && !autoRef.current) release();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let hudAt = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const c = canvas.current;
      if (c) {
        step(dt);
        render(c);
      }
      if (now - hudAt > 50) {
        hudAt = now;
        const m = sim.current;
        setHud({ phase: m.phase, tension: m.tension, distance: m.distance, stamina: m.fp ? Math.max(0, m.stamina / m.fp.stamina) : 1, power: m.power, lo: m.fp?.zoneLo ?? 0.3, hi: m.fp?.zoneHi ?? 0.7, msg: m.message, heft: m.fp?.heft ?? 0, echo: echoOf(m) });
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    // Browsers stop animation frames in background tabs. While auto-fishing, keep the sim running on a
    // timer (throttled to ~1/s there) and catch up the elapsed time in small steps.
    const bg = window.setInterval(() => {
      if (!document.hidden || !autoRef.current) return;
      const now = performance.now();
      let left = Math.min(120, (now - last) / 1000);
      last = now;
      while (left > 0) {
        const d = Math.min(0.05, left);
        step(d);
        left -= d;
      }
    }, 250);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(bg);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** Echo enchant: once the fish noses the bait, its rarity (and silhouette in the scene) shows before the strike. */
  function echoOf(m: Sim): { label: string; rarity: string | null } | null {
    if (!m.hooked || (activeRod(saveRef.current).enchants.echo ?? 0) < 1) return null;
    const near = m.phase === "bite" || (m.phase === "wait" && m.waitLeft <= m.nibbleAt);
    if (!near) return null;
    return m.hooked.kind === "fish" ? { label: `${RARITY_LABEL[m.hooked.species.rarity]} fish below`, rarity: m.hooked.species.rarity } : { label: "Something small below", rarity: null };
  }

  function step(rawDt: number) {
    // Ultra runs the whole simulation at double speed.
    const dt = rawDt * (autoRef.current ? AUTO_SPEEDS[speedRef.current].speed : 1);
    const m = sim.current;
    const s = saveRef.current;
    m.t += dt;
    for (const p of m.splash) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 400 * dt;
      p.life -= dt;
    }
    m.splash = m.splash.filter((p) => p.life > 0);
    if (pausedRef.current) return;
    if (autoRef.current) {
      if (m.phase === "idle" || m.phase === "done") {
        m.autoWait += dt;
        if (m.autoWait > 0.35) press();
      } else if (m.phase === "charge" && m.power >= 0.45) release();
      else if (m.phase === "bite" && m.fp && m.fp.hookMs / 1000 - m.biteLeft > 0.12) press();
    }
    if (m.phase === "charge") {
      m.power += m.powerDir * dt * 1.1;
      if (m.power >= 1) (m.power = 1), (m.powerDir = -1);
      if (m.power <= 0) (m.power = 0), (m.powerDir = 1);
    } else if (m.phase === "wait") {
      m.waitLeft -= dt;
      if (m.waitLeft <= 0) {
        m.phase = "bite";
        m.biteLeft = m.fp!.hookMs / 1000;
        m.message = "Bite";
        tw("bite", s);
        burst(m, 8);
      }
    } else if (m.phase === "bite") {
      m.biteLeft -= dt;
      if (m.biteLeft <= 0) {
        m.phase = "done";
        m.message = "It got away before you set the hook.";
        tw("miss", s);
        cb.current.onFail("missed");
      }
    } else if (m.phase === "reel") {
      const fp = m.fp!;
      const isAuto = autoRef.current;
      const reeling = isAuto ? m.tension < (fp.zoneLo + fp.zoneHi) / 2 : s.settings.reelMode === "tap" ? m.t < m.tapUntil : m.holding;
      const reelRate = fp.reel * (isAuto ? AUTO_REEL_MULT : 1);
      const tired = m.stamina <= 0;
      const pull = fp.pull * (tired ? 0.7 : 1);
      m.tension += (reeling ? pull : -fp.slack) * dt;
      if (!tired && Math.random() < fp.surge * dt) {
        m.surge = fp.surgePower;
        m.fishVX = (Math.random() - 0.5) * 0.6;
        tw("surge", s);
      }
      if (m.surge > 0) {
        const d = Math.min(m.surge, dt * 1.2);
        m.tension += d;
        m.surge -= d;
      }
      m.tension = Math.max(0, m.tension);
      const inZone = m.tension >= fp.zoneLo && m.tension <= fp.zoneHi;
      if (inZone) {
        if (reeling || isAuto) m.distance -= reelRate * dt;
        m.stamina -= dt * (reeling ? 1 : 0.5);
        m.overTime = 0;
      } else {
        m.outTime += dt;
        if (m.tension > fp.zoneHi) {
          if (reeling) m.distance -= reelRate * 0.5 * dt;
          if (m.tension >= 1) {
            m.tension = 1;
            m.overTime += dt * (1 + fp.heft);
            if (m.overTime > 0.45 || fp.heft > 2.5) {
              m.phase = "done";
              m.message = fp.heft > 1.2 ? "Snap. Your line is too weak for this fish" : "Snap. Too much tension";
              tw("snap", s);
              cb.current.onFail("snapped");
              return;
            }
          }
        } else {
          m.distance += (0.04 + fp.surgePower * 0.2) * dt;
          if (m.distance >= 1.15) {
            m.phase = "done";
            m.message = "The line went slack and it swam off.";
            tw("miss", s);
            cb.current.onFail("escaped");
            return;
          }
        }
      }
      m.fishX += m.fishVX * dt;
      m.fishVX *= 0.98;
      m.fishX = Math.max(0.35, Math.min(0.92, m.fishX));
      if (reeling && Math.random() < dt * 8) burst(m, 1);
      if (m.distance <= 0) {
        m.phase = "done";
        const stars = m.outTime < 0.6 ? 3 : m.outTime < 3 ? 2 : 1;
        m.message = "";
        tw("land", s);
        burst(m, 16);
        cb.current.onLand(m.hooked!, stars, autoRef.current, speedRef.current);
      }
    }
  }

  function burst(m: Sim, n: number) {
    const c = canvas.current;
    if (!c) return;
    const w = c.clientWidth, h = c.clientHeight;
    const x = (m.phase === "reel" ? m.fishX : m.castX) * w;
    const y = h * 0.42 + (m.phase === "reel" ? (h * 0.5) * Math.max(0, m.distance) * 0.6 + 10 : 20);
    for (let i = 0; i < n; i++) m.splash.push({ x, y, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 220, life: 0.6 });
  }

  function render(c: HTMLCanvasElement) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const m = sim.current;
    const s = saveRef.current;
    const b = biomeById(s.biome);
    const horizon = 0.42;
    drawScene(ctx, w, h, { sky: b.sky, water: b.water, weather: s.weather, night: skyLight(s.minute), season: seasonOf(s.day), biome: s.biome }, m.t, horizon);
    const hat = s.equipped.hat ? gearById(s.equipped.hat)?.color ?? null : null;
    const coat = s.equipped.vest ? gearById(s.equipped.vest)?.color ?? null : null;
    const bend = m.phase === "reel" ? Math.min(1, m.tension) : m.phase === "bite" ? 0.5 : m.phase === "charge" ? -m.power * 0.4 : 0;
    const tip = drawAngler(ctx, w, h, rodColor, bend, hat, coat, horizon, masteryOf(s, s.activeRod).tier, MASTERY_TRIM[masteryOf(s, s.activeRod).tier]);
    activePetList(s).forEach((pet, i) => {
      const pd = petDef(pet.def);
      if (!pd) return;
      const sz = Math.min(w, h) * (i ? 0.08 : 0.11) * (pet.huge ? 1.6 : 1);
      const px = i === 0 ? w * 0.05 + 10 : w * 0.2 + i * sz * 0.9;
      const py = i === 0 ? h * horizon + 28 * (Math.min(w, h) / 420) : h * horizon + 22 * (Math.min(w, h) / 420);
      drawPet(ctx, pd, px, py - (pet.huge ? sz * 0.15 : 0), sz, m.t * 3 + i, pet.variant, !!pet.huge);
    });
    const waterY = h * horizon;
    if (m.phase === "wait" || m.phase === "bite") {
      const bx = m.castX * w;
      const nib = m.phase === "wait" && Math.abs(m.waitLeft - m.nibbleAt) < 0.25 ? Math.sin(m.t * 40) * 3 : 0;
      const dip = m.phase === "bite" ? 10 + Math.sin(m.t * 30) * 4 : Math.sin(m.t * 2) * 2 + nib;
      const by = waterY + 26;
      if (echoOf(m) && m.hooked) {
        // Echo: a dark silhouette drifting under the bobber, outlined in the rarity colour.
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.translate(bx + Math.sin(m.t * 1.3) * 10, by + 46 + Math.sin(m.t * 2) * 3);
        if (m.hooked.kind === "fish") {
          const sp = m.hooked.species;
          drawSpecies(ctx, { ...sp, colors: ["#0a131d", "#0f1c2a", "#07101a"] }, 0, 0, Math.min(w, h) * (0.1 + Math.min(0.08, Math.log10(1 + m.hooked.weight) * 0.035)), Math.sin(m.t * 5) * 0.2);
          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = RARITY_COLOR[sp.rarity];
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, Math.min(w, h) * 0.085, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = "#0a131d";
          ctx.beginPath();
          ctx.arc(0, 0, 9, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      line(ctx, tip.x, tip.y, bx, by - 14 + dip);
      drawBobber(ctx, bx, by, 8, dip);
      if (m.phase === "bite") {
        ctx.save();
        ctx.font = `700 ${Math.round(Math.min(w, h) * 0.08)}px var(--game-font, sans-serif)`;
        ctx.textAlign = "center";
        ctx.lineWidth = 6;
        ctx.strokeStyle = INK;
        ctx.strokeText("!", bx, by - 40);
        ctx.fillStyle = "#ffd56b";
        ctx.fillText("!", bx, by - 40);
        ctx.restore();
      }
    }
    if (m.phase === "reel" && m.hooked) {
      const fx = m.fishX * w;
      const fy = waterY + 20 + (h - waterY) * 0.55 * Math.max(0, Math.min(1.1, m.distance));
      line(ctx, tip.x, tip.y, fx, fy);
      ctx.save();
      ctx.globalAlpha = 0.85;
      if (m.hooked.kind === "fish") {
        ctx.translate(fx, fy);
        ctx.scale(m.fishVX < 0 ? 1 : -1, 1);
        // Unknown fish show as a shadow until landed.
        const known = !!s.dex[m.hooked.species.id];
        const sp = m.hooked.species;
        drawSpecies(ctx, known ? sp : { ...sp, colors: ["#1b2a3d", "#24364d", "#13202f"] }, 0, 0, Math.min(w, h) * (0.12 + Math.min(0.1, Math.log10(1 + m.hooked.weight) * 0.04)), Math.sin(m.t * 14) * 0.25);
      } else {
        ctx.fillStyle = "#3a4a5a";
        ctx.beginPath();
        ctx.arc(fx, fy, 12, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    // splashes
    ctx.fillStyle = "rgba(255,255,255,.85)";
    for (const p of m.splash) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3 * p.life + 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
    const m = sim.current;
    const slack = m.phase === "reel" ? (1 - Math.min(1, m.tension)) * 40 : 30;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + slack, x2, y2);
    ctx.strokeStyle = m.phase === "reel" && m.tension > (m.fp?.zoneHi ?? 1) ? "#ff4f4f" : "rgba(255,255,255,.85)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  const hooked = sim.current.hooked;
  const rarity = hooked?.kind === "fish" ? hooked.species.rarity : null;
  const inZone = hud.tension >= hud.lo && hud.tension <= hud.hi;
  return (
    <div className="tw-scene" data-phase={hud.phase}>
      <canvas
        ref={canvas}
        className="tw-canvas"
        role="img"
        aria-label="Fishing scene. Hold to cast, press when the bobber plunges, hold to reel."
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          userPress();
        }}
        onPointerUp={() => !autoRef.current && release()}
        onPointerCancel={() => !autoRef.current && release()}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div className="tw-hud" aria-live="polite">
        {auto && <p className="tw-hint tw-hint-auto"><span className="tw-live" aria-hidden="true" />{speed === "usain" ? "Usain · 3× speed, fish worth 40% less" : speed === "ultra" ? "Ultra · 2× speed, fish worth 23% less" : "Auto-fishing · up to two stars"}</p>}
        {!auto && hud.phase === "idle" && <p className="tw-hint">Hold to cast · <kbd>Space</kbd> works too</p>}
        {!auto && hud.phase === "done" && !paused && <p className="tw-hint">{hud.msg || "Hold to cast again"}</p>}
        {hud.phase === "charge" && (
          <div className="tw-power" aria-label={`Cast power ${Math.round(hud.power * 100)}%`}>
            <span style={{ width: `${hud.power * 100}%` }} data-perfect={hud.power > 0.85 || undefined} />
            <i />
          </div>
        )}
        {hud.echo && <p className="tw-hint tw-echo" style={hud.echo.rarity ? { ["--r" as string]: RARITY_COLOR[hud.echo.rarity as keyof typeof RARITY_COLOR] } : undefined}>Echo · {hud.echo.label}</p>
        }
        {hud.phase === "wait" && <p className="tw-hint">{hud.msg || "Wait for the plunge"} · don't pull on a nibble</p>}
        {hud.phase === "bite" && <p className="tw-hint tw-hint-bite">Strike</p>}
        {hud.phase === "reel" && (
          <div className="tw-reel">
            {rarity && <span className="tw-chip" style={{ ["--r" as string]: RARITY_COLOR[rarity] }}>{sim.current.hooked?.kind === "fish" && saveRef.current.dex[(sim.current.hooked as { species: { id: string } }).species.id] ? (sim.current.hooked as { species: { name: string } }).species.name : "Something"} on the line</span>}
            {hud.heft > 1.2 && <span className="tw-chip tw-chip-warn">Heavy fish · your line may snap</span>}
            <div className="tw-gauge" aria-label={`Tension ${Math.round(hud.tension * 100)}%`}>
              <div className="tw-gauge-zone" style={{ left: `${hud.lo * 100}%`, width: `${(hud.hi - hud.lo) * 100}%` }} />
              <div className="tw-gauge-needle" data-in={inZone || undefined} style={{ left: `${Math.min(1, hud.tension) * 100}%` }} />
            </div>
            <div className="tw-meters">
              <label>Line <progress max={1} value={Math.max(0, 1 - hud.distance)} /></label>
              <label>Fish stamina <progress max={1} value={hud.stamina} /></label>
            </div>
            {!auto && <p className="tw-hint">{saveRef.current.settings.reelMode === "tap" ? "Tap to reel." : "Hold to reel, let go to ease off."} Keep the needle in the green.</p>}
          </div>
        )}
      </div>
    </div>
  );
}
