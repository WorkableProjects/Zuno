/** Television marks on the grass at players' feet: a ring for the one to watch, a lettered badge for each eligible receiver. */
import * as THREE from "three";
import { canvas, fitText } from "./paint";

export interface Mark {
  /** Player index in the play log. */
  index: number;
  kind: "star" | "receiver" | "you" | "cross" | "circle" | "square" | "triangle" | "r1";
  /** One or two characters: the button or letter for this receiver. */
  label?: string;
  color?: string;
}
/** Where a player is right now, in metres. */
export type Where = (index: number) => { x: number; z: number } | null;

/** The four marks on a PlayStation controller, about the middle of a 64 pixel square. */
const SHAPES: Partial<Record<Mark["kind"], string>> = { cross: "M-14-14L14 14M14-14L-14 14", circle: "M0-16A16 16 0 1 0 .1-16Z", square: "M-14-14H14V14H-14Z", triangle: "M0-17L17 13H-17Z" };
const TINT: Partial<Record<Mark["kind"], string>> = { star: "#FAD63C", you: "#FFFFFF", cross: "#3E8BF0", circle: "#EE4259", square: "#DB56D2", triangle: "#17B79F" };
const MAX = 12;
const FADE = 0.7;
const VERT = /* glsl */ `
attribute vec4 at; // x, z, half size, kind
attribute vec4 tint; // colour, cell
varying vec2 vQ;
varying vec4 vTint;
varying float vKind;
uniform float uDir;
void main() {
  vQ = position.xy;
  vTint = tint;
  vKind = at.w;
  vec3 p = vec3(at.x + position.y * at.z * uDir, .025, at.y + position.x * at.z * uDir);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
const FRAG = /* glsl */ `
uniform sampler2D uText;
uniform float uFade, uTime;
varying vec2 vQ;
varying vec4 vTint;
varying float vKind;
float cover(float d, float w) { return clamp(.5 - d / w, 0., 1.); }
void main() {
  float r = length(vQ), w = max(fwidth(r), .004);
  vec3 c = vTint.rgb;
  float a;
  if (vKind < .5) {
    // Ring with four gaps that turns slowly, and a soft pool of light inside.
    float t = abs(fract((atan(vQ.y, vQ.x) + uTime * .5) / 1.5707963) - .5);
    float ring = cover(abs(r - .84) - .075, w) * smoothstep(.0, .03, .44 - t);
    float thin = cover(abs(r - .66) - .018, w);
    a = max(ring, thin * .8) + .16 * smoothstep(.85, .2, r);
  } else {
    float disc = cover(r - .8, w), rim = cover(abs(r - .87) - .06, w);
    vec2 uv = vec2((vTint.w + .5 + vQ.x * .36) / ${MAX}., .5 + vQ.y * .36);
    float t = texture2D(uText, uv).a * disc;
    c = mix(mix(vec3(.004, .006, .005), c, rim), vec3(.9), t);
    a = max(max(disc * .82, rim), t);
  }
  gl_FragColor = vec4(c, a * uFade);
  #include <colorspace_fragment>
}`;

export class Marks {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private list: Mark[] = [];
  private where: Where = () => null;
  private left = 0;
  private going = false;
  private at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private tint = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private art: [HTMLCanvasElement, CanvasRenderingContext2D] = canvas(MAX * 64, 64);
  private text: THREE.CanvasTexture;

  constructor() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute("at", this.at);
    g.setAttribute("tint", this.tint);
    this.at.setUsage(THREE.DynamicDrawUsage);
    this.text = new THREE.CanvasTexture(this.art[0]);
    this.text.anisotropy = 8;
    const m = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      uniforms: { uText: { value: this.text }, uFade: { value: 0 }, uTime: { value: 0 }, uDir: { value: 1 } },
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.name = "marks";
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** Shows marks that follow `where`. An empty list hides them at once. */
  set(list: Mark[], where?: Where) {
    this.list = list.slice(0, MAX);
    if (where) this.where = where;
    this.left = FADE;
    this.going = false;
    const [c, g] = this.art;
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = "#FFFFFF";
    const k = new THREE.Color();
    this.list.forEach((m, i) => {
      const shape = SHAPES[m.kind];
      if (shape) {
        g.save();
        g.translate(i * 64 + 32, 32);
        g.lineWidth = 7;
        g.lineJoin = g.lineCap = "round";
        g.strokeStyle = "#FFFFFF";
        g.stroke(new Path2D(shape));
        g.restore();
      } else if (m.label) fitText(g, m.label.slice(0, 2), i * 64 + 32, 32, 40, 34, "tall");
      k.set(m.color ?? TINT[m.kind] ?? "#F2F3EF");
      this.tint.setXYZW(i, k.r, k.g, k.b, i);
    });
    this.text.needsUpdate = true;
    this.tint.needsUpdate = true;
    this.mesh.geometry.instanceCount = this.list.length;
    this.mesh.visible = this.list.length > 0;
  }
  /** Call at the snap: they fade over the next moments. */
  fade() {
    this.going = true;
  }
  update(dt: number, dir: 1 | -1) {
    if (!this.mesh.visible) return;
    if (this.going) this.left = Math.max(0, this.left - dt);
    this.mesh.visible = this.left > 0;
    const u = this.mesh.material.uniforms;
    u.uFade.value = this.left / FADE;
    u.uTime.value = (u.uTime.value + dt) % 1000;
    u.uDir.value = dir;
    this.list.forEach((m, i) => {
      const p = this.where(m.index);
      const star = m.kind === "star" || m.kind === "you", button = !!SHAPES[m.kind] || m.kind === "r1";
      // Badges sit just behind the heels, on the camera's side, so the player never hides his own letter.
      if (p) this.at.setXYZW(i, p.x - (star ? 0 : dir * 1.05), p.z, star ? 0.98 : button ? 0.74 : 0.52, star ? 0 : 1);
      else this.at.setXYZW(i, 0, 0, 0, 0);
    });
    this.at.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.text.dispose();
  }
}
