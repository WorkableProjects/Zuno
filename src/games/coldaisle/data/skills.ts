/**
 * All 22 model skills. Thresholds, data amounts and compute needs come from economy/model.ts.
 */
import { SKILL_ERA, SKILL_IDS, skillNeed } from "../economy/model";
import type { DataKind, SkillDef, SkillId, SkillNeed } from "../types";

const SKILL_META: Readonly<Record<SkillId, { readonly name: string; readonly group: SkillDef["group"]; readonly dataKind: DataKind }>> = {
  chat: { name: "Chat", group: "talk", dataKind: "text" },
  translation: { name: "Translation", group: "talk", dataKind: "translation" },
  voice: { name: "Voice", group: "talk", dataKind: "speech" },
  code: { name: "Code", group: "build", dataKind: "code" },
  math: { name: "Math", group: "build", dataKind: "math" },
  computerUse: { name: "Computer Use", group: "build", dataKind: "actions" },
  files: { name: "Files", group: "takeIn", dataKind: "documents" },
  vision: { name: "Vision", group: "takeIn", dataKind: "image" },
  audio: { name: "Audio", group: "takeIn", dataKind: "audio" },
  imageGen: { name: "Image Generation", group: "make", dataKind: "image" },
  video: { name: "Video", group: "make", dataKind: "video" },
  music: { name: "Music", group: "make", dataKind: "music" },
  reasoning: { name: "Reasoning", group: "think", dataKind: "math" },
  webSearch: { name: "Web Search", group: "think", dataKind: "web" },
  memory: { name: "Memory", group: "think", dataKind: "documents" },
  science: { name: "Science", group: "think", dataKind: "science" },
  tools: { name: "Tools", group: "act", dataKind: "actions" },
  agents: { name: "Agents", group: "act", dataKind: "actions" },
  robotics: { name: "Robotics", group: "act", dataKind: "sensor" },
  worldModels: { name: "World Models", group: "act", dataKind: "video" },
  safety: { name: "Safety", group: "care", dataKind: "safety" },
  speed: { name: "Speed", group: "care", dataKind: "feedback" },
};

const levelNeed = (skill: SkillId, level: number): SkillNeed => {
  const b = skillNeed(skill, level);
  return {
    ii: b.ii,
    dataKind: SKILL_META[skill].dataKind,
    dataTB: b.dataTB,
    compute: b.compute,
  };
};

export const SKILLS: readonly SkillDef[] = SKILL_IDS.map((id) => ({
  id,
  name: SKILL_META[id].name,
  group: SKILL_META[id].group,
  era: SKILL_ERA[id],
  levels: [
    levelNeed(id, 1),
    levelNeed(id, 2),
    levelNeed(id, 3),
    levelNeed(id, 4),
    levelNeed(id, 5),
  ],
}));
