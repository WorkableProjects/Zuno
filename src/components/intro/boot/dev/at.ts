/** window.__at(seconds) draws the startup at that moment. ?plain=1 draws it without WebGL, ?extra=❄️ adds the sign of a day. */
import "../../../../styles/tokens.css";
import { sceneAt, type Look } from "../beats";
import { atlas, glPainter, plainPainter } from "../draw";

const q = new URLSearchParams(location.search), el = document.querySelector("canvas")!, art = atlas(q.get("extra") ?? "");
const p = (q.has("plain") ? plainPainter(el, art) : glPainter(el, art))!;
p.size();
const u = innerHeight / 2, look: Look = { aspect: innerWidth / innerHeight, a: [1, 0.54, 0.4], b: [0.66, 0.58, 1], ink: [1, 1, 1], from: [0.2, -0.3], special: q.has("extra"), few: q.has("plain"), home: { mark: [(54 - innerWidth / 2) / u, (innerHeight / 2 - 42) / u, 28 / u], word: [(76 - innerWidth / 2) / u, (innerHeight / 2 - 42) / u, 18 / u] } };
Object.assign(window, { __at: (t: number) => p.draw(sceneAt(t, look)), __art: () => art.toDataURL() });
