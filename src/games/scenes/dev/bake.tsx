/** The page scripts/bake-scenes.mjs takes its pictures from: one drawing, at rest, at 1600 by 900. ?scene=<id>&light=1 */
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { scenePalette } from "../../../components/backdrop/GradientField";
import { Parts3D } from "../../../components/backdrop/Parts3D";
import { listEngines } from "../../registry";
import { KithwardVista } from "../../kithward/KithwardVista";
import { TidewaterVista } from "../../tidewater/TidewaterVista";
import { ColdAisleVista } from "../../coldaisle/ColdAisleVista";
import { GameScene } from "../GameScene";
import { paint, vignette, type Baked } from "../stage/painter";
import { SCENES } from "../stage/table";
import "../../../styles/tokens.css";
import "../../../styles/base.css";
import "@fontsource/anton/latin-400.css";

const q = new URLSearchParams(location.search), id = q.get("scene") ?? "jeopardy", light = q.has("light");
document.documentElement.dataset.theme = light ? "light" : "dark";
const [game, ...rest] = id.split("-"), variant = rest.join("-");
const engine = listEngines().find((e) => e.gameType === game);
const accent = engine?.appearance.accentColor ?? "#F06A9A";
const root = document.getElementById("root")!;
root.style.setProperty("--game", accent);
flushSync(() => createRoot(root).render(
  <div className="bg-scene">
    {game === "tidewater" ? <TidewaterVista scene={variant} /> : game === "kithward" ? <KithwardVista scene={variant} /> : game === "coldaisle" ? <ColdAisleVista /> : <GameScene game={id} light={light} />}
    {engine?.artwork && <Parts3D kind={engine.artwork} palette={scenePalette(accent)} />}
  </div>,
));
const make = (w: number, h: number) => { const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h }); return { canvas, g: canvas.getContext("2d")! }; };
Object.assign(window, {
  sceneOf: () => SCENES[id],
  /** The picture the page puts up first: exactly what the painter draws at time 0. */
  still: async (base: string, sheet: string | null, baked: Baked, w: number, h: number, quality: number) => {
    const load = (src: string) => new Promise<HTMLImageElement>((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
    const { canvas, g } = make(w, h), scene = SCENES[id];
    paint(g, w, h, { scene, base: await load(base), sheet: sheet ? await load(sheet) : null, vig: vignette(scene, light, make), cuts: baked.cuts }, { t: 0, px: 0, py: 0, hour: 12, light, few: false, mine: { count: 0 } });
    return canvas.toDataURL("image/webp", quality);
  },
  ready: true,
});
