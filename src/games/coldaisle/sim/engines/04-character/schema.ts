import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "04-character";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Character Creator",
  wave: 2,
  status: "scaffold",
  startEra: 1,
};

export type CharacterSex = "M" | "F";

export interface CharacterState {
  name: string;
  sex: CharacterSex;
  companyName: string;
  backstoryId: string;
}

export function createDefaultCharacterState(): CharacterState {
  return {
    name: "",
    sex: "M",
    companyName: "",
    backstoryId: "garage-founder",
  };
}
