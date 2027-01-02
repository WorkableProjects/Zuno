import { Fragment, useMemo } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { linkify } from "../../lib/socialCore";

/**
 * Plain text with math. `$...$` renders inline math, `$$...$$` renders display
 * math (KaTeX, trust off, so no HTML or links from the file). `\$` is a literal
 * dollar sign. Newlines become line breaks. Nothing else is interpreted.
 */
type Part = { kind: "text" | "inline" | "display"; value: string };

export function parseRichText(source: string): Part[] {
  const parts: Part[] = [];
  let buf = "";
  let i = 0;
  const flush = () => {
    if (buf) parts.push({ kind: "text", value: buf });
    buf = "";
  };
  while (i < source.length) {
    const ch = source[i];
    if (ch === "\\" && source[i + 1] === "$") {
      buf += "$";
      i += 2;
      continue;
    }
    if (ch === "$") {
      const display = source[i + 1] === "$";
      const open = display ? 2 : 1;
      const close = source.indexOf(display ? "$$" : "$", i + open);
      if (close > i + open) {
        flush();
        parts.push({ kind: display ? "display" : "inline", value: source.slice(i + open, close) });
        i = close + open;
        continue;
      }
    }
    buf += ch;
    i++;
  }
  flush();
  return parts;
}

function renderMath(tex: string, displayMode: boolean): string {
  return katex.renderToString(tex, { displayMode, throwOnError: false, trust: false, strict: "ignore", output: "html" });
}

export function RichText({ text, className }: { text: string; className?: string }) {
  const parts = useMemo(() => parseRichText(text), [text]);
  return (
    <span className={className}>
      {parts.map((p, i) =>
        p.kind === "text" ? (
          <Fragment key={i}>
            {p.value.split("\n").map((line, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {line}
              </Fragment>
            ))}
          </Fragment>
        ) : (
          <span key={i} className={p.kind === "display" ? "math-display" : "math-inline"} dangerouslySetInnerHTML={{ __html: renderMath(p.value, p.kind === "display") }} />
        ),
      )}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Message writing: **bold**, *italic*, `code`, ~~struck~~, links, and $math$ (above). One line at a time;
// nothing is HTML, and a link is made only of a real web address shown as itself.
export type InlinePart = { k: "text" | "bold" | "italic" | "strike" | "code"; t: string; kids?: InlinePart[] };
const INLINE_RE = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(~~[^~\n]+~~)|(\*[^*\n]+\*)|(_[^_\n]+_)/g;
const unescape = (s: string) => s.replace(/\\([*`~$_\\])/g, "$1");
/** Splits one line into its marked spans. Pure, so it can be tested without a page. */
export function parseInline(text: string, depth = 0): InlinePart[] {
  const out: InlinePart[] = [];
  let from = 0;
  for (const m of text.matchAll(INLINE_RE)) {
    if (m.index > from) out.push({ k: "text", t: unescape(text.slice(from, m.index)) });
    const [code, bold, strike, ital, under] = [m[1], m[2], m[3], m[4], m[5]];
    if (code) out.push({ k: "code", t: code.slice(1, -1) });
    else {
      const k = bold ? "bold" : strike ? "strike" : "italic";
      const inner = (bold ?? strike ?? ital ?? under).slice(k === "bold" ? 2 : k === "strike" ? 2 : 1, k === "bold" || k === "strike" ? -2 : -1);
      out.push({ k, t: inner, ...(depth < 2 ? { kids: parseInline(inner, depth + 1) } : {}) });
    }
    from = m.index + m[0].length;
  }
  if (from < text.length) out.push({ k: "text", t: unescape(text.slice(from)) });
  return out;
}
function Inline({ parts }: { parts: InlinePart[] }) {
  return <>{parts.map((p, i) => {
    if (p.k === "code") return <code key={i} className="md-code">{p.t}</code>;
    if (p.k === "bold") return <strong key={i}>{p.kids ? <Inline parts={p.kids} /> : p.t}</strong>;
    if (p.k === "italic") return <em key={i}>{p.kids ? <Inline parts={p.kids} /> : p.t}</em>;
    if (p.k === "strike") return <s key={i}>{p.kids ? <Inline parts={p.kids} /> : p.t}</s>;
    return <Fragment key={i}>{linkify(p.t).map((b, j) => ("href" in b ? <a key={j} href={b.href} target="_blank" rel="noopener noreferrer nofollow ugc" title={b.href}>{b.t.length > 60 ? `${b.t.slice(0, 58)}\u2026` : b.t}</a> : <span key={j}>{b.t}</span>))}</Fragment>;
  })}</>;
}
/** A chat message as written: marks and math, links saying where they go, lines kept. */
export function MessageText({ text }: { text: string }) {
  const parts = useMemo(() => parseRichText(text), [text]);
  return (
    <span className="md-text">
      {parts.map((p, i) => p.kind === "text" ? (
        <Fragment key={i}>{p.value.split("\n").map((line, j) => <Fragment key={j}>{j > 0 && <br />}{line ? <Inline parts={parseInline(line)} /> : null}</Fragment>)}</Fragment>
      ) : (
        <span key={i} className={p.kind === "display" ? "math-display" : "math-inline"} dangerouslySetInnerHTML={{ __html: renderMath(p.value, p.kind === "display") }} />
      ))}
    </span>
  );
}

/** Image attached to a clue or answer. src is an https or data URL already validated. */
export function ClueImage({ src, alt }: { src: string; alt: string }) {
  return <img className="clue-image" src={src} alt={alt} loading="eager" decoding="async" />;
}
