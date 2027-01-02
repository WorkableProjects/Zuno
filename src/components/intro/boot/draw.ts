import { SHAPES, type Frame, type Item, type Shape } from "./beats";

/** Puts a frame of the startup on a canvas: with WebGL, its bloom and its shock wave, or with plain shapes on the same beats. */
export interface Painter { draw: (f: Frame) => void; size: () => void; /** Coarser, for a machine that falls behind. */ ease: () => void; end: () => void }

const TILE = 256, COLS = 8, ROWS = 4;
const HALF_A = "M5.561 12H36v6L21.5 30h23.666A22 22 0 0 0 5.561 12z", HALF_B = "M42.439 36H12v-6l14.5-12H2.834A22 22 0 0 0 42.439 36z";
const LETTERS: Partial<Record<Shape, [string, number]>> = {
  z: ["M0 12h20v6L8.36 30H20v6H0v-6l11.64-12H0z", 10], u: ["M24 12v12a12 12 0 0 1-24 0V12h6v12a6 6 0 0 0 12 0V12z", 12],
  n: ["M0 36V24a12 12 0 0 1 24 0v12h-6V24a6 6 0 0 0-12 0v12z", 12], o: ["M12 12a12 12 0 1 1 0 24a12 12 0 1 1 0-24zm0 6a6 6 0 1 0 0 12a6 6 0 1 0 0-12z", 12],
};
/** The marks are looked at from close by: they get four tiles each. */
const place = (s: Shape) => { const i = SHAPES.indexOf(s); if (s === "markA" || s === "markB") return { x: s === "markA" ? 0 : 2 * TILE, y: 2 * TILE, s: 2 * TILE }; const k = i > 17 ? i - 2 : i; return k < 16 ? { x: (k % COLS) * TILE, y: Math.floor(k / COLS) * TILE, s: TILE } : { x: (4 + ((k - 16) % 4)) * TILE, y: (2 + Math.floor((k - 16) / 4)) * TILE, s: TILE }; };

