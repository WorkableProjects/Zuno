/** Dev only: every school's crest. */
import { createRoot } from "react-dom/client";
import { rngFor } from "../../gmRandom";
import type { Team } from "../../gmTypes";
import { schoolMark } from "../../rtg/marks";
import { COLLEGES, rollSchool } from "../../rtg/schools";
import { TeamLogo } from "../../screens/ui";

const r = rngFor(5, "dev"), hs = Array.from({ length: 40 }, () => rollSchool(r));
const Row = ({ list, level }: { list: ReadonlyArray<{ name: string; mascot: string; colors: [string, string] }>; level: "hs" | "college" }) => <div style={{ display: "grid", gridTemplateColumns: "repeat(20, 1fr)", gap: 6, padding: 8 }}>{list.map((s, i) => <figure key={i} style={{ margin: 0, textAlign: "center", color: "#fff", font: "10px sans-serif" }}><TeamLogo team={{ name: s.mascot, colors: s.colors, logo: { shape: "shield", glyph: s.mascot[0], design: schoolMark(s, level) } } as Team} size={78} /><br />{s.name} {s.mascot}</figure>)}</div>;
createRoot(document.getElementById("root")!).render(<><Row list={COLLEGES} level="college" /><Row list={hs} level="hs" /></>);
document.title = "ready";
