/**
 * Procedural canvas textures for Cold Aisle's daylight garage machine room.
 * Created once per stage and tracked in a registry for clean disposal.
 */
import * as THREE from "three";

export interface StageTextures {
  floor: THREE.CanvasTexture;
  floorRough: THREE.CanvasTexture;
  wall: THREE.CanvasTexture;
  ceiling: THREE.CanvasTexture;
  oak: THREE.CanvasTexture;
  heroLabel: THREE.CanvasTexture;
  vent: THREE.CanvasTexture;
  pegboard: THREE.CanvasTexture;
  pcb: THREE.CanvasTexture;
  garageDoor: THREE.CanvasTexture;
  breaker: THREE.CanvasTexture;
  boxLabel: THREE.CanvasTexture;
  screen: THREE.CanvasTexture;
  screenCtx: CanvasRenderingContext2D;
  screenCanvas: HTMLCanvasElement;
  dust: THREE.CanvasTexture;
  sunCross: THREE.CanvasTexture;
  paperNote: THREE.CanvasTexture;
  rackFace: THREE.CanvasTexture;
  keyboard: THREE.CanvasTexture;
  makePlotTape: (label: string, price: number) => THREE.CanvasTexture;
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
  fCtx.strokeStyle = "rgba(21,34,43,0.16)";
  fCtx.lineWidth = 4;
  fCtx.strokeRect(2, 2, 252, 252);
  fCtx.strokeStyle = "rgba(255,255,255,0.48)";
  fCtx.lineWidth = 2;
  fCtx.strokeRect(5, 5, 246, 246);
  const floor = track(new THREE.CanvasTexture(fCan));
  floor.colorSpace = THREE.SRGBColorSpace;
  floor.wrapS = floor.wrapT = THREE.RepeatWrapping;
  floor.anisotropy = 4;

  const [frCan, frCtx] = makeCanvas(128, 128);
  frCtx.fillStyle = "#b0b0b0";
  frCtx.fillRect(0, 0, 128, 128);
  frCtx.strokeStyle = "#e4e4e4";
  frCtx.lineWidth = 4;
  frCtx.strokeRect(2, 2, 124, 124);
  const floorRough = track(new THREE.CanvasTexture(frCan));
  floorRough.wrapS = floorRough.wrapT = THREE.RepeatWrapping;

