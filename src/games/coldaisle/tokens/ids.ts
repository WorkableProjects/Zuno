/** The 25 inline capability tokens. Order is the display order on the dev page. */
import type { TokenId } from "./types";

/** `satisfies` makes a missing or extra id a compile error. */
export const TOKEN_IDS = {
  imageGen: true,
  speech: true,
  video: true,
  reason: true,
  agent: true,
  gpu: true,
  heat: true,
  power: true,
  chat: true,
  translation: true,
  code: true,
  math: true,
  computer: true,
  files: true,
  vision: true,
  audio: true,
  music: true,
  search: true,
  memory: true,
  science: true,
  tools: true,
  robot: true,
  world: true,
  safety: true,
  speed: true,
} as const satisfies Record<TokenId, true>;

export const TOKEN_ORDER = Object.keys(TOKEN_IDS) as TokenId[];

export function isTokenId(name: string): name is TokenId {
  return Object.prototype.hasOwnProperty.call(TOKEN_IDS, name);
}
