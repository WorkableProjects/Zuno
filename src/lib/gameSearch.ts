/** Case-insensitive subsequence test: every letter of q appears in s, in order. */
function subsequence(q: string, s: string): boolean {
  let i = 0;
  for (let j = 0; j < s.length && i < q.length; j++) if (s[j] === q[i]) i++;
  return i === q.length;
}

/**
 * Fuzzy-ish match. Every query token must hit the title or description, either as a substring
 * or (for tokens of 3+ letters) as a letter subsequence of a single word.
 */
export function matchesQuery(query: string, ...fields: string[]): boolean {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const hay = fields.join(" ").toLowerCase();
  const words = hay.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return tokens.every((t) => hay.includes(t) || (t.length >= 3 && words.some((w) => subsequence(t, w))));
}
