/**
 * The last step of the picture, the way a broadcast truck finishes one: bright things glow, the colours are graded for the hour
 * and the weather, and the corners fall off a little. The scene is drawn into a buffer with more than eight bits first, so
 * floodlights and white jerseys keep their detail. Slow devices skip all of it.
 */
import * as THREE from "three";

export interface Grade { /** 0 none to 1. */ glow: number; /** Pulls shadows and highlights apart. */ contrast: number; /** More colour where there is little. */ vibrance: number; /** Colour the dark and the bright parts lean toward. */ low: THREE.Color; high: THREE.Color; corners: number }

const VERT = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
const BRIGHT = /* glsl */ `
varying vec2 vUv; uniform sampler2D uFrom; uniform vec2 uStep; uniform float uExposure;
void main() {
  vec3 c = vec3(0.);
  for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1. : 1., mod(float(i), 2.) < .5 ? -1. : 1.); c += min(texture2D(uFrom, vUv + o * uStep).rgb, vec3(12.)); }
  c *= .25 * uExposure;
  float l = max(c.r, max(c.g, c.b));
  // Only what is really bright: lamps, wet highlights, sun on a helmet.
  gl_FragColor = vec4(c * smoothstep(.95, 2.2, l), 1.);
}`;
const BLUR = /* glsl */ `
varying vec2 vUv; uniform sampler2D uFrom; uniform vec2 uStep;
void main() {
  vec3 c = texture2D(uFrom, vUv).rgb * .227;
  c += (texture2D(uFrom, vUv + uStep * 1.385).rgb + texture2D(uFrom, vUv - uStep * 1.385).rgb) * .316;
  c += (texture2D(uFrom, vUv + uStep * 3.231).rgb + texture2D(uFrom, vUv - uStep * 3.231).rgb) * .0703;
  gl_FragColor = vec4(c, 1.);
}`;
const LAST = /* glsl */ `
varying vec2 vUv; uniform sampler2D uFrom, uSoft, uWide; uniform float uExposure, uGlow, uContrast, uVibrance, uCorners, uTime; uniform vec3 uLow, uHigh;
vec3 neutral(vec3 c) {
  const float start = .8 - .04, fall = .15;
  c *= uExposure;
  float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25 * x * x : .04;
  c -= o;
  float peak = max(c.r, max(c.g, c.b));
  if (peak < start) return c;
  float d = 1. - start, next = 1. - d * d / (peak + d - start);
  c *= next / peak;
  float g = 1. - 1. / (fall * (peak - next) + 1.);
  return mix(c, vec3(next), g);
}
void main() {
  vec3 c = texture2D(uFrom, vUv).rgb;
  c += (texture2D(uSoft, vUv).rgb * .55 + texture2D(uWide, vUv).rgb * .75) * uGlow / uExposure;
  c = neutral(c);
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c));
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(c, c * c * (3. - 2. * c), uContrast);
  float most = max(c.r, max(c.g, c.b)), least = min(c.r, min(c.g, c.b));
  c = mix(vec3(l), c, 1. + uVibrance * (1. - (most - least)));
  c += uLow * (1. - smoothstep(0., .55, l)) + uHigh * smoothstep(.45, 1., l);
  vec2 q = vUv - .5;
  c *= 1. - uCorners * smoothstep(.18, .62, dot(q, q) * 1.55);
  // A breath of grain hides the banding in skies and fog.
  c += (fract(sin(dot(gl_FragCoord.xy + uTime, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 170.;
  gl_FragColor = vec4(c, 1.);
}`;

export class Finish {
  readonly grade: Grade = { glow: 0.5, contrast: 0.12, vibrance: 0.14, low: new THREE.Color(0, 0, 0), high: new THREE.Color(0, 0, 0), corners: 0.3 };
  /** 0 on air, 1 in a replay: deeper, closer in the corners, a little less colour. */
  film = 0;
  private main: THREE.WebGLRenderTarget | null = null;
  private small: THREE.WebGLRenderTarget[] = [];
  private readonly quad: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly pass: Record<"bright" | "blur" | "last", THREE.ShaderMaterial>;
  private size = new THREE.Vector2();

