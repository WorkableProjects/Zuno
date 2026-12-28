/** The coin of the toss, in 3D: a club on each side. It goes up turning, and stops with the winner to the camera. */
import * as THREE from "three";
import type { Team } from "../../gmTypes";
import { drawCrest } from "../../field3d/paint";
import type { Extra } from "./StarStage";

/** When it leaves the ground, and when it has stopped. */
export const TOSS_AT = 1.5, LANDS_AT = 4;
export function coinOf(winner: Team, loser: Team) {
  return (scene: THREE.Scene): Extra => {
    const face = (t: Team) => {
      const el = document.createElement("canvas"); el.width = el.height = 512;
      const tex = new THREE.CanvasTexture(el); tex.colorSpace = THREE.SRGBColorSpace; tex.center.set(0.5, 0.5); tex.rotation = Math.PI; tex.anisotropy = 4;
      const paint = () => {
        const c = el.getContext("2d")!, g = c.createRadialGradient(200, 170, 30, 256, 256, 300); g.addColorStop(0, "#fffdf2"); g.addColorStop(0.6, "#e6d9ab"); g.addColorStop(1, "#b08a3c");
        c.fillStyle = g; c.fillRect(0, 0, 512, 512); c.strokeStyle = "#8a6726"; c.lineWidth = 12; c.beginPath(); c.arc(256, 256, 232, 0, 7); c.stroke(); c.fillStyle = "#8a6726"; for (let i = 0; i < 60; i++) { const a = (i * Math.PI) / 30; c.beginPath(); c.arc(256 + Math.cos(a) * 214, 256 + Math.sin(a) * 214, 4, 0, 7); c.fill(); }
        drawCrest(c, t, 256, 256, 300); tex.needsUpdate = true;
      };
      paint(); return { tex, paint };
    };
    const a = face(winner), b = face(loser), geo = new THREE.CylinderGeometry(0.62, 0.62, 0.075, 72), rim = new THREE.MeshStandardMaterial({ color: "#e0b04a", metalness: 0.85, roughness: 0.25 }), top = new THREE.MeshStandardMaterial({ map: a.tex, metalness: 0.25, roughness: 0.35 }), low = new THREE.MeshStandardMaterial({ map: b.tex, metalness: 0.25, roughness: 0.35 });
    const coin = new THREE.Mesh(geo, [rim, top, low]), turn = new THREE.Group(); coin.rotation.z = -Math.PI / 2; turn.add(coin); scene.add(turn);
    let n = 0;
    return {
      tick: (s) => {
        // The clubs' pictures may arrive after the first drawing.
        if (++n % 25 === 0 && n < 110) { a.paint(); b.paint(); }
        const u = Math.min(1, Math.max(0, (s - TOSS_AT) / (LANDS_AT - TOSS_AT))), e = 1 - (1 - u) ** 1.8, rest = Math.max(0, s - LANDS_AT);
        const bump = rest > 0 && rest < 0.5 ? 0.16 * Math.sin((rest / 0.5) * Math.PI) : 0, wait = s < TOSS_AT ? Math.sin(s * 2) * 0.05 : 0;
        turn.position.set(0.7, 1.35 + wait + 2.5 * u * (1 - u) * 2 + 0.35 * u, 0);
        // Before it goes up it turns slowly on its edge; in the air it flips end over end and ends on the winner.
        turn.rotation.set(0, s < TOSS_AT ? s * 1.6 : (1 - u) * TOSS_AT * 1.6 + (u >= 1 ? 0.16 * Math.sin(rest * 1.5) : 0), u < 1 ? e * Math.PI * 16 : 0);
        turn.scale.setScalar((1 + bump) * Math.min(1, 0.2 + s * 2));
      },
      dispose: () => { for (const x of [geo, rim, top, low, a.tex, b.tex]) x.dispose(); },
    };
  };
}
