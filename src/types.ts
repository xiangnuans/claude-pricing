/**
 * Token usage shape — compatible with `@anthropic-ai/sdk` and `claude-stream-collector`.
 */
export interface TokenUsage {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
}

/**
 * Pricing for a single model, in USD per million tokens (MTok).
 *
 * `cacheWrite` defaults to 1.25× input price (5-minute cache) when omitted.
 * `cacheRead` defaults to 0.1× input price (10% of input) when omitted.
 */
export interface ModelPricing {
  /** USD per million input tokens */
  input: number;

  /** USD per million output tokens */
  output: number;

  /** USD per million tokens for cache creation (write). Default: input × 1.25 */
  cacheWrite?: number;

  /** USD per million tokens for cache reads. Default: input × 0.1 */
  cacheRead?: number;
}

/**
 * Cost breakdown in USD.
 */
export interface CostBreakdown {
  input: number;
  output: number;
  cacheWrite: number;
  cacheRead: number;
  total: number;
}

/**
 * A single recorded entry in a `CostTracker`.
 */
export interface CostEntry {
  model: string;
  usage: TokenUsage;
  breakdown: CostBreakdown;
  timestamp: number;
  label?: string;
}

/**
 * Per-model aggregate stats in a tracker.
 */
export interface ModelSummary {
  calls: number;
  usage: TokenUsage;
  breakdown: CostBreakdown;
}
