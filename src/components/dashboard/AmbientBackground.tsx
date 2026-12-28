import { memo, startTransition, useEffect, useMemo, useRef, useState } from "react";
import type { BackgroundPreset } from "../../game-files/schema/common";
import { GradientField, scenePalette } from "../backdrop/GradientField";
import { Parts3D } from "../backdrop/Parts3D";
import { ZunoField } from "../backdrop/ZunoField";
import { GridironLive } from "../../games/scenes/GridironLive";
import { StageScene } from "../../games/scenes/StageScene";
import { getSceneDir } from "../console/motion";
import { freezeBackdrop } from "../../lib/motionGovernor";
import "./backdrop.css";

export interface BackdropSpec {
  /** Changes whenever the picture should change. */
  key: string;
  cover: string | null;
  accent: string;
  preset: BackgroundPreset;
  /** Optional engine artwork drawn into the generated scene. */
  artwork: "board" | "cards" | "statements" | "hands" | "deck" | "sketch" | "survey" | null;
  /** A picture of its own instead of the generated one: Zuno's field, or the animated scene of a game (its game type). */
  scene?: string;
}

/** The backdrop of the home screen when no game is chosen, and of every page that belongs to Zuno itself. */
export const ZUNO_BACKDROP: BackdropSpec = { key: "zuno", cover: null, accent: "#ff8a66", preset: "horizon", artwork: null, scene: "zuno" };

/** Generated scene: the 3D gradient field, with engine parts layered on top. */
function Scene({ accent, preset, artwork }: Pick<BackdropSpec, "accent" | "preset" | "artwork">) {
  const palette = useMemo(() => scenePalette(accent), [accent]);
  return (
    <>
      <GradientField accent={accent} preset={preset} />
      {artwork && <Parts3D kind={artwork} palette={palette} />}
    </>
  );
}

/** When the scene is held still, what has just arrived is pinned at its first pose too, so it costs one flat layer instead of a dozen paused ones. */
function useHeldStill(changed: unknown) {
  useEffect(() => {
    const d = document.documentElement.dataset;
    if (d.motionAuto !== "still" && d.motion !== "off") return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(freezeBackdrop);
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [changed]);
}

const Layer = memo(function Layer({ spec, gate, paused }: { spec: BackdropSpec; gate: boolean; paused: boolean }) {
  const [coverState, setCoverState] = useState<"loading" | "ready" | "failed">("loading");
  const [dir] = useState(getSceneDir);
  if (spec.scene === "zuno") return <div className="bg-layer"><ZunoField gate={gate} /></div>;
  if (spec.scene) return (
    <div className="bg-layer is-stage" style={{ "--game": spec.accent, "--dir": dir } as React.CSSProperties}>
      <div className="bg-slide">
        <StageScene game={spec.scene} paused={paused} />
        {spec.scene === "gridiron" && <GridironLive />}
      </div>
      <div className="bg-near" />
    </div>
  );
  return (
    <div className="bg-layer">
      {/* The generated scene always sits underneath, so a slow or broken
          cover image never leaves an empty or broken frame. */}
      <Scene accent={spec.accent} preset={spec.preset} artwork={spec.cover && coverState === "ready" ? null : spec.artwork} />
      {spec.cover && coverState !== "failed" && (
        <img
          className={`bg-cover${coverState === "ready" ? " is-ready" : ""}`}
          src={spec.cover}
          alt=""
          decoding="async"
          onLoad={() => setCoverState("ready")}
          onError={() => setCoverState("failed")}
        />
      )}
    </div>
  );
});

const FADE_MS = 360;
const SETTLE_MS = 40;

/**
 * Full-screen artwork behind the whole app. Crossfades between games, keeps
 * at most two layers alive, and always lets the latest focused game win.
 */
export function AmbientBackground({ spec, dim, paused = false, gate = false }: { spec: BackdropSpec; dim: boolean; paused?: boolean; /** The profile screen is up: Zuno's field takes its light. */ gate?: boolean }) {
  const [layers, setLayers] = useState<BackdropSpec[]>([spec]);
  const root = useRef<HTMLDivElement>(null);
  const [lingered, setLingered] = useState(false);

  useEffect(() => {
    // A game's scene is a picture that is ready: it comes at once.
    // Anything else waits a beat, so racing across the rail does not start a fade per tile.
    // In pieces: a scene is hundreds of shapes, and the page over it is moving.
    const swap = () =>
      startTransition(() => setLayers((prev) => {
        const top = prev[prev.length - 1];
        return top.key === spec.key ? prev : [top, spec];
      }));
    // While the PLAY launch overlay covers the screen the new scene would only be built behind it
    // and compete with the overlay for frames, so it is brought in once the launch has finished.
    const now = !!spec.scene && spec.scene !== "zuno";
    const launching = () => document.documentElement.hasAttribute("data-launching");
    let settle = 0;
    const onEnd = () => {
      settle = window.setTimeout(swap, SETTLE_MS);
    };
    if (launching()) window.addEventListener("zuno:launch-end", onEnd, { once: true });
    else if (now) setLayers((prev) => { const top = prev[prev.length - 1]; return top.key === spec.key ? prev : [top, spec]; });
    else settle = window.setTimeout(swap, SETTLE_MS);
    return () => {
      window.clearTimeout(settle);
      window.removeEventListener("zuno:launch-end", onEnd);
    };
  }, [spec]);

  // The scene grows richer the longer it stays on screen. Time only, never the pointer.
  useEffect(() => {
    setLingered(false);
    const t = window.setTimeout(() => setLingered(true), 12000);
    return () => window.clearTimeout(t);
  }, [spec.key]);

  useHeldStill(layers);

  useEffect(() => {
    if (layers.length < 2) return;
    const done = window.setTimeout(() => setLayers((prev) => prev.slice(-1)), FADE_MS + 40);
    return () => window.clearTimeout(done);
  }, [layers]);

  // The one that is left goes the way the new one pushes it.
  return (
    <div ref={root} style={{ "--next-dir": getSceneDir() } as React.CSSProperties} className={`backdrop${dim ? " is-dim" : ""}${lingered ? " is-lingering" : ""}${paused ? " is-paused" : ""}${gate ? " is-gate" : ""}`} aria-hidden="true">
      <div className="bg-parallax">
        {layers.map((l) => (
          <Layer key={l.key} spec={l} gate={gate} paused={paused} />
        ))}
      </div>
      <div className="backdrop-drift" />
      <div className="backdrop-grain" />
      <div className="backdrop-scrim" />
      <div className="backdrop-dim" />
    </div>
  );
}
