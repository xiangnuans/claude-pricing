import { describe, expect, it, vi } from "vitest";
import { CostTracker } from "../src/tracker.js";

describe("CostTracker", () => {
  it("accumulates total cost across multiple calls", () => {
    const tracker = new CostTracker();
    tracker.add("claude-opus-4-7", { input_tokens: 1000, output_tokens: 500 });
    tracker.add("claude-opus-4-7", { input_tokens: 2000, output_tokens: 1000 });

    const total = tracker.total();
    // each call: 0.015 + 0.0375 = 0.0525 → ×3 (since second is 2x first)
    // first: 1000×15/M + 500×75/M = 0.015 + 0.0375 = 0.0525
    // second: 2000×15/M + 1000×75/M = 0.03 + 0.075 = 0.105
    // sum: 0.1575
    expect(total.total).toBeCloseTo(0.1575, 6);
  });

  it("breaks down by model", () => {
    const tracker = new CostTracker();
    tracker.add("claude-opus-4-7", { input_tokens: 1000, output_tokens: 500 });
    tracker.add("claude-sonnet-4-6", { input_tokens: 1000, output_tokens: 500 });
    tracker.add("claude-opus-4-7", { input_tokens: 2000, output_tokens: 0 });

    const byModel = tracker.byModel();

    expect(byModel["claude-opus-4-7"]?.calls).toBe(2);
    expect(byModel["claude-sonnet-4-6"]?.calls).toBe(1);

    // opus aggregate usage
    expect(byModel["claude-opus-4-7"]?.usage.input_tokens).toBe(3000);
    expect(byModel["claude-opus-4-7"]?.usage.output_tokens).toBe(500);
  });

  it("reset clears state", () => {
    const tracker = new CostTracker();
    tracker.add("claude-opus-4-7", { input_tokens: 1000, output_tokens: 500 });
    expect(tracker.callCount).toBe(1);

    tracker.reset();
    expect(tracker.callCount).toBe(0);
    expect(tracker.total().total).toBe(0);
  });

  it("fires onBudgetExceeded callback exactly once when total crosses budget", () => {
    const onBudgetExceeded = vi.fn();
    const tracker = new CostTracker({
      budgetUSD: 0.05,
      onBudgetExceeded,
    });

    // First call: $0.0525 — crosses budget
    tracker.add("claude-opus-4-7", { input_tokens: 1000, output_tokens: 500 });

    expect(onBudgetExceeded).toHaveBeenCalledTimes(1);
    const [total, budget] = onBudgetExceeded.mock.calls[0] ?? [];
    expect(total).toBeCloseTo(0.0525, 6);
    expect(budget).toBe(0.05);

    // Second call: adds more, but callback should NOT fire again
    tracker.add("claude-opus-4-7", { input_tokens: 1000, output_tokens: 500 });
    expect(onBudgetExceeded).toHaveBeenCalledTimes(1);
  });

  it("does not fire onBudgetExceeded when under budget", () => {
    const onBudgetExceeded = vi.fn();
    const tracker = new CostTracker({
      budgetUSD: 100,
      onBudgetExceeded,
    });

    tracker.add("claude-opus-4-7", { input_tokens: 1000, output_tokens: 500 });

    expect(onBudgetExceeded).not.toHaveBeenCalled();
  });

  it("applies batch discount when add called with batch:true", () => {
    const tracker = new CostTracker();
    tracker.add(
      "claude-sonnet-4-6",
      { input_tokens: 1_000_000, output_tokens: 1_000_000 },
      { batch: true },
    );

    // Normal: 3 + 15 = 18; with 50% off: 9
    expect(tracker.total().total).toBeCloseTo(9, 4);
  });

  it("records label on each entry", () => {
    const tracker = new CostTracker();
    tracker.add("claude-opus-4-7", { input_tokens: 100, output_tokens: 100 }, { label: "step-1" });
    tracker.add("claude-opus-4-7", { input_tokens: 200, output_tokens: 100 }, { label: "step-2" });

    const entries = tracker.getEntries();
    expect(entries[0]?.label).toBe("step-1");
    expect(entries[1]?.label).toBe("step-2");
  });

  it("uses custom pricing override", () => {
    const tracker = new CostTracker({
      pricing: {
        "my-model": { input: 100, output: 100 },
      },
    });
    tracker.add("my-model", { input_tokens: 1_000_000, output_tokens: 1_000_000 });

    expect(tracker.total().total).toBeCloseTo(200, 4);
  });
});
