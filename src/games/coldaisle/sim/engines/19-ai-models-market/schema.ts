import type { EngineId, EngineManifestEntry } from "../../schema";
import { log10 } from "../../math";

export const ENGINE_ID: EngineId = "19-ai-models-market";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "AI Models & Market",
  wave: 3,
  status: "scaffold",
  startEra: 1,
};

export interface MarketModelRef {
  readonly id: string;
  readonly name: string;
  readonly tier: "local" | "frontier";
}

export const MARKET_MODELS_2026: readonly MarketModelRef[] = [
  { id: "quinn", name: "Quinn", tier: "local" },
  { id: "mimo", name: "Mimo", tier: "local" },
  { id: "muse", name: "Muse", tier: "local" },
  { id: "gemini", name: "Gemini", tier: "frontier" },
  { id: "claude", name: "Claude", tier: "frontier" },
  { id: "chatgpt", name: "ChatGPT", tier: "frontier" },
];

export interface AiModelsMarketState {
  activeModelId: string | null;
  researchPoints: number;
  releasedModelIds: string[];
}

/**
 * Deterministic Intelligence Index formula:
 * II = 10 * log10(1 + pM) * dataQuality * progress + researchPoints
 */
export function intelligenceIndex(
  pM: number,
  dataQuality: number,
  progress: number,
  researchPoints: number,
): number {
  const safePM = pM > 0 ? pM : 0;
  return 10 * log10(1 + safePM) * dataQuality * progress + researchPoints;
}

export function createDefaultAiModelsMarketState(): AiModelsMarketState {
  return {
    activeModelId: null,
    researchPoints: 0,
    releasedModelIds: [],
  };
}
