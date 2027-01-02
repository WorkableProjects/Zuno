/**
 * Real-size walkable daylight garage machine room for Release 0.1.
 * Four walls, ceiling with shop lamps, garage door & pedestrian door, high window
 * throwing a cross of sun over floor and wall, oak workbench hosting the openable
 * BenchMachine (RIG 01), model glass-block body that grows with pM, old computer desk,
 * shelf with labeled boxes, coat hook, pegboard with tools, breaker panel, thermostat,
 * copper & paper-white plot tape, and the expandable west wall signature moment.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { PickTarget } from "./api";
import { buildBenchMachine, type BenchMachine } from "./benchMachine";
import type { HardwareRegistry } from "./hardwareRegistry";
import {
  BENCH_POS,
  BOX_STACK_POS,
  BREAKER_POS,
  CRATE_POS,
  DESK_POS,
  DOOR_H,
  DOOR_W,
  DOOR_X,
  EXPAND_W,
  HERO_LOCAL,
  MODEL_POS,
  PLOT_LAYOUTS,
  ROOM_D,
  ROOM_W,
  SHELF_POS,
  STOOL_POS,
  THERM_POS,
  WALL_H,
  WALL_T,
  WINDOW_H,
  WINDOW_W,
  WINDOW_X,
  WINDOW_Y,
} from "./roomLayout";
import type { StageTextures } from "./textures";
import type { PlotId } from "../types";
import { PLOT_BY_ID } from "../data";

export const MONITOR_GLASS = { w: 0.48, h: 0.3 } as const;

export interface PlotSlot {
  id: PlotId;
  altId: PlotId;
  mesh: THREE.Mesh;
  x: number;
  z: number;
  owned: boolean;
}

export interface HeroRoom {
  group: THREE.Group;
  bench: BenchMachine;
  heroPos: THREE.Vector3;
  modelPos: THREE.Vector3;
  /** The glass of the desk monitor, MONITOR_GLASS wide and high. */
  monitor: THREE.Mesh;
  plotSlots: PlotSlot[];
  /** Deliveries that wait beside the desk; up to three are drawn. */
  setCrates: (count: number) => void;
  interactables: THREE.Object3D[];
  update: (
    dt: number,
    elapsed: number,
    reduced: boolean,
    showMotes: boolean,
    flowBench: number,
    flowModel: number,
    heatShare: number,
  ) => void;
  setCutaway: (overview: boolean) => void;
  setPlots: (plots: readonly { id: PlotId; owned: boolean; open: boolean }[]) => void;
  setModelSize: (pM: number) => void;
  triggerPlotOpened: (plotId?: PlotId, reduced?: boolean) => void;
  skipPlotAnimation: () => void;
  getExpansionX: () => number;
  needsShadowUpdate: () => boolean;
  setEraTint: (era: number) => void;
  dispose: () => void;
}