  // Matte plaster wall with gentle daylight variation
  const [wCan, wCtx] = makeCanvas(256, 256);
  const wRng = mulberry(2207);
  wCtx.fillStyle = "#EDE9DF";
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 950; i++) {
    const x = wRng() * 256;
    const y = wRng() * 256;
    wCtx.fillStyle = wRng() > 0.5 ? "rgba(255,255,255,0.22)" : "rgba(92,84,70,0.038)";
    wCtx.fillRect(x, y, 2 + wRng() * 3, 2);
  }
  const wall = track(new THREE.CanvasTexture(wCan));
  wall.colorSpace = THREE.SRGBColorSpace;
  wall.wrapS = wall.wrapT = THREE.RepeatWrapping;
  wall.repeat.set(3, 1.5);

  // Matte garage ceiling panel grid
  const [cCan, cCtx] = makeCanvas(256, 256);
  cCtx.fillStyle = "#E9E6DE";
  cCtx.fillRect(0, 0, 256, 256);
  cCtx.strokeStyle = "rgba(21,34,43,0.12)";
  cCtx.lineWidth = 4;
  cCtx.strokeRect(2, 2, 252, 252);
  cCtx.strokeStyle = "rgba(255,255,255,0.5)";
  cCtx.lineWidth = 2;
  cCtx.strokeRect(6, 6, 244, 244);
  const ceiling = track(new THREE.CanvasTexture(cCan));
  ceiling.colorSpace = THREE.SRGBColorSpace;
  ceiling.wrapS = ceiling.wrapT = THREE.RepeatWrapping;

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

  // Hand-written masking tape label on RIG 01 (readable at 0.5 m)
  const [lCan, lCtx] = makeCanvas(512, 160);
  lCtx.fillStyle = "#F5E9C8";
  lCtx.fillRect(0, 0, 512, 160);
  lCtx.strokeStyle = "rgba(120,104,76,0.38)";
  lCtx.lineWidth = 6;
  lCtx.strokeRect(3, 3, 506, 154);
  lCtx.fillStyle = "#15222B";
  lCtx.font = '700 62px "Saira Variable", "Figtree Variable", sans-serif';
  lCtx.fillText("RIG 01", 26, 74);
  lCtx.fillStyle = "#B8743A";
  lCtx.fillRect(352, 24, 134, 44);
  lCtx.fillStyle = "#F5F2EA";
  lCtx.font = '700 24px "Saira Variable", sans-serif';
  lCtx.fillText("FIRST", 384, 55);
  lCtx.fillStyle = "#3E4A52";
  lCtx.font = '600 26px "Figtree Variable", sans-serif';
  lCtx.fillText("Hand-built · spare room", 26, 124);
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
  pCtx.strokeStyle = "#8C969C";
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

  // Matte slate-green PCB texture for open bench motherboard
  const [pcbCan, pcbCtx] = makeCanvas(512, 512);
  pcbCtx.fillStyle = "#224237";
  pcbCtx.fillRect(0, 0, 512, 512);
  pcbCtx.strokeStyle = "rgba(116,184,148,0.28)";
  pcbCtx.lineWidth = 2;
  for (let i = 24; i < 490; i += 28) {
    pcbCtx.beginPath();
    pcbCtx.moveTo(i, 20);
    pcbCtx.lineTo(i, 220);
    pcbCtx.lineTo(i + 18, 238);
    pcbCtx.lineTo(i + 18, 492);
    pcbCtx.stroke();
  }
  // Copper solder pads
  pcbCtx.fillStyle = "#C78A52";
  for (let y = 32; y < 480; y += 64) {
    for (let x = 32; x < 480; x += 64) {
      pcbCtx.beginPath();
      pcbCtx.arc(x, y, 4.5, 0, Math.PI * 2);
      pcbCtx.fill();
    }
  }
  // Silkscreen markings
  pcbCtx.fillStyle = "#E8E6DC";
  pcbCtx.font = '700 20px "Saira Variable", sans-serif';
  pcbCtx.fillText("NORTHBRIDGE B1", 28, 480);
  pcbCtx.fillText("DIMM 1-2", 342, 46);
  pcbCtx.fillText("PCIE x16", 62, 336);
  pcbCtx.fillText("24-PIN ATX", 358, 286);
  const pcb = track(new THREE.CanvasTexture(pcbCan));
  pcb.colorSpace = THREE.SRGBColorSpace;
  pcb.anisotropy = 4;

  // Overhead ribbed steel garage door
  const [gdCan, gdCtx] = makeCanvas(512, 512);
  gdCtx.fillStyle = "#E2E0D8";
  gdCtx.fillRect(0, 0, 512, 512);
  const segH = 128;
  for (let y = 0; y < 512; y += segH) {
    gdCtx.fillStyle = "#D4D1C7";
    gdCtx.fillRect(0, y, 512, 8);
    gdCtx.fillStyle = "#F3F1EA";
    gdCtx.fillRect(0, y + 8, 512, 4);
    gdCtx.strokeStyle = "rgba(21,34,43,0.14)";
    gdCtx.lineWidth = 4;
    gdCtx.strokeRect(24, y + 24, 212, segH - 44);
    gdCtx.strokeRect(276, y + 24, 212, segH - 44);
  }
  const garageDoor = track(new THREE.CanvasTexture(gdCan));
  garageDoor.colorSpace = THREE.SRGBColorSpace;

  // Breaker panel face with clear circuit labels
  const [brCan, brCtx] = makeCanvas(256, 384);
  brCtx.fillStyle = "#3E4C56";
  brCtx.fillRect(0, 0, 256, 384);
  brCtx.strokeStyle = "#1E2830";
  brCtx.lineWidth = 8;
  brCtx.strokeRect(4, 4, 248, 376);
  brCtx.fillStyle = "#F5F2EA";
  brCtx.fillRect(28, 22, 200, 44);
  brCtx.fillStyle = "#15222B";
  brCtx.font = '700 26px "Saira Variable", sans-serif';
  brCtx.fillText("POWER 120V", 48, 53);
  const labels = ["MAIN", "BENCH", "DESK", "PLOT 1", "COOLING", "SPARE"];
  for (let i = 0; i < labels.length; i++) {
    const y = 94 + i * 44;
    brCtx.fillStyle = "#15222B";
    brCtx.fillRect(36, y, 64, 28);
    brCtx.fillStyle = i < 4 ? "#B8743A" : "#7A8994";
    brCtx.fillRect(i < 4 ? 68 : 40, y + 4, 28, 20);
    brCtx.fillStyle = "#F5F2EA";
    brCtx.font = '600 20px "Saira Variable", sans-serif';
    brCtx.fillText(labels[i], 114, y + 21);
  }
  const breaker = track(new THREE.CanvasTexture(brCan));
  breaker.colorSpace = THREE.SRGBColorSpace;

  // Printed cardboard part box label
  const [bxCan, bxCtx] = makeCanvas(256, 256);
  bxCtx.fillStyle = "#C9A67D";
  bxCtx.fillRect(0, 0, 256, 256);
  bxCtx.fillStyle = "#B39067";
  bxCtx.fillRect(0, 118, 256, 20);
  bxCtx.fillStyle = "#F5F2EA";
  bxCtx.fillRect(26, 44, 150, 56);
  bxCtx.strokeStyle = "#15222B";
  bxCtx.lineWidth = 3;
  bxCtx.strokeRect(26, 44, 150, 56);
  bxCtx.fillStyle = "#15222B";
  bxCtx.font = '700 28px "Saira Variable", sans-serif';
  bxCtx.fillText("PARTS", 44, 82);
  bxCtx.fillStyle = "#3E2F20";
  bxCtx.font = '600 18px "Figtree Variable", sans-serif';
  bxCtx.fillText("CPU · RAM · PSU", 28, 178);
  const boxLabel = track(new THREE.CanvasTexture(bxCan));
  boxLabel.colorSpace = THREE.SRGBColorSpace;

  // Model display terminal live canvas screen
  const [sCan, sCtx] = makeCanvas(512, 320);
  const screen = track(new THREE.CanvasTexture(sCan));
  screen.colorSpace = THREE.SRGBColorSpace;

  const updateScreen = ({ name, tps, loss, era, heat }: { name: string; tps: number; loss: number; era: number; heat: number }) => {
    sCtx.fillStyle = "#101B23";
    sCtx.fillRect(0, 0, 512, 320);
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

  // Crisp sunlit window cross decal thrown across the floor
  const [scCan, scCtx] = makeCanvas(512, 256);
  scCtx.clearRect(0, 0, 512, 256);
  const sunGrad = scCtx.createLinearGradient(0, 0, 0, 256);
  sunGrad.addColorStop(0, "rgba(255, 244, 204, 0.72)");
  sunGrad.addColorStop(1, "rgba(255, 240, 196, 0.20)");
  scCtx.fillStyle = sunGrad;
  scCtx.fillRect(24, 16, 216, 102);
  scCtx.fillRect(272, 16, 216, 102);
  scCtx.fillRect(24, 138, 216, 102);
  scCtx.fillRect(272, 138, 216, 102);
  const sunCross = track(new THREE.CanvasTexture(scCan));
  sunCross.colorSpace = THREE.SRGBColorSpace;

  // Server rack front louver + rail texture for instanced bulk hardware
  const [rfCan, rfCtx] = makeCanvas(256, 512);
  rfCtx.fillStyle = "#1E2B34";
  rfCtx.fillRect(0, 0, 256, 512);
  rfCtx.strokeStyle = "#526370";
  rfCtx.lineWidth = 10;
  rfCtx.strokeRect(6, 6, 244, 500);
  // Perforated horizontal rack-unit bays
  for (let u = 0; u < 12; u++) {
    const y = 24 + u * 39;
    rfCtx.fillStyle = "#2A3A46";
    rfCtx.fillRect(22, y, 212, 31);
    rfCtx.fillStyle = "#101A21";
    rfCtx.fillRect(32, y + 6, 166, 19);
    for (let x = 38; x < 194; x += 12) {
      rfCtx.fillStyle = "#3A4E5C";
      rfCtx.fillRect(x, y + 10, 6, 11);
    }
    // Small cold blue activity pip & copper latch
    rfCtx.fillStyle = u % 3 === 0 ? "#2F7FD1" : "#5B6F7E";
    rfCtx.fillRect(208, y + 10, 10, 10);
    rfCtx.fillStyle = "#B8743A";
    rfCtx.fillRect(222, y + 6, 6, 19);
  }
  const rackFace = track(new THREE.CanvasTexture(rfCan));
  rackFace.colorSpace = THREE.SRGBColorSpace;
  rackFace.anisotropy = 4;

  // Classic tactile mechanical keyboard top texture
  const [kbCan, kbCtx] = makeCanvas(512, 192);
  kbCtx.fillStyle = "#D5CFC0";
  kbCtx.fillRect(0, 0, 512, 192);
  kbCtx.strokeStyle = "#A39C8C";
  kbCtx.lineWidth = 6;
  kbCtx.strokeRect(4, 4, 504, 184);
  for (let row = 0; row < 5; row++) {
    const y = 18 + row * 32;
    const cols = row === 4 ? 7 : 14;
    for (let col = 0; col < cols; col++) {
      let x = 18 + col * 34;
      let w = 28;
      if (row === 4) {
        if (col === 3) {
          x = 120;
          w = 188;
        } else if (col > 3) {
          x = 316 + (col - 4) * 58;
          w = 50;
        } else {
          x = 18 + col * 32;
          w = 26;
        }
      }
      kbCtx.fillStyle = row === 0 && col === 0 ? "#B8743A" : col === cols - 1 && row === 2 ? "#B8C2C7" : "#F1ECE0";
      kbCtx.fillRect(x, y, w, 25);
      kbCtx.strokeStyle = "rgba(21,34,43,0.22)";
      kbCtx.lineWidth = 2;
      kbCtx.strokeRect(x, y, w, 25);
    }
  }
  const keyboard = track(new THREE.CanvasTexture(kbCan));
  keyboard.colorSpace = THREE.SRGBColorSpace;

  // Copper and paper-white floor plot hazard tape (never cold blue or hot orange!)
  const makePlotTape = (label: string, price: number): THREE.CanvasTexture => {
    const [tCan, tCtx] = makeCanvas(512, 512);
    tCtx.clearRect(0, 0, 512, 512);

    // Subtle paper fill inside the plot border
    tCtx.fillStyle = "rgba(245, 242, 234, 0.24)";
    tCtx.fillRect(18, 18, 476, 476);

    // Copper and paper-white striped border tape
    const stripeW = 28;
    tCtx.save();
    tCtx.beginPath();
    tCtx.rect(0, 0, 512, 512);
    tCtx.rect(24, 24, 464, 464);
    tCtx.clip("evenodd");
    tCtx.fillStyle = "#F5F2EA";
    tCtx.fillRect(0, 0, 512, 512);
    tCtx.fillStyle = "#B8743A";
    for (let i = -512; i < 1024; i += stripeW * 2) {
      tCtx.beginPath();
      tCtx.moveTo(i, 0);
      tCtx.lineTo(i + stripeW, 0);
      tCtx.lineTo(i + stripeW + 512, 512);
      tCtx.lineTo(i + 512, 512);
      tCtx.closePath();
      tCtx.fill();
    }
    tCtx.restore();

    // Solid copper corner brackets
    tCtx.strokeStyle = "#8C5425";
    tCtx.lineWidth = 8;
    const c = 54;
    for (const [x, y, sx, sy] of [
      [14, 14, 1, 1],
      [498, 14, -1, 1],
      [14, 498, 1, -1],
      [498, 498, -1, -1],
    ]) {
      tCtx.beginPath();
      tCtx.moveTo(x, y + sy * c);
      tCtx.lineTo(x, y);
      tCtx.lineTo(x + sx * c, y);
      tCtx.stroke();
    }

    // Printed enamel placard in center
    tCtx.fillStyle = "rgba(245, 242, 234, 0.92)";
    tCtx.fillRect(96, 186, 320, 140);
    tCtx.strokeStyle = "#B8743A";
    tCtx.lineWidth = 6;
    tCtx.strokeRect(96, 186, 320, 140);
    tCtx.fillStyle = "#15222B";
    tCtx.textAlign = "center";
    tCtx.font = '700 44px "Saira Variable", sans-serif';
    tCtx.fillText(label, 256, 246);
    tCtx.fillStyle = "#8C5425";
    tCtx.font = '700 38px "Saira Variable", sans-serif';
    tCtx.fillText(`$${Number.isInteger(price) ? price : price.toFixed(2)}`, 256, 298);

    const tex = track(new THREE.CanvasTexture(tCan));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  };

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
  nCtx.fillText("3. Plug PSU", 26, 170);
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
    ceiling,
    oak,
    heroLabel,
    vent,
    pegboard,
    pcb,
    garageDoor,
    breaker,
    boxLabel,
    screen,
    screenCtx: sCtx,
    screenCanvas: sCan,
    dust,
    sunCross,
    paperNote,
    rackFace,
    keyboard,
    makePlotTape,
    updateScreen,
    dispose: () => {
      for (const t of list) t.dispose();
    },
  };
}