/** All the pictures, white, drawn once. `extra` is the one of the day. */
export function atlas(extra: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = COLS * TILE;
  c.height = ROWS * TILE;
  const g = c.getContext("2d");
  if (!g) return c;
  g.strokeStyle = g.fillStyle = "#fff";
  g.lineCap = g.lineJoin = "round";
  const one = (s: Shape, f: () => void) => { const p = place(s); g.save(); g.beginPath(); g.rect(p.x, p.y, p.s, p.s); g.clip(); g.translate(p.x + p.s / 2, p.y + p.s / 2); g.scale(p.s / 256, p.s / 256); f(); g.restore(); };
  const lines = (w: number, d: string, fill = 0) => { const p = new Path2D(d); g.lineWidth = w; if (fill) { g.globalAlpha = fill; g.fill(p); g.globalAlpha = 1; } g.shadowColor = "#fff"; g.shadowBlur = 14; g.stroke(p); g.shadowBlur = 0; };
  const circle = (r: number) => `M${-r} 0A${r} ${r} 0 1 0 ${r} 0A${r} ${r} 0 1 0 ${-r} 0`;
  one("board", () => lines(9, "M-84-62H84V62H-84ZM-84-20H84M-84 21H84M-28-62V62M28-62V62", 0.16));
  one("ask", () => { lines(9, "M-56-88H56Q68-88 68-76V76Q68 88 56 88H-56Q-68 88-68 76V-76Q-68-88-56-88Z", 0.16); lines(15, "M-26-26Q-24-56 2-56Q30-54 28-26Q26-6 0 6V22M0 50V51"); });
  one("pulse", () => lines(12, "M-100 0H-46L-30-34L-6 62L18-72L38 22L50 0H100"));
  one("coin", () => { lines(10, circle(80), 0.2); lines(7, circle(58)); lines(13, "M20-28Q0-40-16-26Q-26-6 0 0Q26 8 18 28Q0 42-20 30M0-50V50"); });
  one("card", () => { lines(9, "M-58-88H58Q70-88 70-76V76Q70 88 58 88H-58Q-70 88-70 76V-76Q-70-88-58-88Z", 0.2); const p = new Path2D("M0-46C24-16 48 0 40 24C34 40 14 38 6 26L14 50H-14L-6 26C-14 38-34 40-40 24C-48 0-24-16 0-46Z"); g.fill(p); });
  one("scribble", () => lines(14, "M-96 40C-70-70-40-70-34 0S0 70 14-4S52-80 66-10S84 40 98 6"));
  one("answers", () => { for (const y of [-54, 0, 54]) lines(8, `M-92 ${y - 19}H92V${y + 19}H-92Z`, y ? 0.12 : 0.4); });
  one("ball", () => { lines(10, "M-96 0Q-44-66 44-50Q88-34 96 0Q44 66-44 50Q-88 34-96 0Z", 0.22); lines(8, "M-34 0H34M-22-13V13M0-13V13M22-13V13"); });
  one("wave", () => lines(13, "M-100 34Q-74 34-58 4Q-34-52 14-46Q54-38 50-4Q44 18 22 10Q24 38 62 38Q82 38 100 24M-100 66Q-60 52-20 66T60 66T100 62"));
  one("eye", () => { lines(10, "M-94 0Q0-86 94 0Q0 86-94 0Z", 0.14); lines(9, circle(35)); g.beginPath(); g.ellipse(0, 0, 9, 27, 0, 0, 7); g.fill(); });
  one("gear", () => { let d = ""; for (let i = 0; i < 9; i++) for (const [o, r] of [[-0.3, 66], [-0.18, 90], [0.18, 90], [0.3, 66]]) { const a = (i / 9) * Math.PI * 2 + o; d += `${d ? "L" : "M"}${Math.cos(a) * r} ${Math.sin(a) * r}`; } lines(9, `${d}Z`, 0.18); lines(9, circle(30)); });
  one("rack", () => { lines(10, "M-62-94H62V94H-62Z", 0.14); for (const y of [-56, 0, 56]) { lines(8, `M-42 ${y - 17}H42V${y + 17}H-42Z`, 0.3); lines(9, `M-24 ${y}H4M24 ${y}V${y + 0.5}`); } });
  const fade = (r: number, stops: [number, number][]) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); stops.forEach(([o, a]) => q.addColorStop(o, `rgb(255 255 255 / ${a})`)); return q; };
  one("dot", () => { g.fillStyle = fade(126, [[0, 1], [0.12, 0.62], [0.36, 0.2], [0.7, 0.04], [1, 0]]); g.fillRect(-128, -128, 256, 256); g.fillStyle = "#fff"; });
  one("ring", () => { g.fillStyle = fade(126, [[0, 0], [0.8, 0], [0.9, 0.2], [0.945, 1], [0.965, 0.3], [1, 0]]); g.fillRect(-128, -128, 256, 256); g.fillStyle = "#fff"; });
  one("streak", () => { g.save(); g.scale(1, 1); g.fillStyle = fade(126, [[0, 1], [0.3, 0.7], [1, 0]]); g.fillRect(-128, -128, 256, 256); g.restore(); g.fillStyle = "#fff"; });
  one("flake", () => { for (let i = 0; i < 3; i++) { g.rotate(Math.PI / 3); lines(9, "M0-92V92M-24-72L0-50L24-72M-24 72L0 50L24 72"); } });
  one("extra", () => { g.font = "150px system-ui, 'Apple Color Emoji', 'Segoe UI Emoji', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(extra || "✦", 0, 10); });
  one("markA", () => { g.scale(256 / 48, 256 / 48); g.translate(-24, -24); g.fill(new Path2D(HALF_A)); });
  one("markB", () => { g.scale(256 / 48, 256 / 48); g.translate(-24, -24); g.fill(new Path2D(HALF_B)); });
  for (const [k, v] of Object.entries(LETTERS)) one(k as Shape, () => { g.scale(256 / 28, 256 / 28); g.translate(-v![1], -24); g.fill(new Path2D(v![0]), "evenodd"); });
  return c;
}

/** With nothing but a 2D canvas: the same shapes in the same places, without bloom. */
export function plainPainter(el: HTMLCanvasElement, art: HTMLCanvasElement): Painter | null {
  const g = el.getContext("2d");
  if (!g) return null;
  let q = 0.6;
  // A picture has to be colored before it is drawn. Colors are few once they are rounded.
  const dyed = new Map<string, HTMLCanvasElement>();
  const dye = (i: Item) => {
    const c = i.color.map((v) => Math.round(Math.min(1, v) * 7) * 36), key = `${i.shape}${c}`, had = dyed.get(key);
    if (had) return had;
    const p = place(i.shape), t = document.createElement("canvas");
    t.width = t.height = p.s / 2;
    const d = t.getContext("2d")!;
    d.drawImage(art, p.x, p.y, p.s, p.s, 0, 0, t.width, t.height);
    d.globalCompositeOperation = "source-in";
    d.fillStyle = `rgb(${c})`;
    d.fillRect(0, 0, t.width, t.height);
    if (dyed.size > 160) dyed.clear();
    dyed.set(key, t);
    return t;
  };
  return {
    size: () => { el.width = Math.max(2, Math.round(el.clientWidth * q)); el.height = Math.max(2, Math.round(el.clientHeight * q)); },
    ease: () => { if (q > 0.3) { q /= 1.5; el.width = Math.max(2, Math.round(el.clientWidth * q)); el.height = Math.max(2, Math.round(el.clientHeight * q)); } },
    draw: (f) => {
      const W = el.width, H = el.height, u = H / 2;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      g.clearRect(0, 0, W, H);
      g.globalAlpha = f.dark;
      g.fillStyle = "#04040a";
      g.fillRect(0, 0, W, H);
      const push = f.shock >= 0 ? Math.exp(-f.shock * 8) * 0.03 : 0;
      for (const i of f.items) {
        const s = u / i.z, w = i.w * s * Math.max(0.04, Math.abs(Math.cos(i.lean)));
        g.setTransform(1, 0, 0, 1, W / 2 + (i.x / i.z + i.back * Math.sin(i.lean) * 0.9) * u * (1 + push), H / 2 - (i.y / i.z) * u * (1 + push));
        g.rotate(-i.turn);
        g.globalAlpha = i.alpha;
        g.globalCompositeOperation = i.light ? "lighter" : "source-over";
        g.drawImage(dye(i), -w / 2, (-i.h * s) / 2, w, i.h * s);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
    },
    end: () => dyed.clear(),
  };
}

const VS = "attribute vec4 p;attribute vec2 t;attribute vec4 c;varying vec2 T;varying vec4 C;void main(){gl_Position=p;T=t;C=c;}";
// Color comes in already multiplied with its opacity; light keeps an opacity of 0, so it only adds.
const FS = "precision mediump float;varying vec2 T;varying vec4 C;uniform sampler2D A;void main(){gl_FragColor=C*texture2D(A,T).a;}";
const VQ = "attribute vec2 p;varying vec2 V;void main(){V=p*.5+.5;gl_Position=vec4(p,0.,1.);}";
const BLUR = "precision mediump float;varying vec2 V;uniform sampler2D A;uniform vec2 D;void main(){vec4 s=texture2D(A,V)*.227;for(int i=1;i<5;i++){float f=float(i);float w=i==1?.195:i==2?.122:i==3?.054:.016;s+=(texture2D(A,V+D*f*1.4)+texture2D(A,V-D*f*1.4))*w;}gl_FragColor=s;}";
const LAST = `precision highp float;varying vec2 V;uniform sampler2D A,B,C;uniform float K,O,S;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){
  // The shock bends what is behind it as it runs out.
  vec2 c=(V-.5)*vec2(K,1.);float r=length(c);vec2 n=c/max(r,.001);
  float b=0.,a=0.;if(S>=0.){float w=r-S*1.5;b=exp(-w*w*140.)*exp(-S*3.2)*.075;a=exp(-S*7.)*.012;}
  vec2 u=V-n*b/vec2(K,1.);vec2 e=n*(a+b*.22)/vec2(K,1.);
  vec4 s=texture2D(A,u);s.r=texture2D(A,u+e).r;s.b=texture2D(A,u-e).b;
  vec3 g=texture2D(B,u).rgb*.75+texture2D(C,u).rgb*1.05;
  vec3 col=s.rgb+g*(1.-s.rgb*.5)*(1.-s.a*.8);
  col=col/(1.+max(max(col.r,col.g),col.b)*.22)*1.2;
  col+=(h(gl_FragCoord.xy+fract(S))-.5)/170.;
  float dark=O;
  vec3 bg=vec3(.014,.015,.036)*(1.-r*.5);
  float al=max(dark,max(s.a,min(1.,max(max(g.r,g.g),g.b)*O)));
  gl_FragColor=vec4(col*max(s.a,mix(O,1.,s.a))+bg*dark*(1.-s.a),al);
}`;

export function glPainter(el: HTMLCanvasElement, art: HTMLCanvasElement): Painter | null {
  const gl = el.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const prog = (vs: string, fs: string) => {
    const p = gl.createProgram()!;
    for (const [k, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const x = gl.createShader(k)!; gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); }
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  };
  const P = prog(VS, FS), Q = prog(VQ, BLUR), Z = prog(VQ, LAST);
  if (!P || !Q || !Z) return null;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const quad = gl.createBuffer(), many = gl.createBuffer(), MAX = 520, STRIDE = 10, data = new Float32Array(MAX * 6 * STRIDE);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, many);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  type Buf = { f: WebGLFramebuffer; t: WebGLTexture; w: number; h: number };
  let bufs: Buf[] = [], q = 1;
  const drop = () => bufs.forEach((b) => { gl.deleteFramebuffer(b.f); gl.deleteTexture(b.t); });
  const buf = (w: number, h: number): Buf => {
    const t = gl.createTexture()!, f = gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { f, t, w, h };
  };
  const size = () => {
    const k = Math.min(1.5, devicePixelRatio || 1, 1920 / Math.max(1, el.clientWidth)) * q, w = Math.max(16, Math.round(el.clientWidth * k)), h = Math.max(16, Math.round(el.clientHeight * k));
    el.width = w;
    el.height = h;
    drop();
    const s = (n: number) => [Math.max(4, Math.round(w / n)), Math.max(4, Math.round(h / n))] as const;
    bufs = [buf(w, h), buf(...s(4)), buf(...s(4)), buf(...s(12)), buf(...s(12))];
  };
  const full = (p: WebGLProgram, to: Buf | null, from: WebGLTexture[], set: (u: (n: string) => WebGLUniformLocation | null) => void) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.f ?? null);
    gl.viewport(0, 0, to?.w ?? el.width, to?.h ?? el.height);
    gl.useProgram(p);
    gl.disable(gl.BLEND);
    from.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    const u = (n: string) => gl.getUniformLocation(p, n);
    ["A", "B", "C"].slice(0, from.length).forEach((n, i) => gl.uniform1i(u(n), i));
    set(u);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    const a = gl.getAttribLocation(p, "p");
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(a);
  };
  const AW = COLS * TILE, AH = ROWS * TILE, F = 1.7;
  const draw = (f: Frame) => {
    const asp = el.width / el.height;
    let n = 0, o = 0;
    for (const i of f.items) {
      if (n >= MAX) break;
      n++;
      const p = place(i.shape), pad = 1.5, u0 = (p.x + pad) / AW, u1 = (p.x + p.s - pad) / AW, v0 = (p.y + pad) / AH, v1 = (p.y + p.s - pad) / AH;
      const ct = Math.cos(i.turn), st = Math.sin(i.turn), cl = Math.cos(i.lean), sl = Math.sin(i.lean);
      const corner = (x: number, y: number, u: number, v: number) => {
        const lx = (x * i.w) / 2, ly = (y * i.h) / 2, rx = lx * ct - ly * st, ry = lx * st + ly * ct;
        // Turned round the upright axis, with its place in the thickness of the thing.
        const wx = rx * cl + i.back * sl, wz = -rx * sl + i.back * cl, z = i.z + wz / F;
        data[o++] = ((i.x + wx) / asp); data[o++] = i.y + ry; data[o++] = 0; data[o++] = Math.max(0.05, z);
        data[o++] = u; data[o++] = v;
        data[o++] = i.color[0] * i.alpha; data[o++] = i.color[1] * i.alpha; data[o++] = i.color[2] * i.alpha; data[o++] = i.light ? 0 : i.alpha;
      };
      corner(-1, 1, u0, v0); corner(1, 1, u1, v0); corner(-1, -1, u0, v1);
      corner(1, 1, u1, v0); corner(1, -1, u1, v1); corner(-1, -1, u0, v1);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, bufs[0].f);
    gl.viewport(0, 0, bufs[0].w, bufs[0].h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(P);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(gl.getUniformLocation(P, "A"), 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, many);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, o));
    const at = [["p", 4, 0], ["t", 2, 4], ["c", 4, 6]].map(([k, c, s]) => { const a = gl.getAttribLocation(P, k as string); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, c as number, gl.FLOAT, false, STRIDE * 4, (s as number) * 4); return a; });
    gl.drawArrays(gl.TRIANGLES, 0, n * 6);
    at.forEach((a) => gl.disableVertexAttribArray(a));
    const [main, a4, b4, a12, b12] = bufs, blur = (from: Buf, to: Buf, x: number, y: number) => full(Q, to, [from.t], (u) => gl.uniform2f(u("D"), x, y));
    blur(main, a4, 1 / a4.w, 0); blur(a4, b4, 0, 1 / b4.h);
    blur(b4, a12, 1 / a12.w, 0); blur(a12, b12, 0, 1 / b12.h);
    full(Z, null, [main.t, b4.t, b12.t], (u) => { gl.uniform1f(u("K"), asp); gl.uniform1f(u("O"), f.dark); gl.uniform1f(u("S"), f.shock); });
  };
  size();
  return {
    draw, size,
    ease: () => { if (q > 0.35) { q /= 1.6; size(); } },
    end: () => { drop(); gl.deleteTexture(tex); gl.deleteBuffer(quad); gl.deleteBuffer(many); [P, Q, Z].forEach((p) => gl.deleteProgram(p)); },
  };
}
/** How long this machine takes for one picture, in milliseconds. */
export function trial(el: HTMLCanvasElement, p: Painter, f: Frame): number {
  const gl = el.getContext("webgl");
  if (!gl) return 0;
  const px = new Uint8Array(4), once = () => { p.draw(f); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  once();
  const from = performance.now();
  once();
  return performance.now() - from;
}
