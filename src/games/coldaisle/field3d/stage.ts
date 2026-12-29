/**
 * Cold Aisle 3D stage orchestrator implementing CaStage.
 * Manages WebGL2 renderer, daylight rig, pace governor, picking, context loss,
 * scale lifecycle, signature plot expansion, and clean disposal.
 */
import * as THREE from "three";
import type { Pulse, SimEvent, View } from "../sim/api";
import type { ScaleId } from "../types";
import type { CameraMove, CaStage, PickTarget, StageStats } from "./api";
import { DioramaCamera } from "./camera";
import { HardwareRegistry } from "./hardwareRegistry";
import { fit, Pace, ratioFor } from "./pace";
import { buildScale, type BuiltScale } from "./scales";
import { createStageTextures, type StageTextures } from "./textures";

export function createStage(): CaStage {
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
  let flow = 0.55;
  let heatShare = 0.36;
  let currentScaleId: ScaleId = "bench";
  let lastView: View | null = null;
  let screenUpdateAt = 0;

  const cam = new DioramaCamera();
  const pace = new Pace(0);
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  const onLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
  };
  const onRestored = () => {
    contextLost = false;
    if (renderer) applyStep();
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
    }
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
    cam.setHome({ target: activeScale.homeTarget, distance: activeScale.homeDistance }, activeScale.maxPan, reducedMotion);
    if (lastView) {
      activeScale.hero?.setPlots(lastView.layout.plots);
      activeScale.hero?.setEraTint(lastView.era);
    }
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

    cam.update(dt, reducedMotion);
    activeScale?.hero?.update(dt, elapsed, reducedMotion, pace.current().motes, flow, heatShare);
    renderer.render(scene, cam.camera);
  };

  return {
    mount(targetHost: HTMLElement) {
      host = targetHost;
      width = Math.max(1, host.clientWidth || 800);
      height = Math.max(1, host.clientHeight || 600);

      scene = new THREE.Scene();
      scene.background = new THREE.Color("#CFD8DD");
      scene.fog = new THREE.Fog("#CFD8DD", 20, 44);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
        preserveDrawingBuffer: true,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.04;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;

      const canvas = renderer.domElement;
      canvas.className = "ca-canvas";
      canvas.style.display = "block";
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      canvas.addEventListener("webglcontextlost", onLost);
      canvas.addEventListener("webglcontextrestored", onRestored);
      host.appendChild(canvas);

      // Daylight rig: cool sky / warm floor bounce + one high-window directional sun + subtle copper fill.
      const hemi = new THREE.HemisphereLight("#E8F2FA", "#C7BEB0", 0.92);
      scene.add(hemi);

      sun = new THREE.DirectionalLight("#FFF3D8", 1.75);
      sun.position.set(-4.5, 7.6, 4.2);
      sun.castShadow = true;
      sun.shadow.camera.near = 1;
      sun.shadow.camera.far = 22;
      sun.shadow.camera.left = -7.5;
      sun.shadow.camera.right = 7.5;
      sun.shadow.camera.top = 7.5;
      sun.shadow.camera.bottom = -7.5;
      sun.shadow.bias = -0.0006;
      sun.shadow.normalBias = 0.025;
      scene.add(sun);

      const fill = new THREE.DirectionalLight("#B7D3ED", 0.42);
      fill.position.set(6, 3.5, 3);
      scene.add(fill);

      textures = createStageTextures();
      hardware = new HardwareRegistry();
      cam.setAspect(width, height);
      applyStep();
      mountScale(currentScaleId);

      // Expose stats helper for measurement scripts and tests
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
      hardware?.sync(view.layout.hardware);
      activeScale?.hero?.setPlots(view.layout.plots);
      activeScale?.hero?.setEraTint(view.era);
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
      flow = p.flow.model;
      heatShare = p.heatShare;
    },

    event(ev: SimEvent) {
      if (ev.type === "plot") {
        activeScale?.hero?.triggerPlotOpened(ev.plotId, reducedMotion);
        cam.pullBack(2.6, reducedMotion);
      } else if (ev.type === "era") {
        activeScale?.hero?.setEraTint(ev.era);
      }
    },

    setScale(scale: ScaleId) {
      mountScale(scale);
    },

    focus(target: PickTarget | null) {
      if (!target) {
        activeScale?.hero?.skipPlotAnimation();
        cam.goHome(reducedMotion);
        return;
      }
      if (target.kind === "server" || target.kind === "powerButton") {
        if (activeScale?.hero) cam.focusPoint(activeScale.hero.heroPos, 4.2, reducedMotion);
      } else if (target.kind === "model") {
        if (activeScale?.hero) cam.focusPoint(activeScale.hero.modelPos, 4.1, reducedMotion);
      } else if (target.kind === "plot") {
        const slot = activeScale?.hero?.plotSlots.find((s) => s.id === target.plotId);
        if (slot) cam.focusPoint(new THREE.Vector3(slot.x, 0.2, slot.z), 6.5, reducedMotion);
      }
    },

    pick(x: number, y: number): PickTarget | null {
      if (!activeScale || width <= 0 || height <= 0) return null;
      pointerNdc.x = (x / width) * 2 - 1;
      pointerNdc.y = -(y / height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, cam.camera);
      const hits = raycaster.intersectObjects(activeScale.group.children, true);
      for (const hit of hits) {
        let obj: THREE.Object3D | null = hit.object;
        while (obj) {
          if (obj.userData?.pickTarget) return obj.userData.pickTarget as PickTarget;
          obj = obj.parent;
        }
      }
      return null;
    },

    orbit(dx: number, dy: number) {
      cam.orbit(dx, dy);
    },

    pan(dx: number, dy: number) {
      cam.pan(dx, dy);
    },

    zoom(factor: number) {
      cam.zoom(factor);
    },

    move(move: CameraMove) {
      cam.move(move);
    },

    setReducedMotion(on: boolean) {
      reducedMotion = on;
      if (on) activeScale?.hero?.skipPlotAnimation();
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
      cancelAnimationFrame(rafId);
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
