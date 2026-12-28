/** The staff's one line for the screen you are on, with a way to act on it. Put away, it stays away until it has something new to say. */
import { Lightbulb, X } from "lucide-react";
import { useState } from "react";
import { useGm } from "../screens/ui";
import { parseRoute } from "./nav";
import { noteFor } from "./notes";
import { Btn } from "./parts";

const away = new Set<string>();
export function NoteBar({ route }: { route: string }) {
  const { c, go, openPlayer } = useGm();
  const [, again] = useState(0);
  const { id } = parseRoute(route), n = noteFor(c, id);
  // The notes were written about clubs. At a school only the ones that hold there are said.
  if (!n || away.has(n.text) || (c.level === "college" && n.act === "Playoff picture") || (c.level && /\b(owner|free agency|cap|trade|club|contract|draft|ticket|market|mood is)\b|\$/i.test(`${n.text} ${n.act ?? ""}`))) return null;
  return (
    <aside className="gx-note" aria-label="From your staff">
      <Lightbulb size={18} aria-hidden="true" />
      <p>{n.text}</p>
      {n.act && n.go && <Btn small onClick={() => (n.go!.startsWith("player:") ? openPlayer(Number(n.go!.slice(7))) : go(n.go!))}>{n.act}</Btn>}
      <button type="button" className="gx-note-x" aria-label="Put this note away" onClick={() => { away.add(n.text); again((x) => x + 1); }}><X size={16} aria-hidden="true" /></button>
    </aside>
  );
}
