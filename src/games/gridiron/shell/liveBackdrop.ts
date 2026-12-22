/** The live stadium for the menus. Loaded only once a backdrop is on screen, so three.js never joins the start-up code. */
import * as THREE from "three";
import { FIELD, type StadiumTeam } from "../field3d/look";
import { StadiumStage, type Spot } from "../field3d/menuStage";
import { mix, tonesOf } from "./theme";

export interface LiveOptions {
  home: StadiumTeam & { dome?: boolean };
  away?: StadiumTeam;
  spot: Spot;
  names: Array<{ name: string; num: number }>;
  banners: number[];
  /** The first picture is on the canvas. */
  onReady: () => void;
  /** The graphics card gave up. */
  onLost: () => void;
}

/** Championship banners on a cable behind the far end zone. */
function hang(years: number[], team: StadiumTeam): THREE.Group | null {
  const list = years.slice(-6);
  if (!list.length) return null;
  const t = tonesOf(team);
  const g = new THREE.Group();
  const W = 5.4, H = 8.6, gap = 7, x = FIELD.long + 13, top = 17.5;
  const span = (list.length - 1) * gap + W + 10;
  const steel = new THREE.MeshLambertMaterial({ color: "#8d9691" });
  const cable = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, span), steel);
  cable.position.set(x, top, FIELD.midZ);
  g.add(cable);
  for (const s of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, top + 0.6, 10), steel);
    pole.position.set(x, top / 2, FIELD.midZ + (s * span) / 2);
    g.add(pole);
  }
  list.forEach((year, i) => {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 408;
    const d = c.getContext("2d")!;
    const shape = () => { d.beginPath(); d.moveTo(6, 0); d.lineTo(250, 0); d.lineTo(250, 398); d.lineTo(128, 332); d.lineTo(6, 398); d.closePath(); };
    shape();
    d.fillStyle = t.solid; d.fill();
    d.lineWidth = 10; d.strokeStyle = t.trim; d.stroke();
    d.fillStyle = mix(t.solid, "#000000", 0.3); d.fillRect(11, 214, 234, 8);
    d.fillStyle = "#F2F4F1"; d.textAlign = "center";
    d.font = '700 44px "Saira Variable", "Arial Narrow", sans-serif'; d.fillText("CHAMPIONS", 128, 96, 214);
    d.font = '800 104px "Saira Variable", "Arial Narrow", sans-serif'; d.fillText(`${year}`, 128, 194, 214);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide }));
    m.position.set(x - 0.1, top - H / 2, FIELD.midZ + (i - (list.length - 1) / 2) * gap);
    m.rotation.y = -Math.PI / 2;
    g.add(m);
  });
  return g;
}

export class LiveBackdrop {
  readonly stage: StadiumStage;
  private cloth: THREE.Group | null = null;
  private sign = "";
  private wait = 0;
  constructor(readonly canvas: HTMLCanvasElement, private o: LiveOptions) {
    // Nothing but the camera moves the menus, so an idle screen draws nothing.
    this.stage = new StadiumStage(canvas, { home: o.home, away: o.away, dome: o.home.dome, seed: o.home.id, spot: o.spot, names: o.names, still: false, alive: false, onLost: o.onLost });
    this.setBanners(o.banners);
    // Shows itself once it has settled, never half-textured.
    const ready = () => { if (this.stage.drawn >= 3) o.onReady(); else { this.stage.invalidate(); this.wait = requestAnimationFrame(ready); } };
    this.wait = requestAnimationFrame(ready);
  }
  goTo(spot: Spot) { void this.stage.goTo(spot); }
  setNames(n: LiveOptions["names"]) { this.stage.setNames(n); }
  setBanners(years: number[]) {
    if (years.join() === this.sign) return;
    this.sign = years.join();
    if (this.cloth) this.stage.field.remove(this.cloth);
    this.cloth = hang(years, this.o.home);
    if (this.cloth) this.stage.field.add(this.cloth);
    this.stage.invalidate(0.2);
  }
  fly() { return this.stage.flyToKickoff(); }
  dispose() {
    cancelAnimationFrame(this.wait);
    const gl = this.stage.field.renderer;
    this.stage.dispose();
    // Browsers keep only a few graphics contexts; the game about to start needs one.
    gl.forceContextLoss();
  }
}
