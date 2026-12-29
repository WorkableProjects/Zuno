/**
 * Cold Aisle game root: manages title ⇄ slots ⇄ room, mounts the 3D stage (with an interactive
 * SVG fallback without WebGL2), wires pointer/touch/keyboard/pad input, autosave, and drawers.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { ColdAisleFile } from "../../game-files/schema/coldaisle";
import { isReducedMotion } from "../../lib/reducedMotion";
import { watchPads } from "../../lib/pads";
import { useSystemMenuOpen } from "../../lib/systemMenu";
import { gameFontStyle } from "../gameFont";
import type { CaStage, PickTarget } from "./field3d/api";
import { hasWebGL2 } from "./field3d/pace";
import { createStage } from "./field3d/stage";
import { defaultGameState, listSlots, loadSave, migrateSave, writeSave, type SlotInfo, type StoredSave } from "./persist/caSave";
import { useAutosave } from "./persist/useAutosave";
import type { View } from "./sim/api";
import type { EraId, ScaleId } from "./types";
import { ColdAisleVista } from "./ColdAisleVista";
import { createFixturePulse, createFixtureView, FIXTURE_TRAY_ITEMS } from "./ui/fixtures";
import { formatMoney } from "./ui/format";
import { BenchDrawer, LimitsDrawer } from "./ui/Drawers";
import { SlotPicker, TitleScreen } from "./ui/Front";
import { Hud } from "./ui/Hud";
import { PartCard, ToastRail, Tray, type ToastItem } from "./ui/primitives";
import "./coldaisle.css";

interface Props {
  file: ColdAisleFile;
  onExit: () => void;
  /** Optional initial overrides used by dev/index.html. */
  initialScreen?: Screen;
  initialEra?: EraId;
  initialScale?: ScaleId;
  initialDrawer?: DrawerKind;
  forceNoWebGL?: boolean;
  autoTriggerPlot?: boolean;
}

type Screen = "title" | "slots" | "game";
type DrawerKind = "none" | "limits" | "bench";

