/**
 * Era 1 daylight diorama: a spare room with a high window, pale vinyl floor tiles,
 * oak workbench, the hero first server (copper handle, hand-written label, vents, screws),
 * a live model display terminal, sagging cables carrying data light, empty plots,
 * and the expandable wall + dropping tile signature moment.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { PickTarget } from "./api";
import type { StageTextures } from "./textures";
import type { HardwareRegistry } from "./hardwareRegistry";
import type { PlotId } from "../types";

export interface PlotSlot {
  id: PlotId;
  mesh: THREE.Mesh;
  x: number;
  z: number;
  owned: boolean;
}

export interface HeroRoom {
  group: THREE.Group;
  heroPos: THREE.Vector3;
  modelPos: THREE.Vector3;
  plotSlots: PlotSlot[];
  update: (dt: number, elapsed: number, reduced: boolean, showMotes: boolean, flow: number, heatShare: number) => void;
  setPlots: (plots: readonly { id: PlotId; owned: boolean; open: boolean }[]) => void;
  triggerPlotOpened: (plotId?: PlotId, reduced?: boolean) => void;
  skipPlotAnimation: () => void;
  getExpansionX: () => number;
  setEraTint: (era: number) => void;
  dispose: () => void;
}

export function buildHeroRoom(tex: StageTextures, hardware: HardwareRegistry): HeroRoom {
  const group = new THREE.Group();
  group.name = "ca-hero-room";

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
  const matTrim = trackM(new THREE.MeshStandardMaterial({ color: "#9AA5AB", roughness: 0.7, metalness: 0.08 }));
  const matOak = trackM(new THREE.MeshStandardMaterial({ map: tex.oak, roughness: 0.62, metalness: 0.04 }));
  const matSteel = trackM(new THREE.MeshStandardMaterial({ color: "#32414C", roughness: 0.45, metalness: 0.58 }));
  const matDark = trackM(new THREE.MeshStandardMaterial({ color: "#15222B", roughness: 0.52, metalness: 0.25 }));
  const matEnamel = trackM(new THREE.MeshStandardMaterial({ color: "#F5F2EA", roughness: 0.34, metalness: 0.06 }));
  const matEnamelSide = trackM(new THREE.MeshStandardMaterial({ color: "#CFCAC0", roughness: 0.42, metalness: 0.14 }));
  const matCopper = trackM(new THREE.MeshStandardMaterial({ color: "#B8743A", roughness: 0.30, metalness: 0.82 }));
  const matCold = trackM(
    new THREE.MeshStandardMaterial({
      color: "#2F7FD1",
      emissive: "#2F7FD1",
      emissiveIntensity: 0.9,
      roughness: 0.28,
      metalness: 0.1,
    }),
  );
  const matHot = trackM(
    new THREE.MeshStandardMaterial({
      color: "#E4572E",
      emissive: "#E4572E",
      emissiveIntensity: 0.0,
      roughness: 0.4,
      metalness: 0.3,
    }),
  );
  const matLabel = trackM(new THREE.MeshStandardMaterial({ map: tex.heroLabel, roughness: 0.78, metalness: 0 }));
  const matVent = trackM(new THREE.MeshStandardMaterial({ map: tex.vent, roughness: 0.52, metalness: 0.2 }));
  const matScreen = trackM(
    new THREE.MeshStandardMaterial({
      map: tex.screen,
      emissiveMap: tex.screen,
      emissive: "#ffffff",
      emissiveIntensity: 0.65,
      roughness: 0.18,
      metalness: 0.05,
    }),
  );
  const matPeg = trackM(new THREE.MeshStandardMaterial({ map: tex.pegboard, roughness: 0.8, metalness: 0.05 }));
  const matNote = trackM(new THREE.MeshStandardMaterial({ map: tex.paperNote, roughness: 0.86, metalness: 0 }));
  const matDuck = trackM(new THREE.MeshStandardMaterial({ color: "#E6B422", roughness: 0.38, metalness: 0.04 }));
  const matBox = trackM(new THREE.MeshStandardMaterial({ color: "#C6A47E", roughness: 0.9, metalness: 0 }));
  const matShadow = trackM(
    new THREE.MeshBasicMaterial({ color: "#15222B", transparent: true, opacity: 0.14, depthWrite: false }),
  );
  const matPacket = trackM(
    new THREE.MeshBasicMaterial({ color: "#5FA8F0" }),
  );
  const matPlotTape = trackM(
    new THREE.MeshBasicMaterial({ map: tex.plotTape, transparent: true, opacity: 0.9, depthWrite: false }),
  );
  const matSky = trackM(new THREE.MeshBasicMaterial({ color: "#B8DEF6" }));

  // ── Base Diorama Slab + Floor ──
  const floorW = 6.8;
  const floorD = 6.0;
  tex.floor.repeat.set(floorW / 0.85, floorD / 0.85);
  tex.floorRough.repeat.set(floorW / 0.85, floorD / 0.85);

  const floorGeo = trackG(new THREE.BoxGeometry(floorW, 0.06, floorD));
  const floor = new THREE.Mesh(floorGeo, matFloor);
  floor.position.set(0, -0.03, 0);
  floor.receiveShadow = true;
  group.add(floor);

  const slabGeo = trackG(new RoundedBoxGeometry(floorW + 0.12, 0.32, floorD + 0.12, 2, 0.03));
  const slab = new THREE.Mesh(slabGeo, matSlab);
  slab.position.set(0, -0.22, 0);
  slab.receiveShadow = true;
  group.add(slab);

  // ── Back Wall (with High Window) ──
  const wallH = 3.6;
  const wallT = 0.22;
  const backGroup = new THREE.Group();
  const winW = 2.6;
  const winH = 1.2;
  const winX = -1.0;
  const winY = 2.25;

  // Wall segments framing the recessed window opening (no z-fighting!)
  const addWallBox = (parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(trackG(new THREE.BoxGeometry(w, h, d)), matWall);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const backZ = -floorD / 2 - wallT / 2;
  // Below window
  addWallBox(backGroup, floorW + wallT, winY - winH / 2, wallT, -wallT / 2, (winY - winH / 2) / 2, backZ);
  // Above window
  const topH = wallH - (winY + winH / 2);
  addWallBox(backGroup, floorW + wallT, topH, wallT, -wallT / 2, winY + winH / 2 + topH / 2, backZ);
  // Left of window
  const leftW = winX - winW / 2 - (-floorW / 2 - wallT);
  addWallBox(backGroup, leftW, winH, wallT, -floorW / 2 - wallT + leftW / 2, winY, backZ);
  // Right of window
  const rightW = floorW / 2 - (winX + winW / 2);
  addWallBox(backGroup, rightW, winH, wallT, winX + winW / 2 + rightW / 2, winY, backZ);

  // Window sky backing + frame + mullions + sill (secret target!)
  const skyPlane = new THREE.Mesh(trackG(new THREE.PlaneGeometry(winW, winH)), matSky);
  skyPlane.position.set(winX, winY, backZ - 0.06);
  pickable(skyPlane, { kind: "secret", secret: "window" });
  backGroup.add(skyPlane);

  const sill = new THREE.Mesh(trackG(new RoundedBoxGeometry(winW + 0.24, 0.08, 0.34, 2, 0.015)), matEnamel);
  sill.position.set(winX, winY - winH / 2 - 0.02, backZ + 0.06);
  sill.castShadow = true;
  sill.receiveShadow = true;
  backGroup.add(sill);

  const mullV = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.07, winH, 0.08)), matEnamel);
  mullV.position.set(winX, winY, backZ + 0.02);
  backGroup.add(mullV);
  const mullH = new THREE.Mesh(trackG(new THREE.BoxGeometry(winW, 0.06, 0.08)), matEnamel);
  mullH.position.set(winX, winY, backZ + 0.02);
  backGroup.add(mullH);

  // Window base molding
  const baseBack = new THREE.Mesh(trackG(new THREE.BoxGeometry(floorW, 0.14, 0.05)), matTrim);
  baseBack.position.set(0, 0.07, -floorD / 2 + 0.025);
  baseBack.receiveShadow = true;
  backGroup.add(baseBack);

  // Secret rubber duck on the window sill!
  const duck = new THREE.Group();
  duck.position.set(winX + 0.85, winY - winH / 2 + 0.09, backZ + 0.12);
  const duckBody = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.075, 14, 12)), matDuck);
  duckBody.scale.set(1.2, 0.85, 0.9);
  const duckHead = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.052, 12, 10)), matDuck);
  duckHead.position.set(0.055, 0.072, 0);
  const duckBeak = new THREE.Mesh(trackG(new THREE.ConeGeometry(0.024, 0.045, 8)), trackM(new THREE.MeshStandardMaterial({ color: "#E4572E", roughness: 0.45 })));
  duckBeak.rotation.z = -Math.PI / 2;
  duckBeak.position.set(0.11, 0.066, 0);
  duck.add(duckBody, duckHead, duckBeak);
  pickable(duckBody, { kind: "secret", secret: "duck" });
  pickable(duckHead, { kind: "secret", secret: "duck" });
  backGroup.add(duck);

  // Pegboard + clipboard note on right half of back wall
  const peg = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.55, 1.05, 0.04)), matPeg);
  peg.position.set(1.65, 1.85, -floorD / 2 + 0.03);
  peg.castShadow = true;
  peg.receiveShadow = true;
  backGroup.add(peg);

  const note = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.46, 0.58)), matNote);
  note.position.set(1.38, 1.86, -floorD / 2 + 0.06);
  note.rotation.z = -0.04;
  pickable(note, { kind: "note", noteId: "first-checklist" });
  backGroup.add(note);

  // Wall thermostat (secret!)
  const therm = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.24, 0.30, 0.07, 2, 0.015)), matEnamel);
  therm.position.set(2.75, 1.55, -floorD / 2 + 0.04);
  therm.castShadow = true;
  pickable(therm, { kind: "secret", secret: "thermostat" });
  backGroup.add(therm);
  const thermScreen = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.14, 0.09)), matCold);
  thermScreen.position.set(2.75, 1.60, -floorD / 2 + 0.078);
  backGroup.add(thermScreen);

  // Copper power conduit + cold data conduit across back wall
  const conduitCu = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.025, 0.025, floorW - 0.3, 10)), matCopper);
  conduitCu.rotation.z = Math.PI / 2;
  conduitCu.position.set(0, 0.62, -floorD / 2 + 0.045);
  backGroup.add(conduitCu);

  const conduitBlue = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.018, 0.018, floorW - 0.3, 10)), matCold);
  conduitBlue.rotation.z = Math.PI / 2;
  conduitBlue.position.set(0, 0.50, -floorD / 2 + 0.045);
  backGroup.add(conduitBlue);

  group.add(backGroup);

  // ── Expandable Left Wall (pushes out on plotOpened!) ──
  const sideWallGroup = new THREE.Group();
  const sideWall = addWallBox(sideWallGroup, wallT, wallH, floorD + wallT, -floorW / 2 - wallT / 2, wallH / 2, -wallT / 2);
  sideWall.name = "ca-expand-wall";
  const baseSide = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.05, 0.14, floorD)), matTrim);
  baseSide.position.set(-floorW / 2 + 0.025, 0.07, 0);
  sideWallGroup.add(baseSide);
  group.add(sideWallGroup);

  // Expansion strip tiles (hidden until plotOpened drops them in sequentially!)
  const expandCols = 2;
  const expandRows = 5;
  const expandW = 2.25;
  const tileW = expandW / expandCols;
  const tileD = floorD / expandRows;
  const expandTiles: Array<{ mesh: THREE.Mesh; targetY: number; delay: number; started: boolean }> = [];
  const expandTileGeo = trackG(new RoundedBoxGeometry(tileW - 0.03, 0.08, tileD - 0.03, 2, 0.015));
  const expandGroup = new THREE.Group();
  for (let c = 0; c < expandCols; c++) {
    for (let r = 0; r < expandRows; r++) {
      const m = new THREE.Mesh(expandTileGeo, matFloor);
      m.position.set(-floorW / 2 - (c + 0.5) * tileW, 2.8, -floorD / 2 + (r + 0.5) * tileD);
      m.receiveShadow = true;
      m.castShadow = true;
      m.visible = false;
      expandGroup.add(m);
      expandTiles.push({ mesh: m, targetY: -0.03, delay: (c * expandRows + r) * 0.055, started: false });
    }
  }
  // Sub-slab + back-wall extension that reveal seamlessly as the left wall pushes out.
  const expandSlab = new THREE.Mesh(trackG(new RoundedBoxGeometry(expandW + 0.14, 0.32, floorD + 0.12, 2, 0.03)), matSlab);
  expandSlab.position.set(-floorW / 2 - expandW / 2 - 0.05, -0.22, 0);
  expandSlab.receiveShadow = true;
  expandSlab.visible = false;
  expandGroup.add(expandSlab);

  const expandBackWall = addWallBox(expandGroup, expandW + wallT, wallH, wallT, -floorW / 2 - expandW / 2 - wallT / 2, wallH / 2, backZ);
  expandBackWall.visible = false;
  const expandBackBase = new THREE.Mesh(trackG(new THREE.BoxGeometry(expandW + 0.04, 0.14, 0.05)), matTrim);
  expandBackBase.position.set(-floorW / 2 - expandW / 2, 0.07, -floorD / 2 + 0.025);
  expandBackBase.visible = false;
  expandGroup.add(expandBackBase);
  group.add(expandGroup);

  // ── Sunbeam glow (soft angled sheet, no hard cylinder seam) & drifting dust motes ──
  const beamGeo = trackG(new THREE.PlaneGeometry(2.6, 3.8));
  const matBeam = trackM(
    new THREE.MeshBasicMaterial({
      color: "#FFF4D8",
      transparent: true,
      opacity: 0.045,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const beam = new THREE.Mesh(beamGeo, matBeam);
  beam.position.set(winX + 0.25, 1.38, backZ + 1.32);
  beam.rotation.set(-0.56, 0.08, -0.14);
  group.add(beam);

  const moteCount = 34;
  const motePos = new Float32Array(moteCount * 3);
  const moteSeed = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = winX - 0.8 + ((i * 37) % 100) / 36;
    motePos[i * 3 + 1] = 0.5 + ((i * 53) % 100) / 48;
    motePos[i * 3 + 2] = -2.2 + ((i * 71) % 100) / 34;
    moteSeed[i] = i * 1.37;
  }
  const moteGeo = trackG(new THREE.BufferGeometry());
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  const moteMat = trackM(
    new THREE.PointsMaterial({
      map: tex.dust,
      size: 0.09,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      sizeAttenuation: true,
    }),
  );
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  // ── Hero Workbench Desk ──
  const deskGroup = new THREE.Group();
  deskGroup.position.set(-0.75, 0, -1.25);

  // Soft contact shadow under desk
  const deskShadow = new THREE.Mesh(trackG(new THREE.PlaneGeometry(3.05, 1.65)), matShadow);
  deskShadow.rotation.x = -Math.PI / 2;
  deskShadow.position.set(0.08, 0.004, 0.08);
  deskGroup.add(deskShadow);

  const deskTopH = 0.86;
  const deskTop = new THREE.Mesh(trackG(new RoundedBoxGeometry(2.72, 0.09, 1.32, 3, 0.02)), matOak);
  deskTop.position.set(0, deskTopH, 0);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  deskGroup.add(deskTop);

  // Steel frame legs with leveling feet
  const legGeo = trackG(new THREE.BoxGeometry(0.08, deskTopH - 0.04, 0.08));
  const footGeo = trackG(new THREE.CylinderGeometry(0.06, 0.065, 0.03, 10));
  for (const [lx, lz] of [
    [-1.22, -0.54],
    [1.22, -0.54],
    [-1.22, 0.54],
    [1.22, 0.54],
  ]) {
    const leg = new THREE.Mesh(legGeo, matSteel);
    leg.position.set(lx, (deskTopH - 0.04) / 2, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    deskGroup.add(leg);
    const foot = new THREE.Mesh(footGeo, matDark);
    foot.position.set(lx, 0.015, lz);
    deskGroup.add(foot);
  }
  const rail = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.44, 0.05, 0.05)), matSteel);
  rail.position.set(0, 0.24, -0.54);
  deskGroup.add(rail);

  // Cardboard spare-parts box under the desk
  const partsBox = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.56, 0.36, 0.44, 2, 0.015)), matBox);
  partsBox.position.set(-0.68, 0.18, 0.06);
  partsBox.rotation.y = 0.12;
  partsBox.castShadow = true;
  partsBox.receiveShadow = true;
  deskGroup.add(partsBox);

  // Copper power strip under the desk back
  const strip = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.62, 0.05, 0.10, 2, 0.01)), matDark);
  strip.position.set(0.32, 0.68, -0.52);
  deskGroup.add(strip);

  // ── Hero First Server Tower ("RIG 01") ──
  const heroGroup = new THREE.Group();
  heroGroup.position.set(-0.58, deskTopH + 0.045, 0.02);

  // Contact shadow on tabletop
  const heroShad = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.76, 0.94)), matShadow);
  heroShad.rotation.x = -Math.PI / 2;
  heroShad.position.set(0.03, 0.002, 0.03);
  heroGroup.add(heroShad);

  // Rubber feet
  const hFootGeo = trackG(new THREE.CylinderGeometry(0.04, 0.04, 0.035, 10));
  for (const [fx, fz] of [
    [-0.19, -0.31],
    [0.19, -0.31],
    [-0.19, 0.31],
    [0.19, 0.31],
  ]) {
    const f = new THREE.Mesh(hFootGeo, matDark);
    f.position.set(fx, 0.0175, fz);
    heroGroup.add(f);
  }

  // Main beveled enamel chassis
  const towerH = 0.92;
  const towerW = 0.50;
  const towerD = 0.78;
  const towerBody = new THREE.Mesh(trackG(new RoundedBoxGeometry(towerW, towerH, towerD, 3, 0.028)), matEnamel);
  towerBody.position.set(0, towerH / 2 + 0.035, 0);
  towerBody.castShadow = true;
  towerBody.receiveShadow = true;
  pickable(towerBody, { kind: "server", serverUid: 1 });
  heroGroup.add(towerBody);

  // Recessed steel side panel with thumbscrews
  const sidePanel = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.025, towerH - 0.14, towerD - 0.14, 2, 0.01)), matEnamelSide);
  sidePanel.position.set(towerW / 2 + 0.004, towerH / 2 + 0.035, 0);
  pickable(sidePanel, { kind: "server", serverUid: 1 });
  heroGroup.add(sidePanel);

  const screwGeo = trackG(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8));
  for (const [sy, sz] of [
    [0.17, -0.27],
    [0.82, -0.27],
    [0.17, 0.27],
    [0.82, 0.27],
  ]) {
    const sc = new THREE.Mesh(screwGeo, matCopper);
    sc.rotation.z = Math.PI / 2;
    sc.position.set(towerW / 2 + 0.02, sy, sz);
    heroGroup.add(sc);
  }

  // Hand-written masking-tape label on the front face
  const label = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.38, 0.12)), matLabel);
  label.position.set(0, 0.80, towerD / 2 + 0.006);
  pickable(label, { kind: "server", serverUid: 1 });
  heroGroup.add(label);

  // Front recessed louvered vent grille
  const ventPlate = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.38, 0.42)), matVent);
  ventPlate.position.set(0, 0.34, towerD / 2 + 0.005);
  heroGroup.add(ventPlate);

  // Subtle thermal indicator strip under the vent (reacts to heatShare)
  const heatStrip = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.36, 0.024, 0.018)), matHot);
  heatStrip.position.set(0, 0.585, towerD / 2 + 0.008);
  heroGroup.add(heatStrip);

  // Power button with cold-blue ring lamp (pickable!)
  const pwrBtn = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.036, 0.036, 0.028, 16)), matCold);
  pwrBtn.rotation.x = Math.PI / 2;
  pwrBtn.position.set(0.14, 0.66, towerD / 2 + 0.006);
  pickable(pwrBtn, { kind: "powerButton", serverUid: 1 });
  heroGroup.add(pwrBtn);

  // Signature copper handle mounted on top with flanges
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, towerH + 0.035, -0.18),
    new THREE.Vector3(0, towerH + 0.155, -0.13),
    new THREE.Vector3(0, towerH + 0.17, 0),
    new THREE.Vector3(0, towerH + 0.155, 0.13),
    new THREE.Vector3(0, towerH + 0.035, 0.18),
  ]);
  const handleMesh = new THREE.Mesh(trackG(new THREE.TubeGeometry(handleCurve, 20, 0.026, 10, false)), matCopper);
  handleMesh.castShadow = true;
  pickable(handleMesh, { kind: "server", serverUid: 1 });
  heroGroup.add(handleMesh);

  for (const fz of [-0.18, 0.18]) {
    const flange = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.048, 0.052, 0.025, 12)), matCopper);
    flange.position.set(0, towerH + 0.042, fz);
    heroGroup.add(flange);
  }

  deskGroup.add(heroGroup);

  // ── Model Display Terminal ──
  const modelGroup = new THREE.Group();
  modelGroup.position.set(0.68, deskTopH + 0.045, -0.08);
  modelGroup.rotation.y = 0.22;

  const mBase = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.46, 0.04, 0.36, 2, 0.01)), matSteel);
  mBase.position.set(0, 0.02, 0);
  mBase.castShadow = true;
  modelGroup.add(mBase);

  const mNeck = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.11, 0.24, 0.09)), matSteel);
  mNeck.position.set(0, 0.14, -0.06);
  modelGroup.add(mNeck);

  const mBody = new THREE.Mesh(trackG(new RoundedBoxGeometry(0.92, 0.62, 0.18, 3, 0.025)), matDark);
  mBody.position.set(0, 0.48, 0);
  mBody.castShadow = true;
  mBody.receiveShadow = true;
  pickable(mBody, { kind: "model" });
  modelGroup.add(mBody);

  const mScreen = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.80, 0.50)), matScreen);
  mScreen.position.set(0, 0.48, 0.093);
  pickable(mScreen, { kind: "model" });
  modelGroup.add(mScreen);

  const mLed = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.016, 8, 8)), matCold);
  mLed.position.set(0.36, 0.20, 0.092);
  modelGroup.add(mLed);

  deskGroup.add(modelGroup);

  // Coffee mug prop on front-right desk corner
  const mug = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.055, 0.05, 0.11, 14)), matEnamel);
  mug.position.set(1.06, deskTopH + 0.10, 0.38);
  mug.castShadow = true;
  deskGroup.add(mug);

  // ── Sagging Cables with Molded Plug Boots ──
  const dataCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.58 + 0.22, deskTopH + 0.32, -0.22),
    new THREE.Vector3(-0.08, deskTopH + 0.12, -0.44),
    new THREE.Vector3(0.36, deskTopH + 0.085, -0.34),
    new THREE.Vector3(0.62, deskTopH + 0.32, -0.18),
  ]);
  const dataCable = new THREE.Mesh(trackG(new THREE.TubeGeometry(dataCurve, 28, 0.02, 8, false)), matDark);
  dataCable.castShadow = true;
  pickable(dataCable, { kind: "cable", serverUid: 1, run: "network" });
  deskGroup.add(dataCable);

  const pwrCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.58, deskTopH + 0.22, -0.38),
    new THREE.Vector3(-0.42, deskTopH - 0.10, -0.58),
    new THREE.Vector3(0.02, deskTopH - 0.28, -0.60),
    new THREE.Vector3(0.32, 0.69, -0.52),
  ]);
  const pwrCable = new THREE.Mesh(trackG(new THREE.TubeGeometry(pwrCurve, 24, 0.018, 8, false)), matCopper);
  pwrCable.castShadow = true;
  pickable(pwrCable, { kind: "cable", serverUid: 1, run: "boardPower" });
  deskGroup.add(pwrCable);

  // Pooled data-flow light pulses travelling along the sagging data cable
  const packetGeo = trackG(new THREE.SphereGeometry(0.032, 8, 8));
  const packets: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(packetGeo, matPacket);
    deskGroup.add(p);
    packets.push(p);
  }
  const packetPt = new THREE.Vector3();

  group.add(deskGroup);

  // ── Instanced Bulk Hardware Group ──
  group.add(hardware.group);

  // ── Empty Expansion Plots on the Floor ──
  const plotDefs: Array<{ id: PlotId; x: number; z: number; size: number }> = [
    { id: "plot-east", x: 1.95, z: -0.9, size: 1.6 },
    { id: "plot-south", x: -0.75, z: 1.35, size: 1.7 },
    { id: "plot-se", x: 1.95, z: 1.25, size: 1.6 },
  ];
  const plotSlots: PlotSlot[] = plotDefs.map((p) => {
    const m = new THREE.Mesh(trackG(new THREE.PlaneGeometry(p.size, p.size)), matPlotTape);
    m.rotation.x = -Math.PI / 2;
    m.position.set(p.x, 0.008, p.z);
    pickable(m, { kind: "plot", plotId: p.id });
    group.add(m);
    return { id: p.id, mesh: m, x: p.x, z: p.z, owned: false };
  });

  // ── Signature Moment State ("plotOpened") ──
  let expandAnim: { active: boolean; t: number; goalX: number } = { active: false, t: 0, goalX: 0 };
  let wallShiftX = 0;
  let moteTime = 0;

  const applyExpandedFinal = () => {
    wallShiftX = expandAnim.goalX;
    sideWallGroup.position.x = wallShiftX;
    expandSlab.visible = true;
    expandBackWall.visible = true;
    expandBackBase.visible = true;
    for (const tile of expandTiles) {
      tile.mesh.visible = true;
      tile.mesh.position.y = tile.targetY;
      tile.started = true;
    }
    expandAnim.active = false;
  };

  const heroPos = new THREE.Vector3(-0.75 - 0.58, deskTopH + 0.55, -1.25);
  const modelPos = new THREE.Vector3(-0.75 + 0.68, deskTopH + 0.55, -1.25 - 0.08);

  return {
    group,
    heroPos,
    modelPos,
    plotSlots,
    setPlots: (plots) => {
      for (const slot of plotSlots) {
        const match = plots.find((p) => p.id === slot.id);
        slot.owned = match?.owned ?? false;
        slot.mesh.visible = !slot.owned;
      }
    },
    triggerPlotOpened: (plotId, reduced = false) => {
      if (plotId) {
        const slot = plotSlots.find((s) => s.id === plotId);
        if (slot) {
          slot.owned = true;
          slot.mesh.visible = false;
        }
      }
      expandAnim = { active: true, t: 0, goalX: -2.25 };
      if (reduced) {
        applyExpandedFinal();
      } else {
        expandSlab.visible = true;
        expandBackWall.visible = true;
        expandBackBase.visible = true;
        for (const tile of expandTiles) {
          tile.mesh.visible = false;
          tile.mesh.position.y = 2.8;
          tile.started = false;
        }
      }
    },
    skipPlotAnimation: () => {
      if (expandAnim.active) applyExpandedFinal();
    },
    getExpansionX: () => wallShiftX,
    setEraTint: (era: number) => {
      const sky = era >= 8 ? "#1B2E46" : era >= 5 ? "#E4CBB0" : era >= 3 ? "#CBE0F5" : "#B8DEF6";
      matSky.color.set(sky);
    },
    update: (dt, elapsed, reduced, showMotes, flow, heatShare) => {
      // Data-flow pulses travelling along the sagging cable
      const speed = 0.22 + Math.min(1, Math.max(0, flow)) * 0.65;
      for (let i = 0; i < packets.length; i++) {
        const p = packets[i];
        p.visible = flow > 0.04;
        if (p.visible) {
          const u = reduced ? (i + 0.5) / packets.length : (elapsed * speed + i / packets.length) % 1;
          dataCurve.getPointAt(u, packetPt);
          p.position.copy(packetPt);
        }
      }

      // Heat indicator color on hero server
      matHot.emissiveIntensity = heatShare > 0.65 ? Math.min(1.4, (heatShare - 0.65) * 3.8) : 0;

      // Subtle LED breathing (no blinking/flicker)
      matCold.emissiveIntensity = reduced ? 0.85 : 0.72 + Math.sin(elapsed * 2.1) * 0.22;

      // Sparse dust motes in the sunbeam
      motes.visible = showMotes;
      if (showMotes && !reduced) {
        moteTime += dt;
        const pos = moteGeo.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < moteCount; i++) {
          const seed = moteSeed[i];
          const baseY = 0.5 + ((i * 53) % 100) / 48;
          pos.setY(i, baseY + Math.sin(moteTime * 0.45 + seed) * 0.14);
        }
        pos.needsUpdate = true;
      }

      // Signature moment: push left wall out, drop vinyl floor tiles one by one
      if (expandAnim.active) {
        expandAnim.t += dt;
        const wallK = Math.min(1, expandAnim.t / 0.55);
        const eased = 1 - Math.pow(1 - wallK, 3);
        wallShiftX = expandAnim.goalX * eased;
        sideWallGroup.position.x = wallShiftX;

        let allDone = wallK >= 1;
        for (const tile of expandTiles) {
          if (expandAnim.t < tile.delay) {
            allDone = false;
            continue;
          }
          if (!tile.started) {
            tile.started = true;
            tile.mesh.visible = true;
          }
          const localT = Math.min(1, (expandAnim.t - tile.delay) / 0.34);
          // Slight bounce drop ease
          const drop = localT < 0.75 ? 1 - Math.pow(1 - localT / 0.75, 2) : 1 + Math.sin(((localT - 0.75) / 0.25) * Math.PI) * -0.04;
          tile.mesh.position.y = 2.6 + (tile.targetY - 2.6) * drop;
          if (localT < 1) allDone = false;
          else tile.mesh.position.y = tile.targetY;
        }
        if (allDone) expandAnim.active = false;
      }
    },
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
