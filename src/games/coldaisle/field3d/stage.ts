/**
 * Cold Aisle 3D stage orchestrator implementing CaWalkStage.
 * Combines first-person walking (eye 1.65 m, sliding capsule collision, A* walkTo,
 * reach prompts), elevated overview cutaway, unbroken camera transitions, station
 * step-up framing, BenchControls drag/snap/refuse, pace governor, and clean disposal.
 */
import * as THREE from "three";
import type { Pulse, SimEvent, View } from "../sim/api";
import type { PartId, ScaleId } from "../types";
import type {
  BenchSpot,
  CameraMove,
  CaWalkStage,
  Held,
  PickTarget,
  Reach,
  StageStats,
  ViewMode,
  WalkState,
} from "./api";
import { DioramaCamera } from "./camera";
import { EYE_HEIGHT, findPath, SpatialGrid, WalkController } from "./collision";
import { HardwareRegistry } from "./hardwareRegistry";
import { fit, Pace, ratioFor } from "./pace";
import {
  benchFrame,
  BENCH_POS,
  buildRoomBoxes,
  CRATE_POS,
  EXPAND_W,
  getRoomBounds,
  HERO_LOCAL,
  SPAWN_POSE,
  stationPoseFor,
} from "./roomLayout";
import { MONITOR_GLASS } from "./heroRoom";
import { buildScale, type BuiltScale } from "./scales";
import { createStageTextures, type StageTextures } from "./textures";

const MAX_REACH_M = 3.2;

/** Room for the top line and the lower edge around the monitor somebody sits at, in pixels. */
const DESK_TOP = 70, DESK_LOW = 18, BEZEL = 0.92;
const isDesk = (t: PickTarget | null) => t?.kind === "secret" && t.secret === "oldLaptop";

const NEAR_AIMS = [[0, -0.3], [0, -0.6], [-0.3, -0.3], [0.3, -0.3]].map(([x, y]) => new THREE.Vector2(x, y));

