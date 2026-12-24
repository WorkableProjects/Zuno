/** Which network draws which transition and celebration. */
import type { NetworkId } from "../networks/networks";
import type { Moment } from "./bursts";
import { clamp, type Cover, type Ctx, type Kit } from "./covers";
import { FRESH_BURST, FRESH_COVER, type Burst } from "./freshfx";
import { OLD_BURST, OLD_COVER } from "./netfx";

import type { Station } from "../networks/stations";
import { TV_BURST, TV_COVER } from "./tvfx";

type Own = Exclude<NetworkId, "zuno"> | Station;
export const NET_COVER: Record<Own, Cover> = { ...OLD_COVER, ...FRESH_COVER, ...TV_COVER };
const BURST: Record<Own, Burst> = { ...OLD_BURST, ...FRESH_BURST, ...TV_BURST };
/** One frame of a celebration, `t` seconds in, `end` seconds long. */
export function drawNetBurst(net: Own, c: Ctx, m: Moment, t: number, end: number, k: Kit) {
  BURST[net](c, m, t, clamp(t / 0.3) * clamp((end - t) / 0.9), k);
}
