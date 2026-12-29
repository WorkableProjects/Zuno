/**
 * 25 capability icons drawn for Cold Aisle on a 24 grid: 2 px stroke, square caps, the squared
 * corner of an enamelled equipment label, currentColor. Every outline is different so they read
 * at 14 px without relying on inner detail.
 */
import type { ComponentType, ReactNode } from "react";
import type { TokenIconProps, TokenId } from "./types";

function Svg({ size, children }: { size: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="square"
      strokeLinejoin="miter"
    >
      {children}
    </svg>
  );
}

function ImageGen({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <rect x="14" y="6" width="3" height="3" />
      <path d="M3 17l5-5 4 4 3-3 6 5" />
    </Svg>
  );
}
function Speech({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <path d="M3 4h18v12H9l-4 4v-4H3z" />
      <path d="M7 9h10M7 13h6" />
    </Svg>
  );
}
function Video({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M6 4v16M18 4v16M2 9h4M2 15h4M18 9h4M18 15h4" />
      <path d="M10 9l5 3-5 3z" />
    </Svg>
  );
}
function Reason({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <path d="M3 12l3-3 3 3-3 3z" />
      <path d="M9 12h4m0 0l3-6m-3 6l3 6" />
      <path d="M16 3l3 3-3 3-3-3z" />
      <path d="M16 15l3 3-3 3-3-3z" />
    </Svg>
  );
}
function Agent({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <rect x="8" y="8" width="8" height="8" rx="1" />
      <path d="M8 10H4V4M16 10h4V4M8 14H4v6M16 14h4v6" />
      <rect x="2" y="2" width="3" height="3" />
      <rect x="19" y="2" width="3" height="3" />
      <rect x="2" y="19" width="3" height="3" />
      <rect x="19" y="19" width="3" height="3" />
    </Svg>
  );
}
function Gpu({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <rect x="5" y="5" width="14" height="14" rx="2" />
      <rect x="9" y="9" width="6" height="6" />
      <path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" />
    </Svg>
  );
}
function Heat({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <path d="M6 17c-2-3 2-4 0-7s2-4 0-6" />
      <path d="M12 17c-2-3 2-4 0-7s2-4 0-6" />
      <path d="M18 17c-2-3 2-4 0-7s2-4 0-6" />
      <path d="M3 21h18" />
    </Svg>
  );
}
function Power({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <path d="M13 2L5 13h6l-1 9 9-12h-6z" />
    </Svg>
  );
}
function Chat({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <path d="M2 4h13v9H7l-3 3v-3H2z" />
      <path d="M9 11h13v7h-3v3l-3-3H9" />
    </Svg>
  );
}
function Translation({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <rect x="2" y="3" width="8" height="9" rx="1" />
      <path d="M4 6h4M6 6v4" />
      <rect x="14" y="3" width="8" height="9" rx="1" />
      <path d="M16 6h4M18 6v4M16 9h4" />
      <path d="M5 17h14M16 14l3 3-3 3M8 14L5 17l3 3" />
    </Svg>
  );
}
function Code({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <path d="M8 5L3 12l5 7M16 5l5 7-5 7M14 4l-4 16" />
    </Svg>
  );
}
function Math({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <path d="M20 4H5l7 8-7 8h15" />
    </Svg>
  );
}
function Computer({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M12 17v4M7 21h10" />
    </Svg>
  );
}
function Files({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <path d="M9 3h9v3M9 3v3H3v12" />
      <path d="M6 7h9l3 3v10H6z" />
      <path d="M15 7v3h3" />
    </Svg>
  );
}
function Vision({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <path d="M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7S5 17 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </Svg>
  );
}
function Audio({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <path d="M3 9h4l5-4v14l-5-4H3z" />
      <path d="M16 8a5 5 0 0 1 0 8" />
      <path d="M19 5a9 9 0 0 1 0 14" />
    </Svg>
  );
}
function Music({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <path d="M9 17V5l10-2v12" />
      <circle cx="6" cy="17" r="3" />
      <circle cx="16" cy="15" r="3" />
    </Svg>
  );
}
function Search({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <circle cx="10" cy="10" r="6" />
      <path d="M14.5 14.5L21 21" />
    </Svg>
  );
}
function Memory({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <rect x="2" y="6" width="20" height="9" rx="1" />
      <rect x="5" y="8" width="3" height="5" />
      <rect x="10" y="8" width="3" height="5" />
      <rect x="15" y="8" width="3" height="5" />
      <path d="M4 15v3M8 15v3M12 15v3M16 15v3M20 15v3" />
    </Svg>
  );
}
function Science({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <path d="M9 3h6M10 3v6L4 20h16l-6-11V3" />
      <path d="M7 15h10" />
      <circle cx="11" cy="18" r="1" />
    </Svg>
  );
}
function Tools({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <path d="M4 20l8-8" />
      <path d="M12 12l1-7 4-3M12 12l7 1 3-4" />
      <rect x="2" y="18" width="4" height="4" />
    </Svg>
  );
}
function Robot({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <path d="M12 2v3" />
      <rect x="11" y="1" width="2" height="2" />
      <rect x="4" y="5" width="16" height="12" rx="2" />
      <path d="M9 10h1M14 10h1M9 14h6" />
      <path d="M2 21h20M7 17v4M17 17v4" />
    </Svg>
  );
}
function World({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c-3 3-3 15 0 18M12 3c3 3 3 15 0 18" />
    </Svg>
  );
}
function Safety({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <path d="M12 2l9 4v6c0 5-4 8-9 10-5-2-9-5-9-10V6z" />
      <path d="M8 12l3 3 5-6" />
    </Svg>
  );
}
function Speed({ size }: TokenIconProps) {
  return (
    <Svg size={size}>
      <path d="M8 4l8 8-8 8M13 4l8 8-8 8" />
      <path d="M2 8h3M1 12h4M2 16h3" />
    </Svg>
  );
}

export const ICONS = {
  imageGen: ImageGen,
  speech: Speech,
  video: Video,
  reason: Reason,
  agent: Agent,
  gpu: Gpu,
  heat: Heat,
  power: Power,
  chat: Chat,
  translation: Translation,
  code: Code,
  math: Math,
  computer: Computer,
  files: Files,
  vision: Vision,
  audio: Audio,
  music: Music,
  search: Search,
  memory: Memory,
  science: Science,
  tools: Tools,
  robot: Robot,
  world: World,
  safety: Safety,
  speed: Speed,
} as const satisfies Record<TokenId, ComponentType<TokenIconProps>>;