  constructor() {
    const make = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
    this.pass = {
      bright: make(BRIGHT, { uFrom: { value: null }, uStep: { value: new THREE.Vector2() }, uExposure: { value: 1 } }),
      blur: make(BLUR, { uFrom: { value: null }, uStep: { value: new THREE.Vector2() } }),
      last: make(LAST, { uFrom: { value: null }, uSoft: { value: null }, uWide: { value: null }, uExposure: { value: 1 }, uGlow: { value: 0 }, uContrast: { value: 0 }, uVibrance: { value: 0 }, uCorners: { value: 0 }, uTime: { value: 0 }, uLow: { value: this.grade.low }, uHigh: { value: this.grade.high } }),
    };
    // One triangle over the whole picture.
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(g, this.pass.last);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }
  private fit(r: THREE.WebGLRenderer, samples: number) {
    r.getDrawingBufferSize(this.size);
    const { x, y } = this.size;
    if (this.main && this.main.width === x && this.main.height === y && this.main.samples === samples) return;
    this.free();
    this.main = new THREE.WebGLRenderTarget(x, y, { type: THREE.HalfFloatType, samples });
    const at = (n: number) => new THREE.WebGLRenderTarget(Math.max(2, Math.round(x / n)), Math.max(2, Math.round(y / n)), { type: THREE.HalfFloatType, depthBuffer: false });
    this.small = [at(4), at(4), at(12), at(12)];
  }
  private draw(r: THREE.WebGLRenderer, m: THREE.ShaderMaterial, from: THREE.Texture, to: THREE.WebGLRenderTarget | null, dx = 0, dy = 0) {
    this.quad.material = m;
    m.uniforms.uFrom.value = from;
    if (m.uniforms.uStep) (m.uniforms.uStep.value as THREE.Vector2).set(dx, dy);
    r.setRenderTarget(to);
    r.render(this.scene, this.cam);
  }
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, samples: number) {
    this.fit(r, samples);
    const main = this.main!;
    const [a, b, c, d] = this.small;
    r.setRenderTarget(main);
    r.render(scene, cam);
    const auto = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    const { bright, blur, last } = this.pass;
    bright.uniforms.uExposure.value = r.toneMappingExposure;
    this.draw(r, bright, main.texture, a, 1 / main.width, 1 / main.height);
    this.draw(r, blur, a.texture, b, 1 / a.width, 0);
    this.draw(r, blur, b.texture, a, 0, 1 / a.height);
    this.draw(r, blur, a.texture, d, 1 / c.width, 0);
    this.draw(r, blur, d.texture, c, 0, 1 / c.height);
    const u = last.uniforms, g = this.grade;
    u.uSoft.value = a.texture;
    u.uWide.value = c.texture;
    u.uExposure.value = r.toneMappingExposure;
    u.uGlow.value = g.glow + 0.25 * this.film;
    u.uContrast.value = g.contrast + 0.16 * this.film;
    u.uVibrance.value = g.vibrance - 0.14 * this.film;
    u.uCorners.value = g.corners + 0.26 * this.film;
    u.uTime.value = (u.uTime.value + 1.7) % 97;
    this.draw(r, last, main.texture, null);
    r.shadowMap.autoUpdate = auto;
  }
  private free() {
    this.main?.dispose();
    for (const t of this.small) t.dispose();
    this.main = null;
    this.small = [];
  }
  dispose() {
    this.free();
    this.quad.geometry.dispose();
    for (const m of Object.values(this.pass)) m.dispose();
  }
}

/** A soft dark patch under every man. The sun's shadow says where the light is; this says that he is standing on something. */
export class Contacts {
  readonly mesh: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  constructor(private readonly most = 40) {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { uDark: { value: 0.5 } },
      vertexShader: "varying vec2 vQ; void main() { vQ = position.xz * 2.; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }",
      fragmentShader: "varying vec2 vQ; uniform float uDark; void main() { float d = length(vQ); gl_FragColor = vec4(0., .01, 0., uDark * pow(clamp(1. - d, 0., 1.), 1.6)); }",
    });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, most);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.count = 0;
  }
  set(where: (i: number) => { x: number; z: number } | null, count: number) {
    let n = 0;
    for (let i = 0; i < count && n < this.most; i++) {
      const p = where(i);
      if (!p) continue;
      this.mesh.setMatrixAt(n++, this.m.makeScale(1.7, 1, 1.7).setPosition(p.x, 0.022, p.z));
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}

/** The stands as the sun sees them: walls nobody can see that shade the grass and everybody on it. */
export const standsAt = (long: number, wide: number, high: number) => ({ z: wide + 13, high, x: long + 14, tall: high * 0.86 });
export function sunWalls(long: number, wide: number, high: number, sx = 1, sz = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
  const wall = (w: number, h: number, x: number, y: number, z: number, turn: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = turn; m.castShadow = true; m.frustumCulled = false; g.add(m); };
  // The side and the end the sun is behind, all the way round the corner between them.
  wall(long + 60, high, long * 0.5, high / 2, sz > 0 ? wide + 13 : -13, 0);
  wall(wide + 26, high * 0.86, sx > 0 ? long + 14 : -14, high * 0.43, wide * 0.5, Math.PI / 2);
  return g;
}
