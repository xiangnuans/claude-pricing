import { describe, expect, it } from "vitest";
import { calculateCost, formatUSD } from "../src/calculate.js";

describe("calculateCost", () => {
  it("calculates simple input + output cost for Opus 4.7", () => {
    const cost = calculateCost("claude-opus-4-7", {
      input_tokens: 1000,
      output_tokens: 500,
    });

    // 1000 × 15 / 1M = $0.015
    // 500 × 75 / 1M = $0.0375
    expect(cost.input).toBeCloseTo(0.015, 6);
    expect(cost.output).toBeCloseTo(0.0375, 6);
    expect(cost.cacheWrite).toBe(0);
    expect(cost.cacheRead).toBe(0);
    expect(cost.total).toBeCloseTo(0.0525, 6);
  });

  it("includes cache write and read costs when present", () => {
    const cost = calculateCost("claude-sonnet-4-6", {
      input_tokens: 100,
      output_tokens: 200,
      cache_creation_input_tokens: 1000,
      cache_read_input_tokens: 10_000,
    });

    // input: 100 × 3 / 1M = 0.0003
    // output: 200 × 15 / 1M = 0.003
    // cacheWrite: 1000 × 3.75 / 1M = 0.00375
    // cacheRead: 10000 × 0.3 / 1M = 0.003
    // total: 0.0003 + 0.003 + 0.00375 + 0.003 = 0.01005
    expect(cost.input).toBeCloseTo(0.0003, 6);
    expect(cost.output).toBeCloseTo(0.003, 6);
    expect(cost.cacheWrite).toBeCloseTo(0.00375, 6);
    expect(cost.cacheRead).toBeCloseTo(0.003, 6);
    expect(cost.total).toBeCloseTo(0.01005, 6);
  });

  it("resolves date-suffixed model aliases", () => {
    const a = calculateCost("claude-haiku-4-5-20251001", {
      input_tokens: 1_000_000,
      output_tokens: 0,
    });
    const b = calculateCost("claude-haiku-4-5", {
      input_tokens: 1_000_000,
      output_tokens: 0,
    });
    expect(a.total).toEqual(b.total);
    expect(a.total).toBeCloseTo(0.8, 6);
  });

  it("throws a helpful error for unknown models without override", () => {
    expect(() =>
      calculateCost("unknown-model-xyz", { input_tokens: 100, output_tokens: 100 }),
    ).toThrow(/no pricing for model.*unknown-model-xyz/);
  });

  it("accepts a single ModelPricing override", () => {
    const cost = calculateCost(
      "my-custom-model",
      { input_tokens: 1000, output_tokens: 1000 },
      { pricing: { input: 5, output: 20 } },
    );

    expect(cost.input).toBeCloseTo(0.005, 6);
    expect(cost.output).toBeCloseTo(0.02, 6);
    expect(cost.total).toBeCloseTo(0.025, 6);
  });

  it("accepts a custom pricing table override", () => {
    const cost = calculateCost(
      "internal-model-v2",
      { input_tokens: 2000, output_tokens: 1000 },
      {
        pricing: {
          "internal-model-v2": { input: 10, output: 40 },
        },
      },
    );

    expect(cost.input).toBeCloseTo(0.02, 6);
    expect(cost.output).toBeCloseTo(0.04, 6);
    expect(cost.total).toBeCloseTo(0.06, 6);
  });

  it("applies batch discount (50% off input + output)", () => {
    const normal = calculateCost("claude-sonnet-4-6", {
      input_tokens: 1_000_000,
      output_tokens: 1_000_000,
    });
    const batched = calculateCost(
      "claude-sonnet-4-6",
      { input_tokens: 1_000_000, output_tokens: 1_000_000 },
      { batch: true },
    );

    expect(batched.input).toBeCloseTo(normal.input * 0.5, 6);
    expect(batched.output).toBeCloseTo(normal.output * 0.5, 6);
  });

  it("uses default cache multipliers (1.25× write, 0.1× read) when omitted", () => {
    const cost = calculateCost(
      "x",
      { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 1_000_000, cache_read_input_tokens: 1_000_000 },
      { pricing: { input: 10, output: 20 } },
    );
    // cacheWrite default: 10 × 1.25 = 12.5
    // cacheRead default: 10 × 0.1 = 1
    expect(cost.cacheWrite).toBeCloseTo(12.5, 6);
    expect(cost.cacheRead).toBeCloseTo(1, 6);
  });
});

describe("formatUSD", () => {
  it("uses 2 decimals for amounts ≥ $1", () => {
    expect(formatUSD(1.234567)).toBe("$1.23");
    expect(formatUSD(123.456)).toBe("$123.46");
  });

  it("uses 4 decimals for amounts ≥ $0.01 and < $1", () => {
    expect(formatUSD(0.01234)).toBe("$0.0123");
    expect(formatUSD(0.999)).toBe("$0.9990");
  });

  it("uses 6 decimals for sub-cent amounts", () => {
    expect(formatUSD(0.000123)).toBe("$0.000123");
    expect(formatUSD(0.0000001)).toBe("$0.000000");
  });
});
