/** The moments of the film (field3d/pulse.ts), passed on to whichever channel is on, at the instant they are on the screen. */
type Ear = (worth: number, side: 0 | 1) => void;
const ears = new Set<Ear>();
export const felt = (worth: number, side: 0 | 1) => ears.forEach((f) => f(worth, side));
export const listen = (f: Ear) => { ears.add(f); return () => void ears.delete(f); };
