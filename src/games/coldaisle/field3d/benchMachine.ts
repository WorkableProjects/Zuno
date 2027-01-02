/**
 * The openable hero server on the workbench ("RIG 01").
 * Real-size chassis rotated open toward the player at the bench so all 10 slots
 * are distinct 3D shapes, with thermal paste, 7 pickable cable runs, spinning fans
 * driven by fanLoad, boot-code diagnostic lamps (no flicker), hinged side cover,
 * and interactive BenchControls drag-with-weight, magnetic guide pull, seat settle,
 * and bounce-out refusal.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { BenchHit, BenchSpot, Held, PickTarget } from "./api";
import type { StageTextures } from "./textures";
import type { BootCode, CableRunId, PartId, ServerState, SlotKind } from "../types";

export interface BenchMachine {
  readonly group: THREE.Group;
  readonly serverUid: number;
  /** Syncs visible parts, cables, paste, closed cover, and boot-code lamps from View. */
  syncServer: (server: ServerState | null, fanLoad: number, problems: readonly BootCode[]) => void;
  /** Animates fans, hinged cover, guide highlights, held part physics, and smooth lamps. */
  update: (dt: number, elapsed: number, reduced: boolean, heatShare: number) => void;
  /** Shows a dragged part over the bench, pulled toward matching slot guides. Returns snap target. */
  hold: (
    part: { uid: number; partId: PartId; slot: Held },
    x: number,
    y: number,
    width: number,
    height: number,
    camera: THREE.Camera,
  ) => PickTarget | null;
  /** Ends a hold: "fit" waits for notifyFitted/notifyRefused; "back" returns immediately. */
  drop: (how: "fit" | "back") => void;
  touch: (x: number, y: number, width: number, height: number, camera: THREE.Camera) => BenchHit | null;
  need: (spot: BenchSpot | null) => void;
  spot: (spot: BenchSpot, run: CableRunId | undefined, width: number, height: number, camera: THREE.Camera) => { x: number; y: number } | null;
  pull: (run: CableRunId, x: number, y: number, width: number, height: number, camera: THREE.Camera) => boolean;
  letGo: (run: CableRunId, plugged: boolean) => void;
  dab: (x: number, y: number, width: number, height: number, camera: THREE.Camera, start: boolean) => number;
  dabNext: () => number;
  /** Called on SimEvent partFitted -> short spring seat down into slot. */
  notifyFitted: (slot: SlotKind, index: number) => void;
  /** Called on SimEvent refused -> pushes held part back out cleanly. */
  notifyRefused: () => void;
  /** True when the hinged cover moved enough to warrant a shadow refresh. */
  needsShadowUpdate: () => boolean;
  /** Opens/closes the view-side cover override (for standalone inspection). */
  getClosedAngle: () => number;
  dispose: () => void;
}

interface SlotAnchor {
  slot: Held;
  index: number;
  local: THREE.Vector3;
  guide: THREE.Mesh;
}

const ALL_RUNS: readonly CableRunId[] = [
  "boardPower",
  "cpuPower",
  "acceleratorPower",
  "drivePower",
  "driveData",
  "frontPanel",
  "network",
];

// Chassis laid flat/tilted open on the bench so the interior faces the bench camera.
const CASE_W = 0.68; // X (left-right when looking at bench)
const CASE_H = 0.56; // Y (vertical height off benchtop)
const CASE_D = 0.44; // Z (depth back-to-front)

