/** Memory a model takes. In its own file because hardware is sized by it. */
import type { Precision } from "../types";

/** GB for a million parameters at 16 bits: 2 MB. */
export const GB_PER_PM = 0.002;
/** Training keeps gradients and optimizer state beside the model. */
export const TRAIN_MEMORY = 4;
/** Machines that train one model swap all of its training memory in this many seconds. */
export const SYNC_S = 10;

export const holdGB = (pM: number, precision: Precision = 16): number => (pM * GB_PER_PM * precision) / 16;
export const trainGB = (pM: number): number => pM * GB_PER_PM * TRAIN_MEMORY;
/** GB/s between machines while a model trains. */
export const syncNeed = (pM: number): number => trainGB(pM) / SYNC_S;
/** GB/s to serve from a model spread over machines: a tenth of that. */
export const serveSync = (pM: number, precision: Precision = 16): number => holdGB(pM, precision) / SYNC_S / 2.5;
/** Two checkpoints are kept, TB. */
export const checkpointTB = (pM: number): number => (2 * holdGB(pM)) / 1_000;
/** The largest model this much linked memory can train, pM. */
export const largestTrainable = (memoryGB: number): number => memoryGB / (GB_PER_PM * TRAIN_MEMORY);
