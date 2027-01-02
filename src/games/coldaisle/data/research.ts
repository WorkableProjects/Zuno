/**
 * Research table for Release 0.1: eras 1 and 2 (8 rows total).
 * Costs, effects and tags come straight from economy/progress.ts (RESEARCH_BUDGET).
 */
import { RESEARCH_BUDGET } from "../economy/progress";
import type { ResearchDef } from "../types";

const earlyResearch = RESEARCH_BUDGET.filter((r) => r.era <= 2);

const META: readonly { readonly id: string; readonly name: string; readonly text: string }[] = [
  { id: "res-1-0", name: "Small Batching", text: "Group waiting prompts together so serving runs faster." },
  { id: "res-1-1", name: "Cleaner Updates", text: "Cut wasted steps between guesses to speed up training." },
  { id: "res-1-2", name: "Faster Scrapers", text: "Pull fresh text from saved links with less idle time." },
  { id: "res-1-3", name: "Clearer Output", text: "Trim broken letter tails so more readers come back." },
  { id: "res-2-0", name: "Request Queuing", text: "Order short and long prompts neatly for steady throughput." },
  { id: "res-2-1", name: "Weight Decay", text: "Keep training numbers steady so runs converge sooner." },
  { id: "res-2-2", name: "Duplicate Filter", text: "Skip repeated paragraphs when gathering raw text." },
  { id: "res-2-3", name: "Sample Cards", text: "Publish honest example outputs that bring extra demand." },
];

export const RESEARCH: readonly ResearchDef[] = earlyResearch.map((row, i) => ({
  id: META[i].id,
  name: META[i].name,
  text: META[i].text,
  era: row.era,
  cost: row.cost,
  needs: row.index === 0 ? [] : [META[i - 1].id],
  effects: row.effects,
  ...(row.tag ? { tag: row.tag } : {}),
}));
