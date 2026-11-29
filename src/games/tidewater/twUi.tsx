import { useEffect, useRef, type ReactNode } from "react";
import { drawModFish, drawPet, drawSpecies, INK, RARITY_COLOR } from "./twArt";
import { FISH_MODS } from "./twData";
import { RARITY_LABEL, type PetDef, type Rarity, type Species } from "./twData";

/** A small canvas that redraws when `deps` change. Used for every icon so the art style stays in one place. */
export function ArtCanvas({ w, h, draw, deps, label, className }: { w: number; h: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; deps: unknown[]; label?: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = w * dpr;
    c.height = h * dpr;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    draw(ctx, w, h);
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} className={className} style={{ width: w, height: h }} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} />;
}

export function FishIcon({ sp, size = 64, hidden = false, mods }: { sp: Species; size?: number; hidden?: boolean; mods?: string[] }) {
  // The art shows the rarest mutation; the tags list them all.
  const list = (mods ?? []).map((id) => FISH_MODS.find((x) => x.id === id)).filter((m): m is (typeof FISH_MODS)[number] => !!m);
  const top = list.reduce<(typeof FISH_MODS)[number] | undefined>((a, m) => (!a || FISH_MODS.indexOf(m) > FISH_MODS.indexOf(a) ? m : a), undefined);
  const art = top && list.some((m) => m.id === "digitized" || m.id === "glitched") ? { ...top, id: "digitized" } : top && list.some((m) => m.id === "godlike") ? { ...top, id: "godlike" } : top;
  return (
    <ArtCanvas
      w={size}
      h={Math.round(size * 0.7)}
      deps={[sp.id, size, hidden, (mods ?? []).join()]}
      label={hidden ? "Undiscovered fish" : `${list.map((m) => m.name).join(" ")} ${sp.name}`.trim()}
      draw={(ctx, w, h) => (hidden ? drawSpecies(ctx, { ...sp, colors: ["#3a4656", "#4a5869", "#2c3644"] }, w / 2, h / 2, w * 0.82) : drawModFish(ctx, sp, w / 2, h / 2, w * 0.82, 0, art))}
    />
  );
}

/** Mutation labels: the rarest first, then "+n" when space is short. */
export function ModTags({ mods, max = 3 }: { mods?: string[]; max?: number }) {
  const list = (mods ?? []).map((id) => FISH_MODS.find((x) => x.id === id)).filter((m): m is (typeof FISH_MODS)[number] => !!m).sort((a, b) => FISH_MODS.indexOf(b) - FISH_MODS.indexOf(a));
  if (!list.length) return null;
  const total = list.reduce((a, m) => a * m.value, 1);
  return (
    <span className="tw-mods">
      {list.slice(0, max).map((m) => <span key={m.id} className="tw-mod" data-mod={m.id} style={{ ["--m" as string]: m.color }}>{m.name}</span>)}
      {list.length > max && <span className="tw-mod tw-mod-more">+{list.length - max}</span>}
      <span className="tw-mod-total">×{total < 10 ? total.toFixed(1) : Math.round(total).toLocaleString()}</span>
    </span>
  );
}

export function PetIcon({ def, size = 64, variant = "normal", huge = false }: { def: PetDef; size?: number; variant?: string; huge?: boolean }) {
  return <ArtCanvas w={size} h={size} deps={[def.id, size, variant, huge]} label={`${huge ? "huge " : ""}${variant !== "normal" ? variant + " " : ""}${def.name}`} draw={(ctx, w, h) => drawPet(ctx, def, w / 2, h / 2 + (huge ? 8 : 4), w * (huge ? 0.9 : 0.8), 1, variant, huge)} />;
}

export function EggIcon({ color, size = 56 }: { color: string; size?: number }) {
  return (
    <ArtCanvas
      w={size}
      h={size}
      deps={[color, size]}
      label="Egg"
      draw={(ctx, w, h) => {
        ctx.lineWidth = Math.max(1.5, w / 22);
        ctx.strokeStyle = INK;
        ctx.beginPath();
        ctx.ellipse(w / 2, h / 2 + 3, w * 0.3, h * 0.38, 0, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.55)";
        for (const [x, y, r] of [[0.42, 0.4, 0.06], [0.58, 0.6, 0.05], [0.45, 0.7, 0.04]]) {
          ctx.beginPath();
          ctx.arc(w * x, h * y, w * r, 0, Math.PI * 2);
          ctx.fill();
        }
      }}
    />
  );
}

export function RodIcon({ color, glow, size = 64 }: { color: string; glow?: string; size?: number }) {
  return (
    <ArtCanvas
      w={size}
      h={size}
      deps={[color, glow, size]}
      label="Rod"
      draw={(ctx, w, h) => {
        ctx.lineCap = "round";
        if (glow) {
          ctx.shadowColor = glow;
          ctx.shadowBlur = 10;
        }
        ctx.beginPath();
        ctx.moveTo(w * 0.15, h * 0.85);
        ctx.quadraticCurveTo(w * 0.45, h * 0.35, w * 0.88, h * 0.12);
        ctx.lineWidth = w / 9;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.lineWidth = w / 16;
        ctx.strokeStyle = color;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w * 0.27, h * 0.68, w * 0.1, 0, Math.PI * 2);
        ctx.fillStyle = "#c8d2e0";
        ctx.lineWidth = w / 26;
        ctx.strokeStyle = INK;
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(w * 0.88, h * 0.12);
        ctx.lineTo(w * 0.88, h * 0.55);
        ctx.lineWidth = 1;
        ctx.stroke();
      }}
    />
  );
}

export function RarityTag({ r }: { r: Rarity }) {
  return <span className="tw-rarity" style={{ ["--r" as string]: RARITY_COLOR[r] }}>{RARITY_LABEL[r]}</span>;
}

export function Panel({ title, children, actions }: { title: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="tw-panel">
      <header className="tw-panel-head">
        <h2>{title}</h2>
        {actions && <div className="tw-row">{actions}</div>}
      </header>
      {children}
    </section>
  );
}

export const fmt = (n: number) => Math.round(n).toLocaleString();
export const kg = (n: number) => (n < 1 ? `${Math.round(n * 1000)} g` : `${n.toFixed(n < 10 ? 2 : 1)} kg`);
