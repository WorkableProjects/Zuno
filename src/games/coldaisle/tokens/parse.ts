/** Split a game string into plain text and inline :token: references. */
import { isTokenId } from "./ids";
import type { ParsedTokens, ParseTokens, TokenPiece } from "./types";

/**
 * A token is a letter followed by letters or digits, between two colons, with no word character
 * touching either side. That leaves `10:30`, `a: b`, `note:foo:` and `::` as ordinary text, while
 * two tokens written back to back (`:gpu::heat:`) still parse as two.
 */
const TOKEN_RE = /(?<![A-Za-z0-9_]):([A-Za-z][A-Za-z0-9]*):(?![A-Za-z0-9_])/g;

export const parseTokens: ParseTokens = function parseTokens(text: string): ParsedTokens {
  const pieces: TokenPiece[] = [];
  const unknown: string[] = [];
  let from = 0;
  TOKEN_RE.lastIndex = 0;
  for (let m = TOKEN_RE.exec(text); m !== null; m = TOKEN_RE.exec(text)) {
    const name = m[1];
    const start = m.index + m[0].indexOf(":");
    if (start > from) pieces.push({ kind: "text", text: text.slice(from, start) });
    if (isTokenId(name)) pieces.push({ kind: "token", id: name });
    else {
      pieces.push({ kind: "text", text: text.slice(start, start + name.length + 2) });
      if (!unknown.includes(name)) unknown.push(name);
    }
    from = start + name.length + 2;
  }
  if (from < text.length) pieces.push({ kind: "text", text: text.slice(from) });
  return { pieces, unknown };
};
