import type { Metal } from "../../lib/customTrophies";

/**
 * The outline of each metal's trophy, in a square of 64. They can be told apart by shape alone, without color: bronze is small and
 * sturdy, silver tall with wide handles, gold has wings, platinum is cut like a crystal, the secret one is built of blocks, and God
 * has a halo.
 */
export interface MetalShape { /** Filled, back to front; `shade` picks its tone: 0 light, 1 body, 2 dark. */ parts: { d: string; shade: 0 | 1 | 2 }[]; /** Drawn as a line. */ lines: string[]; /** Where an emblem goes: middle and size. */ at: [number, number, number]; /** The light on it. */ shine: string }
export const SHAPES_OF: Record<Metal, MetalShape> = {
  bronze: {
    parts: [{ d: "M12 14h40v11c0 13-8 19-20 19S12 38 12 25z", shade: 1 }, { d: "M27 42h10v8H27z", shade: 2 }, { d: "M16 50h32q3 0 3 3v6H13v-6q0-3 3-3z", shade: 1 }, { d: "M9 10h46q2 0 2 2v3q0 2-2 2H9q-2 0-2-2v-3q0-2 2-2z", shade: 0 }],
    lines: [], at: [32, 27, 19], shine: "M16 20h5c0 9 1 14 5 19-7-3-10-9-10-19z",
  },
  silver: {
    parts: [{ d: "M20 4h24v20c0 10-4 16-12 18-8-2-12-8-12-18z", shade: 1 }, { d: "M29.5 41h5v10h-5z", shade: 2 }, { d: "M24 50h16q2 0 2.500 2l1.500 7H20l1.500-7q.5-2 2.500-2z", shade: 1 }, { d: "M18 3h28v4H18z", shade: 0 }],
    lines: ["M20 11C2 7 2 31 21 30", "M44 11C62 7 62 31 43 30"], at: [32, 21, 17], shine: "M23 9h4c0 14 0 22 3 29-5-3-7-9-7-16z",
  },
  gold: {
    parts: [{ d: "M17 14C9 8 4 8 0 9c2 3 3 4 5 5-2 0-3 0-5-.500 1 3.500 3 5.500 6 6.500-1.500.5-3 .5-4 .5 2 3 4 4.500 7 5-1 .8-2 1-3 1.200 3 3 8 3.300 13 1.300z", shade: 0 }, { d: "M47 14c8-6 13-6 17-5-2 3-3 4-5 5 2 0 3 0 5-.500-1 3.500-3 5.500-6 6.500 1.500.5 3 .5 4 .5-2 3-4 4.500-7 5 1 .8 2 1 3 1.200-3 3-8 3.300-13 1.300z", shade: 0 }, { d: "M14 6h36c0 21-5 33-18 36C19 39 14 27 14 6z", shade: 1 }, { d: "M29 41h6l1 9h-8z", shade: 2 }, { d: "M22 49h20l4 5v5H18v-5z", shade: 1 }, { d: "M13 4h38v4H13z", shade: 0 }],
    lines: [], at: [32, 22, 20], shine: "M18 10h5c0 12 2 21 6 28-8-5-11-15-11-28z",
  },
  platinum: {
    parts: [{ d: "M12 13L22 4h20l10 9-9 20-11 9-11-9z", shade: 1 }, { d: "M22 4l10 9-20 0z", shade: 0 }, { d: "M42 4L32 13h20z", shade: 2 }, { d: "M12 13h20v29L21 33z", shade: 1 }, { d: "M52 13H32v29l11-9z", shade: 2 }, { d: "M22 4h20l-10 9z", shade: 0 }, { d: "M29 40h6l2 11H27z", shade: 1 }, { d: "M20 50l5-3h14l5 3 3 9H17z", shade: 2 }, { d: "M20 50l5-3h7v12H17z", shade: 1 }],
    lines: [], at: [32, 24, 17], shine: "M15 15h7l3 16z",
  },
  secret: {
    parts: [{ d: "M12 6h40v8h-4v8h4v-4h6V8h-6V6H12v2H6v10h6v4h4v-8h-4z", shade: 2 }, { d: "M14 4h36v20h-4v8h-6v6h-4v4h-8v-4h-4v-6h-6v-8h-4z", shade: 1 }, { d: "M28 42h8v8h-8z", shade: 2 }, { d: "M20 50h24v4h4v6H16v-6h4z", shade: 1 }, { d: "M14 4h36v4H14z", shade: 0 }],
    lines: [], at: [32, 21, 18], shine: "M18 10h4v12h4v8h-4v-6h-4z",
  },
  god: {
    parts: [{ d: "M32 0l2.500 4.500L40 3l-2 4.500L43 10H21l5-2.500L24 3l5.500 1.500z", shade: 0 }, { d: "M14 14h36c0 18-5 27-18 30-13-3-18-12-18-30z", shade: 1 }, { d: "M14 16C6 12 2 14 0 17c5 0 6 3 7 6 2 5 6 8 12 8z", shade: 0 }, { d: "M50 16c8-4 12-2 14 1-5 0-6 3-7 6-2 5-6 8-12 8z", shade: 0 }, { d: "M29 43h6l1 8h-8z", shade: 2 }, { d: "M20 50h24l3 9H17z", shade: 1 }, { d: "M13 12h38v4H13z", shade: 0 }],
    lines: ["M20 7.500a12 3.600 0 1 0 24 0a12 3.600 0 1 0-24 0"], at: [32, 27, 18], shine: "M18 18h5c0 9 1 16 5 21-7-4-10-11-10-21z",
  },
};
