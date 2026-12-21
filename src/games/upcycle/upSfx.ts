/**
 * UPCYCLE's small sound effects, synthesised on Zuno's shared SFX context (no files).
 * Silent when sound is off or the browser refuses audio; nothing here can throw.
 * Act 1–2 voice: coin clinks and metallic stamps (PLAN.md §11). The full mix lands in Phase 5.
 */
import { getSfxContext } from "../../lib/sfx";

type Voice = "clink" | "stamp" | "clunk" | "chime" | "buzz";

const SPEC: Record<Voice, Array<{ f: number; type: OscillatorType; t: number; d: number; g: number; to?: number }>> = {
  clink: [{ f: 2400, type: "triangle", t: 0, d: 0.12, g: 0.18 }, { f: 3600, type: "sine", t: 0.02, d: 0.1, g: 0.08 }],
  stamp: [{ f: 140, type: "square", t: 0, d: 0.08, g: 0.2, to: 60 }, { f: 1800, type: "triangle", t: 0.01, d: 0.09, g: 0.1 }],
  clunk: [{ f: 90, type: "square", t: 0, d: 0.14, g: 0.22, to: 45 }, { f: 420, type: "triangle", t: 0.03, d: 0.08, g: 0.08 }],
  chime: [{ f: 880, type: "sine", t: 0, d: 0.25, g: 0.12 }, { f: 1320, type: "sine", t: 0.08, d: 0.3, g: 0.1 }],
  buzz: [{ f: 110, type: "sawtooth", t: 0, d: 0.12, g: 0.06 }],
};

let enabled = true;
export const setUpSfx = (on: boolean) => (enabled = on);

export function upSfx(v: Voice): void {
  if (!enabled) return;
  try {
    const ac = getSfxContext();
    if (!ac || ac.state !== "running") return;
    const now = ac.currentTime;
    for (const p of SPEC[v]) {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = p.type;
      o.frequency.setValueAtTime(p.f, now + p.t);
      if (p.to) o.frequency.exponentialRampToValueAtTime(p.to, now + p.t + p.d);
      g.gain.setValueAtTime(0.0001, now + p.t);
      g.gain.exponentialRampToValueAtTime(p.g, now + p.t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.t + p.d);
      o.connect(g).connect(ac.destination);
      o.start(now + p.t);
      o.stop(now + p.t + p.d + 0.02);
    }
  } catch {
    /* silence */
  }
}
