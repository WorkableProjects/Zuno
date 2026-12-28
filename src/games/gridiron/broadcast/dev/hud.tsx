/** Dev only: the passing meter and the control sheets on their own. ?hud=1&kind=xbox */
import type { Root } from "react-dom/client";
import { PlayHud } from "../../control/PlayHud";
import { ControlSheets } from "../../control/Controls";
import { PadCard, PadSquare } from "../../control/PadBadge";
import { PadFor } from "../../control/Glyph";
import type { LiveState } from "../../sim/play/manual";

export function hud(root: Root, q: URLSearchParams) {
  const kind = q.get("kind") === "xbox" ? "xbox" : "ps", state: LiveState = { me: 0, locked: false, sheet: "passing", set: false, menu: null, targets: [], buttons: [], art: false, power: Number(q.get("power") ?? 0.42), gold: 0.11, timing: q.has("said") ? "Perfect bullet" : null, note: "", hint: "", boot: null, lit: null, changed: 0 };
  root.render(
    <div className="gr-app"><div className="gr-gameday gd" style={{ background: "#2f6b3a", height: "100vh" }}>
      <PadFor.Provider value={kind}>
        {q.has("sheet") ? <ControlSheets at="passing" onClose={() => {}} /> : <PlayHud state={state} name="J. Allen" num={17} pos="QB" clock={null} hints defense={false} onSheets={() => {}} setup={{ side: 0, audibles: [], defAudibles: [], covers: [], subs: [], clock: 25 }} plan={{ players: [] } as never} names={[]} />}
      </PadFor.Provider>
      {q.has("card") && <div style={{ position: "relative", width: 640, height: 200, margin: 40 }}><PadSquare /><PadCard /></div>}
    </div></div>,
  );
}