export function buildBenchMachine(tex: StageTextures, serverUid = 1): BenchMachine {
  const group = new THREE.Group();
  group.name = "ca-bench-machine";

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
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
  };

  // Shared materials
  const matEnamel = trackM(new THREE.MeshStandardMaterial({ color: "#F5F2EA", roughness: 0.34, metalness: 0.08 }));
  const matTray = trackM(new THREE.MeshStandardMaterial({ color: "#2A3842", roughness: 0.55, metalness: 0.48 }));
  const matSteel = trackM(new THREE.MeshStandardMaterial({ color: "#586873", roughness: 0.38, metalness: 0.72 }));
  const matAlum = trackM(new THREE.MeshStandardMaterial({ color: "#BFC8CD", roughness: 0.30, metalness: 0.78 }));
  const matDark = trackM(new THREE.MeshStandardMaterial({ color: "#15222B", roughness: 0.5, metalness: 0.25 }));
  const matCopper = trackM(new THREE.MeshStandardMaterial({ color: "#B8743A", roughness: 0.28, metalness: 0.85 }));
  const matGold = trackM(new THREE.MeshStandardMaterial({ color: "#C89B44", roughness: 0.32, metalness: 0.82 }));
  const matPcb = trackM(new THREE.MeshStandardMaterial({ map: tex.pcb, roughness: 0.62, metalness: 0.14 }));
  const matLabel = trackM(new THREE.MeshStandardMaterial({ map: tex.heroLabel, roughness: 0.78, metalness: 0 }));
  const matVent = trackM(new THREE.MeshStandardMaterial({ map: tex.vent, roughness: 0.55, metalness: 0.25 }));
  const matPaste = trackM(new THREE.MeshStandardMaterial({ color: "#9AA1A6", roughness: 0.38, metalness: 0.5 }));
  const matGuide = trackM(
    new THREE.MeshBasicMaterial({
      color: "#B8743A",
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const matGuideHot = trackM(
    new THREE.MeshBasicMaterial({
      color: "#2F7FD1",
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const matOkLed = trackM(
    new THREE.MeshStandardMaterial({
      color: "#2F7FD1",
      emissive: "#2F7FD1",
      emissiveIntensity: 0.1,
      roughness: 0.25,
    }),
  );
  const matFaultLed = trackM(
    new THREE.MeshStandardMaterial({
      color: "#E4572E",
      emissive: "#E4572E",
      emissiveIntensity: 0,
      roughness: 0.25,
    }),
  );
  const matHeatStrip = trackM(
    new THREE.MeshStandardMaterial({
      color: "#E4572E",
      emissive: "#E4572E",
      emissiveIntensity: 0,
      roughness: 0.35,
    }),
  );
  // Soft contact shadow directly under the chassis
  const shadowGeo = trackG(new THREE.PlaneGeometry(CASE_W + 0.14, CASE_D + 0.14));
  const shadowMat = trackM(new THREE.MeshBasicMaterial({ color: "#15222B", transparent: true, opacity: 0.18, depthWrite: false }));
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0.02, 0.002, 0.02);
  group.add(shadow);

  // Rubber feet (1 InstancedMesh)
  const footGeo = trackG(new THREE.CylinderGeometry(0.024, 0.028, 0.022, 10));
  const feetInst = new THREE.InstancedMesh(footGeo, matDark, 4);
  const footDummy = new THREE.Object3D();
  [
    [-CASE_W / 2 + 0.06, -CASE_D / 2 + 0.06],
    [CASE_W / 2 - 0.06, -CASE_D / 2 + 0.06],
    [-CASE_W / 2 + 0.06, CASE_D / 2 - 0.06],
    [CASE_W / 2 - 0.06, CASE_D / 2 - 0.06],
  ].forEach(([fx, fz], i) => {
    footDummy.position.set(fx, 0.011, fz);
    footDummy.updateMatrix();
    feetInst.setMatrixAt(i, footDummy.matrix);
  });
  feetInst.instanceMatrix.needsUpdate = true;
  group.add(feetInst);

  // ── 1. CHASSIS (open front face toward +Z so bench view sees every slot!) ──
  const chassisGroup = new THREE.Group();
  chassisGroup.position.set(0, 0.022, 0);
  const wallT = 0.018;

  // Everything that is the case itself, so that it can be carried and is not there before it is fitted.
  const shell = new THREE.Group();
  chassisGroup.add(shell);
  const basePlate = new THREE.Mesh(trackG(new RoundedBoxGeometry(CASE_W, wallT, CASE_D, 2, 0.006)), matEnamel);
  basePlate.position.set(0, wallT / 2, 0);
  basePlate.castShadow = true;
  basePlate.receiveShadow = true;
  pickable(basePlate, { kind: "server", serverUid });
  shell.add(basePlate);

  const backPlate = new THREE.Mesh(trackG(new RoundedBoxGeometry(CASE_W, CASE_H, wallT, 2, 0.006)), matTray);
  backPlate.position.set(0, CASE_H / 2, -CASE_D / 2 + wallT / 2);
  backPlate.castShadow = true;
  backPlate.receiveShadow = true;
  pickable(backPlate, { kind: "slot", serverUid, slot: "chassis", index: 0 });
  shell.add(backPlate);

  const leftWall = new THREE.Mesh(trackG(new RoundedBoxGeometry(wallT, CASE_H, CASE_D, 2, 0.006)), matEnamel);
  leftWall.position.set(-CASE_W / 2 + wallT / 2, CASE_H / 2, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  pickable(leftWall, { kind: "server", serverUid });
  shell.add(leftWall);

  // Right wall houses the louvered front vent, hand-written label, and power button
  const rightWall = new THREE.Mesh(trackG(new RoundedBoxGeometry(wallT, CASE_H, CASE_D, 2, 0.006)), matEnamel);
  rightWall.position.set(CASE_W / 2 - wallT / 2, CASE_H / 2, 0);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  pickable(rightWall, { kind: "server", serverUid });
  shell.add(rightWall);

  const topPlate = new THREE.Mesh(trackG(new RoundedBoxGeometry(CASE_W, wallT, CASE_D, 2, 0.006)), matEnamel);
  topPlate.position.set(0, CASE_H - wallT / 2, 0);
  topPlate.castShadow = true;
  topPlate.receiveShadow = true;
  shell.add(topPlate);

  // Hero copper handle on top
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.15, CASE_H, 0),
    new THREE.Vector3(-0.11, CASE_H + 0.075, 0),
    new THREE.Vector3(0, CASE_H + 0.088, 0),
    new THREE.Vector3(0.11, CASE_H + 0.075, 0),
    new THREE.Vector3(0.15, CASE_H, 0),
  ]);
  const handle = new THREE.Mesh(trackG(new THREE.TubeGeometry(handleCurve, 18, 0.014, 10, false)), matCopper);
  handle.castShadow = true;
  pickable(handle, { kind: "server", serverUid });
  shell.add(handle);
  for (const fx of [-0.15, 0.15]) {
    const fl = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.028, 0.032, 0.016, 12)), matCopper);
    fl.position.set(fx, CASE_H + 0.006, 0);
    shell.add(fl);
  }

  // Hand-written masking-tape label on front-right fascia (visible in both walk & bench!)
  const labelPlate = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.24, 0.075)), matLabel);
  labelPlate.position.set(CASE_W / 2 - 0.14, CASE_H - 0.055, CASE_D / 2 + 0.004);
  pickable(labelPlate, { kind: "server", serverUid });
  shell.add(labelPlate);

  // Top fascia vent strip on right side
  const ventMesh = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.24, 0.24)), matVent);
  ventMesh.rotation.y = Math.PI / 2;
  ventMesh.position.set(CASE_W / 2 + 0.002, 0.24, 0);
  shell.add(ventMesh);

  // Power button + POST LED + thermal strip on front-top bezel
  const pwrBtn = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.022, 0.022, 0.018, 16)), matOkLed);
  pwrBtn.rotation.x = Math.PI / 2;
  pwrBtn.position.set(-CASE_W / 2 + 0.07, CASE_H - 0.05, CASE_D / 2 + 0.005);
  pickable(pwrBtn, { kind: "powerButton", serverUid });
  shell.add(pwrBtn);

  const faultLamp = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.014, 10, 10)), matFaultLed);
  faultLamp.position.set(-CASE_W / 2 + 0.125, CASE_H - 0.05, CASE_D / 2 + 0.006);
  shell.add(faultLamp);

  const heatStrip = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.11, 0.012, 0.012)), matHeatStrip);
  heatStrip.position.set(-0.015, CASE_H - 0.05, CASE_D / 2 + 0.006);
  shell.add(heatStrip);

  // Copper thumbscrews around front perimeter (1 InstancedMesh = 1 draw call)
  const screwGeo = trackG(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 8));
  screwGeo.rotateX(Math.PI / 2);
  const screws = new THREE.InstancedMesh(screwGeo, matCopper, 4);
  const screwDummy = new THREE.Object3D();
  [
    [-CASE_W / 2 + 0.03, 0.06],
    [CASE_W / 2 - 0.03, 0.06],
    [-CASE_W / 2 + 0.03, CASE_H - 0.06],
    [CASE_W / 2 - 0.03, CASE_H - 0.06],
  ].forEach(([sx, sy], i) => {
    screwDummy.position.set(sx, sy, CASE_D / 2 + 0.002);
    screwDummy.updateMatrix();
    screws.setMatrixAt(i, screwDummy.matrix);
  });
  screws.instanceMatrix.needsUpdate = true;
  shell.add(screws);

  // Hinged side/front cover fits cleanly BELOW the top bezel fascia so it never slices the RIG 01 label!
  const coverPivot = new THREE.Group();
  coverPivot.position.set(0, 0.02, CASE_D / 2 + 0.002);
  const coverH = CASE_H - 0.125;
  const coverPanel = new THREE.Mesh(trackG(new RoundedBoxGeometry(CASE_W - 0.05, coverH, 0.014, 2, 0.004)), matEnamel);
  coverPanel.position.set(0, coverH / 2, 0);
  coverPanel.castShadow = true;
  coverPanel.receiveShadow = true;
  const coverVent = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.24, 0.28)), matVent);
  coverVent.position.set(-0.14, 0, 0.009);
  coverPanel.add(coverVent);
  const coverTrim = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.18, 0.018, 0.012)), matCopper);
  coverTrim.position.set(0.16, coverH / 2 - 0.05, 0.009);
  coverPanel.add(coverTrim);
  pickable(coverPanel, { kind: "server", serverUid });
  coverPivot.add(coverPanel);
  chassisGroup.add(coverPivot);

  group.add(chassisGroup);

  // ── 2. BOARD (ATX PCB standing on tray inside chassis) ──
  const boardGroup = new THREE.Group();
  boardGroup.position.set(-0.07, 0.31, -CASE_D / 2 + wallT + 0.022);
  const boardMesh = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.40, 0.35, 0.014)), matPcb);
  boardMesh.castShadow = true;
  boardMesh.receiveShadow = true;
  pickable(boardMesh, { kind: "slot", serverUid, slot: "board", index: 0 });
  boardGroup.add(boardMesh);

  // Copper standoff screws (1 InstancedMesh)
  const standGeo = trackG(new THREE.CylinderGeometry(0.007, 0.007, 0.018, 6));
  standGeo.rotateX(Math.PI / 2);
  const stands = new THREE.InstancedMesh(standGeo, matCopper, 4);
  const stDummy = new THREE.Object3D();
  [
    [-0.18, -0.155],
    [0.18, -0.155],
    [-0.18, 0.155],
    [0.18, 0.155],
  ].forEach(([bx, by], i) => {
    stDummy.position.set(bx, by, 0.002);
    stDummy.updateMatrix();
    stands.setMatrixAt(i, stDummy.matrix);
  });
  stands.instanceMatrix.needsUpdate = true;
  boardGroup.add(stands);
  // Rear I/O shield block
  const ioBlock = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.045, 0.16, 0.052)), matAlum);
  ioBlock.position.set(-0.17, 0.07, 0.03);
  boardGroup.add(ioBlock);

  // CPU Socket frame
  const socketBase = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.088, 0.088, 0.012)), matSteel);
  socketBase.position.set(-0.02, 0.065, 0.012);
  boardGroup.add(socketBase);
  chassisGroup.add(boardGroup);

  // ── 3. PROCESSOR (IHS lid in socket) ──
  const cpuGroup = new THREE.Group();
  cpuGroup.position.set(-0.09, 0.375, -CASE_D / 2 + wallT + 0.046);
  const cpuSub = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.072, 0.072, 0.007)), trackM(new THREE.MeshStandardMaterial({ color: "#1E5631", roughness: 0.5 })));
  const cpuIhs = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.060, 0.060, 0.012, 2, 0.003)), matAlum);
  cpuIhs.position.z = 0.008;
  pickable(cpuIhs, { kind: "slot", serverUid, slot: "processor", index: 0 });
  cpuGroup.add(cpuSub, cpuIhs);

  // Thermal paste dollop/spread on CPU IHS
  const pasteDisc = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.024, 0.026, 0.004, 14)), matPaste);
  pasteDisc.rotation.x = Math.PI / 2;
  pasteDisc.position.z = 0.015;
  pasteDisc.visible = false;
  cpuGroup.add(pasteDisc);
  chassisGroup.add(cpuGroup);

  // ── 4. COOLER (copper heatpipes + aluminum fin stack + spinning 92mm fan) ──
  const coolerGroup = new THREE.Group();
  coolerGroup.position.set(-0.09, 0.375, -CASE_D / 2 + wallT + 0.115);
  const finStack = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.118, 0.118, 0.088, 2, 0.008)), matAlum);
  finStack.castShadow = true;
  pickable(finStack, { kind: "slot", serverUid, slot: "cooler", index: 0 });
  coolerGroup.add(finStack);

  for (const hx of [-0.036, 0, 0.036]) {
    const pipe = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.006, 0.006, 0.11, 8)), matCopper);
    pipe.position.set(hx, 0, 0.048);
    coolerGroup.add(pipe);
  }
  const coolerFan = makeFanRotor(0.048, matDark, matCopper, trackG);
  coolerFan.position.set(0, 0, 0.052);
  coolerGroup.add(coolerFan);
  chassisGroup.add(coolerGroup);

  // ── 5. MEMORY (up to 2 DIMM sticks standing vertically beside CPU) ──
  const memSlots: THREE.Group[] = [];
  for (let i = 0; i < 2; i++) {
    const mg = new THREE.Group();
    mg.position.set(0.012 + i * 0.032, 0.375, -CASE_D / 2 + wallT + 0.068);
    const body = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.012, 0.165, 0.064)), matDark);
    body.castShadow = true;
    const strip = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.014, 0.15, 0.010)), matCopper);
    strip.position.z = 0.030;
    const pins = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.008, 0.15, 0.012)), matGold);
    pins.position.z = -0.032;
    pickable(body, { kind: "slot", serverUid, slot: "memory", index: i });
    mg.add(body, strip, pins);
    chassisGroup.add(mg);
    memSlots.push(mg);
  }

  // ── 6. ACCELERATOR (chunky GPU card horizontally across lower PCIe slot) ──
  const gpuSlots: THREE.Group[] = [];
  const gpuFans: THREE.Group[] = [];
  for (let i = 0; i < 2; i++) {
    const gg = new THREE.Group();
    gg.position.set(-0.08, 0.22 - i * 0.068, -CASE_D / 2 + wallT + 0.125);
    const shroud = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.32, 0.052, 0.155, 2, 0.008)), matDark);
    shroud.castShadow = true;
    const trim = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.30, 0.008, 0.010)), matCopper);
    trim.position.set(0, 0.018, 0.078);
    const bracket = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.014, 0.06, 0.14)), matSteel);
    bracket.position.set(-0.165, 0, -0.006);
    pickable(shroud, { kind: "slot", serverUid, slot: "accelerator", index: i });
    gg.add(shroud, trim, bracket);

    const gf = makeFanRotor(0.022, matSteel, matCopper, trackG);
    gf.position.set(0.07, 0.002, 0.082);
    gg.add(gf);
    gpuFans.push(gf);
    chassisGroup.add(gg);
    gpuSlots.push(gg);
  }

  // ── 7. NETWORK CARD (low-profile NIC in top small PCIe slot) ──
  const nicGroup = new THREE.Group();
  nicGroup.position.set(-0.17, 0.275, -CASE_D / 2 + wallT + 0.095);
  const nicCard = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.14, 0.026, 0.11)), matSteel);
  const nicPort = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.018, 0.022, 0.024)), matCopper);
  nicPort.position.set(-0.072, 0, 0.02);
  pickable(nicCard, { kind: "slot", serverUid, slot: "network", index: 0 });
  nicGroup.add(nicCard, nicPort);
  chassisGroup.add(nicGroup);

  // ── 8. DRIVE CAGE (structural steel rails + 2 bays so drives never float!) ──
  const cageRailGeo = trackG(new THREE.BoxGeometry(0.014, 0.24, 0.22));
  const cageLeft = new THREE.Mesh(cageRailGeo, matSteel);
  cageLeft.position.set(0.152, 0.265, -0.02);
  const cageRight = new THREE.Mesh(cageRailGeo, matSteel);
  cageRight.position.set(0.298, 0.265, -0.02);
  const cageBack = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.16, 0.24, 0.012)), matSteel);
  cageBack.position.set(0.225, 0.265, -0.13);
  shell.add(cageLeft, cageRight, cageBack);

  const driveSlots: THREE.Group[] = [];
  for (let i = 0; i < 2; i++) {
    const dg = new THREE.Group();
    dg.position.set(0.225, 0.34 - i * 0.078, -0.02);
    const body = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.135, 0.044, 0.22, 2, 0.005)), matAlum);
    body.castShadow = true;
    const face = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.125, 0.028, 0.014)), matDark);
    face.position.set(0, 0, 0.112);
    const latch = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.044, 0.016, 0.016)), matCopper);
    latch.position.set(0.032, 0, 0.116);
    pickable(body, { kind: "slot", serverUid, slot: "drive", index: i });
    dg.add(body, face, latch);
    chassisGroup.add(dg);
    driveSlots.push(dg);
  }

  // ── 9. PSU (bottom right steel box with badge above non-overlapping spinning fan) ──
  const psuGroup = new THREE.Group();
  psuGroup.position.set(0.20, 0.088, -0.03);
  const psuBox = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.19, 0.132, 0.24, 2, 0.008)), matDark);
  psuBox.castShadow = true;
  const psuBadge = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.11, 0.024, 0.008)), matCopper);
  psuBadge.position.set(0, 0.044, 0.122);
  const psuFan = makeFanRotor(0.036, matSteel, matCopper, trackG);
  psuFan.position.set(0, -0.016, 0.124);
  pickable(psuBox, { kind: "slot", serverUid, slot: "psu", index: 0 });
  psuGroup.add(psuBox, psuBadge, psuFan);
  chassisGroup.add(psuGroup);

  // ── 10. CABLES (all 7 real CableRunIds, sagging curves + pickable plug ends!) ──
  const cableMeshes = new Map<CableRunId, { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; plugs: THREE.Mesh[] }>();
  const cableSpecs: Record<CableRunId, { pts: [number, number, number][]; color: string; r: number }> = {
    boardPower: {
      pts: [[0.10, 0.09, 0.03], [0.13, 0.21, 0.07], [0.09, 0.30, -0.08]],
      color: "#F5F2EA",
      r: 0.011,
    },
    cpuPower: {
      pts: [[0.10, 0.11, -0.02], [0.02, 0.48, -0.08], [-0.11, 0.46, -0.14]],
      color: "#B8743A",
      r: 0.008,
    },
    acceleratorPower: {
      pts: [[0.10, 0.09, 0.06], [0.08, 0.17, 0.11], [-0.04, 0.21, 0.08]],
      color: "#1F7A4D",
      r: 0.009,
    },
    drivePower: {
      pts: [[0.19, 0.15, 0.06], [0.27, 0.24, 0.13], [0.258, 0.34, 0.10]],
      color: "#D9A441",
      r: 0.007,
    },
    driveData: {
      pts: [[0.09, 0.24, -0.14], [0.16, 0.28, 0.06], [0.192, 0.34, 0.10]],
      color: "#2F7FD1",
      r: 0.006,
    },
    frontPanel: {
      pts: [[0.06, 0.06, -0.14], [-0.26, 0.05, -0.10], [-0.29, 0.22, 0.04], [-0.265, 0.49, 0.18]],
      color: "#8E99A0",
      r: 0.005,
    },
    network: {
      pts: [[-0.30, 0.10, -0.12], [-0.30, 0.20, -0.02], [-0.225, 0.275, -0.03]],
      color: "#8FC3E8",
      r: 0.006,
    },
  };

  for (const run of ALL_RUNS) {
    const spec = cableSpecs[run];
    const curve = new THREE.CatmullRomCurve3(spec.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const mat = trackM(new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.52, metalness: 0.15 }));
    const mesh = new THREE.Mesh(trackG(new THREE.TubeGeometry(curve, 18, spec.r, 7, false)), mat);
    pickable(mesh, { kind: "cable", serverUid, run });
    chassisGroup.add(mesh);

    const plugs: THREE.Mesh[] = [];
    const endA = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.022, 0.022, 0.026)), mat);
    endA.position.set(...spec.pts[0]);
    const endB = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.022, 0.022, 0.026)), mat);
    endB.position.set(...spec.pts[2]);
    pickable(endA, { kind: "cable", serverUid, run });
    pickable(endB, { kind: "cable", serverUid, run });
    chassisGroup.add(endA, endB);
    plugs.push(endA, endB);

    cableMeshes.set(run, { mesh, mat, plugs });
  }

  // ── Slot Guide Anchors (highlighted during BenchControls.hold) ──
  const anchors: SlotAnchor[] = [];
  const addAnchor = (slot: Held, index: number, x: number, y: number, z: number, w: number, h: number) => {
    const g = new THREE.Mesh(trackG(new THREE.PlaneGeometry(w, h)), matGuide.clone());
    trackM(g.material as THREE.Material);
    g.position.set(x, y, z);
    chassisGroup.add(g);
    anchors.push({ slot, index, local: new THREE.Vector3(x, y, z), guide: g });
  };
  addAnchor("chassis", 0, 0, CASE_H / 2, 0, CASE_W * 0.92, CASE_H * 0.92);
  addAnchor("board", 0, -0.07, 0.31, -CASE_D / 2 + wallT + 0.04, 0.42, 0.36);
  addAnchor("processor", 0, -0.09, 0.375, -CASE_D / 2 + wallT + 0.06, 0.095, 0.095);
  addAnchor("cooler", 0, -0.09, 0.375, -CASE_D / 2 + wallT + 0.14, 0.135, 0.135);
  addAnchor("memory", 0, 0.012, 0.375, -CASE_D / 2 + wallT + 0.09, 0.032, 0.18);
  addAnchor("memory", 1, 0.044, 0.375, -CASE_D / 2 + wallT + 0.09, 0.032, 0.18);
  addAnchor("accelerator", 0, -0.08, 0.22, -CASE_D / 2 + wallT + 0.18, 0.33, 0.068);
  addAnchor("accelerator", 1, -0.08, 0.152, -CASE_D / 2 + wallT + 0.18, 0.33, 0.068);
  addAnchor("drive", 0, 0.225, 0.34, 0.06, 0.15, 0.06);
  addAnchor("drive", 1, 0.225, 0.262, 0.06, 0.15, 0.06);
  addAnchor("psu", 0, 0.20, 0.088, 0.06, 0.21, 0.145);
  addAnchor("network", 0, -0.17, 0.275, -CASE_D / 2 + wallT + 0.12, 0.15, 0.045);
  addAnchor("cable", 0, 0.12, 0.22, 0.08, 0.22, 0.26);

  addAnchor("usb", 0, -0.098, CASE_H - 0.05, CASE_D / 2 + 0.012, 0.05, 0.034);

  // ── What is in the hand: the part itself, built once for each kind ──
  const heldMesh = new THREE.Group();
  heldMesh.visible = false;
  chassisGroup.add(heldMesh);
  const usbPort = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.026, 0.012, 0.006)), matDark);
  usbPort.position.set(-0.098, CASE_H - 0.05, CASE_D / 2 + 0.004);
  shell.add(usbPort);
  const heldModels = new Map<Held, THREE.Object3D>();
  const modelOf = (slot: Held): THREE.Object3D => {
    const known = heldModels.get(slot);
    if (known) return known;
    let made: THREE.Object3D;
    if (slot === "usb") {
      made = new THREE.Group();
      const body = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.034, 0.018, 0.07, 2, 0.004)), matCopper);
      body.position.z = 0.045;
      const plug = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.022, 0.009, 0.026)), matAlum);
      made.add(body, plug);
    } else if (slot === "cable") {
      made = new THREE.Group();
      ALL_RUNS.slice(0, 5).forEach((run, i) => {
        const loop = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.062 + i * 0.006, 0.006, 6, 20)), cableMeshes.get(run)!.mat);
        loop.position.z = i * 0.008;
        made.add(loop);
      });
    } else {
      const source = { chassis: shell, board: boardGroup, processor: cpuGroup, cooler: coolerGroup, psu: psuGroup, network: nicGroup, memory: memSlots[0], accelerator: gpuSlots[0], drive: driveSlots[0] }[slot];
      made = source.clone(true);
      made.position.set(0, 0, 0);
      made.visible = true;
      if (slot === "processor") made.children[2].visible = false;
      if (slot === "chassis") { made.scale.setScalar(0.62); made.position.y = -CASE_H * 0.31; }
    }
    heldModels.set(slot, made);
    return made;
  };

  // ── Loose ends: a plug on the bench for every cable that is not in, a cord to it, and a ring at the socket ──
  const CORD = 9;
  const plugGeo = trackG(new RoundedBoxGeometry(0.036, 0.03, 0.036, 2, 0.005));
  const ringGeo = trackG(new THREE.TorusGeometry(0.022, 0.0045, 8, 20));
  const cordGeo = trackG(new THREE.CylinderGeometry(0.0055, 0.0055, 1, 6));
  const cords = new THREE.InstancedMesh(cordGeo, trackM(new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.1 })), ALL_RUNS.length * CORD);
  cords.frustumCulled = false;
  chassisGroup.add(cords);
  const loose = ALL_RUNS.map((run, i) => {
    const spec = cableSpecs[run], mat = cableMeshes.get(run)!.mat;
    const plug = new THREE.Mesh(plugGeo, mat), rest = new THREE.Vector3(-0.27 + i * 0.09, 0.05, CASE_D / 2 + 0.09 + (i % 2) * 0.035);
    plug.position.copy(rest);
    plug.castShadow = true;
    const ringMat = trackM(new THREE.MeshBasicMaterial({ color: spec.color, transparent: true, opacity: 0.35, depthTest: false }));
    const ring = new THREE.Mesh(ringGeo, ringMat);
    const socket = new THREE.Vector3(...spec.pts[2]);
    ring.position.copy(socket);
    ring.renderOrder = 3;
    chassisGroup.add(plug, ring);
    const color = new THREE.Color(spec.color);
    for (let k = 0; k < CORD; k++) cords.setColorAt(i * CORD + k, color);
    return { run, plug, ring, ringMat, rest, socket, from: new THREE.Vector3(...spec.pts[0]), goal: rest.clone(), out: false, held: false };
  });
  const cordMid = new THREE.Vector3(), cordA = new THREE.Vector3(), cordB = new THREE.Vector3(), cordUp = new THREE.Vector3(0, 1, 0);
  const cordDummy = new THREE.Object3D();
  let cordsDirty = true;
  const drawCords = () => {
    loose.forEach((l, i) => {
      for (let k = 0; k < CORD; k++) {
        if (!l.out) cordDummy.scale.setScalar(0);
        else {
          // A cord hangs through between its two ends.
          cordMid.addVectors(l.from, l.plug.position).multiplyScalar(0.5);
          cordMid.y = Math.max(0.02, Math.min(l.from.y, l.plug.position.y) - 0.05);
          const at = (u: number, out: THREE.Vector3) => out.set(
            (1 - u) * (1 - u) * l.from.x + 2 * u * (1 - u) * cordMid.x + u * u * l.plug.position.x,
            (1 - u) * (1 - u) * l.from.y + 2 * u * (1 - u) * cordMid.y + u * u * l.plug.position.y,
            (1 - u) * (1 - u) * l.from.z + 2 * u * (1 - u) * cordMid.z + u * u * l.plug.position.z);
          at(k / CORD, cordA); at((k + 1) / CORD, cordB);
          cordDummy.position.addVectors(cordA, cordB).multiplyScalar(0.5);
          cordB.sub(cordA);
          const long = cordB.length();
          cordDummy.quaternion.setFromUnitVectors(cordUp, cordB.normalize());
          cordDummy.scale.set(1, long * 1.08, 1);
        }
        cordDummy.updateMatrix();
        cords.setMatrixAt(i * CORD + k, cordDummy.matrix);
      }
    });
    cords.instanceMatrix.needsUpdate = true;
  };

  // ── Paste as it is spread: one dab for each cell of the lid ──
  const DABS = 5, LID = 0.056;
  const dabs = new THREE.InstancedMesh(trackG(new THREE.SphereGeometry(0.0095, 8, 6)), matPaste, DABS * DABS);
  dabs.position.copy(cpuGroup.position);
  dabs.frustumCulled = false;
  chassisGroup.add(dabs);
  const covered = new Set<number>();
  let rubX = 0, rubY = 0;
  const drawDabs = () => {
    for (let i = 0; i < DABS * DABS; i++) {
      cordDummy.quaternion.identity();
      cordDummy.position.set(((i % DABS) + 0.5 - DABS / 2) * (LID / DABS), (Math.floor(i / DABS) + 0.5 - DABS / 2) * (LID / DABS), 0.0145);
      if (covered.has(i)) cordDummy.scale.set(1, 1, 0.22); else cordDummy.scale.setScalar(0);
      cordDummy.updateMatrix();
      dabs.setMatrixAt(i, cordDummy.matrix);
    }
    dabs.instanceMatrix.needsUpdate = true;
  };
  drawDabs();

  // Rings and a frame for what is not a slot.
  const spotMat = trackM(new THREE.MeshBasicMaterial({ color: "#E0852F", transparent: true, opacity: 0, depthTest: false }));
  const buttonRing = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.036, 0.0055, 8, 28)), spotMat);
  buttonRing.position.set(-CASE_W / 2 + 0.07, CASE_H - 0.05, CASE_D / 2 + 0.018);
  buttonRing.renderOrder = 3;
  shell.add(buttonRing);
  const lidGlow = new THREE.Mesh(trackG(new THREE.PlaneGeometry(CASE_W - 0.09, coverH - 0.04)), spotMat);
  lidGlow.position.z = 0.0095;
  const lidGlowBack = lidGlow.clone();
  lidGlowBack.rotation.y = Math.PI;
  lidGlowBack.position.z = -0.0095;
  coverPanel.add(lidGlow, lidGlowBack);

  // Diagnostic POST LED strip mounted cleanly LEFT of heatStrip on top bezel (never overlapping!)
  const zoneLeds: Record<string, THREE.Mesh> = {
    cpu: makeLed(-0.205, CASE_H - 0.05, CASE_D / 2 + 0.006, matFaultLed, trackG, shell),
    ram: makeLed(-0.18, CASE_H - 0.05, CASE_D / 2 + 0.006, matFaultLed, trackG, shell),
    drive: makeLed(-0.155, CASE_H - 0.05, CASE_D / 2 + 0.006, matFaultLed, trackG, shell),
    psu: makeLed(-0.13, CASE_H - 0.05, CASE_D / 2 + 0.006, matFaultLed, trackG, shell),
  };

  // Runtime state (zero allocation in update loop)
  let fanLoad = 0.4;
  let powered = true;
  let targetClosedAngle = 0; // 0 = closed upright, -1.68 = swung open flat in front
  let closedAngle = 0;
  let shadowDirty = false;
  /** Parts on their way into the case: from in front of it to where they belong. */
  const homes = new Map<THREE.Object3D, THREE.Vector3>();
  const seating: { part: THREE.Object3D; t: number }[] = [];
  let shownFor: number | null = null;
  const seat = (part: THREE.Object3D, show: boolean, server: number) => {
    if (show && !part.visible && shownFor === server && !heldMesh.visible) {
      if (!homes.has(part)) homes.set(part, part.position.clone());
      seating.push({ part, t: 0 });
    }
    part.visible = show;
  };
  let lastProblems: readonly BootCode[] = [];
  let heldSlot: Held | null = null;
  let needed: BenchSpot | null = null;
  let isClosed = false, dabbedFor: number | null = null;
  let heldTargetLocal = new THREE.Vector3();
  let heldVelX = 0;
  let heldVelY = 0;
  let lastHeldX = 0;
  let lastHeldY = 0;
  let settleAnim: { mode: "none" | "fit" | "refuse" | "back"; t: number; start: THREE.Vector3; end: THREE.Vector3 } = {
    mode: "none",
    t: 0,
    start: new THREE.Vector3(),
    end: new THREE.Vector3(),
  };

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const benchPlane = new THREE.Plane();
  const planeNormal = new THREE.Vector3();
  const planePoint = new THREE.Vector3();
  const hitWorld = new THREE.Vector3();
  const localPt = new THREE.Vector3();
  const anchorWorld = new THREE.Vector3();
  const worldQuat = new THREE.Quaternion();

  /** The pointer on a plane parallel to the open front; the answer is in localPt. */
  const onPlane = (x: number, y: number, width: number, height: number, camera: THREE.Camera, z: number): boolean => {
    ndc.set((x / width) * 2 - 1, -(y / height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    planeNormal.set(0, 0, 1).applyQuaternion(chassisGroup.getWorldQuaternion(worldQuat));
    planePoint.set(0, 0.28, z);
    chassisGroup.localToWorld(planePoint);
    benchPlane.setFromNormalAndCoplanarPoint(planeNormal, planePoint);
    if (!raycaster.ray.intersectPlane(benchPlane, hitWorld)) return false;
    chassisGroup.worldToLocal(localPt.copy(hitWorld));
    return true;
  };
  const toPage = (local: THREE.Vector3, width: number, height: number, camera: THREE.Camera) => {
    chassisGroup.localToWorld(anchorWorld.copy(local)).project(camera);
    return { x: ((anchorWorld.x + 1) / 2) * width, y: ((1 - anchorWorld.y) / 2) * height };
  };
  /** Fingers are wide: how near a small thing has to be, in pixels. */
  const near = (height: number) => Math.max(30, height * 0.045);
  const multi: Partial<Record<Held, THREE.Group[]>> = { memory: memSlots, accelerator: gpuSlots, drive: driveSlots };
  const single: Partial<Record<Held, THREE.Object3D>> = { chassis: shell, board: boardGroup, processor: cpuGroup, cooler: coolerGroup, psu: psuGroup, network: nicGroup };
  const isFull = (a: SlotAnchor): boolean => (multi[a.slot]?.[a.index] ?? single[a.slot])?.visible ?? false;
  const parts: THREE.Object3D[] = [boardGroup, cpuGroup, coolerGroup, psuGroup, nicGroup, ...memSlots, ...gpuSlots, ...driveSlots];

  return {
    group,
    serverUid,
    need: (spot) => { needed = spot; },
    touch: (x, y, width, height, camera) => {
      if (!shell.visible && !parts.some((p) => p.visible)) return null;
      const close = (p: THREE.Vector3) => { const at = toPage(p, width, height, camera); return Math.hypot(at.x - x, at.y - y); };
      if (shell.visible && close(buttonRing.position) < near(height) * 0.8) return { kind: "button" };
      let best: (typeof loose)[number] | null = null, far = near(height) * 1.2;
      for (const l of loose) if (l.out) { const d = close(l.plug.position); if (d < far) { far = d; best = l; } }
      if (best) return { kind: "plug", run: best.run, plugged: false };
      if (needed === "paste" && close(cpuGroup.position) < height * 0.3) return { kind: "paste" };
      ndc.set((x / width) * 2 - 1, -(y / height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      for (const h of raycaster.intersectObjects([coverPivot, ...parts, ...[...cableMeshes.values()].flatMap((c) => [c.mesh, ...c.plugs])], true)) {
        // A ray also meets what is not shown.
        let o: THREE.Object3D | null = h.object, shown = true, target: PickTarget | null = null;
        for (; o && o !== chassisGroup; o = o.parent) {
          if (!o.visible) shown = false;
          target ??= (o.userData.pickTarget as PickTarget | undefined) ?? null;
          if (o === coverPivot && shown) return { kind: "lid" };
        }
        if (!shown || isClosed) continue;
        // A fan or a trim says nothing itself: its part does.
        if (!target) for (o = h.object; o && !target; o = o.parent) if (parts.includes(o)) o.traverse((c) => { target ??= (c.userData.pickTarget as PickTarget | undefined) ?? null; });
        if (target?.kind === "slot") return { kind: "part", slot: target.slot, index: target.index };
        if (target?.kind === "cable") return { kind: "plug", run: target.run, plugged: true };
      }
      return null;
    },
    spot: (spot, run, width, height, camera) => {
      if (spot === "button") return toPage(buttonRing.position, width, height, camera);
      if (spot === "lid") {
        coverPanel.getWorldPosition(hitWorld);
        return toPage(chassisGroup.worldToLocal(localPt.copy(hitWorld)), width, height, camera);
      }
      if (spot === "plugs") {
        const l = run ? loose.find((o) => o.run === run) : loose.find((o) => o.out);
        return l ? toPage(run ? l.socket : l.plug.position, width, height, camera) : null;
      }
      const slot = spot === "paste" ? "processor" : spot;
      const a = anchors.find((o) => o.slot === slot && (spot === "paste" || !isFull(o))) ?? anchors.find((o) => o.slot === slot);
      return a ? toPage(a.local, width, height, camera) : null;
    },
    pull: (run, x, y, width, height, camera) => {
      const l = loose.find((o) => o.run === run);
      if (!l || !onPlane(x, y, width, height, camera, 0.14)) return false;
      l.held = true;
      const at = toPage(l.socket, width, height, camera), fits = Math.hypot(at.x - x, at.y - y) < near(height);
      if (fits) l.goal.copy(l.socket);
      else l.goal.set(Math.max(-0.5, Math.min(0.5, localPt.x)), Math.max(0.03, Math.min(CASE_H + 0.1, localPt.y)), 0.14);
      return fits;
    },
    letGo: (run, plugged) => {
      const l = loose.find((o) => o.run === run);
      if (!l) return;
      l.held = false;
      l.goal.copy(plugged ? l.socket : l.rest);
    },
    dab: (x, y, width, height, camera, start) => {
      if (cpuGroup.visible && !coolerGroup.visible && onPlane(x, y, width, height, camera, cpuGroup.position.z + 0.014)) {
        const px = localPt.x - cpuGroup.position.x, py = localPt.y - cpuGroup.position.y, cell = LID / DABS, before = covered.size;
        const fromX = start ? px : rubX, fromY = start ? py : rubY;
        rubX = px; rubY = py;
        for (let i = 0; i < DABS * DABS; i++) {
          // The nearest point of the stroke, not only its end: a quick hand rubs too.
          const cx = ((i % DABS) + 0.5 - DABS / 2) * cell, cy = (Math.floor(i / DABS) + 0.5 - DABS / 2) * cell;
          const sx = px - fromX, sy = py - fromY, long = sx * sx + sy * sy;
          const u = long > 0 ? Math.max(0, Math.min(1, ((cx - fromX) * sx + (cy - fromY) * sy) / long)) : 0;
          const dx = cx - fromX - u * sx, dy = cy - fromY - u * sy;
          if (dx * dx + dy * dy < 0.0125 * 0.0125) covered.add(i);
        }
        if (covered.size !== before) { pasteDisc.visible = false; drawDabs(); }
      }
      return covered.size / (DABS * DABS);
    },
    dabNext: () => {
      for (let i = 0, n = 0; i < DABS * DABS && n < DABS; i++) if (!covered.has(i)) { covered.add(i); n++; }
      pasteDisc.visible = false;
      drawDabs();
      return covered.size / (DABS * DABS);
    },
    syncServer: (server, nextFanLoad, problems) => {
      fanLoad = Math.max(0, Math.min(1.5, nextFanLoad));
      lastProblems = problems;
      shell.visible = feetInst.visible = shadow.visible = coverPivot.visible = !!server?.slots.chassis;
      isClosed = !!server?.closed;
      // Paste that was put on somebody else's lid, or is under a cooler by now.
      if (dabbedFor !== (server?.uid ?? null) || server?.slots.cooler || !server?.slots.processor || server.closed) {
        dabbedFor = server?.uid ?? null;
        if (covered.size) { covered.clear(); drawDabs(); }
      }
      for (const l of loose) {
        const out = !!server && !server.closed && !!server.slots.cable && !server.cables[l.run]?.plugged
          && (l.run !== "acceleratorPower" || server.slots.accelerator.some(Boolean)) && (l.run !== "network" || !!server.slots.network);
        if (out !== l.out) { l.out = out; l.held = false; l.goal.copy(l.rest); l.plug.position.copy(out && shownFor === server?.uid ? l.socket : l.rest); cordsDirty = true; shadowDirty = true; }
        l.plug.visible = l.ring.visible = out;
      }
      if (!server) {
        boardGroup.visible = false;
        cpuGroup.visible = false;
        coolerGroup.visible = false;
        memSlots.forEach((m) => (m.visible = false));
        gpuSlots.forEach((g) => (g.visible = false));
        driveSlots.forEach((d) => (d.visible = false));
        psuGroup.visible = false;
        nicGroup.visible = false;
        cableMeshes.forEach((c) => {
          c.mesh.visible = false;
          c.plugs.forEach((p) => (p.visible = false));
        });
        powered = false;
        targetClosedAngle = -1.68;
        return;
      }

      powered = server.powered && server.lastBoot === "ok";
      targetClosedAngle = server.closed ? 0 : -1.68;

      seat(boardGroup, !!server.slots.board, server.uid);
      seat(cpuGroup, !!server.slots.processor, server.uid);
      seat(coolerGroup, !!server.slots.cooler, server.uid);
      seat(psuGroup, !!server.slots.psu, server.uid);
      seat(nicGroup, !!server.slots.network, server.uid);

      pasteDisc.visible = server.paste !== null && !!server.slots.processor && covered.size === 0;
      if (pasteDisc.visible) {
        const s = 0.55 + Math.max(0, Math.min(1, server.paste ?? 0.5)) * 0.55;
        pasteDisc.scale.set(s, 1, s);
      }

      memSlots.forEach((m, i) => {
        seat(m, !!server.slots.memory[i], server.uid);
      });
      gpuSlots.forEach((g, i) => {
        seat(g, !!server.slots.accelerator[i], server.uid);
      });
      driveSlots.forEach((d, i) => {
        seat(d, !!server.slots.drive[i], server.uid);
      });
      shownFor = server.uid;

      const hasHarness = !!server.slots.cable;
      for (const run of ALL_RUNS) {
        const c = cableMeshes.get(run);
        if (!c) continue;
        const r = server.cables[run];
        const show = hasHarness && r?.plugged;
        c.mesh.visible = !!show;
        c.plugs.forEach((p) => (p.visible = !!show));
        if (show) {
          c.mesh.rotation.z = r.route === "crossed" ? 0.08 : r.route === "loose" ? -0.04 : 0;
          c.mat.color.set(r.route === "crossed" ? "#E4572E" : cableSpecs[run].color);
        }
      }

      // Highlight fault zone LEDs from boot problems
      const setZone = (k: string, on: boolean) => {
        zoneLeds[k].visible = on;
      };
      setZone("cpu", problems.includes("noProcessor") || problems.includes("socketMismatch") || problems.includes("noCooler"));
      setZone("ram", problems.includes("noMemory") || problems.includes("memoryMismatch"));
      setZone("drive", problems.includes("noDrive"));
      setZone("psu", problems.includes("noPsu") || problems.includes("psuTooSmall") || problems.includes("missingCable"));
    },

    update: (dt, elapsed, reduced, heatShare) => {
      // Smoothly swing hinged cover open/closed
      const diff = targetClosedAngle - closedAngle;
      if (Math.abs(diff) > 0.002) {
        closedAngle += reduced ? diff : diff * Math.min(1, dt * 8.5);
        coverPivot.rotation.x = -closedAngle;
        shadowDirty = true;
      }

      for (let i = seating.length - 1; i >= 0; i--) {
        const s = seating[i], home = homes.get(s.part)!;
        s.t = reduced ? 1 : Math.min(1, s.t + dt / 0.36);
        // In front of the slot first, then straight in.
        const down = 1 - Math.pow(1 - Math.min(1, s.t / 0.6), 3), push = Math.max(0, (s.t - 0.5) / 0.5);
        s.part.position.set(home.x, home.y + 0.2 * (1 - down), home.z + 0.2 * (1 - push * push));
        if (s.t >= 1) { s.part.position.copy(home); seating.splice(i, 1); }
        shadowDirty = true;
      }

      // Fans spin proportional to real fanLoad (coast gently to stop when unpowered)
      const spinSpeed = powered && !reduced ? 3.5 + fanLoad * 18.0 : 0;
      if (spinSpeed > 0) {
        coolerFan.rotation.z -= spinSpeed * dt;
        psuFan.rotation.z -= spinSpeed * 0.72 * dt;
        for (let i = 0; i < gpuFans.length; i++) {
          gpuFans[i].rotation.z -= spinSpeed * 0.88 * dt;
        }
      }

      // POST / fault lamps swell gently (never steps(1|2) flicker!)
      const swell = reduced ? 0.85 : 0.65 + Math.sin(elapsed * 2.2) * 0.3;
      matOkLed.emissiveIntensity = powered ? swell : 0.08;
      matFaultLed.emissiveIntensity = lastProblems.length > 0 ? (reduced ? 0.9 : 0.55 + Math.sin(elapsed * 3.1) * 0.42) : 0;
      matHeatStrip.emissiveIntensity = heatShare > 0.65 && powered ? Math.min(1.4, (heatShare - 0.65) * 3.8) : 0;

      // Where the hands are needed swells slowly.
      const call = reduced ? 0.42 : 0.32 + Math.sin(elapsed * 3.2) * 0.16;
      if (!heldMesh.visible) {
        const slot = needed === "paste" ? "processor" : needed;
        let free = -1;
        for (const a of anchors) if (a.slot === slot && !isFull(a) && free < 0) free = a.index;
        for (const a of anchors) {
          const gm = a.guide.material as THREE.MeshBasicMaterial;
          const goal = a.slot === slot && (needed === "paste" ? covered.size === 0 : a.index === free) ? call * 0.8 : 0;
          gm.color.copy(spotMat.color);
          gm.opacity += (goal - gm.opacity) * Math.min(1, dt * 8);
        }
      }
      buttonRing.visible = needed === "button";
      lidGlow.visible = lidGlowBack.visible = needed === "lid";
      spotMat.opacity = needed === "button" ? 0.55 + call * 0.9 : call * 0.5;
      const pulling = loose.some((l) => l.held);
      for (const l of loose) {
        if (!l.out) continue;
        l.ringMat.opacity = l.held ? call * 2 : pulling ? 0.12 : needed === "plugs" ? 0.75 : 0.3;
        if (l.plug.position.distanceToSquared(l.goal) > 1e-7) {
          l.plug.position.lerp(l.goal, reduced ? 1 : Math.min(1, dt * (l.held ? 24 : 9)));
          cordsDirty = true;
        }
      }
      if (cordsDirty) { cordsDirty = false; drawCords(); }

      // Held part subtle weight tilt + settle/refuse motion
      if (heldMesh.visible) {
        if (settleAnim.mode === "none") {
          heldMesh.position.lerp(heldTargetLocal, reduced ? 1 : Math.min(1, dt * 18));
          const tiltZ = Math.max(-0.32, Math.min(0.32, -heldVelX * 0.012));
          const tiltX = Math.max(-0.28, Math.min(0.28, heldVelY * 0.012));
          heldMesh.rotation.z += (tiltZ - heldMesh.rotation.z) * (reduced ? 1 : Math.min(1, dt * 12));
          heldMesh.rotation.x += (tiltX - heldMesh.rotation.x) * (reduced ? 1 : Math.min(1, dt * 12));
          heldVelX *= 0.82;
          heldVelY *= 0.82;
        } else {
          settleAnim.t += dt;
          const dur = settleAnim.mode === "fit" ? 0.18 : 0.26;
          const k = Math.min(1, settleAnim.t / dur);
          if (settleAnim.mode === "fit") {
            const ease = 1 - Math.pow(1 - k, 3);
            heldMesh.position.lerpVectors(settleAnim.start, settleAnim.end, ease);
            heldMesh.rotation.x *= 1 - ease;
            heldMesh.rotation.z *= 1 - ease;
          } else if (settleAnim.mode === "refuse") {
            const bounce = Math.sin(k * Math.PI);
            heldMesh.position.lerpVectors(settleAnim.start, settleAnim.end, k);
            heldMesh.position.z += bounce * 0.12;
            heldMesh.rotation.z = Math.sin(k * Math.PI * 3) * 0.22 * (1 - k);
          } else {
            heldMesh.position.lerpVectors(settleAnim.start, settleAnim.end, k);
          }
          if (k >= 1) {
            heldMesh.visible = false;
            heldSlot = null;
            settleAnim.mode = "none";
            for (const a of anchors) (a.guide.material as THREE.MeshBasicMaterial).opacity = 0;
          }
        }
      }
    },

    hold: (part, x, y, width, height, camera) => {
      if (width <= 0 || height <= 0) return null;
      if (heldSlot !== part.slot || !heldMesh.visible) {
        heldSlot = part.slot;
        settleAnim.mode = "none";
        heldMesh.clear();
        heldMesh.add(modelOf(part.slot));
        heldMesh.rotation.set(0, 0, 0);
        heldMesh.visible = true;
        lastHeldX = x;
        lastHeldY = y;
      }
      heldVelX = x - lastHeldX;
      heldVelY = y - lastHeldY;
      lastHeldX = x;
      lastHeldY = y;

      if (!onPlane(x, y, width, height, camera, part.slot === "usb" ? CASE_D / 2 + 0.03 : 0.16)) localPt.set(0, 0.28, 0.18);
      localPt.x = Math.max(-CASE_W * 1.1, Math.min(CASE_W * 1.1, localPt.x));
      localPt.y = Math.max(-0.2, Math.min(CASE_H + 0.18, localPt.y));

      // Magnetic pull toward the nearest matching slot anchor
      let best: SlotAnchor | null = null;
      let bestDist = Infinity;
      for (const a of anchors) {
        const gm = a.guide.material as THREE.MeshBasicMaterial;
        if (a.slot === part.slot && !isFull(a)) {
          anchorWorld.copy(a.local);
          const d = Math.hypot(localPt.x - anchorWorld.x, localPt.y - anchorWorld.y);
          gm.color.set("#B8743A");
          gm.opacity = 0.24;
          if (d < bestDist) {
            bestDist = d;
            best = a;
          }
        } else {
          gm.opacity = 0;
        }
      }

      if (best && bestDist < 0.20) {
        const pull = 1 - bestDist / 0.20;
        heldTargetLocal.set(
          localPt.x + (best.local.x - localPt.x) * (0.45 + pull * 0.5),
          localPt.y + (best.local.y - localPt.y) * (0.45 + pull * 0.5),
          best.local.z + 0.06,
        );
        const gm = best.guide.material as THREE.MeshBasicMaterial;
        gm.color.set(matGuideHot.color);
        gm.opacity = 0.58;
        return { kind: "slot", serverUid, slot: best.slot as SlotKind, index: best.index };
      }

      heldTargetLocal.copy(localPt);
      return null;
    },

    drop: (how) => {
      if (!heldMesh.visible) return;
      if (how === "fit" && heldSlot === "usb") {
        settleAnim = { mode: "fit", t: 0, start: heldMesh.position.clone(), end: anchors.find((a) => a.slot === "usb")!.local.clone() };
        return;
      }
      if (how === "back") {
        settleAnim = {
          mode: "back",
          t: 0,
          start: heldMesh.position.clone(),
          end: heldMesh.position.clone().add(new THREE.Vector3(0, -0.35, 0.22)),
        };
      }
      // "fit" stays poised briefly until SimEvent partFitted or refused arrives.
    },

    notifyFitted: (slot, index) => {
      const anchor = anchors.find((a) => a.slot === slot && a.index === index) ?? anchors.find((a) => a.slot === slot);
      if (heldMesh.visible && anchor) {
        settleAnim = {
          mode: "fit",
          t: 0,
          start: heldMesh.position.clone(),
          end: anchor.local.clone(),
        };
      } else {
        heldMesh.visible = false;
        heldSlot = null;
        for (const a of anchors) (a.guide.material as THREE.MeshBasicMaterial).opacity = 0;
      }
    },

    notifyRefused: () => {
      if (!heldMesh.visible) return;
      settleAnim = {
        mode: "refuse",
        t: 0,
        start: heldMesh.position.clone(),
        end: heldMesh.position.clone().add(new THREE.Vector3(0.08, 0.14, 0.22)),
      };
    },

    needsShadowUpdate: () => {
      const dirty = shadowDirty;
      shadowDirty = false;
      return dirty;
    },

    getClosedAngle: () => closedAngle,

    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

function makeFanRotor(
  radius: number,
  matBlade: THREE.Material,
  matHub: THREE.Material,
  trackG: <T extends THREE.BufferGeometry>(g: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  // Circular shroud frame so blades sit inside a real housing (never floating!)
  const shroud = new THREE.Mesh(trackG(new THREE.TorusGeometry(radius * 0.96, radius * 0.13, 8, 22)), matBlade);
  g.add(shroud);
  const hub = new THREE.Mesh(trackG(new THREE.CylinderGeometry(radius * 0.28, radius * 0.28, 0.014, 10)), matHub);
  hub.rotation.x = Math.PI / 2;
  g.add(hub);
  const bladeGeo = trackG(new THREE.BoxGeometry(radius * 0.68, radius * 0.20, 0.004));
  const blades = new THREE.InstancedMesh(bladeGeo, matBlade, 5);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * radius * 0.50, Math.sin(a) * radius * 0.50, 0);
    dummy.rotation.set(0.25, 0, a + 0.35);
    dummy.updateMatrix();
    blades.setMatrixAt(i, dummy.matrix);
  }
  blades.instanceMatrix.needsUpdate = true;
  g.add(blades);
  return g;
}

function makeLed(
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  trackG: <T extends THREE.BufferGeometry>(g: T) => T,
  parent: THREE.Object3D,
): THREE.Mesh {
  const m = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.011, 8, 8)), mat);
  m.position.set(x, y, z);
  m.visible = false;
  parent.add(m);
  return m;
}
