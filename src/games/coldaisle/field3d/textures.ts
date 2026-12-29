/**
 * Procedural canvas textures for Cold Aisle's daylight machine room.
 * All textures are created once per stage and tracked in a registry for clean disposal.
 */
import * as THREE from "three";

export interface StageTextures {
  floor: THREE.CanvasTexture;
  floorRough: THREE.CanvasTexture;
  wall: THREE.CanvasTexture;
  oak: THREE.CanvasTexture;
  heroLabel: THREE.CanvasTexture;
  vent: THREE.CanvasTexture;
  pegboard: THREE.CanvasTexture;
  screen: THREE.CanvasTexture;
  screenCtx: CanvasRenderingContext2D;
  screenCanvas: HTMLCanvasElement;
  dust: THREE.CanvasTexture;
  plotTape: THREE.CanvasTexture;
  paperNote: THREE.CanvasTexture;
  updateScreen: (opts: { name: string; tps: number; loss: number; era: number; heat: number }) => void;
  dispose: () => void;
}

/** Deterministic PRNG for procedural grain so textures match across runs. */
function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

export function createStageTextures(): StageTextures {
  const list: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    list.push(t);
    return t;
  };

  // Pale vinyl floor tile (#DCE3E6) with subtle bevel seam and micro speckle
  const [fCan, fCtx] = makeCanvas(256, 256);
  const fRng = mulberry(1103);
  fCtx.fillStyle = "#DCE3E6";
  fCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = fRng() * 256;
    const y = fRng() * 256;
    const s = 1 + fRng() * 2.5;
    fCtx.fillStyle = fRng() > 0.5 ? "rgba(255,255,255,0.28)" : "rgba(21,34,43,0.045)";
    fCtx.fillRect(x, y, s, s);
  }
  // Subtle square vinyl seam + corner highlight
  fCtx.strokeStyle = "rgba(21,34,43,0.16)";
  fCtx.lineWidth = 4;
  fCtx.strokeRect(2, 2, 252, 252);
  fCtx.strokeStyle = "rgba(255,255,255,0.45)";
  fCtx.lineWidth = 2;
  fCtx.strokeRect(5, 5, 246, 246);
  const floor = track(new THREE.CanvasTexture(fCan));
  floor.colorSpace = THREE.SRGBColorSpace;
  floor.wrapS = floor.wrapT = THREE.RepeatWrapping;
  floor.anisotropy = 4;

  const [frCan, frCtx] = makeCanvas(128, 128);
  frCtx.fillStyle = "#a8a8a8";
  frCtx.fillRect(0, 0, 128, 128);
  frCtx.strokeStyle = "#e0e0e0";
  frCtx.lineWidth = 4;
  frCtx.strokeRect(2, 2, 124, 124);
  const floorRough = track(new THREE.CanvasTexture(frCan));
  floorRough.wrapS = floorRough.wrapT = THREE.RepeatWrapping;

  // Matte plaster wall
  const [wCan, wCtx] = makeCanvas(256, 256);
  const wRng = mulberry(2207);
  wCtx.fillStyle = "#ECE9E0";
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = wRng() * 256;
    const y = wRng() * 256;
    wCtx.fillStyle = wRng() > 0.5 ? "rgba(255,255,255,0.18)" : "rgba(92,84,70,0.035)";
    wCtx.fillRect(x, y, 2 + wRng() * 3, 2);
  }
  const wall = track(new THREE.CanvasTexture(wCan));
  wall.colorSpace = THREE.SRGBColorSpace;
  wall.wrapS = wall.wrapT = THREE.RepeatWrapping;
  wall.repeat.set(3, 1.5);

  // Warm butcher-block oak workbench
  const [oCan, oCtx] = makeCanvas(512, 256);
  const oRng = mulberry(3301);
  const planks = 8;
  const ph = 256 / planks;
  for (let p = 0; p < planks; p++) {
    const base = 186 + Math.floor((oRng() - 0.5) * 20);
    oCtx.fillStyle = `rgb(${base + 22}, ${base - 14}, ${base - 52})`;
    oCtx.fillRect(0, p * ph, 512, ph);
    for (let g = 0; g < 18; g++) {
      oCtx.fillStyle = oRng() > 0.4 ? "rgba(110,74,40,0.09)" : "rgba(245,228,196,0.12)";
      oCtx.fillRect(0, p * ph + oRng() * ph, 512, 1 + oRng() * 2.5);
    }
    oCtx.fillStyle = "rgba(85,56,28,0.22)";
    oCtx.fillRect(0, p * ph, 512, 1.5);
  }
  const oak = track(new THREE.CanvasTexture(oCan));
  oak.colorSpace = THREE.SRGBColorSpace;
  oak.anisotropy = 4;

  // Hand-written masking tape label on the hero server
  const [lCan, lCtx] = makeCanvas(512, 160);
  lCtx.fillStyle = "#F5E9C8";
  lCtx.fillRect(0, 0, 512, 160);
  lCtx.strokeStyle = "rgba(120,104,76,0.35)";
  lCtx.lineWidth = 6;
  lCtx.strokeRect(3, 3, 506, 154);
  // Marker-pen handwriting feel
  lCtx.fillStyle = "#15222B";
  lCtx.font = '700 58px "Saira Variable", "Figtree Variable", sans-serif';
  lCtx.fillText("RIG 01", 28, 72);
  lCtx.fillStyle = "#2F7FD1";
  lCtx.fillRect(360, 26, 122, 42);
  lCtx.fillStyle = "#F5F2EA";
  lCtx.font = '700 24px "Saira Variable", sans-serif';
  lCtx.fillText("HERO", 386, 56);
  lCtx.fillStyle = "#3E4A52";
  lCtx.font = '600 26px "Figtree Variable", sans-serif';
  lCtx.fillText("First build · hand-wired", 28, 122);
  const heroLabel = track(new THREE.CanvasTexture(lCan));
  heroLabel.colorSpace = THREE.SRGBColorSpace;
  heroLabel.anisotropy = 4;

  // Recessed louvered vent grille
  const [vCan, vCtx] = makeCanvas(256, 256);
  vCtx.fillStyle = "#D8D2C5";
  vCtx.fillRect(0, 0, 256, 256);
  for (let y = 16; y < 240; y += 22) {
    vCtx.fillStyle = "#18232C";
    vCtx.fillRect(14, y, 228, 12);
    vCtx.fillStyle = "#F5F2EA";
    vCtx.fillRect(14, y + 12, 228, 3);
  }
  const vent = track(new THREE.CanvasTexture(vCan));
  vent.colorSpace = THREE.SRGBColorSpace;

  // Wall pegboard
  const [pCan, pCtx] = makeCanvas(256, 256);
  pCtx.fillStyle = "#E8E3D8";
  pCtx.fillRect(0, 0, 256, 256);
  pCtx.strokeStyle = "#9BA3A8";
  pCtx.lineWidth = 8;
  pCtx.strokeRect(4, 4, 248, 248);
  pCtx.fillStyle = "#4A5862";
  for (let y = 24; y < 240; y += 24) {
    for (let x = 24; x < 240; x += 24) {
      pCtx.beginPath();
      pCtx.arc(x, y, 3.2, 0, Math.PI * 2);
      pCtx.fill();
    }
  }
  const pegboard = track(new THREE.CanvasTexture(pCan));
  pegboard.colorSpace = THREE.SRGBColorSpace;

  // Model display terminal live canvas screen
  const [sCan, sCtx] = makeCanvas(512, 320);
  const screen = track(new THREE.CanvasTexture(sCan));
  screen.colorSpace = THREE.SRGBColorSpace;

  const updateScreen = ({ name, tps, loss, era, heat }: { name: string; tps: number; loss: number; era: number; heat: number }) => {
    sCtx.fillStyle = "#101B23";
    sCtx.fillRect(0, 0, 512, 320);
    // Subtle scan grid
    sCtx.strokeStyle = "rgba(47,127,209,0.16)";
    sCtx.lineWidth = 1;
    for (let x = 32; x < 512; x += 48) {
      sCtx.beginPath();
      sCtx.moveTo(x, 0);
      sCtx.lineTo(x, 320);
      sCtx.stroke();
    }
    for (let y = 32; y < 320; y += 48) {
      sCtx.beginPath();
      sCtx.moveTo(0, y);
      sCtx.lineTo(512, y);
      sCtx.stroke();
    }
    sCtx.fillStyle = "#2F7FD1";
    sCtx.fillRect(0, 0, 512, 42);
    sCtx.fillStyle = "#F5F2EA";
    sCtx.font = '700 22px "Saira Variable", sans-serif';
    sCtx.fillText(`${name}  ·  ERA ${era}`, 18, 29);

    sCtx.fillStyle = "#D8E7F5";
    sCtx.font = '700 54px "Saira Variable", sans-serif';
    sCtx.fillText(`${tps.toFixed(1)} tok/s`, 20, 114);

    sCtx.fillStyle = heat > 0.78 ? "#E4572E" : "#8CC4F4";
    sCtx.font = '600 22px "Figtree Variable", sans-serif';
    sCtx.fillText(`loss ${loss.toFixed(3)}   ·   thermals ${Math.round(heat * 100)}%`, 20, 152);

    // Loss curve
    sCtx.strokeStyle = "#2F7FD1";
    sCtx.lineWidth = 5;
    sCtx.beginPath();
    for (let i = 0; i <= 16; i++) {
      const x = 22 + (i / 16) * 468;
      const k = i / 16;
      const y = 186 + (1 - Math.exp(-k * 2.6)) * 96 + Math.sin(i * 1.4) * 3;
      if (i === 0) sCtx.moveTo(x, y);
      else sCtx.lineTo(x, y);
    }
    sCtx.stroke();

    // Terminal cursor bar
    sCtx.fillStyle = "#B8743A";
    sCtx.fillRect(22, 294, 468 * Math.min(1, 0.35 + heat * 0.65), 8);
    screen.needsUpdate = true;
  };
  updateScreen({ name: "Bench-1", tps: 12.4, loss: 2.18, era: 1, heat: 0.38 });

  // Soft dust mote sprite
  const [dCan, dCtx] = makeCanvas(64, 64);
  const grad = dCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(255,250,234,0.95)");
  grad.addColorStop(0.5, "rgba(255,244,214,0.45)");
  grad.addColorStop(1, "rgba(255,244,214,0)");
  dCtx.fillStyle = grad;
  dCtx.fillRect(0, 0, 64, 64);
  const dust = track(new THREE.CanvasTexture(dCan));

  // Floor plot corner-tape marking
  const [tCan, tCtx] = makeCanvas(256, 256);
  tCtx.clearRect(0, 0, 256, 256);
  tCtx.strokeStyle = "#2F7FD1";
  tCtx.lineWidth = 10;
  tCtx.setLineDash([28, 18]);
  tCtx.strokeRect(10, 10, 236, 236);
  tCtx.setLineDash([]);
  // Solid corner brackets
  tCtx.strokeStyle = "#B8743A";
  tCtx.lineWidth = 12;
  const c = 42;
  for (const [x, y, sx, sy] of [
    [10, 10, 1, 1],
    [246, 10, -1, 1],
    [10, 246, 1, -1],
    [246, 246, -1, -1],
  ]) {
    tCtx.beginPath();
    tCtx.moveTo(x, y + sy * c);
    tCtx.lineTo(x, y);
    tCtx.lineTo(x + sx * c, y);
    tCtx.stroke();
  }
  tCtx.fillStyle = "rgba(47,127,209,0.08)";
  tCtx.fillRect(16, 16, 224, 224);
  const plotTape = track(new THREE.CanvasTexture(tCan));
  plotTape.colorSpace = THREE.SRGBColorSpace;

  // Clipboard note pinned to wall
  const [nCan, nCtx] = makeCanvas(256, 320);
  nCtx.fillStyle = "#F5F2EA";
  nCtx.fillRect(0, 0, 256, 320);
  nCtx.strokeStyle = "#C9C3B4";
  nCtx.lineWidth = 4;
  nCtx.strokeRect(2, 2, 252, 316);
  nCtx.fillStyle = "#15222B";
  nCtx.font = '700 26px "Saira Variable", sans-serif';
  nCtx.fillText("CHECKLIST", 26, 48);
  nCtx.fillStyle = "#3E4A52";
  nCtx.font = '500 20px "Figtree Variable", sans-serif';
  nCtx.fillText("1. Seat CPU", 26, 98);
  nCtx.fillText("2. Paste die", 26, 134);
  nCtx.fillText("3. Latch PSU", 26, 170);
  nCtx.fillText("4. Mind heat", 26, 206);
  nCtx.strokeStyle = "#B8743A";
  nCtx.lineWidth = 4;
  nCtx.beginPath();
  nCtx.moveTo(26, 252);
  nCtx.lineTo(180, 248);
  nCtx.stroke();
  const paperNote = track(new THREE.CanvasTexture(nCan));
  paperNote.colorSpace = THREE.SRGBColorSpace;

  return {
    floor,
    floorRough,
    wall,
    oak,
    heroLabel,
    vent,
    pegboard,
    screen,
    screenCtx: sCtx,
    screenCanvas: sCan,
    dust,
    plotTape,
    paperNote,
    updateScreen,
    dispose: () => {
      for (const t of list) t.dispose();
    },
  };
}
