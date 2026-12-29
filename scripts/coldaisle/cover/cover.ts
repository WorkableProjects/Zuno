/** The 3D logo of Cold Aisle for the library: its initials on a floor tile, a rack behind them and a fan. Drawn once by `scripts/coldaisle/cover.mjs`. */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const W = 900, H = 1024, r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
r.setPixelRatio(2); r.setSize(W, H); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 0.95; document.body.append(r.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 60);
scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.6;
const key = new THREE.DirectionalLight("#ffffff", 3); key.position.set(-3.5, 6.5, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6;
Object.assign(key.shadow.camera, { left: -4, right: 4, top: 5, bottom: -3 });
const rim = new THREE.DirectionalLight("#5fb0ff", 3); rim.position.set(5, 3, -4);
scene.add(key, rim, new THREE.HemisphereLight("#eef5ff", "#33424d", 0.5));

const mat = (color: string, roughness = 0.32, metalness = 0.1) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness, clearcoat: 0.6, clearcoatRoughness: 0.2 });
const lit = (color: string, n = 1.4) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: n, roughness: 0.4 });
const paper = mat("#F5F2EA"), cold = mat("#2F7FD1", 0.3), deep = mat("#1A4E88", 0.4), stone = mat("#C5CDD0", 0.4), ink = mat("#15222B", 0.42), steel = mat("#33444F", 0.35, 0.5), copper = mat("#C07A3C", 0.28, 0.75);
const put = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x: number, y: number, z: number, to: THREE.Object3D = scene) => {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o;
};
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
/** An outline whose corners are rounded by the third number of each point. */
const outline = (pts: number[][], path: THREE.Path) => {
  pts.forEach(([x, y, q = 0], i) => {
    const [ax, ay] = pts[(i + pts.length - 1) % pts.length], [bx, by] = pts[(i + 1) % pts.length], la = Math.hypot(ax - x, ay - y), lb = Math.hypot(bx - x, by - y);
    const sx = x + ((ax - x) / la) * q, sy = y + ((ay - y) / la) * q;
    if (i) path.lineTo(sx, sy); else path.moveTo(sx, sy);
    if (q) path.quadraticCurveTo(x, y, x + ((bx - x) / lb) * q, y + ((by - y) / lb) * q);
  });
  path.closePath(); return path;
};
const C = outline([[1.5, 1.3, 0.04], [1.5, 2, 0.46], [0, 2, 0.46], [0, 0, 0.46], [1.5, 0, 0.46], [1.5, 0.7, 0.04], [0.98, 0.7, 0.04], [0.98, 0.46, 0.1], [0.52, 0.46, 0.12], [0.52, 1.54, 0.12], [0.98, 1.54, 0.1], [0.98, 1.3, 0.04]], new THREE.Shape()) as THREE.Shape;
const A = outline([[0, 0, 0.04], [0.52, 0, 0.04], [0.61, 0.38], [1.13, 0.38], [1.22, 0, 0.04], [1.74, 0, 0.04], [1.2, 2, 0.16], [0.54, 2, 0.16]], new THREE.Shape()) as THREE.Shape;
A.holes.push(outline([[0.71, 0.8, 0.03], [0.87, 1.5, 0.03], [1.03, 0.8, 0.03]], new THREE.Path()));
const solid = (s: THREE.Shape, depth: number, bevel: number) => new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 20 });

// The floor: one raised tile with its holes, in a dark frame.
put(box(4.2, 0.32, 2.1), ink, 0, -0.16, 0); put(box(4.02, 0.08, 1.92), stone, 0, 0.02, 0);
const holes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 14), ink, 26 * 3), m = new THREE.Matrix4();
for (let i = 0; i < 26; i++) for (let k = 0; k < 3; k++) holes.setMatrixAt(i * 3 + k, m.makeTranslation(-1.87 + i * 0.15, 0.062, 0.62 + k * 0.13));
scene.add(holes);

// The rack behind the letters.
const rack = new THREE.Group(); rack.position.set(-0.05, 0.06, -0.52); scene.add(rack);
put(box(2.5, 4.05, 0.78), ink, 0, 2.02, 0, rack);
for (const x of [-1.17, 1.17]) put(box(0.12, 3.9, 0.08), steel, x, 2.02, 0.41, rack);
put(box(2.5, 0.12, 0.86), copper, 0, 4.07, 0.02, rack);
for (let u = 0; u < 9; u++) {
  const y = 0.32 + u * 0.42; put(box(2.14, 0.36, 0.1), steel, 0, y, 0.4, rack);
  for (let i = 0; i < 9; i++) put(box(0.1, 0.2, 0.03), ink, -0.9 + i * 0.145, y, 0.46, rack);
  put(box(0.34, 0.07, 0.03), lit("#4FB4FF"), 0.68, y + 0.05, 0.46, rack);
  put(box(0.08, 0.07, 0.03), u % 4 === 2 ? lit("#FF9A3D") : lit("#4FB4FF"), 0.95, y + 0.05, 0.46, rack);
}

// The initials.
const letter = (s: THREE.Shape, x: number, face: THREE.Material, side: THREE.Material) => { const g = solid(s, 0.42, 0.04); g.scale(1.06, 1.06, 1); put(g, [face, side], x, 0.11, 0.1); };
letter(C, -1.78, paper, stone); letter(A, -0.05, cold, deep);

// A fan at the corner, half in front of the A.
const fan = new THREE.Group(); fan.position.set(1.62, 0.56, 0.86); fan.rotation.y = 0.12; scene.add(fan);
const ring = new THREE.Shape().absarc(0, 0, 0.5, 0, Math.PI * 2, false); ring.holes.push(new THREE.Path().absarc(0, 0, 0.41, 0, Math.PI * 2, true)); put(solid(ring, 0.16, 0.025), copper, 0, 0, -0.08, fan);
const blade = outline([[0.06, -0.05], [0.36, -0.13, 0.05], [0.38, 0.1, 0.08], [0.06, 0.06]], new THREE.Shape()) as THREE.Shape;
for (let i = 0; i < 7; i++) { const hold = new THREE.Group(); hold.rotation.z = (i / 7) * Math.PI * 2; fan.add(hold); put(solid(blade, 0.03, 0.008), paper, 0, 0, 0, hold).rotation.x = 0.35; }
put(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 28).rotateX(Math.PI / 2), ink, 0, 0, 0.04, fan);

scene.rotation.y = -0.3; cam.position.set(0.05, 3.1, 13.3); cam.lookAt(0.05, 1.82, 0);
r.render(scene, cam); r.render(scene, cam); document.title = "done";
