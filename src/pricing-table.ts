/**
 * Default Anthropic pricing table — USD per million tokens (MTok).
 *
 * ⚠️ Snapshot taken 2026-05 from Anthropic's public pricing page. Prices change.
 * For production use, pass your own `ModelPricing` override and verify against
 * https://docs.anthropic.com/en/docs/about-claude/pricing.
 *
 * Cache pricing assumes the 5-minute ephemeral cache:
 *   - cacheWrite = 1.25× input
 *   - cacheRead  = 0.10× input
 *
 * For the 1-hour cache (Opus / Sonnet only): cacheWrite = 2× input.
 */

import type { ModelPricing } from "./types.js";

export const ANTHROPIC_PRICING: Record<string, ModelPricing> = {
  // Claude Opus 4.7
  "claude-opus-4-7": {
    input: 15,
    output: 75,
    cacheWrite: 18.75,
    cacheRead: 1.5,
  },

  // Claude Sonnet 4.6
  "claude-sonnet-4-6": {
    input: 3,
    output: 15,
    cacheWrite: 3.75,
    cacheRead: 0.3,
  },

  // Claude Haiku 4.5
  "claude-haiku-4-5": {
    input: 0.8,
    output: 4,
    cacheWrite: 1,
    cacheRead: 0.08,
  },
  "claude-haiku-4-5-20251001": {
    input: 0.8,
    output: 4,
    cacheWrite: 1,
    cacheRead: 0.08,
  },

  // Legacy / older — for users still on these
  "claude-3-5-sonnet-latest": {
    input: 3,
    output: 15,
    cacheWrite: 3.75,
    cacheRead: 0.3,
  },
  "claude-3-5-haiku-latest": {
    input: 0.8,
    output: 4,
    cacheWrite: 1,
    cacheRead: 0.08,
  },
  "claude-3-opus-latest": {
    input: 15,
    output: 75,
    cacheWrite: 18.75,
    cacheRead: 1.5,
  },
};

/**
 * Best-effort model alias resolution.
 *
 * Strips date suffixes (`-20251001`) and `-latest` to find a base model entry.
 * E.g. `claude-opus-4-7-20260301` → looks up `claude-opus-4-7`.
 */
export function resolveModelAlias(
  model: string,
  table: Record<string, ModelPricing> = ANTHROPIC_PRICING,
): ModelPricing | undefined {
  if (table[model]) return table[model];

  // Strip trailing date (-YYYYMMDD)
  const stripped = model.replace(/-\d{8}$/, "");
  if (table[stripped]) return table[stripped];

  // Strip -latest
  const noLatest = model.replace(/-latest$/, "");
  if (table[noLatest]) return table[noLatest];

  return undefined;
}
