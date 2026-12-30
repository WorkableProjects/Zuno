import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "24-asset-attribution";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Asset Attribution",
  wave: 5,
  status: "scaffold",
  startEra: 1,
};

export type AssetLicense = "CC0" | "CC-BY-4.0" | "CC-BY-3.0" | "MIT";

export interface AssetAttributionEntry {
  assetId: string;
  title: string;
  author: string;
  license: AssetLicense;
  sourceUrl: string;
}

export interface AssetAttributionState {
  entries: AssetAttributionEntry[];
}

export function serializeCreditsJson(state: AssetAttributionState): string {
  return JSON.stringify(
    {
      version: 1,
      assets: [...state.entries],
    },
    null,
    2,
  );
}

export function createDefaultAssetAttributionState(): AssetAttributionState {
  return {
    entries: [],
  };
}
