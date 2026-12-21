import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { QteOverlay } from "../src/games/upcycle/qte/QteOverlay";
import { QTE_FLOORS } from "../src/games/upcycle/upData";
import type { QteProps } from "../src/games/upcycle/qte/types";

const input: QteProps["input"] = { spaceHeld: false, spacePresses: 0, enterPresses: 0, arrow: { dir: null, presses: 0 }, shiftHeld: false, keyPresses: { key: "", n: 0 } };
const html = (el: ReturnType<typeof createElement>) => renderToString(el).replace(/<!-- -->/g, "");

describe("UPCYCLE QTE overlay renders", () => {
  for (const q of QTE_FLOORS) {
    for (const assist of [0, 1, 3] as const) {
      it(`${q.id} (${q.kind}, assist ${assist})`, () => {
        const out = html(createElement(QteOverlay, { qte: q, accent: "#E0A33A", reducedMotion: assist === 3, assist, input, onDone: () => {} }));
        expect(out).toContain(q.prompt.replace(/&/g, "&amp;"));
        expect(out).toContain("up-qte-secs");
        expect(out).toContain(assist === 1 ? "4.5s" : "3.0s");
        expect(out).toContain('role="alertdialog"');
        expect(out).not.toMatch(/undefined|NaN/);
      });
    }
  }
});
