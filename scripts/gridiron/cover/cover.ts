/** The 3D emblem of Gridiron GM for the library, in the blue of its own front page. Drawn once by `scripts/gridiron/cover.mjs` and kept as a picture. */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { loadModels } from "../../../src/games/gridiron/field3d/film";
import letters from "./letters.json";

const W = 900, H = 1024, r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
r.setPixelRatio(2); r.setSize(W, H); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 0.95; document.body.append(r.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 60); scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.55;
const key = new THREE.DirectionalLight("#ffffff", 3.2); key.position.set(-3.5, 6.5, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; Object.assign(key.shadow.camera, { left: -4, right: 4, top: 5, bottom: -3 }); const rim = new THREE.DirectionalLight("#3f6bff", 4); rim.position.set(5, 3, -4); scene.add(key, rim, new THREE.HemisphereLight("#dfe7ff", "#0a1a8c", 0.7));
const mat = (color: string, rough = 0.32, metal = 0.1) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: metal, clearcoat: 0.6, clearcoatRoughness: 0.2 });
const white = mat("#F6F8FF"), blue = mat("#1236EE", 0.34), deep = mat("#0B1470", 0.4), ink = mat("#0B0E1A", 0.4);
const put = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x: number, y: number, z: number, to: THREE.Object3D = scene) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
const solid = (shapes: THREE.Shape[], depth: number, bevel: number) => new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 20 });
const glyph = (d: string, s: number) => { const p = new SVGLoader().parse(`<svg><path d="${d}"/></svg>`).paths[0], shapes = SVGLoader.createShapes(p); const g = (depth: number, bevel: number) => solid(shapes, depth / s, bevel / s).scale(s, s, s); return g; };
/** Letters on a line, white in front and deep blue behind it. */
const word = (t: string, size: number, x0: number, y: number, z: number, depth: number, to: THREE.Object3D = scene) => { let x = x0; const s = size / 700; for (const c of t) { const [d, adv] = (letters as unknown as Record<string, [string, number]>)[c], g = glyph(d, s); put(g(depth, size * 0.022), [white, blue], x, y, z, to); put(g(depth * 0.7, size * 0.05), deep, x, y, z - depth * 0.8, to); x += adv * s + size * 0.035; } return x; };
const wide = (t: string, size: number) => [...t].reduce((n, c) => n + (letters as unknown as Record<string, [string, number]>)[c][1] * (size / 700) + size * 0.035, 0) - size * 0.035;
// The ground: a slab of blue turf with its lines.
const slab = new THREE.Group(); scene.add(slab); put(new THREE.BoxGeometry(4.1, 0.34, 2), deep, 0, -0.17, 0, slab); put(new THREE.BoxGeometry(4, 0.06, 1.92), new THREE.MeshStandardMaterial({ color: "#1430D8", roughness: 0.78 }), 0, 0.02, 0, slab); for (let i = 0; i < 5; i++) put(new THREE.BoxGeometry(0.035, 0.012, 1.86), white, -1.6 + i * 0.8, 0.055, 0, slab); for (let i = 0; i < 21; i++) for (const z of [-0.5, 0.62]) put(new THREE.BoxGeometry(0.02, 0.01, 0.09), white, -1.9 + i * 0.19, 0.055, z, slab);
// The crest behind the letters.
const c = new THREE.Shape(); c.moveTo(0, 1.55); c.bezierCurveTo(0.45, 1.2, 0.95, 1.1, 1.42, 1.22); c.lineTo(1.42, -0.55); c.bezierCurveTo(1.42, -1.2, 0.7, -1.6, 0, -1.95); c.bezierCurveTo(-0.7, -1.6, -1.42, -1.2, -1.42, -0.55); c.lineTo(-1.42, 1.22); c.bezierCurveTo(-0.95, 1.1, -0.45, 1.2, 0, 1.55);
const crest = new THREE.Group(); crest.position.set(0, 2.08, -0.42); scene.add(crest); put(solid([c], 0.26, 0.06), white, 0, 0, -0.2, crest); const inner = solid([c], 0.12, 0.03); inner.scale(0.88, 0.88, 1); put(inner, blue, 0, -0.02, 0.05, crest); put(new THREE.BoxGeometry(2.5, 0.1, 0.12), white, 0, 0.36, 0.2, crest);
const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 + Math.PI / 2, q = i % 2 ? 0.15 : 0.36; st[i ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q); } put(solid([st], 0.08, 0.02), white, 0, 0.88, 0.16, crest);
const gm = 1.86, w = wide("GM", gm); word("GM", gm, -w / 2, 0.42, 0.24, 0.34);
const gr = 0.46, gw = wide("GRIDIRON", gr); put(new THREE.BoxGeometry(gw + 0.24, 0.42, 0.14), ink, 0, 0.27, 0.84); word("GRIDIRON", gr * 0.86, -wide("GRIDIRON", gr * 0.86) / 2, 0.13, 0.9, 0.09);
loadModels().then(([, ball]) => {
  const b = ball.clone(); const box = new THREE.Box3().setFromObject(b), size = box.getSize(new THREE.Vector3()), k = 1.36 / Math.max(size.x, size.y, size.z); const hold = new THREE.Group(); hold.add(b); b.scale.multiplyScalar(k); b.traverse((x) => { x.castShadow = x.receiveShadow = true; }); hold.position.set(1.28, 3.22, 0.25); hold.rotation.set(0.35, 0.5, 0.75); scene.add(hold);
  scene.rotation.y = -0.34; cam.position.set(0, 3.05, 12.6); cam.lookAt(0, 1.72, 0); r.render(scene, cam); r.render(scene, cam); document.title = "done";
});
