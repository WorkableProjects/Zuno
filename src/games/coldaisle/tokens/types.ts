/** Inline capability icons written as :id: in any game string. */
import type { ComponentType } from "react";

export type TokenId =
  | "imageGen" | "speech" | "video" | "reason" | "agent" | "gpu" | "heat" | "power"
  | "chat" | "translation" | "code" | "math" | "computer" | "files" | "vision" | "audio" | "music"
  | "search" | "memory" | "science" | "tools" | "robot" | "world" | "safety" | "speed";

export interface TokenIconProps {
  /** Pixels, square. Drawn in currentColor. */
  size: number;
}
export interface TokenDemoProps {
  seed: number;
  /** How far the demo has run, 0..steps. */
  step: number;
  size: number;
}

export interface TokenDef {
  /** Plain words, also read by screen readers and shown outside the game. */
  label: string;
  Icon: ComponentType<TokenIconProps>;
  Demo: ComponentType<TokenDemoProps>;
  /** Steps in one run of the demo. */
  steps: number;
}

export type TokenPiece = { kind: "text"; text: string } | { kind: "token"; id: TokenId };

export interface ParsedTokens {
  pieces: TokenPiece[];
  /** Names between colons that are no token; a test fails on any. */
  unknown: string[];
}

export type ParseTokens = (text: string) => ParsedTokens;
