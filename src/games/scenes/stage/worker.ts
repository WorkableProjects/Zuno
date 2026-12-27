import { startStage, type FromPage } from "./stage";

/** Draws the scenes away from the page, so that a picture never holds up a press. */
const stage = startStage((f) => (typeof requestAnimationFrame === "function" ? requestAnimationFrame(f) : (setTimeout(() => f(performance.now()), 16) as unknown as number)), (m) => postMessage(m));
onmessage = (e: MessageEvent<FromPage>) => stage(e.data);
