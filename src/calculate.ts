/**
 * Convert a `TokenUsage` record into a typed `CostBreakdown` (USD).
 */

import { ANTHROPIC_PRICING, resolveModelAlias } from "./pricing-table.js";
import type { CostBreakdown, ModelPricing, TokenUsage } from "./types.js";

const MILLION = 1_000_000;

export interface CalculateCostOptions {
  /**
   * Override the entire pricing table OR pass a single `ModelPricing` to use
   * regardless of `model`.
   */
  pricing?: Record<string, ModelPricing> | ModelPricing;

  /**
   * Apply Anthropic batch API discount (50% off both input and output).
   * Default: false
   */
  batch?: boolean;
}

/**
 * Calculate cost in USD for a single Claude API call.
 *
 * @example
 * ```ts
 * const cost = calculateCost("claude-opus-4-7", {
 *   input_tokens: 1000,
 *   output_tokens: 500,
 *   cache_read_input_tokens: 5000,
 * });
 * console.log(cost.total); // 0.0525
 * ```
 *
 * @example Custom pricing override
 * ```ts
 * const cost = calculateCost("my-fine-tuned-model", usage, {
 *   pricing: { input: 5, output: 20 },
 * });
 * ```
 */
export function calculateCost(
  model: string,
  usage: TokenUsage,
  options: CalculateCostOptions = {},
): CostBreakdown {
  const price = resolvePricing(model, options.pricing);
  if (!price) {
    const available = Object.keys(ANTHROPIC_PRICING).join(", ");
    throw new Error(
      `claude-pricing: no pricing for model "${model}". Available defaults: ${available}. Pass an explicit pricing override via options.pricing.`,
    );
  }

  const discount = options.batch ? 0.5 : 1;
  const cacheWritePrice = price.cacheWrite ?? price.input * 1.25;
  const cacheReadPrice = price.cacheRead ?? price.input * 0.1;

  const input = (usage.input_tokens * price.input * discount) / MILLION;
  const output = (usage.output_tokens * price.output * discount) / MILLION;
  const cacheWrite = ((usage.cache_creation_input_tokens ?? 0) * cacheWritePrice) / MILLION;
  const cacheRead = ((usage.cache_read_input_tokens ?? 0) * cacheReadPrice) / MILLION;

  return {
    input,
    output,
    cacheWrite,
    cacheRead,
    total: input + output + cacheWrite + cacheRead,
  };
}

function resolvePricing(
  model: string,
  override?: Record<string, ModelPricing> | ModelPricing,
): ModelPricing | undefined {
  if (override) {
    // Single ModelPricing — has `input` field directly
    if ("input" in override && typeof override.input === "number") {
      return override as ModelPricing;
    }
    // Custom table
    const table = override as Record<string, ModelPricing>;
    return resolveModelAlias(model, table) ?? table[model];
  }
  return resolveModelAlias(model);
}

/**
 * Format a cost amount as a USD string with reasonable precision.
 *
 * - amounts ≥ $1.00 → 2 decimals ($1.23)
 * - amounts ≥ $0.01 → 4 decimals ($0.0123)
 * - smaller → 6 decimals ($0.000123)
 */
export function formatUSD(amount: number): string {
  const abs = Math.abs(amount);
  let precision = 6;
  if (abs >= 1) precision = 2;
  else if (abs >= 0.01) precision = 4;
  return `$${amount.toFixed(precision)}`;
}