export function ColdAislePlay({
  file,
  onExit,
  initialScreen = "title",
  initialEra = 1,
  initialScale = "bench",
  initialDrawer = "none",
  forceNoWebGL = false,
  autoTriggerPlot = false,
}: Props) {
  const [screen, setScreen] = useState<Screen>(initialScreen);
  const [flying, setFlying] = useState(false);
  const [arriving, setArriving] = useState(false);
  const [drawer, setDrawer] = useState<DrawerKind>(initialDrawer);
  const [selectedPart, setSelectedPart] = useState<string | null>(null);
  const [record, setRecord] = useState<StoredSave | null>(null);
  const [incoming, setIncoming] = useState<{ record: StoredSave; warnings: string[] } | null>(null);
  const [latest, setLatest] = useState<SlotInfo | null | undefined>(undefined);
  const [ownedPlots, setOwnedPlots] = useState<string[]>(["desk-0"]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [skipVisible, setSkipVisible] = useState(false);
  const [webglOk, setWebglOk] = useState(() => !forceNoWebGL && hasWebGL2());
  const [view, setView] = useState<View>(() => createFixtureView({ era: initialEra, scale: initialScale }));

  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<CaStage | null>(null);
  const toastId = useRef(1);
  const skipTimer = useRef<number | null>(null);
  const inSystemMenu = useSystemMenuOpen();
  const { status, saveNow, schedule } = useAutosave(record, screen === "game" && !inSystemMenu);

  const pushToast = useCallback((text: string, tone: ToastItem["tone"] = "paper") => {
    const id = toastId.current++;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  // File imported from Zuno carrying a save goes straight to slot picker.
  useEffect(() => {
    if (!file.content.save) return;
    const m = migrateSave(file.content.save);
    if (m.ok) {
      setIncoming({ record: m.record, warnings: m.notes });
      setScreen("slots");
    }
  }, [file]);

  // Read slots for Continue button on title screen.
  useEffect(() => {
    if (screen !== "title") return;
    let alive = true;
    void listSlots().then((list) => {
      if (!alive) return;
      const ok = list.filter((x): x is SlotInfo => !!x && !x.corrupt).sort((a, b) => b.updatedAt - a.updatedAt);
      setLatest(ok[0] ?? null);
    });
    return () => {
      alive = false;
    };
  }, [screen]);

  const handlePlotExpand = useCallback(
    (plotId: string) => {
      if (ownedPlots.includes(plotId)) return;
      const nextPlots = [...ownedPlots, plotId];
      setOwnedPlots(nextPlots);
      const nextView = createFixtureView({ era: view.era, scale: view.layout.scale, ownedPlots: nextPlots, money: Math.max(0, view.money - 180) });
      setView(nextView);
      stageRef.current?.event({ type: "plot", plotId });
      pushToast("Plot bought. Wall pushed out and tiles laid.", "copper");
      if (!isReducedMotion()) {
        setSkipVisible(true);
        if (skipTimer.current) window.clearTimeout(skipTimer.current);
        skipTimer.current = window.setTimeout(() => setSkipVisible(false), 1600);
      }
      schedule();
    },
    [ownedPlots, view.era, view.layout.scale, view.money, pushToast, schedule],
  );

  const handlePick = useCallback(
    (target: PickTarget) => {
      if (target.kind === "server" || target.kind === "powerButton") {
        setDrawer("bench");
        stageRef.current?.focus(target);
      } else if (target.kind === "model") {
        setDrawer("limits");
        stageRef.current?.focus(target);
      } else if (target.kind === "plot") {
        handlePlotExpand(target.plotId);
      } else if (target.kind === "secret") {
        pushToast(target.secret === "duck" ? "Found the window duck." : target.secret === "thermostat" ? "Thermostat set to 21 C." : "Sunlight through the high window.", "cold");
      } else if (target.kind === "note") {
        pushToast("Checklist note: seat CPU, paste die, mind heat.", "paper");
      }
    },
    [handlePlotExpand, pushToast],
  );

  // Mount and cleanly dispose 3D stage.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || !webglOk || forceNoWebGL) return;
    let stage: CaStage | null = null;
    try {
      stage = createStage();
      stage.setReducedMotion(isReducedMotion());
      stage.mount(host);
      stage.setView(view);
      stage.pulse(createFixturePulse(view));
      stageRef.current = stage;
    } catch {
      setWebglOk(false);
      return;
    }

    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) stage?.resize(rect.width, rect.height);
    });
    ro.observe(host);

    const mo = new MutationObserver(() => stage?.setReducedMotion(isReducedMotion()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });

    if (autoTriggerPlot) {
      window.setTimeout(() => stage?.event({ type: "plot", plotId: "plot-east" }), 180);
    }

    return () => {
      ro.disconnect();
      mo.disconnect();
      stage?.dispose();
      stageRef.current = null;
    };
    // Mount once for the lifetime of ColdAislePlay; view updates flow through the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglOk, forceNoWebGL]);

  // Push fixture view + pulse updates to stage.
  useEffect(() => {
    const s = stageRef.current;
    if (!s) return;
    s.setView(view);
    s.pulse(createFixturePulse(view));
  }, [view]);

  // Pointer Events (orbit, pan, pinch-zoom, tap-to-pick) on canvas host.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || !webglOk || screen !== "game") return;
    const pointers = new Map<number, { x: number; y: number; startX: number; startY: number }>();
    let lastPinch = 0;

    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("button, aside, nav, header")) return;
      host.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = Array.from(pointers.values());
        lastPinch = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };
    const onMove = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (pointers.size === 2) {
        const [a, b] = Array.from(pointers.values());
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (lastPinch > 0 && dist > 0) stageRef.current?.zoom(dist / lastPinch);
        lastPinch = dist;
      } else if (e.buttons === 2 || e.shiftKey) {
        stageRef.current?.pan(dx, dy);
      } else {
        stageRef.current?.orbit(dx, dy);
      }
    };
    const onUp = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      pointers.delete(e.pointerId);
      if (pointers.size < 2) lastPinch = 0;
      if (p && Math.hypot(e.clientX - p.startX, e.clientY - p.startY) < 6) {
        const rect = host.getBoundingClientRect();
        const hit = stageRef.current?.pick(e.clientX - rect.left, e.clientY - rect.top);
        if (hit) handlePick(hit);
      }
    };
    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest("aside, nav")) return;
      e.preventDefault();
      stageRef.current?.zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12);
    };
    const onContext = (e: MouseEvent) => e.preventDefault();

    host.addEventListener("pointerdown", onDown);
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerup", onUp);
    host.addEventListener("pointercancel", onUp);
    host.addEventListener("wheel", onWheel, { passive: false });
    host.addEventListener("contextmenu", onContext);
    return () => {
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerup", onUp);
      host.removeEventListener("pointercancel", onUp);
      host.removeEventListener("wheel", onWheel);
      host.removeEventListener("contextmenu", onContext);
    };
  }, [webglOk, screen, handlePick]);

  // Keyboard & Gamepad camera controls when in game room.
  useEffect(() => {
    if (screen !== "game" || inSystemMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") stageRef.current?.move("left");
      else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") stageRef.current?.move("right");
      else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") stageRef.current?.move("up");
      else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") stageRef.current?.move("down");
      else if (e.key === "+" || e.key === "=") stageRef.current?.move("in");
      else if (e.key === "-" || e.key === "_") stageRef.current?.move("out");
      else if (e.key === "Home") stageRef.current?.move("home");
    };
    window.addEventListener("keydown", onKey);
    const stopPads = watchPads((pad) => {
      const dead = 0.15;
      const ax = Math.abs(pad.axes[0] ?? 0) > dead ? pad.axes[0] : 0;
      const ay = Math.abs(pad.axes[1] ?? 0) > dead ? pad.axes[1] : 0;
      if (ax || ay) stageRef.current?.orbit(ax * 6, ay * 4);
      const ry = Math.abs(pad.axes[3] ?? 0) > dead ? pad.axes[3] : 0;
      if (ry) stageRef.current?.zoom(ry < 0 ? 1.02 : 1 / 1.02);
    });
    return () => {
      window.removeEventListener("keydown", onKey);
      stopPads();
    };
  }, [screen, inSystemMenu]);

  const enterGame = useCallback((rec: StoredSave, notes: string[] = []) => {
    setRecord(rec);
    const v = createFixtureView({ era: rec.state.era, scale: initialScale, money: rec.state.money });
    setView(v);
    if (isReducedMotion()) {
      setScreen("game");
    } else {
      setFlying(true);
      window.setTimeout(() => {
        setFlying(false);
        setScreen("game");
        setArriving(true);
        window.setTimeout(() => setArriving(false), 380);
      }, 260);
    }
    if (notes.length) pushToast(notes[0], "copper");
    void writeSave(rec);
  }, [initialScale, pushToast]);

  const continueLatest = async () => {
    if (latest) {
      const loaded = await loadSave(latest.slot);
      if (loaded.status === "ok") {
        enterGame(loaded.record, loaded.notes);
        return;
      }
    }
    const fresh: StoredSave = {
      saveVersion: 1,
      slot: 1,
      updatedAt: Date.now(),
      label: "Room 1",
      state: defaultGameState(104729, "Bench-1"),
    };
    enterGame(fresh);
  };

  return (
    <div className="ca-root" style={gameFontStyle("coldaisle")}>
      <div ref={hostRef} className="ca-stage-host">
        {!webglOk && (
          <div className="ca-fallback-wrap">
            <ColdAisleVista era={view.era} />
            <div className="ca-fallback-bar">2D view active (WebGL2 unavailable). Use the panels to play.</div>
          </div>
        )}
      </div>

      {screen === "title" && (
        <TitleScreen
          latest={latest}
          flying={flying}
          onContinue={() => void continueLatest()}
          onSlots={() => setScreen("slots")}
          onExit={onExit}
        />
      )}

      {screen === "slots" && (
        <SlotPicker
          incoming={incoming}
          clearIncoming={() => setIncoming(null)}
          onPlay={enterGame}
          onBack={() => setScreen("title")}
        />
      )}

      {screen === "game" && (
        <>
          <Hud
            view={view}
            saveStatus={status}
            arriving={arriving}
            onOpenLimits={() => setDrawer(drawer === "limits" ? "none" : "limits")}
            onOpenRoom={() => setDrawer(drawer === "bench" ? "none" : "bench")}
            onSave={() => void saveNow()}
            onExit={() => setScreen("title")}
          />

          <ToastRail items={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />

          {skipVisible && (
            <button
              type="button"
              className="ca-btn ca-skip-moment"
              onClick={() => {
                stageRef.current?.focus(null);
                setSkipVisible(false);
              }}
            >
              Skip camera move
            </button>
          )}

          <LimitsDrawer open={drawer === "limits"} view={view} onClose={() => setDrawer("none")} />
          <BenchDrawer
            open={drawer === "bench"}
            view={view}
            onClose={() => setDrawer("none")}
            onExpandPlot={handlePlotExpand}
            onFocusHero={() => stageRef.current?.focus({ kind: "server", serverUid: 1 })}
            onFocusModel={() => stageRef.current?.focus({ kind: "model" })}
          />

          <Tray ariaLabel="Build tray">
            {FIXTURE_TRAY_ITEMS.map((item) => (
              <PartCard
                key={item.id}
                name={item.name}
                brand={item.brand}
                slot={item.slot}
                stat={item.stat}
                price={formatMoney(item.cost, view.settings.notation)}
                affordable={view.money >= item.cost}
                active={selectedPart === item.id}
                reason={item.note}
                onClick={() => {
                  setSelectedPart(item.id);
                  setDrawer("bench");
                  pushToast(`Selected ${item.name} for the bench.`, "paper");
                }}
              />
            ))}
            <PartCard
              name="Expand plot"
              brand="Spare room"
              slot="Floor"
              stat="Push wall out"
              price={formatMoney(180, view.settings.notation)}
              affordable={view.money >= 180}
              onClick={() => handlePlotExpand("plot-east")}
            />
          </Tray>
        </>
      )}
    </div>
  );
}
