/**
 * A team logo from a picture on the web or on this device. The picture is fetched once, trimmed, shrunk and kept inside the
 * save, so it still shows offline and when the page it came from is gone.
 */
export interface LogoImage {
  /** Where it came from. Only shown; never fetched again. */
  src?: string;
  /** The picture itself, as a small data link. */
  data: string;
}
const SIDE = 256;
/** About 150 kB. Bigger pictures are shrunk until they fit. */
const MOST = 200_000;
/** The real clubs' logos come with the game, so a save only names the file. */
const SHIPPED = /^nfl\/[A-Z0-9]{2,5}\.webp$/;
export const pictureUrl = (l: LogoImage): string => (SHIPPED.test(l.data) ? `${import.meta.env?.BASE_URL ?? "/"}${l.data}` : l.data);
const OK = /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/]+=*$/;

/** Reads a logo picture from a save or a form. Null when it is not one. */
export function readLogoImage(v: unknown): LogoImage | null {
  const x = v as Partial<LogoImage> | null;
  if (!x || typeof x !== "object" || typeof x.data !== "string" || x.data.length > MOST || !(OK.test(x.data) || SHIPPED.test(x.data))) return null;
  const src = typeof x.src === "string" ? webLink(x.src) : null;
  return { data: x.data, ...(src ? { src } : {}) };
}
/** The link tidied up, or null when it does not point at a page on the web. */
export function webLink(text: string): string | null {
  try {
    const u = new URL(text.trim());
    return u.protocol === "https:" && u.href.length <= 600 && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
}

const cache = new Map<string, HTMLImageElement>();
const waiting = new Set<Promise<unknown>>();
/** The picture ready to draw. The first call starts loading it; `logosReady` waits for that. */
export function logoPicture(l: LogoImage | undefined): HTMLImageElement | null {
  if (!l || typeof Image === "undefined") return null;
  let img = cache.get(l.data);
  if (!img) {
    if (cache.size > 80) cache.clear();
    img = new Image();
    img.src = pictureUrl(l);
    cache.set(l.data, img);
    const done: Promise<unknown> = img.decode().catch(() => undefined).finally(() => waiting.delete(done));
    waiting.add(done);
  }
  return img;
}
export const logosReady = (): Promise<unknown> => Promise.all([...waiting]);
/** Draws it inside a square centred on x, y, keeping its shape. */
export function drawPicture(g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, size: number) {
  if (!img.complete || !img.naturalWidth) return;
  const k = size / Math.max(img.naturalWidth, img.naturalHeight);
  g.drawImage(img, x - (img.naturalWidth * k) / 2, y - (img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
}

/** Makes one flat colour round the outside see-through, working in from the edges so the same colour inside the logo stays. */
function clearEdges(d: ImageData) {
  const { data: p, width: w, height: h } = d;
  const at = (x: number, y: number) => (y * w + x) * 4;
  const corners = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)];
  if (corners.some((i) => p[i + 3] < 200)) return; // it already has a clear background
  const [r, g, b] = [p[0], p[1], p[2]];
  const near = (i: number, far: number) => Math.abs(p[i] - r) + Math.abs(p[i + 1] - g) + Math.abs(p[i + 2] - b) < far;
  if (corners.filter((i) => near(i, 40)).length < 3) return;
  const seen = new Uint8Array(w * h);
  const todo: number[] = [];
  for (let x = 0; x < w; x++) todo.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) todo.push(y * w, y * w + w - 1);
  while (todo.length) {
    const n = todo.pop()!;
    if (seen[n]) continue;
    seen[n] = 1;
    if (!near(n * 4, 66)) continue;
    p[n * 4 + 3] = 0;
    const x = n % w;
    if (x) todo.push(n - 1);
    if (x < w - 1) todo.push(n + 1);
    if (n >= w) todo.push(n - w);
    if (n < w * (h - 1)) todo.push(n + w);
  }
}
/** Trims the empty border, shrinks it and packs it up. */
function pack(img: HTMLImageElement, clear: boolean): string {
  const k = Math.min(1, 512 / Math.max(img.naturalWidth || 512, img.naturalHeight || 512));
  const [w, h] = [Math.max(1, Math.round((img.naturalWidth || 512) * k)), Math.max(1, Math.round((img.naturalHeight || 512) * k))];
  const a = document.createElement("canvas");
  [a.width, a.height] = [w, h];
  const g = a.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h);
  if (clear) { clearEdges(d); g.putImageData(d, 0, 0); }
  let [x0, y0, x1, y1] = [w, h, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d.data[(y * w + x) * 4 + 3] > 12) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < x0) throw new Error("empty");
  const [bw, bh] = [x1 - x0 + 1, y1 - y0 + 1];
  for (const side of [SIDE, 192, 128]) {
    const z = Math.min(1, side / Math.max(bw, bh));
    const b = document.createElement("canvas");
    [b.width, b.height] = [Math.max(1, Math.round(bw * z)), Math.max(1, Math.round(bh * z))];
    const o = b.getContext("2d")!;
    o.imageSmoothingQuality = "high";
    o.drawImage(a, x0, y0, bw, bh, 0, 0, b.width, b.height);
    for (const type of ["image/png", "image/webp"]) { const out = b.toDataURL(type, 0.9); if (out.length <= MOST && OK.test(out)) return out; }
  }
  throw new Error("big");
}

export type Fetched = { ok: true; image: LogoImage } | { ok: false; reason: string };
const open = (url: string, remote: boolean) => new Promise<HTMLImageElement>((yes, no) => {
  const img = new Image();
  if (remote) { img.crossOrigin = "anonymous"; img.referrerPolicy = "no-referrer"; }
  const stop = window.setTimeout(() => no(new Error("slow")), 12000);
  img.onload = () => { window.clearTimeout(stop); yes(img); };
  img.onerror = () => { window.clearTimeout(stop); no(new Error("load")); };
  img.src = url;
});
/** Gets a logo from a link to a picture. */
export async function logoFromLink(text: string, clear = true): Promise<Fetched> {
  const url = webLink(text);
  if (!url) return { ok: false, reason: "Paste a full link that starts with https://" };
  try {
    return { ok: true, image: { src: url, data: pack(await open(url, true), clear) } };
  } catch (e) {
    const why = e instanceof Error ? e.message : "";
    if (why === "empty") return { ok: false, reason: "That picture is empty." };
    if (why === "slow") return { ok: false, reason: "That site took too long to answer. Try again, or save the picture and choose it from this device." };
    return { ok: false, reason: "That link is not a picture, or its site does not let other pages use it. Save the picture and choose it from this device instead." };
  }
}
/** Gets a logo from a file on this device. It never leaves it. */
export async function logoFromFile(file: File, clear = true): Promise<Fetched> {
  const url = URL.createObjectURL(file);
  try {
    return { ok: true, image: { data: pack(await open(url, false), clear) } };
  } catch {
    return { ok: false, reason: "That file is not a picture this browser can open." };
  } finally {
    URL.revokeObjectURL(url);
  }
}
