import { useRef, useState } from "react";
import { useFrame } from "../upFrame";
import { Art, Bursts, McShell, clamp, flavourOf, makeMeta, useBursts, useEdge } from "./art";
import type { ArtKind } from "./art";
import { precisionMult } from "./types";
import type { MinigameProps } from "./types";

const DEFAULT_BINS: { id: string; label: string; pattern: string; art: ArtKind }[] = [
  { id: "dry", label: "Dry", pattern: "dots", art: "box" },
  { id: "wet", label: "Wet", pattern: "waves", art: "wetbox" },
  { id: "flat", label: "Flattened", pattern: "stripes", art: "flatbox" },
];
const PATS = ["dots", "waves", "stripes"];
const trio = (art: ArtKind, labels: [string, string, string], what: string) => ({
  bins: labels.map((label, i) => ({ id: label.toLowerCase(), label, pattern: PATS[i], art })),
  help: `Sort each ${what} into the right bin · click a bin, or Left/Right then Space`,
});
const FLAVS: Record<string, { bins: typeof DEFAULT_BINS; help: string }> = {
  appliance_smashing: trio("part", ["Metal", "Plastic", "Motor"], "smashed part"),
  battery_reclamation: trio("cell", ["Charged", "Flat", "Leaking"], "cell"),
  box_folding: trio("box", ["Small", "Medium", "Large"], "box blank"),
  novelty_merch: trio("kit", ["Toys", "Shirts", "Mugs"], "kit part"),
  phone_refurb: trio("phone", ["Pass", "Screen fix", "Battery fix"], "phone"),
  algorithm_slop: trio("post", ["Viral", "Meh", "Spam"], "post"),
  adtech_attention: trio("adslot", ["Banner", "Video", "Popup"], "ad"),
  timeline_patents: trio("patent", ["Licence", "Reject", "Appeal"], "patent"),
};
const COOLDOWN_MS = 400;

export const SORT_HELP = "Route each box to its bin · click a bin, or Left/Right then Space";

interface Item { id: number; kind: number; arrived: number }

export function SortQueue(p: MinigameProps) {
  const { industry, accent, disabled, reducedMotion, assist, input, onAction } = p;
  const pm = precisionMult(p.skill);
  const fl = FLAVS[flavourOf(industry)];
  const BINS = fl ? fl.bins : DEFAULT_BINS;
  const clock = useRef(0);
  const ids = useRef(1);
  const [item, setItem] = useState<Item | null>({ id: 1, kind: 0, arrived: 0 });
  const itemRef = useRef<Item | null>(item);
  const nextAt = useRef(0);
  const [sel, setSel] = useState(0);
  const [shakeAt, setShakeAt] = useState(-1);
  const [status, setStatus] = useState("");
  const [, setV] = useState(0);
  const { bursts, spawn } = useBursts(reducedMotion);

  const put = (it: Item | null) => { itemRef.current = it; setItem(it); };

  useFrame((dt) => {
    clock.current += dt;
    if (!itemRef.current && clock.current >= nextAt.current) {
      ids.current += 1;
      put({ id: ids.current, kind: Math.floor(Math.random() * BINS.length), arrived: clock.current });
    }
    setV((v) => v + 1);
  });

  const route = (bin: number) => {
    const it = itemRef.current;
    if (disabled || !it) return;
    setSel(bin);
    if (it.kind !== bin) {
      setShakeAt(clock.current);
      setStatus(`Wrong bin: that one is ${BINS[it.kind].label}`);
      return;
    }
    const q = clamp(1 - (0.4 * (clock.current - it.arrived)) / 4000, 0.6, 1);
    spawn(20 + bin * 30, 62, "dust");
    setStatus(q >= 0.85 ? "Sorted fast" : "Sorted");
    put(null);
    nextAt.current = clock.current + COOLDOWN_MS / pm;
    onAction({ quality: q, meta: makeMeta(assist) });
  };

  useEdge(input.arrow.presses, !disabled, () => {
    const d = input.arrow.dir;
    if (d === "left") setSel((s) => (s + BINS.length - 1) % BINS.length);
    else if (d === "right") setSel((s) => (s + 1) % BINS.length);
  });
  useEdge(input.spacePresses, !disabled, () => route(sel));
  useEdge(input.enterPresses, !disabled, () => route(sel));

  const age = item ? clock.current - item.arrived : 0;
  const slide = clamp(age / 500, 0, 1);
  const shaking = !reducedMotion && shakeAt >= 0 && clock.current - shakeAt < 350;

  return (
    <McShell industry={industry} archetype="sort_queue" accent={accent} disabled={disabled} reducedMotion={reducedMotion} help={fl ? fl.help : SORT_HELP} status={status}>
      <div className="up-mg-conveyor" aria-hidden="true">
        {item ? (
          <div className={`up-mg-item${shaking ? " up-mg-shake" : ""}`} style={{ left: `${-10 + 60 * slide}%` }}>
            <Art kind={BINS[item.kind].art} />
          </div>
        ) : null}
      </div>
      <div className="up-mg-bins" role="group" aria-label="Bins">
        {BINS.map((b, i) => (
          <button key={b.id} type="button" className={`up-mg-bin up-mg-pat-${b.pattern}${sel === i ? " up-mg-selected" : ""}`} aria-pressed={sel === i} onClick={() => route(i)}>
            <span className="up-mg-bin-label">{b.label}</span>
          </button>
        ))}
      </div>
      <Bursts bursts={bursts} />
    </McShell>
  );
}
