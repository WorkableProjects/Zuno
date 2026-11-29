import type { GroupAnswer, SessionAction } from "./headbandsEngine";

export type Dispatch = (action: SessionAction) => void;

export const ANSWERS: Array<[GroupAnswer, string]> = [
  ["yes", "Yes"],
  ["no", "No"],
  ["almost", "Almost"],
  ["unsure", "Unsure"],
];
