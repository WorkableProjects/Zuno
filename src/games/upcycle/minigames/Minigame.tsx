import { useState } from "react";
import { HoldInZone } from "./HoldInZone";
import { MarketExit } from "./MarketExit";
import { RatioDial } from "./RatioDial";
import { ScatterTap } from "./ScatterTap";
import { ScratchReveal } from "./ScratchReveal";
import { SortQueue } from "./SortQueue";
import { StageBuild } from "./StageBuild";
import { SweepDrag } from "./SweepDrag";
import { TimingBand } from "./TimingBand";
import { McShell, makeMeta, useCooldown, useEdge } from "./art";
import type { MinigameProps } from "./types";
import "./minigames.css";

/** Finale (Industry 50, "special"): a plain press-and-release control. */
function Fallback(p: MinigameProps) {
  const { industry, accent, disabled, reducedMotion, assist, input, onAction } = p;
  const cd = useCooldown(0.6);
  const [status, setStatus] = useState("");
  const work = () => {
    if (disabled || !cd()) return;
    setStatus("Worked the floor");
    onAction({ quality: 0.5, meta: makeMeta(assist) });
  };
  useEdge(input.spacePresses, !disabled, work);
  return (
    <McShell industry={industry} archetype={industry.archetype} accent={accent} disabled={disabled} reducedMotion={reducedMotion} help="Press Space or the button to work the floor" status={status} extraClass="up-mg-fallback">
      <div className="up-mg-fallback-box">
        <button type="button" className="up-mg-btn up-mg-work" onClick={work}>Work the floor</button>
      </div>
    </McShell>
  );
}

export function Minigame(props: MinigameProps) {
  switch (props.industry.archetype) {
    case "scatter_tap": return <ScatterTap {...props} />;
    case "sweep_drag": return <SweepDrag {...props} />;
    case "sort_queue": return <SortQueue {...props} />;
    case "scratch_reveal": return <ScratchReveal {...props} />;
    case "market_exit": return <MarketExit {...props} />;
    case "timing_band": return <TimingBand {...props} />;
    case "hold_in_zone": return <HoldInZone {...props} />;
    case "ratio_dial": return <RatioDial {...props} />;
    case "stage_build": return <StageBuild {...props} />;
    default: return <Fallback {...props} />;
  }
}
