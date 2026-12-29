/** One entry per inline capability token: plain label, drawn icon, live demo and its step count. */
import { DEMOS, DEMO_STEPS } from "./demos";
import { ICONS } from "./icons";
import type { TokenDef, TokenId } from "./types";

const LABELS: Record<TokenId, string> = {
  imageGen: "Image generation",
  speech: "Speech",
  video: "Video",
  reason: "Reasoning",
  agent: "Agent",
  gpu: "GPU",
  heat: "Heat",
  power: "Power",
  chat: "Chat",
  translation: "Translation",
  code: "Code",
  math: "Math",
  computer: "Computer",
  files: "Files",
  vision: "Vision",
  audio: "Audio",
  music: "Music",
  search: "Search",
  memory: "Memory",
  science: "Science",
  tools: "Tools",
  robot: "Robot",
  world: "World",
  safety: "Safety",
  speed: "Speed",
};

export const TOKENS = Object.fromEntries(
  (Object.keys(LABELS) as TokenId[]).map((id) => [id, {
    label: LABELS[id],
    Icon: ICONS[id],
    Demo: DEMOS[id],
    steps: DEMO_STEPS,
  } satisfies TokenDef]),
) as Record<TokenId, TokenDef>;