export function createStage(): CaWalkStage {
  let host: HTMLElement | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let textures: StageTextures | null = null;
  let hardware: HardwareRegistry | null = null;
  let activeScale: BuiltScale | null = null;
  let sun: THREE.DirectionalLight | null = null;
  let rafId = 0;
  let disposed = false;
  let contextLost = false;
  let reducedMotion = false;
  let width = 1;
  let height = 1;
  let lastFrameMs = 0;
  let elapsed = 0;
  let flowBench = 0.55;
  let flowModel = 0.55;
  let heatShare = 0.36;
  let currentScaleId: ScaleId = "bench";
  let lastView: View | null = null;
  let screenUpdateAt = 0;

  let mode: ViewMode = "walk";
  let station: PickTarget | null = null;
  let expanded = false;
  let shadowDirty = true;
  let lastReachKey = "";
  let currentReach: Reach | null = null;
  const reachListeners = new Set<(reach: Reach | null) => void>();

  const cam = new DioramaCamera();
  const pace = new Pace(0);
  const grid = new SpatialGrid();
  const walkCtrl = new WalkController(SPAWN_POSE.x, SPAWN_POSE.z, SPAWN_POSE.yaw, SPAWN_POSE.pitch);
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const centerNdc = new THREE.Vector2(0, 0);
  const worldPos = new THREE.Vector3();

  const arrowGeo = new THREE.ConeGeometry(0.09, 0.2, 4), arrowMat = new THREE.MeshStandardMaterial({ color: "#B8743A", emissive: "#B8743A", emissiveIntensity: 0.35, roughness: 0.5 });
  const arrow = new THREE.Mesh(arrowGeo, arrowMat);
  arrow.visible = false;
  // On its point.
  arrowGeo.rotateX(Math.PI);
  let arrowY = 0;

  let crateCount = 0;
  let need: BenchSpot | null = null;
  let freeTop = 70, freeLow = Infinity;
  const rebuildCollision = () => {
    const expandX = expanded ? -EXPAND_W : 0;
    const hwBoxes = hardware ? [...hardware.collisionBoxes()] : [];
    if (crateCount > 0) hwBoxes.push({ id: "crates", minX: CRATE_POS.x - CRATE_POS.w / 2, maxX: CRATE_POS.x + CRATE_POS.w / 2, minY: 0, maxY: 0.42, minZ: CRATE_POS.z - CRATE_POS.d / 2, maxZ: CRATE_POS.z + CRATE_POS.d / 2 });
    grid.rebuild(buildRoomBoxes(expandX, hwBoxes));
  };
  rebuildCollision();

  const roomBounds = () => getRoomBounds(expanded ? -EXPAND_W : 0);

  const pickKey = (t: PickTarget | null): string => {
    if (!t) return "";
    switch (t.kind) {
      case "slot":
        return `slot:${t.serverUid}:${t.slot}:${t.index}`;
      case "cable":
        return `cable:${t.serverUid}:${t.run}`;
      case "server":
        return `server:${t.serverUid}`;
      case "powerButton":
        return `pwr:${t.serverUid}`;
      case "part":
        return `part:${t.partUid}`;
      case "hardware":
        return `hw:${t.hardwareId}`;
      case "plot":
        return `plot:${t.plotId}`;
      case "campus":
        return `campus:${t.campusId}`;
      case "floorCell":
        return `cell:${t.campusId}:${t.row}:${t.cell}`;
      case "lamp":
        return `lamp:${t.campusId}:${t.index}`;
      case "model":
        return "model";
      case "crates":
        return `crates:${lastView?.crates.length ?? 0}`;
      case "note":
        return `note:${t.noteId}`;
      case "secret":
        return `secret:${t.secret}`;
    }
  };

  const resolvePickTarget = (obj: THREE.Object3D | null): PickTarget | null => {
    let cur = obj;
    while (cur) {
      if (cur.userData?.pickTarget) return cur.userData.pickTarget as PickTarget;
      cur = cur.parent;
    }
    return null;
  };

  /** Somebody at a bench looks over it: below and beside the middle a station counts too, a trinket does not. */
  const computeReach = (): Reach | null => {
    if (mode !== "walk" || station !== null || !activeScale?.hero) return null;
    const straight = reachAlong(centerNdc);
    if (straight) return straight;
    for (const aim of NEAR_AIMS) {
      const near = reachAlong(aim);
      if (near && (near.target.kind === "model" || near.target.kind === "crates" || "serverUid" in near.target)) return near;
    }
    return null;
  };

  const reachAlong = (ndc: THREE.Vector2): Reach | null => {
    if (!activeScale?.hero) return null;
    raycaster.setFromCamera(ndc, cam.camera);
    const hits = raycaster.intersectObjects(activeScale.hero.interactables, false);
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      if (h.distance > MAX_REACH_M) break;
      const target = resolvePickTarget(h.object);
      if (target?.kind === "crates" && !lastView?.crates.length) continue;
      if (target) return { target, distance: h.distance };
    }
    return null;
  };

  /** Sits so close that the glass of the monitor fills the picture under the top line. */
  const deskView = () => {
    const aspect = width / height, tan = Math.tan(((aspect < 0.75 ? 62 : aspect < 1.1 ? 52 : 44) * Math.PI) / 360);
    const share = Math.min(((height - DESK_TOP - DESK_LOW) / height) * BEZEL, ((width - 24) / width) * BEZEL * aspect * (MONITOR_GLASS.h / MONITOR_GLASS.w));
    const seen = MONITOR_GLASS.h / share;
    return { distance: seen / (2 * tan), up: ((DESK_TOP - DESK_LOW) / 2 / height) * seen, share };
  };

  const updateReach = () => {
    const next = computeReach();
    const key = next ? pickKey(next.target) : "";
    currentReach = next;
    if (key !== lastReachKey) {
      lastReachKey = key;
      for (const fn of reachListeners) fn(next);
    }
  };

  const onLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
  };
  const onRestored = () => {
    contextLost = false;
    if (renderer) {
      applyStep();
      shadowDirty = true;
    }
  };

  const applyStep = () => {
    if (!renderer || !sun) return;
    const step = pace.current();
    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    renderer.setPixelRatio(ratioFor(width, height, dpr, step));
    fit(renderer, width, height);
    if (sun.shadow.mapSize.width !== step.shadow) {
      sun.shadow.mapSize.set(step.shadow, step.shadow);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      shadowDirty = true;
    }
  };

  const syncCutaway = () => {
    if (!activeScale?.hero) return;
    // Cutaway ceiling and south wall only when in overview (and not stepped into a station).
    activeScale.hero.setCutaway(mode === "overview" && station === null);
  };

  const mountScale = (scaleId: ScaleId) => {
    if (!scene || !textures || !hardware) return;
    if (activeScale && activeScale.scale === scaleId) return;
    if (activeScale) {
      scene.remove(activeScale.group);
      // Detach pooled hardware group before disposing scale-local meshes.
      activeScale.group.remove(hardware.group);
      activeScale.dispose();
    }
    currentScaleId = scaleId;
    activeScale = buildScale(scaleId, textures, hardware);
    scene.add(activeScale.group);
    cam.setHome(
      { target: activeScale.homeTarget, distance: activeScale.homeDistance },
      activeScale.maxPan,
      true,
    );
    if (!activeScale.hero) {
      mode = "overview";
      station = null;
    } else {
      syncCutaway();
    }
    if (lastView) {
      activeScale.hero?.setPlots(lastView.layout.plots);
      activeScale.hero?.setEraTint(lastView.era);
      activeScale.hero?.setModelSize(lastView.model.model.pM);
      if (lastView.bench) {
        activeScale.hero?.bench.syncServer(
          lastView.bench.server,
          lastView.bench.fanLoad,
          lastView.bench.problems,
        );
      }
    }
    rebuildCollision();
    shadowDirty = true;
  };

  const renderLoop = (now: number) => {
    if (disposed) return;
    rafId = requestAnimationFrame(renderLoop);
    if (contextLost || !renderer || !scene) return;

    const dt = lastFrameMs ? Math.min(0.05, (now - lastFrameMs) / 1000) : 1 / 60;
    const rawMs = lastFrameMs ? now - lastFrameMs : 16;
    lastFrameMs = now;
    elapsed += dt;

    if (pace.frame(rawMs)) applyStep();

    const hero = activeScale?.hero ?? null;
    if (arrow.visible) {
      arrow.position.y = arrowY + (reducedMotion ? 0 : Math.sin(elapsed * 3) * 0.07);
      if (!reducedMotion) arrow.rotation.y += dt * 1.4;
    }
    if (hardware?.update(dt, reducedMotion)) shadowDirty = true;
    if (station !== null && hero && isDesk(station)) {
      const at = hero.monitor.getWorldPosition(worldPos), desk = deskView();
      cam.updateStation(at.x, at.y + desk.up, at.z + desk.distance, at.x, at.y + desk.up, at.z, dt, reducedMotion, true);
    } else if (station !== null && hero && need === "paste" && "serverUid" in station) {
      // Leaning in: the lid of a processor is small.
      const x = BENCH_POS.x + HERO_LOCAL.x - 0.09, y = BENCH_POS.h + 0.39, z = BENCH_POS.z + HERO_LOCAL.z;
      cam.updateStation(x, y + 0.06, z + 0.5, x, y - 0.03, z - 0.16, dt, reducedMotion);
    } else if (station !== null && hero && "serverUid" in station) {
      const aspect = width / height, tan = Math.tan(((aspect < 0.75 ? 62 : aspect < 1.1 ? 52 : 44) * Math.PI) / 360);
      const { back, look } = benchFrame(width, height, tan, freeTop, Math.min(height, freeLow));
      const x = BENCH_POS.x + HERO_LOCAL.x, y = BENCH_POS.h + look, z = BENCH_POS.z + HERO_LOCAL.z;
      cam.updateStation(x + 0.04, y + back * 0.2, z + back, x, y, z, dt, reducedMotion, true);
    } else if (station !== null && hero) {
      const pose = stationPoseFor(station);
      cam.updateStation(
        pose.camX,
        pose.camY,
        pose.camZ,
        pose.lookX,
        pose.lookY,
        pose.lookZ,
        dt,
        reducedMotion,
      );
    } else if (mode === "walk" && hero) {
      walkCtrl.update(dt, grid, roomBounds(), reducedMotion);
      cam.updateWalk(walkCtrl.state, dt, reducedMotion);
      updateReach();
    } else {
      cam.updateOverview(dt, reducedMotion);
    }

    if (hero) {
      hero.update(dt, elapsed, reducedMotion, pace.current().motes, flowBench, flowModel, heatShare);
      if (hero.needsShadowUpdate()) shadowDirty = true;
    }

    if (shadowDirty) {
      renderer.shadowMap.needsUpdate = true;
      shadowDirty = false;
    }

    renderer.render(scene, cam.camera);
  };

  const setModeImpl = (nextMode: ViewMode) => {
    if (nextMode === "walk" && !activeScale?.hero) return;
    if (mode === nextMode && station === null) return;
    station = null;
    mode = nextMode;
    if (nextMode === "overview") {
      walkCtrl.release();
      updateReach();
    }
    syncCutaway();
    cam.beginTransition(0.42, reducedMotion);
  };

  const stepUpImpl = (target: PickTarget | null) => {
    if (target === null) {
      if (station === null) return;
      station = null;
      syncCutaway();
      cam.beginTransition(0.38, reducedMotion);
      return;
    }
    if (!activeScale?.hero) return;
    walkCtrl.release();
    station = target;
    updateReach();
    syncCutaway();
    cam.beginTransition(0.42, reducedMotion);
  };

  return {
    mount(targetHost: HTMLElement) {
      host = targetHost;
      width = Math.max(1, host.clientWidth || 800);
      height = Math.max(1, host.clientHeight || 600);

      scene = new THREE.Scene();
      scene.background = new THREE.Color("#CFD8DD");
      scene.fog = new THREE.Fog("#CFD8DD", 18, 42);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
        preserveDrawingBuffer: true,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      // Rebuild shadow map on demand only (never wastefully every frame).
      renderer.shadowMap.autoUpdate = false;

      const canvas = renderer.domElement;
      canvas.className = "ca-canvas";
      canvas.style.display = "block";
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      canvas.addEventListener("webglcontextlost", onLost);
      canvas.addEventListener("webglcontextrestored", onRestored);
      host.appendChild(canvas);

      // Daylight rig: cool sky / warm vinyl bounce + low sun from the north window + gentle south fill.
      const hemi = new THREE.HemisphereLight("#F2F6FA", "#E4E0D6", 1.28);
      scene.add(hemi);

      sun = new THREE.DirectionalLight("#FFF2D4", 1.65);
      sun.position.set(-3.2, 6.8, 3.6);
      sun.castShadow = true;
      sun.shadow.camera.near = 1;
      sun.shadow.camera.far = 22;
      sun.shadow.camera.left = -8.5;
      sun.shadow.camera.right = 8.5;
      sun.shadow.camera.top = 8.5;
      sun.shadow.camera.bottom = -8.5;
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.025;
      scene.add(sun);

      const fill = new THREE.DirectionalLight("#C6DDF2", 0.55);
      fill.position.set(5.5, 3.0, -4.0);
      scene.add(fill);
      scene.add(arrow);

      textures = createStageTextures();
      hardware = new HardwareRegistry(textures.rackFace);
      cam.setAspect(width, height);
      applyStep();
      mountScale(currentScaleId);

      // Initial camera snap so frame 1 is framed cleanly at eye height (no jarring sweep from overview).
      if (mode === "walk" && activeScale?.hero) {
        cam.cancelTransition();
        cam.updateWalk(walkCtrl.state, 0, true);
      } else {
        cam.updateOverview(0, true);
      }
      shadowDirty = true;

      (window as unknown as { __caStats?: () => StageStats }).__caStats = () => this.stats();

      lastFrameMs = 0;
      rafId = requestAnimationFrame(renderLoop);
    },

    resize(w: number, h: number) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      cam.setAspect(width, height);
      applyStep();
    },

    setView(view: View) {
      lastView = view;
      if (view.layout.scale !== currentScaleId) mountScale(view.layout.scale);
      if (hardware?.sync(view.layout.hardware)) {
        rebuildCollision();
        shadowDirty = true;
      }
      const hero = activeScale?.hero;
      if (hero) {
        // A saved room that was made larger is larger from the start.
        if (!expanded && view.layout.plots.some((p) => p.owned)) {
          expanded = true;
          hero.triggerPlotOpened(undefined, true);
          rebuildCollision();
        }
        hero.setCrates(view.crates.length);
        if (crateCount !== view.crates.length) { crateCount = view.crates.length; rebuildCollision(); lastReachKey = ""; }
        hero.setPlots(view.layout.plots);
        hero.setEraTint(view.era);
        hero.setModelSize(view.model.model.pM);
        if (view.bench) {
          hero.bench.syncServer(view.bench.server, view.bench.fanLoad, view.bench.problems);
        } else {
          hero.bench.syncServer(null, 0, []);
        }
      }
      const now = typeof performance !== "undefined" ? performance.now() : 0;
      if (textures && now - screenUpdateAt > 250) {
        screenUpdateAt = now;
        textures.updateScreen({
          name: view.model.model.name,
          tps: view.rates.tokensPerS,
          loss: view.training?.loss.at(-1) ?? 2.14,
          era: view.era,
          heat: heatShare,
        });
      }
    },

    pulse(p: Pulse) {
      flowBench = p.flow.bench;
      flowModel = p.flow.model;
      heatShare = p.heatShare;
    },

    event(ev: SimEvent) {
      const hero = activeScale?.hero;
      if (ev.type === "plot") {
        expanded = true;
        rebuildCollision();
        hero?.triggerPlotOpened(ev.plotId, reducedMotion);
        if (mode === "overview") cam.pullBack(2.4, reducedMotion);
        shadowDirty = true;
      } else if (ev.type === "era") {
        hero?.setEraTint(ev.era);
      } else if (ev.type === "partFitted") {
        hero?.bench.notifyFitted(ev.slot, ev.index);
      } else if (ev.type === "refused") {
        hero?.bench.notifyRefused();
      }
    },

    setScale(scale: ScaleId) {
      mountScale(scale);
    },

    focus(target: PickTarget | null) {
      if (!target) {
        activeScale?.hero?.skipPlotAnimation();
        if (station !== null) {
          stepUpImpl(null);
        } else if (mode === "overview") {
          cam.goHome(reducedMotion);
        }
        return;
      }
      if (mode === "walk" && (target.kind === "server" || target.kind === "powerButton" || target.kind === "model")) {
        stepUpImpl(target);
        return;
      }
      if (target.kind === "server" || target.kind === "powerButton") {
        if (activeScale?.hero) cam.focusPoint(activeScale.hero.heroPos, 3.8, reducedMotion);
      } else if (target.kind === "model") {
        if (activeScale?.hero) cam.focusPoint(activeScale.hero.modelPos, 3.6, reducedMotion);
      } else if (target.kind === "plot") {
        const slot = activeScale?.hero?.plotSlots.find((s) => s.id === target.plotId || s.altId === target.plotId);
        if (slot) cam.focusPoint(worldPos.set(slot.x, 0.2, slot.z), 5.6, reducedMotion);
      }
    },

    pick(x: number, y: number): PickTarget | null {
      if (!activeScale || width <= 0 || height <= 0) return null;
      pointerNdc.x = (x / width) * 2 - 1;
      pointerNdc.y = -(y / height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, cam.camera);
      const targets = activeScale.hero ? activeScale.hero.interactables : activeScale.group.children;
      const hits = raycaster.intersectObjects(targets, !activeScale.hero);
      for (const hit of hits) {
        const t = resolvePickTarget(hit.object);
        if (t && (t.kind !== "crates" || lastView?.crates.length)) return t;
      }
      // Fallback: full hierarchy search in case hardware instances were clicked.
      if (activeScale.hero) {
        const allHits = raycaster.intersectObjects(activeScale.group.children, true);
        for (const hit of allHits) {
          const t = resolvePickTarget(hit.object);
          if (t) return t;
        }
      }
      return null;
    },

    orbit(dx: number, dy: number) {
      if (mode === "overview" && station === null) cam.orbit(dx, dy);
    },

    pan(dx: number, dy: number) {
      if (mode === "overview" && station === null) cam.pan(dx, dy);
    },

    zoom(factor: number) {
      if (mode === "overview" && station === null) cam.zoom(factor);
    },

    move(move: CameraMove) {
      if (mode === "overview" && station === null) {
        cam.move(move);
      } else if (mode === "walk" && station === null) {
        if (move === "left") walkCtrl.look(-40, 0);
        else if (move === "right") walkCtrl.look(40, 0);
        else if (move === "up") walkCtrl.look(0, -24);
        else if (move === "down") walkCtrl.look(0, 24);
        else if (move === "home") {
          walkCtrl.teleport(SPAWN_POSE.x, SPAWN_POSE.z, SPAWN_POSE.yaw, SPAWN_POSE.pitch);
        }
      }
    },

    setReducedMotion(on: boolean) {
      reducedMotion = on;
      if (on) {
        activeScale?.hero?.skipPlotAnimation();
        cam.cancelTransition();
      }
    },

    // ── WalkControls ──
    setMode: setModeImpl,

    setStride(right: number, forward: number, run: boolean) {
      if (station !== null && (Math.abs(right) > 0.1 || Math.abs(forward) > 0.1)) {
        stepUpImpl(null);
      }
      if (mode === "walk") walkCtrl.setStride(right, forward, run);
    },

    look(dx: number, dy: number) {
      if (mode === "walk" && station === null) walkCtrl.look(dx, dy);
    },

    reach(): Reach | null {
      return currentReach;
    },

    screenRect() {
      if (!activeScale?.hero) return null;
      const { share } = deskView(), h = share * height, w = h * (MONITOR_GLASS.w / MONITOR_GLASS.h);
      if (w < 720 || h < 420) return null;
      return { left: (width - w) / 2, top: (height - h + DESK_TOP - DESK_LOW) / 2, width: w, height: h };
    },

    mark(place) {
      arrow.visible = !!place && !!activeScale?.hero;
      if (!place || !activeScale?.hero) return;
      if (place === "desk") activeScale.hero.monitor.getWorldPosition(arrow.position); else if (place === "crates") arrow.position.set(CRATE_POS.x, 0.5, CRATE_POS.z); else arrow.position.copy(activeScale.hero.heroPos);
      arrowY = arrow.position.y + (place === "desk" ? 0.5 : 0.62);
    },

    stepUp: stepUpImpl,

    walkTo(target: PickTarget) {
      if (!activeScale?.hero) return;
      const pose = stationPoseFor(target);
      if (station !== null) station = null;
      if (mode !== "walk") {
        mode = "walk";
        syncCutaway();
        cam.beginTransition(0.36, reducedMotion);
      }
      const path = findPath(
        walkCtrl.state.x,
        walkCtrl.state.z,
        pose.walkGoalX,
        pose.walkGoalZ,
        grid,
        roomBounds(),
      );
      if (path.length > 0) {
        walkCtrl.setPath(path, { x: pose.lookX, y: pose.lookY, z: pose.lookZ });
      } else {
        walkCtrl.teleport(pose.walkGoalX, pose.walkGoalZ);
        const yaw = Math.atan2(-(pose.lookX - pose.walkGoalX), -(pose.lookZ - pose.walkGoalZ));
        walkCtrl.setYawPitch(yaw, Math.atan2(pose.lookY - EYE_HEIGHT, Math.hypot(pose.lookX - pose.walkGoalX, pose.lookZ - pose.walkGoalZ)));
      }
    },

    walkState(): WalkState {
      return {
        mode,
        x: walkCtrl.state.x,
        z: walkCtrl.state.z,
        yaw: walkCtrl.state.yaw,
        pitch: walkCtrl.state.pitch,
        running: walkCtrl.state.running,
        station,
      };
    },

    onReach(listener: (reach: Reach | null) => void): () => void {
      reachListeners.add(listener);
      listener(currentReach);
      return () => {
        reachListeners.delete(listener);
      };
    },

    release() {
      walkCtrl.release();
    },

    // ── BenchControls ──
    touch: (x, y) => activeScale?.hero?.bench.touch(x, y, width, height, cam.camera) ?? null,
    room(top, bottom) {
      // A line that wraps does not move the picture.
      if (Math.abs(top - freeTop) < 20 && Math.abs(bottom - freeLow) < 20) return;
      freeTop = top; freeLow = bottom;
      if (station !== null) cam.beginTransition(0.36, reducedMotion);
    },
    need(spot) {
      if (spot === need) return;
      if (station !== null && (need === "paste" || spot === "paste")) cam.beginTransition(0.36, reducedMotion);
      need = spot;
      activeScale?.hero?.bench.need(spot);
    },
    spot: (spot, run) => activeScale?.hero?.bench.spot(spot, run, width, height, cam.camera) ?? null,
    pull: (run, x, y) => activeScale?.hero?.bench.pull(run, x, y, width, height, cam.camera) ?? false,
    letGo: (run, plugged) => activeScale?.hero?.bench.letGo(run, plugged),
    dab: (x, y, start = false) => activeScale?.hero?.bench.dab(x, y, width, height, cam.camera, start) ?? 0,
    dabNext: () => activeScale?.hero?.bench.dabNext() ?? 0,

    hold(part: { uid: number; partId: PartId; slot: Held }, x: number, y: number): PickTarget | null {
      const hero = activeScale?.hero;
      if (!hero) return null;
      return hero.bench.hold(part, x, y, width, height, cam.camera);
    },

    drop(how: "fit" | "back") {
      activeScale?.hero?.bench.drop(how);
    },

    stats(): StageStats {
      if (!renderer) return { calls: 0, triangles: 0, geometries: 0, textures: 0 };
      return {
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
      };
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      arrowGeo.dispose();
      arrowMat.dispose();
      cancelAnimationFrame(rafId);
      reachListeners.clear();
      const win = window as unknown as { __caStats?: () => StageStats };
      delete win.__caStats;

      if (activeScale && scene) {
        scene.remove(activeScale.group);
        if (hardware) activeScale.group.remove(hardware.group);
        activeScale.dispose();
        activeScale = null;
      }
      hardware?.dispose();
      hardware = null;
      textures?.dispose();
      textures = null;

      if (renderer) {
        const canvas = renderer.domElement;
        canvas.removeEventListener("webglcontextlost", onLost);
        canvas.removeEventListener("webglcontextrestored", onRestored);
        renderer.dispose();
        canvas.remove();
        renderer = null;
      }
      scene = null;
      sun = null;
      host = null;
    },
  };
}
