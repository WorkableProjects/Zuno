/** Ties a channel's engine to its scorebug: events and the field stir it, time cools it, and the result is written to the element as plain numbers. */
import { useEffect, useRef, type RefObject } from "react";
import type { BugEvent } from "../bugEvents";
import type { BugState } from "../bugState";
import type { AirCue } from "../../gmShowSfx";
import { hit, quiet, say, voiceLevel, warm } from "./booth";
import { listen } from "./bus";
import { COLD, cool, lineFor, stir, tension, tierOf, turnOf, WORTH, type AirPack, type Heat } from "./engine";

const CUE: Partial<Record<BugEvent["kind"], AirCue>> = { touchdown: "peak", "defensive-touchdown": "peak", "return-touchdown": "peak", safety: "peak", interception: "turn", fumble: "turn", downs: "turn", flag: "flag", timeout: "timeout", "red-zone": "red", sack: "blow", "big-play": "rise", "first-down": "step", "field-goal": "rise", "missed-field-goal": "fall", final: "end", lead: "rise", takeover: "rise", ruling: "slide" };
/** Every few frames is enough: what is between them is a transition in the CSS. */
const STEP = 90;
export function useAir(pack: AirPack, el: RefObject<HTMLElement | null>, bug: BugState, event: { id: number; payload: BugEvent } | null, reduced: boolean, opening?: boolean) {
  const heat = useRef<Heat>(COLD), was = useRef<BugState | null>(null), board = useRef(bug);
  board.current = bug;
  useEffect(() => { warm(pack); return quiet; }, [pack]);
  useEffect(() => listen((worth, side) => { heat.current = stir(pack, heat.current, worth * 0.4, side); }), [pack]);
  useEffect(() => { if (opening) hit(pack, "start", say(pack, "open", 6)); }, [pack, opening]);
  const e = event?.payload;
  useEffect(() => {
    if (!e) return;
    heat.current = stir(pack, heat.current, WORTH[e.kind], e.side);
    const l = lineFor(e), cue = CUE[e.kind], heard = !!l && say(pack, l.on, l.rank);
    if (cue) hit(pack, cue, heard);
  }, [event?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const t = turnOf(was.current, bug);
    was.current = bug;
    if (t && !e) hit(pack, t === "two" ? "toll" : "red", say(pack, t, 4));
  }, [bug.down, bug.redZone, bug.twoMinute]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let last = performance.now(), tier = -1;
    const id = window.setInterval(() => {
      const x = el.current, at = performance.now(), secs = Math.min(2, (at - last) / 1000);
      last = at;
      if (!x || document.hidden) return;
      const h = (heat.current = cool(pack, heat.current, secs, tension(board.current))), beat = reduced ? 0 : Math.max(0, Math.sin((at / 1000) * Math.PI * 2 * (0.7 + h.heat * 1.1))) ** 6;
      x.style.setProperty("--heat", h.heat.toFixed(3));
      x.style.setProperty("--pull", h.pull.toFixed(3));
      x.style.setProperty("--beat", beat.toFixed(3));
      // Nobody talking: the crowd's own murmur, as big as the game is hot.
      const talk = voiceLevel(), hum = reduced ? 0.2 : (0.1 + 0.32 * h.heat) * (0.6 + 0.4 * Math.sin(at / 210) * Math.sin(at / 83));
      x.style.setProperty("--voice", Math.max(talk, hum).toFixed(3));
      const now = tierOf(h.heat);
      if (now !== tier) { if (now === 3 && tier >= 0) hit(pack, "peak"); tier = now; x.dataset.tier = String(now); }
    }, STEP);
    return () => window.clearInterval(id);
  }, [pack, el, reduced]);
}
