/**
 * Standalone dev harness for Cold Aisle (not linked, not in the production build).
 * Query flags: ?era=1..10 &scale=bench|rack|... &theme=dark|light|vice|ocean|zuno-special|anthropical
 *              &view=title|slots|game &drawer=limits|bench &plot=1 &nowebgl=1 &reduced=1
 */
import "@fontsource-variable/figtree";
import "@fontsource-variable/saira/wdth.css";
import "../../../styles/tokens.css";
import "../../../styles/base.css";
import "../../../styles/themes.css";
import { createRoot } from "react-dom/client";
import { blankColdAisleFile } from "../../../game-files/schema/coldaisle";
import { THEMES } from "../../../app/themes";
import type { EraId, ScaleId } from "../types";
import { ColdAislePlay } from "../ColdAislePlay";

const params = new URLSearchParams(location.search);
const themeId = params.get("theme") ?? "light";
const theme = THEMES.find((t) => t.id === themeId) ?? THEMES[1];
document.documentElement.dataset.theme = theme.base;
if (theme.skin) document.documentElement.dataset.skin = theme.skin;
else delete document.documentElement.dataset.skin;
if (params.has("reduced")) document.documentElement.dataset.motion = "reduced";

const eraNum = Math.max(1, Math.min(10, Number(params.get("era") ?? 1) || 1)) as EraId;
const scale = (params.get("scale") ?? "bench") as ScaleId;
const view = params.get("view");
const initialScreen = view === "slots" ? "slots" : view === "title" ? "title" : "game";
const drawer = params.get("drawer");
const initialDrawer = drawer === "limits" ? "limits" : drawer === "bench" ? "bench" : "none";

createRoot(document.getElementById("root")!).render(
  <ColdAislePlay
    file={blankColdAisleFile()}
    onExit={() => {}}
    initialScreen={initialScreen}
    initialEra={eraNum}
    initialScale={scale}
    initialDrawer={initialDrawer}
    forceNoWebGL={params.has("nowebgl")}
    autoTriggerPlot={params.has("plot")}
  />,
);
