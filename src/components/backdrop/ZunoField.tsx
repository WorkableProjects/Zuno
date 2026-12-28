import { useEffect, useRef } from "react";
import { ZunoMark } from "../brand/Logo";
import { isReducedMotion } from "../../lib/reducedMotion";
import { PULSE } from "../console/motion";
import "./zunoField.css";

/**
 * Zuno's own animated background: long ribbons of light in the two colors of the mark, dust drifting through them, and the mark
 * itself in the distance, its halves sliding apart and locking again. `gate` is the profile screen's light: the ribbons sink away
 * and a few rays fall from the top left.
 *
 * One WebGL pass drawn below full size at 30 frames a second. Without WebGL the CSS light underneath stays. With reduced motion,
 * the still backdrop setting or a machine that is too slow for it, one frame is drawn and nothing moves.
 */
/** After a dark start without the startup's own light, the room comes on at this moment, in seconds. */
export const LOCK_S = 0.9;

const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FRAG = `
precision highp float;
#define LOCK ${LOCK_S.toFixed(2)}
uniform vec2 R; uniform float T, G, L, S, E, X; uniform vec3 BG, A, B;
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
// One ribbon: a thin bright edge with light falling away under it.
float ribbon(vec2 u, float i, out float edge){
  float y=.30+i*.052+(.105+.07*E)*sin(u.x*1.55+T*.34+i*1.27)+.062*sin(u.x*3.1-T*.27+i*2.1)+.022*sin(u.x*6.3+T*.61+i);
  float d=y-u.y, w=.065+.055*sin(u.x*1.9+i*1.7+T*.31);
  edge=exp(-abs(d)*(170.-i*14.))*(.3+.7*smoothstep(-.4,1.4,sin(u.x*1.3+i*2.+T*.42))+1.5*pow(max(0.,sin(u.x*1.1-T*.55+i*1.9)),24.));
  return smoothstep(-.004,.012,d)*exp(-max(d,0.)/max(w,.02));
}
float dust(vec2 u, float s, float sp){
  vec2 g=u*s+vec2(T*sp*1.9+.25*sin(T*.35+u.y*3.),-T*sp*.9), c=floor(g), f=fract(g)-.5; float n=h(c);
  if(n<.72) return 0.;
  vec2 o=vec2(h(c+7.1),h(c+3.7))-.5;
  float r=mix(.03,.12,fract(n*41.)), d=length(f-o*.62), tw=.55+.45*sin(T*(.5+n)+n*60.);
  return smoothstep(r,r*.25,d)*tw*mix(.9,.35,r/.12);
}
// Dust thrown out from the middle when the mark locks, slowing as it goes.
float burst(vec2 c, float k, float t){
  float a=atan(c.y,c.x)/6.2832+.5, id=floor(a*k), n=h(vec2(id,k)), r=length(c);
  float to=(1.-exp(-t*(1.3+n)))*(.18+1.05*n*n), across=(fract(a*k)-.5)*6.2832*r/k;
  float s=.0022+.0045*fract(n*17.);
  return smoothstep(s,s*.2,length(vec2(r-to,across)))*exp(-t*(.7+n));
}
void main(){
  vec2 u=gl_FragCoord.xy/R; float asp=R.x/R.y; vec2 q=vec2(u.x*asp,u.y);
  float home=1.-G;
  vec3 mid=mix(A,B,smoothstep(.1,.95,u.x+.16*sin(T*.17)));
  // The room: the page color, warmed low on the right.
  float glow=exp(-length((q-vec2(asp*(.78+.07*sin(T*.21)),.16+.05*sin(T*.29)))*vec2(.62,1.05))*1.75);
  float cool=exp(-length((q-vec2(asp*.98,.92))*vec2(.7,1.))*1.7);
  vec3 col=mix(BG,mix(BG,A,.62),glow*home*.78);
  col=mix(col,mix(BG,B,.6),cool*home*.7);
  vec3 lit=vec3(0.);
  for(float i=0.;i<6.;i+=1.){
    float e; float b=ribbon(vec2(q.x+i*.13+X*(1.+i*.12),u.y),i,e);
    vec3 c=mix(A,B,clamp(i/5.*.75+.34*sin(u.x*2.2+i+T*.24)+.1,0.,1.));
    float side=smoothstep(-.05,.75,u.x);
    lit+=c*(b*.15+e*.5)*side*(1.-i*.09);
  }
  lit*=home*(1.+E*.9);
  // The gate's rays.
  vec2 s=vec2(q.x-asp*(.05+.025*sin(T*.23)),1.06-u.y); float an=atan(s.x,s.y)+.10*sin(T*.31)+.04*sin(T*.83), far=length(s*vec2(.8,1.));
  float wide=.5+.5*sin(an*11.-T*.42), thin=.5+.5*sin(an*23.+T*.67+1.3*sin(T*.19)), fine=.5+.5*sin(an*47.-T*1.05);
  float ray=(wide*wide*.75+thin*wide*.5+fine*thin*.22)*(.78+.22*sin(T*.9+an*6.))*smoothstep(1.55,-.1,far)*smoothstep(-.4,.15,an);
  // Slow clouds of haze going out along them.
  ray*=.72+.42*sin(far*7.-T*.9+an*3.)*smoothstep(.1,.7,far);
  lit+=mix(A,vec3(1.),.45)*ray*.34*G;
  col=mix(col,mix(BG,mix(A,B,.6),.34),G*exp(-length(s)*1.5)*.8);
  // Dust, thickest along the ribbons.
  float band=exp(-pow((u.y-.32-.14*sin(u.x*2.4+1.+T*.3))*3.4,2.));
  vec2 dq=q+vec2(X*.5,0.);
  float dd=(dust(dq,7.,.10)*.8+dust(dq+3.3,13.,.07)*.75+dust(dq+9.1,24.,.05)*.6)*(1.+E);
  lit+=mix(vec3(1.,.8,.55),mid,.35)*dd*band*(.65+.35*G);
  // The opening (S: seconds into it). Dark, then the mark locks at LOCK and everything is lit from there.
  float lt=S-LOCK; vec2 c=vec2(q.x-asp*.5,u.y-.5);
  float on=smoothstep(0.,1.3,lt);
  lit*=on;
  if(lt>0. && lt<4.){
    float fl=exp(-lt*3.2);
    lit+=mix(A,B,clamp(.5+c.x,0.,1.))*(exp(-abs(c.y)*90.)*exp(-abs(c.x)*(1.1+3.*fl))*fl*1.6+exp(-length(c)*4.5)*fl*1.1);
    float ring=length(c)-lt*.75; lit+=mix(B,A,clamp(.5+c.y,0.,1.))*exp(-ring*ring*900.)*exp(-lt*2.6)*.5;
    lit+=mix(vec3(1.),mix(A,B,u.x),.35)*(burst(c,70.,lt)+burst(c.yx*vec2(1.,-1.),110.,lt)+burst(-c,160.,lt)*.7);
  }
  col=mix(L>.5?BG:BG*.12,col,max(on,exp(-max(lt,0.)*2.)*step(0.,lt)*.5));
  // On a light page light is ink: it stains instead of adding.
  col=L>.5 ? mix(col,mid,clamp(dot(lit,vec3(.34))*.8,0.,.6)) : col+lit*(1.-col*.55);
  col+=(h(gl_FragCoord.xy+fract(T))-.5)/160.;
  gl_FragColor=vec4(col,1.);
}`;

