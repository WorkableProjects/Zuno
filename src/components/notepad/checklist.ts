/** Checklist lines in a note: "- [ ] text" is open, "- [x] text" is done. */
export interface ChecklistItem {
  /** Zero-based line number in the note. */
  line: number;
  checked: boolean;
  label: string;
}

const ITEM = /^(\s*[-*]\s*)\[([ xX])\](?:\s+(.*))?$/;

export function parseChecklist(text: string): ChecklistItem[] {
  const out: ChecklistItem[] = [];
  text.split("\n").forEach((raw, line) => {
    const m = ITEM.exec(raw.replace(/\r$/, ""));
    if (m) out.push({ line, checked: m[2] !== " ", label: (m[3] ?? "").trim() });
  });
  return out;
}

/** Flips one checklist line and leaves every other line untouched. */
export function toggleChecklistLine(text: string, line: number): string {
  const lines = text.split("\n");
  const raw = lines[line];
  if (raw === undefined) return text;
  const m = ITEM.exec(raw.replace(/\r$/, ""));
  if (!m) return text;
  lines[line] = raw.replace(/\[([ xX])\]/, m[2] === " " ? "[x]" : "[ ]");
  return lines.join("\n");
}

/** Adds an empty open item on a new line at the end of the note. */
export function appendChecklistItem(text: string): string {
  return `${text}${text === "" || text.endsWith("\n") ? "" : "\n"}- [ ] `;
}
