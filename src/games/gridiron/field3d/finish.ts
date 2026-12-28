/**
 * The last step of the picture, the way a broadcast truck finishes one: bright things glow, the colours are graded for the hour
 * and the weather, and the corners fall off a little. The scene is drawn into a buffer with more than eight bits first, so
 * floodlights and white jerseys keep their detail. Slow devices skip all of it.
 */
import * as THREE from "three";

export interface Grade { /** 0 none to 1. */ glow: number; /** Pulls shadows and highlights apart. */ contrast: number; /** More colour where there is little. */ vibrance: number; /** Colour the dark and the bright parts lean toward. */ low: THREE.Color; high: THREE.Color; corners: number }

const VERT = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
/** One pixel that came out as no number at all would be smeared into a line of light by the glow. It is left dark instead. */
const SOUND = /* glsl */ `
vec3 sound(vec3 c) { return c.r >= 0. && c.g >= 0. && c.b >= 0. && c.r + c.g + c.b < 1e6 ? c : vec3(0.); }`;
const BRIGHT = /* glsl */ `
${SOUND}
varying vec2 vUv; uniform sampler2D uFrom; uniform vec2 uStep; uniform float uExposure;
void main() {
  vec3 c = vec3(0.);
  for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1. : 1., mod(float(i), 2.) < .5 ? -1. : 1.); c += min(sound(texture2D(uFrom, vUv + o * uStep).rgb), vec3(12.)); }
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
/** How far away the thing in a pixel is, in metres. */
const DISTANCE = /* glsl */ `
// Read without working out how fast the picture changes: Windows spends long on that inside loops and branches, for nothing.
#define tex(s, p) textureLod(s, p, 0.)
float away(vec2 at) { float z = tex(uDepth, at).x * 2. - 1.; return 2. * uLens.x * uLens.y / (uLens.y + uLens.x - z * (uLens.y - uLens.x)); }`;
/** Where things meet, less light gets in: under pads, between linemen, where a shoe meets the grass. Half size; the last step smooths it. */
const SHADE = /* glsl */ `
varying vec2 vUv; uniform sampler2D uFrom, uDepth; uniform vec2 uStep, uLens, uView;
${DISTANCE}
// By whole pixels of the full picture, and always the middle of one. This picture is half the size, so its own places fall on the
// seam between two: rounded now one way and now the other, flat grass came out in dark lines across the screen.
vec3 spot(vec2 px) { vec2 at = (px + .5) * uStep; return vec3((at * 2. - 1.) * uView, -1.) * away(at); }
void main() {
  vec2 here = floor(vUv / uStep + .25);
  vec3 p = spot(here); float d = -p.z;
  if (d > 130.) { gl_FragColor = vec4(1., d, 0., 1.); return; }
  vec3 r = spot(here + vec2(1., 0.)) - p, l = p - spot(here - vec2(1., 0.)), u = spot(here + vec2(0., 1.)) - p, b = p - spot(here - vec2(0., 1.));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b));
  float turn = 6.2832 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))), dark = 0.;
  // About a forearm's length around the spot, never a smear over half the picture.
  float wide = min(.42 / d / uView.y * .5, .09);
  for (int i = 0; i < 8; i++) {
    float k = (float(i) + .5) / 8., a = turn + float(i) * 2.39996;
    vec3 v = spot(here + floor(vec2(cos(a) * uView.y / uView.x, sin(a)) * k * wide / uStep + .5)) - p;
    float q = dot(v, v);
    dark += max(0., dot(v, n) - .012 - .0022 * d) / (q + .02) * smoothstep(.36, .05, q);
  }
  gl_FragColor = vec4(clamp(1. - dark * .165, .3, 1.), d, 0., 1.);
}`;
const LAST = /* glsl */ `
varying vec2 vUv; uniform sampler2D uFrom, uSoft, uWide, uDepth, uShade; uniform vec2 uPixel, uLens; uniform vec3 uHaze; uniform vec4 uFall, uUp; uniform vec2 uView; uniform float uWet, uLow2; uniform float uFocus, uOpen, uCrisp; uniform float uExposure, uGlow, uContrast, uVibrance, uCorners, uTime; uniform vec3 uLow, uHigh;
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
${DISTANCE}
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float drift(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec3 c = tex(uFrom, vUv).rgb;
  float far = away(vUv);
  // Contact shade: four neighbours of the half-size picture, only those at the same distance.
  float shade = 0., sum = 0.;
  for (int i = 0; i < 5; i++) { vec2 o = vUv + (i < 4 ? vec2(i < 2 ? -1. : 1., mod(float(i), 2.) < .5 ? -1. : 1.) : vec2(0.)) * uPixel * 2.; vec2 s = tex(uShade, o).rg; float w = exp(-abs(s.g - far) / (.04 * far + .02)); shade += s.r * w; sum += w; }
  shade = sum > .01 ? shade / sum : 1.;
  // A lens sharpens a little; a long one in a replay lets go of whatever is far behind the play.
  vec3 round4 = vec3(0.);
  for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1. : 1., mod(float(i), 2.) < .5 ? -1. : 1.); round4 += min(tex(uFrom, vUv + o * uPixel * .7).rgb, vec3(4.)); }
  vec3 crisp = min(c, vec3(4.)) - round4 * .25;
  c = max(c + clamp(crisp, -.16, .16) * uCrisp, vec3(0.));
  float loose = uOpen * smoothstep(1.5, 5., far / max(uFocus, 1.));
  if (loose > .02) {
    vec3 b = c; float n = 1.;
    for (int i = 0; i < 14; i++) { float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 14.) * loose * 9.; vec2 o = vUv + vec2(cos(a), sin(a)) * r * uPixel; float w = smoothstep(uFocus * 1.3, uFocus * 2., away(o)); b += min(tex(uFrom, o).rgb, vec3(8.)) * w; n += w; }
    c = b / n;
  }
  c *= mix(vec3(1.), vec3(shade), .85);
  // A wet field is a bad mirror: men, lines and lamps stand in it upside down, clearer the flatter you look at it.
  if (uWet > .02 && far < 120.) {
    vec3 eye = vec3((vUv * 2. - 1.) * uView, -1.), p = eye * far;
    float high = uUp.w + dot(p, uUp.xyz);
    if (high < .035 && high > -.2) {
      vec3 d = normalize(eye), m = reflect(d, uUp.xyz);
      float flat_ = 1. - abs(dot(d, uUp.xyz)), much = uWet * (.05 + .75 * pow(flat_, 3.));
      // Drops and blades break it up.
      vec2 where_ = vec2(dot(p, cross(uUp.xyz, vec3(0., 0., 1.))), p.z) * 3.;
      float puddle = smoothstep(.34, .7, drift(where_ * .16 + 5.) * .7 + drift(where_ * .6) * .3);
      m = normalize(m + uUp.xyz * (hash(gl_FragCoord.xy + uFall.w) - .5) * mix(.05, .012, puddle));
      vec3 seen = uHaze * .55; float t = .12, hit = 0.;
      for (int i = 0; i < 18; i++) {
        vec3 r = p + m * t;
        if (r.z > -.1) break;
        vec2 at = (r.xy / -r.z / uView) * .5 + .5;
        if (at.x < 0. || at.x > 1. || at.y < 0. || at.y > 1.) break;
        float there = away(at);
        if (-r.z > there + .02 && -r.z < there + .9 + t * .25) { seen = min(tex(uFrom, at).rgb, vec3(3.)); hit = 1.; break; }
        t *= 1.32;
      }
      c = mix(c, seen, much * mix(.4, 1., puddle) * (hit > .5 ? 1. : .55));
    }
  }
  // Damp air, dust and blowing snow lie low: thick over the grass, thin by the upper deck, and growing with the square of the distance.
  if (uLow2 > .001 && far < 900.) { vec3 q3 = vec3((vUv * 2. - 1.) * uView, -1.) * far; float over = max(0., uUp.w + dot(q3, uUp.xyz)), d2 = far / 118.; c = mix(c, uHaze, (1. - exp(-d2 * d2)) * exp(-over / 15.) * uLow2); }
  // Rain and snow thicken with distance and come over in sheets, blown along by the wind.
  if (uFall.x > .001) {
    float deep = 1. - exp(-min(far, 260.) / mix(150., 70., uFall.x));
    vec2 q = vec2(vUv.x * uPixel.y / uPixel.x, vUv.y);
    float sheet = drift(vec2(q.x * 2.2 - q.y * uFall.z * .5 + uFall.w * .35 * uFall.z, q.y * .7 + uFall.w * .5)) * .65 + drift(vec2(q.x * 6. + uFall.w * .8 * uFall.z, q.y * 1.4 + uFall.w)) * .35;
    // Threads of rain, two depths of them, short and thin. Wider than a few pixels they would hang there like curtains.
    float lines = 0.;
    if (uFall.y < .5) for (int i = 0; i < 2; i++) {
      float n = i < 1 ? 340. : 190., x = (q.x - q.y * uFall.z * .14) * n, id = floor(x), at = fract(q.y * (i < 1 ? 3.2 : 2.1) + hash(vec2(id, float(i))) * 7. + uFall.w * (i < 1 ? 3.4 : 4.6));
      lines += step(.62, hash(vec2(id, 3. + float(i)))) * smoothstep(.0, .05, at) * smoothstep(.2, .06, at) * (1. - smoothstep(.12, .42, abs(fract(x) - .5))) * (i < 1 ? .5 : .8);
    }
    c = mix(c, uHaze, clamp(deep * uFall.x * (.16 + .5 * sheet * sheet), 0., .6));
    c += uHaze * lines * (.25 + .75 * deep) * uFall.x * .3;
  }
  c += (tex(uSoft, vUv).rgb * .55 + tex(uWide, vUv).rgb * .75) * uGlow / uExposure;
  c = neutral(c);
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c));
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(c, c * c * (3. - 2. * c), uContrast);
  // What a camera does to colour: the brightest parts go toward white, grass is never as green as paint, and nothing is purer than cloth and skin are.
  float leaf = clamp(c.g - max(c.r, c.b), 0., 1.);
  c = mix(c, vec3(l) * vec3(1.03, 1., .93), clamp(leaf * 1.5, 0., .34));
  c = mix(vec3(l), c, mix(.93, .8, smoothstep(.7, 1., l)));
  float most = max(c.r, max(c.g, c.b)), least = min(c.r, min(c.g, c.b));
  c = mix(vec3(l), c, 1. + uVibrance * (1. - (most - least)));
  c += uLow * (1. - smoothstep(0., .55, l)) + uHigh * smoothstep(.45, 1., l);
  vec2 q = vUv - .5;
  c *= 1. - uCorners * smoothstep(.18, .62, dot(q, q) * 1.55);
  // A breath of grain hides the banding in skies and fog.
  c += (fract(sin(dot(gl_FragCoord.xy + uTime, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 170.;
  gl_FragColor = vec4(c, 1.);
}`;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export class Finish {
  readonly grade: Grade = { glow: 0.5, contrast: 0.12, vibrance: 0.14, low: new THREE.Color(0, 0, 0), high: new THREE.Color(0, 0, 0), corners: 0.3 };
  /** 0 on air, 1 in a replay: deeper, closer in the corners, a little less colour. */
  film = 0;
  /** What comes down between here and there: how hard, 1 for snow, the wind across, seconds. And the colour of the air. */
  readonly fall = new THREE.Vector4();
  readonly haze = new THREE.Color(0.5, 0.5, 0.5);
  /** How much of the air lies along the ground, 0 to 1. */
  low = 0;
  /** How much water stands on the field, 0 to 1. */
  wet = 0;
  private readonly up = new THREE.Vector3();
  /** Metres to the play. */
  focus = 20;
  private dim: THREE.WebGLRenderTarget | null = null;
  private main: THREE.WebGLRenderTarget | null = null;
  private small: THREE.WebGLRenderTarget[] = [];
  private readonly quad: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly pass: Record<"bright" | "blur" | "shade" | "last", THREE.ShaderMaterial>;
  private size = new THREE.Vector2();

  constructor() {
    const make = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
    this.pass = {
      bright: make(BRIGHT, { uFrom: { value: null }, uStep: { value: new THREE.Vector2() }, uExposure: { value: 1 } }),
      blur: make(BLUR, { uFrom: { value: null }, uStep: { value: new THREE.Vector2() } }),
      shade: make(SHADE, { uFrom: { value: null }, uDepth: { value: null }, uStep: { value: new THREE.Vector2() }, uLens: { value: new THREE.Vector2() }, uView: { value: new THREE.Vector2() } }),
      last: make(LAST, { uUp: { value: new THREE.Vector4(0, 1, 0, 2) }, uView: { value: new THREE.Vector2(1, 1) }, uWet: { value: 0 }, uLow2: { value: 0 }, uDepth: { value: null }, uShade: { value: null }, uPixel: { value: new THREE.Vector2() }, uLens: { value: new THREE.Vector2() }, uHaze: { value: this.haze }, uFall: { value: this.fall }, uFocus: { value: 20 }, uOpen: { value: 0 }, uCrisp: { value: 0.55 }, uFrom: { value: null }, uSoft: { value: null }, uWide: { value: null }, uExposure: { value: 1 }, uGlow: { value: 0 }, uContrast: { value: 0 }, uVibrance: { value: 0 }, uCorners: { value: 0 }, uTime: { value: 0 }, uLow: { value: this.grade.low }, uHigh: { value: this.grade.high } }),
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
    this.main = new THREE.WebGLRenderTarget(x, y, { type: THREE.HalfFloatType, samples, depthTexture: new THREE.DepthTexture(x, y, THREE.UnsignedIntType) });
    this.dim = new THREE.WebGLRenderTarget(Math.max(2, x >> 1), Math.max(2, y >> 1), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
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
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, samples: number) {
    this.fit(r, samples);
    const main = this.main!;
    const [a, b, c, d] = this.small;
    r.setRenderTarget(main);
    r.render(scene, cam);
    const auto = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    const { bright, blur, shade, last } = this.pass;
    const tall = Math.tan((cam.fov * Math.PI) / 360);
    for (const m of [shade, last]) { m.uniforms.uDepth.value = main.depthTexture; (m.uniforms.uLens.value as THREE.Vector2).set(cam.near, cam.far); }
    (shade.uniforms.uView.value as THREE.Vector2).set(tall * cam.aspect, tall);
    this.draw(r, shade, main.texture, this.dim, 1 / main.width, 1 / main.height);
    bright.uniforms.uExposure.value = r.toneMappingExposure;
    this.draw(r, bright, main.texture, a, 1 / main.width, 1 / main.height);
    this.draw(r, blur, a.texture, b, 1 / a.width, 0);
    this.draw(r, blur, b.texture, a, 0, 1 / a.height);
    this.draw(r, blur, a.texture, d, 1 / c.width, 0);
    this.draw(r, blur, d.texture, c, 0, 1 / c.height);
    const u = last.uniforms, g = this.grade;
    u.uShade.value = this.dim!.texture;
    (u.uPixel.value as THREE.Vector2).set(1 / main.width, 1 / main.height);
    u.uFocus.value = this.focus;
    u.uWet.value = this.wet;
    (u.uView.value as THREE.Vector2).set(tall * cam.aspect, tall);
    this.up.set(0, 1, 0).transformDirection(cam.matrixWorldInverse);
    u.uLow2.value = this.low;
    (u.uUp.value as THREE.Vector4).set(this.up.x, this.up.y, this.up.z, cam.position.y);
    u.uOpen.value = this.film * clamp01(1 - this.focus / 70);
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
    this.main?.depthTexture?.dispose();
    this.main?.dispose();
    this.dim?.dispose();
    this.dim = null;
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

/** Which way the shadows of the four banks of lights fall that are not the main one: metres along and across, for every man. */
const BANKS = [[0.78, 0.62], [-0.78, 0.62], [-0.86, -0.5], [0.2, -0.98]] as const;
/** A soft dark patch under every man. The sun's shadow says where the light is; this says that he is standing on something. */
export class Contacts {
  readonly mesh: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly p = new THREE.Vector3();
  private readonly k = new THREE.Vector3();
  /** How much of the light comes from the floodlights: each bank throws a shadow of its own, as in any stadium at night. */
  lamps = 0;
  constructor(private readonly most = 40) {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { uDark: { value: 0.5 } },
      vertexShader: "varying vec2 vQ; varying float vK; void main() { vQ = position.xz * 2.; vK = length(instanceMatrix[1].xyz); gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }",
      fragmentShader: "varying vec2 vQ; varying float vK; uniform float uDark; void main() { float d = length(vQ); gl_FragColor = vec4(0., .01, 0., uDark * vK * pow(clamp(1. - d, 0., 1.), 1.6)); }",
    });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, most * 5);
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
    // Long and soft, away from every bank, and never so dark that they tell more than the real one.
    if (this.lamps > 0.05) {
      const men = n;
      for (let i = 0; i < men; i++) {
        this.mesh.getMatrixAt(i, this.m);
        const x = this.m.elements[12], z = this.m.elements[14];
        for (const [a, b] of BANKS) {
          this.q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.atan2(a, b));
          this.mesh.setMatrixAt(n++, this.m.compose(this.p.set(x + a * 1.35, 0.021, z + b * 1.35), this.q, this.k.set(0.95, 1.05 * this.lamps, 3.7)));
        }
      }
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