const FPS = 30;
const rgb = (css: string): [number, number, number] => {
  const c = document.createElement("canvas").getContext("2d");
  if (!c) return [0, 0, 0];
  c.fillStyle = css;
  c.fillRect(0, 0, 1, 1);
  const d = c.getImageData(0, 0, 1, 1).data;
  return [d[0] / 255, d[1] / 255, d[2] / 255];
};

export function ZunoField({ gate = false }: { gate?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef(gate ? 1 : 0);
  const redraw = useRef<() => void>(() => undefined);
  target.current = gate ? 1 : 0;
  useEffect(() => redraw.current(), [gate]);

  useEffect(() => {
    const el = canvas.current;
    const gl = el?.getContext("webgl", { antialias: false, alpha: false, depth: false, powerPreference: "low-power" });
    if (!el || !gl) return;
    const make = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const U = Object.fromEntries(["R", "T", "G", "L", "S", "E", "X", "BG", "A", "B"].map((n) => [n, gl.getUniformLocation(prog, n)]));

    const paint = () => {
      const cs = getComputedStyle(document.documentElement);
      const v = (n: string) => rgb(cs.getPropertyValue(n).trim());
      gl.uniform3fv(U.BG, v("--bg"));
      gl.uniform3fv(U.A, v("--mark-a"));
      gl.uniform3fv(U.B, v("--mark-b"));
      gl.uniform1f(U.L, document.documentElement.dataset.theme === "light" ? 1 : 0);
    };
    let g = target.current, raf = 0, last = 0, clock = 40;
    /** Seconds into the opening. Anything past its end is just the scene. */
    let since = document.documentElement.dataset.opening ? 0 : 99;
    // A push from the home screen: the light swells and rushes that way, then settles.
    let energy = 0, slide = 0, way = 1;
    const onPulse = (e: Event) => {
      const { power, dir } = (e as CustomEvent<{ power: number; dir: number }>).detail;
      energy = Math.max(energy, power);
      way = dir;
    };
    window.addEventListener(PULSE, onPulse);
    const draw = () => {
      gl.uniform1f(U.T, clock);
      gl.uniform1f(U.G, g);
      gl.uniform1f(U.S, since);
      gl.uniform1f(U.E, energy);
      gl.uniform1f(U.X, slide);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    // A machine that cannot keep up gets a coarser picture, which on something this soft hardly shows, and in the end a still one.
    // It must never hold up the page.
    let fit = 1, slow = 0, tired = false;
    const pace = (dt: number) => {
      slow = dt > 0.09 ? slow + 1 : Math.max(0, slow - 1);
      if (slow < 3) return;
      slow = 0;
      if (fit > 0.2) { fit /= 2; size(); } else tired = true;
    };
    const size = () => {
      const k = Math.min(1, 1100 / Math.max(1, el.clientWidth)) * fit;
      el.width = Math.max(1, Math.round(el.clientWidth * k));
      el.height = Math.max(1, Math.round(el.clientHeight * k));
      gl.viewport(0, 0, el.width, el.height);
      gl.uniform2f(U.R, el.width, el.height);
      draw();
    };
    const html = document.documentElement;
    // The opening is three seconds long and the first thing anybody sees: it plays on slow machines too.
    const still = () => tired || isReducedMotion() || html.dataset.motion === "off";
    /** The page has been slowed down by itself: a quarter of the picture, half as often. On something this soft it hardly shows. */
    const eased = () => html.dataset.motionAuto === "still" && !html.dataset.opening && since > 5;
    const loop = (t: number) => {
      raf = 0;
      if (still()) {
        g = target.current;
        since = 99;
        draw();
        return; // `redraw` starts it again when a setting changes
      }
      raf = requestAnimationFrame(loop);
      if (document.hidden || "vt" in html.dataset || "launching" in html.dataset) { last = t; return; }
      const dt = (t - last) / 1000;
      if (dt < (eased() ? 2 : 1) / FPS - 0.004) return;
      if (eased() && fit > 0.5) { fit = 0.5; size(); }
      if (last) pace(eased() ? dt / 2 : dt);
      last = t;
      clock += Math.min(0.1, dt);
      const opening = html.dataset.opening;
      const d = Math.min(0.1, dt);
      slide += way * energy * d * 0.55;
      clock += energy * d * 2.5;
      energy *= Math.exp(-d * 1.7);
      // A skipped opening runs out quickly; it never jumps.
      since = opening === "done" ? 99 : opening && since >= 99 ? 0 : opening === "0" ? 0 : since + Math.min(0.5, dt) * (opening ? Number(opening) : 3);
      g += (target.current - g) * (1 - Math.exp(-Math.min(0.1, dt) * (html.dataset.opening ? 40 : 3.2)));
      draw();
    };
    const go = () => { if (!raf) raf = requestAnimationFrame(loop); };
    redraw.current = go;
    paint();
    // One small picture first, waited for, to see what this machine can do. A full one asked of a slow one
    // would hold up everything else before a single frame has come back to be timed.
    const trial = () => {
      el.width = 160;
      el.height = 90;
      gl.viewport(0, 0, 160, 90);
      gl.uniform2f(U.R, 160, 90);
      const px = new Uint8Array(4), once = () => { draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
      once(); // the first one also builds the program
      const from = performance.now();
      once();
      once();
      return (performance.now() - from) / 2;
    };
    const cost = trial();
    // The full picture is some fifty times as big.
    fit = cost < 1.5 ? 1 : cost < 4 ? 0.5 : 0.25;
    tired = cost > 14;
    size();
    go();
    const ro = new ResizeObserver(size);
    ro.observe(el);
    const seen = new MutationObserver(() => { paint(); draw(); go(); });
    seen.observe(html, { attributes: true, attributeFilter: ["data-theme", "data-skin", "data-motion", "data-motion-auto", "data-opening"] });
    return () => {
      window.removeEventListener(PULSE, onPulse);
      cancelAnimationFrame(raf);
      ro.disconnect();
      seen.disconnect();
      redraw.current = () => undefined;
      // Not loseContext(): React may hand this same canvas to the next mount.
      gl.deleteProgram(prog);
    };
  }, []);

  return (
    <div className="zf" data-gate={gate || undefined}>
      <canvas ref={canvas} className="zf-canvas" />
      <div className="zf-mark"><ZunoMark size={48} /></div>
    </div>
  );
}
