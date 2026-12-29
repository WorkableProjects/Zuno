/**
 * Standalone visual & walking test harness for R01c (not linked, not in production build).
 * Uses fixtures from ui/fixtures.ts and wires createStage() directly with WASD/arrows,
 * mouse drag/pointer lock look, E use/stepUp, Escape step back, and V walk/overview.
 * Query flags: ?mode=walk|overview &era=1|2 &bench=empty|half|closed|running|noboot
 *              &step=server|model|thermostat|oldLaptop &plot=1 &reduced=1
 */
import "@fontsource-variable/figtree";
import "@fontsource-variable/saira/wdth.css";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import type { CaWalkStage, PickTarget, Reach, ViewMode } from "../field3d/api";
import { createStage } from "../field3d/stage";
import type { EraId } from "../types";
import { createFixturePulse, createFixtureView } from "../ui/fixtures";

type BenchPreset = "running" | "empty" | "half" | "closed" | "noboot" | "openfull";

function applyBenchPreset(view: ReturnType<typeof createFixtureView>, preset: BenchPreset) {
  if (!view.bench) return view;
  const s = view.bench.server;
  if (preset === "empty") {
    s.closed = false;
    s.powered = false;
    s.lastBoot = null;
    s.paste = null;
    s.slots = {
      chassis: s.slots.chassis,
      board: null,
      processor: null,
      cooler: null,
      psu: null,
      network: null,
      cable: null,
      memory: [],
      accelerator: [],
      drive: [],
    };
    view.bench.fanLoad = 0;
    view.bench.problems = ["noBoard"];
  } else if (preset === "half") {
    s.closed = false;
    s.powered = false;
    s.lastBoot = null;
    s.paste = 0.72;
    s.slots.cooler = null;
    s.slots.accelerator = [];
    s.slots.drive = [];
    s.cables.drivePower.plugged = false;
    s.cables.driveData.plugged = false;
    view.bench.fanLoad = 0;
    view.bench.problems = ["noCooler", "noDrive"];
  } else if (preset === "noboot") {
    s.closed = false;
    s.powered = true;
    s.lastBoot = "noMemory";
    s.slots.memory = [];
    view.bench.fanLoad = 0.25;
    view.bench.problems = ["noMemory"];
  } else if (preset === "openfull") {
    s.closed = false;
    s.powered = true;
    s.lastBoot = "ok";
    s.paste = 0.92;
    view.bench.fanLoad = 0.95;
    view.bench.problems = [];
  } else if (preset === "closed") {
    s.closed = true;
    s.powered = false;
    s.lastBoot = null;
    view.bench.fanLoad = 0;
    view.bench.problems = [];
  } else {
    s.closed = true;
    s.powered = true;
    s.lastBoot = "ok";
    view.bench.fanLoad = 0.92;
    view.bench.problems = [];
  }
  return view;
}

function labelForTarget(t: PickTarget): string {
  switch (t.kind) {
    case "server":
      return "Workbench · RIG 01";
    case "powerButton":
      return "Power button";
    case "slot":
      return `Slot · ${t.slot}`;
    case "cable":
      return `Cable · ${t.run}`;
    case "model":
      return "Model core";
    case "plot":
      return `Plot · ${t.plotId}`;
    case "note":
      return "Checklist note";
    case "secret":
      if (t.secret === "oldLaptop") return "Old computer";
      if (t.secret === "thermostat") return "Thermostat";
      if (t.secret === "basement") return "Breaker panel";
      return t.secret;
    default:
      return t.kind;
  }
}

