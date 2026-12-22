/** The live stadium behind Gridiron GM's Play button. Loaded on its own, so three.js never joins the start-up code. */
import type { Shot } from "../../gridiron/field3d/cameras";
import { FilmPlayer, loadModels } from "../../gridiron/field3d/film";
import { kitOf } from "../../gridiron/field3d/kit";
import type { StadiumTeam } from "../../gridiron/field3d/look";
import { FieldStage } from "../../gridiron/field3d/stage";
import { heroPlay, LENGTH, LOS, MID, STILL_AT } from "./heroPlay";

const HOME: StadiumTeam = { id: 7, city: "Zuno", name: "Gridiron", abbr: "ZG", colors: ["#0f5c38", "#f2b431"], logo: { shape: "shield", glyph: "ZG" }, market: "Large" };
const AWAY: StadiumTeam = { id: 8, city: "River City", name: "Anchors", abbr: "RCA", colors: ["#8f2630", "#e9eae5"], logo: { shape: "diamond", glyph: "RC" }, market: "Medium" };

export interface HeroOptions {
  /** One picture and no movement. */
  still: boolean;
  /** The first picture is on the canvas. */
  onReady: () => void;
  onLost: () => void;
}

/** Starts the play in `host`. Resolves to the function that takes it all down again. */
export async function startHero(host: HTMLElement, o: HeroOptions): Promise<() => void> {
  const [model, ball] = await loadModels();
  if (!host.isConnected) return () => {};
  const canvas = document.createElement("canvas");
  host.appendChild(canvas);
  const small = matchMedia("(max-width: 760px)").matches;
  const stage = new FieldStage(canvas, { home: HOME, away: AWAY, seed: 7, timeOfDay: "night", quality: small ? "low" : "auto", onLost: o.onLost });
  const film = new FilmPlayer(stage, model, ball, [{ ...kitOf(HOME.colors, false), crest: HOME }, { ...kitOf(AWAY.colors, true), crest: AWAY }], ["hero-home", "hero-away"]);
  film.load({ key: "hero", log: heroPlay(), snap: 0, plan: null, dir: 1, los: 35, ballY: 80 / 3, sides: [0, 1] }, false);

  let t = o.still ? STILL_AT : 0;
  let frame = 0;
  let last = 0;
  let seen = true;

  /** Behind and beside the offense, drifting a little and leaning after the ball. */
  const shot = (): Shot => {
    const follow = Math.min(1, Math.max(0, (t - 2.8) / 2.6));
    const ease = follow * follow * (3 - 2 * follow);
    const drift = o.still ? 0 : Math.sin((t / LENGTH) * Math.PI * 2);
    const tall = stage.aspect < 0.9;
    return {
      eye: [LOS - 17 + ease * 6, tall ? 8.5 : 5.6 + drift * 0.3, MID + 9 + drift * 0.8],
      target: [LOS + 6 + ease * 11, 2.2, MID - 3 - ease * 2.5],
      fov: tall ? 66 : 40,
    };
  };
  /** Moves the picture off the words: right of them on wide screens, under them on tall ones. */
  const frameUp = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    const tall = w / h < 0.9;
    stage.camera.setViewOffset(w, h, tall ? 0 : -0.17 * w, tall ? -0.2 * h : -0.04 * h, w, h);
    stage.camera.updateProjectionMatrix();
  };
  const draw = (dt: number) => {
    film.pose(t);
    stage.render(shot(), dt);
  };
  const tick = (ms: number) => {
    frame = 0;
    const dt = last ? Math.min(0.1, (ms - last) / 1000) : 0;
    last = ms;
    t = (t + dt) % LENGTH;
    // Dips to the drawing between snaps, so the reset is not a jump.
    canvas.style.opacity = t > LENGTH - 0.35 || t < 0.25 ? "0.15" : "1";
    draw(dt);
    play();
  };
  const play = () => {
    if (o.still || frame || !seen || document.hidden) return;
    frame = requestAnimationFrame(tick);
  };
  const pause = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  };
  const visibility = () => (document.hidden ? pause() : play());
  stage.onResize = () => {
    frameUp();
    if (o.still) requestAnimationFrame(() => draw(0));
  };
  const watch = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (seen) play();
    else pause();
  });
  watch.observe(host);
  document.addEventListener("visibilitychange", visibility);
  frameUp();
  // Two pictures: lettering and textures arrive a moment after the first.
  draw(0);
  const settle = window.setTimeout(() => {
    draw(0);
    o.onReady();
    play();
  }, 350);

  return () => {
    pause();
    window.clearTimeout(settle);
    watch.disconnect();
    document.removeEventListener("visibilitychange", visibility);
    stage.onResize = null;
    film.dispose();
    stage.dispose();
    // Browsers keep only a few graphics contexts; the game about to start needs one.
    stage.renderer.forceContextLoss();
    canvas.remove();
  };
}
