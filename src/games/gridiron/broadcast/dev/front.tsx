/** Dev only: the way in (`?front`) and the screen before a game (`?matchup`, with `&away` to be the visitors). */
import { Suspense, lazy } from "react";
import type { Root } from "react-dom/client";
import type { Career } from "../../gmTypes";
import { Saves } from "../../shell/Saves";
import { uiSize } from "../../shell/size";
import { Ctx } from "../../screens/ui";
import { gameFontStyle } from "../../../gameFont";

const Matchup = lazy(() => import("../../shell/Matchup"));
export function front(root: Root, q: URLSearchParams, c: Career) {
  const ctx = { c, update: () => draw() } as never;
  const draw = () => root.render(
    <div className="gr-app" style={gameFontStyle("gridiron")}>
      <Ctx.Provider value={ctx}>
        <div className="gx-root">{q.has("matchup") ? <Suspense fallback={null}><div className="gx gx-over" data-size={uiSize()}><Matchup game={c.schedule[0]} side={q.has("away") ? 1 : 0} onPick={() => undefined} onClose={() => undefined} /></div></Suspense>
          : <Saves file={{ content: {} } as never} onExit={() => undefined} onRoad={() => undefined} onShop={() => undefined} onLoad={() => undefined} />}</div>
      </Ctx.Provider>
    </div>);
  draw();
}
