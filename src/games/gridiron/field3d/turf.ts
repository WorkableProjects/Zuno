/** The field: grass with mowing bands, yard lines, hash marks and numbers, drawn once onto a texture. */
import * as THREE from "three";
import { YARD } from "../sim/physics/units";

const LENGTH = 120;
const WIDTH = 160 / 3;
const HASH = 23.58;

export function makeTurf(): THREE.Mesh {
  const px = 34;
  const c = document.createElement("canvas");
  c.width = LENGTH * px;
  c.height = Math.round(WIDTH * px);
  const g = c.getContext("2d")!;
  g.fillStyle = "#2F6B3A";
  g.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < 24; y += 2) {
    g.fillStyle = "rgba(255,255,255,0.045)";
    g.fillRect(y * 5 * px, 0, 5 * px, c.height);
  }
  // Blades: short strokes in slightly lighter and darker greens.
  let a = 7;
  const r = () => ((a = (Math.imul(a, 1103515245) + 12345) >>> 0) >>> 8) / 16777216;
  for (let i = 0; i < 90000; i++) {
    g.fillStyle = r() < 0.5 ? "rgba(10,30,12,0.13)" : "rgba(190,220,150,0.09)";
    g.fillRect(r() * c.width, r() * c.height, 1.5, 3 + r() * 5);
  }
  g.fillStyle = "#EDEFE9";
  const line = (x: number, y: number, w: number, h: number) => g.fillRect(x * px, y * px, w * px, h * px);
  for (let x = 10; x <= 110; x += 5) line(x - 0.055, 0, x === 10 || x === 110 ? 0.22 : 0.11, WIDTH);
  for (let x = 11; x < 110; x++) for (const y of [0.4, HASH - 0.67, WIDTH - HASH, WIDTH - 1.07]) line(x - 0.055, y, 0.11, 0.67);
  line(0, 0, LENGTH, 0.3);
  line(0, WIDTH - 0.3, LENGTH, 0.3);
  g.font = `700 ${2 * px}px "Arial Narrow", Arial, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let x = 20; x <= 100; x += 10) {
    const n = String(x <= 60 ? x - 10 : 110 - x);
    for (const [y, turned] of [[WIDTH - 8, 0], [8, 1]]) {
      g.save();
      g.translate(x * px, y * px);
      if (turned) g.rotate(Math.PI);
      g.fillText(n[0], -0.95 * px, 0);
      g.fillText(n[1], 0.95 * px, 0);
      g.restore();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(LENGTH * YARD, WIDTH * YARD), new THREE.MeshStandardMaterial({ map: t, roughness: 1 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set((LENGTH / 2) * YARD, 0, (WIDTH / 2) * YARD);
  mesh.receiveShadow = true;
  return mesh;
}
