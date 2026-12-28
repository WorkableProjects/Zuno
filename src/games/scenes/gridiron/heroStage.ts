/**
 * The night behind Gridiron GM's Play button: the ball waiting at midfield, the team coming out of the tunnel, and the
 * stadium from above. No football is played here. Loaded on its own, so three.js never joins the start-up code.
 */
import * as THREE from "three";
import type { Shot } from "../../gridiron/field3d/cameras";
import { Ceremony } from "../../gridiron/field3d/ceremony";
import { walkoutLength, type Man } from "../../gridiron/field3d/ceremonyPlan";
import { loadModels } from "../../gridiron/field3d/film";
import { kitOf } from "../../gridiron/field3d/kit";
import { FIELD, type StadiumTeam } from "../../gridiron/field3d/look";
import { FieldStage } from "../../gridiron/field3d/stage";

const HOME: StadiumTeam = { id: 7, city: "Zuno", name: "Gridiron", abbr: "ZG", colors: ["#1a2fd0", "#ffffff"], logo: { shape: "shield", glyph: "ZG" }, market: "Large" };
const AWAY: StadiumTeam = { id: 8, city: "River City", name: "Anchors", abbr: "RCA", colors: ["#0b1030", "#a9bcff"], logo: { shape: "diamond", glyph: "RC" }, market: "Medium" };

/** They burst out, line the way, then pour onto the field together. */
const TEAM: Man[] = [[12, 75, 222], [54, 74, 244], [87, 77, 252], [28, 71, 214], [11, 73, 196], [71, 78, 316], [91, 77, 272], [24, 71, 195], [55, 75, 306], [83, 72, 190], [97, 75, 308], [32, 73, 204], [66, 76, 314], [52, 74, 240], [18, 72, 188], [76, 78, 312], [41, 73, 210], [90, 76, 268]].map(([num, heightIn, weightLb]) => ({ num, heightIn, weightLb }));

/** The shots in order, in seconds. The picture dips to the drawing between them. */
const BALL = 7;
/** A little slower than life. */
const RATE = 0.78;
const RUN = walkoutLength(0) / RATE;
const SKY = 8;
const LENGTH = BALL + RUN + SKY;
/** For people who asked for no motion: the ball at midfield, under the lights. */
const STILL_AT = 4;
const DIP = 0.4;

export interface HeroOptions {
  /** One picture and no movement. */
  still: boolean;
  /** The first picture is on the canvas. */
  onReady: () => void;
  onLost: () => void;
}

