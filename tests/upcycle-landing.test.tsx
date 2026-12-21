import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { UpcycleDetail } from "../src/games/upcycle/landing/UpcycleDetail";
import { UpcycleLogo } from "../src/games/upcycle/landing/UpcycleLogo";

const html = (el: ReturnType<typeof createElement>) => renderToString(el).replace(/<!-- -->/g, "");

describe("UPCYCLE landing page", () => {
  const page = html(createElement(UpcycleDetail, { onBack: () => {}, onPlay: () => {} }));
  it("has the pitch, save note, how-to section and five cards", () => {
    expect(page).toContain("Start with a bent penny in a rainy alley and climb 50 industries across 10 Acts to the edge of space. Automate every floor, ride the market bubbles, and liquidate the entire universe.");
    expect(page).toContain("Play opens your three save slots. Autosaves stay in this browser; export any save to .json anytime.");
    expect(page).toContain("HOW UPCYCLE WORKS");
    for (const h of ["SCAVENGE", "ESCALATE", "AUTOMATE", "LIQUIDATE", "SAVES &amp; NG+"]) expect(page).toContain(h);
    expect(page).toContain('aria-label="Play UPCYCLE"');
    expect(page).toContain("Acts &amp; Roadmap");
  });
  it("still logo has seven letter groups (reduced-motion snapshot)", () => {
    const logo = html(createElement(UpcycleLogo, { still: true }));
    expect(logo.match(/data-letter="/g)).toHaveLength(7);
    expect(logo).toContain('aria-label="UPCYCLE"');
    expect(logo).toMatchSnapshot();
  });
});