export function buildHeroRoom(tex: StageTextures, hardware: HardwareRegistry): HeroRoom {
  const group = new THREE.Group();
  group.name = "ca-hero-room";

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const interactables: THREE.Object3D[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const pickable = (obj: THREE.Object3D, target: PickTarget) => {
    obj.userData.pickTarget = target;
    interactables.push(obj);
  };

  // Shared materials (one look: matte enamel, plaster, oak, steel, copper, cold/hot strictly for meaning)
  const matFloor = trackM(
    new THREE.MeshStandardMaterial({
      map: tex.floor,
      roughnessMap: tex.floorRough,
      roughness: 0.78,
      metalness: 0.02,
    }),
  );
  const matSlab = trackM(new THREE.MeshStandardMaterial({ color: "#B8C2C7", roughness: 0.9, metalness: 0.05 }));
  const matWall = trackM(new THREE.MeshStandardMaterial({ map: tex.wall, roughness: 0.92, metalness: 0 }));
  const matCeiling = trackM(
    new THREE.MeshStandardMaterial({
      map: tex.ceiling,
      color: "#F6F4ED",
      emissive: "#EDEAE0",
      emissiveIntensity: 0.22,
      roughness: 0.92,
      metalness: 0,
    }),
  );
  const matTrim = trackM(new THREE.MeshStandardMaterial({ color: "#8E9AA1", roughness: 0.7, metalness: 0.08 }));
  const matOak = trackM(new THREE.MeshStandardMaterial({ map: tex.oak, roughness: 0.62, metalness: 0.04 }));
  const matSteel = trackM(new THREE.MeshStandardMaterial({ color: "#33424D", roughness: 0.44, metalness: 0.58 }));
  const matShelfSteel = trackM(new THREE.MeshStandardMaterial({ color: "#52626E", roughness: 0.48, metalness: 0.52 }));
  const matDark = trackM(new THREE.MeshStandardMaterial({ color: "#15222B", roughness: 0.54, metalness: 0.24 }));
  const matMat = trackM(new THREE.MeshStandardMaterial({ color: "#28333B", roughness: 0.94, metalness: 0.02 }));
  const matEnamel = trackM(new THREE.MeshStandardMaterial({ color: "#F5F2EA", roughness: 0.36, metalness: 0.06 }));
  const matBeige = trackM(new THREE.MeshStandardMaterial({ color: "#DED8C8", roughness: 0.48, metalness: 0.05 }));
  const matCopper = trackM(new THREE.MeshStandardMaterial({ color: "#B8743A", roughness: 0.30, metalness: 0.82 }));
  const matJacket = trackM(new THREE.MeshStandardMaterial({ color: "#2F3E48", roughness: 0.92, metalness: 0.0 }));
  const matDoor = trackM(new THREE.MeshStandardMaterial({ color: "#C9BDA8", roughness: 0.68, metalness: 0.08 }));
  const matGarageDoor = trackM(new THREE.MeshStandardMaterial({ map: tex.garageDoor, roughness: 0.62, metalness: 0.22 }));
  const matBreaker = trackM(new THREE.MeshStandardMaterial({ map: tex.breaker, roughness: 0.46, metalness: 0.35 }));
  const matBox = trackM(new THREE.MeshStandardMaterial({ map: tex.boxLabel, roughness: 0.88, metalness: 0 }));
  const matCardboard = trackM(new THREE.MeshStandardMaterial({ color: "#C4A17A", roughness: 0.9, metalness: 0 }));
  const matPeg = trackM(new THREE.MeshStandardMaterial({ map: tex.pegboard, roughness: 0.8, metalness: 0.05 }));
  const matNote = trackM(new THREE.MeshStandardMaterial({ map: tex.paperNote, roughness: 0.86, metalness: 0 }));
  const matDuck = trackM(new THREE.MeshStandardMaterial({ color: "#E6B422", roughness: 0.38, metalness: 0.04 }));
  const matCold = trackM(
    new THREE.MeshStandardMaterial({
      color: "#2F7FD1",
      emissive: "#2F7FD1",
      emissiveIntensity: 0.85,
      roughness: 0.28,
      metalness: 0.1,
    }),
  );
  const matHot = trackM(
    new THREE.MeshStandardMaterial({
      color: "#E4572E",
      emissive: "#E4572E",
      emissiveIntensity: 0.0,
      roughness: 0.35,
      metalness: 0.15,
    }),
  );
  const matLampFace = trackM(
    new THREE.MeshStandardMaterial({
      color: "#FFFBF0",
      emissive: "#FFF6DE",
      emissiveIntensity: 0.82,
      roughness: 0.25,
    }),
  );
  const matScreen = trackM(
    new THREE.MeshStandardMaterial({
      map: tex.screen,
      emissiveMap: tex.screen,
      emissive: "#ffffff",
      emissiveIntensity: 0.72,
      roughness: 0.18,
      metalness: 0.05,
    }),
  );
  const matGlass = trackM(
    new THREE.MeshStandardMaterial({
      color: "#EAF3FA",
      roughness: 0.12,
      metalness: 0.08,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const matShadow = trackM(
    new THREE.MeshBasicMaterial({ color: "#15222B", transparent: true, opacity: 0.14, depthWrite: false }),
  );
  const matPacket = trackM(new THREE.MeshBasicMaterial({ color: "#5FA8F0" }));
  const matSky = trackM(new THREE.MeshBasicMaterial({ color: "#B8DEF6" }));
  const matSunCross = trackM(
    new THREE.MeshBasicMaterial({
      map: tex.sunCross,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );

  // ── Floor + Base Slab ──
  tex.floor.repeat.set(ROOM_W / 0.6, ROOM_D / 0.6);
  tex.floorRough.repeat.set(ROOM_W / 0.6, ROOM_D / 0.6);
  tex.ceiling.repeat.set(ROOM_W / 1.2, ROOM_D / 1.2);

  const floor = new THREE.Mesh(trackG(new THREE.BoxGeometry(ROOM_W, 0.08, ROOM_D)), matFloor);
  floor.position.set(0, -0.04, 0);
  floor.receiveShadow = true;
  group.add(floor);

  const slab = new THREE.Mesh(trackG(new RoundedBoxGeometry(ROOM_W + WALL_T * 2, 0.26, ROOM_D + WALL_T * 2, 2, 0.02)), matSlab);
  slab.position.set(0, -0.21, 0);
  slab.receiveShadow = true;
  group.add(slab);

  const addWallBox = (parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(trackG(new THREE.BoxGeometry(w, h, d)), matWall);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // ── North Wall (-Z) with High Daylight Window ──
  const northZ = -ROOM_D / 2 - WALL_T / 2;
  const northGroup = new THREE.Group();
  const winBottom = WINDOW_Y - WINDOW_H / 2;
  const winTop = WINDOW_Y + WINDOW_H / 2;
  addWallBox(northGroup, ROOM_W + WALL_T * 2, winBottom, WALL_T, 0, winBottom / 2, northZ);
  addWallBox(northGroup, ROOM_W + WALL_T * 2, WALL_H - winTop, WALL_T, 0, winTop + (WALL_H - winTop) / 2, northZ);
  const nwLeftW = WINDOW_X - WINDOW_W / 2 - (-ROOM_W / 2 - WALL_T);
  addWallBox(northGroup, nwLeftW, WINDOW_H, WALL_T, -ROOM_W / 2 - WALL_T + nwLeftW / 2, WINDOW_Y, northZ);
  const nwRightW = ROOM_W / 2 + WALL_T - (WINDOW_X + WINDOW_W / 2);
  addWallBox(northGroup, nwRightW, WINDOW_H, WALL_T, WINDOW_X + WINDOW_W / 2 + nwRightW / 2, WINDOW_Y, northZ);

  // Window sky backing, frame, mullions, sill, rubber duck
  const skyPlane = new THREE.Mesh(trackG(new THREE.PlaneGeometry(WINDOW_W, WINDOW_H)), matSky);
  skyPlane.position.set(WINDOW_X, WINDOW_Y, northZ - 0.04);
  pickable(skyPlane, { kind: "secret", secret: "window" });
  northGroup.add(skyPlane);

  const sill = new THREE.Mesh(trackG(new RoundedBoxGeometry(WINDOW_W + 0.18, 0.06, 0.30, 2, 0.012)), matEnamel);
  sill.position.set(WINDOW_X, winBottom - 0.015, northZ + 0.06);
  sill.castShadow = true;
  sill.receiveShadow = true;
  northGroup.add(sill);

  const mullV = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.06, WINDOW_H, 0.07)), matEnamel);
  mullV.position.set(WINDOW_X, WINDOW_Y, northZ + 0.02);
  northGroup.add(mullV);
  const mullH = new THREE.Mesh(trackG(new THREE.BoxGeometry(WINDOW_W, 0.05, 0.07)), matEnamel);
  mullH.position.set(WINDOW_X, WINDOW_Y, northZ + 0.02);
  northGroup.add(mullH);

  // Window rubber duck secret
  const duck = new THREE.Group();
  duck.position.set(WINDOW_X + 0.88, winBottom + 0.062, northZ + 0.13);
  const duckBody = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.062, 12, 10)), matDuck);
  duckBody.scale.set(1.2, 0.85, 0.9);
  const duckHead = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.042, 10, 8)), matDuck);
  duckHead.position.set(0.046, 0.056, 0);
  const duckBeak = new THREE.Mesh(trackG(new THREE.ConeGeometry(0.02, 0.038, 7)), matHot);
  duckBeak.rotation.z = -Math.PI / 2;
  duckBeak.position.set(0.092, 0.052, 0);
  duck.add(duckBody, duckHead, duckBeak);
  pickable(duckBody, { kind: "secret", secret: "duck" });
  pickable(duckHead, { kind: "secret", secret: "duck" });
  northGroup.add(duck);

  // North baseboard trim
  const baseNorth = new THREE.Mesh(trackG(new THREE.BoxGeometry(ROOM_W, 0.12, 0.04)), matTrim);
  baseNorth.position.set(0, 0.06, -ROOM_D / 2 + 0.02);
  northGroup.add(baseNorth);

  // Pegboard + real tools + checklist note mounted cleanly BELOW the window sill (top 1.56 m < sill 1.80 m!)
  const peg = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.56, 0.54, 0.03)), matPeg);
  peg.position.set(BENCH_POS.x + 0.32, 1.29, -ROOM_D / 2 + 0.02);
  peg.castShadow = true;
  peg.receiveShadow = true;
  northGroup.add(peg);

  // Mounted tools on pegboard (wrench, screwdriver, steel rule)
  const wrench = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.03, 0.22, 0.018)), matShelfSteel);
  wrench.position.set(BENCH_POS.x - 0.28, 1.30, -ROOM_D / 2 + 0.045);
  const wrenchHead = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.026, 0.01, 6, 12, Math.PI * 1.45)), matShelfSteel);
  wrenchHead.position.set(BENCH_POS.x - 0.28, 1.42, -ROOM_D / 2 + 0.045);
  wrenchHead.rotation.z = Math.PI * 0.78;
  northGroup.add(wrench, wrenchHead);

  const driverHandle = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.018, 0.016, 0.10, 8)), matCopper);
  driverHandle.position.set(BENCH_POS.x - 0.14, 1.38, -ROOM_D / 2 + 0.048);
  const driverShaft = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 6)), matShelfSteel);
  driverShaft.position.set(BENCH_POS.x - 0.14, 1.26, -ROOM_D / 2 + 0.048);
  northGroup.add(driverHandle, driverShaft);

  const rule = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.32, 0.028, 0.008)), matCopper);
  rule.position.set(BENCH_POS.x + 0.28, 1.46, -ROOM_D / 2 + 0.042);
  northGroup.add(rule);

  const note = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.28, 0.36)), matNote);
  note.position.set(BENCH_POS.x + 0.80, 1.29, -ROOM_D / 2 + 0.045);
  note.rotation.z = -0.04;
  pickable(note, { kind: "note", noteId: "note-01" });
  northGroup.add(note);

  group.add(northGroup);

  // ── East Wall (+X) with Breaker Panel, Thermostat & Coat Hook ──
  const eastX = ROOM_W / 2 + WALL_T / 2;
  const eastGroup = new THREE.Group();
  addWallBox(eastGroup, WALL_T, WALL_H, ROOM_D + WALL_T * 2, eastX, WALL_H / 2, 0);
  const baseEast = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.04, 0.12, ROOM_D)), matTrim);
  baseEast.position.set(ROOM_W / 2 - 0.02, 0.06, 0);
  eastGroup.add(baseEast);

  // Electrical breaker panel
  const breakerBox = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.11, 0.64, 0.44, 2, 0.012)), matSteel);
  breakerBox.position.set(ROOM_W / 2 - 0.055, BREAKER_POS.y, BREAKER_POS.z);
  breakerBox.castShadow = true;
  pickable(breakerBox, { kind: "secret", secret: "basement" });
  eastGroup.add(breakerBox);
  const breakerFace = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.38, 0.56)), matBreaker);
  breakerFace.rotation.y = -Math.PI / 2;
  breakerFace.position.set(ROOM_W / 2 - 0.112, BREAKER_POS.y, BREAKER_POS.z);
  pickable(breakerFace, { kind: "secret", secret: "basement" });
  eastGroup.add(breakerFace);

  // Copper power conduit with crisp orthogonal wall runs (zero spline overshoot, never floats or cuts stool!)
  const conduitPath = new THREE.CurvePath<THREE.Vector3>();
  const cPts = [
    new THREE.Vector3(ROOM_W / 2 - 0.04, BREAKER_POS.y - 0.32, BREAKER_POS.z),
    new THREE.Vector3(ROOM_W / 2 - 0.04, 0.28, BREAKER_POS.z),
    new THREE.Vector3(ROOM_W / 2 - 0.04, 0.28, -ROOM_D / 2 + 0.05),
    new THREE.Vector3(BENCH_POS.x + 0.42, 0.28, -ROOM_D / 2 + 0.05),
    new THREE.Vector3(BENCH_POS.x + 0.42, 0.66, -ROOM_D / 2 + 0.05),
    new THREE.Vector3(BENCH_POS.x + 0.42, 0.66, BENCH_POS.z - 0.36),
  ];
  for (let i = 0; i < cPts.length - 1; i++) conduitPath.add(new THREE.LineCurve3(cPts[i], cPts[i + 1]));
  const conduit = new THREE.Mesh(trackG(new THREE.TubeGeometry(conduitPath, 24, 0.018, 7, false)), matCopper);
  eastGroup.add(conduit);

  // Thermostat on east wall
  const thermBody = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.06, 0.22, 0.18, 2, 0.012)), matEnamel);
  thermBody.position.set(ROOM_W / 2 - 0.03, THERM_POS.y, THERM_POS.z);
  thermBody.castShadow = true;
  pickable(thermBody, { kind: "secret", secret: "thermostat" });
  eastGroup.add(thermBody);
  const thermReadoutMat = trackM(
    new THREE.MeshStandardMaterial({
      color: "#2F7FD1",
      emissive: "#2F7FD1",
      emissiveIntensity: 0.72,
      roughness: 0.25,
    }),
  );
  const thermScreen = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.11, 0.075)), thermReadoutMat);
  thermScreen.rotation.y = -Math.PI / 2;
  thermScreen.position.set(ROOM_W / 2 - 0.062, THERM_POS.y + 0.03, THERM_POS.z);
  eastGroup.add(thermScreen);

  // Coat hook rail + hanging shop jacket near the door
  const hookRail = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.03, 0.08, 0.56)), matOak);
  hookRail.position.set(ROOM_W / 2 - 0.02, 1.62, 1.85);
  eastGroup.add(hookRail);
  for (const hz of [1.68, 1.85, 2.02]) {
    const hook = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.055, 0.02, 0.02)), matCopper);
    hook.position.set(ROOM_W / 2 - 0.045, 1.62, hz);
    eastGroup.add(hook);
  }
  const jacket = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.12, 0.78, 0.34, 2, 0.04)), matJacket);
  jacket.position.set(ROOM_W / 2 - 0.08, 1.22, 1.85);
  jacket.castShadow = true;
  eastGroup.add(jacket);

  group.add(eastGroup);

  // ── Cutaway South Wall (+Z) with Real Door & Ribbed Garage Roll-Up Door ──
  const southGroup = new THREE.Group();
  const southZ = ROOM_D / 2 + WALL_T / 2;
  addWallBox(southGroup, ROOM_W + WALL_T * 2, WALL_H, WALL_T, 0, WALL_H / 2, southZ);

  // Pedestrian entry door on east side of south wall
  const doorFrame = new THREE.Mesh(trackG(new THREE.BoxGeometry(DOOR_W + 0.14, DOOR_H + 0.08, 0.09)), matEnamel);
  doorFrame.position.set(DOOR_X, (DOOR_H + 0.08) / 2, ROOM_D / 2 - 0.01);
  southGroup.add(doorFrame);
  const doorLeaf = new THREE.Mesh(trackG(new THREE.BoxGeometry(DOOR_W, DOOR_H, 0.06)), matDoor);
  doorLeaf.position.set(DOOR_X, DOOR_H / 2, ROOM_D / 2 - 0.03);
  doorLeaf.receiveShadow = true;
  southGroup.add(doorLeaf);
  const kickPlate = new THREE.Mesh(trackG(new THREE.BoxGeometry(DOOR_W - 0.06, 0.22, 0.012)), matShelfSteel);
  kickPlate.position.set(DOOR_X, 0.13, ROOM_D / 2 - 0.064);
  southGroup.add(kickPlate);
  const doorHandle = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.14, 0.03, 0.065)), matCopper);
  doorHandle.position.set(DOOR_X - DOOR_W / 2 + 0.14, 1.02, ROOM_D / 2 - 0.08);
  southGroup.add(doorHandle);

  // Ribbed steel garage roll-up door on west-center bay of south wall
  const garageDoorMesh = new THREE.Mesh(trackG(new THREE.PlaneGeometry(3.2, 2.35)), matGarageDoor);
  garageDoorMesh.rotation.y = Math.PI;
  garageDoorMesh.position.set(-1.35, 1.175, ROOM_D / 2 - 0.015);
  southGroup.add(garageDoorMesh);
  const gdFrame = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.38, 0.10, 0.08)), matSteel);
  gdFrame.position.set(-1.35, 2.39, ROOM_D / 2 - 0.03);
  southGroup.add(gdFrame);

  const baseSouth = new THREE.Mesh(trackG(new THREE.BoxGeometry(ROOM_W, 0.12, 0.04)), matTrim);
  baseSouth.position.set(0, 0.06, ROOM_D / 2 - 0.02);
  southGroup.add(baseSouth);
  group.add(southGroup);

  // ── Ceiling + Daylight Shop Lamps + Overhead Cable Tray (cut away in overview) ──
  const ceilingGroup = new THREE.Group();
  const ceiling = new THREE.Mesh(trackG(new THREE.BoxGeometry(ROOM_W + WALL_T * 2, 0.14, ROOM_D + WALL_T * 2)), matCeiling);
  ceiling.position.set(0, WALL_H + 0.07, 0);
  ceilingGroup.add(ceiling);

  // Two suspended fluorescent/LED daylight shop lamps
  for (const lx of [-1.45, 1.65]) {
    const housing = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.72, 0.07, 0.34)), matEnamel);
    housing.position.set(lx, WALL_H - 0.18, -0.35);
    ceilingGroup.add(housing);
    const diffuser = new THREE.Mesh(trackG(new THREE.PlaneGeometry(1.62, 0.24)), matLampFace);
    diffuser.rotation.x = Math.PI / 2;
    diffuser.position.set(lx, WALL_H - 0.217, -0.35);
    ceilingGroup.add(diffuser);
    for (const rx of [-0.62, 0.62]) {
      const rod = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.01, 0.01, 0.18, 6)), matSteel);
      rod.position.set(lx + rx, WALL_H - 0.09, -0.35);
      ceilingGroup.add(rod);
    }
  }

  // Overhead steel cable tray linking bench side across the room toward east wall
  const tray = new THREE.Mesh(trackG(new THREE.BoxGeometry(5.6, 0.05, 0.26)), matShelfSteel);
  tray.position.set(0.2, WALL_H - 0.36, -2.55);
  ceilingGroup.add(tray);
  for (const rx of [-2.2, 0.2, 2.6]) {
    const drop = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 6)), matSteel);
    drop.position.set(rx, WALL_H - 0.17, -2.55);
    ceilingGroup.add(drop);
  }
  group.add(ceilingGroup);

  // ── Expandable West Wall (-X) + Signature Plot Expansion Tiles ──
  const sideWallGroup = new THREE.Group();
  const westWall = addWallBox(sideWallGroup, WALL_T, WALL_H, ROOM_D + WALL_T * 2, -ROOM_W / 2 - WALL_T / 2, WALL_H / 2, 0);
  westWall.name = "ca-expand-wall";
  const baseWest = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.04, 0.12, ROOM_D)), matTrim);
  baseWest.position.set(-ROOM_W / 2 + 0.02, 0.06, 0);
  sideWallGroup.add(baseWest);
  group.add(sideWallGroup);

  const expandGroup = new THREE.Group();
  const expandCols = 2;
  const expandRows = 5;
  const tileW = EXPAND_W / expandCols;
  const tileD = ROOM_D / expandRows;
  const expandTileGeo = trackG(new RoundedBoxGeometry(tileW - 0.03, 0.08, tileD - 0.03, 2, 0.012));
  const expandTiles: Array<{ x: number; z: number; y: number; targetY: number; delay: number; started: boolean }> = [];
  const expandTilesInst = new THREE.InstancedMesh(expandTileGeo, matFloor, expandCols * expandRows);
  expandTilesInst.receiveShadow = true;
  expandTilesInst.castShadow = false;
  expandTilesInst.visible = false;
  expandGroup.add(expandTilesInst);
  const tileDummy = new THREE.Object3D();
  for (let c = 0; c < expandCols; c++) {
    for (let r = 0; r < expandRows; r++) {
      const idx = c * expandRows + r;
      const tx = -ROOM_W / 2 - (c + 0.5) * tileW;
      const tz = -ROOM_D / 2 + (r + 0.5) * tileD;
      tileDummy.position.set(tx, 2.4, tz);
      tileDummy.scale.setScalar(0);
      tileDummy.updateMatrix();
      expandTilesInst.setMatrixAt(idx, tileDummy.matrix);
      expandTiles.push({ x: tx, z: tz, y: 2.4, targetY: -0.04, delay: idx * 0.055, started: false });
    }
  }
  expandTilesInst.instanceMatrix.needsUpdate = true;
  const expandSlab = new THREE.Mesh(trackG(new RoundedBoxGeometry(EXPAND_W + 0.14, 0.26, ROOM_D + WALL_T * 2, 2, 0.02)), matSlab);
  expandSlab.position.set(-ROOM_W / 2 - EXPAND_W / 2 - 0.04, -0.21, 0);
  expandSlab.visible = false;
  expandGroup.add(expandSlab);

  const expandNorth = addWallBox(expandGroup, EXPAND_W + WALL_T, WALL_H, WALL_T, -ROOM_W / 2 - EXPAND_W / 2 - WALL_T / 2, WALL_H / 2, northZ);
  expandNorth.visible = false;
  const expandSouth = addWallBox(expandGroup, EXPAND_W + WALL_T, WALL_H, WALL_T, -ROOM_W / 2 - EXPAND_W / 2 - WALL_T / 2, WALL_H / 2, southZ);
  expandSouth.visible = false;
  const expandCeiling = new THREE.Mesh(trackG(new THREE.BoxGeometry(EXPAND_W + WALL_T, 0.14, ROOM_D + WALL_T * 2)), matCeiling);
  expandCeiling.position.set(-ROOM_W / 2 - EXPAND_W / 2 - WALL_T / 2, WALL_H + 0.07, 0);
  expandCeiling.visible = false;
  expandGroup.add(expandCeiling);
  group.add(expandGroup);

  // ── Sunlit Window Cross Decal on Floor + Sparse Drifting Dust Motes ──
  const sunCrossMesh = new THREE.Mesh(trackG(new THREE.PlaneGeometry(3.2, 2.2)), matSunCross);
  sunCrossMesh.rotation.x = -Math.PI / 2;
  sunCrossMesh.position.set(WINDOW_X + 0.15, 0.005, -0.75);
  group.add(sunCrossMesh);

  const beamMat = trackM(
    new THREE.MeshBasicMaterial({
      color: "#FFF4D6",
      transparent: true,
      opacity: 0.04,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const beam = new THREE.Mesh(trackG(new THREE.PlaneGeometry(2.5, 3.3)), beamMat);
  beam.position.set(WINDOW_X + 0.1, 1.32, -2.0);
  beam.rotation.set(-0.62, 0.06, -0.1);
  group.add(beam);

  const moteCount = 30;
  const motePos = new Float32Array(moteCount * 3);
  const moteSeed = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = WINDOW_X - 1.0 + ((i * 37) % 100) / 42;
    motePos[i * 3 + 1] = 0.55 + ((i * 53) % 100) / 50;
    motePos[i * 3 + 2] = -2.4 + ((i * 71) % 100) / 36;
    moteSeed[i] = i * 1.37;
  }
  const moteGeo = trackG(new THREE.BufferGeometry());
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  const moteMat = trackM(
    new THREE.PointsMaterial({
      map: tex.dust,
      size: 0.048,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      sizeAttenuation: true,
    }),
  );
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  // Move instDummy declaration above first use in bench/desk legs
  const instDummy = new THREE.Object3D();
  const benchGroup = new THREE.Group();
  benchGroup.position.set(BENCH_POS.x, 0, BENCH_POS.z);

  const benchShad = new THREE.Mesh(trackG(new THREE.PlaneGeometry(BENCH_POS.w + 0.25, BENCH_POS.d + 0.25)), matShadow);
  benchShad.rotation.x = -Math.PI / 2;
  benchShad.position.set(0.04, 0.003, 0.04);
  benchGroup.add(benchShad);

  const benchTop = new THREE.Mesh(trackG(new RoundedBoxGeometry(BENCH_POS.w, 0.08, BENCH_POS.d, 2, 0.015)), matOak);
  benchTop.position.set(0, BENCH_POS.h, 0);
  benchTop.castShadow = true;
  benchTop.receiveShadow = true;
  benchGroup.add(benchTop);

  const bLegGeo = trackG(new THREE.BoxGeometry(0.07, BENCH_POS.h - 0.04, 0.07));
  const bLegsInst = new THREE.InstancedMesh(bLegGeo, matSteel, 4);
  bLegsInst.castShadow = true;
  bLegsInst.receiveShadow = true;
  [
    [-BENCH_POS.w / 2 + 0.09, -BENCH_POS.d / 2 + 0.09],
    [BENCH_POS.w / 2 - 0.09, -BENCH_POS.d / 2 + 0.09],
    [-BENCH_POS.w / 2 + 0.09, BENCH_POS.d / 2 - 0.09],
    [BENCH_POS.w / 2 - 0.09, BENCH_POS.d / 2 - 0.09],
  ].forEach(([lx, lz], i) => {
    instDummy.position.set(lx, (BENCH_POS.h - 0.04) / 2, lz);
    instDummy.rotation.set(0, 0, 0);
    instDummy.updateMatrix();
    bLegsInst.setMatrixAt(i, instDummy.matrix);
  });
  bLegsInst.instanceMatrix.needsUpdate = true;
  benchGroup.add(bLegsInst);
  const lowerShelf = new THREE.Mesh(trackG(new THREE.BoxGeometry(BENCH_POS.w - 0.16, 0.035, BENCH_POS.d - 0.16)), matShelfSteel);
  lowerShelf.position.set(0, 0.22, 0);
  lowerShelf.receiveShadow = true;
  benchGroup.add(lowerShelf);

  const underBox = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.46, 0.30, 0.40, 2, 0.012)), matBox);
  underBox.position.set(-0.56, 0.39, 0.02);
  underBox.rotation.y = 0.08;
  underBox.castShadow = true;
  benchGroup.add(underBox);

  // Anti-static parts tray & thermal paste syringe beside RIG 01
  const partsTray = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.36, 0.028, 0.28, 2, 0.008)), matMat);
  partsTray.position.set(-0.82, BENCH_POS.h + 0.054, 0.14);
  benchGroup.add(partsTray);

  const pasteTube = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 10)), matEnamel);
  pasteTube.rotation.z = Math.PI / 2;
  pasteTube.rotation.y = 0.32;
  pasteTube.position.set(0.56, BENCH_POS.h + 0.054, 0.24);
  benchGroup.add(pasteTube);

  const powerStrip = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.52, 0.045, 0.085, 2, 0.01)), matDark);
  powerStrip.position.set(0.42, 0.66, -0.36);
  benchGroup.add(powerStrip);

  // Mount the real openable BenchMachine
  const bench = buildBenchMachine(tex, 1);
  bench.group.position.set(HERO_LOCAL.x, BENCH_POS.h + 0.04, HERO_LOCAL.z);
  benchGroup.add(bench.group);

  // Anti-fatigue rubber mat on the floor where the player stands to build
  const floorMat = new THREE.Mesh(trackG(new RoundedBoxGeometry(1.4, 0.02, 0.66, 2, 0.008)), matMat);
  floorMat.position.set(HERO_LOCAL.x, 0.01, BENCH_POS.d / 2 + 0.42);
  floorMat.receiveShadow = true;
  benchGroup.add(floorMat);

  group.add(benchGroup);

  // ── The Model's Physical Body (lamp-lit glass block with instanced cells that grow with pM) ──
  const modelGroup = new THREE.Group();
  modelGroup.position.set(MODEL_POS.x, 0, MODEL_POS.z);

  const mShad = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.68, 0.68)), matShadow);
  mShad.rotation.x = -Math.PI / 2;
  mShad.position.set(0.02, 0.003, 0.02);
  modelGroup.add(mShad);

  const plinth = new THREE.Mesh(trackG(new RoundedBoxGeometry(MODEL_POS.w, MODEL_POS.plinthH, MODEL_POS.d, 2, 0.018)), matSteel);
  plinth.position.set(0, MODEL_POS.plinthH / 2, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  pickable(plinth, { kind: "model" });
  modelGroup.add(plinth);

  const collar = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.46, 0.045, 0.46, 2, 0.01)), matCopper);
  collar.position.set(0, MODEL_POS.plinthH + 0.022, 0);
  modelGroup.add(collar);

  const glassShell = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.38, 0.48, 0.38, 2, 0.014)), matGlass);
  glassShell.position.set(0, MODEL_POS.plinthH + 0.285, 0);
  pickable(glassShell, { kind: "model" });
  modelGroup.add(glassShell);

  const topCap = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.42, 0.032, 0.42, 2, 0.008)), matCopper);
  topCap.position.set(0, MODEL_POS.plinthH + 0.54, 0);
  modelGroup.add(topCap);

  // Instanced lattice of glowing cells inside the glass block (1 draw call for up to 64 cells!)
  const maxCells = 64;
  const cellGeo = trackG(new THREE.BoxGeometry(0.056, 0.056, 0.056));
  const cellMat = trackM(
    new THREE.MeshStandardMaterial({
      color: "#2F7FD1",
      emissive: "#2F7FD1",
      emissiveIntensity: 0.72,
      roughness: 0.25,
      metalness: 0.2,
    }),
  );
  const cellsInst = new THREE.InstancedMesh(cellGeo, cellMat, maxCells);
  const cellDummy = new THREE.Object3D();
  const cellColor = new THREE.Color();
  for (let i = 0; i < maxCells; i++) {
    const layer = Math.floor(i / 16);
    const rem = i % 16;
    const cx = (rem % 4) - 1.5;
    const cz = Math.floor(rem / 4) - 1.5;
    cellDummy.position.set(cx * 0.072, MODEL_POS.plinthH + 0.10 + layer * 0.078, cz * 0.072);
    cellDummy.scale.set(1, 1, 1);
    cellDummy.updateMatrix();
    cellsInst.setMatrixAt(i, cellDummy.matrix);
    cellColor.set((layer + rem) % 5 === 0 ? "#B8743A" : "#2F7FD1");
    cellsInst.setColorAt(i, cellColor);
  }
  cellsInst.count = 8; // Era 1 starts tiny!
  cellsInst.instanceMatrix.needsUpdate = true;
  if (cellsInst.instanceColor) cellsInst.instanceColor.needsUpdate = true;
  modelGroup.add(cellsInst);

  group.add(modelGroup);

  // ── Old Computer Desk + Monitor + Stool ──
  const deskGroup = new THREE.Group();
  deskGroup.position.set(DESK_POS.x, 0, DESK_POS.z);

  const dShad = new THREE.Mesh(trackG(new THREE.PlaneGeometry(DESK_POS.w + 0.2, DESK_POS.d + 0.2)), matShadow);
  dShad.rotation.x = -Math.PI / 2;
  dShad.position.set(0.03, 0.003, 0.03);
  deskGroup.add(dShad);

  const deskTop = new THREE.Mesh(trackG(new RoundedBoxGeometry(DESK_POS.w, 0.055, DESK_POS.d, 2, 0.012)), matOak);
  deskTop.position.set(0, DESK_POS.h, 0);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  deskGroup.add(deskTop);

  const dLegGeo = trackG(new THREE.BoxGeometry(0.055, DESK_POS.h - 0.02, 0.055));
  const dLegsInst = new THREE.InstancedMesh(dLegGeo, matSteel, 4);
  dLegsInst.castShadow = true;
  [
    [-DESK_POS.w / 2 + 0.08, -DESK_POS.d / 2 + 0.08],
    [DESK_POS.w / 2 - 0.08, -DESK_POS.d / 2 + 0.08],
    [-DESK_POS.w / 2 + 0.08, DESK_POS.d / 2 - 0.08],
    [DESK_POS.w / 2 - 0.08, DESK_POS.d / 2 - 0.08],
  ].forEach(([lx, lz], i) => {
    instDummy.position.set(lx, (DESK_POS.h - 0.02) / 2, lz);
    instDummy.rotation.set(0, 0, 0);
    instDummy.updateMatrix();
    dLegsInst.setMatrixAt(i, instDummy.matrix);
  });
  dLegsInst.instanceMatrix.needsUpdate = true;
  deskGroup.add(dLegsInst);

  // Vintage beige old computer tower
  const oldTower = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.22, 0.44, 0.44, 2, 0.014)), matBeige);
  oldTower.position.set(0.56, DESK_POS.h + 0.245, -0.06);
  oldTower.castShadow = true;
  pickable(oldTower, { kind: "secret", secret: "oldLaptop" });
  deskGroup.add(oldTower);
  const oldSlot = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.16, 0.036, 0.014)), matDark);
  oldSlot.position.set(0.56, DESK_POS.h + 0.36, 0.162);
  deskGroup.add(oldSlot);

  // CRT / boxy monitor showing live tex.screen
  const monBase = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.32, 0.032, 0.26, 2, 0.008)), matBeige);
  monBase.position.set(-0.08, DESK_POS.h + 0.044, -0.08);
  deskGroup.add(monBase);
  const monBody = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.58, 0.42, 0.34, 2, 0.02)), matBeige);
  monBody.position.set(-0.08, DESK_POS.h + 0.27, -0.10);
  monBody.castShadow = true;
  pickable(monBody, { kind: "secret", secret: "oldLaptop" });
  deskGroup.add(monBody);
  const monScreen = new THREE.Mesh(trackG(new THREE.PlaneGeometry(MONITOR_GLASS.w, MONITOR_GLASS.h)), matScreen);
  monScreen.position.set(-0.08, DESK_POS.h + 0.275, 0.072);
  pickable(monScreen, { kind: "model" });
  deskGroup.add(monScreen);

  // Tactile mechanical keyboard, mouse + pad, notebook, desk lamp & mug with handle + coffee!
  const matKb = trackM(new THREE.MeshStandardMaterial({ map: tex.keyboard, roughness: 0.62, metalness: 0.04 }));
  const kb = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.44, 0.028, 0.16, 2, 0.008)), matBeige);
  kb.position.set(-0.08, DESK_POS.h + 0.042, 0.22);
  pickable(kb, { kind: "secret", secret: "oldLaptop" });
  deskGroup.add(kb);
  const kbKeys = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.41, 0.135)), matKb);
  kbKeys.rotation.x = -Math.PI / 2;
  kbKeys.position.set(-0.08, DESK_POS.h + 0.057, 0.22);
  deskGroup.add(kbKeys);

  // Mouse pad + vintage beige mouse
  const mousePad = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.22, 0.006, 0.20, 1, 0.002)), matMat);
  mousePad.position.set(0.29, DESK_POS.h + 0.031, 0.22);
  deskGroup.add(mousePad);
  const mouseBody = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.062, 0.026, 0.098, 2, 0.012)), matBeige);
  mouseBody.position.set(0.29, DESK_POS.h + 0.047, 0.22);
  deskGroup.add(mouseBody);

  // Small copper desk lamp on back-left corner
  const lampBase = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.075, 0.085, 0.024, 14)), matCopper);
  lampBase.position.set(-0.62, DESK_POS.h + 0.04, -0.18);
  const lampStem = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.01, 0.01, 0.34, 8)), matCopper);
  lampStem.position.set(-0.62, DESK_POS.h + 0.20, -0.18);
  lampStem.rotation.z = -0.18;
  const lampShade = new THREE.Mesh(trackG(new THREE.ConeGeometry(0.095, 0.12, 14)), matSteel);
  lampShade.position.set(-0.54, DESK_POS.h + 0.35, -0.14);
  lampShade.rotation.z = -0.58;
  const lampBulb = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.028, 8, 8)), matLampFace);
  lampBulb.position.set(-0.51, DESK_POS.h + 0.32, -0.14);
  deskGroup.add(lampBase, lampStem, lampShade, lampBulb);

  // Spiral notebook with pen beside coffee mug
  const notebook = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.18, 0.014, 0.24, 1, 0.003)), matEnamel);
  notebook.position.set(-0.46, DESK_POS.h + 0.035, 0.18);
  notebook.rotation.y = 0.14;
  deskGroup.add(notebook);

  const mug = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.044, 0.04, 0.095, 14)), matEnamel);
  mug.position.set(-0.66, DESK_POS.h + 0.075, 0.18);
  mug.castShadow = true;
  const mugHandle = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.024, 0.006, 6, 12, Math.PI * 1.25)), matEnamel);
  mugHandle.rotation.z = -Math.PI * 0.62;
  mugHandle.position.set(-0.70, DESK_POS.h + 0.075, 0.18);
  const coffee = new THREE.Mesh(trackG(new THREE.CircleGeometry(0.038, 12)), trackM(new THREE.MeshStandardMaterial({ color: "#3A2618", roughness: 0.28 })));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.set(-0.66, DESK_POS.h + 0.123, 0.18);
  deskGroup.add(mug, mugHandle, coffee);

  group.add(deskGroup);

  // Workshop stool in front of desk
  const stoolGroup = new THREE.Group();
  stoolGroup.position.set(STOOL_POS.x, 0, STOOL_POS.z);
  const stoolSeat = new THREE.Mesh(trackG(new THREE.CylinderGeometry(STOOL_POS.r, STOOL_POS.r - 0.02, 0.06, 16)), matOak);
  stoolSeat.position.y = STOOL_POS.h;
  stoolSeat.castShadow = true;
  stoolGroup.add(stoolSeat);
  const stoolPole = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.028, 0.028, STOOL_POS.h - 0.06, 8)), matSteel);
  stoolPole.position.y = (STOOL_POS.h - 0.06) / 2;
  stoolGroup.add(stoolPole);
  const stoolBase = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.18, 0.22, 0.04, 12)), matSteel);
  stoolBase.position.y = 0.02;
  stoolGroup.add(stoolBase);
  group.add(stoolGroup);

  // Storage shelf planks (1 InstancedMesh), posts (1 InstancedMesh), and labeled boxes (1 InstancedMesh)
  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(SHELF_POS.x, 0, SHELF_POS.z);

  const plankInst = new THREE.InstancedMesh(trackG(new THREE.BoxGeometry(SHELF_POS.w, 0.036, SHELF_POS.d)), matShelfSteel, 4);
  plankInst.castShadow = true;
  plankInst.receiveShadow = true;
  [0.18, 0.72, 1.28, 1.82].forEach((sy, i) => {
    instDummy.position.set(0, sy, 0);
    instDummy.rotation.set(0, 0, 0);
    instDummy.updateMatrix();
    plankInst.setMatrixAt(i, instDummy.matrix);
  });
  plankInst.instanceMatrix.needsUpdate = true;
  shelfGroup.add(plankInst);

  const postInst = new THREE.InstancedMesh(trackG(new THREE.BoxGeometry(0.045, SHELF_POS.h, 0.045)), matShelfSteel, 4);
  [
    [-SHELF_POS.w / 2 + 0.03, -SHELF_POS.d / 2 + 0.03],
    [SHELF_POS.w / 2 - 0.03, -SHELF_POS.d / 2 + 0.03],
    [-SHELF_POS.w / 2 + 0.03, SHELF_POS.d / 2 - 0.03],
    [SHELF_POS.w / 2 - 0.03, SHELF_POS.d / 2 - 0.03],
  ].forEach(([px, pz], i) => {
    instDummy.position.set(px, SHELF_POS.h / 2, pz);
    instDummy.rotation.set(0, 0, 0);
    instDummy.updateMatrix();
    postInst.setMatrixAt(i, instDummy.matrix);
  });
  postInst.instanceMatrix.needsUpdate = true;
  shelfGroup.add(postInst);

  const boxDefs: [number, number, number][] = [
    [0.34, -0.62, 0.05],
    [0.34, -0.14, -0.04],
    [0.88, -0.45, 0.08],
    [0.88, 0.28, -0.06],
    [1.44, -0.58, -0.02],
    [1.44, 0.42, 0.09],
  ];
  const shelfBoxes = new THREE.InstancedMesh(trackG(new RoundedBoxGeometry(0.38, 0.28, 0.34, 2, 0.01)), matBox, boxDefs.length);
  shelfBoxes.castShadow = true;
  boxDefs.forEach(([by, bz, rot], i) => {
    instDummy.position.set(0.02, by, bz);
    instDummy.rotation.set(0, rot, 0);
    instDummy.updateMatrix();
    shelfBoxes.setMatrixAt(i, instDummy.matrix);
  });
  shelfBoxes.instanceMatrix.needsUpdate = true;
  shelfGroup.add(shelfBoxes);
  group.add(shelfGroup);

  const stackGroup = new THREE.Group();
  stackGroup.position.set(BOX_STACK_POS.x, 0, BOX_STACK_POS.z);
  const stackA = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.56, 0.44, 0.50, 2, 0.012)), matCardboard);
  stackA.position.set(0, 0.22, 0);
  stackA.rotation.y = 0.09;
  stackA.castShadow = true;
  const stackB = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.44, 0.36, 0.42, 2, 0.012)), matBox);
  stackB.position.set(-0.04, 0.62, 0.02);
  stackB.rotation.y = -0.14;
  stackB.castShadow = true;
  stackGroup.add(stackA, stackB);
  group.add(stackGroup);

  // Deliveries: one instanced box, dropped from a hand's height when it comes
  const CRATE_SPOTS = [[0, 0.21, 0, 0.06], [-0.03, 0.6, 0.01, -0.12], [-0.62, 0.21, 0.1, 0.22]] as const;
  const crates = new THREE.InstancedMesh(trackG(new RoundedBoxGeometry(CRATE_POS.w, 0.4, CRATE_POS.d, 2, 0.012)), matCardboard, 3);
  const crateTape = new THREE.InstancedMesh(trackG(new THREE.BoxGeometry(CRATE_POS.w + 0.004, 0.404, 0.07)), matCopper, 3);
  crates.position.set(CRATE_POS.x, 0, CRATE_POS.z);
  crateTape.position.copy(crates.position);
  crates.castShadow = true;
  crates.frustumCulled = crateTape.frustumCulled = false;
  pickable(crates, { kind: "crates" });
  group.add(crates, crateTape);
  let crateCount = -1, crateT = 1;
  const drawCrates = () => {
    CRATE_SPOTS.forEach(([x, y, z, turn], i) => {
      const last = i === Math.min(3, crateCount) - 1, fall = last ? (1 - crateT) * (1 - crateT) * 0.5 : 0;
      instDummy.position.set(x, y + fall, z);
      instDummy.rotation.set(0, turn, 0);
      instDummy.scale.setScalar(i < crateCount ? 1 : 0);
      instDummy.updateMatrix();
      crates.setMatrixAt(i, instDummy.matrix);
      crateTape.setMatrixAt(i, instDummy.matrix);
    });
    instDummy.scale.setScalar(1);
    instDummy.rotation.set(0, 0, 0);
    crates.instanceMatrix.needsUpdate = crateTape.instanceMatrix.needsUpdate = true;
    crates.computeBoundingSphere();
    crates.visible = crateTape.visible = crateCount > 0;
    shadowDirty = true;
  };

  // ── Sagging Cables Routed Cleanly Behind Tabletops into Model Plinth Collar ──
  const benchToModelCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(BENCH_POS.x + HERO_LOCAL.x + 0.02, BENCH_POS.h + 0.14, BENCH_POS.z + HERO_LOCAL.z - 0.22),
    new THREE.Vector3(-0.72, BENCH_POS.h + 0.06, -3.14),
    new THREE.Vector3(-0.14, 0.68, -3.14),
    new THREE.Vector3(MODEL_POS.x - 0.22, MODEL_POS.plinthH - 0.04, MODEL_POS.z - 0.16),
  ]);
  const benchCable = new THREE.Mesh(trackG(new THREE.TubeGeometry(benchToModelCurve, 26, 0.016, 7, false)), matDark);
  group.add(benchCable);

  const deskToModelCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(DESK_POS.x + 0.48, DESK_POS.h + 0.16, DESK_POS.z - 0.28),
    new THREE.Vector3(1.78, DESK_POS.h - 0.08, -3.12),
    new THREE.Vector3(1.16, 0.66, -3.12),
    new THREE.Vector3(MODEL_POS.x + 0.22, MODEL_POS.plinthH - 0.04, MODEL_POS.z - 0.16),
  ]);
  const deskCable = new THREE.Mesh(trackG(new THREE.TubeGeometry(deskToModelCurve, 24, 0.015, 7, false)), matDark);
  group.add(deskCable);

  // One InstancedMesh for ALL data-flow light packets (1 draw call instead of 7!)
  const packetGeo = trackG(new THREE.SphereGeometry(0.026, 8, 8));
  const benchPacketCount = 4;
  const deskPacketCount = 3;
  const packetsInst = new THREE.InstancedMesh(packetGeo, matPacket, benchPacketCount + deskPacketCount);
  packetsInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(packetsInst);
  const packetDummy = new THREE.Object3D();
  const packetPt = new THREE.Vector3();

  // ── Instanced Bulk Hardware Group ──
  group.add(hardware.group);

  // ── Copper & Paper-White Floor Plot Tape (never cold/hot colors!) ──
  const plotSlots: PlotSlot[] = PLOT_LAYOUTS.map((p) => {
    const tapeTex = tex.makePlotTape(p.label, PLOT_BY_ID.get(p.id)?.price ?? 0);
    const mat = trackM(
      new THREE.MeshBasicMaterial({
        map: tapeTex,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      }),
    );
    const m = new THREE.Mesh(trackG(new THREE.PlaneGeometry(p.sizeX, p.sizeZ)), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(p.x, 0.006, p.z);
    pickable(m, { kind: "plot", plotId: p.id });
    group.add(m);
    return { id: p.id, altId: p.altId, mesh: m, x: p.x, z: p.z, owned: false };
  });

  // ── Signature Moment ("plotOpened") ──
  let expandAnim: { active: boolean; t: number; goalX: number } = { active: false, t: 0, goalX: 0 };
  let wallShiftX = 0;
  let shadowDirty = true;
  let moteTime = 0;
  let isOverview = false;
  let lastCells = 8;

  const applyExpandedFinal = () => {
    wallShiftX = expandAnim.goalX;
    sideWallGroup.position.x = wallShiftX;
    expandSlab.visible = true;
    expandNorth.visible = true;
    expandSouth.visible = !isOverview;
    expandCeiling.visible = !isOverview;
    expandTilesInst.visible = true;
    expandTiles.forEach((tile, idx) => {
      tile.y = tile.targetY;
      tile.started = true;
      tileDummy.position.set(tile.x, tile.targetY, tile.z);
      tileDummy.scale.setScalar(1);
      tileDummy.updateMatrix();
      expandTilesInst.setMatrixAt(idx, tileDummy.matrix);
    });
    expandTilesInst.instanceMatrix.needsUpdate = true;
    expandAnim.active = false;
    shadowDirty = true;
  };

  const heroPos = new THREE.Vector3(BENCH_POS.x + HERO_LOCAL.x, BENCH_POS.h + 0.34, BENCH_POS.z + HERO_LOCAL.z);
  const modelPos = new THREE.Vector3(MODEL_POS.x, MODEL_POS.plinthH + 0.28, MODEL_POS.z);

  return {
    group,
    bench,
    heroPos,
    modelPos,
    monitor: monScreen,
    plotSlots,
    interactables,

    setCrates: (count) => {
      if (count === crateCount) return;
      crateT = crateCount >= 0 && count > crateCount ? 0 : 1;
      crateCount = count;
      drawCrates();
    },

    setCutaway: (overview: boolean) => {
      if (isOverview === overview) return;
      isOverview = overview;
      ceilingGroup.visible = !overview;
      southGroup.visible = !overview;
      if (expandSlab.visible) {
        expandCeiling.visible = !overview;
        expandSouth.visible = !overview;
      }
      shadowDirty = true;
    },

    setPlots: (plots) => {
      for (const slot of plotSlots) {
        const match = plots.find((p) => p.id === slot.id || p.id === slot.altId);
        slot.owned = match?.owned ?? false;
        slot.mesh.visible = !slot.owned && (match?.open ?? false);
      }
    },

    setModelSize: (pM: number) => {
      // Scale smoothly from tiny 4-cell glass block in Era 1 up to full 64-cell lattice
      const cells = Math.max(4, Math.min(maxCells, Math.round(4 + Math.log10(Math.max(1, pM)) * 18)));
      if (cells === lastCells) return;
      lastCells = cells;
      cellsInst.count = cells;
      const hScale = Math.min(1.45, 0.52 + (cells / maxCells) * 0.93);
      glassShell.scale.y = hScale;
      glassShell.position.y = MODEL_POS.plinthH + 0.045 + 0.24 * hScale;
      topCap.position.y = MODEL_POS.plinthH + 0.045 + 0.48 * hScale + 0.014;
    },

    triggerPlotOpened: (plotId, reduced = false) => {
      if (plotId) {
        const slot = plotSlots.find((s) => s.id === plotId || s.altId === plotId);
        if (slot) {
          slot.owned = true;
          slot.mesh.visible = false;
        }
      }
      expandAnim = { active: true, t: 0, goalX: -EXPAND_W };
      shadowDirty = true;
      if (reduced) {
        applyExpandedFinal();
      } else {
        expandSlab.visible = true;
        expandNorth.visible = true;
        expandSouth.visible = !isOverview;
        expandCeiling.visible = !isOverview;
        expandTilesInst.visible = true;
        expandTiles.forEach((tile, idx) => {
          tile.y = 2.4;
          tile.started = false;
          tileDummy.position.set(tile.x, 2.4, tile.z);
          tileDummy.scale.setScalar(0);
          tileDummy.updateMatrix();
          expandTilesInst.setMatrixAt(idx, tileDummy.matrix);
        });
        expandTilesInst.instanceMatrix.needsUpdate = true;
      }
    },

    skipPlotAnimation: () => {
      if (expandAnim.active) applyExpandedFinal();
    },

    getExpansionX: () => wallShiftX,

    needsShadowUpdate: () => {
      const d = shadowDirty || bench.needsShadowUpdate();
      shadowDirty = false;
      return d;
    },

    setEraTint: (era: number) => {
      const sky = era >= 8 ? "#1B2E46" : era >= 5 ? "#E4CBB0" : era >= 3 ? "#CBE0F5" : "#B8DEF6";
      matSky.color.set(sky);
    },

    update: (dt, elapsed, reduced, showMotes, flowBench, flowModel, heatShare) => {
      bench.update(dt, elapsed, reduced, heatShare);
      if (crateT < 1) { crateT = reduced ? 1 : Math.min(1, crateT + dt / 0.32); drawCrates(); }

      // Data-flow light packets travelling along bench->model and desk->model cables (1 InstancedMesh update)
      const bSpeed = 0.24 + Math.min(1, Math.max(0, flowBench)) * 0.65;
      for (let i = 0; i < benchPacketCount; i++) {
        if (flowBench > 0.04) {
          const u = reduced ? (i + 0.5) / benchPacketCount : (elapsed * bSpeed + i / benchPacketCount) % 1;
          benchToModelCurve.getPointAt(u, packetPt);
          packetDummy.position.copy(packetPt);
          packetDummy.scale.setScalar(1);
        } else {
          packetDummy.scale.setScalar(0);
        }
        packetDummy.updateMatrix();
        packetsInst.setMatrixAt(i, packetDummy.matrix);
      }
      const dSpeed = 0.22 + Math.min(1, Math.max(0, flowModel)) * 0.65;
      for (let i = 0; i < deskPacketCount; i++) {
        if (flowModel > 0.04) {
          const u = reduced ? (i + 0.5) / deskPacketCount : (elapsed * dSpeed + i / deskPacketCount) % 1;
          deskToModelCurve.getPointAt(u, packetPt);
          packetDummy.position.copy(packetPt);
          packetDummy.scale.setScalar(1);
        } else {
          packetDummy.scale.setScalar(0);
        }
        packetDummy.updateMatrix();
        packetsInst.setMatrixAt(benchPacketCount + i, packetDummy.matrix);
      }
      packetsInst.instanceMatrix.needsUpdate = true;

      // Calm breathing on model cells & thermostat readout (never flicker)
      const swell = reduced ? 0.72 : 0.60 + Math.sin(elapsed * 2.0) * 0.20;
      cellMat.emissiveIntensity = swell;
      matCold.emissiveIntensity = swell;
      if (heatShare > 0.75) {
        thermReadoutMat.color.set("#E4572E");
        thermReadoutMat.emissive.set("#E4572E");
      } else {
        thermReadoutMat.color.set("#2F7FD1");
        thermReadoutMat.emissive.set("#2F7FD1");
      }

      // Drifting sunbeam dust motes
      motes.visible = showMotes;
      if (showMotes && !reduced) {
        moteTime += dt;
        const pos = moteGeo.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < moteCount; i++) {
          const baseY = 0.55 + ((i * 53) % 100) / 50;
          pos.setY(i, baseY + Math.sin(moteTime * 0.45 + moteSeed[i]) * 0.12);
        }
        pos.needsUpdate = true;
      }

      // Signature moment wall slide + sequential vinyl tile drops
      if (expandAnim.active) {
        expandAnim.t += dt;
        const wallK = Math.min(1, expandAnim.t / 0.55);
        const eased = 1 - Math.pow(1 - wallK, 3);
        wallShiftX = expandAnim.goalX * eased;
        sideWallGroup.position.x = wallShiftX;
        shadowDirty = true;

        let allDone = wallK >= 1;
        expandTiles.forEach((tile, idx) => {
          if (expandAnim.t < tile.delay) {
            allDone = false;
            return;
          }
          if (!tile.started) {
            tile.started = true;
          }
          const localT = Math.min(1, (expandAnim.t - tile.delay) / 0.34);
          const drop =
            localT < 0.75 ? 1 - Math.pow(1 - localT / 0.75, 2) : 1 + Math.sin(((localT - 0.75) / 0.25) * Math.PI) * -0.04;
          tile.y = localT >= 1 ? tile.targetY : 2.4 + (tile.targetY - 2.4) * drop;
          if (localT < 1) allDone = false;
          tileDummy.position.set(tile.x, tile.y, tile.z);
          tileDummy.scale.setScalar(1);
          tileDummy.updateMatrix();
          expandTilesInst.setMatrixAt(idx, tileDummy.matrix);
        });
        expandTilesInst.instanceMatrix.needsUpdate = true;
        if (allDone) expandAnim.active = false;
      }
    },

    dispose: () => {
      bench.dispose();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
