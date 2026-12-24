/** The sounds around the football are plain plans: finite, short, and different on every network. */
import { expect, it } from "vitest";
import { applausePlan, arrange, breakPlan, organPlan, sirenPlan, stompPlan } from "../src/games/gridiron/gmShowSfx";
import { getTheme, THEME_IDS } from "../src/games/gridiron/broadcast/themes";
import { NETWORK_IDS } from "../src/games/gridiron/broadcast/networks/networks";

it("has sane plans", () => {
  for (const plan of [breakPlan(), stompPlan(4), organPlan(2), sirenPlan(3), applausePlan(3)]) {
    expect(plan.length).toBeGreaterThan(4);
    for (const h of plan) {
      expect(h.at).toBeGreaterThanOrEqual(0);
      expect(h.at + h.len).toBeLessThan(8);
      expect(h.gain).toBeGreaterThan(0);
      expect(h.gain).toBeLessThanOrEqual(1);
      expect(h.f).toBeGreaterThan(30);
      expect(h.f).toBeLessThan(9000);
    }
  }
});
it("gives every season's tune to every network's own band", () => {
  for (const id of THEME_IDS) {
    const { sting } = getTheme(id);
    const all = NETWORK_IDS.map((n) => arrange(sting, n));
    expect(new Set(all.map((s) => s.voice)).size, id).toBe(10);
    for (const s of all) for (const [n, at, len] of s.notes) {
      const f = s.root * 2 ** (n / 12);
      expect(f, `${id} ${s.voice}`).toBeGreaterThan(40);
      expect(f, `${id} ${s.voice}`).toBeLessThan(6000);
      expect(at + len).toBeLessThan(9);
    }
  }
});