/** Starts the night in `host`. Resolves to the function that takes it all down again. */
export async function startHero(host: HTMLElement, o: HeroOptions): Promise<() => void> {
  const [model, ball] = await loadModels();
  if (!host.isConnected) return () => {};
  const canvas = document.createElement("canvas");
  host.appendChild(canvas);
  const small = matchMedia("(max-width: 760px)").matches;
  const stage = new FieldStage(canvas, { home: HOME, away: AWAY, seed: 7, timeOfDay: "night", quality: "low", onLost: o.onLost });
  const show = new Ceremony(stage, model, [HOME, AWAY], [{ ...kitOf(HOME, false), crest: HOME }, { ...kitOf(AWAY, true), crest: AWAY }], ["hero-home", "hero-away"]);
  // The ball lies on the grass short of the crest, laces up.
  const rest: [number, number] = [FIELD.midX - 13, FIELD.midZ + 3];
  const kickoff = new THREE.Group();
  const leather = ball.clone();
  leather.traverse((x) => (x.castShadow = true));
  kickoff.add(leather);
  kickoff.position.set(rest[0], 0.086, rest[1]);
  kickoff.rotation.set(0, -1.05, 0);
  stage.add(kickoff);

  let t = o.still ? STILL_AT : 0;
  let frame = 0;
  let last = 0;
  let seen = true;

  const ease = (u: number) => u * u * (3 - 2 * u);
  /** Down on the grass beside the ball, sliding past it with the stands rising behind. */
  const byTheBall = (u: number): Shot => {
    const a = 2.55 + 0.42 * u, far = 1.5 - 0.35 * ease(u);
    return { eye: [rest[0] + Math.cos(a) * far, 0.34 + 0.16 * u, rest[1] + Math.sin(a) * far], target: [rest[0], 0.3, rest[1]], fov: stage.aspect < 0.9 ? 60 : 42 };
  };
  /** Out on the grass in front of the tunnel, giving ground and rising as they come. */
  const door = stage.stadium.rooms.spots.tunnel.eye;
  const mouth = [door[0] + 12.5, door[2] - 1.1];
  const atTheTunnel = (u: number): Shot => {
    const k = ease(u);
    return { eye: [mouth[0] + 17 + 17 * k, 2.3 + 4.2 * k, mouth[1] + 9 - 6 * k], target: [mouth[0] + 1 + 12 * k, 2.1 - 0.7 * k, mouth[1] + 0.5 + 3.5 * k], fov: stage.aspect < 0.9 ? 62 : 40 };
  };
  /** Over the near stand and down toward the field, the whole ground lit up. */
  const fromAbove = (u: number): Shot => {
    const a = 2.2 + 0.7 * u, far = 96 - 22 * ease(u);
    return { eye: [FIELD.midX + Math.cos(a) * far, 47 - 13 * ease(u), FIELD.midZ + Math.sin(a) * far * 0.72], target: [FIELD.midX, 4, FIELD.midZ], fov: stage.aspect < 0.9 ? 62 : 46 };
  };
  /** Moves the picture off the words: right of them on wide screens, under them on tall ones. */
  const frameUp = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    const tall = w / h < 0.9;
    stage.camera.setViewOffset(w, h, tall ? 0 : -0.17 * w, tall ? -0.2 * h : -0.04 * h, w, h);
    stage.camera.updateProjectionMatrix();
  };
  const draw = (dt: number) => {
    const out = t - BALL;
    if (out >= 0 && out < RUN) {
      if (!show.active) show.play({ key: 7, round: "BOWL", kind: "walkout", side: 0, stars: 0, men: TEAM, rate: 1 });
      show.update(dt * RATE);
      stage.render(atTheTunnel(out / RUN), dt);
      return;
    }
    if (show.active) show.clear();
    stage.render(out < 0 ? byTheBall(t / BALL) : fromAbove((out - RUN) / SKY), dt);
  };
  let slow = 0, gone = false;
  const tick = (ms: number) => {
    frame = 0;
    // A backdrop is never worth a page that does not answer. Still this slow at the lightest detail: the drawing takes over for good.
    slow = last && ms - last > 250 ? slow + 1 : 0;
    if (slow >= 8) { o.onLost(); stop(); return; }
    const dt = last ? Math.min(0.1, (ms - last) / 1000) : 0;
    last = ms;
    t = (t + dt) % LENGTH;
    // Dips to the drawing at each cut.
    const near = Math.min(...[0, BALL, BALL + RUN, LENGTH].map((cut) => Math.abs(t - cut)));
    canvas.style.opacity = near < DIP ? "0.12" : "1";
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
  // Two pictures: lettering and textures arrive a moment after the first. Both at the lightest detail, and the second one is timed: that
  // is the only honest answer to whether this device can carry a stadium. Where it cannot, the drawing stays and nobody sees any of this.
  draw(0);
  stage.wait();
  const settle = window.setTimeout(() => {
    const t0 = performance.now();
    draw(0);
    stage.wait();
    const cost = performance.now() - t0;
    if (cost > 140) { stop(); return; }
    if (!small) { stage.open(); draw(0); }
    o.onReady();
    play();
  }, 350);

  function stop() {
    if (gone) return;
    gone = true;
    pause();
    window.clearTimeout(settle);
    watch.disconnect();
    document.removeEventListener("visibilitychange", visibility);
    stage.onResize = null;
    show.dispose();
    stage.dispose();
    // Browsers keep only a few graphics contexts; the game about to start needs one.
    stage.renderer.forceContextLoss();
    canvas.remove();
  }
  return stop;
}
