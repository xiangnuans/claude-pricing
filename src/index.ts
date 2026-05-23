/**
 * claude-pricing
 *
 * Calculate and track Claude API costs from token usage.
 * Bundled pricing table + custom overrides. Zero dependencies.
 */

export { calculateCost, formatUSD, type CalculateCostOptions } from "./calculate.js";
export { CostTracker, type CostTrackerOptions } from "./tracker.js";
export { ANTHROPIC_PRICING, resolveModelAlias } from "./pricing-table.js";

export type {
  CostBreakdown,
  CostEntry,
  ModelPricing,
  ModelSummary,
  TokenUsage,
} from "./types.js";
