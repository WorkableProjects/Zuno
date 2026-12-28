/** Where a scorebug that hangs at the top ends, in pixels from the top of the picture, as `--bug-low` on the game. Whatever else belongs up there (the control bar, the buttons of a controller, whose turn it is) starts under it. Measured, because a bug folds with the screen. */
import { useLayoutEffect, type RefObject } from "react";

const TOPS = ".xtw, .cl-box, .vi-hang, .ar-top";
export function useBugLow(root: RefObject<HTMLElement | null>, ...when: unknown[]) {
  useLayoutEffect(() => {
    const el = root.current, main = el?.querySelector<HTMLElement>(".gd-main");
    if (!el || !main) return;
    const read = () => {
      const box = main.getBoundingClientRect(), nb = main.querySelector('.nb[data-at="top"]');
      let low = 0;
      nb?.querySelectorAll(TOPS).forEach((x) => { const r = x.getBoundingClientRect(); if (r.height) low = Math.max(low, r.bottom - box.top); });
      // While the plays are being picked some of them wait at the bottom: then the top is free.
      const at = low > box.height * 0.6 ? 0 : Math.round(low);
      el.style.setProperty("--bug-low", `${at}px`);
      el.toggleAttribute("data-under", at > 0);
    };
    read();
    // Once more when it has finished coming in, and whenever the picture changes its size.
    const late = [400, 1600].map((ms) => window.setTimeout(read, ms)), eye = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(read);
    eye?.observe(main); main.querySelectorAll(TOPS).forEach((x) => eye?.observe(x));
    return () => { late.forEach((x) => window.clearTimeout(x)); eye?.disconnect(); };
  }, when); // eslint-disable-line react-hooks/exhaustive-deps
}
