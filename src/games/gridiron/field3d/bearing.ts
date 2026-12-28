/** How a coach carries himself: his back and his head, bent over the way he stands or held straight. Done to a finished pose. */
import * as THREE from "three";
import { P } from "../sim/physics/body";

const UPPER = [P.chest, P.head, P.armL, P.foreL, P.handL, P.armR, P.foreR, P.handR, P.neck, P.collarL, P.collarR];
const [X, Q, T, AT] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3()];
/** `posture` runs from 0, stooped, to 4, bolt upright; 2 leaves him as he is. `parts` holds seven numbers for each part of him. */
export function bearing(parts: Float32Array, posture: number) {
  const by = (2 - posture) * 0.075;
  if (!by) return;
  const turn = (host: number, up: number, which: readonly number[], angle: number) => {
    const o = host * 7;
    Q.set(parts[o + 3], parts[o + 4], parts[o + 5], parts[o + 6]);
    AT.set(0, up, 0).applyQuaternion(Q).add(X.set(parts[o], parts[o + 1], parts[o + 2]));
    T.setFromAxisAngle(X.set(1, 0, 0).applyQuaternion(Q), angle);
    for (const i of which) {
      const p = i * 7;
      X.set(parts[p], parts[p + 1], parts[p + 2]).sub(AT).applyQuaternion(T).add(AT);
      Q.set(parts[p + 3], parts[p + 4], parts[p + 5], parts[p + 6]).premultiply(T);
      parts[p] = X.x; parts[p + 1] = X.y; parts[p + 2] = X.z; parts[p + 3] = Q.x; parts[p + 4] = Q.y; parts[p + 5] = Q.z; parts[p + 6] = Q.w;
    }
  };
  turn(P.chest, -0.1, UPPER, by);
  // His head comes forward and then up again, so that he still looks ahead.
  turn(P.chest, 0.12, [P.neck, P.head], by * 0.8);
  turn(P.head, -0.09, [P.head], -by * 1.5);
}