function RoomHarness() {
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<CaWalkStage | null>(null);
  const [reach, setReach] = useState<Reach | null>(null);
  const [mode, setMode] = useState<ViewMode>("walk");
  const [benchPreset, setBenchPreset] = useState<BenchPreset>(() => {
    const p = new URLSearchParams(location.search).get("bench");
    if (p === "empty" || p === "half" || p === "closed" || p === "noboot" || p === "openfull") return p;
    return "running";
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const params = new URLSearchParams(location.search);
    const eraNum = (Number(params.get("era") ?? 1) >= 2 ? 2 : 1) as EraId;
    const startMode: ViewMode = params.get("mode") === "overview" ? "overview" : "walk";
    const reduced = params.has("reduced");
    const stepParam = params.get("step");

    const stage = createStage();
    stageRef.current = stage;
    stage.mount(host);
    stage.setReducedMotion(reduced);

    const view = applyBenchPreset(createFixtureView({ era: eraNum, scale: "bench" }), benchPreset);
    stage.setView(view);
    stage.pulse(createFixturePulse(view));

    if (startMode === "overview") {
      stage.setMode("overview");
      setMode("overview");
    }
    if (params.has("plot")) {
      stage.event({ type: "plot", plotId: "plot-east" });
    }
    if (stepParam === "server") stage.stepUp({ kind: "server", serverUid: 1 });
    else if (stepParam === "model") stage.stepUp({ kind: "model" });
    else if (stepParam === "thermostat") stage.stepUp({ kind: "secret", secret: "thermostat" });
    else if (stepParam === "oldLaptop") stage.stepUp({ kind: "secret", secret: "oldLaptop" });

    const unsubReach = stage.onReach(setReach);

    // Expose stage handle strictly on the dev harness page for scripted lap tests.
    (window as unknown as { __caRoom?: unknown }).__caRoom = {
      stage,
      setPreset: (next: BenchPreset) => {
        setBenchPreset(next);
        const v = applyBenchPreset(createFixtureView({ era: eraNum, scale: "bench" }), next);
        stage.setView(v);
        stage.pulse(createFixturePulse(v));
      },
      walkTo: (t: PickTarget) => stage.walkTo(t),
      stepUp: (t: PickTarget | null) => stage.stepUp(t),
      setMode: (m: ViewMode) => {
        stage.setMode(m);
        setMode(m);
      },
    };

    const onResize = () => stage.resize(host.clientWidth, host.clientHeight);
    window.addEventListener("resize", onResize);

    // Keyboard movement + look + shortcuts
    const held = new Set<string>();
    const syncStride = () => {
      let r = 0;
      let f = 0;
      if (held.has("KeyD") || held.has("ArrowRight")) r += 1;
      if (held.has("KeyA") || held.has("ArrowLeft")) r -= 1;
      if (held.has("KeyW") || held.has("ArrowUp")) f += 1;
      if (held.has("KeyS") || held.has("ArrowDown")) f -= 1;
      stage.setStride(r, f, held.has("ShiftLeft") || held.has("ShiftRight"));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "KeyV") {
        const next: ViewMode = stage.walkState().mode === "walk" ? "overview" : "walk";
        stage.setMode(next);
        setMode(next);
        return;
      }
      if (e.code === "Escape") {
        if (stage.walkState().station) stage.stepUp(null);
        return;
      }
      if (e.code === "KeyE") {
        const cur = stage.reach();
        if (cur) stage.stepUp(cur.target);
        else if (stage.walkState().station) stage.stepUp(null);
        return;
      }
      held.add(e.code);
      syncStride();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      held.delete(e.code);
      syncStride();
    };
    const onBlur = () => {
      held.clear();
      stage.release();
    };

    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (document.pointerLockElement === host) {
        stage.look(e.movementX, e.movementY);
        return;
      }
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      if (stage.walkState().mode === "overview") stage.orbit(dx, dy);
      else stage.look(dx, dy);
    };
    const onUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      if (stage.walkState().mode === "overview") stage.zoom(e.deltaY > 0 ? 0.9 : 1.11);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    host.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    host.addEventListener("wheel", onWheel, { passive: true });

    return () => {
      unsubReach();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      host.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      host.removeEventListener("wheel", onWheel);
      delete (window as unknown as { __caRoom?: unknown }).__caRoom;
      stage.dispose();
      stageRef.current = null;
    };
  }, []);

  const toggleMode = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const next: ViewMode = mode === "walk" ? "overview" : "walk";
    stage.setMode(next);
    setMode(next);
  };

  return (
    <div style={{ position: "fixed", inset: 0 }}>
      <div ref={hostRef} style={{ position: "absolute", inset: 0, touchAction: "none" }} />

      {/* Subtle crosshair when walking */}
      {mode === "walk" && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: 6,
            height: 6,
            marginLeft: -3,
            marginTop: -3,
            borderRadius: 99,
            background: reach ? "#B8743A" : "rgba(21,34,43,0.45)",
            border: "1px solid rgba(245,242,234,0.85)",
            pointerEvents: "none",
          }}
        />
      )}

      {/* Minimal enamel bar for testing views */}
      <div
        style={{
          position: "absolute",
          top: 12,
          left: 12,
          display: "flex",
          gap: 6,
          alignItems: "center",
          padding: "6px 10px",
          background: "#F5F2EA",
          color: "#15222B",
          border: "1px solid rgba(21,34,43,0.28)",
          borderRadius: 3,
          fontSize: 12,
          fontWeight: 600,
          boxShadow: "0 2px 6px rgba(21,34,43,0.12)",
        }}
      >
        <span>Cold Aisle Room</span>
        <button type="button" onClick={toggleMode} style={btnStyle}>
          {mode === "walk" ? "Overview (V)" : "Walk (V)"}
        </button>
        <button type="button" onClick={() => stageRef.current?.stepUp({ kind: "server", serverUid: 1 })} style={btnStyle}>
          Bench
        </button>
        <button type="button" onClick={() => stageRef.current?.stepUp(null)} style={btnStyle}>
          Back
        </button>
      </div>

      {/* Reach prompt */}
      {reach && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            bottom: 24,
            transform: "translateX(-50%)",
            padding: "6px 12px",
            background: "#15222B",
            color: "#F5F2EA",
            border: "1px solid #B8743A",
            borderRadius: 3,
            fontSize: 13,
            fontWeight: 600,
            pointerEvents: "none",
          }}
        >
          [E] {labelForTarget(reach.target)}
        </div>
      )}
    </div>
  );
}

const btnStyle: React.CSSProperties = {
  background: "#DCE3E6",
  color: "#15222B",
  border: "1px solid rgba(21,34,43,0.22)",
  borderRadius: 2,
  padding: "3px 8px",
  fontSize: 11,
  fontWeight: 600,
  cursor: "pointer",
};

createRoot(document.getElementById("root")!).render(<RoomHarness />);
