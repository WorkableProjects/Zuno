/** Every set of release notes in docs/release-notes, bundled as they stand there. Newest first. */
const FILES = import.meta.glob("../../docs/release-notes/*.md", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

export interface ReleaseNote {
  /** File name without .md, e.g. "10.0" or "10.0.1". */
  id: string;
  /** The file's first heading, without the "Release notes:" lead-in where it has one. */
  title: string;
  body: string;
}

/** Newest first: 10.0.1, 10.0, 9.5, ..., 5.0, and anything without a number last. */
function rank(id: string): number {
  const m = /^(\d+)\.(\d+)(?:\.(\d+))?$/.exec(id);
  return m ? Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3] ?? 0) : -1;
}

export const RELEASE_NOTES: ReleaseNote[] = Object.entries(FILES)
  .map(([path, body]) => {
    const id = (path.split("/").pop() ?? path).replace(/\.md$/, "");
    const first = /^#\s+(.+)$/m.exec(body)?.[1].trim();
    return { id, title: first ? first.replace(/^Release notes:\s*/i, "") : id, body };
  })
  .sort((a, b) => rank(b.id) - rank(a.id) || a.id.localeCompare(b.id));
