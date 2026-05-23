/**
 * `CostTracker` — accumulate per-call costs across a session.
 *
 * Useful for long-running agents, multi-step pipelines, or anywhere you want
 * a running budget total + per-model breakdown.
 */

import { calculateCost, type CalculateCostOptions } from "./calculate.js";
import type {
  CostBreakdown,
  CostEntry,
  ModelPricing,
  ModelSummary,
  TokenUsage,
} from "./types.js";

const EMPTY_BREAKDOWN: CostBreakdown = {
  input: 0,
  output: 0,
  cacheWrite: 0,
  cacheRead: 0,
  total: 0,
};

const EMPTY_USAGE: TokenUsage = {
  input_tokens: 0,
  output_tokens: 0,
};

export interface CostTrackerOptions {
  /** Pricing override applied to every `add()` call */
  pricing?: Record<string, ModelPricing>;

  /** Optional cost ceiling in USD; tracker emits a warning past this */
  budgetUSD?: number;

  /** Called when budget is exceeded (only fires once per add that crosses) */
  onBudgetExceeded?: (total: number, budget: number) => void;
}

export class CostTracker {
  private entries: CostEntry[] = [];
  private opts: CostTrackerOptions;
  private alertedBudget = false;

  constructor(opts: CostTrackerOptions = {}) {
    this.opts = opts;
  }

  /**
   * Record a single call and return its computed breakdown.
   */
  add(
    model: string,
    usage: TokenUsage,
    options: { label?: string; batch?: boolean } = {},
  ): CostBreakdown {
    const calcOpts: CalculateCostOptions = {
      pricing: this.opts.pricing,
      batch: options.batch,
    };
    const breakdown = calculateCost(model, usage, calcOpts);

    this.entries.push({
      model,
      usage,
      breakdown,
      timestamp: Date.now(),
      label: options.label,
    });

    this.checkBudget();
    return breakdown;
  }

  /**
   * Total cost across all entries.
   */
  total(): CostBreakdown {
    return this.entries.reduce<CostBreakdown>(
      (acc, e) => ({
        input: acc.input + e.breakdown.input,
        output: acc.output + e.breakdown.output,
        cacheWrite: acc.cacheWrite + e.breakdown.cacheWrite,
        cacheRead: acc.cacheRead + e.breakdown.cacheRead,
        total: acc.total + e.breakdown.total,
      }),
      { ...EMPTY_BREAKDOWN },
    );
  }

  /**
   * Per-model summary — call count, summed usage, summed cost.
   */
  byModel(): Record<string, ModelSummary> {
    const result: Record<string, ModelSummary> = {};

    for (const e of this.entries) {
      const summary = result[e.model] ?? {
        calls: 0,
        usage: { ...EMPTY_USAGE },
        breakdown: { ...EMPTY_BREAKDOWN },
      };

      summary.calls += 1;
      summary.usage.input_tokens += e.usage.input_tokens;
      summary.usage.output_tokens += e.usage.output_tokens;
      if (e.usage.cache_creation_input_tokens !== undefined) {
        summary.usage.cache_creation_input_tokens =
          (summary.usage.cache_creation_input_tokens ?? 0) + e.usage.cache_creation_input_tokens;
      }
      if (e.usage.cache_read_input_tokens !== undefined) {
        summary.usage.cache_read_input_tokens =
          (summary.usage.cache_read_input_tokens ?? 0) + e.usage.cache_read_input_tokens;
      }

      summary.breakdown.input += e.breakdown.input;
      summary.breakdown.output += e.breakdown.output;
      summary.breakdown.cacheWrite += e.breakdown.cacheWrite;
      summary.breakdown.cacheRead += e.breakdown.cacheRead;
      summary.breakdown.total += e.breakdown.total;

      result[e.model] = summary;
    }

    return result;
  }

  /** Number of recorded calls */
  get callCount(): number {
    return this.entries.length;
  }

  /** Read-only access to entries */
  getEntries(): readonly CostEntry[] {
    return this.entries;
  }

  /** Reset all state */
  reset(): void {
    this.entries = [];
    this.alertedBudget = false;
  }

  private checkBudget(): void {
    const budget = this.opts.budgetUSD;
    if (budget === undefined || this.alertedBudget) return;
    const total = this.total().total;
    if (total >= budget) {
      this.alertedBudget = true;
      this.opts.onBudgetExceeded?.(total, budget);
    }
  }
}
