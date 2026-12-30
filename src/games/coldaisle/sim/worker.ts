import type { Action } from "./api";
import type { GameState } from "../types";
import { act, step, pulse, view } from "./index";
import type { Pulse, SimEvent, View } from "./api";
type Request = { type: "init" | "load"; state: GameState } | { type: "snapshot"; id: number } | { type: "act"; id: number; action: Action };
const scope = self as unknown as { onmessage: ((event: MessageEvent<Request>) => void) | null; postMessage: (message: unknown) => void };
let state: GameState | null = null;
let running = false;
let lastTime = 0;
let accumulated = 0;
function beat(): void {
  if (!running || !state) return;
  const now = performance.now();
  const speed = state.godMode?.speed ?? 1;
  if (lastTime > 0) accumulated += Math.min(0.25, Math.max(0, (now - lastTime) / 1000)) * speed;
  lastTime = now;
  const maxTicks = speed > 1 ? Math.min(200, speed * 2) : 2;
  let ticks = Math.min(maxTicks, Math.floor(accumulated / 0.1));
  const events: SimEvent[] = [];
  while (ticks-- > 0) {
    accumulated -= 0.1;
    events.push(...step(state));
  }
  if (state.clock.tick > 0) {
    const message: { type: "tick"; pulse: Pulse; view?: View; events: SimEvent[]; state: GameState } = {
      type: "tick",
      pulse: pulse(state),
      events,
      state,
    };
    if (state.clock.tick % 3 === 0) message.view = view(state);
    scope.postMessage(message);
  }
  setTimeout(beat, 100);
}
scope.onmessage = (event): void => {
  const msg=event.data;
  if(msg.type==="init"||msg.type==="load"){state=msg.state;lastTime=performance.now();accumulated=0;if(!running){running=true;setTimeout(beat,100);}return;}
  if (msg.type === "snapshot") {
    if (state) scope.postMessage({ id: msg.id, type: "snapshot", state });
    return;
  }
  if(msg.type!=="act"||!state)return;
  const out=act(state,msg.action);
  scope.postMessage({id:msg.id,type:"action",result:out.result,events:out.events,pulse:pulse(state),view:view(state),state});
};
