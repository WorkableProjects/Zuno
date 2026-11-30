import { useCallback, useState, type ReactNode } from "react";
import type { KwSave } from "../state/save";
import type { BattleRequest } from "./GameView";

/** Battle layer placeholder until the battle HUD lands (step 8): every battle resolves as a win. */
export function useBattleLayer(_save: KwSave | null, _autosave: (why: string) => void): { node: ReactNode; run: (r: BattleRequest) => Promise<"won" | "lost" | "fled" | "accord"> } {
  const [node] = useState<ReactNode>(null);
  const run = useCallback(async (_r: BattleRequest) => "won" as const, []);
  return { node, run };
}
