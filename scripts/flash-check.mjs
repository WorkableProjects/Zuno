/**
 * Measures the startup for flashes, on the pictures it really draws: how much of the screen gets a tenth brighter and darker again
 * more than three times in one second (the general flash rule of WCAG 2.3.1; a fortieth of the screen is allowed here). Needs the
 * dev server and Playwright:  node scripts/flash-check.mjs [url]
 */
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const url = process.argv[2] ?? "http://localhost:5173/", LIMIT = 0.025;
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:320,height:180}});
await p.goto(url.replace(/\/$/,'')+'/src/components/intro/boot/dev/index.html');await p.waitForFunction('window.__at');
const r=await p.evaluate(async()=>{const c=document.querySelector('canvas'),g=c.getContext('webgl'),W=c.width,H=c.height,px=new Uint8Array(W*H*4),N=160*90;const lum=t=>{window.__at(t);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,px);const o=new Float32Array(N);for(let y=0;y<90;y++)for(let x=0;x<160;x++){const i=((Math.floor(y*H/90)*W+Math.floor(x*W/160))*4);const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};o[y*160+x]=.2126*f(px[i])+.7152*f(px[i+1])+.0722*f(px[i+2])}return o};
 // per pixel: count opposing swings of >=0.1 within each second; then area with >3 flashes
 const fps=30,T=4.6*fps;const lo=new Float32Array(N).fill(9),hi=new Float32Array(N).fill(-9),dir=new Int8Array(N),sw=Array.from({length:N},()=>[]);
 for(let k=0;k<T;k++){const L=lum(k/fps);for(let i=0;i<N;i++){const v=L[i];if(dir[i]>=0){if(v>hi[i])hi[i]=v;if(hi[i]-v>=.1){if(hi[i]>-8&&hi[i]-lo[i]>=.1)sw[i].push(k);dir[i]=-1;lo[i]=v}else if(lo[i]>v&&dir[i]===0)lo[i]=v}if(dir[i]<0){if(v<lo[i])lo[i]=v;if(v-lo[i]>=.1){sw[i].push(k);dir[i]=1;hi[i]=v}}else if(lo[i]===9)lo[i]=v}}
 let worst=0,at=0;for(let s=0;s<T;s+=5){let n=0;for(const a of sw){let c=0;for(const k of a)if(k>=s&&k<s+fps)c++;if(c>6)n++}if(n/N>worst){worst=n/N;at=s/fps}}
 let single=0;for(let s=0;s<T;s+=2){let n=0;for(const a of sw)if(a.some(k=>k>=s&&k<s+3))n++;single=Math.max(single,n/N)}return {much:worst,at,once:single}});await b.close();
console.log(`More than three flashes a second: ${(r.much*100).toFixed(2)}% of the screen (at ${r.at.toFixed(2)} s). Largest change at once: ${(r.once*100).toFixed(0)}%.`);
process.exit(r.much>LIMIT?1:0);
